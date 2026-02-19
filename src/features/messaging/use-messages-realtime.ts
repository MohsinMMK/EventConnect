"use client";

import { useEffect, useState, useCallback } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { MessageEntity } from "@/types/domain";

interface UseMessagesRealtimeOptions {
  bookingId: string;
  currentUserId: string;
  onNewMessage?: (message: MessageEntity) => void;
}

interface UseMessagesRealtimeReturn {
  messages: MessageEntity[];
  isLoading: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  markAsRead: () => Promise<void>;
  unreadCount: number;
  isSending: boolean;
  error: string | null;
}

export function useMessagesRealtime({
  bookingId,
  currentUserId,
  onNewMessage,
}: UseMessagesRealtimeOptions): UseMessagesRealtimeReturn {
  const [messages, setMessages] = useState<MessageEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createBrowserSupabaseClient();

  // Fetch initial messages
  const fetchMessages = useCallback(async (cursor?: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(
        `/api/messages?bookingId=${bookingId}${cursor ? `&cursor=${cursor}` : ""}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch messages");
      }

      const data = await response.json();

      if (cursor) {
        // Prepend older messages
        setMessages((prev) => [...data.messages, ...prev]);
      } else {
        setMessages(data.messages);
      }

      setHasMore(data.hasMore);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch messages");
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  // Load more (pagination)
  const loadMore = useCallback(async () => {
    if (!hasMore || !nextCursor || isLoading) return;
    await fetchMessages(nextCursor);
  }, [hasMore, nextCursor, isLoading, fetchMessages]);

  // Send message with optimistic update
  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isSending) return;

    const trimmedContent = content.trim();
    const optimisticId = `temp-${Date.now()}`;
    
    // Optimistic update
    const optimisticMessage: MessageEntity = {
      id: optimisticId,
      bookingId,
      senderId: currentUserId,
      content: trimmedContent,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setIsSending(true);

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, content: trimmedContent }),
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const newMessage = await response.json();

      // Replace optimistic message with real one
      setMessages((prev) =>
        prev.map((msg) => (msg.id === optimisticId ? newMessage : msg))
      );
    } catch (err) {
      // Remove optimistic message on error
      setMessages((prev) => prev.filter((msg) => msg.id !== optimisticId));
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setIsSending(false);
    }
  }, [bookingId, currentUserId, isSending]);

  // Mark messages as read
  const markAsRead = useCallback(async () => {
    try {
      await fetch("/api/messages/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });

      setUnreadCount(0);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.senderId !== currentUserId ? { ...msg, isRead: true } : msg
        )
      );
    } catch (err) {
      console.error("Failed to mark messages as read:", err);
    }
  }, [bookingId, currentUserId]);

  // Subscribe to realtime messages
  useEffect(() => {
    if (!bookingId) return;

    // Fetch initial messages
    fetchMessages();

    // Subscribe to new messages
    const channel = supabase
      .channel(`messages:${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          const newMessage: MessageEntity = {
            id: payload.new.id,
            bookingId: payload.new.booking_id,
            senderId: payload.new.sender_id,
            content: payload.new.content,
            isRead: payload.new.is_read,
            createdAt: payload.new.created_at,
          };

          // Don't add if it's our own optimistic message (already added)
          setMessages((prev) => {
            const exists = prev.some((m) => m.id === newMessage.id);
            if (exists) return prev;
            
            // Check for optimistic message to replace
            const optimisticIndex = prev.findIndex(
              (m) =>
                m.id.startsWith("temp-") &&
                m.content === newMessage.content &&
                m.senderId === newMessage.senderId
            );
            
            if (optimisticIndex >= 0) {
              const updated = [...prev];
              updated[optimisticIndex] = newMessage;
              return updated;
            }
            
            return [...prev, newMessage];
          });

          // Update unread count if from other party
          if (newMessage.senderId !== currentUserId) {
            setUnreadCount((prev) => prev + 1);
            onNewMessage?.(newMessage);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === payload.new.id
                ? { ...msg, isRead: payload.new.is_read }
                : msg
            )
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [bookingId, currentUserId, fetchMessages, onNewMessage, supabase]);

  // Get unread count on mount
  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const response = await fetch(
          `/api/messages/unread?bookingId=${bookingId}`
        );
        if (response.ok) {
          const data = await response.json();
          setUnreadCount(data.count);
        }
      } catch (err) {
        console.error("Failed to fetch unread count:", err);
      }
    };

    fetchUnreadCount();
  }, [bookingId]);

  return {
    messages,
    isLoading,
    hasMore,
    loadMore,
    sendMessage,
    markAsRead,
    unreadCount,
    isSending,
    error,
  };
}
