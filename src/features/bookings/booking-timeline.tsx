import { BookingStatusBadge } from "@/components/shared/booking-status-badge";
import { Card, CardContent } from "@/components/ui/card";
import type { BookingStatus } from "@/types/domain";

const ordered: BookingStatus[] = [
  "PENDING",
  "ACCEPTED",
  "PAID",
  "COMPLETED",
];

interface BookingTimelineProps {
  currentStatus: BookingStatus;
}

export function BookingTimeline({ currentStatus }: BookingTimelineProps) {
  const activeIndex = ordered.indexOf(currentStatus);

  return (
    <Card>
      <CardContent className="space-y-2 pt-4">
        <p className="text-sm font-semibold">Booking Timeline</p>
        <div className="grid gap-2 md:grid-cols-4">
          {ordered.map((status, index) => (
            <div
              key={status}
              className={index <= activeIndex ? "rounded-lg border border-sky-300 bg-sky-50 p-2" : "rounded-lg border border-zinc-200 bg-zinc-50 p-2"}
            >
              <BookingStatusBadge status={status} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
