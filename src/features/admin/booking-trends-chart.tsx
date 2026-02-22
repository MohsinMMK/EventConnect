"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BookingTrend {
  date: string;
  pending: number;
  accepted: number;
  paid: number;
  completed: number;
  cancelled: number;
}

interface BookingTrendsChartProps {
  trends: BookingTrend[];
}

export function BookingTrendsChart({ trends }: BookingTrendsChartProps) {
  // Simple bar chart visualization
  const maxValue = Math.max(
    ...trends.flatMap((t) => [t.pending, t.accepted, t.paid, t.completed, t.cancelled])
  ) || 1; // Avoid division by zero

  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking Trends (Last 30 Days)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Legend */}
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-yellow-400" />
              <span>Pending</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-blue-400" />
              <span>Accepted</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-green-400" />
              <span>Paid</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-purple-400" />
              <span>Completed</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <span>Cancelled</span>
            </div>
          </div>

          {/* Chart */}
          <div className="space-y-2">
            {trends.slice(-7).map((day) => (
              <div key={day.date} className="flex items-center gap-2">
                <span className="w-24 text-xs text-muted-foreground">
                  {new Date(day.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                </span>
                <div className="flex-1 flex gap-1">
                  {day.pending > 0 && (
                    <div
                      className="h-4 rounded bg-yellow-400"
                      style={{ width: `${(day.pending / maxValue) * 100}%` }}
                    />
                  )}
                  {day.accepted > 0 && (
                    <div
                      className="h-4 rounded bg-blue-400"
                      style={{ width: `${(day.accepted / maxValue) * 100}%` }}
                    />
                  )}
                  {day.paid > 0 && (
                    <div
                      className="h-4 rounded bg-green-400"
                      style={{ width: `${(day.paid / maxValue) * 100}%` }}
                    />
                  )}
                </div>
                <span className="w-8 text-xs text-right">
                  {day.pending + day.accepted + day.paid + day.completed + day.cancelled}
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
