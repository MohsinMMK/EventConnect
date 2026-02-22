/**
 * Types for review components
 */

export interface Review {
  id: string;
  bookingId: string;
  reviewerId: string;
  rating: number;
  comment: string | null;
  isRevealed: boolean;
  createdAt: string;
}

export interface ReviewWithReviewer extends Review {
  reviewerName: string;
  reviewerRole: "customer" | "vendor";
}

export interface ReviewStatus {
  customerReviewed: boolean;
  vendorReviewed: boolean;
  bothSubmitted: boolean;
  daysSinceEvent: number;
  shouldReveal: boolean;
  customerReview?: Review;
  vendorReview?: Review;
}

export interface EligibilityResult {
  canReview: boolean;
  reason?: string;
  hasAlreadyReviewed: boolean;
}
