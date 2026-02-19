"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ReviewEntity as DomainReviewEntity } from "@/types/domain";

export type ReviewEntity = DomainReviewEntity;

export interface ReviewWithDetails extends ReviewEntity {
  reviewer: {
    id: string;
    full_name: string;
  };
  reviewee: {
    id: string;
    full_name: string;
  };
}

export interface ReviewEligibilityResult {
  canReview: boolean;
  reason?: string;
  hasAlreadyReviewed: boolean;
}

export interface DoubleBlindStatus {
  customerReviewed: boolean;
  vendorReviewed: boolean;
  bothSubmitted: boolean;
  daysSinceEvent: number;
  shouldReveal: boolean;
  customerReview?: ReviewEntity;
  vendorReview?: ReviewEntity;
}

const REVEAL_AFTER_DAYS = 7;

/**
 * Check if a user can review a booking
 * Rules:
 * - Event date must have passed
 * - Booking status must be PAID or COMPLETED
 * - User must not have already reviewed
 */
export async function checkReviewEligibility(
  bookingId: string,
  userId: string
): Promise<ReviewEligibilityResult> {
  const supabase = await createSupabaseServerClient();

  // Get booking with event date
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select(`
      id,
      status,
      event:event_id(event_date)
    `)
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    return { canReview: false, reason: "Booking not found", hasAlreadyReviewed: false };
  }

  // Check status
  if (!["PAID", "COMPLETED"].includes(booking.status)) {
    return { 
      canReview: false, 
      reason: "Reviews are only available after payment is completed", 
      hasAlreadyReviewed: false 
    };
  }

  // Check event date has passed
  const eventDate = new Date(((booking.event as unknown) as { event_date: string }).event_date);
  const now = new Date();
  
  if (eventDate > now) {
    return { 
      canReview: false, 
      reason: "Reviews are only available after the event date", 
      hasAlreadyReviewed: false 
    };
  }

  // Check if user already reviewed
  const { data: existingReview } = await supabase
    .from("reviews")
    .select("id")
    .eq("booking_id", bookingId)
    .eq("reviewer_id", userId)
    .maybeSingle();

  if (existingReview) {
    return { canReview: false, reason: "You have already reviewed this booking", hasAlreadyReviewed: true };
  }

  return { canReview: true, hasAlreadyReviewed: false };
}

/**
 * Submit a review (double-blind)
 * Reviews are stored with is_revealed = false initially
 */
export async function submitReview(
  bookingId: string,
  reviewerId: string,
  rating: number,
  comment?: string
): Promise<ReviewEntity> {
  const supabase = await createSupabaseServerClient();

  // Validate eligibility
  const eligibility = await checkReviewEligibility(bookingId, reviewerId);
  if (!eligibility.canReview) {
    throw new Error(eligibility.reason || "Cannot submit review");
  }

  // Get booking to determine reviewee
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id, vendor:vendor_id(user_id)")
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    throw new Error("Booking not found");
  }

  // Determine reviewee (the other party)
  const vendorUserId = ((booking.vendor as unknown) as { user_id: string }).user_id;
  const isCustomer = booking.customer_id === reviewerId;
  const isVendor = vendorUserId === reviewerId;

  if (!isCustomer && !isVendor) {
    throw new Error("Unauthorized: You are not a participant in this booking");
  }

  const revieweeId = isCustomer ? vendorUserId : booking.customer_id;

  // Validate rating
  if (rating < 1 || rating > 5) {
    throw new Error("Rating must be between 1 and 5");
  }

  // Insert review (is_revealed defaults to false)
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: bookingId,
      reviewer_id: reviewerId,
      reviewee_id: revieweeId,
      rating,
      comment: comment?.trim() || null,
      is_revealed: false,
    })
    .select()
    .single();

  if (error) {
    console.error("Error submitting review:", error);
    throw new Error("Failed to submit review");
  }

  // Check if both parties have now reviewed - if so, reveal both
  await checkAndRevealReviews(bookingId);

  return {
    id: data.id,
    bookingId: data.booking_id,
    reviewerId: data.reviewer_id,
    revieweeId: data.reviewee_id,
    rating: data.rating,
    comment: data.comment,
    isRevealed: data.is_revealed,
    createdAt: data.created_at,
  };
}

/**
 * Check if both parties have reviewed and reveal if so
 * Also reveals if 7 days have passed since the first review
 */
export async function checkAndRevealReviews(bookingId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const { data: reviews } = await supabase
    .from("reviews")
    .select("*")
    .eq("booking_id", bookingId);

  if (!reviews || reviews.length === 0) {
    return false;
  }

  // Get booking to identify parties
  const { data: booking } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id, vendor:vendor_id(user_id)")
    .eq("id", bookingId)
    .single();

  if (!booking) return false;

  const vendorUserId = ((booking.vendor as unknown) as { user_id: string }).user_id;
  
  const customerReview = reviews.find(r => r.reviewer_id === booking.customer_id);
  const vendorReview = reviews.find(r => r.reviewer_id === vendorUserId);

  const bothSubmitted = !!(customerReview && vendorReview);
  
  // Check if 7 days passed since first review
  const firstReviewDate = reviews.length > 0 
    ? new Date(Math.min(...reviews.map(r => new Date(r.created_at).getTime())))
    : null;
  
  const daysSinceFirstReview = firstReviewDate 
    ? Math.floor((Date.now() - firstReviewDate.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const shouldReveal = bothSubmitted || daysSinceFirstReview >= REVEAL_AFTER_DAYS;

  if (shouldReveal && reviews.some(r => !r.is_revealed)) {
    // Reveal all reviews for this booking
    await supabase
      .from("reviews")
      .update({ is_revealed: true })
      .eq("booking_id", bookingId);

    // Update vendor reliability score if vendor was reviewed
    if (vendorReview && !vendorReview.is_revealed) {
      await updateVendorReliabilityScore(booking.vendor_id, vendorReview.rating);
    }
  }

  return shouldReveal;
}

/**
 * Get double-blind review status for a booking
 */
export async function getReviewStatus(bookingId: string): Promise<DoubleBlindStatus> {
  const supabase = await createSupabaseServerClient();

  const { data: reviews } = await supabase
    .from("reviews")
    .select("*")
    .eq("booking_id", bookingId);

  const { data: booking } = await supabase
    .from("bookings")
    .select("customer_id, vendor_id, vendor:vendor_id(user_id), event:event_id(event_date)")
    .eq("id", bookingId)
    .single();

  if (!booking) {
    return {
      customerReviewed: false,
      vendorReviewed: false,
      bothSubmitted: false,
      daysSinceEvent: 0,
      shouldReveal: false,
    };
  }

  const vendorUserId = ((booking.vendor as unknown) as { user_id: string }).user_id;
  const eventDate = new Date(((booking.event as unknown) as { event_date: string }).event_date);
  const daysSinceEvent = Math.floor((Date.now() - eventDate.getTime()) / (1000 * 60 * 60 * 24));

  const customerReview = reviews?.find(r => r.reviewer_id === booking.customer_id);
  const vendorReview = reviews?.find(r => r.reviewer_id === vendorUserId);

  const firstReviewDate = reviews && reviews.length > 0
    ? new Date(Math.min(...reviews.map(r => new Date(r.created_at).getTime())))
    : null;
  
  const daysSinceFirstReview = firstReviewDate
    ? Math.floor((Date.now() - firstReviewDate.getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  return {
    customerReviewed: !!customerReview,
    vendorReviewed: !!vendorReview,
    bothSubmitted: !!(customerReview && vendorReview),
    daysSinceEvent,
    shouldReveal: !!(customerReview && vendorReview) || daysSinceFirstReview >= REVEAL_AFTER_DAYS,
    customerReview: customerReview ? {
      id: customerReview.id,
      bookingId: customerReview.booking_id,
      reviewerId: customerReview.reviewer_id,
      revieweeId: customerReview.reviewee_id,
      rating: customerReview.rating,
      comment: customerReview.comment,
      isRevealed: customerReview.is_revealed,
      createdAt: customerReview.created_at,
    } : undefined,
    vendorReview: vendorReview ? {
      id: vendorReview.id,
      bookingId: vendorReview.booking_id,
      reviewerId: vendorReview.reviewer_id,
      revieweeId: vendorReview.reviewee_id,
      rating: vendorReview.rating,
      comment: vendorReview.comment,
      isRevealed: vendorReview.is_revealed,
      createdAt: vendorReview.created_at,
    } : undefined,
  };
}

/**
 * Get revealed reviews for a booking (only if shouldReveal is true)
 */
export async function getRevealedReviews(bookingId: string): Promise<ReviewWithDetails[]> {
  const supabase = await createSupabaseServerClient();

  // First check if reviews should be revealed
  const status = await getReviewStatus(bookingId);
  
  if (!status.shouldReveal) {
    return [];
  }

  const { data, error } = await supabase
    .from("reviews")
    .select(`
      *,
      reviewer:reviewer_id(id, full_name),
      reviewee:reviewee_id(id, full_name)
    `)
    .eq("booking_id", bookingId)
    .eq("is_revealed", true);

  if (error || !data) {
    return [];
  }

  return data.map((review) => ({
    id: review.id,
    bookingId: review.booking_id,
    reviewerId: review.reviewer_id,
    revieweeId: review.reviewee_id,
    rating: review.rating,
    comment: review.comment,
    isRevealed: review.is_revealed,
    createdAt: review.created_at,
    reviewer: review.reviewer,
    reviewee: review.reviewee,
  })) as ReviewWithDetails[];
}

/**
 * Update vendor reliability score based on new review
 */
async function updateVendorReliabilityScore(
  vendorId: string,
  newRating: number
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  // Get all revealed reviews for this vendor
  const { data: reviews } = await supabase
    .from("reviews")
    .select("rating")
    .eq("reviewee_id", vendorId)
    .eq("is_revealed", true);

  if (!reviews || reviews.length === 0) return;

  // Calculate average rating
  const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  
  // Map 1-5 rating to 0-5 reliability score
  const reliabilityScore = Math.min(5, Math.max(0, avgRating));

  await supabase
    .from("vendor_profiles")
    .update({ reliability_score: reliabilityScore })
    .eq("id", vendorId);
}
