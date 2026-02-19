"use client";

/**
 * Analytics Provider
 * 
 * Wraps the application to initialize analytics and handle page tracking.
 * Uses PostHog for product analytics.
 */

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { initAnalytics, trackPageView, identifyUser, resetUser } from "@/lib/observability/analytics";
import { initSentry } from "@/lib/observability/error-tracking";
import { createClientLogger } from "@/lib/observability/logger";

interface AnalyticsProviderProps {
  children: React.ReactNode;
  userId?: string;
  userProperties?: {
    role?: "customer" | "vendor" | "admin";
    email?: string;
    [key: string]: unknown;
  };
}

// Client-side logger
const logger = createClientLogger();

export function AnalyticsProvider({ children, userId, userProperties }: AnalyticsProviderProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialized = useRef(false);
  
  // Initialize analytics on mount
  useEffect(() => {
    if (initialized.current) {
      return;
    }
    
    initialized.current = true;
    
    // Initialize PostHog
    initAnalytics();
    
    // Initialize Sentry for client-side error tracking
    initSentry();
    
    logger.debug("Analytics initialized");
  }, []);
  
  // Track page views
  useEffect(() => {
    if (!pathname) {
      return;
    }
    
    const url = searchParams?.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;
    
    trackPageView(url, {
      path: pathname,
    });
  }, [pathname, searchParams]);
  
  // Handle user identification
  useEffect(() => {
    if (userId) {
      identifyUser(userId, userProperties);
      logger.debug("User identified", { userId, ...userProperties });
    } else {
      resetUser();
    }
  }, [userId, userProperties]);
  
  return <>{children}</>;
}
