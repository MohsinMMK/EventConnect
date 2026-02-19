import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock Next.js headers
vi.mock("next/headers", () => ({
  cookies: () => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  }),
  headers: () => ({
    get: vi.fn(),
  }),
}));

// Mock Next.js navigation
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => ({
    get: vi.fn(),
  }),
  usePathname: () => "",
}));

// Mock stripe module
vi.mock("@/services/stripe", () => ({
  PLATFORM_FEE_PERCENT: 12,
  VENDOR_PENALTY_PERCENT: 15,
  MAX_VENDOR_DEBT_INR: 50000,
}));

// Mock Supabase server client
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(),
}));

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

// Environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
process.env.PLATFORM_FEE_PERCENT = "12";
process.env.VENDOR_CANCELLATION_PENALTY_PERCENT = "15";
process.env.MAX_VENDOR_DEBT_INR = "50000";
process.env.STRIPE_SECRET_KEY = "sk_test_123";
