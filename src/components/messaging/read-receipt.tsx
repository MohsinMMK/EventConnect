"use client";

import { Check, CheckCheck } from "lucide-react";

interface ReadReceiptProps {
  status: "sent" | "delivered" | "read";
  className?: string;
}

/**
 * ReadReceipt - Displays message delivery status
 * 
 * Status meanings:
 * - sent: Message sent to server (single checkmark)
 * - delivered: Message delivered to recipient (double checkmark)
 * - read: Message read by recipient (colored double checkmark)
 */
export function ReadReceipt({ status, className }: ReadReceiptProps) {
  const baseClasses = "inline-flex items-center gap-0.5 text-xs";
  
  if (status === "sent") {
    return (
      <span 
        className={`${baseClasses} text-zinc-400 ${className || ""}`}
        aria-label="Message sent"
        title="Sent"
      >
        <Check className="size-3" aria-hidden="true" />
      </span>
    );
  }

  if (status === "delivered") {
    return (
      <span 
        className={`${baseClasses} text-zinc-400 ${className || ""}`}
        aria-label="Message delivered"
        title="Delivered"
      >
        <CheckCheck className="size-3" aria-hidden="true" />
      </span>
    );
  }

  // read status
  return (
    <span 
      className={`${baseClasses} text-sky-600 ${className || ""}`}
      aria-label="Message read"
      title="Read"
    >
      <CheckCheck className="size-3" aria-hidden="true" />
    </span>
  );
}
