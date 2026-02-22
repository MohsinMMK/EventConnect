"use server";

import { transitionBookingStatus } from "@/services/bookings";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
import { getServerUser } from "@/lib/supabase/server";
import { isValidBookingId } from "@/lib/security/input-sanitizer";

export async function acceptBooking(bookingId: string) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("general", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "acceptBooking",
      identifier,
      bookingId,
    });
    
    return { success: false, error: "Too many requests. Please try again later." };
  }

  // ID validation
  if (!isValidBookingId(bookingId)) {
    logSecurityEvent("INVALID_BOOKING_ID", {
      action: "acceptBooking",
      bookingId,
    });
    
    return { success: false, error: "Invalid booking ID" };
  }

  try {
    const user = await getServerUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const result = await transitionBookingStatus(bookingId, "ACCEPTED", user.id);

    if (!result.success) {
      return { success: false, error: result.error || "Failed to accept booking" };
    }

    logSecurityEvent("BOOKING_ACCEPTED", {
      bookingId,
      vendorId: result.booking?.vendorId,
    });

    return { success: true, booking: result.booking };
  } catch (error) {
    logSecurityEvent("BOOKING_ACCEPT_FAILED", {
      bookingId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return { success: false, error: "Failed to accept booking" };
  }
}

export async function rejectBooking(bookingId: string) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("general", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "rejectBooking",
      identifier,
      bookingId,
    });
    
    return { success: false, error: "Too many requests. Please try again later." };
  }

  // ID validation
  if (!isValidBookingId(bookingId)) {
    logSecurityEvent("INVALID_BOOKING_ID", {
      action: "rejectBooking",
      bookingId,
    });
    
    return { success: false, error: "Invalid booking ID" };
  }

  try {
    const user = await getServerUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    const result = await transitionBookingStatus(bookingId, "REJECTED", user.id);

    if (!result.success) {
      return { success: false, error: result.error || "Failed to reject booking" };
    }

    logSecurityEvent("BOOKING_REJECTED", {
      bookingId,
      vendorId: result.booking?.vendorId,
    });

    return { success: true, booking: result.booking };
  } catch (error) {
    logSecurityEvent("BOOKING_REJECT_FAILED", {
      bookingId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return { success: false, error: "Failed to reject booking" };
  }
}
