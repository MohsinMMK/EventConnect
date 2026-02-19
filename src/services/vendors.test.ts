import { describe, it, expect } from "vitest";
import {
  getAvailabilityScore,
  getAvailabilityState,
  type AvailabilityState,
} from "./vendors";
import { createMockVendor } from "@/tests/utils";

describe("Vendor Services", () => {
  describe("getAvailabilityScore", () => {
    it("should calculate availability score correctly for available vendor", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 3,
      });

      const score = getAvailabilityScore(vendor);

      expect(score).toBe(70); // (10-3)/10 * 100 = 70%
    });

    it("should return 0 when total slots is 0", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 0,
        usedMonthlySlots: 0,
      });

      const score = getAvailabilityScore(vendor);

      expect(score).toBe(0);
    });

    it("should return 0 when used slots exceeds total slots", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 15,
      });

      const score = getAvailabilityScore(vendor);

      expect(score).toBe(0);
    });

    it("should handle fully booked vendor", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 10,
      });

      const score = getAvailabilityScore(vendor);

      expect(score).toBe(0);
    });

    it("should round to nearest integer", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 3,
        usedMonthlySlots: 1,
      });

      const score = getAvailabilityScore(vendor);

      expect(score).toBe(67); // (2/3)*100 = 66.67 -> rounded to 67
    });
  });

  describe("getAvailabilityState", () => {
    it("should return AVAILABLE when score >= 70", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 2, // 80% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("AVAILABLE");
    });

    it("should return LIMITED when score is between 30 and 69", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 6, // 40% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("LIMITED");
    });

    it("should return BUSY when score is between 1 and 29", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 9, // 10% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("BUSY");
    });

    it("should return BLOCKED when score is 0", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 10, // 0% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("BLOCKED");
    });

    it("should return BLOCKED when event date is in blocked dates", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 2, // Would normally be AVAILABLE
        blockedDates: ["2026-05-15"],
      });

      const state = getAvailabilityState(vendor, "2026-05-15");

      expect(state).toBe("BLOCKED");
    });

    it("should return PENDING_REQUEST when event date is not blocked but vendor is busy", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 9, // 10% available = BUSY
        blockedDates: ["2026-05-15"],
      });

      const state = getAvailabilityState(vendor, "2026-06-01");

      expect(state).toBe("BUSY");
    });

    it("should handle edge case at exactly 70% (AVAILABLE)", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 3, // 70% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("AVAILABLE");
    });

    it("should handle edge case at exactly 30% (LIMITED)", () => {
      const vendor = createMockVendor({
        totalMonthlySlots: 10,
        usedMonthlySlots: 7, // 30% available
      });

      const state = getAvailabilityState(vendor);

      expect(state).toBe("LIMITED");
    });
  });
});
