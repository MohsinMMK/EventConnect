/**
 * Messages Read API Route
 *
 * Provides endpoint for marking messages as read within a booking scope.
 *
 * Endpoints:
 * - POST /api/messages/read - Mark all messages from other party as read
 */

import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";
import { markMessagesAsRead } from "@/services/messaging";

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
 * POST /api/messages/read
 *
 * Mark all messages from the other party as read for a booking.
 * Requires authentication and validates user is a booking participant.
 *
 * Request Body:
 * - bookingId: string (required)
 *
 * Response:
 * - count: number of messages marked as read
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Get authenticated user
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required" },
        { status: 401 }
      );
    }

    // Parse request body
    let body: { bookingId?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Bad Request: Invalid JSON body" },
        { status: 400 }
      );
    }

    const { bookingId } = body;

    // Validate required fields
    if (!bookingId || typeof bookingId !== "string") {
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

    // Mark messages as read (messages from other party only)
    const count = await markMessagesAsRead(bookingId, user.id);

    return NextResponse.json({ count }, { status: 200 });
  } catch (error) {
    console.error("Error marking messages as read:", error);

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
