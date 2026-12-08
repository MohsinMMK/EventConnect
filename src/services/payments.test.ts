import { describe, it, expect } from "vitest";
import { calculateSplitPayout, calculateCustomerRefund } from "./payments";

describe("Payment Services", () => {
  describe("calculateSplitPayout", () => {
    it("should calculate payout correctly with standard platform fee", () => {
      const breakdown = calculateSplitPayout(100000, 12, 0);

      expect(breakdown.grossAmount).toBe(100000);
      expect(breakdown.platformFee).toBe(12000); // 12% of 100000
      expect(breakdown.penaltyDeduction).toBe(0);
      expect(breakdown.netPayout).toBe(88000); // 100000 - 12000
    });

    it("should apply penalty deduction correctly", () => {
      const breakdown = calculateSplitPayout(100000, 12, 5000);

      expect(breakdown.grossAmount).toBe(100000);
      expect(breakdown.platformFee).toBe(12000);
      expect(breakdown.penaltyDeduction).toBe(5000);
      expect(breakdown.netPayout).toBe(83000); // 100000 - 12000 - 5000
    });

    it("should handle zero amount", () => {
      const breakdown = calculateSplitPayout(0, 12, 0);

      expect(breakdown.grossAmount).toBe(0);
      expect(breakdown.platformFee).toBe(0);
      expect(breakdown.penaltyDeduction).toBe(0);
      expect(breakdown.netPayout).toBe(0);
    });

    it("should never return negative net payout", () => {
      const breakdown = calculateSplitPayout(10000, 12, 20000);

      expect(breakdown.grossAmount).toBe(10000);
      expect(breakdown.platformFee).toBe(1200);
      expect(breakdown.penaltyDeduction).toBe(8800); // Capped at netAfterFee (10000-1200)
      expect(breakdown.netPayout).toBe(0); // Max with 0, not negative
    });

    it("should round platform fee to nearest integer", () => {
      const breakdown = calculateSplitPayout(1000, 12.5, 0);

      expect(breakdown.platformFee).toBe(125); // 12.5% of 1000 = 125
    });

    it("should handle different platform fee percentages", () => {
      const breakdown10 = calculateSplitPayout(100000, 10, 0);
      expect(breakdown10.platformFee).toBe(10000);
      expect(breakdown10.netPayout).toBe(90000);

      const breakdown15 = calculateSplitPayout(100000, 15, 0);
      expect(breakdown15.platformFee).toBe(15000);
      expect(breakdown15.netPayout).toBe(85000);
    });

    it("should handle large penalty exceeding net amount", () => {
      const breakdown = calculateSplitPayout(50000, 10, 100000);

      expect(breakdown.netPayout).toBe(0); // Floor at 0
    });
  });

  // Hour-based contract documented in docs/SHARED_PATTERNS.md, Refund Tier Calculation.
  describe("calculateCustomerRefund", () => {
    it.each([
      [49, 100, 100000, 0],
      [48, 50, 50000, 50000],
      [36, 50, 50000, 50000],
      [24, 50, 50000, 50000],
      [23, 25, 25000, 75000],
      [1, 25, 25000, 75000],
      [0, 0, 0, 100000],
      [-1, 0, 0, 100000],
    ])("at %i hours before the event returns %i%% refund", (hours, percent, refund, retained) => {
      expect(calculateCustomerRefund(100000, hours)).toEqual({
        refundAmount: refund,
        retainedAmount: retained,
        refundPercent: percent,
      });
    });

    it("rounds fractional minor-unit amounts in the partial-refund tier", () => {
      expect(calculateCustomerRefund(99999, 12)).toEqual({
        refundAmount: 25000,
        retainedAmount: 74999,
        refundPercent: 25,
      });
    });

    it.each([
      [1, 24, 0.5],
      [99999, 24, 0.5],
      [100001, 24, 0.5],
      [1, 1, 0.25],
      [2, 1, 0.25],
      [99999, 23, 0.25],
      [100002, 23, 0.25],
    ])("conserves total %i at %i hours while retaining refund rounding", (totalPaid, hours, rate) => {
      const result = calculateCustomerRefund(totalPaid, hours);
      expect(result.refundAmount).toBe(Math.round(totalPaid * rate));
      expect(result.refundAmount + result.retainedAmount).toBe(totalPaid);
      expect(result.retainedAmount).toBeGreaterThanOrEqual(0);
    });

    it("handles large amounts in the full-refund tier", () => {
      expect(calculateCustomerRefund(1000000, 49)).toEqual({
        refundAmount: 1000000,
        retainedAmount: 0,
        refundPercent: 100,
      });
    });

    it.each([49, 48, 24, 23, 1, 0, -1])("refund and retained amounts conserve an even total at %i hours", (hours) => {
      const result = calculateCustomerRefund(100000, hours);
      expect(result.refundAmount + result.retainedAmount).toBe(100000);
    });
  });
});
