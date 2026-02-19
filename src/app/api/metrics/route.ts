/**
 * Metrics Endpoint
 * 
 * Exposes application metrics for monitoring systems.
 * Returns metrics in JSON format or Prometheus format if requested.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAllMetrics } from "@/lib/observability/metrics";
import { logger, createRequestLogger } from "@/lib/observability/logger";

// Simple auth check for metrics endpoint
function isAuthorized(request: NextRequest): boolean {
  const apiKey = request.headers.get("X-Metrics-API-Key");
  const expectedKey = process.env.METRICS_API_KEY;
  
  if (!expectedKey) {
    // If no key is configured, allow access in development
    return process.env.NODE_ENV === "development";
  }
  
  return apiKey === expectedKey;
}

// Convert metrics to Prometheus format
function toPrometheusFormat(metrics: ReturnType<typeof getAllMetrics>): string {
  const lines: string[] = [];
  
  // Add header
  lines.push("# EventConnect Metrics");
  lines.push(`# Generated at ${new Date().toISOString()}`);
  lines.push("");
  
  // Counters
  for (const [key, value] of Object.entries(metrics.counters)) {
    const metricName = key.replace(/[^a-zA-Z0-9_]/g, "_");
    lines.push(`# TYPE ${metricName} counter`);
    lines.push(`${metricName} ${value}`);
  }
  
  // Gauges
  for (const [key, value] of Object.entries(metrics.gauges)) {
    const metricName = key.replace(/[^a-zA-Z0-9_]/g, "_");
    lines.push(`# TYPE ${metricName} gauge`);
    lines.push(`${metricName} ${value}`);
  }
  
  // Histograms
  for (const [key, stats] of Object.entries(metrics.histograms)) {
    const metricName = key.replace(/[^a-zA-Z0-9_]/g, "_");
    lines.push(`# TYPE ${metricName} histogram`);
    lines.push(`${metricName}_count ${stats.count}`);
    lines.push(`${metricName}_sum ${stats.sum}`);
    lines.push(`${metricName}_avg ${stats.avg}`);
    lines.push(`${metricName}_p50 ${stats.p50}`);
    lines.push(`${metricName}_p95 ${stats.p95}`);
    lines.push(`${metricName}_p99 ${stats.p99}`);
  }
  
  // Timers
  for (const [key, stats] of Object.entries(metrics.timers)) {
    const metricName = key.replace(/[^a-zA-Z0-9_]/g, "_");
    lines.push(`# TYPE ${metricName} summary`);
    lines.push(`${metricName}_count ${stats.count}`);
    lines.push(`${metricName}_avg ${stats.avg}`);
    lines.push(`${metricName}_p50 ${stats.p50}`);
    lines.push(`${metricName}_p95 ${stats.p95}`);
    lines.push(`${metricName}_p99 ${stats.p99}`);
    lines.push(`${metricName}_max ${stats.max}`);
  }
  
  return lines.join("\n");
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestLogger = createRequestLogger();
  
  try {
    // Check authorization
    if (!isAuthorized(request)) {
      requestLogger.warn("Unauthorized metrics access attempt");
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
    
    // Get metrics
    const metrics = getAllMetrics();
    
    // Check Accept header for format preference
    const acceptHeader = request.headers.get("Accept");
    const format = request.nextUrl.searchParams.get("format");
    
    const usePrometheus = format === "prometheus" || 
                         acceptHeader?.includes("text/plain") ||
                         acceptHeader?.includes("prometheus");
    
    if (usePrometheus) {
      const prometheusMetrics = toPrometheusFormat(metrics);
      
      return new NextResponse(prometheusMetrics, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
        },
      });
    }
    
    // Return JSON format
    return NextResponse.json({
      timestamp: new Date().toISOString(),
      service: "eventconnect",
      version: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
      environment: process.env.NODE_ENV || "development",
      metrics,
    });
  } catch (error) {
    requestLogger.error("Failed to retrieve metrics", error as Error);
    
    return NextResponse.json(
      { error: "Failed to retrieve metrics" },
      { status: 500 }
    );
  }
}

// Allow POST for clearing metrics (development only)
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Not allowed in production" },
      { status: 403 }
    );
  }
  
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  
  const { resetMetrics } = await import("@/lib/observability/metrics");
  resetMetrics();
  
  logger.info("Metrics reset");
  
  return NextResponse.json({ message: "Metrics reset" });
}
