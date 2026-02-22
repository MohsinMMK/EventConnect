"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { ReviewStatus } from "./types";

interface DoubleBlindStatusProps {
  status: ReviewStatus;
  userRole: "customer" | "vendor";
}

export function DoubleBlindStatus({
  status,
  userRole,
}: DoubleBlindStatusProps) {
  const { customerReviewed, vendorReviewed, bothSubmitted, shouldReveal } =
    status;

  const userReviewed = userRole === "customer" ? customerReviewed : vendorReviewed;
  const otherReviewed = userRole === "customer" ? vendorReviewed : customerReviewed;
  const userLabel = userRole === "customer" ? "You" : "You (Vendor)";
  const otherLabel = userRole === "customer" ? "Vendor" : "Customer";

  // Calculate progress (0%, 50%, or 100%)
  const progressValue = bothSubmitted ? 100 : userReviewed || otherReviewed ? 50 : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Review Status</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        <div className="space-y-2">
          <Progress value={progressValue} className="h-2" />
          <p className="text-center text-sm text-zinc-500">
            {progressValue === 0 && "Waiting for reviews"}
            {progressValue === 50 && "1 of 2 reviews submitted"}
            {progressValue === 100 && "Both reviews submitted"}
          </p>
        </div>

        {/* Status Items */}
        <div className="space-y-2">
          {/* User's review status */}
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg border p-3",
              userReviewed
                ? "border-green-200 bg-green-50"
                : "border-zinc-200 bg-zinc-50"
            )}
          >
            <div
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                userReviewed ? "bg-green-500" : "bg-zinc-300"
              )}
            >
              {userReviewed ? (
                <svg
                  className="h-4 w-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <span className="text-xs text-white">-</span>
              )}
            </div>
            <span
              className={cn(
                "text-sm font-medium",
                userReviewed ? "text-green-900" : "text-zinc-600"
              )}
            >
              {userReviewed ? `${userLabel} reviewed` : `${userLabel}: Pending`}
            </span>
          </div>

          {/* Other party's review status */}
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg border p-3",
              otherReviewed
                ? "border-green-200 bg-green-50"
                : "border-amber-200 bg-amber-50"
            )}
          >
            <div
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                otherReviewed ? "bg-green-500" : "bg-amber-400"
              )}
            >
              {otherReviewed ? (
                <svg
                  className="h-4 w-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              )}
            </div>
            <span
              className={cn(
                "text-sm font-medium",
                otherReviewed ? "text-green-900" : "text-amber-900"
              )}
            >
              {otherReviewed
                ? `${otherLabel} reviewed`
                : `Awaiting ${otherLabel.toLowerCase()} review`}
            </span>
          </div>
        </div>

        {/* Reveal Message */}
        {shouldReveal ? (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3">
            <div className="flex items-center gap-2">
              <svg
                className="h-5 w-5 text-green-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
              <span className="font-medium text-green-900">
                Reviews revealed!
              </span>
            </div>
            <p className="mt-1 text-sm text-green-700">
              Both parties have submitted their reviews. You can now see the
              reviews below.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <div className="flex items-start gap-2">
              <svg
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
              <div>
                <span className="font-medium text-amber-900">
                  Reviews are hidden
                </span>
                <p className="mt-1 text-sm text-amber-700">
                  Reviews will be revealed when both parties submit, or after 7
                  days from the first review.
                </p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
