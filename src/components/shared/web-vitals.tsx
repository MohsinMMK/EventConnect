"use client";

import { useEffect } from "react";
import { initWebVitals, observeCustomMetrics } from "@/lib/web-vitals";

/**
 * WebVitals component initializes performance monitoring
 * Mount this component once in your root layout
 */
export function WebVitals() {
  useEffect(() => {
    // Initialize Core Web Vitals monitoring
    initWebVitals();
    
    // Observe custom performance metrics
    observeCustomMetrics();
  }, []);

  // This component doesn't render anything
  return null;
}
