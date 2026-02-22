"use client";

import { useMemo } from "react";
import { MessageEntity } from "@/types/domain";
import { ReadReceipt } from "./read-receipt";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  message: MessageEntity;
  isOwn: boolean;
  senderName?: string;
  showReadReceipt?: boolean;
}

/**
 * Format timestamp for display
 * - Today: "Today 10:32 AM"
 * - Yesterday: "Yesterday"
 * - This year: "Feb 22"
 * - Other years: "Feb 22, 2023"
 */
function formatTimestamp(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  
  const isToday = date.toDateString() === now.toDateString();
  
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  
  const isThisYear = date.getFullYear() === now.getFullYear();
  
  const timeString = date.toLocaleTimeString([], { 
    hour: "2-digit", 
    minute: "2-digit" 
  });
  
  if (isToday) {
    return `Today ${timeString}`;
  }
  
  if (isYesterday) {
    return "Yesterday";
  }
  
  const dateString_formatted = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    ...(isThisYear ? {} : { year: "numeric" }),
  });
  
  return `${dateString_formatted} ${timeString}`;
}

/**
 * MessageBubble - Individual message display
 * 
 * Features:
 * - Different styling for own vs other messages
 * - Shows sender name for other messages
 * - Displays timestamp
 * - Shows read receipt for own messages when enabled
 */
export function MessageBubble({
  message,
  isOwn,
  senderName,
  showReadReceipt = true,
}: MessageBubbleProps) {
  const formattedTime = useMemo(
    () => formatTimestamp(message.createdAt),
    [message.createdAt]
  );

  // Determine read receipt status
  const receiptStatus = useMemo(() => {
    if (!isOwn || !showReadReceipt) return null;
    if (message.isRead) return "read";
    // Since we have optimistic updates, if the message has an ID that's not temp, it's delivered
    if (!message.id.startsWith("temp-")) return "delivered";
    return "sent";
  }, [isOwn, showReadReceipt, message.isRead, message.id]);

  return (
    <div
      className={cn(
        "flex w-full",
        isOwn ? "justify-end" : "justify-start"
      )}
      role="article"
      aria-label={`Message from ${isOwn ? "you" : senderName || "other user"} at ${formattedTime}`}
    >
      <div
        className={cn(
          "max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm",
          isOwn
            ? "bg-sky-600 text-white rounded-br-md"
            : "bg-white text-zinc-800 rounded-bl-md border border-zinc-200"
        )}
      >
        {/* Sender name (only for other messages) */}
        {!isOwn && senderName && (
          <p className={cn(
            "mb-1 text-xs font-medium",
            isOwn ? "text-sky-100" : "text-zinc-600"
          )}>
            {senderName}
          </p>
        )}

        {/* Message content */}
        <p className={cn(
          "text-sm leading-relaxed whitespace-pre-wrap break-words",
          isOwn ? "text-white" : "text-zinc-800"
        )}>
          {message.content}
        </p>

        {/* Footer: timestamp and read receipt */}
        <div className={cn(
          "mt-1.5 flex items-center gap-1.5",
          isOwn ? "justify-end" : "justify-start"
        )}>
          <time
            dateTime={message.createdAt}
            className={cn(
              "text-xs",
              isOwn ? "text-sky-200" : "text-zinc-500"
            )}
          >
            {formattedTime}
          </time>
          
          {receiptStatus && (
            <ReadReceipt status={receiptStatus} />
          )}
        </div>
      </div>
    </div>
  );
}
