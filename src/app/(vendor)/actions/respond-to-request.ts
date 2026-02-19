"use server";

import { updateBookingStatus } from "@/services/bookings";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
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
    const booking = await updateBookingStatus(bookingId, "ACCEPTED");

    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    logSecurityEvent("BOOKING_ACCEPTED", {
      bookingId,
      vendorId: booking.vendorId,
    });

    return { success: true, booking };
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
    const booking = await updateBookingStatus(bookingId, "REJECTED");

    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    logSecurityEvent("BOOKING_REJECTED", {
      bookingId,
      vendorId: booking.vendorId,
    });

    return { success: true, booking };
  } catch (error) {
    logSecurityEvent("BOOKING_REJECT_FAILED", {
      bookingId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return { success: false, error: "Failed to reject booking" };
  }
}
