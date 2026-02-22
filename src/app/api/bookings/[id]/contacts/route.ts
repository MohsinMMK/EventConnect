/**
 * Contact Masking API Endpoint
 *
 * Provides privacy-safe contact information for booking participants.
 * Contacts are masked (set to null) until booking status is PAID or COMPLETED.
 *
 * Requirements Covered:
 * - PRIV-01: Vendor contact details are masked until booking is PAID
 * - PRIV-02: Contact reveal only happens on PAID or COMPLETED status
 */

import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  shouldRevealContacts,
  getContactRevealStatusMessage,
} from "@/lib/privacy";
import type { BookingStatus } from "@/types/domain";

/**
 * Response structure for contact information endpoint
 */
interface ContactsResponse {
  bookingId: string;
  status: BookingStatus;
  isRevealed: boolean;
  customer: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
  };
  vendor: {
    id: string;
    businessName: string;
    phone: string | null;
    email: string | null;
  };
  revealMessage: string;
}

/**
 * Database row structure for booking with related profiles
 */
interface BookingWithContacts {
  id: string;
  status: BookingStatus;
  customer_id: string;
  vendor_id: string;
  customer: {
    id: string;
    full_name: string;
    phone: string | null;
    email: string | null;
  } | null;
  vendor: {
    id: string;
    business_name: string;
    phone: string | null;
    email: string | null;
  } | null;
}

/**
 * GET /api/bookings/[id]/contacts
 *
 * Returns privacy-safe contact information for both booking participants.
 * Contacts are masked (null) if booking status is not PAID or COMPLETED.
 *
 * @param request - Next.js request object
 * @param params - Route parameters containing booking ID
 * @returns JSON response with masked or revealed contact information
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id: bookingId } = await params;

    // Validate booking ID
    if (!bookingId) {
      return NextResponse.json(
        { error: "Booking ID is required" },
        { status: 400 }
      );
    }

    // Initialize Supabase client and get current user
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required" },
        { status: 401 }
      );
    }

    // Fetch booking with customer and vendor contact information
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(
        `
        id,
        status,
        customer_id,
        vendor_id,
        customer:customer_id(id, full_name, phone, email),
        vendor:vendor_id(id, business_name, phone, email)
      `
      )
      .eq("id", bookingId)
      .single();

    if (bookingError) {
      console.error("Error fetching booking:", bookingError);
      return NextResponse.json(
        { error: "Failed to fetch booking information" },
        { status: 500 }
      );
    }

    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found" },
        { status: 404 }
      );
    }

    // Type assertion for the booking data
    const bookingData = booking as unknown as BookingWithContacts;

    // Verify user is a participant in this booking (customer or vendor)
    const isCustomer = bookingData.customer_id === user.id;
    const isVendor = bookingData.vendor_id === user.id;

    if (!isCustomer && !isVendor) {
      return NextResponse.json(
        { error: "Forbidden: You are not a participant in this booking" },
        { status: 403 }
      );
    }

    // Determine if contacts should be revealed based on booking status
    const isRevealed = shouldRevealContacts(bookingData.status);

    // Server-side masking: always mask on server before sending to client
    // If NOT revealed, set phone/email to null
    const safeCustomer = {
      id: bookingData.customer?.id || bookingData.customer_id,
      fullName: bookingData.customer?.full_name || "Unknown Customer",
      phone: isRevealed ? (bookingData.customer?.phone ?? null) : null,
      email: isRevealed ? (bookingData.customer?.email ?? null) : null,
    };

    const safeVendor = {
      id: bookingData.vendor?.id || bookingData.vendor_id,
      businessName: bookingData.vendor?.business_name || "Unknown Vendor",
      phone: isRevealed ? (bookingData.vendor?.phone ?? null) : null,
      email: isRevealed ? (bookingData.vendor?.email ?? null) : null,
    };

    // Build response
    const response: ContactsResponse = {
      bookingId: bookingData.id,
      status: bookingData.status,
      isRevealed,
      customer: safeCustomer,
      vendor: safeVendor,
      revealMessage: getContactRevealStatusMessage(isRevealed),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error in contacts endpoint:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json(
      { error: `Internal server error: ${errorMessage}` },
      { status: 500 }
    );
  }
}
