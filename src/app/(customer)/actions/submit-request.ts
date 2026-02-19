"use server";

import { bookingRequestSchema } from "@/lib/validation/schemas";
import { createBookingRequests } from "@/services/bookings";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
import { sanitizeText } from "@/lib/security/input-sanitizer";

export async function submitBookingRequest(input: unknown) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("bookingSubmit", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "submitBookingRequest",
      identifier,
    });
    
    return {
      success: false,
      error: "Too many requests. Please try again later.",
    };
  }

  // Input validation
  const parsed = bookingRequestSchema.safeParse(input);

  if (!parsed.success) {
    logSecurityEvent("VALIDATION_FAILED", {
      action: "submitBookingRequest",
      errors: parsed.error.flatten(),
    });
    
    return {
      success: false,
      error: parsed.error.flatten(),
    };
  }

  try {
    // Sanitize notes in items
    const sanitizedItems = parsed.data.items.map((item) => ({
      ...item,
      notes: item.notes ? sanitizeText(item.notes, { maxLength: 500 }) : undefined,
    }));

    const result = await createBookingRequests(
      sanitizedItems.map((item) => ({
        eventId: parsed.data.eventId,
        customerId: "customer-1", // TODO: Get from auth context
        vendorId: item.vendorId,
        serviceType: item.serviceType,
        quotedPrice: item.quotedPrice,
      })),
    );

    logSecurityEvent("BOOKING_REQUEST_SUBMITTED", {
      eventId: parsed.data.eventId,
      itemCount: result.bookings.length,
    });

    return {
      success: true,
      bookings: result.bookings,
    };
  } catch (error) {
    logSecurityEvent("BOOKING_REQUEST_FAILED", {
      eventId: parsed.data.eventId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      success: false,
      error: "Failed to submit booking request. Please try again.",
    };
  }
}
