"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createBooking, transitionBookingStatus } from "@/services/bookings";
import { getServerUser } from "@/lib/supabase/server";
import { SERVICE_TYPES, BOOKING_STATUSES } from "@/lib/constants";
import type { BookingStatus, ServiceType } from "@/types/domain";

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
 * Server Action to create a booking
 */
export async function createBookingAction(
  prevState: CreateBookingState,
  formData: FormData
): Promise<CreateBookingState> {
  const user = await getServerUser();
  if (!user) {
    return { error: "Authentication required" };
  }

  // Parse input from FormData or direct object if matched
  // For simplicity in this phase, we'll assume the client passes structured data 
  // via a hidden input or we adapt the signature to take JSON if not using form action directly.
  // However, standard Server Actions often take FormData. 
  // Let's adapt to accept a plain object for easier client usage with useTransition.
  // We'll create a separate wrapper if needed, but for now let's stick to the pattern 
  // where the action receives the data directly.
  
  // NOTE: To use with useFormState, signature is (prevState, formData). 
  // To use with useTransition, signature can be (data).
  // We will define this to be used with useTransition for now as it gives more control 
  // over the UI via Client Components.
  
  return { error: "Invalid usage. Use createBookingJsonAction for direct calls." };
}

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
    return { error: error instanceof Error ? error.message : "Failed to create booking" };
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
    return { error: error instanceof Error ? error.message : "Failed to process request" };
  }
}
