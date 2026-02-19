import { describe, it, expect } from "vitest";
import { calculateSplitPayout, calculateCustomerRefund, type PaymentBreakdown } from "./payments";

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

  describe("calculateCustomerRefund", () => {
    it("should give 100% refund when cancelled > 14 days before event", () => {
      const result = calculateCustomerRefund(100000, 15);

      expect(result.refundAmount).toBe(100000);
      expect(result.retainedAmount).toBe(0);
      expect(result.refundPercent).toBe(100);
    });

    it("should give 85% refund exactly 14 days before event", () => {
      const result = calculateCustomerRefund(100000, 14);

      expect(result.refundAmount).toBe(85000);
      expect(result.retainedAmount).toBe(15000);
      expect(result.refundPercent).toBe(85);
    });

    it("should give 85% refund when cancelled 7-14 days before event", () => {
      const result = calculateCustomerRefund(100000, 10);

      expect(result.refundAmount).toBe(85000);
      expect(result.retainedAmount).toBe(15000);
      expect(result.refundPercent).toBe(85);
    });

    it("should give 85% refund exactly 7 days before event", () => {
      const result = calculateCustomerRefund(100000, 7);

      expect(result.refundAmount).toBe(85000);
      expect(result.retainedAmount).toBe(15000);
      expect(result.refundPercent).toBe(85);
    });

    it("should give 50% refund when cancelled 2-7 days before event", () => {
      const result = calculateCustomerRefund(100000, 5);

      expect(result.refundAmount).toBe(50000);
      expect(result.retainedAmount).toBe(50000);
      expect(result.refundPercent).toBe(50);
    });

    it("should give 50% refund exactly 2 days before event", () => {
      const result = calculateCustomerRefund(100000, 2);

      expect(result.refundAmount).toBe(50000);
      expect(result.retainedAmount).toBe(50000);
      expect(result.refundPercent).toBe(50);
    });

    it("should give 0% refund when cancelled < 2 days before event", () => {
      const result = calculateCustomerRefund(100000, 1);

      expect(result.refundAmount).toBe(0);
      expect(result.retainedAmount).toBe(100000);
      expect(result.refundPercent).toBe(0);
    });

    it("should give 0% refund exactly on event day", () => {
      const result = calculateCustomerRefund(100000, 0);

      expect(result.refundAmount).toBe(0);
      expect(result.retainedAmount).toBe(100000);
      expect(result.refundPercent).toBe(0);
    });

    it("should handle fractional amounts correctly", () => {
      const result = calculateCustomerRefund(1000, 10);

      expect(result.refundAmount).toBe(850); // 85% of 1000
      expect(result.retainedAmount).toBe(150);
    });

    it("should handle very large amounts", () => {
      const result = calculateCustomerRefund(1000000, 15);

      expect(result.refundAmount).toBe(1000000);
      expect(result.retainedAmount).toBe(0);
    });

    it("should refund + retained always equal total paid", () => {
      const totalPaid = 99999;
      
      const fullRefund = calculateCustomerRefund(totalPaid, 15);
      expect(fullRefund.refundAmount + fullRefund.retainedAmount).toBe(totalPaid);

      const partialRefund = calculateCustomerRefund(totalPaid, 10);
      expect(partialRefund.refundAmount + partialRefund.retainedAmount).toBe(totalPaid);

      const noRefund = calculateCustomerRefund(totalPaid, 1);
      expect(noRefund.refundAmount + noRefund.retainedAmount).toBe(totalPaid);
    });
  });
});
