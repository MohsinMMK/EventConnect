/**
 * Sentry Edge Configuration
 * 
 * This file configures Sentry for edge runtime (middleware).
 */

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    
    // Adjust this value in production
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    
    // Set environment
    environment: process.env.NODE_ENV || "development",
    
    // Release tracking
    release: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
  });
}
