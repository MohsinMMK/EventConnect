"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MessageEntity } from "@/types/domain";

export interface MessageWithSender extends MessageEntity {
  sender: {
    id: string;
    full_name: string;
    role: string;
  };
}

export interface MessagesPaginationResult {
  messages: MessageWithSender[];
  hasMore: boolean;
  nextCursor?: string;
}

const MESSAGES_PER_PAGE = 20;

/**
 * Fetch messages for a booking with pagination (newest first)
 */
export async function getMessagesForBooking(
  bookingId: string,
  cursor?: string
): Promise<MessagesPaginationResult> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("messages")
    .select(`
      *,
      sender:sender_id(id, full_name, role)
    `)
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false })
    .limit(MESSAGES_PER_PAGE + 1);

  if (cursor) {
    query = query.lt("created_at", cursor);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching messages:", error);
    throw new Error("Failed to fetch messages");
  }

  const messages = (data || []).map((msg) => ({
    id: msg.id,
    bookingId: msg.booking_id,
    senderId: msg.sender_id,
    content: msg.content,
    isRead: msg.is_read,
    createdAt: msg.created_at,
    sender: msg.sender,
  })) as MessageWithSender[];

  const hasMore = messages.length > MESSAGES_PER_PAGE;
  const resultMessages = hasMore ? messages.slice(0, MESSAGES_PER_PAGE) : messages;

  // Reverse to show oldest first in UI
  resultMessages.reverse();

  return {
    messages: resultMessages,
    hasMore,
    nextCursor: hasMore && resultMessages.length > 0 
      ? resultMessages[0].createdAt 
      : undefined,
  };
}

/**
 * Send a message in a booking conversation
 */
export async function sendMessage(
  bookingId: string,
  senderId: string,
  content: string
): Promise<MessageEntity> {
  const supabase = await createSupabaseServerClient();

  // Verify sender is part of this booking
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id")
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    throw new Error("Booking not found");
  }

  // Get vendor's user_id to check if sender is vendor
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("user_id")
    .eq("id", booking.vendor_id)
    .single();

  const isCustomer = booking.customer_id === senderId;
  const isVendor = vendor?.user_id === senderId;

  if (!isCustomer && !isVendor) {
    throw new Error("Unauthorized: You are not a participant in this booking");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      booking_id: bookingId,
      sender_id: senderId,
      content: content.trim(),
      is_read: false,
    })
    .select()
    .single();

  if (error) {
    console.error("Error sending message:", error);
    throw new Error("Failed to send message");
  }

  return {
    id: data.id,
    bookingId: data.booking_id,
    senderId: data.sender_id,
    content: data.content,
    isRead: data.is_read,
    createdAt: data.created_at,
  };
}

/**
 * Mark messages as read for a booking
 */
export async function markMessagesAsRead(
  bookingId: string,
  readerId: string
): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("booking_id", bookingId)
    .neq("sender_id", readerId)
    .eq("is_read", false)
    .select();

  if (error) {
    console.error("Error marking messages as read:", error);
    throw new Error("Failed to mark messages as read");
  }

  return data?.length || 0;
}

/**
 * Get unread message count for a booking
 */
export async function getUnreadCount(bookingId: string, userId: string): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { count, error } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .neq("sender_id", userId)
    .eq("is_read", false);

  if (error) {
    console.error("Error getting unread count:", error);
    return 0;
  }

  return count || 0;
}

/**
 * Get booking participants (for determining other party)
 */
export async function getBookingParticipants(bookingId: string): Promise<{
  customerId: string;
  vendorId: string;
  vendorUserId?: string;
} | null> {
  const supabase = await createSupabaseServerClient();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id")
    .eq("id", bookingId)
    .single();

  if (error || !booking) {
    return null;
  }

  // Get vendor's user_id
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("user_id")
    .eq("id", booking.vendor_id)
    .single();

  return {
    customerId: booking.customer_id,
    vendorId: booking.vendor_id,
    vendorUserId: vendor?.user_id,
  };
}
