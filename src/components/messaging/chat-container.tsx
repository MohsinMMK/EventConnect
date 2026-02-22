"use client";

import { useEffect, useCallback } from "react";
import { MessageEntity } from "@/types/domain";
import { useMessagesRealtime } from "@/features/messaging/use-messages-realtime";
import { MessageList } from "./message-list";
import { MessageInput } from "./message-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAnnounce } from "@/hooks/use-announce";
import { Loader2, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatContainerProps {
  bookingId: string;
  currentUserId: string;
  otherPartyName: string;
  className?: string;
}

/**
 * Loading skeleton for initial load
 */
function ChatSkeleton() {
  return (
    <div className="flex h-[500px] flex-col">
      <div className="flex-1 space-y-4 p-4">
        {/* Date separator skeleton */}
        <div className="flex justify-center">
          <div className="h-5 w-16 animate-pulse rounded-full bg-zinc-200" />
        </div>
        
        {/* Message skeletons */}
        <div className="flex justify-start">
          <div className="h-16 w-2/3 animate-pulse rounded-2xl rounded-bl-md bg-zinc-200" />
        </div>
        <div className="flex justify-end">
          <div className="h-12 w-1/2 animate-pulse rounded-2xl rounded-br-md bg-zinc-200" />
        </div>
        <div className="flex justify-start">
          <div className="h-20 w-3/4 animate-pulse rounded-2xl rounded-bl-md bg-zinc-200" />
        </div>
      </div>
      
      {/* Input skeleton */}
      <div className="border-t border-zinc-200 p-3">
        <div className="flex gap-2">
          <div className="h-11 flex-1 animate-pulse rounded-xl bg-zinc-200" />
          <div className="h-11 w-11 animate-pulse rounded-xl bg-zinc-200" />
        </div>
      </div>
    </div>
  );
}

/**
 * ChatContainer - Main chat layout component
 * 
 * Features:
 * - Orchestrates all messaging sub-components
 * - Manages loading, error, and empty states
 * - Handles real-time message updates
 * - Announces new messages for accessibility
 * - Auto-marks messages as read
 */
export function ChatContainer({
  bookingId,
  currentUserId,
  otherPartyName,
  className,
}: ChatContainerProps) {
  const announce = useAnnounce();

  const {
    messages,
    isLoading,
    hasMore,
    loadMore,
    sendMessage,
    markAsRead,
    unreadCount,
    isSending,
    error,
  } = useMessagesRealtime({
    bookingId,
    currentUserId,
    onNewMessage: useCallback(
      (message: MessageEntity) => {
        announce(
          `New message from ${otherPartyName}: ${message.content.slice(0, 100)}`,
          "polite"
        );
      },
      [announce, otherPartyName]
    ),
  });

  // Mark messages as read when component mounts and when new messages arrive
  useEffect(() => {
    if (unreadCount > 0) {
      markAsRead();
    }
  }, [unreadCount, markAsRead]);

  // Announce send success
  const handleSend = useCallback(
    async (content: string) => {
      await sendMessage(content);
      announce("Message sent", "polite");
    },
    [sendMessage, announce]
  );

  // Retry loading messages
  const handleRetry = useCallback(() => {
    window.location.reload();
  }, []);

  return (
    <Card className={cn("flex flex-col overflow-hidden", className)}>
      {/* Header */}
      <CardHeader className="border-b border-zinc-200 bg-white pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full bg-sky-100">
            <MessageSquare className="size-5 text-sky-600" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <CardTitle as="h1" className="text-lg">
              Chat with {otherPartyName}
            </CardTitle>
            <p className="text-xs text-zinc-500">
              Booking conversation • Pre-payment communication in-app only
            </p>
          </div>
          {unreadCount > 0 && (
            <span 
              className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-medium text-white"
              aria-label={`${unreadCount} unread messages`}
            >
              {unreadCount}
            </span>
          )}
        </div>
      </CardHeader>

      {/* Chat content */}
      <CardContent className="flex flex-1 flex-col p-0">
        {isLoading && messages.length === 0 ? (
          <ChatSkeleton />
        ) : (
          <>
            {/* Message list */}
            <MessageList
              messages={messages}
              currentUserId={currentUserId}
              isLoading={isLoading}
              hasMore={hasMore}
              onLoadMore={loadMore}
              otherPartyName={otherPartyName}
              error={error}
              onRetry={handleRetry}
            />

            {/* Message input */}
            <MessageInput
              onSend={handleSend}
              isSending={isSending}
              isDisabled={!!error && messages.length === 0}
              placeholder={`Message ${otherPartyName}...`}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
