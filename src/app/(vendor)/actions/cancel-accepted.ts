"use server";

import { z } from "zod";
import { createSupabaseServerClient, requireVendor } from "@/lib/supabase/server";
import { getBookingById, updateBookingStatus } from "@/services/bookings";
import { createPenalty } from "@/services/ledger";
import { calculateVendorPenalty, canProcessRefund } from "@/services/payments";
import { decrementVendorReliabilityScore } from "@/services/vendors";
import { createRefund, retrievePaymentIntent, generateIdempotencyKey } from "@/services/stripe";
import { createRefundRecord } from "@/services/ledger";
import { VENDOR_PENALTY_PERCENT } from "@/services/stripe";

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
    
    // Calculate penalty
    const penaltyAmount = calculateVendorPenalty(bookingValue, VENDOR_PENALTY_PERCENT);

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
    
    if (booking.status === "PAID" && booking.stripePaymentIntentId) {
      const refundCheck = canProcessRefund(booking.status, booking.paidAt);
      
      if (refundCheck.canRefund) {
        // Verify payment intent
        const paymentIntent = await retrievePaymentIntent(booking.stripePaymentIntentId);
        
        if (paymentIntent.status === "succeeded") {
          const { toSmallestCurrencyUnit } = await import("@/services/stripe");
          const refundAmountPaisa = toSmallestCurrencyUnit(bookingValue);
          
          const idempotencyKey = generateIdempotencyKey("vendor_cancel_refund", bookingId);
          
          try {
            const stripeRefund = await createRefund({
              paymentIntentId: booking.stripePaymentIntentId,
              amount: refundAmountPaisa,
              reason: "requested_by_customer",
              metadata: {
                booking_id: bookingId,
                reason: "Vendor cancellation - full refund",
                vendor_reason: reason,
              },
              idempotencyKey,
            });

            customerRefund = {
              refundAmount: bookingValue,
              stripeRefundId: stripeRefund.id,
            };

            // Create refund record
            await createRefundRecord({
              bookingId,
              customerId: booking.customerId,
              originalAmount: bookingValue,
              refundAmount: bookingValue,
              retainedAmount: 0,
              refundReason: `Vendor cancellation: ${reason}`,
              stripeRefundId: stripeRefund.id,
              status: "PROCESSED",
            });
          } catch (refundError) {
            console.error("Refund failed for vendor cancellation:", refundError);
            // Continue with cancellation even if refund fails - will be handled by webhook or manual process
          }
        }
      }
    }

    // Update booking status
    await updateBookingStatus(bookingId, "VENDOR_CANCELLED", {
      cancellationReason: reason,
    });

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
