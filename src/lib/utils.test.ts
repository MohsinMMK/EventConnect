import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cn,
  formatCurrency,
  formatNumber,
  formatDate,
  formatDateTime,
  formatDistanceToNow,
  formatRelativeTime,
  truncateText,
  slugify,
  generateId,
  debounce,
  throttle,
  getInitials,
  isValidEmail,
  isValidUrl,
} from "./utils";

describe("Utility Functions", () => {
  describe("cn (className utility)", () => {
    it("should merge tailwind classes correctly", () => {
      const result = cn("px-4 py-2", "bg-blue-500");
      expect(result).toBe("px-4 py-2 bg-blue-500");
    });

    it("should handle conditional classes", () => {
      const isActive = true;
      const result = cn("base-class", isActive && "active-class");
      expect(result).toBe("base-class active-class");
    });

    it("should filter out falsy values", () => {
      const result = cn("base", null, undefined, false, "", "valid");
      expect(result).toBe("base valid");
    });

    it("should merge conflicting tailwind classes (last wins)", () => {
      const result = cn("px-4", "px-6");
      expect(result).toBe("px-6");
    });

    it("should handle array of classes", () => {
      const result = cn(["class-1", "class-2"], "class-3");
      expect(result).toBe("class-1 class-2 class-3");
    });

    it("should handle object syntax", () => {
      const result = cn({ "class-a": true, "class-b": false, "class-c": true });
      expect(result).toBe("class-a class-c");
    });
  });

  describe("formatCurrency", () => {
    it("should format USD currency correctly", () => {
      const result = formatCurrency(1000);
      expect(result).toBe("$1,000");
    });

    it("should format zero correctly", () => {
      const result = formatCurrency(0);
      expect(result).toBe("$0");
    });

    it("should format large amounts correctly", () => {
      const result = formatCurrency(1000000);
      expect(result).toBe("$1,000,000");
    });
  });

  describe("formatNumber", () => {
    it("should format numbers with commas", () => {
      const result = formatNumber(1000000);
      expect(result).toBe("1,000,000");
    });

    it("should handle small numbers", () => {
      const result = formatNumber(42);
      expect(result).toBe("42");
    });
  });

  describe("formatDate", () => {
    it("should format date correctly", () => {
      const result = formatDate("2026-03-15");
      expect(result).toContain("Mar");
      expect(result).toContain("15");
      expect(result).toContain("2026");
    });

    it("should handle Date objects", () => {
      const result = formatDate(new Date("2026-03-15"));
      expect(result).toContain("Mar");
    });
  });

  describe("formatDateTime", () => {
    it("should format date and time correctly", () => {
      const result = formatDateTime("2026-03-15T14:30:00");
      expect(result).toContain("Mar");
      expect(result).toContain("15");
      expect(result).toContain(":"); // Time separator
    });
  });

  describe("formatDistanceToNow", () => {
    it("should format just now", () => {
      const now = new Date();
      const result = formatDistanceToNow(now);
      expect(result).toBe("just now");
    });

    it("should format minutes ago", () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const result = formatDistanceToNow(fiveMinutesAgo);
      expect(result).toBe("5m ago");
    });

    it("should format hours ago", () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const result = formatDistanceToNow(twoHoursAgo);
      expect(result).toBe("2h ago");
    });

    it("should format days ago", () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const result = formatDistanceToNow(threeDaysAgo);
      expect(result).toBe("3d ago");
    });
  });

  describe("formatRelativeTime", () => {
    it("should format expired", () => {
      const past = new Date(Date.now() - 1000);
      const result = formatRelativeTime(past);
      expect(result).toBe("expired");
    });

    it("should format in a few seconds", () => {
      const soon = new Date(Date.now() + 5000);
      const result = formatRelativeTime(soon);
      expect(result).toBe("in a few seconds");
    });

    it("should format minutes", () => {
      const soon = new Date(Date.now() + 5 * 60 * 1000);
      const result = formatRelativeTime(soon);
      expect(result).toBe("in 5 minutes");
    });

    it("should format hours", () => {
      const soon = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const result = formatRelativeTime(soon);
      expect(result).toBe("in 2 hours");
    });

    it("should format days", () => {
      const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(soon);
      expect(result).toBe("in 3 days");
    });
  });

  describe("truncateText", () => {
    it("should truncate long text", () => {
      const longText = "This is a very long text that needs to be truncated";
      const result = truncateText(longText, 20);
      expect(result).toBe("This is a very long...");
    });

    it("should not truncate short text", () => {
      const shortText = "Short text";
      const result = truncateText(shortText, 50);
      expect(result).toBe("Short text");
    });
  });

  describe("slugify", () => {
    it("should create slug from text", () => {
      const result = slugify("Hello World Test");
      expect(result).toBe("hello-world-test");
    });

    it("should remove special characters", () => {
      const result = slugify("Hello! World?");
      expect(result).toBe("hello-world");
    });

    it("should limit to 50 characters", () => {
      const longText = "a".repeat(60);
      const result = slugify(longText);
      expect(result.length).toBe(50);
    });
  });

  describe("generateId", () => {
    it("should generate a string ID", () => {
      const result = generateId();
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
    });

    it("should generate unique IDs", () => {
      const id1 = generateId();
      const id2 = generateId();
      expect(id1).not.toBe(id2);
    });
  });

  describe("debounce", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should debounce function calls", () => {
      const fn = vi.fn();
      const debouncedFn = debounce(fn, 100);

      debouncedFn();
      debouncedFn();
      debouncedFn();

      expect(fn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);

      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe("throttle", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should throttle function calls", () => {
      const fn = vi.fn();
      const throttledFn = throttle(fn, 100);

      throttledFn();
      throttledFn();
      throttledFn();

      expect(fn).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(100);

      throttledFn();
      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  describe("getInitials", () => {
    it("should get initials from full name", () => {
      const result = getInitials("John Doe");
      expect(result).toBe("JD");
    });

    it("should handle single name", () => {
      const result = getInitials("John");
      expect(result).toBe("J");
    });

    it("should limit to 2 characters", () => {
      const result = getInitials("John Paul Jones");
      expect(result).toBe("JP");
    });

    it("should uppercase initials", () => {
      const result = getInitials("john doe");
      expect(result).toBe("JD");
    });
  });

  describe("isValidEmail", () => {
    it("should validate correct email", () => {
      expect(isValidEmail("test@example.com")).toBe(true);
      expect(isValidEmail("user.name@domain.co.in")).toBe(true);
    });

    it("should reject invalid emails", () => {
      expect(isValidEmail("invalid")).toBe(false);
      expect(isValidEmail("@example.com")).toBe(false);
      expect(isValidEmail("test@")).toBe(false);
      expect(isValidEmail("")).toBe(false);
    });
  });

  describe("isValidUrl", () => {
    it("should validate correct URLs", () => {
      expect(isValidUrl("https://example.com")).toBe(true);
      expect(isValidUrl("http://localhost:3000")).toBe(true);
    });

    it("should reject invalid URLs", () => {
      expect(isValidUrl("not-a-url")).toBe(false);
      expect(isValidUrl("http://")).toBe(false);
      expect(isValidUrl("")).toBe(false);
    });
  });
});
