import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { verifyWebhookSignature } from "@/services/razorpay";
import { processPaymentSuccess } from "@/services/payment-orchestrator";
import { getBookingById } from "@/services/bookings";
import { getRefundByBookingId, updateRefundRecord, createRefundRecord } from "@/services/ledger";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Razorpay Webhook Handler
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const payload = await req.text();
    const headersList = await headers();
    const signature = headersList.get("x-razorpay-signature");

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    if (!verifyWebhookSignature(payload, signature)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const event = JSON.parse(payload) as {
      event: string;
      payload: {
        payment?: { entity: RazorpayPayment };
        refund?: { entity: RazorpayRefundEntity };
        transfer?: { entity: { id: string; notes: Record<string, string> } };
      };
    };

    console.log(`Processing Razorpay webhook: ${event.event}`);

    switch (event.event) {
      case "payment.captured":
        await handlePaymentCaptured(event.payload.payment!.entity);
        break;

      case "payment.failed":
        await handlePaymentFailed(event.payload.payment!.entity);
        break;

      case "refund.processed":
        if (event.payload.refund) {
          await handleRefundProcessed(event.payload.refund.entity);
        }
        break;

      default:
        console.log(`Unhandled Razorpay event: ${event.event}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}

interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  notes: Record<string, string>;
}

interface RazorpayRefundEntity {
  id: string;
  payment_id: string;
  amount: number;
  status: string;
  notes: Record<string, string>;
}

async function handlePaymentCaptured(payment: RazorpayPayment) {
  const bookingId = payment.notes?.booking_id;
  if (!bookingId) {
    console.error("Razorpay payment missing booking_id in notes");
    return;
  }

  // Look up vendor's Razorpay linked account
  const supabase = await createSupabaseServerClient();
  const booking = await getBookingById(bookingId);
  if (!booking) {
    console.error(`Booking not found: ${bookingId}`);
    return;
  }

  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("razorpay_linked_account_id")
    .eq("id", booking.vendorId)
    .single();

  const vendorAccountId = vendor?.razorpay_linked_account_id;
  if (!vendorAccountId) {
    console.error(`No Razorpay linked account for vendor of booking ${bookingId}`);
    return;
  }

  await processPaymentSuccess({
    bookingId,
    gatewayPaymentId: payment.id,
    gateway: "razorpay",
    grossAmountPaisa: payment.amount,
    vendorAccountId,
    sourceTransactionId: payment.id,
  });
}

async function handlePaymentFailed(payment: RazorpayPayment) {
  const bookingId = payment.notes?.booking_id;
  if (!bookingId) return;

  console.log(`Razorpay payment failed for booking ${bookingId}: ${payment.status}`);
  // Booking stays in ACCEPTED, customer can retry
}

async function handleRefundProcessed(refund: RazorpayRefundEntity) {
  const bookingId = refund.notes?.booking_id;
  if (!bookingId) return;

  const existingRefund = await getRefundByBookingId(bookingId);
  if (existingRefund) {
    await updateRefundRecord(existingRefund.id, {
      status: refund.status === "processed" ? "PROCESSED" : "PENDING",
    });
  } else {
    const booking = await getBookingById(bookingId);
    if (!booking) return;

    await createRefundRecord({
      bookingId,
      customerId: booking.customerId,
      originalAmount: Math.round(refund.amount / 100),
      refundAmount: Math.round(refund.amount / 100),
      retainedAmount: 0,
      refundReason: "Razorpay refund",
      status: refund.status === "processed" ? "PROCESSED" : "PENDING",
    });
  }
}

export const runtime = "nodejs";
