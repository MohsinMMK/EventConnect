"use server";

import { z } from "zod";
import { createSupabaseServerClient, requireVendor } from "@/lib/supabase/server";
import { getBookingById, transitionBookingStatus } from "@/services/bookings";
import { createPenalty } from "@/services/ledger";
import { calculateVendorPenalty, canProcessRefund } from "@/services/payments";
import { decrementVendorReliabilityScore } from "@/services/vendors";
import { createRefundRecord } from "@/services/ledger";
import { getPaymentGateway } from "@/services/gateway-factory";
import type { GatewayType } from "@/services/payment-gateway-types";

const cancelSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().min(5).max(500),
});

export interface VendorCancelResult {
  success: boolean;
  penalty?: {
    id?: string;
    amount: number;
    status: string;
    reason: string;
    type: string;
  };
  customerRefund?: {
    refundAmount: number;
    stripeRefundId?: string;
  };
  error?: string;
}

/**
 * Cancel an accepted booking as a vendor
 * - Creates a penalty for the vendor (15% of booking value)
 * - Processes full refund to customer (vendor cancellation = full refund)
 * - Decrements vendor reliability score
 */
export async function cancelAcceptedBooking(
  input: unknown
): Promise<VendorCancelResult> {
  try {
    // Verify the user is a vendor
    const user = await requireVendor();

    // Validate input
    const parsed = cancelSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid input: " + parsed.error.message,
      };
    }

    const { bookingId, reason } = parsed.data;
    const supabase = await createSupabaseServerClient();

    // Get booking details and verify ownership
    const booking = await getBookingById(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Get vendor profile to check ownership
    const { data: vendorProfile } = await supabase
      .from("vendor_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!vendorProfile || vendorProfile.id !== booking.vendorId) {
      return { success: false, error: "You can only cancel your own bookings" };
    }

    // Check if booking can be cancelled
    if (booking.status === "VENDOR_CANCELLED" || booking.status === "CUSTOMER_CANCELLED") {
      return { success: false, error: "Booking is already cancelled" };
    }

    if (booking.status !== "ACCEPTED" && booking.status !== "PAID") {
      return {
        success: false,
        error: `Cannot cancel booking with status: ${booking.status}`,
      };
    }

    const bookingValue = booking.finalPrice ?? booking.quotedPrice;

    // Calculate penalty (vendor cancellation = 15% flat)
    const VENDOR_PENALTY_PERCENT = Number(process.env.VENDOR_CANCELLATION_PENALTY_PERCENT ?? 15);
    const penaltyAmount = Math.round(bookingValue * (VENDOR_PENALTY_PERCENT / 100));

    // Create penalty record
    const penalty = await createPenalty({
      vendorId: booking.vendorId,
      bookingId,
      penaltyType: "CANCELLATION",
      amount: penaltyAmount,
      reason,
    });

    // Decrement vendor reliability score
    await decrementVendorReliabilityScore(booking.vendorId, 0.5);

    // Process full refund to customer if booking was paid
    let customerRefund: { refundAmount: number; stripeRefundId?: string } | undefined;
    
    if (booking.status === "PAID") {
      const refundCheck = canProcessRefund(booking.status, booking.paidAt);

      if (refundCheck.canRefund) {
        const gatewayPaymentId = booking.stripePaymentIntentId ?? booking.paymentGatewayOrderId;

        if (gatewayPaymentId) {
          const gatewayType: GatewayType = booking.paymentGateway ?? "stripe";
          const gateway = getPaymentGateway(gatewayType);

          try {
            const { toSmallestCurrencyUnit } = await import("@/services/stripe");
            const refundAmountPaisa = toSmallestCurrencyUnit(bookingValue);

            const refundResult = await gateway.createRefund({
              gatewayPaymentId,
              amountPaisa: refundAmountPaisa,
              reason: "Vendor cancellation - full refund",
              metadata: {
                booking_id: bookingId,
                vendor_reason: reason,
              },
              idempotencyKey: `vendor_cancel_refund_${bookingId}_${Date.now()}`,
            });

            customerRefund = {
              refundAmount: bookingValue,
              stripeRefundId: refundResult.refundId,
            };

            await createRefundRecord({
              bookingId,
              customerId: booking.customerId,
              originalAmount: bookingValue,
              refundAmount: bookingValue,
              retainedAmount: 0,
              refundReason: `Vendor cancellation: ${reason}`,
              status: "PROCESSED",
            });
          } catch (refundError) {
            console.error("Refund failed for vendor cancellation:", refundError);
          }
        }
      }
    }

    // Update booking status
    await transitionBookingStatus(bookingId, "VENDOR_CANCELLED", user.id, reason);

    return {
      success: true,
      penalty: {
        id: penalty.id,
        amount: penaltyAmount,
        status: penalty.status,
        reason,
        type: "CANCELLATION",
      },
      customerRefund,
    };
  } catch (error) {
    console.error("Vendor cancellation error:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    
    return {
      success: false,
      error: `Cancellation failed: ${errorMessage}`,
    };
  }
}
