"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createBooking, transitionBookingStatus } from "@/services/bookings";
import { getServerUser } from "@/lib/supabase/server";
import { SERVICE_TYPES, BOOKING_STATUSES } from "@/lib/constants";

// Zod schemas for validation
const createBookingSchema = z.object({
  eventId: z.string().uuid(),
  vendorId: z.string().uuid(),
  serviceType: z.enum(SERVICE_TYPES),
  quotedPrice: z.number().positive(),
});

const updateBookingStatusSchema = z.object({
  bookingId: z.string().uuid(),
  status: z.enum(BOOKING_STATUSES),
  reason: z.string().optional(),
});

export type CreateBookingState = {
  success?: boolean;
  error?: string;
  bookingId?: string;
};

export type UpdateBookingStatusState = {
  success?: boolean;
  error?: string;
};

/**
 * Direct Server Action for JSON input (compatible with useTransition)
 */
export async function createBookingJsonAction(data: z.infer<typeof createBookingSchema>): Promise<CreateBookingState> {
  const user = await getServerUser();
  if (!user) {
    return { error: "Unauthorized: You must be logged in to create a booking." };
  }

  const validation = createBookingSchema.safeParse(data);
  if (!validation.success) {
    return { error: "Invalid booking data: " + validation.error.message };
  }

  try {
    const { eventId, vendorId, serviceType, quotedPrice } = validation.data;

    const booking = await createBooking({
      eventId,
      customerId: user.id,
      vendorId,
      serviceType,
      quotedPrice,
    });

    revalidatePath("/my-events");
    revalidatePath("/explore");
    
    return { success: true, bookingId: booking.id };
  } catch (error) {
    console.error("Failed to create booking:", error);
    const message = error instanceof Error ? error.message : "Failed to create booking";
    if (message.includes("Duplicate booking") || message.includes("active booking already exists")) {
      return { error: "You already have an active booking with this vendor for this event." };
    }
    return { error: message };
  }
}

/**
 * Server Action to update booking status
 */
export async function updateBookingStatusAction(
  data: z.infer<typeof updateBookingStatusSchema>
): Promise<UpdateBookingStatusState> {
  const user = await getServerUser();
  if (!user) {
    return { error: "Unauthorized" };
  }

  const validation = updateBookingStatusSchema.safeParse(data);
  if (!validation.success) {
    return { error: "Invalid status update data" };
  }

  try {
    const { bookingId, status, reason } = validation.data;

    // Call the state machine transition
    const result = await transitionBookingStatus(
      bookingId,
      status,
      user.id,
      reason
    );

    if (!result.success) {
      return { error: result.error };
    }

    revalidatePath("/vendor/dashboard");
    revalidatePath(`/vendor/bookings/${bookingId}`);
    revalidatePath("/my-events");
    if (result.booking?.eventId) {
      revalidatePath(`/my-events/${result.booking.eventId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to update booking status:", error);
    return { error: "Failed to update booking status" };
  }
}

const submitBookingRequestSchema = z.object({
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z.array(z.object({
    vendorId: z.string().uuid(),
    serviceType: z.enum(SERVICE_TYPES),
    quotedPrice: z.number().positive(),
  })),
});

/**
 * Composite action to handle Explore page submission
 * Finds or creates an event for the date, then creates bookings
 */
export async function submitBookingRequestAction(data: z.infer<typeof submitBookingRequestSchema>) {
  const user = await getServerUser();
  if (!user) {
    return { error: "Unauthorized" };
  }

  const validation = submitBookingRequestSchema.safeParse(data);
  if (!validation.success) {
    return { error: "Invalid request data" };
  }

  const { eventDate, items } = validation.data;

  try {
    // 1. Find or create event
    const { listEventsByCustomer, createEvent } = await import("@/services/events");
    const events = await listEventsByCustomer(user.id);
    let event = events.find((e) => e.eventDate === eventDate);

    if (!event) {
      // Create a default event
      event = await createEvent({
        customerId: user.id,
        eventName: `My Event on ${eventDate}`,
        eventType: "OTHER", // Default
        eventDate: eventDate,
        eventCity: "To be decided",
        eventAddress: "To be decided",
        estimatedGuests: 0,
       // status: "DRAFT" is set by service
      }) as any; // Cast because createEvent returns nullable
      
      if (!event) throw new Error("Failed to create event");
    }

    // 2. Create bookings
    const results = await Promise.all(
      items.map((item) => 
        createBooking({
          eventId: event!.id, // We know event exists now
          customerId: user.id,
          vendorId: item.vendorId,
          serviceType: item.serviceType,
          quotedPrice: item.quotedPrice,
        })
      )
    );

    revalidatePath("/my-events");
    revalidatePath("/explore");
    return { success: true, count: results.length };

  } catch (error) {
    console.error("Failed to submit booking request:", error);
    const message = error instanceof Error ? error.message : "Failed to process request";
    if (message.includes("Duplicate booking") || message.includes("active booking already exists")) {
      return { error: "You already have an active booking with this vendor for this event." };
    }
    return { error: message };
  }
}
