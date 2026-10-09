import { describe, it, expect } from "vitest";
import {
  BookingStateMachine,
  VALID_TRANSITIONS,
  TRANSITION_TRIGGERS,
  isTerminalStatus,
  requiresVendorAction,
  requiresCustomerAction,
  type TransitionContext,
} from "./booking-state-machine";
import type { BookingStatus } from "@/types/domain";

describe("Booking State Machine", () => {
  const createContext = (role: TransitionContext["actorRole"] = "CUSTOMER"): TransitionContext => ({
    bookingId: "booking-test-1",
    actorId: "user-test-1",
    actorRole: role,
    timestamp: new Date().toISOString(),
  });

  describe("canTransition", () => {
    it("should allow valid transitions from PENDING", () => {
      expect(BookingStateMachine.canTransition("PENDING", "ACCEPTED")).toBe(true);
      expect(BookingStateMachine.canTransition("PENDING", "REJECTED")).toBe(true);
      expect(BookingStateMachine.canTransition("PENDING", "EXPIRED_12H")).toBe(true);
      expect(BookingStateMachine.canTransition("PENDING", "CUSTOMER_CANCELLED")).toBe(true);
    });

    it("should not allow invalid transitions from PENDING", () => {
      expect(BookingStateMachine.canTransition("PENDING", "PAID")).toBe(false);
      expect(BookingStateMachine.canTransition("PENDING", "COMPLETED")).toBe(false);
    });

    it("should allow valid transitions from ACCEPTED", () => {
      expect(BookingStateMachine.canTransition("ACCEPTED", "PAID")).toBe(true);
      expect(BookingStateMachine.canTransition("ACCEPTED", "VENDOR_CANCELLED")).toBe(true);
    });

    it("should not allow transitions back to previous states", () => {
      expect(BookingStateMachine.canTransition("ACCEPTED", "PENDING")).toBe(false);
      expect(BookingStateMachine.canTransition("PAID", "ACCEPTED")).toBe(false);
      expect(BookingStateMachine.canTransition("COMPLETED", "PAID")).toBe(false);
    });

    it("should have no transitions from terminal states", () => {
      expect(BookingStateMachine.canTransition("REJECTED", "PENDING")).toBe(false);
      expect(BookingStateMachine.canTransition("COMPLETED", "PAID")).toBe(false);
      expect(BookingStateMachine.canTransition("VENDOR_CANCELLED", "ACCEPTED")).toBe(false);
    });

    it("should allow valid transitions from PAID", () => {
      expect(BookingStateMachine.canTransition("PAID", "CUSTOMER_CANCELLED")).toBe(true);
      expect(BookingStateMachine.canTransition("PAID", "COMPLETED")).toBe(true);
      expect(BookingStateMachine.canTransition("PAID", "DISPUTED")).toBe(true);
    });

    it("should allow admin to resolve disputes", () => {
      expect(BookingStateMachine.canTransition("DISPUTED", "COMPLETED")).toBe(true);
      expect(BookingStateMachine.canTransition("DISPUTED", "CUSTOMER_CANCELLED")).toBe(true);
      expect(BookingStateMachine.canTransition("DISPUTED", "VENDOR_CANCELLED")).toBe(true);
    });
  });

  describe("validateTransition", () => {
    it("should validate vendor accepting booking", () => {
      const context = createContext("VENDOR");
      const result = BookingStateMachine.validateTransition("PENDING", "ACCEPTED", context);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.newStatus).toBe("ACCEPTED");
      }
    });

    it("should validate admin can accept booking on behalf of vendor", () => {
      const context = createContext("ADMIN");
      const result = BookingStateMachine.validateTransition("PENDING", "ACCEPTED", context);

      expect(result.success).toBe(true);
    });

    it("should reject customer trying to accept booking", () => {
      const context = createContext("CUSTOMER");
      const result = BookingStateMachine.validateTransition("PENDING", "ACCEPTED", context);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("CUSTOMER");
        expect(result.error).toContain("not authorized");
      }
    });

    it("should validate customer can pay for accepted booking", () => {
      const context = createContext("CUSTOMER");
      const result = BookingStateMachine.validateTransition("ACCEPTED", "PAID", context);

      expect(result.success).toBe(true);
    });

    it("should validate vendor can cancel after accepting", () => {
      const context = createContext("VENDOR");
      const result = BookingStateMachine.validateTransition("ACCEPTED", "VENDOR_CANCELLED", context);

      expect(result.success).toBe(true);
    });

    it("should validate customer can cancel after paying", () => {
      const context = createContext("CUSTOMER");
      const result = BookingStateMachine.validateTransition("PAID", "CUSTOMER_CANCELLED", context);

      expect(result.success).toBe(true);
    });

    it("should validate system can expire pending bookings", () => {
      const context = createContext("SYSTEM");
      const result = BookingStateMachine.validateTransition("PENDING", "EXPIRED_12H", context);

      expect(result.success).toBe(true);
    });

    it("should return error for invalid transition", () => {
      const context = createContext("CUSTOMER");
      const result = BookingStateMachine.validateTransition("PAID", "ACCEPTED", context);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Invalid transition");
      }
    });

    it("should allow only admin to resolve disputes to specific states", () => {
      const customerContext = createContext("CUSTOMER");
      const adminContext = createContext("ADMIN");

      const customerResult = BookingStateMachine.validateTransition("DISPUTED", "COMPLETED", customerContext);
      expect(customerResult.success).toBe(false);

      const adminResult = BookingStateMachine.validateTransition("DISPUTED", "COMPLETED", adminContext);
      expect(adminResult.success).toBe(true);
    });
  });

  describe("getAllowedTransitions", () => {
    it("should return correct allowed transitions from PENDING", () => {
      const allowed = BookingStateMachine.getAllowedTransitions("PENDING");

      expect(allowed).toContain("ACCEPTED");
      expect(allowed).toContain("REJECTED");
      expect(allowed).toContain("EXPIRED_12H");
      expect(allowed).toContain("CUSTOMER_CANCELLED");
      expect(allowed).toHaveLength(4);
    });

    it("should return empty array for terminal states", () => {
      expect(BookingStateMachine.getAllowedTransitions("REJECTED")).toHaveLength(0);
      expect(BookingStateMachine.getAllowedTransitions("COMPLETED")).toHaveLength(0);
      expect(BookingStateMachine.getAllowedTransitions("VENDOR_CANCELLED")).toHaveLength(0);
      expect(BookingStateMachine.getAllowedTransitions("CUSTOMER_CANCELLED")).toHaveLength(0);
      expect(BookingStateMachine.getAllowedTransitions("EXPIRED_12H")).toHaveLength(0);
    });
  });

  describe("getTransitionReason", () => {
    it("should return correct reason for vendor accept", () => {
      const reason = BookingStateMachine.getTransitionReason("PENDING", "ACCEPTED");
      expect(reason).toContain("Vendor accepted");
    });

    it("should return correct reason for customer payment", () => {
      const reason = BookingStateMachine.getTransitionReason("ACCEPTED", "PAID");
      expect(reason).toContain("payment");
    });

    it("should return correct reason for expiry", () => {
      const reason = BookingStateMachine.getTransitionReason("PENDING", "EXPIRED_12H");
      expect(reason).toContain("expired");
      expect(reason).toContain("12-hour");
    });

    it("should return generic reason for unknown transitions", () => {
      const reason = BookingStateMachine.getTransitionReason("COMPLETED", "PENDING" as BookingStatus);
      expect(reason).toContain("Transition from");
    });
  });

  describe("isTerminalStatus", () => {
    it("should return true for terminal states", () => {
      expect(isTerminalStatus("REJECTED")).toBe(true);
      expect(isTerminalStatus("COMPLETED")).toBe(true);
      expect(isTerminalStatus("VENDOR_CANCELLED")).toBe(true);
      expect(isTerminalStatus("CUSTOMER_CANCELLED")).toBe(true);
      expect(isTerminalStatus("EXPIRED_12H")).toBe(true);
    });

    it("should return false for non-terminal states", () => {
      expect(isTerminalStatus("PENDING")).toBe(false);
      expect(isTerminalStatus("ACCEPTED")).toBe(false);
      expect(isTerminalStatus("PAID")).toBe(false);
      expect(isTerminalStatus("DISPUTED")).toBe(false);
    });
  });

  describe("requiresVendorAction", () => {
    it("should return true only for PENDING status", () => {
      expect(requiresVendorAction("PENDING")).toBe(true);
      expect(requiresVendorAction("ACCEPTED")).toBe(false);
      expect(requiresVendorAction("PAID")).toBe(false);
      expect(requiresVendorAction("COMPLETED")).toBe(false);
    });
  });

  describe("requiresCustomerAction", () => {
    it("should return true only for ACCEPTED status", () => {
      expect(requiresCustomerAction("ACCEPTED")).toBe(true);
      expect(requiresCustomerAction("PENDING")).toBe(false);
      expect(requiresCustomerAction("PAID")).toBe(false);
      expect(requiresCustomerAction("COMPLETED")).toBe(false);
    });
  });

  describe("VALID_TRANSITIONS completeness", () => {
    it("should have all booking statuses defined", () => {
      const allStatuses: BookingStatus[] = [
        "PENDING", "ACCEPTED", "REJECTED", "EXPIRED_12H",
        "PAID", "VENDOR_CANCELLED", "CUSTOMER_CANCELLED",
        "COMPLETED", "DISPUTED",
      ];

      for (const status of allStatuses) {
        expect(VALID_TRANSITIONS[status]).toBeDefined();
      }
    });
  });
});
