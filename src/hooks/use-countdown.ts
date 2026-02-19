"use client";

import { useEffect, useMemo, useState } from "react";

export interface CountdownResult {
  isExpired: boolean;
  formatted: string;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

/**
 * useCountdown hook for creating countdown timers
 * Returns formatted time string and individual time components
 * 
 * @example
 * ```tsx
 * const countdown = useCountdown("2026-03-15T12:00:00Z");
 * 
 * return (
 *   <div>
 *     {countdown.isExpired ? "Expired" : countdown.formatted}
 *   </div>
 * );
 * ```
 */
export function useCountdown(targetIso: string): CountdownResult {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const diffMs = useMemo(() => {
    const end = new Date(targetIso).getTime();
    return Math.max(end - now, 0);
  }, [now, targetIso]);

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const formattedHours = hours.toString().padStart(2, "0");
  const formattedMinutes = minutes.toString().padStart(2, "0");
  const formattedSeconds = seconds.toString().padStart(2, "0");

  return {
    isExpired: diffMs <= 0,
    formatted: `${formattedHours}:${formattedMinutes}:${formattedSeconds}`,
    hours,
    minutes,
    seconds,
    totalSeconds,
  };
}
