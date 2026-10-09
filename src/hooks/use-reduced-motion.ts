"use client";

import { useSyncExternalStore } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const mediaQuery = window.matchMedia(reducedMotionQuery);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia(reducedMotionQuery).matches;
}

/**
 * useReducedMotion detects if the user prefers reduced motion.
 * Important for accessibility - some users experience motion sickness or
 * have vestibular disorders.
 * 
 * @example
 * ```tsx
 * function AnimatedComponent() {
 *   const prefersReducedMotion = useReducedMotion();
 * 
 *   return (
 *     <motion.div
 *       animate={prefersReducedMotion ? {} : { scale: 1.1 }}
 *       transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
 *     >
 *       Content
 *     </motion.div>
 *   );
 * }
 * ```
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
}

/**
 * Hook that returns animation config based on motion preference
 */
export function useAnimationConfig() {
  const prefersReducedMotion = useReducedMotion();

  return {
    enabled: !prefersReducedMotion,
    duration: prefersReducedMotion ? 0 : 0.3,
    spring: prefersReducedMotion ? { type: "tween", duration: 0 } : { type: "spring" },
  };
}

/**
 * CSS class for respecting reduced motion preference
 * Use this class on animated elements
 */
export const reducedMotionClass = "motion-reduce:transition-none motion-reduce:transform-none";
