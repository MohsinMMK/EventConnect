"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type NotificationType = Database["public"]["Enums"]["notification_type"];

export interface NotificationPreference {
  notificationType: NotificationType;
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  deliveredAt: string | null;
  readAt: string | null;
  clickedAt: string | null;
  createdAt: string;
}

// Subscribe to push notifications
export async function subscribeToPushNotifications(
  subscription: PushSubscriptionJSON
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: user.id,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys?.p256dh || "",
    auth: subscription.keys?.auth || "",
    device_info: {
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "server",
    },
  }, {
    onConflict: "user_id,endpoint",
  });

  if (error) {
    console.error("Error subscribing to push notifications:", error);
    return { success: false, error: error.message };
  }

  // Initialize default notification preferences if not set
  await initializeDefaultPreferences(supabase, user.id);

  return { success: true };
}

// Unsubscribe from push notifications
export async function unsubscribeFromPushNotifications(
  endpoint: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", endpoint);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Get user's notification preferences
export async function getNotificationPreferences(): Promise<NotificationPreference[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("notification_preferences")
    .select("notification_type, push_enabled, email_enabled, in_app_enabled")
    .eq("user_id", user.id);

  if (error || !data) {
    return [];
  }

  return data.map(pref => ({
    notificationType: pref.notification_type as NotificationType,
    pushEnabled: pref.push_enabled,
    emailEnabled: pref.email_enabled,
    inAppEnabled: pref.in_app_enabled,
  }));
}

// Update notification preference
export async function updateNotificationPreference(
  notificationType: NotificationType,
  updates: { pushEnabled?: boolean; emailEnabled?: boolean; inAppEnabled?: boolean }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("notification_preferences")
    .upsert({
      user_id: user.id,
      notification_type: notificationType,
      push_enabled: updates.pushEnabled ?? true,
      email_enabled: updates.emailEnabled ?? true,
      in_app_enabled: updates.inAppEnabled ?? true,
    }, {
      onConflict: "user_id,notification_type",
    });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Get user's notifications
export async function getNotifications(
  options: { unreadOnly?: boolean; limit?: number } = {}
): Promise<Notification[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  let query = supabase
    .from("notifications")
    .select("id, notification_type, title, body, data, delivered_at, read_at, clicked_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (options.unreadOnly) {
    query = query.is("read_at", null);
  }

  if (options.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error || !data) {
    return [];
  }

  return data.map(n => ({
    id: n.id,
    type: n.notification_type as NotificationType,
    title: n.title,
    body: n.body,
    data: n.data as Record<string, unknown>,
    deliveredAt: n.delivered_at,
    readAt: n.read_at,
    clickedAt: n.clicked_at,
    createdAt: n.created_at,
  }));
}

// Mark notification as read
export async function markNotificationAsRead(
  notificationId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Mark all notifications as read
export async function markAllNotificationsAsRead(): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// Get unread notification count
export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return 0;
  }

  const { count, error } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    return 0;
  }

  return count || 0;
}

// Initialize default notification preferences
async function initializeDefaultPreferences(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string
): Promise<void> {
  const notificationTypes: NotificationType[] = [
    "NEW_BOOKING_REQUEST",
    "BOOKING_EXPIRY_WARNING",
    "PAYMENT_RECEIVED",
    "VENDOR_ACCEPTED",
    "VENDOR_REJECTED",
    "PAYMENT_REMINDER",
    "EVENT_REMINDER",
    "REVIEW_REQUEST",
    "DISPUTE_RAISED",
    "HIGH_VALUE_BOOKING",
    "SYSTEM_ANNOUNCEMENT",
  ];

  const preferences = notificationTypes.map(type => ({
    user_id: userId,
    notification_type: type,
    push_enabled: true,
    email_enabled: true,
    in_app_enabled: true,
  }));

  await supabase
    .from("notification_preferences")
    .upsert(preferences, {
      onConflict: "user_id,notification_type",
      ignoreDuplicates: true,
    });
}

// Get VAPID public key for client-side subscription
export async function getVapidPublicKey(): Promise<string | null> {
  // This should be set in environment variables
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  return key || null;
}
