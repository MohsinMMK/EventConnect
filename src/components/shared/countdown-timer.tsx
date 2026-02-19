"use client";

import { Clock3 } from "lucide-react";
import { useCountdown } from "@/hooks/use-countdown";
import { Badge } from "@/components/ui/badge";

interface CountdownTimerProps {
  expiresAt: string;
  /**
   * Aria label for accessibility
   */
  ariaLabel?: string;
}

/**
 * CountdownTimer displays a countdown to a specific expiration time
 * with accessible announcements
 */
export function CountdownTimer({ expiresAt, ariaLabel }: CountdownTimerProps) {
  const countdown = useCountdown(expiresAt);

  if (countdown.isExpired) {
    return (
      <Badge variant="danger" role="status" aria-label="Expired">
        Expired
      </Badge>
    );
  }

  return (
    <Badge
      variant="warning"
      className="gap-1.5"
      role="timer"
      aria-label={ariaLabel ?? `Time remaining: ${countdown.formatted}`}
      aria-live="off"
    >
      <Clock3 className="size-3.5" aria-hidden="true" />
      <time dateTime={`PT${countdown.hours}H${countdown.minutes}M${countdown.seconds}S`}>
        {countdown.formatted}
      </time>
    </Badge>
  );
}
