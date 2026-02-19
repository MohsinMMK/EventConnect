import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";

// Rate limiters for different endpoints
const rateLimiters = {
  // Booking submissions: 5 per minute per IP
  bookingSubmit: new RateLimiterMemory({
    keyPrefix: "booking_submit",
    points: 5,
    duration: 60,
  }),

  // Login attempts: 5 per 15 minutes per IP
  login: new RateLimiterMemory({
    keyPrefix: "login",
    points: 5,
    duration: 15 * 60,
  }),

  // Payment processing: 10 per minute per user
  payment: new RateLimiterMemory({
    keyPrefix: "payment",
    points: 10,
    duration: 60,
  }),

  // General API mutations: 30 per minute per IP
  general: new RateLimiterMemory({
    keyPrefix: "general_api",
    points: 30,
    duration: 60,
  }),

  // Cancellation: 3 per 5 minutes per user
  cancellation: new RateLimiterMemory({
    keyPrefix: "cancellation",
    points: 3,
    duration: 5 * 60,
  }),
};

export type RateLimitType = keyof typeof rateLimiters;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime?: Date;
  retryAfter?: number;
}

export async function checkRateLimit(
  type: RateLimitType,
  identifier: string
): Promise<RateLimitResult> {
  const limiter = rateLimiters[type];

  try {
    const res = await limiter.consume(identifier);
    
    return {
      allowed: true,
      remaining: res.remainingPoints,
      resetTime: new Date(Date.now() + res.msBeforeNext),
    };
  } catch (rej) {
    if (rej instanceof RateLimiterRes) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: new Date(Date.now() + rej.msBeforeNext),
        retryAfter: Math.ceil(rej.msBeforeNext / 1000),
      };
    }
    throw rej;
  }
}

export async function resetRateLimit(type: RateLimitType, identifier: string): Promise<void> {
  const limiter = rateLimiters[type];
  await limiter.delete(identifier);
}

// Helper to get IP from request (for server actions)
export function getClientIdentifier(userId?: string): string {
  // In production, this should use the actual IP from headers
  // For now, use userId if available, otherwise a default
  return userId || "anonymous";
}

// Security event logging
export function logSecurityEvent(
  event: string,
  details: Record<string, unknown>
): void {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    event,
    ...details,
  };

  // In production, send to proper logging service
  // For now, log to console with a specific format
  if (process.env.NODE_ENV === "production") {
    // Use structured logging in production
    console.log(JSON.stringify(logEntry));
  } else {
    console.warn(`[SECURITY] ${event}:`, details);
  }
}

// Wrapper for rate-limited server actions
export function withRateLimit<T extends (...args: unknown[]) => Promise<unknown>>(
  type: RateLimitType,
  action: T,
  getIdentifier?: () => string
): T {
  return (async (...args: unknown[]) => {
    const identifier = getIdentifier ? getIdentifier() : getClientIdentifier();
    const rateLimit = await checkRateLimit(type, identifier);

    if (!rateLimit.allowed) {
      logSecurityEvent("RATE_LIMIT_EXCEEDED", {
        type,
        identifier,
        retryAfter: rateLimit.retryAfter,
      });

      throw new Error(
        `Rate limit exceeded. Please try again in ${rateLimit.retryAfter} seconds.`
      );
    }

    return action(...args);
  }) as T;
}
