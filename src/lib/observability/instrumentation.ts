/**
 * Next.js Instrumentation
 * 
 * This file is used by Next.js to register instrumentation hooks.
 * It runs once when the Next.js server starts.
 * 
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

import { initSentry } from "./error-tracking";
import { logger } from "./logger";

export async function register(): Promise<void> {
  // Initialize Sentry for error tracking
  initSentry();
  
  // Log server startup
  logger.info("EventConnect server starting", {
    environment: process.env.NODE_ENV,
    version: process.env.NEXT_PUBLIC_APP_VERSION,
  });
}

export async function onRequestError(
  error: Error,
  request: Request,
  context: { routePath: string }
): Promise<void> {
  // This hook is called when an error occurs during request handling
  logger.error("Request error", error, {
    routePath: context.routePath,
    url: request.url,
    method: request.method,
  });
}
