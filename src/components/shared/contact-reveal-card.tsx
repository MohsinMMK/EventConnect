"use client";

/**
 * Contact Reveal Card Component
 *
 * Displays contact information with privacy-safe masking.
 * - Shows masked view with lock icon when contacts are not revealed
 * - Shows full contact details with tap-to-call and mailto links when revealed
 *
 * Requirements Covered:
 * - PRIV-01: Vendor contact details are masked until booking is PAID
 * - PRIV-02: Contact reveal only happens on PAID or COMPLETED status
 */

import { Phone, Mail, Lock, User, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Contact information for a participant
 */
interface ContactInfo {
  id: string;
  fullName?: string;
  businessName?: string;
  phone: string | null;
  email: string | null;
}

/**
 * Props for the ContactRevealCard component
 */
interface ContactRevealCardProps {
  /** Booking ID for context */
  bookingId: string;
  /** Contact information to display */
  contact: ContactInfo;
  /** Whether contacts are revealed (PAID/COMPLETED status) */
  isRevealed: boolean;
  /** Whether this is the current user's own contact info */
  isOwnContact: boolean;
  /** Optional CSS class for styling */
  className?: string;
}

/**
 * Formats a phone number for display
 */
function formatPhoneDisplay(
  phone: string | null,
  isRevealed: boolean,
  isOwnNumber: boolean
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
 * Formats an email for display
 */
function formatEmailDisplay(
  email: string | null,
  isRevealed: boolean,
  isOwnEmail: boolean
): string {
  if (isOwnEmail) {
    return email || "Not provided";
  }
  if (isRevealed) {
    return email || "Not provided";
  }
  return "Available after payment";
}

/**
 * Contact Reveal Card
 *
 * Displays contact information with appropriate masking based on booking status.
 * When contacts are not yet revealed, shows a privacy message with lock icon.
 * When revealed, shows full contact info with action buttons.
 */
export function ContactRevealCard({
  contact,
  isRevealed,
  isOwnContact,
  className,
}: ContactRevealCardProps) {
  const isBusiness = Boolean(contact.businessName);
  const displayName = contact.businessName || contact.fullName || "Unknown";

  const phoneDisplay = formatPhoneDisplay(
    contact.phone,
    isRevealed,
    isOwnContact
  );
  const emailDisplay = formatEmailDisplay(
    contact.email,
    isRevealed,
    isOwnContact
  );

  const hasPhone = Boolean(contact.phone);
  const hasEmail = Boolean(contact.email);

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isBusiness ? (
              <Building2
                className="size-5 text-zinc-500"
                aria-hidden="true"
              />
            ) : (
              <User className="size-5 text-zinc-500" aria-hidden="true" />
            )}
            <CardTitle className="text-base font-semibold">
              {isOwnContact ? "Your Contact Info" : displayName}
            </CardTitle>
          </div>
          {!isRevealed && !isOwnContact && (
            <Badge variant="secondary" className="gap-1">
              <Lock className="size-3" aria-hidden="true" />
              <span className="sr-only">Status:</span>
              Locked
            </Badge>
          )}
          {isRevealed && !isOwnContact && (
            <Badge variant="success" className="bg-emerald-100 text-emerald-700">
              Revealed
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Phone Section */}
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full",
              isRevealed || isOwnContact
                ? "bg-sky-50 text-sky-600"
                : "bg-zinc-100 text-zinc-400"
            )}
          >
            <Phone className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-900">Phone</p>
            <p
              className={cn(
                "text-sm",
                isRevealed || isOwnContact
                  ? hasPhone
                    ? "text-zinc-700"
                    : "italic text-zinc-400"
                  : "text-zinc-500"
              )}
            >
              {phoneDisplay}
            </p>

            {/* Tap-to-call button (only when revealed and has phone) */}
            {isRevealed && hasPhone && !isOwnContact && (
              <a
                href={`tel:${contact.phone}`}
                className="mt-2 inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-300 bg-white/70 px-3 text-xs font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call
              </a>
            )}
          </div>
        </div>

        {/* Email Section */}
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full",
              isRevealed || isOwnContact
                ? "bg-sky-50 text-sky-600"
                : "bg-zinc-100 text-zinc-400"
            )}
          >
            <Mail className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-900">Email</p>
            <p
              className={cn(
                "truncate text-sm",
                isRevealed || isOwnContact
                  ? hasEmail
                    ? "text-zinc-700"
                    : "italic text-zinc-400"
                  : "text-zinc-500"
              )}
            >
              {emailDisplay}
            </p>

            {/* Mailto button (only when revealed and has email) */}
            {isRevealed && hasEmail && !isOwnContact && (
              <a
                href={`mailto:${contact.email}`}
                className="mt-2 inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-300 bg-white/70 px-3 text-xs font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Mail className="size-4" aria-hidden="true" />
                Send Email
              </a>
            )}
          </div>
        </div>

        {/* Privacy Notice (when not revealed) */}
        {!isRevealed && !isOwnContact && (
          <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <p className="flex items-start gap-2">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Contact information will be available after payment is completed.
                Please use in-app messaging for now.
              </span>
            </p>
          </div>
        )}

        {/* Revealed notice */}
        {isRevealed && !isOwnContact && (
          <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            <p>
              Contact information is now available. You can call directly or
              continue messaging through the app.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Loading skeleton for ContactRevealCard
 */
export function ContactRevealCardSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="size-5 animate-pulse rounded bg-zinc-200" />
          <div className="h-5 w-32 animate-pulse rounded bg-zinc-200" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Phone skeleton */}
        <div className="flex items-start gap-3">
          <div className="size-10 shrink-0 animate-pulse rounded-full bg-zinc-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-12 animate-pulse rounded bg-zinc-200" />
            <div className="h-4 w-40 animate-pulse rounded bg-zinc-200" />
          </div>
        </div>
        {/* Email skeleton */}
        <div className="flex items-start gap-3">
          <div className="size-10 shrink-0 animate-pulse rounded-full bg-zinc-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-12 animate-pulse rounded bg-zinc-200" />
            <div className="h-4 w-48 animate-pulse rounded bg-zinc-200" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
