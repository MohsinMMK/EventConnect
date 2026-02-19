"use client";

import type { CLSMetric, FCPMetric, FIDMetric, INPMetric, LCPMetric, TTFBMetric } from "web-vitals";

export type WebVitalsMetric =
  | LCPMetric
  | FIDMetric
  | CLSMetric
  | FCPMetric
  | TTFBMetric
  | INPMetric;

interface WebVitalsReport {
  name: string;
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  delta: number;
  id: string;
  navigationType?: string;
}

/**
 * Web Vitals thresholds based on Google's Core Web Vitals
 */
const THRESHOLDS: Record<string, { good: number; poor: number }> = {
  LCP: { good: 2500, poor: 4000 }, // Largest Contentful Paint (ms)
  FID: { good: 100, poor: 300 },   // First Input Delay (ms)
  INP: { good: 200, poor: 500 },   // Interaction to Next Paint (ms)
  CLS: { good: 0.1, poor: 0.25 },  // Cumulative Layout Shift
  FCP: { good: 1800, poor: 3000 }, // First Contentful Paint (ms)
  TTFB: { good: 800, poor: 1800 }, // Time to First Byte (ms)
};

/**
 * Get rating based on metric value
 */
function getRating(name: string, value: number): "good" | "needs-improvement" | "poor" {
  const threshold = THRESHOLDS[name];
  if (!threshold) return "good";

  if (value <= threshold.good) return "good";
  if (value >= threshold.poor) return "poor";
  return "needs-improvement";
}

/**
 * Report Web Vitals metrics
 * In production, send to analytics service
 */
function reportWebVitals(metric: WebVitalsMetric): WebVitalsReport {
  const report: WebVitalsReport = {
    name: metric.name,
    value: metric.value,
    rating: getRating(metric.name, metric.value),
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
  };

  // Log in development
  if (process.env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console
    console.log(`[Web Vitals] ${report.name}:`, {
      value: Math.round(report.value * 100) / 100,
      rating: report.rating,
    });
  }

  // In production, send to analytics
  // Example: sendToAnalytics(report);
  
  return report;
}

/**
 * Initialize Web Vitals monitoring
 * Call this in your root layout or app component
 */
export function initWebVitals() {
  if (typeof window === "undefined") return;

  // Dynamically import web-vitals to avoid server-side issues
  import("web-vitals").then(({ onCLS, onINP, onLCP, onFCP, onTTFB }) => {
    // Core Web Vitals
    onCLS(reportWebVitals);
    onINP(reportWebVitals);
    onLCP(reportWebVitals);
    
    // Other metrics
    onFCP(reportWebVitals);
    onTTFB(reportWebVitals);
  });
}

/**
 * Performance observer for custom metrics
 */
export function observeCustomMetrics() {
  if (typeof window === "undefined" || !("PerformanceObserver" in window)) {
    return;
  }

  try {
    // Observe long tasks
    const longTaskObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        // Report long tasks that might affect interactivity
        if (entry.duration > 50) {
          // eslint-disable-next-line no-console
          console.warn("[Performance] Long task detected:", {
            duration: entry.duration,
            startTime: entry.startTime,
          });
        }
      }
    });

    longTaskObserver.observe({ entryTypes: ["longtask"] });
  } catch {
    // PerformanceObserver not supported
  }
}

/**
 * Measure custom timing
 */
export function measureTiming(name: string, startMark?: string, endMark?: string) {
  if (typeof window === "undefined" || !window.performance) {
    return;
  }

  try {
    if (startMark && endMark) {
      performance.measure(name, startMark, endMark);
    } else {
      performance.mark(name);
    }
  } catch {
    // Measurement failed
  }
}

/**
 * Get navigation timing
 */
export function getNavigationTiming() {
  if (typeof window === "undefined" || !window.performance) {
    return null;
  }

  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
  
  if (!navigation) return null;

  return {
    dnsLookup: navigation.domainLookupEnd - navigation.domainLookupStart,
    tcpConnection: navigation.connectEnd - navigation.connectStart,
    serverResponse: navigation.responseEnd - navigation.requestStart,
    domProcessing: navigation.domComplete - navigation.responseEnd,
    loadEvent: navigation.loadEventEnd - navigation.loadEventStart,
    totalLoadTime: navigation.loadEventEnd - navigation.startTime,
  };
}
