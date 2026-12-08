import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cancelBookingAsCustomer } from "@/app/(customer)/actions/cancel-booking";
import { getBookingWithEvent, transitionBookingStatus } from "@/services/bookings";
import { getServerUser } from "@/lib/supabase/server";
import { createPenalty, createRefundRecord } from "@/services/ledger";
import { resetRateLimit, checkRateLimit } from "@/lib/security/rate-limiter";
import type { BookingEntity } from "@/types/domain";

vi.mock("@/services/bookings", () => ({
  getBookingWithEvent: vi.fn(),
  transitionBookingStatus: vi.fn(),
}));
vi.mock("@/services/ledger", () => ({
  createRefundRecord: vi.fn(),
  createPenalty: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  getServerUser: vi.fn(async () => ({ id: "user-customer-1", email: "customer@test.com" })),
}));

const booking: BookingEntity = {
  id: "booking-test-1",
  eventId: "evt-test-1",
  customerId: "user-customer-1",
  vendorId: "vendor-1",
  serviceType: "VENUE",
  status: "PENDING",
  quotedPrice: 100000,
  requestSentAt: "2026-03-01T10:00:00Z",
  expiresAt: "2026-03-01T22:00:00Z",
};
const validInput = {
  bookingId: booking.id,
  reason: "Event date changed due to family emergency",
};

describe("cancelBookingAsCustomer (Integration)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T10:00:00Z"));
    await resetRateLimit("cancellation", "anonymous");
    vi.mocked(getBookingWithEvent).mockResolvedValue({ booking, eventDate: "2026-03-03T10:00:00Z" });
    vi.mocked(transitionBookingStatus).mockResolvedValue({
      success: true,
      booking: { ...booking, status: "CUSTOMER_CANCELLED" },
      previousStatus: "PENDING",
    });
  });

  afterEach(() => vi.useRealTimers());

  it("cancels a pending booking without recording a refund or penalty", async () => {
    const result = await cancelBookingAsCustomer(validInput);
    expect(result.success).toBe(true);
    expect(result.booking?.status).toBe("CUSTOMER_CANCELLED");
    expect(transitionBookingStatus).toHaveBeenCalledWith(booking.id, "CUSTOMER_CANCELLED", booking.customerId, validInput.reason);
    expect(createRefundRecord).not.toHaveBeenCalled();
    expect(createPenalty).not.toHaveBeenCalled();
  });

  it("records the documented 50% refund and 15% penalty at 24 hours before a paid event", async () => {
    vi.mocked(getBookingWithEvent).mockResolvedValueOnce({
      booking: { ...booking, status: "PAID" },
      eventDate: "2026-03-02T10:00:00Z",
    });
    const result = await cancelBookingAsCustomer(validInput);
    expect(result.success).toBe(true);
    expect(result.refund).toMatchObject({ refundAmount: 50000, refundPercent: 50 });
    expect(createRefundRecord).toHaveBeenCalledWith(expect.objectContaining({
      bookingId: booking.id,
      originalAmount: 100000,
      refundAmount: 50000,
      retainedAmount: 50000,
      status: "PENDING",
    }));
    expect(createPenalty).toHaveBeenCalledWith(expect.objectContaining({ amount: 15000, vendorId: booking.vendorId }));
  });

  it("does not fetch or transition a booking when unauthenticated", async () => {
    vi.mocked(getServerUser).mockResolvedValueOnce(null);
    expect(await cancelBookingAsCustomer(validInput)).toEqual({ success: false, error: "Authentication required" });
    expect(getBookingWithEvent).not.toHaveBeenCalled();
    expect(transitionBookingStatus).not.toHaveBeenCalled();
  });

  it("returns booking-not-found without financial side effects", async () => {
    vi.mocked(getBookingWithEvent).mockResolvedValueOnce(null);
    expect(await cancelBookingAsCustomer(validInput)).toEqual({ success: false, error: "Booking not found" });
    expect(createRefundRecord).not.toHaveBeenCalled();
    expect(createPenalty).not.toHaveBeenCalled();
    expect(transitionBookingStatus).not.toHaveBeenCalled();
  });

  it.each([
    { ...validInput, reason: "Hi" },
    { ...validInput, bookingId: "" },
    { ...validInput, reason: "A".repeat(501) },
  ])("returns a validation error without reaching booking services", async (input) => {
    const result = await cancelBookingAsCustomer(input);
    expect(result.success).toBe(false);
    expect(result.error).toEqual(expect.objectContaining({ fieldErrors: expect.any(Object) }));
    expect(getBookingWithEvent).not.toHaveBeenCalled();
  });

  it("rejects an invalid booking ID independently of rate limiting", async () => {
    expect(await cancelBookingAsCustomer({ ...validInput, bookingId: "non-existent" })).toEqual({
      success: false, error: "Invalid booking ID",
    });
  });

  it("rejects a fourth cancellation attempt before financial side effects", async () => {
    for (let attempt = 0; attempt < 3; attempt++) await checkRateLimit("cancellation", "anonymous");
    expect(await cancelBookingAsCustomer(validInput)).toEqual({
      success: false, error: "Too many cancellation attempts. Please try again later.",
    });
    expect(getBookingWithEvent).not.toHaveBeenCalled();
    expect(transitionBookingStatus).not.toHaveBeenCalled();
  });
});
