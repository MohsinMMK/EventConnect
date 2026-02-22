import type { BookingStatus } from "@/types/domain";

export type TransitionResult =
  | { success: true; newStatus: BookingStatus }
  | { success: false; error: string };

export interface TransitionContext {
  bookingId: string;
  actorId: string;
  actorRole: "CUSTOMER" | "VENDOR" | "ADMIN" | "SYSTEM";
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export const VALID_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ["ACCEPTED", "REJECTED", "EXPIRED_12H", "CUSTOMER_CANCELLED"],
  ACCEPTED: ["PAID", "VENDOR_CANCELLED"],
  REJECTED: [],
  EXPIRED_12H: [],
  PAID: ["CUSTOMER_CANCELLED", "COMPLETED", "DISPUTED"],
  VENDOR_CANCELLED: [],
  CUSTOMER_CANCELLED: [],
  COMPLETED: [],
  DISPUTED: ["COMPLETED", "CUSTOMER_CANCELLED", "VENDOR_CANCELLED"],
};

export const TRANSITION_TRIGGERS: Record<
  string,
  { from: BookingStatus; to: BookingStatus; actor: TransitionContext["actorRole"][] }
> = {
  VENDOR_ACCEPT: { from: "PENDING", to: "ACCEPTED", actor: ["VENDOR", "ADMIN"] },
  VENDOR_REJECT: { from: "PENDING", to: "REJECTED", actor: ["VENDOR", "ADMIN"] },
  SYSTEM_EXPIRE: { from: "PENDING", to: "EXPIRED_12H", actor: ["SYSTEM", "ADMIN"] },
  CUSTOMER_CANCEL_PENDING: { from: "PENDING", to: "CUSTOMER_CANCELLED", actor: ["CUSTOMER", "ADMIN"] },
  CUSTOMER_PAY: { from: "ACCEPTED", to: "PAID", actor: ["CUSTOMER", "ADMIN"] },
  VENDOR_CANCEL: { from: "ACCEPTED", to: "VENDOR_CANCELLED", actor: ["VENDOR", "ADMIN"] },
  CUSTOMER_CANCEL_PAID: { from: "PAID", to: "CUSTOMER_CANCELLED", actor: ["CUSTOMER", "ADMIN"] },
  MARK_COMPLETED: { from: "PAID", to: "COMPLETED", actor: ["SYSTEM", "ADMIN"] },
  ESCALATE_DISPUTE: { from: "PAID", to: "DISPUTED", actor: ["CUSTOMER", "VENDOR", "ADMIN"] },
  RESOLVE_DISPUTE_COMPLETE: { from: "DISPUTED", to: "COMPLETED", actor: ["ADMIN"] },
  RESOLVE_DISPUTE_CANCEL: { from: "DISPUTED", to: "CUSTOMER_CANCELLED", actor: ["ADMIN"] },
  RESOLVE_DISPUTE_VENDOR_CANCEL: { from: "DISPUTED", to: "VENDOR_CANCELLED", actor: ["ADMIN"] },
};

export class BookingStateMachine {
  static canTransition(
    currentStatus: BookingStatus,
    targetStatus: BookingStatus,
  ): boolean {
    const allowedTransitions = VALID_TRANSITIONS[currentStatus];
    return allowedTransitions.includes(targetStatus);
  }

  static validateTransition(
    currentStatus: BookingStatus,
    targetStatus: BookingStatus,
    context: TransitionContext,
  ): TransitionResult {
    // Check if transition is valid
    if (!this.canTransition(currentStatus, targetStatus)) {
      return {
        success: false,
        error: `Invalid transition from ${currentStatus} to ${targetStatus}`,
      };
    }

    // Find the matching transition trigger for actor validation
    const trigger = Object.values(TRANSITION_TRIGGERS).find(
      (t) => t.from === currentStatus && t.to === targetStatus,
    );

    if (trigger && !trigger.actor.includes(context.actorRole)) {
      return {
        success: false,
        error: `Actor role ${context.actorRole} not authorized for transition ${currentStatus} -> ${targetStatus}`,
      };
    }

    return { success: true, newStatus: targetStatus };
  }

  static getAllowedTransitions(currentStatus: BookingStatus): BookingStatus[] {
    return VALID_TRANSITIONS[currentStatus] || [];
  }

  static getTransitionReason(
    from: BookingStatus,
    to: BookingStatus,
  ): string {
    const reasons: Record<string, string> = {
      "PENDING:ACCEPTED": "Vendor accepted the booking request",
      "PENDING:REJECTED": "Vendor rejected the booking request",
      "PENDING:EXPIRED_12H": "Booking expired after 12-hour vendor response window",
      "PENDING:CUSTOMER_CANCELLED": "Customer cancelled before vendor responded",
      "ACCEPTED:PAID": "Customer completed payment",
      "ACCEPTED:VENDOR_CANCELLED": "Vendor cancelled after accepting",
      "PAID:CUSTOMER_CANCELLED": "Customer cancelled after payment",
      "PAID:COMPLETED": "Event completed successfully",
      "PAID:DISPUTED": "Booking escalated to dispute",
      "DISPUTED:COMPLETED": "Dispute resolved - marked completed",
      "DISPUTED:CUSTOMER_CANCELLED": "Dispute resolved - customer cancellation",
      "DISPUTED:VENDOR_CANCELLED": "Dispute resolved - vendor cancellation",
    };
    return reasons[`${from}:${to}`] || `Transition from ${from} to ${to}`;
  }
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return VALID_TRANSITIONS[status].length === 0;
}

export function requiresVendorAction(status: BookingStatus): boolean {
  return status === "PENDING";
}

export function requiresCustomerAction(status: BookingStatus): boolean {
  return status === "ACCEPTED";
}
