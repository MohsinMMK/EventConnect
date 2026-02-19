import { describe, it, expect } from "vitest";
import { createEventSchema, bookingRequestSchema, customerCancelSchema } from "./schemas";

describe("Validation Schemas", () => {
  describe("createEventSchema", () => {
    it("should validate valid event data", () => {
      const validData = {
        eventName: "Test Wedding",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it("should reject event name that is too short", () => {
      const invalidData = {
        eventName: "Hi",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject event name that is too long", () => {
      const invalidData = {
        eventName: "A".repeat(121),
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject invalid event type", () => {
      const invalidData = {
        eventName: "Test Wedding",
        eventType: "INVALID_TYPE",
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject empty event city", () => {
      const invalidData = {
        eventName: "Test Wedding",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "B",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject short event address", () => {
      const invalidData = {
        eventName: "Test Wedding",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123",
        estimatedGuests: 200,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject negative guest count", () => {
      const invalidData = {
        eventName: "Test Wedding",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: -5,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject zero guest count", () => {
      const invalidData = {
        eventName: "Test Wedding",
        eventType: "WEDDING" as const,
        eventDate: "2026-05-15",
        eventCity: "Bengaluru",
        eventAddress: "123 Main Street, Bengaluru",
        estimatedGuests: 0,
      };

      const result = createEventSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should accept all valid event types", () => {
      const validTypes = ["WEDDING", "CORPORATE", "BIRTHDAY", "OTHER"] as const;

      for (const eventType of validTypes) {
        const data = {
          eventName: "Test Event",
          eventType,
          eventDate: "2026-05-15",
          eventCity: "Bengaluru",
          eventAddress: "123 Main Street, Bengaluru",
          estimatedGuests: 100,
        };

        const result = createEventSchema.safeParse(data);
        expect(result.success).toBe(true);
      }
    });
  });

  describe("bookingRequestSchema", () => {
    it("should validate valid booking request", () => {
      const validData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "VENUE" as const,
            quotedPrice: 100000,
            notes: "Need setup by 9 AM",
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it("should validate multiple items", () => {
      const validData = {
        eventId: "evt-test-123",
        items: [
          { vendorId: "vendor-1", serviceType: "VENUE" as const, quotedPrice: 100000 },
          { vendorId: "vendor-2", serviceType: "CATERING" as const, quotedPrice: 80000 },
          { vendorId: "vendor-3", serviceType: "DECOR" as const, quotedPrice: 50000 },
        ],
      };

      const result = bookingRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it("should reject empty items array", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject invalid service type", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "INVALID_SERVICE",
            quotedPrice: 100000,
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject negative quoted price", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "VENUE" as const,
            quotedPrice: -100,
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject zero quoted price", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "VENUE" as const,
            quotedPrice: 0,
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject notes that are too long", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "VENUE" as const,
            quotedPrice: 100000,
            notes: "A".repeat(501),
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should accept all valid service types", () => {
      const validTypes = ["VENUE", "CATERING", "DECOR", "PHOTOGRAPHY", "DJ", "OTHER"] as const;

      for (const serviceType of validTypes) {
        const data = {
          eventId: "evt-test-123",
          items: [{ vendorId: "vendor-1", serviceType, quotedPrice: 100000 }],
        };

        const result = bookingRequestSchema.safeParse(data);
        expect(result.success).toBe(true);
      }
    });

    it("should reject short vendorId", () => {
      const invalidData = {
        eventId: "evt-test-123",
        items: [
          {
            vendorId: "v1",
            serviceType: "VENUE" as const,
            quotedPrice: 100000,
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject short eventId", () => {
      const invalidData = {
        eventId: "e1",
        items: [
          {
            vendorId: "vendor-1",
            serviceType: "VENUE" as const,
            quotedPrice: 100000,
          },
        ],
      };

      const result = bookingRequestSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe("customerCancelSchema", () => {
    it("should validate valid cancellation request", () => {
      const validData = {
        bookingId: "booking-test-123",
        reason: "Event date changed due to unforeseen circumstances",
      };

      const result = customerCancelSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it("should reject short reason", () => {
      const invalidData = {
        bookingId: "booking-test-123",
        reason: "Hi",
      };

      const result = customerCancelSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject reason that is too long", () => {
      const invalidData = {
        bookingId: "booking-test-123",
        reason: "A".repeat(501),
      };

      const result = customerCancelSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject short bookingId", () => {
      const invalidData = {
        bookingId: "b1",
        reason: "Event date changed",
      };

      const result = customerCancelSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it("should reject empty reason", () => {
      const invalidData = {
        bookingId: "booking-test-123",
        reason: "",
      };

      const result = customerCancelSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });
});
