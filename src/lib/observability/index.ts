/**
 * Observability Module
 * 
 * Centralized exports for all observability features:
 * - Logging
 * - Error Tracking
 * - Metrics
 * - Analytics
 */

// Logging
export {
  Logger,
  logger,
  createRequestLogger,
  createClientLogger,
  LOG_LEVELS,
  type LogLevel,
} from "./logger";

// Error Tracking
export {
  initSentry,
  captureError,
  captureMessage,
  classifyError,
  withErrorTracking,
  PaymentError,
  BookingError,
  ValidationError,
  DatabaseError,
  ExternalAPIError,
  Sentry,
  type ErrorSeverity,
  type ErrorCategory,
  type ErrorContext,
} from "./error-tracking";

// Metrics
export {
  MetricsCollector,
  apiMetrics,
  dbMetrics,
  paymentMetrics,
  bookingMetrics,
  authMetrics,
  externalMetrics,
  businessMetrics,
  trackFunnelEvent,
  trackVendorMetric,
  trackFinancialMetric,
  getAllMetrics,
  resetMetrics,
  type MetricType,
} from "./metrics";

// Analytics
export {
  initAnalytics,
  trackEvent,
  trackPageView,
  identifyUser,
  resetUser,
  setUserProperties,
  trackFunnel,
  trackConversion,
  setCohortProperty,
  isFeatureEnabled,
  getFeatureFlagPayload,
  optIn,
  optOut,
  useAnalytics,
  posthog,
  type AnalyticsEvent,
  type EventProperties,
  type UserProperties,
} from "./analytics";
