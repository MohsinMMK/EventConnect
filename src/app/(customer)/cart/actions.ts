"use server";

import { BOOKING_RESPONSE_WINDOW_HOURS } from "@/lib/constants";
import { bookingRequestSchema } from "@/lib/validation/schemas";
import { createBookingRequests } from "@/services/bookings";
import { createSupabaseServerClient, requireCustomer } from "@/lib/supabase/server";

export async function submitEventRequest(input: unknown) {
  const parsed = bookingRequestSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid request payload",
      details: parsed.error.flatten(),
    };
  }

  // Verify the user is a customer
  let user;
  try {
    user = await requireCustomer();
  } catch (error) {
    return {
      success: false,
      error: "Authentication required",
    };
  }

  try {
    const result = await createBookingRequests(
      parsed.data.items.map((item) => ({
        eventId: parsed.data.eventId,
        customerId: user.id,
        vendorId: item.vendorId,
        serviceType: item.serviceType,
        quotedPrice: item.quotedPrice,
        notes: item.notes,
      })),
    );

    if (result.bookings.length === 0) {
      return {
        success: false,
        error: "Failed to create booking requests",
      };
    }

    return {
      success: true,
      windowHours: BOOKING_RESPONSE_WINDOW_HOURS,
      bookings: result.bookings,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create booking requests",
    };
  }
}
