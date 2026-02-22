"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/supabase/server";
import { verifyPaymentSignature } from "@/services/razorpay";
import { getBookingById } from "@/services/bookings";

const verifySchema = z.object({
  bookingId: z.string().uuid(),
  razorpayOrderId: z.string(),
  razorpayPaymentId: z.string(),
  razorpaySignature: z.string(),
});

/**
 * Verify Razorpay payment signature after client-side checkout.
 * The actual payment processing happens via webhook (payment.captured).
 * This just confirms the signature is valid for UX purposes.
 */
export async function verifyRazorpayPayment(input: unknown) {
  try {
    await requireAuth();

    const parsed = verifySchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid input" };
    }

    const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

    // Verify booking exists
    const booking = await getBookingById(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Verify order ID matches
    if (booking.paymentGatewayOrderId !== razorpayOrderId) {
      return { success: false, error: "Order ID mismatch" };
    }

    // Verify signature
    const isValid = verifyPaymentSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      return { success: false, error: "Invalid payment signature" };
    }

    return {
      success: true,
      paymentId: razorpayPaymentId,
    };
  } catch (error) {
    console.error("Payment verification error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Verification failed",
    };
  }
}
