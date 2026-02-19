"use client";

import { useEffect, useState, useCallback } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { ReviewEntity, DoubleBlindStatus } from "@/services/reviews";

interface UseReviewEligibilityOptions {
  bookingId: string;
  userId: string;
}

interface UseReviewEligibilityReturn {
  canReview: boolean;
  reason?: string;
  hasAlreadyReviewed: boolean;
  reviewStatus: DoubleBlindStatus | null;
  isLoading: boolean;
  submitReview: (rating: number, comment?: string) => Promise<void>;
  refresh: () => Promise<void>;
}

export function useReviewEligibility({
  bookingId,
  userId,
}: UseReviewEligibilityOptions): UseReviewEligibilityReturn {
  const [canReview, setCanReview] = useState(false);
  const [reason, setReason] = useState<string | undefined>();
  const [hasAlreadyReviewed, setHasAlreadyReviewed] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<DoubleBlindStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const supabase = createBrowserSupabaseClient();

  const fetchEligibility = useCallback(async () => {
    if (!bookingId || !userId) return;

    setIsLoading(true);
    try {
      // Check eligibility
      const eligibilityRes = await fetch(
        `/api/reviews/eligibility?bookingId=${bookingId}`
      );
      
      if (eligibilityRes.ok) {
        const eligibility = await eligibilityRes.json();
        setCanReview(eligibility.canReview);
        setReason(eligibility.reason);
        setHasAlreadyReviewed(eligibility.hasAlreadyReviewed);
      }

      // Get review status
      const statusRes = await fetch(`/api/reviews/status?bookingId=${bookingId}`);
      
      if (statusRes.ok) {
        const status = await statusRes.json();
        setReviewStatus(status);
      }
    } catch (err) {
      console.error("Failed to fetch review eligibility:", err);
    } finally {
      setIsLoading(false);
    }
  }, [bookingId, userId]);

  const submitReview = useCallback(
    async (rating: number, comment?: string) => {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, rating, comment }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to submit review");
      }

      // Refresh eligibility after submission
      await fetchEligibility();
    },
    [bookingId, fetchEligibility]
  );

  // Subscribe to review changes
  useEffect(() => {
    if (!bookingId) return;

    fetchEligibility();

    const channel = supabase
      .channel(`reviews:${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "reviews",
          filter: `booking_id=eq.${bookingId}`,
        },
        () => {
          // Refresh status when a new review is added
          fetchEligibility();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "reviews",
          filter: `booking_id=eq.${bookingId}`,
        },
        () => {
          // Refresh status when a review is updated (revealed)
          fetchEligibility();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [bookingId, fetchEligibility, supabase]);

  return {
    canReview,
    reason,
    hasAlreadyReviewed,
    reviewStatus,
    isLoading,
    submitReview,
    refresh: fetchEligibility,
  };
}
