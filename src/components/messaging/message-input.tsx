"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import { SendHorizontal, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MessageInputProps {
  onSend: (content: string) => void | Promise<void>;
  isSending?: boolean;
  isDisabled?: boolean;
  placeholder?: string;
}

/**
 * MessageInput - Text input with send button
 * 
 * Features:
 * - Auto-resizing textarea
 * - Enter to send, Shift+Enter for newline
 * - Loading state during send
 * - Disabled state when not connected
 * - Focus management
 */
export function MessageInput({
  onSend,
  isSending = false,
  isDisabled = false,
  placeholder = "Type your message...",
}: MessageInputProps) {
  const [content, setContent] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea based on content
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // Reset height to auto to get correct scrollHeight
    textarea.style.height = "auto";
    
    // Set new height (capped at max)
    const maxHeight = 120; // 5 lines approximately
    const newHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${newHeight}px`;
  }, []);

  // Adjust height when content changes
  useEffect(() => {
    adjustHeight();
  }, [content, adjustHeight]);

  const handleSend = useCallback(async () => {
    const trimmed = content.trim();
    if (!trimmed || isSending || isDisabled) return;

    await onSend(trimmed);
    setContent("");
    
    // Reset height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [content, isSending, isDisabled, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
  }, []);

  const isEmpty = !content.trim();
  const isButtonDisabled = isEmpty || isSending || isDisabled;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSend();
      }}
      className="flex items-end gap-2 border-t border-zinc-200 bg-white p-3"
    >
      <label htmlFor="message-input" className="sr-only">
        Type your message
      </label>
      
      <div className="relative flex-1">
        <textarea
          ref={textareaRef}
          id="message-input"
          value={content}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={isDisabled ? "Connecting..." : placeholder}
          disabled={isDisabled}
          rows={1}
          className={cn(
            "w-full resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2.5 pr-10 text-sm text-zinc-900 outline-none transition",
            "placeholder:text-zinc-400",
            "focus:border-sky-500 focus:ring-2 focus:ring-sky-200",
            "disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500",
            "min-h-[44px] max-h-[120px]"
          )}
          style={{ overflow: content ? "auto" : "hidden" }}
          aria-label="Message input"
          aria-disabled={isDisabled}
        />
      </div>

      <Button
        type="submit"
        disabled={isButtonDisabled}
        size="icon"
        className="h-11 w-11 shrink-0 rounded-xl"
        aria-label={isSending ? "Sending message" : "Send message"}
      >
        {isSending ? (
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <SendHorizontal className="size-5" aria-hidden="true" />
        )}
      </Button>
    </form>
  );
}
