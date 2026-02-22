import { NextRequest, NextResponse } from "next/server";
import { getReviewStatus, getRevealedReviews } from "@/services/reviews";
import { getServerUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * GET /api/reviews/status?bookingId=<id>
 * 
 * Get the double-blind review status for a booking.
 * Returns:
 * - customerReviewed: boolean
 * - vendorReviewed: boolean  
 * - bothSubmitted: boolean
 * - daysSinceEvent: number
 * - shouldReveal: boolean
 * - customerReview?: Review (only if revealed)
 * - vendorReview?: Review (only if revealed)
 * - revealedReviews?: ReviewWithDetails[] (only if shouldReveal is true)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required" },
        { status: 401 }
      );
    }

    // Get bookingId from query params
    const { searchParams } = new URL(request.url);
    const bookingId = searchParams.get("bookingId");

    if (!bookingId) {
      return NextResponse.json(
        { error: "Bad Request: bookingId is required" },
        { status: 400 }
      );
    }

    // Verify user is a participant in this booking
    const supabase = await createSupabaseServerClient();
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("customer_id, vendor_id, vendor:vendor_id(user_id)")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json(
        { error: "Not Found: Booking not found" },
        { status: 404 }
      );
    }

    const vendorUserId = ((booking.vendor as unknown) as { user_id: string }).user_id;
    const isCustomer = booking.customer_id === user.id;
    const isVendor = vendorUserId === user.id;

    if (!isCustomer && !isVendor) {
      return NextResponse.json(
        { error: "Forbidden: You are not a participant in this booking" },
        { status: 403 }
      );
    }

    // Get review status using the service
    const status = await getReviewStatus(bookingId);

    // If reviews should be revealed, include them in the response
    if (status.shouldReveal) {
      const revealedReviews = await getRevealedReviews(bookingId);
      return NextResponse.json({
        ...status,
        revealedReviews,
      });
    }

    // Otherwise return status without detailed review content
    // (only indicate if reviews exist, not the content)
    return NextResponse.json({
      customerReviewed: status.customerReviewed,
      vendorReviewed: status.vendorReviewed,
      bothSubmitted: status.bothSubmitted,
      daysSinceEvent: status.daysSinceEvent,
      shouldReveal: status.shouldReveal,
    });
  } catch (error) {
    console.error("Error getting review status:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return NextResponse.json(
      { error: `Server error: ${errorMessage}` },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
