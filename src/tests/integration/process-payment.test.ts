import { describe, it, expect, vi, beforeEach } from "vitest";
import { processPayment } from "@/app/(customer)/actions/process-payment";

describe("processPayment (Integration)", () => {
  beforeEach(() => {
    process.env.PLATFORM_FEE_PERCENT = "12";
  });

  it("should process payment and return breakdown", async () => {
    const options = {
      bookingId: "booking-test-1",
      amount: 100000,
      vendorStripeAccountId: "acct_test_vendor_123",
    };

    const result = await processPayment(options);

    expect(result.success).toBe(true);
    expect(result.bookingId).toBe(options.bookingId);
    expect(result.transferDestination).toBe(options.vendorStripeAccountId);
    expect(result.breakdown).toBeDefined();
    expect(result.breakdown.grossAmount).toBe(100000);
    expect(result.breakdown.platformFee).toBe(12000);
    expect(result.breakdown.netPayout).toBe(88000);
  });

  it("should apply penalty deduction when provided", async () => {
    const options = {
      bookingId: "booking-test-1",
      amount: 100000,
      vendorStripeAccountId: "acct_test_vendor_123",
      penaltyDeduction: 5000,
    };

    const result = await processPayment(options);

    expect(result.success).toBe(true);
    expect(result.breakdown.penaltyDeduction).toBe(5000);
    expect(result.breakdown.netPayout).toBe(83000); // 100000 - 12000 - 5000
  });

  it("should use environment variable for platform fee", async () => {
    process.env.PLATFORM_FEE_PERCENT = "15";

    const options = {
      bookingId: "booking-test-1",
      amount: 100000,
      vendorStripeAccountId: "acct_test_vendor_123",
    };

    const result = await processPayment(options);

    expect(result.breakdown.platformFee).toBe(15000);
    expect(result.breakdown.netPayout).toBe(85000);
  });

  it("should reject zero amount as invalid", async () => {
    const options = {
      bookingId: "booking-test-1",
      amount: 0,
      vendorStripeAccountId: "acct_test_vendor_123",
    };

    const result = await processPayment(options);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it("should use default platform fee when env var not set", async () => {
    delete process.env.PLATFORM_FEE_PERCENT;

    const options = {
      bookingId: "booking-test-1",
      amount: 100000,
      vendorStripeAccountId: "acct_test_vendor_123",
    };

    const result = await processPayment(options);

    expect(result.breakdown.platformFee).toBe(12000); // Default 12%
  });
});
