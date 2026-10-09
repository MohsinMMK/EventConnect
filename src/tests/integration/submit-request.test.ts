import { describe, it, expect, vi, beforeEach } from "vitest";
import { submitBookingRequest } from "@/app/(customer)/actions/submit-request";
import { resetRateLimit } from "@/lib/security/rate-limiter";
import { createBookingRequests, type CreateBookingInput } from "@/services/bookings";

const { requireCustomerMock, getVendorsMock } = vi.hoisted(() => ({
  requireCustomerMock: vi.fn(async () => ({ id: "customer-test-1" })),
  getVendorsMock: vi.fn(async (ids: string[]) => ids.map(id => ({ id, businessName: id, isSuspended: false }))),
}));

vi.mock("@/lib/supabase/server", () => ({ requireCustomer: requireCustomerMock }));
vi.mock("@/services/vendors", () => ({ getVendorsByIds: getVendorsMock }));

// Mock the bookings service
vi.mock("@/services/bookings", () => ({
  createBookingRequests: vi.fn(async (inputs: CreateBookingInput[]) => {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    const bookings = inputs.map((input, index) => ({
      id: `booking-mock-${index}`,
      ...input,
      status: "PENDING" as const,
      requestSentAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    }));
    return { bookings, duplicates: inputs.map(() => false) };
  }),
}));

describe("submitBookingRequest (Integration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await resetRateLimit("bookingSubmit", "anonymous");
  });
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
    if (!result.bookings) throw new Error("Expected successful booking submission");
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

  it("does not create bookings when customer authentication fails", async () => {
    requireCustomerMock.mockRejectedValueOnce(new Error("Unauthorized"));
    const result = await submitBookingRequest({
      eventId: "evt-test-123",
      items: [{ vendorId: "vendor-1", serviceType: "VENUE", quotedPrice: 100000 }],
    });
    expect(result.success).toBe(false);
    expect(createBookingRequests).not.toHaveBeenCalled();
  });

  it("does not create bookings for suspended vendors", async () => {
    getVendorsMock.mockResolvedValueOnce([{ id: "vendor-1", businessName: "Unavailable vendor", isSuspended: true }]);
    const result = await submitBookingRequest({
      eventId: "evt-test-123",
      items: [{ vendorId: "vendor-1", serviceType: "VENUE", quotedPrice: 100000 }],
    });
    expect(result).toEqual({ success: false, error: 'Vendor "Unavailable vendor" is currently unavailable.' });
    expect(createBookingRequests).not.toHaveBeenCalled();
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
