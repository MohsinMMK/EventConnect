"use server";

import { calculateSplitPayout } from "@/services/payments";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
import { isValidBookingId } from "@/lib/security/input-sanitizer";
import { z } from "zod";

const processPaymentSchema = z.object({
  bookingId: z.string().min(3),
  amount: z.number().positive(),
  vendorStripeAccountId: z.string().min(3),
  penaltyDeduction: z.number().min(0).optional(),
});

export async function processPayment(options: {
  bookingId: string;
  amount: number;
  vendorStripeAccountId: string;
  penaltyDeduction?: number;
}) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("payment", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "processPayment",
      identifier,
      bookingId: options.bookingId,
    });
    
    return {
      success: false,
      error: "Too many payment attempts. Please try again later.",
    };
  }

  // Schema validation
  const parsed = processPaymentSchema.safeParse(options);
  
  if (!parsed.success) {
    logSecurityEvent("VALIDATION_FAILED", {
      action: "processPayment",
      errors: parsed.error.flatten(),
    });
    
    return {
      success: false,
      error: "Invalid payment data",
    };
  }

  // Additional booking ID validation
  if (!isValidBookingId(parsed.data.bookingId)) {
    logSecurityEvent("INVALID_BOOKING_ID", {
      action: "processPayment",
      bookingId: parsed.data.bookingId,
    });
    
    return {
      success: false,
      error: "Invalid booking ID",
    };
  }

  // Amount validation (reasonable limits)
  if (parsed.data.amount > 10_000_000) { // 1 Crore INR max
    logSecurityEvent("SUSPICIOUS_PAYMENT_AMOUNT", {
      action: "processPayment",
      amount: parsed.data.amount,
      bookingId: parsed.data.bookingId,
    });
    
    return {
      success: false,
      error: "Payment amount exceeds maximum allowed",
    };
  }

  try {
    const platformFeePercent = Number(process.env.PLATFORM_FEE_PERCENT ?? 12);

    const breakdown = calculateSplitPayout(
      parsed.data.amount,
      platformFeePercent,
      parsed.data.penaltyDeduction ?? 0,
    );

    logSecurityEvent("PAYMENT_PROCESSED", {
      bookingId: parsed.data.bookingId,
      amount: parsed.data.amount,
      platformFee: breakdown.platformFee,
      netPayout: breakdown.netPayout,
    });

    return {
      success: true,
      bookingId: parsed.data.bookingId,
      transferDestination: parsed.data.vendorStripeAccountId,
      breakdown,
    };
  } catch (error) {
    logSecurityEvent("PAYMENT_FAILED", {
      bookingId: parsed.data.bookingId,
      amount: parsed.data.amount,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      success: false,
      error: "Payment processing failed. Please try again.",
    };
  }
}
