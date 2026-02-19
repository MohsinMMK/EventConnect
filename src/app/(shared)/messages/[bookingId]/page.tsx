"use client";

import { useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAnnounce } from "@/hooks/use-announce";

const seedMessages = [
  {
    id: "msg-1",
    sender: "Customer",
    content: "Hi, can you confirm venue access timing for decorators?",
    createdAt: "10:32",
  },
  {
    id: "msg-2",
    sender: "Vendor",
    content: "Yes, access starts at 6 AM on event day.",
    createdAt: "10:35",
  },
];

interface MessagesPageProps {
  params: Promise<{ bookingId: string }>;
}

export default function MessagesPage({ params }: MessagesPageProps) {
  const [value, setValue] = useState("");
  const [messages, setMessages] = useState(seedMessages);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const announce = useAnnounce();

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Announce new messages
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.sender === "You") {
      announce("Message sent", "polite");
    }
  }, [messages, announce]);

  const handleSend = () => {
    if (!value.trim()) {
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: `msg-${Date.now()}`,
        sender: "You",
        content: value,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <section className="mx-auto max-w-3xl" aria-label="Booking chat">
      <Card>
        <CardHeader>
          <CardTitle as="h1">Booking Chat</CardTitle>
          <p className="text-sm text-zinc-600">
            Pre-payment communication is in-app only. Phone numbers unlock after PAID status.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Messages container */}
          <div
            className="max-h-[28rem] space-y-2 overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3"
            role="log"
            aria-live="polite"
            aria-label="Message history"
          >
            {messages.map((message, index) => (
              <div
                key={message.id}
                className="rounded-lg bg-white p-3 text-sm shadow-sm"
                role="article"
                aria-label={`Message from ${message.sender} at ${message.createdAt}`}
              >
                <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
                  <span className="font-medium">{message.sender}</span>
                  <time dateTime={message.createdAt}>{message.createdAt}</time>
                </div>
                <p className="text-zinc-800">{message.content}</p>
              </div>
            ))}
            <div ref={messagesEndRef} aria-hidden="true" />
          </div>

          {/* Message input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <label htmlFor="message-input" className="sr-only">
              Type your message
            </label>
            <Input
              id="message-input"
              placeholder="Type your message"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Message input"
              autoComplete="off"
            />
            <Button
              type="submit"
              disabled={!value.trim()}
              aria-label="Send message"
            >
              <SendHorizontal className="size-4" aria-hidden="true" />
              <span className="sr-only">Send</span>
            </Button>
          </form>

          <p className="text-xs text-zinc-500">
            Conversation channel scoped to booking ID: bookingId
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
