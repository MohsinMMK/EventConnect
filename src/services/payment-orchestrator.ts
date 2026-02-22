"use server";

import { getBookingById, updateBookingPaymentDetails } from "./bookings";
import { createPayout, updatePayoutStatus, processPenaltyRecovery } from "./ledger";
import { calculateSplitPayout } from "./payments";
import { getPaymentGateway } from "./gateway-factory";
import type { GatewayType } from "./payment-gateway-types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface PaymentSuccessParams {
  bookingId: string;
  /** Gateway-specific payment ID (Stripe PI ID or Razorpay payment_id) */
  gatewayPaymentId: string;
  gateway: GatewayType;
  /** Gross amount in paisa */
  grossAmountPaisa: number;
  /** Gateway-specific vendor account ID for transfers */
  vendorAccountId: string;
  /** Source transaction ID for Stripe transfers (charge ID) */
  sourceTransactionId?: string;
}

/**
 * Shared payment success handler called by both Stripe and Razorpay webhooks.
 * Handles: calculate split, penalty recovery, mark booking PAID, create payout, transfer.
 */
export async function processPaymentSuccess(params: PaymentSuccessParams): Promise<void> {
  const {
    bookingId,
    gatewayPaymentId,
    gateway,
    grossAmountPaisa,
    vendorAccountId,
    sourceTransactionId,
  } = params;

  const booking = await getBookingById(bookingId);
  if (!booking) {
    console.error(`[payment-orchestrator] Booking not found: ${bookingId}`);
    return;
  }

  // Idempotency: already paid
  if (booking.status === "PAID") {
    console.log(`[payment-orchestrator] Booking ${bookingId} already PAID`);
    return;
  }

  const grossAmountInr = Math.round(grossAmountPaisa / 100);
  const platformFeePercent = Number(process.env.PLATFORM_FEE_PERCENT ?? 12);

  // Calculate split
  const breakdown = calculateSplitPayout(grossAmountInr, platformFeePercent, 0);

  // Penalty recovery
  const { totalRecovered } = await processPenaltyRecovery(
    booking.vendorId,
    breakdown.netPayout,
  );

  const finalNetPayout = breakdown.netPayout - totalRecovered;

  // Store gateway info on booking
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("bookings")
    .update({
      payment_gateway: gateway,
      payment_gateway_order_id: gatewayPaymentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId);

  // Mark booking PAID
  await updateBookingPaymentDetails(bookingId, {
    finalPrice: grossAmountInr,
    platformFeeAmount: breakdown.platformFee,
    vendorPayoutAmount: finalNetPayout,
    status: "PAID",
  });

  // Create payout record
  const payout = await createPayout({
    vendorId: booking.vendorId,
    bookingId,
    grossAmount: grossAmountInr,
    platformFee: breakdown.platformFee,
    penaltyDeduction: totalRecovered,
    netPayout: finalNetPayout,
    status: "PROCESSING",
  });

  console.log(`[payment-orchestrator] Payout ${payout.id} created for booking ${bookingId}`);

  // Transfer to vendor
  if (finalNetPayout > 0) {
    try {
      const gw = getPaymentGateway(gateway);
      const transfer = await gw.createTransfer({
        amountPaisa: finalNetPayout * 100, // back to paisa
        vendorAccountId,
        sourceTransactionId,
        metadata: {
          booking_id: bookingId,
          payout_id: payout.id,
        },
        idempotencyKey: `transfer_${bookingId}_${payout.id}`,
      });

      await updatePayoutStatus(payout.id, "PROCESSING", transfer.transferId);
      console.log(`[payment-orchestrator] Transfer ${transfer.transferId} created`);
    } catch (error) {
      console.error(`[payment-orchestrator] Transfer failed for payout ${payout.id}:`, error);
    }
  } else {
    await updatePayoutStatus(payout.id, "COMPLETED");
    console.log(`[payment-orchestrator] Payout ${payout.id} completed (full penalty recovery)`);
  }
}
