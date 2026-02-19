import { describe, it, expect } from "vitest";
import {
  escapeHtml,
  sanitizeSqlInput,
  sanitizeEmail,
  sanitizePhone,
  sanitizeText,
  isValidUUID,
  isValidBookingId,
  isValidEventId,
  sanitizeSearchQuery,
  checkNoSQLInjection,
} from "./input-sanitizer";

describe("Input Sanitization", () => {
  describe("escapeHtml", () => {
    it("should escape HTML tags", () => {
      const input = "<script>alert('xss')</script>";
      const result = escapeHtml(input);
      expect(result).not.toContain("<script>");
      expect(result).toContain("&lt;script&gt;");
    });

    it("should escape quotes", () => {
      const input = 'onclick="alert(1)"';
      const result = escapeHtml(input);
      expect(result).not.toContain('"');
      expect(result).toContain("&quot;");
    });

    it("should handle ampersands", () => {
      const input = "Tom & Jerry";
      const result = escapeHtml(input);
      expect(result).toBe("Tom &amp; Jerry");
    });

    it("should return plain text unchanged", () => {
      const input = "Hello World 123";
      const result = escapeHtml(input);
      expect(result).toBe(input);
    });

    it("should escape forward slashes", () => {
      const input = "</script>";
      const result = escapeHtml(input);
      expect(result).toContain("&#x2F;");
    });
  });

  describe("sanitizeSqlInput", () => {
    it("should remove semicolons", () => {
      const input = "DROP TABLE users; --";
      const result = sanitizeSqlInput(input);
      expect(result).not.toContain(";");
    });

    it("should remove SQL comments", () => {
      const input = "admin' --";
      const result = sanitizeSqlInput(input);
      expect(result).not.toContain("--");
    });

    it("should remove UNION SELECT", () => {
      const input = "1 UNION SELECT * FROM users";
      const result = sanitizeSqlInput(input);
      expect(result).not.toMatch(/union/i);
      expect(result).not.toMatch(/select/i);
    });
  });

  describe("sanitizeEmail", () => {
    it("should validate and lowercase valid email", () => {
      const result = sanitizeEmail("Test.User@Example.COM");
      expect(result).toBe("test.user@example.com");
    });

    it("should trim whitespace", () => {
      const result = sanitizeEmail("  test@example.com  ");
      expect(result).toBe("test@example.com");
    });

    it("should throw for invalid email", () => {
      expect(() => sanitizeEmail("invalid-email")).toThrow();
      expect(() => sanitizeEmail("@example.com")).toThrow();
      expect(() => sanitizeEmail("test@")).toThrow();
    });
  });

  describe("sanitizePhone", () => {
    it("should format 10 digit Indian number", () => {
      const result = sanitizePhone("9876543210");
      expect(result).toBe("+91-9876543210");
    });

    it("should handle number with +91 prefix", () => {
      const result = sanitizePhone("+919876543210");
      expect(result).toBe("+91-9876543210");
    });

    it("should handle number with 91 prefix", () => {
      const result = sanitizePhone("919876543210");
      expect(result).toBe("+91-9876543210");
    });

    it("should handle spaces and dashes", () => {
      const result = sanitizePhone("98765 43210");
      expect(result).toBe("+91-9876543210");
    });

    it("should throw for invalid number starting with 5", () => {
      expect(() => sanitizePhone("5876543210")).toThrow();
    });

    it("should throw for number with less than 10 digits", () => {
      expect(() => sanitizePhone("987654321")).toThrow();
    });
  });

  describe("sanitizeText", () => {
    it("should trim whitespace", () => {
      const result = sanitizeText("  hello world  ");
      expect(result).toBe("hello world");
    });

    it("should escape HTML by default", () => {
      const result = sanitizeText("<b>bold</b>");
      expect(result).toContain("&lt;b&gt;");
      expect(result).toContain("&lt;");
      expect(result).toContain("&gt;");
    });

    it("should allow HTML when specified", () => {
      const result = sanitizeText("<b>bold</b>", { allowHtml: true });
      expect(result).toBe("<b>bold</b>");
    });

    it("should truncate to max length", () => {
      const longText = "a".repeat(2000);
      const result = sanitizeText(longText, { maxLength: 1000 });
      expect(result.length).toBe(1000);
    });
  });

  describe("isValidUUID", () => {
    it("should validate v4 UUID", () => {
      expect(isValidUUID("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    });

    it("should reject invalid UUID", () => {
      expect(isValidUUID("not-a-uuid")).toBe(false);
      expect(isValidUUID("550e8400-e29b-41d4-a716")).toBe(false);
      expect(isValidUUID("")).toBe(false);
    });
  });

  describe("isValidBookingId", () => {
    it("should validate booking ID format", () => {
      expect(isValidBookingId("booking-1234567890-0")).toBe(true);
      expect(isValidBookingId("booking-abc-def")).toBe(true);
    });

    it("should reject invalid booking IDs", () => {
      expect(isValidBookingId("booking")).toBe(false); // Too short
      expect(isValidBookingId("not-booking-123")).toBe(false);
      expect(isValidBookingId("")).toBe(false);
    });
  });

  describe("isValidEventId", () => {
    it("should validate event ID format", () => {
      expect(isValidEventId("evt-2026-0042")).toBe(true);
      expect(isValidEventId("evt-2025-1")).toBe(true);
    });

    it("should reject invalid event IDs", () => {
      expect(isValidEventId("event-2026-0042")).toBe(false);
      expect(isValidEventId("evt-26-0042")).toBe(false);
      expect(isValidEventId("evt-2026")).toBe(false);
    });
  });

  describe("sanitizeSearchQuery", () => {
    it("should trim and remove dangerous chars", () => {
      const result = sanitizeSearchQuery("<script>alert(1)</script>");
      expect(result).not.toContain("<");
      expect(result).not.toContain(">");
    });

    it("should limit to 100 characters", () => {
      const longQuery = "a".repeat(200);
      const result = sanitizeSearchQuery(longQuery);
      expect(result.length).toBe(100);
    });
  });

  describe("checkNoSQLInjection", () => {
    it("should detect $gt operator", () => {
      const input = { age: { $gt: 18 } };
      expect(checkNoSQLInjection(input)).toBe(true);
    });

    it("should detect $where operator", () => {
      const input = { $where: "this.age > 18" };
      expect(checkNoSQLInjection(input)).toBe(true);
    });

    it("should allow safe input", () => {
      const input = { name: "John", age: 25 };
      expect(checkNoSQLInjection(input)).toBe(false);
    });

    it("should detect nested injection", () => {
      const input = { user: { profile: { $regex: ".*" } } };
      expect(checkNoSQLInjection(input)).toBe(true);
    });
  });
});
