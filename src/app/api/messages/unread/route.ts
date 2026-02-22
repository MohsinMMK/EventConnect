/**
 * Messages Unread API Route
 *
 * Provides endpoint for getting unread message count within a booking scope.
 *
 * Endpoints:
 * - GET /api/messages/unread?bookingId={id} - Get unread message count
 */

import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";
import { getUnreadCount } from "@/services/messaging";

/**
 * Validate that the user is a participant in the booking
 * Returns the booking data if valid, null if not found, or throws error if unauthorized
 */
async function validateBookingParticipant(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  bookingId: string,
  userId: string
): Promise<{ customerId: string; vendorUserId: string | null } | null> {
  // Fetch booking with vendor's user_id
  const { data: booking, error } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id, vendor:vendor_id(user_id)")
    .eq("id", bookingId)
    .single();

  if (error || !booking) {
    return null;
  }

  // Extract vendor's user_id from the nested relation
  const vendorData = booking.vendor as { user_id: string } | { user_id: string }[] | null;
  const vendorUserId = Array.isArray(vendorData) ? vendorData[0]?.user_id : vendorData?.user_id;

  const isCustomer = booking.customer_id === userId;
  const isVendor = vendorUserId === userId;

  if (!isCustomer && !isVendor) {
    throw new Error("Forbidden: User is not a participant in this booking");
  }

  return {
    customerId: booking.customer_id,
    vendorUserId: vendorUserId || null,
  };
}

/**
 * GET /api/messages/unread?bookingId={id}
 *
 * Get the count of unread messages from the other party for a booking.
 * Requires authentication and validates user is a booking participant.
 *
 * Query Parameters:
 * - bookingId: string (required)
 *
 * Response:
 * - count: number of unread messages
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    // Get authenticated user
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required" },
        { status: 401 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    // Validate bookingId
    if (!bookingId) {
      return NextResponse.json(
        { error: "Bad Request: bookingId is required" },
        { status: 400 }
      );
    }

    // Validate user is a booking participant
    const supabase = await createSupabaseServerClient();
    const booking = await validateBookingParticipant(supabase, bookingId, user.id);

    if (!booking) {
      return NextResponse.json(
        { error: "Not Found: Booking not found" },
        { status: 404 }
      );
    }

    // Get unread message count (messages from other party only)
    const count = await getUnreadCount(bookingId, user.id);

    return NextResponse.json({ count }, { status: 200 });
  } catch (error) {
    console.error("Error getting unread count:", error);

    if (error instanceof Error && error.message.includes("Forbidden")) {
      return NextResponse.json(
        { error: error.message },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
