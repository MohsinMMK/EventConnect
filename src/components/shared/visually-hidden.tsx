import type { ReactNode } from "react";

interface VisuallyHiddenProps {
  children: ReactNode;
}

/**
 * VisuallyHidden component hides content visually while keeping it
 * accessible to screen readers.
 * 
 * Use for:
 * - Icon-only buttons (to provide accessible text)
 * - Additional context for screen readers
 * - Decorative elements that need labels for accessibility
 */
export function VisuallyHidden({ children }: VisuallyHiddenProps) {
  return (
    <span
      className="absolute h-px w-px overflow-hidden whitespace-nowrap border-0 p-0"
      style={{
        clipPath: "inset(50%)",
        clip: "rect(0 0 0 0)",
        margin: "-1px",
      }}
    >
      {children}
    </span>
  );
}
