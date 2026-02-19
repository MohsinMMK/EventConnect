"use server";

import type { EventEntity } from "@/types/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

// Database row type alias
type EventRow = Database["public"]["Tables"]["events"]["Row"];

// Map database row to domain type
function mapEventEntity(row: EventRow): EventEntity {
  return {
    id: row.id,
    customerId: row.customer_id,
    eventName: row.event_name,
    eventType: row.event_type as EventEntity["eventType"],
    eventDate: row.event_date,
    eventCity: row.event_city,
    eventAddress: row.event_address,
    estimatedGuests: row.estimated_guests ?? 0,
    status: row.status as EventEntity["status"],
    totalEstimatedCost: Number(row.total_estimated_cost),
  };
}

// Map domain type to database insert type
function mapToEventInsert(
  event: Omit<EventEntity, "id" | "createdAt" | "updatedAt">,
): Database["public"]["Tables"]["events"]["Insert"] {
  return {
    customer_id: event.customerId,
    event_name: event.eventName,
    event_type: event.eventType,
    event_date: event.eventDate,
    event_city: event.eventCity,
    event_address: event.eventAddress,
    estimated_guests: event.estimatedGuests,
    status: event.status,
    total_estimated_cost: event.totalEstimatedCost,
  };
}

export async function listEventsByCustomer(customerId: string): Promise<EventEntity[]> {
  const supabase = await createSupabaseServerClient();

  const { data: events, error } = await supabase
    .from("events")
    .select("*")
    .eq("customer_id", customerId)
    .order("event_date", { ascending: true });

  if (error || !events) {
    console.error("Error fetching events:", error);
    return [];
  }

  return events.map(mapEventEntity);
}

export async function getEventById(eventId: string): Promise<EventEntity | null> {
  const supabase = await createSupabaseServerClient();

  const { data: event, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .single();

  if (error || !event) {
    console.error("Error fetching event:", error);
    return null;
  }

  return mapEventEntity(event);
}

export async function createEvent(
  input: Omit<EventEntity, "id" | "status" | "totalEstimatedCost">,
): Promise<EventEntity | null> {
  const supabase = await createSupabaseServerClient();

  const newEvent: Database["public"]["Tables"]["events"]["Insert"] = {
    customer_id: input.customerId,
    event_name: input.eventName,
    event_type: input.eventType,
    event_date: input.eventDate,
    event_city: input.eventCity,
    event_address: input.eventAddress,
    estimated_guests: input.estimatedGuests,
    status: "DRAFT",
    total_estimated_cost: 0,
  };

  const { data: event, error } = await supabase
    .from("events")
    .insert(newEvent)
    .select()
    .single();

  if (error || !event) {
    console.error("Error creating event:", error);
    return null;
  }

  return mapEventEntity(event);
}

export async function updateEvent(
  eventId: string,
  updates: Partial<
    Pick<
      EventEntity,
      | "eventName"
      | "eventType"
      | "eventDate"
      | "eventCity"
      | "eventAddress"
      | "estimatedGuests"
      | "status"
      | "totalEstimatedCost"
    >
  >,
): Promise<EventEntity | null> {
  const supabase = await createSupabaseServerClient();

  const dbUpdates: Partial<Database["public"]["Tables"]["events"]["Update"]> = {};

  if (updates.eventName !== undefined) dbUpdates.event_name = updates.eventName;
  if (updates.eventType !== undefined) dbUpdates.event_type = updates.eventType;
  if (updates.eventDate !== undefined) dbUpdates.event_date = updates.eventDate;
  if (updates.eventCity !== undefined) dbUpdates.event_city = updates.eventCity;
  if (updates.eventAddress !== undefined) dbUpdates.event_address = updates.eventAddress;
  if (updates.estimatedGuests !== undefined) dbUpdates.estimated_guests = updates.estimatedGuests;
  if (updates.status !== undefined) dbUpdates.status = updates.status;
  if (updates.totalEstimatedCost !== undefined)
    dbUpdates.total_estimated_cost = updates.totalEstimatedCost;

  dbUpdates.updated_at = new Date().toISOString();

  const { data: event, error } = await supabase
    .from("events")
    .update(dbUpdates)
    .eq("id", eventId)
    .select()
    .single();

  if (error || !event) {
    console.error("Error updating event:", error);
    return null;
  }

  return mapEventEntity(event);
}

export async function deleteEvent(eventId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("events").delete().eq("id", eventId);

  if (error) {
    console.error("Error deleting event:", error);
    return false;
  }

  return true;
}

// Update event's total estimated cost based on bookings
export async function recalculateEventCost(eventId: string): Promise<EventEntity | null> {
  const supabase = await createSupabaseServerClient();

  // Get all paid/accepted bookings for this event
  const { data: bookings } = await supabase
    .from("bookings")
    .select("final_price, quoted_price, status")
    .eq("event_id", eventId)
    .in("status", ["PAID", "ACCEPTED", "COMPLETED"]);

  const totalCost = (bookings ?? []).reduce((sum, booking) => {
    return sum + Number(booking.final_price ?? booking.quoted_price ?? 0);
  }, 0);

  return updateEvent(eventId, { totalEstimatedCost: totalCost });
}
