/**
 * Structured Logging Utility
 * 
 * Provides JSON-formatted logs for production with correlation IDs
 * for request tracing. Supports multiple log levels and redacts
 * sensitive information.
 */

import pino, { Logger as PinoLogger, LevelWithSilent } from "pino";

// Log levels in order of severity
export const LOG_LEVELS = ["DEBUG", "INFO", "WARN", "ERROR", "FATAL"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

// Sensitive fields that should never be logged
const SENSITIVE_FIELDS = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
  "apiKey",
  "secret",
  "creditCard",
  "cardNumber",
  "cvv",
  "ssn",
  "email",
  "phone",
  "address",
  "stripeAccountId",
  "paymentMethodId",
];

// PII fields for selective redaction
const PII_FIELDS = [
  "email",
  "phone",
  "firstName",
  "lastName",
  "fullName",
  "address",
  "dateOfBirth",
  "ssn",
];

interface LogContext {
  correlationId?: string;
  userId?: string;
  sessionId?: string;
  requestId?: string;
  [key: string]: unknown;
}

interface LogEvent {
  level: LogLevel;
  message: string;
  context?: LogContext;
  error?: Error;
  metadata?: Record<string, unknown>;
  timestamp: string;
  service: string;
  version: string;
}

// Redact sensitive fields from objects
function redactSensitiveData(obj: unknown): Record<string, unknown> | unknown {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === "string") {
    // Redact potential sensitive patterns in strings
    let redacted = obj;
    // Redact email patterns
    redacted = redacted.replace(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      "[REDACTED_EMAIL]"
    );
    // Redact phone patterns
    redacted = redacted.replace(
      /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,
      "[REDACTED_PHONE]"
    );
    return redacted;
  }

  if (typeof obj !== "object") {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(redactSensitiveData);
  }

  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    
    // Check for sensitive fields
    if (SENSITIVE_FIELDS.some((field) => lowerKey.includes(field.toLowerCase()))) {
      redacted[key] = "[REDACTED]";
    } else if (PII_FIELDS.some((field) => lowerKey.includes(field.toLowerCase()))) {
      // Partial redaction for PII
      if (typeof value === "string" && value.length > 4) {
        redacted[key] = value.slice(0, 2) + "***" + value.slice(-2);
      } else {
        redacted[key] = "[REDACTED_PII]";
      }
    } else {
      redacted[key] = redactSensitiveData(value);
    }
  }
  
  return redacted;
}

// Get log level from environment
function getLogLevel(): LevelWithSilent {
  const envLevel = process.env.LOG_LEVEL?.toLowerCase();
  const validLevels: LevelWithSilent[] = ["debug", "info", "warn", "error", "fatal", "silent"];
  
  if (envLevel && validLevels.includes(envLevel as LevelWithSilent)) {
    return envLevel as LevelWithSilent;
  }
  
  // Default to info in production, debug in development
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

// Create base logger instance
function createBaseLogger(): PinoLogger {
  const isProduction = process.env.NODE_ENV === "production";
  const isVercel = process.env.VERCEL === "1";
  
  return pino({
    level: getLogLevel(),
    base: {
      service: "eventconnect",
      version: process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0",
      environment: process.env.NODE_ENV || "development",
    },
    // Use JSON in production, pretty in development
    transport: !isProduction && !isVercel
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "yyyy-mm-dd HH:MM:ss.l",
            ignore: "pid,hostname",
          },
        }
      : undefined,
    // Redact sensitive fields
    redact: {
      paths: [
        "*.password",
        "*.token",
        "*.accessToken",
        "*.refreshToken",
        "*.authorization",
        "*.apiKey",
        "*.secret",
        "*.creditCard",
        "*.cardNumber",
        "*.cvv",
        "*.stripeAccountId",
        "*.paymentMethodId",
        "req.headers.authorization",
        "req.headers.cookie",
      ],
      remove: true,
    },
  });
}

// Singleton logger instance
let baseLogger: PinoLogger | null = null;

function getBaseLogger(): PinoLogger {
  if (!baseLogger) {
    baseLogger = createBaseLogger();
  }
  return baseLogger;
}

// Logger class with context support
export class Logger {
  private context: LogContext;
  private logger: PinoLogger;

  constructor(context: LogContext = {}) {
    this.context = context;
    this.logger = getBaseLogger();
  }

  // Create child logger with additional context
  child(additionalContext: LogContext): Logger {
    return new Logger({
      ...this.context,
      ...additionalContext,
    });
  }

  // Generate correlation ID
  static generateCorrelationId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }

  private log(
    level: LogLevel,
    message: string,
    metadata?: Record<string, unknown>,
    error?: Error
  ): void {
    const logData: Record<string, unknown> = {
      ...(redactSensitiveData(this.context) as Record<string, unknown>),
      ...(metadata ? redactSensitiveData(metadata) as Record<string, unknown> : {}),
    };

    if (error) {
      logData.error = {
        message: error.message,
        name: error.name,
        stack: error.stack,
        ...(error.cause ? { cause: error.cause } : {}),
      };
    }

    const pinoLevel = level.toLowerCase() as LevelWithSilent;
    
    switch (pinoLevel) {
      case "debug":
        this.logger.debug(logData, message);
        break;
      case "info":
        this.logger.info(logData, message);
        break;
      case "warn":
        this.logger.warn(logData, message);
        break;
      case "error":
      case "fatal":
        this.logger.error(logData, message);
        break;
    }
  }

  debug(message: string, metadata?: Record<string, unknown>): void {
    this.log("DEBUG", message, metadata);
  }

  info(message: string, metadata?: Record<string, unknown>): void {
    this.log("INFO", message, metadata);
  }

  warn(message: string, metadata?: Record<string, unknown>, error?: Error): void {
    this.log("WARN", message, metadata, error);
  }

  error(message: string, error?: Error, metadata?: Record<string, unknown>): void {
    this.log("ERROR", message, metadata, error);
  }

  fatal(message: string, error?: Error, metadata?: Record<string, unknown>): void {
    this.log("FATAL", message, metadata, error);
  }

  // Log booking state changes
  logBookingTransition(params: {
    bookingId: string;
    fromStatus: string;
    toStatus: string;
    actorId: string;
    actorRole: string;
    metadata?: Record<string, unknown>;
  }): void {
    this.info("Booking state transition", {
      event: "booking.transition",
      bookingId: params.bookingId,
      fromStatus: params.fromStatus,
      toStatus: params.toStatus,
      actorId: params.actorId,
      actorRole: params.actorRole,
      ...params.metadata,
    });
  }

  // Log payment events
  logPaymentEvent(params: {
    event: "payment.intent.created" | "payment.succeeded" | "payment.failed" | "payment.refunded" | "payout.initiated";
    bookingId: string;
    amount: number;
    currency?: string;
    paymentId?: string;
    metadata?: Record<string, unknown>;
  }): void {
    this.info(`Payment event: ${params.event}`, {
      event: params.event,
      bookingId: params.bookingId,
      amount: params.amount,
      currency: params.currency || "INR",
      paymentId: params.paymentId,
      ...params.metadata,
    });
  }

  // Log security events
  logSecurityEvent(params: {
    event: "auth.login" | "auth.logout" | "auth.failed" | "auth.unauthorized" | 
           "vendor.suspended" | "dispute.created" | "suspicious.activity";
    userId?: string;
    ip?: string;
    userAgent?: string;
    metadata?: Record<string, unknown>;
  }): void {
    this.info(`Security event: ${params.event}`, {
      event: `security.${params.event}`,
      severity: "high",
      userId: params.userId,
      ip: params.ip,
      userAgent: params.userAgent,
      ...params.metadata,
    });
  }

  // Log performance metrics
  logPerformance(params: {
    operation: string;
    durationMs: number;
    success: boolean;
    metadata?: Record<string, unknown>;
  }): void {
    this.debug("Performance metric", {
      event: "performance",
      operation: params.operation,
      durationMs: params.durationMs,
      success: params.success,
      ...params.metadata,
    });
  }
}

// Default logger instance
export const logger = new Logger();

// Server-side request logger with correlation ID
export function createRequestLogger(requestId?: string): Logger {
  return new Logger({
    correlationId: requestId || Logger.generateCorrelationId(),
    requestId: requestId || Logger.generateCorrelationId(),
  });
}

// Client-side logger (for browser)
export function createClientLogger(userId?: string, sessionId?: string): Logger {
  return new Logger({
    correlationId: Logger.generateCorrelationId(),
    userId,
    sessionId,
  });
}
