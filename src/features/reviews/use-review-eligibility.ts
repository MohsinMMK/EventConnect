"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { DoubleBlindStatus, ReviewEligibilityResult } from "@/services/reviews";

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
  const [isLoading, setIsLoading] = useState(Boolean(bookingId && userId));

  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [scope, setScope] = useState({ bookingId, userId });
  const activeRequest = useRef<AbortController | null>(null);

  // Reset during render so another booking/user never displays stale eligibility.
  if (scope.bookingId !== bookingId || scope.userId !== userId) {
    setScope({ bookingId, userId });
    setCanReview(false);
    setReason(undefined);
    setHasAlreadyReviewed(false);
    setReviewStatus(null);
    setIsLoading(Boolean(bookingId && userId));
  }

  const fetchEligibility = useCallback((signal = activeRequest.current?.signal) => {
    if (!bookingId || !userId) return Promise.resolve();

    const request = async () => {
      const eligibilityRes = await fetch(
        `/api/reviews/eligibility?bookingId=${bookingId}`,
        { signal }
      );
      return eligibilityRes.ok
        ? await eligibilityRes.json() as ReviewEligibilityResult
        : null;
    };

    return request()
      .then(async (eligibility) => {
        if (signal?.aborted) return null;
        if (eligibility) {
          setCanReview(eligibility.canReview);
          setReason(eligibility.reason);
          setHasAlreadyReviewed(eligibility.hasAlreadyReviewed);
        }
        const statusRes = await fetch(`/api/reviews/status?bookingId=${bookingId}`, { signal });
        return statusRes.ok ? await statusRes.json() as DoubleBlindStatus : null;
      })
      .then((status) => {
        if (!signal?.aborted && status) setReviewStatus(status);
      })
      .catch((err: unknown) => {
        if (signal?.aborted) return;
        console.error("Failed to fetch review eligibility:", err);
      })
      .finally(() => {
        if (!signal?.aborted) setIsLoading(false);
      });
  }, [bookingId, userId]);

  const refresh = useCallback(async () => {
    if (!bookingId || !userId) return;
    setIsLoading(true);
    await fetchEligibility();
  }, [bookingId, userId, fetchEligibility]);

  const submitReview = useCallback(
    async (rating: number, comment?: string) => {
      const signal = activeRequest.current?.signal;
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, rating, comment }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to submit review");
      }

      // Do not refresh an obsolete booking after the submission completes.
      if (!signal?.aborted) await refresh();
    },
    [bookingId, refresh]
  );

  // Subscribe to review changes
  useEffect(() => {
    if (!bookingId || !userId) return;

    const controller = new AbortController();
    activeRequest.current = controller;
    void fetchEligibility(controller.signal);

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
          if (!controller.signal.aborted) void refresh();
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
          if (!controller.signal.aborted) void refresh();
        }
      )
      .subscribe();

    return () => {
      controller.abort();
      if (activeRequest.current === controller) activeRequest.current = null;
      void supabase.removeChannel(channel);
    };
  }, [bookingId, userId, fetchEligibility, refresh, supabase]);

  return {
    canReview,
    reason,
    hasAlreadyReviewed,
    reviewStatus,
    isLoading,
    submitReview,
    refresh,
  };
}
