import type { BookingEntity, BookingStatus } from "@/types/domain";

/**
 * Privacy Rules:
 * - Vendor phone numbers NEVER exposed to customers until booking status = PAID
 * - Customer phone numbers NEVER exposed to vendors until booking status = PAID
 * - Pre-payment communication happens via in-app messaging only
 * - After payment, numbers are revealed with one-tap call button
 */

const REVEAL_STATUSES: BookingStatus[] = ["PAID", "COMPLETED"];

/**
 * Check if contact data should be revealed based on booking status
 */
export function shouldRevealContacts(status: BookingStatus): boolean {
  return REVEAL_STATUSES.includes(status);
}

/**
 * Check if booking has reached a status where contacts are revealed
 */
export function isContactRevealed(booking: Pick<BookingEntity, "status">): boolean {
  return shouldRevealContacts(booking.status);
}

/**
 * Mask a phone number for display when not revealed
 */
export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return "Not available";
  
  // Show last 4 digits only
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length < 4) return "****";
  
  return `****${cleaned.slice(-4)}`;
}

/**
 * Get display text for phone number based on reveal status
 */
export function getPhoneDisplayText(
  phone: string | null | undefined,
  isRevealed: boolean,
  isOwnNumber: boolean = false
): string {
  if (isOwnNumber) {
    return phone || "Not provided";
  }
  
  if (isRevealed) {
    return phone || "Not provided";
  }
  
  return "Available after payment";
}

/**
 * Privacy-safe user profile with optional contact masking
 */
export interface PrivacySafeProfile {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  isContactRevealed: boolean;
}

/**
 * Create a privacy-safe profile with contact data masked if needed
 */
export function createPrivacySafeProfile(
  profile: {
    id: string;
    full_name: string;
    phone?: string | null;
    email?: string | null;
  },
  bookingStatus: BookingStatus,
  isOwnProfile: boolean = false
): PrivacySafeProfile {
  const isRevealed = isOwnProfile || shouldRevealContacts(bookingStatus);
  
  return {
    id: profile.id,
    fullName: profile.full_name,
    phone: isRevealed ? (profile.phone || null) : null,
    email: isRevealed ? (profile.email || null) : null,
    isContactRevealed: isRevealed,
  };
}

/**
 * Server-side validation: ensure contact data is not leaked in API responses
 * This function should be called before returning profile data
 */
export function sanitizeProfileForResponse<T extends { phone?: string | null; email?: string | null }>(
  profile: T,
  bookingStatus: BookingStatus,
  isOwnProfile: boolean = false
): T {
  if (isOwnProfile || shouldRevealContacts(bookingStatus)) {
    return profile;
  }
  
  // Return profile with contact info stripped
  return {
    ...profile,
    phone: null,
    email: null,
  };
}

/**
 * Get contact reveal status message
 */
export function getContactRevealStatusMessage(isRevealed: boolean): string {
  if (isRevealed) {
    return "Contact information is now available. You can call directly or continue messaging.";
  }
  
  return "Contact information will be available after payment is completed. Please use in-app messaging.";
}

/**
 * Type guard to check if booking status allows contact reveal
 */
export function canAccessContacts(status: string): status is "PAID" | "COMPLETED" {
  return status === "PAID" || status === "COMPLETED";
}

/**
 * Privacy error for unauthorized contact access attempts
 */
export class PrivacyError extends Error {
  constructor(message: string = "Contact information is not available until payment is completed") {
    super(message);
    this.name = "PrivacyError";
  }
}

/**
 * Validate contact access and throw if not authorized
 */
export function validateContactAccess(
  bookingStatus: BookingStatus,
  action: string = "access contact information"
): void {
  if (!shouldRevealContacts(bookingStatus)) {
    throw new PrivacyError(`Cannot ${action} until booking is paid`);
  }
}
