"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateBookingStatusAction } from "@/app/actions/bookings";

interface BookingActionButtonsProps {
  bookingId: string;
}

export function BookingActionButtons({ bookingId }: BookingActionButtonsProps) {
  const [isPending, startTransition] = useTransition();

  const handleStatusUpdate = (status: "ACCEPTED" | "REJECTED") => {
    startTransition(async () => {
      try {
        const result = await updateBookingStatusAction({
          bookingId,
          status,
        });

        if (result.error) {
          toast.error(result.error);
        } else {
          toast.success(`Booking ${status.toLowerCase()}`);
        }
      } catch (error) {
        toast.error("Failed to update booking status");
      }
    });
  };

  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="secondary"
        aria-label={`Accept booking ${bookingId}`}
        disabled={isPending}
        onClick={() => handleStatusUpdate("ACCEPTED")}
      >
        {isPending ? "Updating..." : "Accept"}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        aria-label={`Reject booking ${bookingId}`}
        disabled={isPending}
        onClick={() => handleStatusUpdate("REJECTED")}
      >
        {isPending ? "Updating..." : "Reject"}
      </Button>
    </div>
  );
}
