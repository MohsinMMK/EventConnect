import { NextRequest, NextResponse } from "next/server";
import { checkReviewEligibility } from "@/services/reviews";
import { getServerUser } from "@/lib/supabase/server";

/**
 * GET /api/reviews/eligibility?bookingId=<id>
 * 
 * Check if the current user can review a specific booking.
 * Returns eligibility status including whether the user has already reviewed.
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

    // Check eligibility using the reviews service
    const eligibility = await checkReviewEligibility(bookingId, user.id);

    return NextResponse.json(eligibility);
  } catch (error) {
    console.error("Error checking review eligibility:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    return NextResponse.json(
      { error: `Server error: ${errorMessage}` },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
