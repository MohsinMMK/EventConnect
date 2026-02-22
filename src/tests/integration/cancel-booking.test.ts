import { describe, it, expect, vi } from "vitest";
import { cancelBookingAsCustomer } from "@/app/(customer)/actions/cancel-booking";

// Mock the bookings service
vi.mock("@/services/bookings", () => ({
  transitionBookingStatus: vi.fn(async (bookingId, status, actorId, reason) => {
    if (bookingId === "non-existent") {
      return { success: false, error: "Booking not found" };
    }
    return {
      success: true,
      booking: {
        id: bookingId,
        eventId: "evt-test-1",
        customerId: "cust-1",
        vendorId: "vendor-1",
        serviceType: "VENUE",
        status,
        quotedPrice: 100000,
        requestSentAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
        respondedAt: new Date().toISOString(),
      },
      previousStatus: "PAID",
    };
  }),
}));

// Mock getServerUser
vi.mock("@/lib/supabase/server", () => ({
  getServerUser: vi.fn(async () => ({ id: "user-customer-1", email: "customer@test.com" })),
}));

describe("cancelBookingAsCustomer (Integration)", () => {
  it("should successfully cancel a booking with valid reason", async () => {
    const input = {
      bookingId: "booking-test-1",
      reason: "Event date changed due to family emergency",
    };

    const result = await cancelBookingAsCustomer(input);

    expect(result.success).toBe(true);
    expect(result.booking).toBeDefined();
    expect(result.booking!.status).toBe("CUSTOMER_CANCELLED");
  });

  it("should return validation error for short reason", async () => {
    const input = {
      bookingId: "booking-test-1",
      reason: "Hi",
    };

    const result = await cancelBookingAsCustomer(input);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("should return validation error for missing bookingId", async () => {
    const input = {
      bookingId: "",
      reason: "Event date changed",
    };

    const result = await cancelBookingAsCustomer(input);

    expect(result.success).toBe(false);
  });

  it("should return error when booking ID is invalid or rate limited", async () => {
    const input = {
      bookingId: "non-existent",
      reason: "Event date changed due to family emergency",
    };

    const result = await cancelBookingAsCustomer(input);

    expect(result.success).toBe(false);
    // Could be either invalid booking ID or rate limit depending on test order
    expect(result.error).toBeDefined();
  });

  it("should return validation error for reason exceeding max length", async () => {
    const input = {
      bookingId: "booking-test-1",
      reason: "A".repeat(501),
    };

    const result = await cancelBookingAsCustomer(input);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
