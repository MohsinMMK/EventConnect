"use client";

import { useRef, useEffect, useCallback, useMemo, useState } from "react";
import { MessageEntity } from "@/types/domain";
import { MessageBubble } from "./message-bubble";
import { Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MessageListProps {
  messages: MessageEntity[];
  currentUserId: string;
  isLoading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  otherPartyName?: string;
  error?: string | null;
  onRetry?: () => void;
}

/**
 * Group messages by date for date separators
 */
function groupMessagesByDate(messages: MessageEntity[]): Map<string, MessageEntity[]> {
  const groups = new Map<string, MessageEntity[]>();
  
  messages.forEach((message) => {
    const date = new Date(message.createdAt);
    const dateKey = date.toDateString();
    
    if (!groups.has(dateKey)) {
      groups.set(dateKey, []);
    }
    groups.get(dateKey)!.push(message);
  });
  
  return groups;
}

/**
 * Format date for separator
 */
function formatDateSeparator(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  
  const isToday = date.toDateString() === now.toDateString();
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  
  const isThisYear = date.getFullYear() === now.getFullYear();
  
  if (isToday) return "Today";
  if (isYesterday) return "Yesterday";
  
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    ...(isThisYear ? {} : { year: "numeric" }),
  });
}

/**
 * MessageList - Displays messages with infinite scroll and date separators
 * 
 * Features:
 * - Chronological message display
 * - Load more on scroll up (pagination)
 * - Auto-scroll to bottom on new messages
 * - Date separators ("Today", "Yesterday", "Feb 22")
 * - Uses MessageBubble for each message
 */
export function MessageList({
  messages,
  currentUserId,
  isLoading,
  hasMore,
  onLoadMore,
  otherPartyName = "Other",
  error,
  onRetry,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [isNearTop, setIsNearTop] = useState(false);
  const previousMessagesLength = useRef(messages.length);
  const previousScrollHeight = useRef(0);

  // Group messages by date
  const groupedMessages = useMemo(() => {
    return groupMessagesByDate(messages);
  }, [messages]);

  // Get sorted date keys
  const sortedDates = useMemo(() => {
    return Array.from(groupedMessages.keys()).sort(
      (a, b) => new Date(a).getTime() - new Date(b).getTime()
    );
  }, [groupedMessages]);

  // Check if user is near bottom of scroll
  const checkIfNearBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) return true;
    
    const threshold = 100; // pixels from bottom
    return container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
  }, []);

  // Handle scroll events
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    // Check if near top for loading more
    const nearTop = container.scrollTop < 50;
    setIsNearTop(nearTop);

    // Update auto-scroll based on user position
    setShouldAutoScroll(checkIfNearBottom());

    // Load more when near top
    if (nearTop && hasMore && !isLoading) {
      previousScrollHeight.current = container.scrollHeight;
      onLoadMore();
    }
  }, [hasMore, isLoading, onLoadMore, checkIfNearBottom]);

  // Scroll to bottom on initial load and new messages
  useEffect(() => {
    const hasNewMessages = messages.length > previousMessagesLength.current;
    previousMessagesLength.current = messages.length;

    if (shouldAutoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: hasNewMessages ? "smooth" : "auto" });
    }
  }, [messages.length, shouldAutoScroll]);

  // Maintain scroll position after loading more
  useEffect(() => {
    if (isLoading && isNearTop && containerRef.current) {
      const container = containerRef.current;
      const newScrollHeight = container.scrollHeight;
      const scrollDiff = newScrollHeight - previousScrollHeight.current;
      container.scrollTop = scrollDiff + 50; // Add some buffer
    }
  }, [isLoading, isNearTop, messages.length]);

  // Show empty state
  if (!isLoading && messages.length === 0 && !error) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center p-8 text-center"
        role="log"
        aria-label="Message history"
        aria-live="polite"
      >
        <div className="rounded-full bg-zinc-100 p-4">
          <svg
            className="size-8 text-zinc-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>
        <p className="mt-4 text-sm text-zinc-500">
          No messages yet. Start the conversation!
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto p-4 space-y-4"
      role="log"
      aria-label="Message history"
      aria-live="polite"
      aria-atomic="false"
    >
      {/* Load more indicator */}
      {hasMore && (
        <div className="flex justify-center py-2">
          {isLoading && isNearTop ? (
            <Loader2 className="size-5 animate-spin text-zinc-400" aria-label="Loading more messages" />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={onLoadMore}
              disabled={isLoading}
              className="text-xs text-zinc-500"
            >
              Load more messages
            </Button>
          )}
        </div>
      )}

      {/* Error state */}
      {error && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-center"
          role="alert"
        >
          <div className="flex items-center justify-center gap-2 text-red-700">
            <AlertCircle className="size-4" aria-hidden="true" />
            <p className="text-sm">{error}</p>
          </div>
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="mt-2"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Messages grouped by date */}
      {sortedDates.map((dateKey) => (
        <div key={dateKey} className="space-y-3">
          {/* Date separator */}
          <div className="flex items-center justify-center">
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-500">
              {formatDateSeparator(dateKey)}
            </span>
          </div>

          {/* Messages for this date */}
          <div className="space-y-3">
            {groupedMessages.get(dateKey)?.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.senderId === currentUserId}
                senderName={otherPartyName}
                showReadReceipt={true}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Scroll anchor */}
      <div ref={bottomRef} aria-hidden="true" />
    </div>
  );
}
