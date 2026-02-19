/**
 * Sentry Server Configuration
 * 
 * This file configures Sentry for server-side error tracking.
 * It runs in Node.js (API routes, Server Components, etc.)
 */

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    
    // Adjust this value in production
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    
    // Enable debug mode in development
    debug: process.env.NODE_ENV === "development",
    
    // Set environment
    environment: process.env.NODE_ENV || "development",
    
    // Release tracking
    release: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
    
    // Server-specific options
    integrations: [
      Sentry.captureConsoleIntegration({
        levels: ["error", "warn"],
      }),
    ],
  });
} else {
  console.warn("Sentry DSN not configured, server-side error tracking disabled");
}
