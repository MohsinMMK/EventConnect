import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BOOKING_RESPONSE_WINDOW_HOURS } from "@/lib/constants";
import type { BookingEntity, BookingStatus, ServiceType } from "@/types/domain";
import type { TransitionContext } from "./booking-state-machine";

export interface CreateBookingInput {
  eventId: string;
  customerId: string;
  vendorId: string;
  serviceType: ServiceType;
  quotedPrice: number;
}

export interface BookingTransitionResult {
  success: boolean;
  error?: string;
  booking?: BookingEntity;
  previousStatus?: BookingStatus;
  newVersion?: number;
}

/**
 * List bookings for a specific event
 */
export async function listBookingsForEvent(eventId: string): Promise<BookingEntity[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch bookings: ${error.message}`);
  }

  return data?.map(toBookingEntity) ?? [];
}

/**
 * List bookings for a specific vendor
 */
export async function listBookingsForVendor(vendorId: string): Promise<BookingEntity[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch bookings: ${error.message}`);
  }

  return data?.map(toBookingEntity) ?? [];
}

/**
 * List bookings for a specific customer
 */
export async function listBookingsForCustomer(customerId: string): Promise<BookingEntity[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch customer bookings: ${error.message}`);
  }

  return data?.map(toBookingEntity) ?? [];
}

/**
 * Get a single booking by ID
 */
export async function getBookingById(bookingId: string): Promise<BookingEntity | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch booking: ${error.message}`);
  }

  return data ? toBookingEntity(data) : null;
}

/**
 * Get booking with event details (for calculating days before event)
 */
export async function getBookingWithEvent(bookingId: string): Promise<{
  booking: BookingEntity;
  eventDate: string;
} | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select(`
      *,
      events:event_id (event_date)
    `)
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    booking: toBookingEntity(data),
    eventDate: data.events?.event_date as string,
  };
}

/**
 * Create booking requests with idempotency support
 */
export async function createBookingRequests(
  inputs: CreateBookingInput[],
  idempotencyKey?: string,
): Promise<{ bookings: BookingEntity[]; duplicates: boolean[] }> {
  const supabase = await createSupabaseServerClient();
  const bookings: BookingEntity[] = [];
  const duplicates: boolean[] = [];

  for (const input of inputs) {
    const key = idempotencyKey 
      ? `${idempotencyKey}:${input.vendorId}:${input.serviceType}`
      : `manual-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    const { data, error } = await supabase.rpc("submit_booking_request", {
      p_event_id: input.eventId,
      p_customer_id: input.customerId,
      p_vendor_id: input.vendorId,
      p_service_type: input.serviceType,
      p_quoted_price: input.quotedPrice,
      p_idempotency_key: key,
      p_metadata: {
        created_via: "web_app",
      },
    });

    if (error) {
      throw new Error(`Failed to create booking: ${error.message}`);
    }

    const result = data as { 
      success: boolean; 
      booking_id: string; 
      status: BookingStatus;
      is_duplicate: boolean;
      error?: string;
    };

    if (!result.success) {
      throw new Error(result.error || "Failed to create booking");
    }

    // Fetch the created booking
    const booking = await getBookingById(result.booking_id);
    if (booking) {
      bookings.push(booking);
      duplicates.push(result.is_duplicate);
    }
  }

  return { bookings, duplicates };
}

/**
 * Create a single booking request
 */
export async function createBooking(input: CreateBookingInput): Promise<BookingEntity> {
  const { bookings, duplicates } = await createBookingRequests([input]);
  
  if (bookings.length === 0) {
    if (duplicates[0]) {
      throw new Error("Duplicate booking request");
    }
    throw new Error("Failed to create booking request");
  }
  
  return bookings[0];
}

/**
 * Transition booking status with state machine enforcement
 * This is the primary method for status changes - use this instead of updateBookingStatus
 * for all state transitions to ensure proper validation and audit logging
 */
export async function transitionBookingStatus(
  bookingId: string,
  newStatus: BookingStatus,
  actorId: string,
  reason?: string,
  metadata?: Record<string, unknown>,
): Promise<BookingTransitionResult> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("transition_booking_status", {
    p_booking_id: bookingId,
    p_new_status: newStatus,
    p_actor_id: actorId,
    p_reason: reason,
    p_metadata: metadata || {},
  });

  if (error) {
    console.error("Error transitioning booking:", error);
    return {
      success: false,
      error: `Failed to transition booking: ${error.message}`,
    };
  }

  const result = data as {
    success: boolean;
    previous_status?: BookingStatus;
    new_status?: BookingStatus;
    version?: number;
    error?: string;
  };

  if (!result.success) {
    return {
      success: false,
      error: result.error || "Transition failed",
    };
  }

  // Fetch the updated booking
  const booking = await getBookingById(bookingId);

  return {
    success: true,
    booking: booking || undefined,
    previousStatus: result.previous_status,
    newVersion: result.version,
  };
}

/**
 * Update booking status (legacy method - prefer transitionBookingStatus)
 * Use this for simple status updates without full transition validation
 */
export async function updateBookingStatus(
  bookingId: string, 
  status: BookingStatus,
  options?: {
    actorId?: string;
    cancellationReason?: string;
    finalPrice?: number;
    platformFeeAmount?: number;
    vendorPayoutAmount?: number;
  }
): Promise<BookingEntity | null> {
  // If actorId is provided, use the state machine transition
  if (options?.actorId) {
    const result = await transitionBookingStatus(
      bookingId,
      status,
      options.actorId,
      options.cancellationReason,
    );
    return result.booking || null;
  }

  // Otherwise, fall back to direct update (for system operations)
  const supabase = await createSupabaseServerClient();
  
  const update: Record<string, unknown> = {
    status,
    responded_at: new Date().toISOString(),
  };

  if (status === "CUSTOMER_CANCELLED" || status === "VENDOR_CANCELLED") {
    update.cancelled_at = new Date().toISOString();
    update.cancellation_reason = options?.cancellationReason;
  }

  if (status === "PAID") {
    update.paid_at = new Date().toISOString();
    if (options?.finalPrice !== undefined) update.final_price = options.finalPrice;
    if (options?.platformFeeAmount !== undefined) update.platform_fee_amount = options.platformFeeAmount;
    if (options?.vendorPayoutAmount !== undefined) update.vendor_payout_amount = options.vendorPayoutAmount;
  }

  const { data, error } = await supabase
    .from("bookings")
    .update(update)
    .eq("id", bookingId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update booking: ${error.message}`);
  }

  return toBookingEntity(data);
}

/**
 * Mark booking as paid with payment details
 */
export async function markBookingAsPaid(
  bookingId: string,
  paymentDetails: {
    finalPrice: number;
    platformFeeAmount: number;
    vendorPayoutAmount: number;
    stripePaymentIntentId: string;
  },
): Promise<BookingEntity | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("bookings")
    .update({
      final_price: paymentDetails.finalPrice,
      platform_fee_amount: paymentDetails.platformFeeAmount,
      vendor_payout_amount: paymentDetails.vendorPayoutAmount,
      stripe_payment_intent_id: paymentDetails.stripePaymentIntentId,
      paid_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .select()
    .single();

  if (error) {
    console.error("Error marking booking as paid:", error);
    return null;
  }

  return toBookingEntity(data);
}

/**
 * Get booking transition history for audit
 */
export async function getBookingTransitionHistory(bookingId: string) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("booking_transition_logs")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching transition history:", error);
    throw new Error(`Failed to fetch transition history: ${error.message}`);
  }

  return data || [];
}

/**
 * Update booking with payment intent ID
 */
export async function updateBookingPaymentIntent(
  bookingId: string,
  paymentIntentId: string
): Promise<BookingEntity> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .update({
      stripe_payment_intent_id: paymentIntentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update booking payment intent: ${error.message}`);
  }

  return toBookingEntity(data);
}

/**
 * Update booking with payment details
 */
export async function updateBookingPaymentDetails(
  bookingId: string,
  params: {
    finalPrice: number;
    platformFeeAmount: number;
    vendorPayoutAmount: number;
    status: BookingStatus;
  }
): Promise<BookingEntity> {
  const supabase = await createSupabaseServerClient();
  
  const update: Record<string, unknown> = {
    final_price: params.finalPrice,
    platform_fee_amount: params.platformFeeAmount,
    vendor_payout_amount: params.vendorPayoutAmount,
    status: params.status,
    updated_at: new Date().toISOString(),
  };

  if (params.status === "PAID") {
    update.paid_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("bookings")
    .update(update)
    .eq("id", bookingId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update booking payment details: ${error.message}`);
  }

  return toBookingEntity(data);
}

/**
 * Get vendor's Stripe Connect account ID for a booking
 */
export async function getVendorStripeAccountId(bookingId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("bookings")
    .select(`
      vendor_id,
      vendor_profiles!inner(stripe_connect_account_id)
    `)
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const vendorProfiles = data.vendor_profiles as unknown as { stripe_connect_account_id: string | null }[] | null;
  const vendorData = vendorProfiles?.[0];
  return vendorData?.stripe_connect_account_id ?? null;
}



/**
 * Convert database row to BookingEntity
 */
function toBookingEntity(row: Record<string, unknown>): BookingEntity {
  return {
    id: row.id as string,
    eventId: row.event_id as string,
    customerId: row.customer_id as string,
    vendorId: row.vendor_id as string,
    serviceType: row.service_type as ServiceType,
    status: row.status as BookingStatus,
    quotedPrice: row.quoted_price as number,
    finalPrice: row.final_price as number | undefined,
    platformFeeAmount: row.platform_fee_amount as number | undefined,
    vendorPayoutAmount: row.vendor_payout_amount as number | undefined,
    requestSentAt: row.request_sent_at as string,
    expiresAt: row.expires_at as string,
    respondedAt: row.responded_at as string | undefined,
    paidAt: row.paid_at as string | undefined,
    cancelledAt: row.cancelled_at as string | undefined,
    stripePaymentIntentId: row.stripe_payment_intent_id as string | undefined,
  };
}
