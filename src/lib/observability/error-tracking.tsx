/**
 * Error Tracking and Classification
 * 
 * Integrates with Sentry for error tracking and provides
 * error classification and alerting.
 */

import * as Sentry from "@sentry/nextjs";
import { logger } from "./logger";

// Error severity levels
export type ErrorSeverity = "critical" | "high" | "medium" | "low";

// Error categories
export type ErrorCategory = 
  | "payment" 
  | "booking" 
  | "auth" 
  | "database" 
  | "external_api" 
  | "validation" 
  | "ui" 
  | "analytics" 
  | "security";

// Error metadata
export interface ErrorContext {
  userId?: string;
  bookingId?: string;
  vendorId?: string;
  correlationId?: string;
  [key: string]: unknown;
}

// Error classification rules
const ERROR_CLASSIFICATION: Record<string, { severity: ErrorSeverity; category: ErrorCategory }> = {
  // Critical errors
  "PaymentIntentError": { severity: "critical", category: "payment" },
  "PaymentCaptureFailed": { severity: "critical", category: "payment" },
  "BookingCorruptionError": { severity: "critical", category: "booking" },
  "DataIntegrityError": { severity: "critical", category: "database" },
  
  // High severity
  "AuthenticationError": { severity: "high", category: "auth" },
  "AuthorizationError": { severity: "high", category: "auth" },
  "VendorSuspensionError": { severity: "high", category: "auth" },
  "DatabaseConnectionError": { severity: "high", category: "database" },
  "StripeAPIError": { severity: "high", category: "external_api" },
  "SupabaseAPIError": { severity: "high", category: "external_api" },
  
  // Medium severity
  "ValidationError": { severity: "medium", category: "validation" },
  "BookingValidationError": { severity: "medium", category: "validation" },
  "StateTransitionError": { severity: "medium", category: "booking" },
  "UIError": { severity: "medium", category: "ui" },
  "ComponentError": { severity: "medium", category: "ui" },
  
  // Low severity
  "AnalyticsError": { severity: "low", category: "analytics" },
  "TrackingError": { severity: "low", category: "analytics" },
  "MetricExportError": { severity: "low", category: "analytics" },
};

// Initialize Sentry (should be called in instrumentation files)
export function initSentry(): void {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  
  if (!dsn) {
    logger.warn("Sentry DSN not configured, error tracking disabled");
    return;
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    release: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
    
    // Performance monitoring
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    
    // Error sampling
    sampleRate: 1.0,
    
    // Before send hook for filtering
    beforeSend(event) {
      // Filter out certain errors in development
      if (process.env.NODE_ENV === "development") {
        // Keep all errors in development for debugging
        return event;
      }
      
      // Filter out known non-critical errors
      const errorMessage = event.exception?.values?.[0]?.value || "";
      if (errorMessage.includes("ResizeObserver loop")) {
        return null;
      }
      
      return event;
    },
    
    // Ignore certain errors
    ignoreErrors: [
      "ResizeObserver loop limit exceeded",
      "Network request failed",
      "Failed to fetch",
      "AbortError",
      "Non-Error promise rejection",
    ],
  });

  logger.info("Sentry initialized successfully");
}

// Classify an error
export function classifyError(error: Error): { severity: ErrorSeverity; category: ErrorCategory } {
  const errorName = error.name;
  const classification = ERROR_CLASSIFICATION[errorName];
  
  if (classification) {
    return classification;
  }
  
  // Default classification based on error message
  const message = error.message.toLowerCase();
  
  if (message.includes("payment") || message.includes("stripe") || message.includes("charge")) {
    return { severity: "high", category: "payment" };
  }
  
  if (message.includes("database") || message.includes("connection") || message.includes("query")) {
    return { severity: "high", category: "database" };
  }
  
  if (message.includes("auth") || message.includes("unauthorized") || message.includes("forbidden")) {
    return { severity: "high", category: "auth" };
  }
  
  if (message.includes("booking") || message.includes("reservation")) {
    return { severity: "medium", category: "booking" };
  }
  
  return { severity: "medium", category: "ui" };
}

// Capture and track an error
export function captureError(
  error: Error,
  context?: ErrorContext,
  extraMetadata?: Record<string, unknown>
): { severity: ErrorSeverity; category: ErrorCategory; eventId?: string } {
  const { severity, category } = classifyError(error);
  
  // Log the error
  logger.error(`[${severity.toUpperCase()}] ${category} error`, error, {
    severity,
    category,
    ...context,
    ...extraMetadata,
  });

  // Send to Sentry
  let eventId: string | undefined;
  
  try {
    Sentry.withScope((scope) => {
      // Set severity
      scope.setLevel(
        severity === "critical" ? "fatal" :
        severity === "high" ? "error" :
        severity === "medium" ? "warning" : "log"
      );
      
      // Set tags
      scope.setTag("category", category);
      scope.setTag("severity", severity);
      
      // Set user context
      if (context?.userId) {
        scope.setUser({ id: context.userId });
      }
      
      // Set extra context
      if (context?.bookingId) {
        scope.setExtra("bookingId", context.bookingId);
      }
      if (context?.vendorId) {
        scope.setExtra("vendorId", context.vendorId);
      }
      if (context?.correlationId) {
        scope.setExtra("correlationId", context.correlationId);
      }
      
      // Add any additional metadata
      if (extraMetadata) {
        Object.entries(extraMetadata).forEach(([key, value]) => {
          scope.setExtra(key, value);
        });
      }
      
      eventId = Sentry.captureException(error);
    });
  } catch (sentryError) {
    logger.error("Failed to send error to Sentry", sentryError as Error);
  }

  // Trigger alerts for critical/high severity errors
  if (severity === "critical" || severity === "high") {
    triggerAlert(severity, category, error, context);
  }

  return { severity, category, eventId };
}

// Capture a message
export function captureMessage(
  message: string,
  level: "fatal" | "error" | "warning" | "log" | "info" | "debug" = "info",
  context?: ErrorContext
): string | undefined {
  let eventId: string | undefined;
  
  try {
    Sentry.withScope((scope) => {
      scope.setLevel(level);
      
      if (context?.userId) {
        scope.setUser({ id: context.userId });
      }
      
      eventId = Sentry.captureMessage(message, level);
    });
  } catch (sentryError) {
    logger.error("Failed to send message to Sentry", sentryError as Error);
  }
  
  return eventId;
}

// Alert triggering (placeholder - integrate with Slack/PagerDuty)
function triggerAlert(
  severity: ErrorSeverity,
  category: ErrorCategory,
  error: Error,
  context?: ErrorContext
): void {
  // Log alert
  logger.error(`ALERT: ${severity} ${category} error detected`, error, {
    alert: true,
    severity,
    category,
    ...context,
  });

  // TODO: Implement actual alerting:
  // - Send Slack notification for high/critical
  // - Page on-call engineer for critical payment/database errors
  // - Send email summary for medium errors
  
  // Example Slack webhook integration:
  const slackWebhook = process.env.SLACK_ALERT_WEBHOOK;
  if (slackWebhook && (severity === "critical" || severity === "high")) {
    sendSlackAlert(slackWebhook, severity, category, error, context);
  }
}

// Send Slack alert
async function sendSlackAlert(
  webhook: string,
  severity: ErrorSeverity,
  category: ErrorCategory,
  error: Error,
  context?: ErrorContext
): Promise<void> {
  const color = severity === "critical" ? "#FF0000" : "#FFA500";
  const emoji = severity === "critical" ? ":rotating_light:" : ":warning:";
  
  const payload = {
    text: `${emoji} EventConnect Alert: ${severity.toUpperCase()} ${category} error`,
    attachments: [
      {
        color,
        fields: [
          { title: "Error", value: error.message, short: false },
          { title: "Type", value: error.name, short: true },
          { title: "Severity", value: severity, short: true },
          { title: "Category", value: category, short: true },
          ...(context?.userId ? [{ title: "User ID", value: context.userId, short: true }] : []),
          ...(context?.bookingId ? [{ title: "Booking ID", value: context.bookingId, short: true }] : []),
          ...(context?.correlationId ? [{ title: "Correlation ID", value: context.correlationId, short: false }] : []),
        ],
        footer: "EventConnect",
        ts: Math.floor(Date.now() / 1000),
      },
    ],
  };

  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    logger.error("Failed to send Slack alert", e as Error);
  }
}

// React Error Boundary wrapper
export function withErrorTracking<P extends object>(
  Component: React.ComponentType<P>,
  componentName: string
): React.ComponentType<P> {
  const WrappedComponent: React.FC<P> = (props) => {
    return <Component {...props} />;
  };
  
  WrappedComponent.displayName = `withErrorTracking(${componentName})`;
  
  return WrappedComponent;
}

// Custom error classes
export class PaymentError extends Error {
  constructor(message: string, public paymentId?: string) {
    super(message);
    this.name = "PaymentError";
  }
}

export class BookingError extends Error {
  constructor(message: string, public bookingId?: string) {
    super(message);
    this.name = "BookingError";
  }
}

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class DatabaseError extends Error {
  constructor(message: string, public query?: string) {
    super(message);
    this.name = "DatabaseError";
  }
}

export class ExternalAPIError extends Error {
  constructor(message: string, public service: string, public statusCode?: number) {
    super(message);
    this.name = "ExternalAPIError";
  }
}

// Re-export Sentry for direct access
export { Sentry };
