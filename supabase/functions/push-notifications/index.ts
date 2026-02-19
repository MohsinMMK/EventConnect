import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Web Push VAPID configuration (to be set in environment variables)
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@eventconnect.com";

interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  actions?: Array<{ action: string; title: string }>;
  requireInteraction?: boolean;
  renotify?: boolean;
}

interface NotificationJob {
  userId: string;
  type: string;
  payload: PushPayload;
  channels: string[];
}

// Send push notification via Web Push Protocol
async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload
): Promise<{ success: boolean; error?: string }> {
  try {
    // Import the web-push library dynamically
    const webPush = await import("https://esm.sh/web-push@3.6.7");
    
    webPush.default.setVapidDetails(
      VAPID_SUBJECT,
      VAPID_PUBLIC_KEY!,
      VAPID_PRIVATE_KEY!
    );

    await webPush.default.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload)
    );

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    // Check if subscription is expired/invalid
    if (errorMessage.includes("expired") || errorMessage.includes("NotRegistered")) {
      return { success: false, error: "SUBSCRIPTION_EXPIRED" };
    }
    
    return { success: false, error: errorMessage };
  }
}

// Main handler
Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  // Only allow POST requests
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const body = await req.json() as NotificationJob | { batch: NotificationJob[] };
    const jobs = "batch" in body ? body.batch : [body];

    const results = [];

    for (const job of jobs) {
      const result = await processNotification(supabase, job);
      results.push(result);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      processed: results.length,
      results 
    }), {
      headers: { 
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage 
    }), {
      status: 500,
      headers: { 
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
});

async function processNotification(
  supabase: ReturnType<typeof createClient>,
  job: NotificationJob
) {
  const { userId, type, payload, channels } = job;

  // Get user's notification preferences
  const { data: prefs } = await supabase
    .from("notification_preferences")
    .select("push_enabled, email_enabled, in_app_enabled")
    .eq("user_id", userId)
    .eq("notification_type", type)
    .single();

  // Default to enabled if no preferences set
  const pushEnabled = prefs?.push_enabled ?? true;
  const emailEnabled = prefs?.email_enabled ?? true;
  const inAppEnabled = prefs?.in_app_enabled ?? true;

  const results: Record<string, boolean> = {};

  // Send push notification
  if (channels.includes("push") && pushEnabled) {
    results.push = await sendPushToUser(supabase, userId, payload);
  }

  // Create in-app notification
  if (channels.includes("in_app") && inAppEnabled) {
    results.inApp = await createInAppNotification(supabase, userId, type, payload);
  }

  // Send email (placeholder - would integrate with email service)
  if (channels.includes("email") && emailEnabled) {
    results.email = await sendEmailNotification(supabase, userId, payload);
  }

  return { userId, type, results };
}

async function sendPushToUser(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  payload: PushPayload
): Promise<boolean> {
  // Get user's push subscriptions
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error || !subscriptions || subscriptions.length === 0) {
    return false;
  }

  let anySuccess = false;
  const expiredEndpoints: string[] = [];

  for (const sub of subscriptions) {
    const result = await sendWebPush(sub, payload);
    
    if (result.success) {
      anySuccess = true;
    } else if (result.error === "SUBSCRIPTION_EXPIRED") {
      expiredEndpoints.push(sub.endpoint);
    }
  }

  // Clean up expired subscriptions
  if (expiredEndpoints.length > 0) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .in("endpoint", expiredEndpoints);
  }

  return anySuccess;
}

async function createInAppNotification(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  type: string,
  payload: PushPayload
): Promise<boolean> {
  const { error } = await supabase.from("notifications").insert({
    user_id: userId,
    notification_type: type,
    title: payload.title,
    body: payload.body,
    data: payload.data || {},
    channels: ["IN_APP"],
  });

  return !error;
}

async function sendEmailNotification(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  payload: PushPayload
): Promise<boolean> {
  // Placeholder for email integration
  // In production, this would call an email service like SendGrid, AWS SES, etc.
  console.log(`[EMAIL] To user ${userId}: ${payload.title} - ${payload.body}`);
  return true;
}
