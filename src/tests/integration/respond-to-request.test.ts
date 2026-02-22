import { describe, it, expect, vi } from "vitest";
import { acceptBooking, rejectBooking } from "@/app/(vendor)/actions/respond-to-request";

// Mock the bookings service
vi.mock("@/services/bookings", () => ({
  transitionBookingStatus: vi.fn(async (bookingId, status, actorId) => {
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
      previousStatus: "PENDING",
    };
  }),
}));

// Mock getServerUser
vi.mock("@/lib/supabase/server", () => ({
  getServerUser: vi.fn(async () => ({ id: "user-vendor-1", email: "vendor@test.com" })),
}));

describe("respond-to-request actions (Integration)", () => {
  describe("acceptBooking", () => {
    it("should successfully accept a booking", async () => {
      const result = await acceptBooking("booking-test-1");

      expect(result.success).toBe(true);
      expect(result.booking).toBeDefined();
      expect(result.booking!.status).toBe("ACCEPTED");
    });

    it("should return error when booking ID is invalid", async () => {
      const result = await acceptBooking("non-existent");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid booking ID");
    });
  });

  describe("rejectBooking", () => {
    it("should successfully reject a booking", async () => {
      const result = await rejectBooking("booking-test-1");

      expect(result.success).toBe(true);
      expect(result.booking).toBeDefined();
      expect(result.booking!.status).toBe("REJECTED");
    });

    it("should return error when booking ID is invalid", async () => {
      const result = await rejectBooking("non-existent");

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid booking ID");
    });
  });
});
