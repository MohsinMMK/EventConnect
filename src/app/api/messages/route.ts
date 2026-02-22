/**
 * Messages API Routes
 *
 * Provides endpoints for fetching and sending messages within a booking scope.
 *
 * Endpoints:
 * - GET /api/messages?bookingId={id}&cursor={cursor} - Fetch paginated messages
 * - POST /api/messages - Send a new message
 */

import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";
import {
  getMessagesForBooking,
  sendMessage,
  type MessageWithSender,
} from "@/services/messaging";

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
  // The vendor relation returns as an array or object depending on Supabase version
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
 * GET /api/messages?bookingId={id}&cursor={cursor}
 *
 * Fetch paginated messages for a booking.
 * Requires authentication and validates user is a booking participant.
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
    const cursor = searchParams.get("cursor") || undefined;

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

    // Fetch messages with pagination
    const result = await getMessagesForBooking(bookingId, cursor);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Error fetching messages:", error);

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

/**
 * POST /api/messages
 *
 * Send a new message in a booking conversation.
 * Requires authentication and validates user is a booking participant.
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
    let body: { bookingId?: string; content?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Bad Request: Invalid JSON body" },
        { status: 400 }
      );
    }

    const { bookingId, content } = body;

    // Validate required fields
    if (!bookingId || typeof bookingId !== "string") {
      return NextResponse.json(
        { error: "Bad Request: bookingId is required" },
        { status: 400 }
      );
    }

    if (!content || typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Bad Request: content is required and cannot be empty" },
        { status: 400 }
      );
    }

    // Validate content length (reasonable limit)
    if (content.trim().length > 5000) {
      return NextResponse.json(
        { error: "Bad Request: content exceeds maximum length of 5000 characters" },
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

    // Send the message
    const message = await sendMessage(bookingId, user.id, content.trim());

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Error sending message:", error);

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
