"use server";

import { customerCancelSchema } from "@/lib/validation/schemas";
import { updateBookingStatus } from "@/services/bookings";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
import { sanitizeText, isValidBookingId } from "@/lib/security/input-sanitizer";

export async function cancelBookingAsCustomer(input: unknown) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("cancellation", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "cancelBookingAsCustomer",
      identifier,
    });
    
    return {
      success: false,
      error: "Too many cancellation attempts. Please try again later.",
    };
  }

  // Input validation
  const parsed = customerCancelSchema.safeParse(input);

  if (!parsed.success) {
    logSecurityEvent("VALIDATION_FAILED", {
      action: "cancelBookingAsCustomer",
      errors: parsed.error.flatten(),
    });
    
    return {
      success: false,
      error: parsed.error.flatten(),
    };
  }

  // Additional ID validation
  if (!isValidBookingId(parsed.data.bookingId)) {
    logSecurityEvent("INVALID_BOOKING_ID", {
      action: "cancelBookingAsCustomer",
      bookingId: parsed.data.bookingId,
    });
    
    return {
      success: false,
      error: "Invalid booking ID",
    };
  }

  try {
    // Sanitize reason
    const sanitizedReason = sanitizeText(parsed.data.reason, { maxLength: 500 });

    const booking = await updateBookingStatus(parsed.data.bookingId, "CUSTOMER_CANCELLED");

    if (!booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    logSecurityEvent("BOOKING_CANCELLED_BY_CUSTOMER", {
      bookingId: parsed.data.bookingId,
      reasonLength: sanitizedReason.length,
    });

    return {
      success: true,
      booking,
    };
  } catch (error) {
    logSecurityEvent("BOOKING_CANCELLATION_FAILED", {
      bookingId: parsed.data.bookingId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      success: false,
      error: "Failed to cancel booking. Please try again.",
    };
  }
}
