/**
 * Product Analytics
 * 
 * Integrates with PostHog for product analytics, tracking user behavior,
 * conversion funnels, and feature usage.
 */

import posthog from "posthog-js";
import { logger } from "./logger";

// Analytics event types
export type AnalyticsEvent =
  // Page views
  | "page_view"
  // User actions
  | "user_signup"
  | "user_login"
  | "user_logout"
  // Booking flow
  | "booking_flow_start"
  | "vendor_added_to_cart"
  | "cart_viewed"
  | "request_submitted"
  | "vendor_responded"
  | "booking_accepted"
  | "payment_initiated"
  | "payment_completed"
  | "booking_confirmed"
  // Cancellations
  | "booking_cancelled"
  | "cancellation_reason_selected"
  // Disputes
  | "dispute_opened"
  | "dispute_resolved"
  // Vendor actions
  | "vendor_profile_viewed"
  | "availability_checked"
  | "vendor_message_sent"
  // Search/Explore
  | "search_performed"
  | "filter_applied"
  | "vendor_clicked"
  // Admin actions
  | "dispute_reviewed"
  | "vendor_suspended";

// Event properties
export interface EventProperties {
  [key: string]: string | number | boolean | null | undefined;
}

// User properties
export interface UserProperties {
  role?: "customer" | "vendor" | "admin";
  signupDate?: string;
  lastLogin?: string;
  totalBookings?: number;
  totalSpent?: number;
  [key: string]: unknown;
}

// Initialize PostHog
let isInitialized = false;

export function initAnalytics(): void {
  if (typeof window === "undefined") {
    return; // Server-side, don't initialize
  }

  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";

  if (!apiKey) {
    logger.warn("PostHog API key not configured, analytics disabled");
    return;
  }

  if (isInitialized) {
    return;
  }

  try {
    posthog.init(apiKey, {
      api_host: apiHost,
      loaded: (posthog) => {
        if (process.env.NODE_ENV === "development") {
          posthog.debug(false);
        }
      },
      capture_pageview: false, // We'll handle this manually
      autocapture: false, // Disable autocapture for privacy
      disable_session_recording: process.env.NODE_ENV === "development",
      opt_out_capturing_by_default: false,
      property_blacklist: [
        "password",
        "token",
        "creditCard",
        "cardNumber",
        "cvv",
        "ssn",
      ],
    });

    isInitialized = true;
    logger.info("PostHog analytics initialized");
  } catch (error) {
    logger.error("Failed to initialize PostHog", error as Error);
  }
}

// Identify user
export function identifyUser(userId: string, properties?: UserProperties): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }

  try {
    posthog.identify(userId, properties);
    logger.debug("User identified", { userId, ...properties });
  } catch (error) {
    logger.error("Failed to identify user", error as Error);
  }
}

// Reset user (on logout)
export function resetUser(): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }

  try {
    posthog.reset();
    logger.debug("User reset");
  } catch (error) {
    logger.error("Failed to reset user", error as Error);
  }
}

// Track event
export function trackEvent(
  event: AnalyticsEvent,
  properties?: EventProperties
): void {
  if (typeof window === "undefined") {
    // Log server-side for potential batch processing
    logger.debug(`Analytics event (server-side): ${event}`, properties);
    return;
  }

  if (!isInitialized) {
    logger.debug(`Analytics event (not initialized): ${event}`, properties);
    return;
  }

  try {
    // Remove sensitive data
    const safeProperties = sanitizeProperties(properties);
    
    posthog.capture(event, safeProperties);
    logger.debug(`Analytics event: ${event}`, safeProperties);
  } catch (error) {
    logger.error(`Failed to track event: ${event}`, error as Error);
  }
}

// Track page view
export function trackPageView(path: string, properties?: EventProperties): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }

  try {
    posthog.capture("$pageview", {
      $current_url: window.location.href,
      $pathname: path,
      ...sanitizeProperties(properties),
    });
    logger.debug(`Page view: ${path}`);
  } catch (error) {
    logger.error("Failed to track page view", error as Error);
  }
}

// Update user properties
export function setUserProperties(properties: UserProperties): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    posthog.people.set(properties as any);
  } catch (error) {
    logger.error("Failed to set user properties", error as Error);
  }
}

// Track funnel events
export function trackFunnel(
  funnelName: string,
  step: number,
  stepName: string,
  properties?: EventProperties
): void {
  trackEvent("booking_flow_start", {
    funnel_name: funnelName,
    funnel_step: step,
    funnel_step_name: stepName,
    ...properties,
  });
}

// Track conversion
export function trackConversion(
  conversionName: string,
  value?: number,
  currency = "INR",
  properties?: EventProperties
): void {
  trackEvent("payment_completed", {
    conversion_name: conversionName,
    conversion_value: value,
    currency,
    ...properties,
  });
}

// Cohort analysis helper
export function setCohortProperty(name: string, value: string): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }

  try {
    posthog.register({ [name]: value });
  } catch (error) {
    logger.error("Failed to set cohort property", error as Error);
  }
}

// Sanitize properties to remove sensitive data
function sanitizeProperties(
  properties?: EventProperties
): EventProperties | undefined {
  if (!properties) {
    return undefined;
  }

  const sensitiveKeys = [
    "password",
    "token",
    "secret",
    "creditCard",
    "cardNumber",
    "cvv",
    "ssn",
    "apiKey",
    "authorization",
  ];

  const sanitized: EventProperties = {};

  for (const [key, value] of Object.entries(properties)) {
    const lowerKey = key.toLowerCase();
    
    if (sensitiveKeys.some((sk) => lowerKey.includes(sk))) {
      sanitized[key] = "[REDACTED]";
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

// Feature flags (using PostHog)
export function isFeatureEnabled(flagKey: string): boolean {
  if (typeof window === "undefined" || !isInitialized) {
    return false;
  }

  try {
    return posthog.isFeatureEnabled(flagKey) || false;
  } catch (error) {
    logger.error(`Failed to check feature flag: ${flagKey}`, error as Error);
    return false;
  }
}

// Get feature flag payload
export function getFeatureFlagPayload<T>(flagKey: string, defaultValue: T): T {
  if (typeof window === "undefined" || !isInitialized) {
    return defaultValue;
  }

  try {
    return (posthog.getFeatureFlagPayload(flagKey) as T) || defaultValue;
  } catch (error) {
    logger.error(`Failed to get feature flag payload: ${flagKey}`, error as Error);
    return defaultValue;
  }
}

// Opt in/out
export function optIn(): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }
  posthog.opt_in_capturing();
}

export function optOut(): void {
  if (typeof window === "undefined" || !isInitialized) {
    return;
  }
  posthog.opt_out_capturing();
}

// Analytics hooks for React components
export function useAnalytics() {
  return {
    trackEvent,
    trackPageView,
    identifyUser,
    resetUser,
    setUserProperties,
    trackConversion,
    isFeatureEnabled,
    getFeatureFlagPayload,
  };
}

// Re-export posthog for advanced usage
export { posthog };
