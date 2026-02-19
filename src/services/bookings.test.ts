import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createBookingRequests,
  updateBookingStatus,
  listBookingsForEvent,
  listBookingsForVendor,
  getBookingById,
} from "./bookings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BOOKING_RESPONSE_WINDOW_HOURS } from "@/lib/constants";

// Mock Supabase
vi.mock("@/lib/supabase/server");

describe("Booking Services", () => {
  const mockSupabase = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
    rpc: vi.fn(),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T10:00:00Z"));
    vi.mocked(createSupabaseServerClient).mockResolvedValue(mockSupabase as unknown as ReturnType<typeof createSupabaseServerClient>);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe("createBookingRequests", () => {
    it("should create a booking request with correct structure", async () => {
      const mockBooking = {
        id: "booking-test-001",
        event_id: "evt-test-1",
        customer_id: "cust-test-1",
        vendor_id: "vendor-test-1",
        service_type: "VENUE",
        status: "PENDING",
        quoted_price: 100000,
        request_sent_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + BOOKING_RESPONSE_WINDOW_HOURS * 60 * 60 * 1000).toISOString(),
      };

      mockSupabase.rpc.mockResolvedValue({
        data: {
          success: true,
          booking_id: "booking-test-001",
          status: "PENDING",
          is_duplicate: false,
        },
        error: null,
      });

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: mockBooking, error: null }),
          };
        }
        return mockSupabase;
      });

      const inputs = [{
        eventId: "evt-test-1",
        customerId: "cust-test-1",
        vendorId: "vendor-test-1",
        serviceType: "VENUE" as const,
        quotedPrice: 100000,
      }];

      const result = await createBookingRequests(inputs);

      expect(result.bookings).toHaveLength(1);
      expect(mockSupabase.rpc).toHaveBeenCalledWith("submit_booking_request", expect.any(Object));
    });

    it("should handle errors gracefully", async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: { success: false, error: "Test error" },
        error: null,
      });

      const inputs = [{
        eventId: "evt-test-1",
        customerId: "cust-test-1",
        vendorId: "vendor-test-1",
        serviceType: "VENUE" as const,
        quotedPrice: 100000,
      }];

      await expect(createBookingRequests(inputs)).rejects.toThrow();
    });
  });

  describe("listBookingsForEvent", () => {
    it("should return bookings for specific event", async () => {
      const mockBookings = [
        {
          id: "booking-1",
          event_id: "evt-123",
          customer_id: "cust-1",
          vendor_id: "vendor-1",
          service_type: "VENUE",
          status: "PENDING",
          quoted_price: 100000,
          request_sent_at: new Date().toISOString(),
          expires_at: new Date().toISOString(),
        },
      ];

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: mockBookings, error: null }),
          };
        }
        return mockSupabase;
      });

      const bookings = await listBookingsForEvent("evt-123");

      expect(bookings).toHaveLength(1);
      expect(bookings[0].eventId).toBe("evt-123");
    });

    it("should return empty array when no bookings found", async () => {
      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: null, error: null }),
          };
        }
        return mockSupabase;
      });

      const bookings = await listBookingsForEvent("non-existent");

      expect(bookings).toHaveLength(0);
    });
  });

  describe("listBookingsForVendor", () => {
    it("should return bookings for specific vendor", async () => {
      const mockBookings = [
        {
          id: "booking-1",
          event_id: "evt-123",
          customer_id: "cust-1",
          vendor_id: "vendor-123",
          service_type: "VENUE",
          status: "PENDING",
          quoted_price: 100000,
          request_sent_at: new Date().toISOString(),
          expires_at: new Date().toISOString(),
        },
      ];

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: mockBookings, error: null }),
          };
        }
        return mockSupabase;
      });

      const bookings = await listBookingsForVendor("vendor-123");

      expect(bookings).toHaveLength(1);
      expect(bookings[0].vendorId).toBe("vendor-123");
    });
  });

  describe("getBookingById", () => {
    it("should return booking by ID", async () => {
      const mockBooking = {
        id: "booking-123",
        event_id: "evt-123",
        customer_id: "cust-1",
        vendor_id: "vendor-1",
        service_type: "VENUE",
        status: "PENDING",
        quoted_price: 100000,
        request_sent_at: new Date().toISOString(),
        expires_at: new Date().toISOString(),
      };

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: mockBooking, error: null }),
          };
        }
        return mockSupabase;
      });

      const booking = await getBookingById("booking-123");

      expect(booking).not.toBeNull();
      expect(booking?.id).toBe("booking-123");
    });

    it("should return null for non-existent booking", async () => {
      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          };
        }
        return mockSupabase;
      });

      const booking = await getBookingById("non-existent");

      expect(booking).toBeNull();
    });
  });

  describe("updateBookingStatus", () => {
    it("should use transition when actorId is provided", async () => {
      mockSupabase.rpc.mockResolvedValue({
        data: {
          success: true,
          previous_status: "PENDING",
          new_status: "ACCEPTED",
          version: 2,
        },
        error: null,
      });

      const mockUpdatedBooking = {
        id: "booking-123",
        event_id: "evt-123",
        customer_id: "cust-1",
        vendor_id: "vendor-1",
        service_type: "VENUE",
        status: "ACCEPTED",
        quoted_price: 100000,
        request_sent_at: new Date().toISOString(),
        expires_at: new Date().toISOString(),
        responded_at: new Date().toISOString(),
      };

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: mockUpdatedBooking, error: null }),
          };
        }
        return mockSupabase;
      });

      const booking = await updateBookingStatus("booking-123", "ACCEPTED", { actorId: "user-1" });

      expect(mockSupabase.rpc).toHaveBeenCalledWith("transition_booking_status", expect.any(Object));
    });

    it("should update directly when no actorId provided", async () => {
      const mockUpdatedBooking = {
        id: "booking-123",
        event_id: "evt-123",
        customer_id: "cust-1",
        vendor_id: "vendor-1",
        service_type: "VENUE",
        status: "ACCEPTED",
        quoted_price: 100000,
        request_sent_at: new Date().toISOString(),
        expires_at: new Date().toISOString(),
        responded_at: new Date().toISOString(),
      };

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === "bookings") {
          return {
            ...mockSupabase,
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            update: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: mockUpdatedBooking, error: null }),
          };
        }
        return mockSupabase;
      });

      const booking = await updateBookingStatus("booking-123", "ACCEPTED");

      expect(booking).not.toBeNull();
      expect(booking?.status).toBe("ACCEPTED");
    });
  });
});
