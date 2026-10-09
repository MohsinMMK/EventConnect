import { PLATFORM_FEE_PERCENT } from "./stripe";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface PaymentBreakdown {
  grossAmount: number;
  platformFee: number;
  penaltyDeduction: number;
  netPayout: number;
}

export interface RefundCalculation {
  refundAmount: number;
  retainedAmount: number;
  refundPercent: number;
}

/**
 * Calculate split payout breakdown
 * @param grossAmount - Total amount paid by customer (in INR)
 * @param platformFeePercent - Platform fee percentage (default 12%)
 * @param penaltyDeduction - Outstanding penalty to deduct (in INR)
 * @returns PaymentBreakdown with all components
 */
export function calculateSplitPayout(
  grossAmount: number,
  platformFeePercent: number = PLATFORM_FEE_PERCENT,
  penaltyDeduction: number = 0
): PaymentBreakdown {
  const platformFee = Math.round((grossAmount * platformFeePercent) / 100);
  const netAfterFee = grossAmount - platformFee;
  const actualPenaltyDeduction = Math.min(penaltyDeduction, netAfterFee);
  const netPayout = Math.max(netAfterFee - actualPenaltyDeduction, 0);

  return {
    grossAmount,
    platformFee,
    penaltyDeduction: actualPenaltyDeduction,
    netPayout,
  };
}

/**
 * Calculate customer refund based on cancellation window
 *
 * Refund Tiers (per spec):
 * - Within 24h of booking: 100% refund, no vendor penalty
 * - 24-48h before event: 50% refund, 15% vendor penalty
 * - <48h before event: 25% refund, 25% vendor penalty
 * - No-show: 0% refund, 50% vendor penalty
 *
 * @param totalPaid - Total amount paid by customer (in paisa)
 * @param hoursBeforeEvent - Hours remaining before event
 * @returns RefundCalculation with refund details
 */
export function calculateCustomerRefund(
  totalPaid: number,
  hoursBeforeEvent: number
): RefundCalculation {
  // Within 24 hours of booking: 100% refund
  if (hoursBeforeEvent > 48) {
    // More than 48h before event — check if within 24h of booking
    // Caller should pass hoursBeforeEvent based on event date
    // > 48h before event counts as "within 24h of booking" tier
    return {
      refundAmount: totalPaid,
      retainedAmount: 0,
      refundPercent: 100,
    };
  }

  // 24-48 hours before event: 50% refund
  if (hoursBeforeEvent >= 24) {
    const refundAmount = Math.round(totalPaid * 0.5);
    return {
      refundAmount,
      retainedAmount: totalPaid - refundAmount,
      refundPercent: 50,
    };
  }

  // <24 hours but event hasn't happened: 25% refund
  if (hoursBeforeEvent > 0) {
    const refundAmount = Math.round(totalPaid * 0.25);
    return {
      refundAmount,
      retainedAmount: totalPaid - refundAmount,
      refundPercent: 25,
    };
  }

  // No-show (event already started/passed): 0% refund
  return {
    refundAmount: 0,
    retainedAmount: totalPaid,
    refundPercent: 0,
  };
}

/**
 * Calculate hours before event from two dates
 * @param eventDate - Event date (ISO string or Date)
 * @param fromDate - Reference date (defaults to now)
 * @returns Number of hours before event (can be negative if event passed)
 */
export function calculateHoursBeforeEvent(
  eventDate: string | Date,
  fromDate: Date = new Date()
): number {
  const event = typeof eventDate === "string" ? new Date(eventDate) : eventDate;
  const diffMs = event.getTime() - fromDate.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60));
}

/**
 * Calculate vendor penalty based on cancellation timing (per spec)
 * - Within 24h of booking (>48h before event): 0%
 * - 24-48h before event: 15%
 * - <48h before event: 25%
 * - No-show: 50%
 *
 * @param quotedPrice - Original quoted price (in paisa)
 * @param hoursBeforeEvent - Hours before event
 * @returns Penalty amount in paisa
 */
export function calculateVendorPenalty(
  quotedPrice: number,
  hoursBeforeEvent: number
): number {
  // > 48h before event: no penalty
  if (hoursBeforeEvent > 48) {
    return 0;
  }
  // 24-48h before event: 15% penalty
  if (hoursBeforeEvent >= 24) {
    return Math.round(quotedPrice * 0.15);
  }
  // <24h before event but not no-show: 25% penalty
  if (hoursBeforeEvent > 0) {
    return Math.round(quotedPrice * 0.25);
  }
  // No-show (event passed): 50% penalty
  return Math.round(quotedPrice * 0.50);
}

/**
 * Validate if a payment amount is reasonable
 * @param amount - Amount in INR
 * @returns boolean
 */
export function isValidPaymentAmount(amount: number): boolean {
  return amount > 0 && amount <= 10_000_000; // Max 10L INR
}

/**
 * Format amount as currency string
 * @param amount - Amount in INR
 * @returns Formatted string
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Calculate net vendor payout after all deductions
 * This is used when processing payouts to show vendor exactly what they'll receive
 * 
 * @param grossAmount - Total booking amount
 * @param outstandingPenalties - Total outstanding penalties for this vendor
 * @returns Detailed payout breakdown
 */
export function calculateVendorPayout(
  grossAmount: number,
  outstandingPenalties: number
): PaymentBreakdown & {
  remainingPenaltyBalance: number;
  isPenaltyFullyRecovered: boolean;
} {
  const breakdown = calculateSplitPayout(grossAmount, PLATFORM_FEE_PERCENT, 0);
  const maxRecoverable = breakdown.netPayout; // Can't recover more than available
  const actualRecovery = Math.min(outstandingPenalties, maxRecoverable);
  
  const finalNetPayout = breakdown.netPayout - actualRecovery;
  const remainingPenaltyBalance = outstandingPenalties - actualRecovery;

  return {
    ...breakdown,
    penaltyDeduction: actualRecovery,
    netPayout: finalNetPayout,
    remainingPenaltyBalance,
    isPenaltyFullyRecovered: remainingPenaltyBalance <= 0,
  };
}

/**
 * Determine if a refund can be processed for a booking
 * @param status - Current booking status
 * @param paidAt - When the booking was paid (ISO string)
 * @returns boolean indicating if refund is possible
 */
export function canProcessRefund(
  status: string,
  paidAt?: string
): { canRefund: boolean; reason?: string } {
  if (!paidAt) {
    return { canRefund: false, reason: "Booking has not been paid" };
  }

  if (status === "REFUNDED") {
    return { canRefund: false, reason: "Booking has already been refunded" };
  }

  if (status === "VENDOR_CANCELLED") {
    return { canRefund: false, reason: "Vendor cancelled - refund handled separately" };
  }

  const paidDate = new Date(paidAt);
  const daysSincePayment = Math.floor(
    (Date.now() - paidDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Stripe allows refunds for up to a year typically
  if (daysSincePayment > 365) {
    return { canRefund: false, reason: "Payment is too old to refund" };
  }

  return { canRefund: true };
}

// ============================================================================
// SUPABASE-BACKED FUNCTIONS
// ============================================================================

/**
 * Record a payout in the database
 */
export async function recordPayout(
  bookingId: string,
  vendorId: string,
  breakdown: PaymentBreakdown,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const payout = {
    booking_id: bookingId,
    vendor_id: vendorId,
    gross_amount: breakdown.grossAmount,
    platform_fee: breakdown.platformFee,
    penalty_deduction: breakdown.penaltyDeduction,
    net_payout: breakdown.netPayout,
    status: "PENDING" as const,
  };

  const { error } = await supabase.from("payouts").insert(payout);

  if (error) {
    console.error("Error recording payout:", error);
    return false;
  }

  return true;
}

/**
 * Record a refund in the database
 */
export async function recordRefund(
  bookingId: string,
  customerId: string,
  originalAmount: number,
  refundCalculation: RefundCalculation,
  reason?: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const refund = {
    booking_id: bookingId,
    customer_id: customerId,
    original_amount: originalAmount,
    refund_amount: refundCalculation.refundAmount,
    retained_amount: refundCalculation.retainedAmount,
    refund_reason: reason ?? null,
    status: "PENDING" as const,
  };

  const { error } = await supabase.from("refunds").insert(refund);

  if (error) {
    console.error("Error recording refund:", error);
    return false;
  }

  return true;
}

/**
 * Record a penalty in the database
 */
export async function recordPenalty(
  bookingId: string,
  vendorId: string,
  amount: number,
  penaltyType: "CANCELLATION" | "NO_SHOW" | "SLA_BREACH",
  reason?: string,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  const penalty = {
    booking_id: bookingId,
    vendor_id: vendorId,
    amount,
    penalty_type: penaltyType,
    reason: reason ?? null,
    status: "OUTSTANDING" as const,
  };

  const { error } = await supabase.from("penalties").insert(penalty);

  if (error) {
    console.error("Error recording penalty:", error);
    return false;
  }

  // Also decrement vendor reliability score
  const { error: rpcError } = await supabase.rpc("decrement_reliability_score", {
    p_vendor_id: vendorId,
    p_decrement: 0.2, // Decrease by 0.2 for each penalty
  });

  if (rpcError) {
    console.error("Error updating reliability score:", rpcError);
  }

  return true;
}

/**
 * Get vendor penalties from the database
 */
export async function getVendorPenalties(vendorId: string): Promise<{
  id: string;
  vendorId: string;
  bookingId: string;
  penaltyType: "CANCELLATION" | "NO_SHOW" | "SLA_BREACH";
  amount: number;
  amountRecovered: number;
  status: string;
  reason: string | null;
  createdAt: string;
  recoveredAt: string | null;
}[]> {
  const supabase = await createSupabaseServerClient();

  const { data: penalties, error } = await supabase
    .from("penalties")
    .select("*")
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });

  if (error || !penalties) {
    console.error("Error fetching penalties:", error);
    return [];
  }

  return penalties.map((penalty) => ({
    id: penalty.id,
    vendorId: penalty.vendor_id,
    bookingId: penalty.booking_id,
    penaltyType: penalty.penalty_type,
    amount: Number(penalty.amount),
    amountRecovered: Number(penalty.amount_recovered),
    status: penalty.status,
    reason: penalty.reason,
    createdAt: penalty.created_at,
    recoveredAt: penalty.recovered_at,
  }));
}

/**
 * Get vendor payouts from the database
 */
export async function getVendorPayouts(vendorId: string): Promise<{
  id: string;
  vendorId: string;
  bookingId: string;
  grossAmount: number;
  platformFee: number;
  penaltyDeduction: number;
  netPayout: number;
  stripeTransferId: string | null;
  status: string;
  createdAt: string;
}[]> {
  const supabase = await createSupabaseServerClient();

  const { data: payouts, error } = await supabase
    .from("payouts")
    .select("*")
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });

  if (error || !payouts) {
    console.error("Error fetching payouts:", error);
    return [];
  }

  return payouts.map((payout) => ({
    id: payout.id,
    vendorId: payout.vendor_id,
    bookingId: payout.booking_id,
    grossAmount: Number(payout.gross_amount),
    platformFee: Number(payout.platform_fee),
    penaltyDeduction: Number(payout.penalty_deduction),
    netPayout: Number(payout.net_payout),
    stripeTransferId: payout.stripe_transfer_id,
    status: payout.status,
    createdAt: payout.created_at,
  }));
}
