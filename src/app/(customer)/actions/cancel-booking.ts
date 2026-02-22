"use server";

import { customerCancelSchema } from "@/lib/validation/schemas";
import { getBookingWithEvent, transitionBookingStatus } from "@/services/bookings";
import { checkRateLimit, logSecurityEvent, getClientIdentifier } from "@/lib/security/rate-limiter";
import { getServerUser } from "@/lib/supabase/server";
import { sanitizeText, isValidBookingId } from "@/lib/security/input-sanitizer";
import {
  calculateCustomerRefund,
  calculateVendorPenalty,
  calculateHoursBeforeEvent,
} from "@/services/payments";
import { createPenalty, createRefundRecord } from "@/services/ledger";
import { getPaymentGateway } from "@/services/gateway-factory";
import type { GatewayType } from "@/services/payment-gateway-types";

export async function cancelBookingAsCustomer(input: unknown) {
  // Rate limiting check
  const identifier = getClientIdentifier();
  const rateLimit = await checkRateLimit("cancellation", identifier);
  
  if (!rateLimit.allowed) {
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      action: "cancelBookingAsCustomer",
      identifier,
    });
    
    return {
      success: false,
      error: "Too many cancellation attempts. Please try again later.",
    };
  }

  // Input validation
  const parsed = customerCancelSchema.safeParse(input);

  if (!parsed.success) {
    logSecurityEvent("VALIDATION_FAILED", {
      action: "cancelBookingAsCustomer",
      errors: parsed.error.flatten(),
    });
    
    return {
      success: false,
      error: parsed.error.flatten(),
    };
  }

  // Additional ID validation
  if (!isValidBookingId(parsed.data.bookingId)) {
    logSecurityEvent("INVALID_BOOKING_ID", {
      action: "cancelBookingAsCustomer",
      bookingId: parsed.data.bookingId,
    });
    
    return {
      success: false,
      error: "Invalid booking ID",
    };
  }

  try {
    // Sanitize reason
    const sanitizedReason = sanitizeText(parsed.data.reason, { maxLength: 500 });

    const user = await getServerUser();
    if (!user) {
      return { success: false, error: "Authentication required" };
    }

    // Get booking with event date for refund calculation
    const bookingWithEvent = await getBookingWithEvent(parsed.data.bookingId);
    if (!bookingWithEvent) {
      return { success: false, error: "Booking not found" };
    }

    const { booking, eventDate } = bookingWithEvent;

    // Only PAID bookings get refund/penalty processing
    let refundInfo: { refundAmount: number; refundPercent: number; gatewayRefundId?: string } | undefined;
    let penaltyInfo: { amount: number } | undefined;

    if (booking.status === "PAID" && eventDate) {
      const bookingValue = booking.finalPrice ?? booking.quotedPrice;
      const hoursBeforeEvent = calculateHoursBeforeEvent(eventDate);

      // Calculate refund per spec tiers (24h/48h)
      const refundCalc = calculateCustomerRefund(bookingValue, hoursBeforeEvent);

      // Process gateway refund
      let gatewayRefundId: string | undefined;
      if (refundCalc.refundAmount > 0 && booking.paymentGatewayOrderId) {
        const gatewayType: GatewayType = booking.paymentGateway ?? "razorpay";
        try {
          const gateway = getPaymentGateway(gatewayType);
          const refundResult = await gateway.createRefund({
            gatewayPaymentId: booking.stripePaymentIntentId ?? booking.paymentGatewayOrderId,
            amountPaisa: refundCalc.refundAmount * 100,
            reason: `Customer cancellation: ${sanitizedReason}`,
            metadata: { booking_id: parsed.data.bookingId },
            idempotencyKey: `cust_cancel_refund_${parsed.data.bookingId}_${Date.now()}`,
          });
          gatewayRefundId = refundResult.refundId;
        } catch (refundError) {
          console.error("Gateway refund failed:", refundError);
        }
      }

      // Record refund
      if (refundCalc.refundAmount > 0) {
        await createRefundRecord({
          bookingId: parsed.data.bookingId,
          customerId: booking.customerId,
          originalAmount: bookingValue,
          refundAmount: refundCalc.refundAmount,
          retainedAmount: refundCalc.retainedAmount,
          refundReason: `Customer cancellation: ${sanitizedReason}`,
          status: gatewayRefundId ? "PROCESSED" : "PENDING",
        });
      }

      refundInfo = {
        refundAmount: refundCalc.refundAmount,
        refundPercent: refundCalc.refundPercent,
        gatewayRefundId,
      };

      // Calculate and record vendor penalty
      const penaltyAmount = calculateVendorPenalty(bookingValue, hoursBeforeEvent);
      if (penaltyAmount > 0) {
        try {
          await createPenalty({
            vendorId: booking.vendorId,
            bookingId: parsed.data.bookingId,
            penaltyType: "CANCELLATION",
            amount: penaltyAmount,
            reason: `Customer cancellation penalty (${hoursBeforeEvent}h before event)`,
          });
          penaltyInfo = { amount: penaltyAmount };
        } catch (penaltyError) {
          console.error("Penalty creation failed (debt cap?):", penaltyError);
        }
      }
    }

    // Transition booking status
    const result = await transitionBookingStatus(
      parsed.data.bookingId,
      "CUSTOMER_CANCELLED",
      user.id,
      sanitizedReason,
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error || "Failed to cancel booking",
      };
    }

    logSecurityEvent("BOOKING_CANCELLED_BY_CUSTOMER", {
      bookingId: parsed.data.bookingId,
      reasonLength: sanitizedReason.length,
    });

    return {
      success: true,
      booking: result.booking,
      refund: refundInfo,
      penalty: penaltyInfo,
    };
  } catch (error) {
    logSecurityEvent("BOOKING_CANCELLATION_FAILED", {
      bookingId: parsed.data.bookingId,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      success: false,
      error: "Failed to cancel booking. Please try again.",
    };
  }
}
