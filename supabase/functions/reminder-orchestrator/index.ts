import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

interface ReminderResult {
  scheduled: number;
  sent: number;
  errors: string[];
}

interface NotificationPayload {
  title: string;
  body: string;
  tag: string;
  data: Record<string, unknown>;
  requireInteraction?: boolean;
}

// Main handler - triggered by cron job
Deno.serve(async (req: Request) => {
  // Verify cron secret if called from external source
  const cronSecret = req.headers.get("x-cron-secret");
  const expectedSecret = Deno.env.get("CRON_SECRET");
  
  if (expectedSecret && cronSecret !== expectedSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const result: ReminderResult = {
    scheduled: 0,
    sent: 0,
    errors: [],
  };

  try {
    // Process all reminder types
    await Promise.all([
      processEventReminders(supabase, result),
      processBookingExpiryReminders(supabase, result),
      processPaymentReminders(supabase, result),
      processPostEventReminders(supabase, result),
    ]);

    // Log the execution
    await supabase.from("cron_execution_logs").insert({
      function_name: "reminder-orchestrator",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: result.errors.length > 0 ? "partial" : "success",
      error_message: result.errors.length > 0 ? result.errors.join("; ") : null,
    }).catch(() => {
      // Silent fail for logging errors
    });

    return new Response(JSON.stringify({ 
      success: true, 
      result 
    }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    result.errors.push(errorMessage);

    // Log the failed execution
    await supabase.from("cron_execution_logs").insert({
      function_name: "reminder-orchestrator",
      executed_at: new Date().toISOString(),
      result: JSON.stringify(result),
      status: "error",
      error_message: errorMessage,
    }).catch(() => {
      // Silent fail for logging errors
    });

    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage,
      result 
    }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});

// Process event reminders (7 days, 1 day, day of)
async function processEventReminders(
  supabase: ReturnType<typeof createClient>,
  result: ReminderResult
): Promise<void> {
  const now = new Date();
  
  // Find events that need reminders
  const reminderTypes = [
    { type: "EVENT_7_DAYS", daysBefore: 7 },
    { type: "EVENT_1_DAY", daysBefore: 1 },
    { type: "EVENT_TODAY", daysBefore: 0 },
  ];

  for (const { type, daysBefore } of reminderTypes) {
    const targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + daysBefore);
    const targetDateStr = targetDate.toISOString().split("T")[0];

    // Get events happening on target date with confirmed bookings
    const { data: events, error } = await supabase
      .from("events")
      .select(`
        id,
        event_name,
        event_date,
        customer_id,
        bookings!inner(id, vendor_id, status)
      `)
      .eq("event_date", targetDateStr)
      .in("bookings.status", ["PAID", "COMPLETED"]);

    if (error) {
      result.errors.push(`Event reminders (${type}): ${error.message}`);
      continue;
    }

    for (const event of events || []) {
      // Check if reminder already scheduled
      const { data: existing } = await supabase
        .from("scheduled_reminders")
        .select("id")
        .eq("event_id", event.id)
        .eq("reminder_type", type)
        .is("cancelled_at", null)
        .maybeSingle();

      if (existing) continue;

      // Schedule reminder
      const { error: insertError } = await supabase
        .from("scheduled_reminders")
        .insert({
          reminder_type: type,
          user_id: event.customer_id,
          event_id: event.id,
          scheduled_for: daysBefore === 0 
            ? new Date(targetDate.setHours(8, 0, 0, 0)).toISOString() // 8 AM on event day
            : new Date(now.getTime() + 60 * 60 * 1000).toISOString(), // 1 hour from now
        });

      if (insertError) {
        result.errors.push(`Schedule event reminder: ${insertError.message}`);
      } else {
        result.scheduled++;
      }
    }
  }

  // Send pending reminders that are due
  await sendPendingReminders(supabase, result, "EVENT");
}

// Process booking expiry reminders
async function processBookingExpiryReminders(
  supabase: ReturnType<typeof createClient>,
  result: ReminderResult
): Promise<void> {
  const now = new Date();

  // Find pending bookings expiring soon
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select(`
      id,
      expires_at,
      vendor_id,
      vendor:vendor_profiles(user_id)
    `)
    .eq("status", "PENDING")
    .gt("expires_at", now.toISOString())
    .lte("expires_at", new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString()); // Within 2 hours

  if (error) {
    result.errors.push(`Expiry reminders: ${error.message}`);
    return;
  }

  for (const booking of bookings || []) {
    const expiresAt = new Date(booking.expires_at);
    const minutesUntilExpiry = Math.floor((expiresAt.getTime() - now.getTime()) / (60 * 1000));

    let reminderType: string;
    if (minutesUntilExpiry <= 15) {
      reminderType = "BOOKING_EXPIRY_15MIN";
    } else if (minutesUntilExpiry <= 60) {
      reminderType = "BOOKING_EXPIRY_1H";
    } else {
      continue;
    }

    // Check if reminder already sent
    const { data: existing } = await supabase
      .from("scheduled_reminders")
      .select("id")
      .eq("booking_id", booking.id)
      .eq("reminder_type", reminderType)
      .is("cancelled_at", null)
      .maybeSingle();

    if (existing) continue;

    // Get vendor user ID
    const vendorUserId = (booking.vendor as unknown as { user_id: string })?.user_id;
    if (!vendorUserId) continue;

    // Schedule reminder
    const { error: insertError } = await supabase
      .from("scheduled_reminders")
      .insert({
        reminder_type: reminderType,
        user_id: vendorUserId,
        booking_id: booking.id,
        scheduled_for: new Date(now.getTime() + 5 * 60 * 1000).toISOString(), // 5 minutes
      });

    if (insertError) {
      result.errors.push(`Schedule expiry reminder: ${insertError.message}`);
    } else {
      result.scheduled++;
    }
  }

  // Send pending reminders
  await sendPendingReminders(supabase, result, "BOOKING_EXPIRY");
}

// Process payment reminders
async function processPaymentReminders(
  supabase: ReturnType<typeof createClient>,
  result: ReminderResult
): Promise<void> {
  const now = new Date();
  const reminderWindow = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago

  // Find accepted bookings not paid within 24 hours
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("id, customer_id, responded_at")
    .eq("status", "ACCEPTED")
    .lte("responded_at", reminderWindow.toISOString())
    .gt("responded_at", new Date(reminderWindow.getTime() - 60 * 60 * 1000).toISOString());

  if (error) {
    result.errors.push(`Payment reminders: ${error.message}`);
    return;
  }

  for (const booking of bookings || []) {
    // Check if reminder already sent
    const { data: existing } = await supabase
      .from("scheduled_reminders")
      .select("id")
      .eq("booking_id", booking.id)
      .eq("reminder_type", "PAYMENT_REMINDER")
      .is("cancelled_at", null)
      .maybeSingle();

    if (existing) continue;

    // Schedule reminder
    const { error: insertError } = await supabase
      .from("scheduled_reminders")
      .insert({
        reminder_type: "PAYMENT_REMINDER",
        user_id: booking.customer_id,
        booking_id: booking.id,
        scheduled_for: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      result.errors.push(`Schedule payment reminder: ${insertError.message}`);
    } else {
      result.scheduled++;
    }
  }

  // Send pending reminders
  await sendPendingReminders(supabase, result, "PAYMENT_REMINDER");
}

// Process post-event reminders (review requests, referrals)
async function processPostEventReminders(
  supabase: ReturnType<typeof createClient>,
  result: ReminderResult
): Promise<void> {
  const now = new Date();

  // Review requests (3 days after event)
  const reviewWindowStart = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
  const reviewWindowEnd = new Date(reviewWindowStart.getTime() + 60 * 60 * 1000);

  const { data: completedEvents, error } = await supabase
    .from("events")
    .select("id, customer_id, event_date")
    .eq("status", "COMPLETED")
    .lte("event_date", reviewWindowStart.toISOString().split("T")[0])
    .gt("event_date", new Date(reviewWindowStart.getTime() - 24 * 60 * 60 * 1000).toISOString().split("T")[0]);

  if (error) {
    result.errors.push(`Post-event reminders: ${error.message}`);
    return;
  }

  for (const event of completedEvents || []) {
    // Check if review request already sent
    const { data: existing } = await supabase
      .from("scheduled_reminders")
      .select("id")
      .eq("event_id", event.id)
      .eq("reminder_type", "REVIEW_REQUEST")
      .is("cancelled_at", null)
      .maybeSingle();

    if (existing) continue;

    // Schedule review request
    const { error: insertError } = await supabase
      .from("scheduled_reminders")
      .insert({
        reminder_type: "REVIEW_REQUEST",
        user_id: event.customer_id,
        event_id: event.id,
        scheduled_for: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      result.errors.push(`Schedule review request: ${insertError.message}`);
    } else {
      result.scheduled++;
    }
  }

  // Referral requests (1 week after event)
  const referralWindowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  
  const { data: referralEvents, error: referralError } = await supabase
    .from("events")
    .select("id, customer_id, event_date")
    .eq("status", "COMPLETED")
    .lte("event_date", referralWindowStart.toISOString().split("T")[0])
    .gt("event_date", new Date(referralWindowStart.getTime() - 24 * 60 * 60 * 1000).toISOString().split("T")[0]);

  if (referralError) {
    result.errors.push(`Referral reminders: ${referralError.message}`);
    return;
  }

  for (const event of referralEvents || []) {
    const { data: existing } = await supabase
      .from("scheduled_reminders")
      .select("id")
      .eq("event_id", event.id)
      .eq("reminder_type", "REFERRAL_REQUEST")
      .is("cancelled_at", null)
      .maybeSingle();

    if (existing) continue;

    const { error: insertError } = await supabase
      .from("scheduled_reminders")
      .insert({
        reminder_type: "REFERRAL_REQUEST",
        user_id: event.customer_id,
        event_id: event.id,
        scheduled_for: new Date(now.getTime() + 5 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      result.errors.push(`Schedule referral request: ${insertError.message}`);
    } else {
      result.scheduled++;
    }
  }

  // Send pending reminders
  await sendPendingReminders(supabase, result, "REVIEW_REQUEST");
  await sendPendingReminders(supabase, result, "REFERRAL_REQUEST");
}

// Send pending reminders that are due
async function sendPendingReminders(
  supabase: ReturnType<typeof createClient>,
  result: ReminderResult,
  reminderTypePrefix: string
): Promise<void> {
  const now = new Date().toISOString();

  const { data: pendingReminders, error } = await supabase
    .from("scheduled_reminders")
    .select(`
      id,
      reminder_type,
      user_id,
      booking_id,
      event_id
    `)
    .lte("scheduled_for", now)
    .is("sent_at", null)
    .is("cancelled_at", null)
    .like("reminder_type", `${reminderTypePrefix}%`);

  if (error) {
    result.errors.push(`Fetch pending reminders: ${error.message}`);
    return;
  }

  for (const reminder of pendingReminders || []) {
    const payload = buildNotificationPayload(reminder.reminder_type, reminder);
    
    if (!payload) {
      // Cancel invalid reminders
      await supabase
        .from("scheduled_reminders")
        .update({ cancelled_at: now })
        .eq("id", reminder.id);
      continue;
    }

    // Send notification via push-notifications function
    try {
      const response = await fetch(
        `${Deno.env.get("SUPABASE_URL")}/functions/v1/push-notifications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          },
          body: JSON.stringify({
            userId: reminder.user_id,
            type: reminder.reminder_type,
            payload,
            channels: ["push", "in_app"],
          }),
        }
      );

      if (response.ok) {
        // Mark as sent
        await supabase
          .from("scheduled_reminders")
          .update({ sent_at: now })
          .eq("id", reminder.id);
        
        result.sent++;
      } else {
        result.errors.push(`Send reminder ${reminder.id}: HTTP ${response.status}`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      result.errors.push(`Send reminder ${reminder.id}: ${errorMessage}`);
    }
  }
}

// Build notification payload based on reminder type
function buildNotificationPayload(
  reminderType: string,
  reminder: { booking_id?: string; event_id?: string }
): NotificationPayload | null {
  const payloads: Record<string, NotificationPayload> = {
    EVENT_7_DAYS: {
      title: "📅 Your event is in one week!",
      body: "Your event is coming up. Review your bookings and confirm details with vendors.",
      tag: "event-reminder",
      data: { eventId: reminder.event_id, action: "/my-events" },
    },
    EVENT_1_DAY: {
      title: "🎉 Tomorrow is your event!",
      body: "Final reminder - your event is tomorrow. Check your timeline and enjoy!",
      tag: "event-reminder",
      data: { eventId: reminder.event_id, action: "/my-events" },
    },
    EVENT_TODAY: {
      title: "🎊 Today is the day!",
      body: "Your event is today. Have an amazing celebration!",
      tag: "event-today",
      data: { eventId: reminder.event_id, action: "/my-events" },
      requireInteraction: true,
    },
    BOOKING_EXPIRY_1H: {
      title: "⏰ Booking request expires in 1 hour",
      body: "You have a pending booking request that expires soon. Respond now to secure the booking!",
      tag: "booking-expiry",
      data: { bookingId: reminder.booking_id, action: "/vendor/bookings" },
      requireInteraction: true,
    },
    BOOKING_EXPIRY_15MIN: {
      title: "⚠️ Final warning: Booking expires in 15 minutes",
      body: "This is your last chance to respond to a pending booking request before it expires!",
      tag: "booking-expiry-urgent",
      data: { bookingId: reminder.booking_id, action: "/vendor/bookings" },
      requireInteraction: true,
    },
    PAYMENT_REMINDER: {
      title: "💳 Complete your payment",
      body: "A vendor has accepted your booking. Complete payment within 24 hours to secure your spot.",
      tag: "payment-reminder",
      data: { bookingId: reminder.booking_id, action: "/my-events" },
    },
    REVIEW_REQUEST: {
      title: "⭐ How was your event?",
      body: "Your event has concluded. Please take a moment to review your vendors.",
      tag: "review-request",
      data: { eventId: reminder.event_id, action: "/my-events" },
    },
    REFERRAL_REQUEST: {
      title: "🎁 Share the love",
      body: "Enjoyed your event? Refer a friend and you both get $25 credit!",
      tag: "referral-request",
      data: { eventId: reminder.event_id, action: "/referrals" },
    },
  };

  return payloads[reminderType] || null;
}
