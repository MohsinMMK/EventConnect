/**
 * Repository utilities for type-safe database operations
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export type DbClient = SupabaseClient<Database>;

export interface RepositoryError {
  code: string;
  message: string;
  details?: string;
}

export interface RepositoryResult<T> {
  data: T | null;
  error: RepositoryError | null;
}

export function handleDbError(error: unknown): RepositoryError {
  if (error && typeof error === "object" && "code" in error) {
    const dbError = error as { code: string; message: string; details?: string };
    return {
      code: dbError.code,
      message: dbError.message,
      details: dbError.details,
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: error instanceof Error ? error.message : "An unknown error occurred",
  };
}

export function mapRepositoryResult<T>(result: { data: T | null; error: unknown }): RepositoryResult<T> {
  if (result.error) {
    return {
      data: null,
      error: handleDbError(result.error),
    };
  }
  return {
    data: result.data,
    error: null,
  };
}

// Type guards for database enums
export function isValidServiceType(value: string): value is Database["public"]["Enums"]["business_type"] {
  return ["VENUE", "CATERING", "DECOR", "PHOTOGRAPHY", "DJ", "OTHER"].includes(value);
}

export function isValidBookingStatus(value: string): value is Database["public"]["Enums"]["booking_status"] {
  return [
    "PENDING",
    "ACCEPTED",
    "REJECTED",
    "EXPIRED_12H",
    "PAID",
    "VENDOR_CANCELLED",
    "CUSTOMER_CANCELLED",
    "COMPLETED",
    "DISPUTED",
  ].includes(value);
}

export function isValidEventStatus(value: string): value is Database["public"]["Enums"]["event_status"] {
  return ["DRAFT", "ACTIVE", "COMPLETED", "CANCELLED"].includes(value);
}
