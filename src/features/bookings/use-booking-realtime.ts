"use client";

import { useEffect, useCallback } from "react";
import { toast } from "sonner";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { BookingStateMachine } from "@/services/booking-state-machine";
import type { BookingStatus } from "@/types/domain";

interface UseBookingRealtimeOptions {
  bookingId: string;
  currentStatus: BookingStatus;
  onStatusChange: (status: BookingStatus) => void;
  onContactReveal?: () => void;
}

export function useBookingRealtime({
  bookingId,
  currentStatus,
  onStatusChange,
  onContactReveal,
}: UseBookingRealtimeOptions) {
  const supabase = createBrowserSupabaseClient();

  const handleStatusChange = useCallback(
    (newStatus: BookingStatus) => {
      if (newStatus === currentStatus) return;

      // Show toast notification
      const transitionReason = BookingStateMachine.getTransitionReason(
        currentStatus,
        newStatus
      );

      toast.info("Booking Updated", {
        description: transitionReason,
      });

      // Check for contact reveal
      if (
        (newStatus === "PAID" || newStatus === "COMPLETED") &&
        currentStatus !== "PAID" &&
        currentStatus !== "COMPLETED"
      ) {
        toast.success("Contact Information Unlocked", {
          description:
            "Phone numbers are now visible. You can call directly or continue messaging.",
        });
        onContactReveal?.();
      }

      onStatusChange(newStatus);
    },
    [currentStatus, onStatusChange, onContactReveal]
  );

  useEffect(() => {
    const channel = supabase
      .channel(`booking:${bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "bookings",
          filter: `id=eq.${bookingId}`,
        },
        (payload) => {
          const nextStatus = String(
            payload.new?.status ?? ""
          ) as BookingStatus;
          if (nextStatus) {
            handleStatusChange(nextStatus);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [bookingId, handleStatusChange, supabase]);
}
