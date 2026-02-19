/**
 * Next.js Instrumentation
 * 
 * This file is used by Next.js to register instrumentation hooks.
 * It runs once when the Next.js server starts.
 * 
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Server-side initialization
    const { initSentry } = await import("./src/lib/observability/error-tracking");
    const { logger } = await import("./src/lib/observability/logger");
    
    // Initialize Sentry for error tracking
    initSentry();
    
    // Log server startup
    logger.info("EventConnect server starting", {
      environment: process.env.NODE_ENV,
      version: process.env.NEXT_PUBLIC_APP_VERSION,
      runtime: "nodejs",
    });
  }
  
  if (process.env.NEXT_RUNTIME === "edge") {
    // Edge runtime initialization
    const { logger } = await import("./src/lib/observability/logger");
    
    logger.info("EventConnect edge runtime starting", {
      environment: process.env.NODE_ENV,
      runtime: "edge",
    });
  }
}

export async function onRequestError(
  error: Error,
  request: Request,
  context: { routePath: string }
): Promise<void> {
  // This hook is called when an error occurs during request handling
  const { logger } = await import("./src/lib/observability/logger");
  const { captureError } = await import("./src/lib/observability/error-tracking");
  
  logger.error("Request error", error, {
    routePath: context.routePath,
    url: request.url,
    method: request.method,
  });
  
  captureError(error, {
    correlationId: request.headers.get("x-correlation-id") || undefined,
  });
}
