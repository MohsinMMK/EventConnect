"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReviewForm } from "./review-form";
import { ReviewCard } from "./review-card";
import { DoubleBlindStatus } from "./double-blind-status";
import type { ReviewStatus, EligibilityResult } from "./types";

interface ReviewsSectionProps {
  bookingId: string;
  userRole: "customer" | "vendor";
}

export function ReviewsSection(props: ReviewsSectionProps) {
  // A different booking needs fresh state before any of its requests complete.
  return <BookingReviewsSection key={props.bookingId} {...props} />;
}

function BookingReviewsSection({ bookingId, userRole }: ReviewsSectionProps) {
  const [eligibility, setEligibility] = useState<EligibilityResult | null>(
    null
  );
  const [status, setStatus] = useState<ReviewStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEligibilityAndStatus = useCallback((signal?: AbortSignal) => {
    const request = async () => {
      const [eligibilityRes, statusRes] = await Promise.all([
        fetch(`/api/reviews/eligibility?bookingId=${bookingId}`, { signal }),
        fetch(`/api/reviews/status?bookingId=${bookingId}`, { signal }),
      ]);

      if (!eligibilityRes.ok) {
        const errData = await eligibilityRes.json();
        throw new Error(errData.error || "Failed to check eligibility");
      }
      if (!statusRes.ok) {
        const errData = await statusRes.json();
        throw new Error(errData.error || "Failed to fetch review status");
      }

      return {
        eligibility: await eligibilityRes.json() as EligibilityResult,
        status: await statusRes.json() as ReviewStatus,
      };
    };

    return request()
      .then((data) => {
        if (signal?.aborted) return;
        setEligibility(data.eligibility);
        setStatus(data.status);
      })
      .catch((err: unknown) => {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load review data");
      })
      .finally(() => {
        if (!signal?.aborted) setIsLoading(false);
      });
  }, [bookingId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchEligibilityAndStatus(controller.signal);
    return () => controller.abort();
  }, [fetchEligibilityAndStatus]);

  const refreshReviews = () => {
    setIsLoading(true);
    setError(null);
    void fetchEligibilityAndStatus();
  };

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Reviews</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-2 text-zinc-500">
              <svg
                className="h-5 w-5 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span className="text-sm">Loading reviews...</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Reviews</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg bg-rose-50 p-4 text-center">
            <p className="text-sm text-rose-600">{error}</p>
            <button
              onClick={refreshReviews}
              className="mt-2 text-sm font-medium text-rose-700 hover:text-rose-800"
            >
              Try again
            </button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Not eligible to review (show reason)
  const showEligibilityMessage =
    !eligibility?.canReview && !eligibility?.hasAlreadyReviewed;

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <Card>
        <CardHeader>
          <CardTitle>Reviews</CardTitle>
        </CardHeader>
      </Card>

      {/* Eligibility Message */}
      {showEligibilityMessage && eligibility?.reason && (
        <Card className="border-zinc-200 bg-zinc-50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-200">
                <svg
                  className="h-5 w-5 text-zinc-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <h4 className="font-medium text-zinc-900">
                  Reviews not available yet
                </h4>
                <p className="mt-1 text-sm text-zinc-600">
                  Reviews will be available after the event is completed.
                </p>
                {eligibility.reason && (
                  <p className="mt-2 text-sm text-zinc-500">
                    Reason: {eligibility.reason}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review Form (only if eligible and not already reviewed) */}
      {eligibility?.canReview && (
        <ReviewForm
          bookingId={bookingId}
          onSubmitted={refreshReviews}
        />
      )}

      {/* Double-Blind Status */}
      {status && (
        <DoubleBlindStatus status={status} userRole={userRole} />
      )}

      {/* Revealed Reviews */}
      {status?.shouldReveal && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-zinc-500 uppercase tracking-wide">
            Submitted Reviews
          </h3>

          {/* Customer Review */}
          {status.customerReview && (
            <ReviewCard
              review={{
                ...status.customerReview,
                reviewerName:
                  userRole === "customer"
                    ? "Your Review"
                    : "Customer Review",
                reviewerRole: "customer",
              }}
              variant="customer"
            />
          )}

          {/* Vendor Review */}
          {status.vendorReview && (
            <ReviewCard
              review={{
                ...status.vendorReview,
                reviewerName:
                  userRole === "vendor"
                    ? "Your Review"
                    : "Vendor Review",
                reviewerRole: "vendor",
              }}
              variant="vendor"
            />
          )}

          {/* No reviews yet */}
          {!status.customerReview && !status.vendorReview && (
            <Card className="border-dashed border-zinc-300">
              <CardContent className="py-6 text-center">
                <p className="text-sm text-zinc-500">
                  No reviews have been submitted yet.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
