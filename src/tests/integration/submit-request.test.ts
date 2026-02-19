import { describe, it, expect, vi } from "vitest";
import { submitBookingRequest } from "@/app/(customer)/actions/submit-request";

// Mock the bookings service
vi.mock("@/services/bookings", () => ({
  createBookingRequests: vi.fn(async (inputs) => {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    return inputs.map((input: unknown, index: number) => ({
      id: `booking-mock-${index}`,
      ...(input as Record<string, unknown>),
      status: "PENDING",
      requestSentAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    }));
  }),
}));

describe("submitBookingRequest (Integration)", () => {
  it("should successfully submit a valid booking request", async () => {
    const input = {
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

    const result = await submitBookingRequest(input);

    expect(result.success).toBe(true);
    expect(result.bookings).toHaveLength(1);
    expect(result.bookings[0].status).toBe("PENDING");
  });

  it("should successfully submit multiple booking requests", async () => {
    const input = {
      eventId: "evt-test-123",
      items: [
        {
          vendorId: "vendor-1",
          serviceType: "VENUE" as const,
          quotedPrice: 100000,
        },
        {
          vendorId: "vendor-2",
          serviceType: "CATERING" as const,
          quotedPrice: 80000,
        },
      ],
    };

    const result = await submitBookingRequest(input);

    expect(result.success).toBe(true);
    expect(result.bookings).toHaveLength(2);
  });

  it("should return validation error for invalid input", async () => {
    const input = {
      eventId: "e1", // Too short
      items: [
        {
          vendorId: "vendor-1",
          serviceType: "VENUE",
          quotedPrice: -100, // Negative price
        },
      ],
    };

    const result = await submitBookingRequest(input);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("should return validation error for empty items", async () => {
    const input = {
      eventId: "evt-test-123",
      items: [],
    };

    const result = await submitBookingRequest(input);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("should handle invalid service type", async () => {
    const input = {
      eventId: "evt-test-123",
      items: [
        {
          vendorId: "vendor-1",
          serviceType: "INVALID_SERVICE",
          quotedPrice: 100000,
        },
      ],
    };

    const result = await submitBookingRequest(input);

    expect(result.success).toBe(false);
  });
});
