import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import type Stripe from "stripe";
import { constructWebhookEvent, fromSmallestCurrencyUnit } from "@/services/stripe";
import { getBookingById, updateBookingPaymentDetails } from "@/services/bookings";
import {
  createPayout,
  updatePayoutStatus,
  createRefundRecord,
  processPenaltyRecovery,
  getRefundByBookingId,
  updateRefundRecord,
} from "@/services/ledger";
import { calculateSplitPayout } from "@/services/payments";
import { createTransfer, stripe } from "@/services/stripe";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

/**
 * Stripe Webhook Handler
 * Handles all Stripe events for payment reconciliation
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (!WEBHOOK_SECRET) {
      console.error("STRIPE_WEBHOOK_SECRET is not configured");
      return NextResponse.json(
        { error: "Webhook secret not configured" },
        { status: 500 }
      );
    }

    // Get the raw body
    const payload = await req.text();
    const headersList = await headers();
    const signature = headersList.get("stripe-signature");

    if (!signature) {
      return NextResponse.json(
        { error: "Missing stripe-signature header" },
        { status: 400 }
      );
    }

    // Verify webhook signature
    let event;
    try {
      event = constructWebhookEvent(payload, signature, WEBHOOK_SECRET);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error(`Webhook signature verification failed: ${errorMessage}`);
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 400 }
      );
    }

    console.log(`Processing Stripe webhook: ${event.type}`);

    // Handle the event based on type
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event.data.object);
        break;

      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(event.data.object);
        break;

      case "payment_intent.canceled":
        await handlePaymentIntentCanceled(event.data.object);
        break;

      case "charge.refunded":
        await handleChargeRefunded(event.data.object);
        break;

      case "charge.refund.updated":
        await handleRefundUpdated(event.data.object);
        break;

      case "transfer.created":
        await handleTransferCreated(event.data.object);
        break;

      case "transfer.reversed":
        await handleTransferReversed(event.data.object as unknown as Stripe.TransferReversal);
        break;

      case "account.updated":
        await handleAccountUpdated(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Webhook processing failed: ${errorMessage}` },
      { status: 500 }
    );
  }
}

/**
 * Handle payment_intent.succeeded
 * - Update booking status to PAID
 * - Create payout record
 * - Process penalty recovery from payout
 * - Create transfer to vendor (net of fees and penalties)
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.booking_id;
  
  if (!bookingId) {
    console.error("Payment intent missing booking_id in metadata");
    return;
  }

  const booking = await getBookingById(bookingId);
  if (!booking) {
    console.error(`Booking not found: ${bookingId}`);
    return;
  }

  // Check if already processed (idempotency)
  if (booking.status === "PAID") {
    console.log(`Booking ${bookingId} already marked as paid`);
    return;
  }

  // Get amounts from metadata or calculate
  const grossAmount = Number(paymentIntent.metadata?.gross_amount_inr ?? booking.finalPrice ?? booking.quotedPrice);
  const platformFeePercent = Number(paymentIntent.metadata?.platform_fee_percent ?? 12);
  
  // Get vendor's Stripe Connect account from transfer_data
  const vendorConnectAccountId = paymentIntent.transfer_data?.destination as string | undefined;
  
  if (!vendorConnectAccountId) {
    console.error(`No vendor Connect account for booking ${bookingId}`);
    return;
  }

  // Calculate split
  const breakdown = calculateSplitPayout(grossAmount, platformFeePercent, 0);
  
  // Calculate and process penalty recovery
  const { totalRecovered, recoveryDetails } = await processPenaltyRecovery(
    booking.vendorId,
    breakdown.netPayout
  );
  
  const finalNetPayout = breakdown.netPayout - totalRecovered;

  // Update booking with payment details
  await updateBookingPaymentDetails(bookingId, {
    finalPrice: grossAmount,
    platformFeeAmount: breakdown.platformFee,
    vendorPayoutAmount: finalNetPayout,
    status: "PAID",
  });

  // Create payout record
  const payout = await createPayout({
    vendorId: booking.vendorId,
    bookingId,
    grossAmount,
    platformFee: breakdown.platformFee,
    penaltyDeduction: totalRecovered,
    netPayout: finalNetPayout,
    status: "PROCESSING",
  });

  console.log(`Created payout ${payout.id} for booking ${bookingId}`);
  console.log(`Penalty recovery: ₹${totalRecovered} from ${recoveryDetails.length} penalties`);

  // Create transfer to vendor (net of fees and penalties)
  // Note: The platform fee is automatically deducted by Stripe via application_fee_amount
  // We only need to handle penalty recovery separately
  if (finalNetPayout > 0) {
    try {
      const { generateIdempotencyKey, toSmallestCurrencyUnit } = await import("@/services/stripe");
      const transferAmountPaisa = toSmallestCurrencyUnit(finalNetPayout);
      
      // Get the charge ID for source_transaction
      const chargeId = paymentIntent.latest_charge as string | undefined;
      
      const transfer = await createTransfer({
        amount: transferAmountPaisa,
        destination: vendorConnectAccountId,
        sourceTransaction: chargeId,
        metadata: {
          booking_id: bookingId,
          payout_id: payout.id,
          gross_amount_inr: String(grossAmount),
          platform_fee_inr: String(breakdown.platformFee),
          penalty_deduction_inr: String(totalRecovered),
          net_payout_inr: String(finalNetPayout),
        },
        idempotencyKey: generateIdempotencyKey("transfer", bookingId, payout.id),
      });

      // Update payout with transfer ID
      await updatePayoutStatus(payout.id, "PROCESSING", transfer.id);
      
      console.log(`Created transfer ${transfer.id} for payout ${payout.id}`);
    } catch (error) {
      console.error(`Failed to create transfer for payout ${payout.id}:`, error);
      // Transfer failure will be handled by webhook
    }
  } else {
    // No payout due (all went to penalties)
    await updatePayoutStatus(payout.id, "COMPLETED");
    console.log(`Payout ${payout.id} completed with zero transfer (full penalty recovery)`);
  }
}

/**
 * Handle payment_intent.payment_failed
 * - Update booking status or log failure
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.booking_id;
  
  if (!bookingId) {
    console.error("Failed payment intent missing booking_id");
    return;
  }

  console.log(`Payment failed for booking ${bookingId}: ${paymentIntent.last_payment_error?.message}`);
  
  // Booking remains in ACCEPTED status, customer can retry payment
  // Could also send notification to customer
}

/**
 * Handle payment_intent.canceled
 * - Log cancellation
 */
async function handlePaymentIntentCanceled(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.booking_id;
  
  if (bookingId) {
    console.log(`Payment intent canceled for booking ${bookingId}`);
  }
}

/**
 * Handle charge.refunded
 * - Update refund record with Stripe refund ID
 * - Update booking status if needed
 */
async function handleChargeRefunded(charge: Stripe.Charge) {
  const refund = charge.refunds?.data[0];
  if (!refund) return;

  const bookingId = charge.metadata?.booking_id;
  
  if (!bookingId) {
    console.error("Charge refund missing booking_id");
    return;
  }

  // Check if refund record already exists
  const existingRefund = await getRefundByBookingId(bookingId);
  
  if (existingRefund) {
    // Update existing refund record
    await updateRefundRecord(existingRefund.id, {
      stripeRefundId: refund.id,
      status: refund.status === "succeeded" ? "PROCESSED" : "PENDING",
    });
  } else {
    // Get booking details
    const booking = await getBookingById(bookingId);
    if (!booking) {
      console.error(`Booking not found for refund: ${bookingId}`);
      return;
    }

    // Create new refund record
    const refundAmount = fromSmallestCurrencyUnit(refund.amount);
    const originalAmount = fromSmallestCurrencyUnit(charge.amount);
    
    await createRefundRecord({
      bookingId,
      customerId: booking.customerId,
      originalAmount,
      refundAmount,
      retainedAmount: originalAmount - refundAmount,
      refundReason: refund.reason ?? "Unknown",
      stripeRefundId: refund.id,
      status: refund.status === "succeeded" ? "PROCESSED" : "PENDING",
    });
  }

  console.log(`Processed refund ${refund.id} for booking ${bookingId}`);
}

/**
 * Handle charge.refund.updated
 * - Update refund status
 */
async function handleRefundUpdated(refund: Stripe.Refund) {
  if (!refund.charge) return;
  
  const charge = await stripe.charges.retrieve(refund.charge as string);
  const bookingId = charge.metadata?.booking_id;
  
  if (!bookingId) return;

  const existingRefund = await getRefundByBookingId(bookingId);
  if (existingRefund) {
    const status = refund.status === "succeeded" ? "PROCESSED" : 
                   refund.status === "failed" ? "FAILED" : "PENDING";
    
    await updateRefundRecord(existingRefund.id, { status });
    console.log(`Updated refund status to ${status} for booking ${bookingId}`);
  }
}

/**
 * Handle transfer.created
 * - Update payout status
 */
async function handleTransferCreated(transfer: Stripe.Transfer) {
  const bookingId = transfer.metadata?.booking_id;
  const payoutId = transfer.metadata?.payout_id;
  
  if (payoutId) {
    await updatePayoutStatus(payoutId, "COMPLETED", transfer.id);
    console.log(`Transfer created for payout ${payoutId}: ${transfer.id}`);
  }
}

/**
 * Handle transfer.reversed
 * - Handle penalty recovery reversals
 */
async function handleTransferReversed(reversal: Stripe.TransferReversal) {
  const transfer = await stripe.transfers.retrieve(reversal.transfer as string);
  const payoutId = transfer.metadata?.payout_id;
  
  if (payoutId) {
    console.log(`Transfer reversed for payout ${payoutId}: ${reversal.id}`);
    
    // Mark payout as failed due to reversal
    await updatePayoutStatus(payoutId, "FAILED", transfer.id);
    
    // Reversal might indicate a dispute or other issue
    // TODO: Handle reversal logic (may need to adjust penalty recovery)
  }
}

/**
 * Handle account.updated
 * - Update vendor's Connect account status in database
 */
async function handleAccountUpdated(account: Stripe.Account) {
  // Find vendor by Stripe account ID and update onboarding status
  console.log(`Connect account updated: ${account.id}, charges_enabled: ${account.charges_enabled}`);
  
  // TODO: Update vendor_profiles table with account status
  // This would require a lookup by stripe_connect_account_id
}

// Note: For webhook body parsing, use the export below
// Next.js App Router uses export const runtime = 'nodejs' by default
export const runtime = 'nodejs';
