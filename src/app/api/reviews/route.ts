import { NextRequest, NextResponse } from "next/server";
import { submitReview } from "@/services/reviews";
import { getServerUser } from "@/lib/supabase/server";

/**
 * POST /api/reviews
 * 
 * Submit a review for a booking.
 * Body: { bookingId: string, rating: number, comment?: string }
 * 
 * Validation:
 * - rating must be between 1-5
 * - comment max 500 characters
 * - user must be authenticated
 * - booking must exist and be eligible for review
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Check authentication
    const user = await getServerUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized: Authentication required" },
        { status: 401 }
      );
    }

    // Parse request body
    let body: {
      bookingId?: string;
      rating?: number;
      comment?: string;
    };
    
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Bad Request: Invalid JSON body" },
        { status: 400 }
      );
    }

    // Validate required fields
    const { bookingId, rating, comment } = body;

    if (!bookingId) {
      return NextResponse.json(
        { error: "Bad Request: bookingId is required" },
        { status: 400 }
      );
    }

    if (typeof rating !== "number") {
      return NextResponse.json(
        { error: "Bad Request: rating must be a number" },
        { status: 400 }
      );
    }

    // Validate rating range (1-5)
    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Bad Request: rating must be between 1 and 5" },
        { status: 400 }
      );
    }

    // Validate comment length (max 500 chars)
    if (comment !== undefined && comment !== null && comment.length > 500) {
      return NextResponse.json(
        { error: "Bad Request: comment must not exceed 500 characters" },
        { status: 400 }
      );
    }

    // Submit the review using the service
    const review = await submitReview(
      bookingId,
      user.id,
      rating,
      comment?.trim() || undefined
    );

    return NextResponse.json(review, { status: 201 });
  } catch (error) {
    console.error("Error submitting review:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    // Handle specific error types
    if (errorMessage.includes("Unauthorized")) {
      return NextResponse.json(
        { error: errorMessage },
        { status: 403 }
      );
    }
    
    if (errorMessage.includes("not found")) {
      return NextResponse.json(
        { error: errorMessage },
        { status: 404 }
      );
    }
    
    if (errorMessage.includes("Cannot submit") || 
        errorMessage.includes("already reviewed") ||
        errorMessage.includes("payment") ||
        errorMessage.includes("event date")) {
      return NextResponse.json(
        { error: errorMessage },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { error: `Server error: ${errorMessage}` },
      { status: 500 }
    );
  }
}

export const runtime = "nodejs";
