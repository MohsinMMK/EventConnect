/**
 * Metrics Collection
 * 
 * Collects and reports application metrics for monitoring.
 * Supports both system metrics and business metrics.
 */

import { logger } from "./logger";

// Metric types
export type MetricType = "counter" | "gauge" | "histogram" | "timer";

export interface MetricLabel {
  name: string;
  value: string;
}

export interface MetricValue {
  name: string;
  value: number;
  labels?: Record<string, string>;
  timestamp: number;
}

// Buckets for histogram metrics (in milliseconds)
const DEFAULT_BUCKETS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];

// In-memory metrics store (for development/testing)
// In production, these would be sent to a metrics service
class MetricsStore {
  private counters: Map<string, number> = new Map();
  private gauges: Map<string, number> = new Map();
  private histograms: Map<string, number[]> = new Map();
  private timers: Map<string, number[]> = new Map();

  incrementCounter(name: string, labels: Record<string, string> = {}, value = 1): void {
    const key = this.makeKey(name, labels);
    const current = this.counters.get(key) || 0;
    this.counters.set(key, current + value);
  }

  setGauge(name: string, value: number, labels: Record<string, string> = {}): void {
    const key = this.makeKey(name, labels);
    this.gauges.set(key, value);
  }

  recordHistogram(name: string, value: number, labels: Record<string, string> = {}): void {
    const key = this.makeKey(name, labels);
    const current = this.histograms.get(key) || [];
    current.push(value);
    this.histograms.set(key, current);
  }

  recordTimer(name: string, durationMs: number, labels: Record<string, string> = {}): void {
    const key = this.makeKey(name, labels);
    const current = this.timers.get(key) || [];
    current.push(durationMs);
    this.timers.set(key, current);
  }

  private makeKey(name: string, labels: Record<string, string>): string {
    const labelStr = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(",");
    return labelStr ? `${name}{${labelStr}}` : name;
  }

  // Get metrics for health checks or export
  getMetrics(): {
    counters: Record<string, number>;
    gauges: Record<string, number>;
    histograms: Record<string, { count: number; sum: number; avg: number; p50: number; p95: number; p99: number }>;
    timers: Record<string, { count: number; avg: number; p50: number; p95: number; p99: number; max: number }>;
  } {
    const histogramStats: Record<string, { count: number; sum: number; avg: number; p50: number; p95: number; p99: number }> = {};
    const timerStats: Record<string, { count: number; avg: number; p50: number; p95: number; p99: number; max: number }> = {};

    for (const [key, values] of this.histograms.entries()) {
      histogramStats[key] = this.calculateHistogramStats(values);
    }

    for (const [key, values] of this.timers.entries()) {
      timerStats[key] = this.calculateTimerStats(values);
    }

    return {
      counters: Object.fromEntries(this.counters),
      gauges: Object.fromEntries(this.gauges),
      histograms: histogramStats,
      timers: timerStats,
    };
  }

  private calculateHistogramStats(values: number[]): { count: number; sum: number; avg: number; p50: number; p95: number; p99: number } {
    if (values.length === 0) {
      return { count: 0, sum: 0, avg: 0, p50: 0, p95: 0, p99: 0 };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);

    return {
      count: sorted.length,
      sum,
      avg: sum / sorted.length,
      p50: this.percentile(sorted, 0.5),
      p95: this.percentile(sorted, 0.95),
      p99: this.percentile(sorted, 0.99),
    };
  }

  private calculateTimerStats(values: number[]): { count: number; avg: number; p50: number; p95: number; p99: number; max: number } {
    if (values.length === 0) {
      return { count: 0, avg: 0, p50: 0, p95: 0, p99: 0, max: 0 };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);

    return {
      count: sorted.length,
      avg: sum / sorted.length,
      p50: this.percentile(sorted, 0.5),
      p95: this.percentile(sorted, 0.95),
      p99: this.percentile(sorted, 0.99),
      max: sorted[sorted.length - 1],
    };
  }

  private percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const index = Math.ceil(sorted.length * p) - 1;
    return sorted[Math.max(0, index)];
  }

  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
    this.timers.clear();
  }
}

// Singleton metrics store
const metricsStore = new MetricsStore();

// Metrics collection class
export class MetricsCollector {
  private component: string;

  constructor(component: string) {
    this.component = component;
  }

  // Increment a counter metric
  increment(name: string, labels: Record<string, string> = {}, value = 1): void {
    const fullName = `${this.component}.${name}`;
    metricsStore.incrementCounter(fullName, labels, value);
    
    // Also log for debugging
    logger.debug(`Metric counter: ${fullName}`, { metric: fullName, value, labels });
  }

  // Set a gauge metric
  gauge(name: string, value: number, labels: Record<string, string> = {}): void {
    const fullName = `${this.component}.${name}`;
    metricsStore.setGauge(fullName, value, labels);
  }

  // Record a histogram value
  histogram(name: string, value: number, labels: Record<string, string> = {}): void {
    const fullName = `${this.component}.${name}`;
    metricsStore.recordHistogram(fullName, value, labels);
  }

  // Time an operation and record the duration
  async timer<T>(name: string, fn: () => Promise<T>, labels: Record<string, string> = {}): Promise<T> {
    const start = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - start;
      this.recordTimer(name, duration, { ...labels, status: "success" });
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.recordTimer(name, duration, { ...labels, status: "error" });
      throw error;
    }
  }

  // Record timer value directly
  recordTimer(name: string, durationMs: number, labels: Record<string, string> = {}): void {
    const fullName = `${this.component}.${name}`;
    metricsStore.recordTimer(fullName, durationMs, labels);
  }

  // Track API response time
  trackApiLatency(endpoint: string, method: string, durationMs: number, statusCode: number): void {
    this.recordTimer("api.latency", durationMs, {
      endpoint,
      method,
      status: statusCode.toString(),
    });

    // Increment request counter
    this.increment("api.requests", {
      endpoint,
      method,
      status: statusCode.toString(),
    });
  }

  // Track database query performance
  trackDbQuery(queryName: string, durationMs: number, success: boolean): void {
    this.recordTimer("db.query_duration", durationMs, {
      query: queryName,
      status: success ? "success" : "error",
    });
  }

  // Track external API calls
  trackExternalApi(service: string, operation: string, durationMs: number, success: boolean): void {
    this.recordTimer("external_api.latency", durationMs, {
      service,
      operation,
      status: success ? "success" : "error",
    });
  }
}

// Get all metrics (for health endpoint)
export function getAllMetrics(): ReturnType<MetricsStore["getMetrics"]> {
  return metricsStore.getMetrics();
}

// Reset metrics (for testing)
export function resetMetrics(): void {
  metricsStore.reset();
}

// Predefined metrics collectors
export const apiMetrics = new MetricsCollector("api");
export const dbMetrics = new MetricsCollector("db");
export const paymentMetrics = new MetricsCollector("payment");
export const bookingMetrics = new MetricsCollector("booking");
export const authMetrics = new MetricsCollector("auth");
export const externalMetrics = new MetricsCollector("external");

// Business metrics collector
export const businessMetrics = new MetricsCollector("business");

// Track conversion funnel events
export function trackFunnelEvent(
  stage: "browse" | "cart_add" | "request_submit" | "vendor_accept" | "payment_complete",
  userId: string,
  metadata?: Record<string, string>
): void {
  businessMetrics.increment("funnel", { stage, userId, ...metadata });
  logger.info(`Funnel event: ${stage}`, { event: "funnel", stage, userId, ...metadata });
}

// Track vendor metrics
export function trackVendorMetric(
  metric: "response_rate" | "acceptance_rate" | "cancellation_rate" | "reliability_score",
  vendorId: string,
  value: number
): void {
  businessMetrics.gauge(`vendor.${metric}`, value, { vendorId });
}

// Track financial metrics
export function trackFinancialMetric(
  metric: "gmv" | "platform_fees" | "payouts" | "refunds",
  value: number,
  currency = "INR"
): void {
  businessMetrics.increment(`financial.${metric}`, { currency }, value);
}
