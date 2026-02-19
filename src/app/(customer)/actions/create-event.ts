"use server";

import { revalidatePath } from "next/cache";
import { createEventSchema } from "@/lib/validation/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCustomer } from "@/lib/supabase/server";

export async function createEvent(input: unknown) {
  // Verify the user is a customer
  const user = await requireCustomer();
  
  const parsed = createEventSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.flatten(),
    };
  }

  const supabase = await createSupabaseServerClient();

  // Create event in database
  const { data: event, error } = await supabase
    .from("events")
    .insert({
      customer_id: user.id,
      event_name: parsed.data.eventName,
      event_type: parsed.data.eventType,
      event_date: parsed.data.eventDate,
      event_city: parsed.data.eventCity,
      event_address: parsed.data.eventAddress,
      estimated_guests: parsed.data.estimatedGuests,
      status: "DRAFT",
      total_estimated_cost: 0,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating event:", error);
    return {
      success: false,
      error: "Failed to create event. Please try again.",
    };
  }

  revalidatePath("/my-events");

  return {
    success: true,
    event,
  };
}

export async function getCustomerEvents() {
  const user = await requireCustomer();
  const supabase = await createSupabaseServerClient();

  const { data: events, error } = await supabase
    .from("events")
    .select("*")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching events:", error);
    return { success: false, error: "Failed to fetch events" };
  }

  return { success: true, events };
}
