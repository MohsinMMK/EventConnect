import type { BookingEntity, EventEntity, VendorProfile, UserProfile } from "@/types/domain";
import { vi } from "vitest";

export function createMockVendor(overrides: Partial<VendorProfile> = {}): VendorProfile {
  return {
    id: "vendor-test-1",
    userId: "user-vendor-test-1",
    businessName: "Test Vendor Business",
    businessType: "VENUE",
    description: "A test vendor for unit tests",
    serviceAreas: ["Bengaluru", "Mysuru"],
    pricingMin: 50000,
    pricingMax: 200000,
    totalMonthlySlots: 10,
    usedMonthlySlots: 3,
    reliabilityScore: 4.5,
    isVerified: true,
    isSuspended: false,
    stripeConnectAccountId: "acct_test_123",
    blockedDates: [],
    ...overrides,
  };
}

export function createMockEvent(overrides: Partial<EventEntity> = {}): EventEntity {
  return {
    id: "evt-test-001",
    customerId: "customer-test-1",
    eventName: "Test Wedding Event",
    eventType: "WEDDING",
    eventDate: "2026-05-15",
    eventCity: "Bengaluru",
    eventAddress: "Test Address, Bengaluru",
    estimatedGuests: 200,
    status: "ACTIVE",
    totalEstimatedCost: 500000,
    ...overrides,
  };
}

export function createMockBooking(overrides: Partial<BookingEntity> = {}): BookingEntity {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);

  return {
    id: "booking-test-001",
    eventId: "evt-test-001",
    customerId: "customer-test-1",
    vendorId: "vendor-test-1",
    serviceType: "VENUE",
    status: "PENDING",
    quotedPrice: 150000,
    requestSentAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ...overrides,
  };
}

export function createMockUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "user-test-1",
    email: "test@example.com",
    fullName: "Test User",
    phone: "+91-9876543210",
    role: "CUSTOMER",
    ...overrides,
  };
}

// Test date utilities
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function addHours(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setTime(result.getTime() + hours * 60 * 60 * 1000);
  return result;
}

// Mock Supabase client factory
export function createMockSupabaseClient(options: {
  user?: UserProfile | null;
  data?: unknown;
  error?: Error | null;
} = {}) {
  const { user = null, data = null, error = null } = options;

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      getSession: vi.fn().mockResolvedValue({
        data: { session: user ? { user } : null },
        error: null,
      }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data, error }),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    }),
  };
}


