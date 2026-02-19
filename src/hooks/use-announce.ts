"use client";

import { useCallback } from "react";

/**
 * Priority level for screen reader announcements
 */
export type AnnouncePriority = "polite" | "assertive";

/**
 * useAnnounce provides a function to announce messages to screen readers.
 * Requires GlobalLiveRegionProvider to be mounted in the app.
 * 
 * @example
 * ```tsx
 * function Toast({ message }) {
 *   const announce = useAnnounce();
 * 
 *   useEffect(() => {
 *     announce(message, "polite");
 *   }, [message, announce]);
 * 
 *   return <div role="status">{message}</div>;
 * }
 * 
 * // For important alerts
 * function ErrorAlert({ error }) {
 *   const announce = useAnnounce();
 * 
 *   useEffect(() => {
 *     announce(`Error: ${error}`, "assertive");
 *   }, [error, announce]);
 * 
 *   return <div role="alert">{error}</div>;
 * }
 * ```
 */
export function useAnnounce() {
  const announce = useCallback((message: string, priority: AnnouncePriority = "polite") => {
    if (typeof window === "undefined") return;

    window.dispatchEvent(
      new CustomEvent("announce", {
        detail: { message, priority },
      })
    );
  }, []);

  return announce;
}

/**
 * Hook to announce state changes
 */
export function useAnnounceState<T>(
  state: T,
  getMessage: (state: T) => string | null,
  priority: AnnouncePriority = "polite"
) {
  const announce = useAnnounce();

  useCallback(() => {
    const message = getMessage(state);
    if (message) {
      announce(message, priority);
    }
  }, [state, getMessage, priority, announce]);
}

/**
 * Hook to announce loading states
 */
export function useAnnounceLoading(
  isLoading: boolean,
  loadingMessage: string,
  successMessage: string,
  errorMessage?: string,
  error?: Error | null
) {
  const announce = useAnnounce();

  useCallback(() => {
    if (isLoading) {
      announce(loadingMessage, "polite");
    } else if (error) {
      announce(errorMessage ?? `Error: ${error.message}`, "assertive");
    } else {
      announce(successMessage, "polite");
    }
  }, [isLoading, error, loadingMessage, successMessage, errorMessage, announce]);
}
