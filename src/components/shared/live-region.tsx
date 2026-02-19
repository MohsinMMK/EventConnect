"use client";

import { useEffect, useState } from "react";

type LiveRegionPriority = "polite" | "assertive";

interface LiveRegionProps {
  /**
   * The message to announce to screen readers
   */
  message: string;
  /**
   * When to announce: "polite" waits for current speech, "assertive" interrupts
   * @default "polite"
   */
  priority?: LiveRegionPriority;
  /**
   * Optional ID for testing or targeting
   */
  id?: string;
}

/**
 * LiveRegion announces dynamic content changes to screen readers.
 * 
 * Use for:
 * - Toast notifications
   - Status updates
   - Loading states
   - Error messages
   - Success confirmations
   */
export function LiveRegion({ message, priority = "polite", id }: LiveRegionProps) {
  return (
    <div
      id={id}
      role="status"
      aria-live={priority}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}

/**
 * GlobalLiveRegionProvider creates a persistent live region for the application.
 * Messages can be announced using the useAnnounce hook.
 */
export function GlobalLiveRegionProvider() {
  const [announcement, setAnnouncement] = useState({ message: "", priority: "polite" as LiveRegionPriority });

  useEffect(() => {
    const handleAnnounce = (event: CustomEvent<{ message: string; priority?: LiveRegionPriority }>) => {
      setAnnouncement({
        message: event.detail.message,
        priority: event.detail.priority ?? "polite",
      });
    };

    window.addEventListener("announce", handleAnnounce as EventListener);
    return () => window.removeEventListener("announce", handleAnnounce as EventListener);
  }, []);

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement.priority === "polite" ? announcement.message : ""}
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {announcement.priority === "assertive" ? announcement.message : ""}
      </div>
    </>
  );
}

/**
 * Announce a message to screen readers
 */
export function announce(message: string, priority: LiveRegionPriority = "polite") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("announce", { detail: { message, priority } })
    );
  }
}
