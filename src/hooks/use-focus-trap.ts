"use client";

import { useEffect, useRef } from "react";

interface UseFocusTrapOptions {
  /**
   * Whether the focus trap is active
   */
  isActive: boolean;
  /**
   * Element to return focus to when trap is deactivated
   */
  returnFocusTo?: HTMLElement | null;
  /**
   * Callback when escape key is pressed
   */
  onEscape?: () => void;
}

/**
 * useFocusTrap traps focus within a container element.
 * Essential for modal dialogs, dropdowns, and other overlay components.
 * 
 * @example
 * ```tsx
 * function Modal({ isOpen, onClose, children }) {
 *   const containerRef = useFocusTrap({
 *     isActive: isOpen,
 *     onEscape: onClose,
 *   });
 * 
 *   return (
 *     <div ref={containerRef} role="dialog">
 *       {children}
 *     </div>
 *   );
 * }
 * ```
 */
export function useFocusTrap({ isActive, returnFocusTo, onEscape }: UseFocusTrapOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isActive) return;

    // Store the previously focused element
    previousFocusRef.current = document.activeElement as HTMLElement;

    // Focus the first focusable element in the container
    const container = containerRef.current;
    if (!container) return;

    const focusableElements = getFocusableElements(container);
    const firstElement = focusableElements[0];
    
    if (firstElement) {
      firstElement.focus();
    }

    // Handle keyboard navigation
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && onEscape) {
        event.preventDefault();
        onEscape();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = getFocusableElements(container);
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      // If no focusable elements, prevent tabbing
      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      // Trap focus within the container
      if (event.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      
      // Restore focus
      const elementToFocus = returnFocusTo ?? previousFocusRef.current;
      elementToFocus?.focus();
    };
  }, [isActive, onEscape, returnFocusTo]);

  return containerRef;
}

/**
 * Get all focusable elements within a container
 */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    'button:not([disabled])',
    'a[href]',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
    '[contenteditable]',
  ];

  const elements = Array.from(
    container.querySelectorAll<HTMLElement>(selectors.join(", "))
  );

  // Filter out hidden elements
  return elements.filter((element) => {
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}
