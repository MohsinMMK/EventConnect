/**
 * Health Check Endpoint
 * 
 * Provides system health status including:
 * - Database connectivity
 * - External service health (Stripe, Supabase)
 * - Response time checks
 * - Memory usage
 */

import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logger, createRequestLogger } from "@/lib/observability/logger";
import { getAllMetrics } from "@/lib/observability/metrics";
import { captureError } from "@/lib/observability/error-tracking";

interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  version: string;
  environment: string;
  checks: {
    database: {
      status: "up" | "down";
      responseTimeMs: number;
      message?: string;
    };
    supabase: {
      status: "up" | "down";
      responseTimeMs: number;
      message?: string;
    };
    stripe: {
      status: "up" | "down" | "unknown";
      responseTimeMs: number;
      message?: string;
    };
    memory: {
      status: "healthy" | "warning" | "critical";
      usedPercent: number;
      usedMB: number;
      totalMB: number;
    };
  };
  uptime: number;
}

// Store server start time for uptime calculation
const SERVER_START_TIME = Date.now();

// Health check timeout
const HEALTH_CHECK_TIMEOUT_MS = 5000;

async function checkDatabaseHealth(): Promise<HealthStatus["checks"]["database"]> {
  const startTime = performance.now();
  
  try {
    const supabase = await createSupabaseServerClient();
    
    // Execute a simple query to check connectivity
    const { error } = await supabase
      .from("vendors")
      .select("id")
      .limit(1);
    
    const responseTimeMs = Math.round(performance.now() - startTime);
    
    if (error) {
      throw error;
    }
    
    return {
      status: "up",
      responseTimeMs,
    };
  } catch (error) {
    const responseTimeMs = Math.round(performance.now() - startTime);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return {
      status: "down",
      responseTimeMs,
      message: errorMessage,
    };
  }
}

async function checkSupabaseHealth(): Promise<HealthStatus["checks"]["supabase"]> {
  const startTime = performance.now();
  
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    
    if (!supabaseUrl) {
      throw new Error("Supabase URL not configured");
    }
    
    // Check if Supabase is reachable
    const response = await fetch(`${supabaseUrl}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS),
    });
    
    const responseTimeMs = Math.round(performance.now() - startTime);
    
    return {
      status: response.ok ? "up" : "down",
      responseTimeMs,
      message: response.ok ? undefined : `HTTP ${response.status}`,
    };
  } catch (error) {
    const responseTimeMs = Math.round(performance.now() - startTime);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return {
      status: "down",
      responseTimeMs,
      message: errorMessage,
    };
  }
}

async function checkStripeHealth(): Promise<HealthStatus["checks"]["stripe"]> {
  const startTime = performance.now();
  
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    
    if (!stripeSecretKey) {
      return {
        status: "unknown",
        responseTimeMs: 0,
        message: "Stripe not configured",
      };
    }
    
    // Check Stripe API status
    const response = await fetch("https://api.stripe.com/v1/account", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
      },
      signal: AbortSignal.timeout(HEALTH_CHECK_TIMEOUT_MS),
    });
    
    const responseTimeMs = Math.round(performance.now() - startTime);
    
    return {
      status: response.ok ? "up" : "down",
      responseTimeMs,
      message: response.ok ? undefined : `HTTP ${response.status}`,
    };
  } catch (error) {
    const responseTimeMs = Math.round(performance.now() - startTime);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return {
      status: "down",
      responseTimeMs,
      message: errorMessage,
    };
  }
}

function checkMemoryHealth(): HealthStatus["checks"]["memory"] {
  const memoryUsage = process.memoryUsage();
  const usedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
  const totalMB = Math.round(memoryUsage.heapTotal / 1024 / 1024);
  const usedPercent = Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100);
  
  let status: "healthy" | "warning" | "critical" = "healthy";
  if (usedPercent > 90) {
    status = "critical";
  } else if (usedPercent > 75) {
    status = "warning";
  }
  
  return {
    status,
    usedPercent,
    usedMB,
    totalMB,
  };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestLogger = createRequestLogger();
  const startTime = performance.now();
  
  try {
    // Run all health checks in parallel
    const [database, supabase, stripe, memory] = await Promise.all([
      checkDatabaseHealth(),
      checkSupabaseHealth(),
      checkStripeHealth(),
      Promise.resolve(checkMemoryHealth()),
    ]);
    
    // Determine overall status
    let status: HealthStatus["status"] = "healthy";
    
    const failedChecks = [
      database.status === "down",
      supabase.status === "down",
      stripe.status === "down",
      memory.status === "critical",
    ].filter(Boolean).length;
    
    if (failedChecks >= 2) {
      status = "unhealthy";
    } else if (failedChecks === 1 || memory.status === "warning") {
      status = "degraded";
    }
    
    const healthStatus: HealthStatus = {
      status,
      timestamp: new Date().toISOString(),
      version: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
      environment: process.env.NODE_ENV || "development",
      checks: {
        database,
        supabase,
        stripe,
        memory,
      },
      uptime: Math.floor((Date.now() - SERVER_START_TIME) / 1000),
    };
    
    // Log health check result
    requestLogger.info("Health check completed", {
      status,
      responseTimeMs: Math.round(performance.now() - startTime),
      checks: {
        database: database.status,
        supabase: supabase.status,
        stripe: stripe.status,
        memory: memory.status,
      },
    });
    
    // Return appropriate status code
    const statusCode = status === "healthy" ? 200 : status === "degraded" ? 200 : 503;
    
    return NextResponse.json(healthStatus, { status: statusCode });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    requestLogger.error("Health check failed", error as Error);
    captureError(error as Error, { correlationId: requestLogger["context"]?.correlationId });
    
    return NextResponse.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        version: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
        environment: process.env.NODE_ENV || "development",
        error: errorMessage,
        uptime: Math.floor((Date.now() - SERVER_START_TIME) / 1000),
      },
      { status: 503 }
    );
  }
}

// HEAD endpoint for simple uptime checks (faster)
export async function HEAD(): Promise<NextResponse> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("vendors").select("id").limit(1);
    
    if (error) {
      throw error;
    }
    
    return new NextResponse(null, { status: 200 });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}
