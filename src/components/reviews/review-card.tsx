"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ReviewWithReviewer } from "./types";

interface ReviewCardProps {
  review: ReviewWithReviewer;
  variant?: "customer" | "vendor";
}

export function ReviewCard({ review, variant = "customer" }: ReviewCardProps) {
  const formattedDate = new Date(review.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const isCustomer = variant === "customer";

  return (
    <Card
      className={cn(
        "border-l-4",
        isCustomer ? "border-l-sky-500" : "border-l-emerald-500"
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-medium text-zinc-900">{review.reviewerName}</p>
            <p className="text-xs text-zinc-500">
              {isCustomer ? "Customer" : "Vendor"} • {formattedDate}
            </p>
          </div>
          <StarRating rating={review.rating} />
        </div>
      </CardHeader>
      {review.comment && (
        <CardContent className="pt-0">
          <p className="text-sm text-zinc-700 whitespace-pre-wrap">
            {review.comment}
          </p>
        </CardContent>
      )}
    </Card>
  );
}

interface StarRatingProps {
  rating: number;
  maxRating?: number;
  size?: "sm" | "md" | "lg";
}

export function StarRating({
  rating,
  maxRating = 5,
  size = "md",
}: StarRatingProps) {
  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: maxRating }, (_, i) => {
        const starValue = i + 1;
        const isFilled = starValue <= rating;

        return (
          <svg
            key={i}
            className={cn(
              sizeClasses[size],
              isFilled ? "text-yellow-400" : "text-zinc-200"
            )}
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      })}
      <span className="sr-only">{rating} out of 5 stars</span>
    </div>
  );
}
