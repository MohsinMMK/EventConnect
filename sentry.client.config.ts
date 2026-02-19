/**
 * Sentry Client Configuration
 * 
 * This file configures Sentry for client-side error tracking.
 * It runs in the browser.
 */

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    
    // Adjust this value in production
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    
    // Capture Replay for sessions with errors
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    
    // Enable debug mode in development
    debug: process.env.NODE_ENV === "development",
    
    // Before send hook
    beforeSend(event) {
      // Filter out known non-critical errors
      const errorMessage = event.exception?.values?.[0]?.value || "";
      if (errorMessage.includes("ResizeObserver")) {
        return null;
      }
      return event;
    },
    
    // Ignore common non-actionable errors
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "Network request failed",
      "Failed to fetch",
      "AbortError",
      "Non-Error promise rejection",
      "undefined is not an object",
    ],
    
    // Set environment
    environment: process.env.NODE_ENV || "development",
    
    // Release tracking
    release: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
    
    // Integrations
    integrations: [
      Sentry.replayIntegration({
        maskAllText: false,
        blockAllMedia: false,
      }),
      Sentry.feedbackIntegration({
        colorScheme: "system",
      }),
    ],
  });
} else {
  console.warn("Sentry DSN not configured, client-side error tracking disabled");
}
