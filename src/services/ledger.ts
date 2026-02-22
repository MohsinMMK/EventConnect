import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type PenaltyRow = Database["public"]["Tables"]["penalties"]["Row"];
type PenaltyInsert = Database["public"]["Tables"]["penalties"]["Insert"];
type PayoutRow = Database["public"]["Tables"]["payouts"]["Row"];
type PayoutInsert = Database["public"]["Tables"]["payouts"]["Insert"];
type RefundRow = Database["public"]["Tables"]["refunds"]["Row"];
type RefundInsert = Database["public"]["Tables"]["refunds"]["Insert"];

export type PenaltyStatus = "OUTSTANDING" | "PARTIALLY_RECOVERED" | "RECOVERED" | "WAIVED";
export type PayoutStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type RefundStatus = "PENDING" | "PROCESSED" | "FAILED";

/**
 * Get all outstanding penalties for a vendor
 */
export async function getOutstandingPenalties(vendorId: string): Promise<PenaltyRow[]> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("penalties")
    .select("*")
    .eq("vendor_id", vendorId)
    .in("status", ["OUTSTANDING", "PARTIALLY_RECOVERED"])
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch outstanding penalties: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Calculate total outstanding penalty amount for a vendor
 */
export async function calculateOutstandingPenaltyAmount(vendorId: string): Promise<number> {
  const penalties = await getOutstandingPenalties(vendorId);
  
  return penalties.reduce((total, penalty) => {
    const remaining = penalty.amount - penalty.amount_recovered;
    return total + remaining;
  }, 0);
}

/**
 * Create a penalty entry when vendor cancels
 */
export async function createPenalty(params: {
  vendorId: string;
  bookingId: string;
  penaltyType: "CANCELLATION" | "NO_SHOW" | "SLA_BREACH";
  amount: number;
  reason?: string;
}): Promise<PenaltyRow> {
  // Enforce ₹50,000 debt cap
  const MAX_VENDOR_DEBT = Number(process.env.MAX_VENDOR_DEBT_INR ?? 50000);
  const currentDebt = await calculateOutstandingPenaltyAmount(params.vendorId);
  if (currentDebt + params.amount > MAX_VENDOR_DEBT * 100) {
    // Amount is in paisa, cap is in INR — convert cap to paisa
    throw new Error(
      `Vendor debt cap exceeded: outstanding ₹${(currentDebt / 100).toFixed(0)} + ₹${(params.amount / 100).toFixed(0)} > ₹${MAX_VENDOR_DEBT} limit`
    );
  }

  const supabase = await createSupabaseServerClient();

  const insert: PenaltyInsert = {
    vendor_id: params.vendorId,
    booking_id: params.bookingId,
    penalty_type: params.penaltyType,
    amount: params.amount,
    amount_recovered: 0,
    status: "OUTSTANDING",
    reason: params.reason,
  };

  const { data, error } = await supabase
    .from("penalties")
    .insert(insert)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create penalty: ${error.message}`);
  }

  return data;
}

/**
 * Update penalty with recovered amount
 * This handles partial and full recovery
 */
export async function recoverPenalty(
  penaltyId: string, 
  recoveryAmount: number
): Promise<PenaltyRow> {
  const supabase = await createSupabaseServerClient();
  
  // Get current penalty state
  const { data: penalty, error: fetchError } = await supabase
    .from("penalties")
    .select("*")
    .eq("id", penaltyId)
    .single();

  if (fetchError || !penalty) {
    throw new Error(`Failed to fetch penalty: ${fetchError?.message}`);
  }

  const newAmountRecovered = penalty.amount_recovered + recoveryAmount;
  const remainingAmount = penalty.amount - newAmountRecovered;

  // Determine new status
  let newStatus: PenaltyStatus;
  if (remainingAmount <= 0) {
    newStatus = "RECOVERED";
  } else if (newAmountRecovered > 0) {
    newStatus = "PARTIALLY_RECOVERED";
  } else {
    newStatus = "OUTSTANDING";
  }

  const { data, error } = await supabase
    .from("penalties")
    .update({
      amount_recovered: Math.min(newAmountRecovered, penalty.amount),
      status: newStatus,
      recovered_at: newStatus === "RECOVERED" ? new Date().toISOString() : penalty.recovered_at,
    })
    .eq("id", penaltyId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update penalty: ${error.message}`);
  }

  return data;
}

/**
 * Calculate penalty recovery from a payout
 * Returns the amount to recover and updates penalty records
 */
export async function processPenaltyRecovery(
  vendorId: string,
  availablePayoutAmount: number
): Promise<{
  totalRecovered: number;
  recoveryDetails: Array<{
    penaltyId: string;
    amountRecovered: number;
    remainingBefore: number;
  }>;
}> {
  const penalties = await getOutstandingPenalties(vendorId);
  
  let remainingPayout = availablePayoutAmount;
  const recoveryDetails: Array<{
    penaltyId: string;
    amountRecovered: number;
    remainingBefore: number;
  }> = [];

  for (const penalty of penalties) {
    if (remainingPayout <= 0) break;

    const penaltyRemaining = penalty.amount - penalty.amount_recovered;
    const recoveryAmount = Math.min(penaltyRemaining, remainingPayout);

    if (recoveryAmount > 0) {
      await recoverPenalty(penalty.id, recoveryAmount);
      
      recoveryDetails.push({
        penaltyId: penalty.id,
        amountRecovered: recoveryAmount,
        remainingBefore: penaltyRemaining,
      });
      
      remainingPayout -= recoveryAmount;
    }
  }

  const totalRecovered = recoveryDetails.reduce((sum, d) => sum + d.amountRecovered, 0);
  
  return {
    totalRecovered,
    recoveryDetails,
  };
}

/**
 * Create a payout record
 */
export async function createPayout(params: {
  vendorId: string;
  bookingId: string;
  grossAmount: number;
  platformFee: number;
  penaltyDeduction: number;
  netPayout: number;
  stripeTransferId?: string;
  status?: PayoutStatus;
}): Promise<PayoutRow> {
  const supabase = await createSupabaseServerClient();
  
  const insert: PayoutInsert = {
    vendor_id: params.vendorId,
    booking_id: params.bookingId,
    gross_amount: params.grossAmount,
    platform_fee: params.platformFee,
    penalty_deduction: params.penaltyDeduction,
    net_payout: params.netPayout,
    stripe_transfer_id: params.stripeTransferId,
    status: params.status ?? "PENDING",
  };

  const { data, error } = await supabase
    .from("payouts")
    .insert(insert)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create payout: ${error.message}`);
  }

  return data;
}

/**
 * Update payout status
 */
export async function updatePayoutStatus(
  payoutId: string, 
  status: PayoutStatus,
  stripeTransferId?: string
): Promise<PayoutRow> {
  const supabase = await createSupabaseServerClient();
  
  const update: Partial<PayoutRow> = { status };
  if (stripeTransferId) {
    update.stripe_transfer_id = stripeTransferId;
  }

  const { data, error } = await supabase
    .from("payouts")
    .update(update)
    .eq("id", payoutId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update payout: ${error.message}`);
  }

  return data;
}

/**
 * Get payout by booking ID
 */
export async function getPayoutByBookingId(bookingId: string): Promise<PayoutRow | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("payouts")
    .select("*")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch payout: ${error.message}`);
  }

  return data;
}

/**
 * Create a refund record
 */
export async function createRefundRecord(params: {
  bookingId: string;
  customerId: string;
  originalAmount: number;
  refundAmount: number;
  retainedAmount: number;
  refundReason?: string;
  stripeRefundId?: string;
  status?: RefundStatus;
}): Promise<RefundRow> {
  const supabase = await createSupabaseServerClient();
  
  const insert: RefundInsert = {
    booking_id: params.bookingId,
    customer_id: params.customerId,
    original_amount: params.originalAmount,
    refund_amount: params.refundAmount,
    retained_amount: params.retainedAmount,
    refund_reason: params.refundReason,
    stripe_refund_id: params.stripeRefundId,
    status: params.status ?? "PENDING",
  };

  const { data, error } = await supabase
    .from("refunds")
    .insert(insert)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create refund record: ${error.message}`);
  }

  return data;
}

/**
 * Update refund record with Stripe refund ID and status
 */
export async function updateRefundRecord(
  refundId: string,
  params: {
    stripeRefundId?: string;
    status?: RefundStatus;
  }
): Promise<RefundRow> {
  const supabase = await createSupabaseServerClient();
  
  const update: Partial<RefundRow> = {};
  if (params.stripeRefundId) {
    update.stripe_refund_id = params.stripeRefundId;
  }
  if (params.status) {
    update.status = params.status;
  }

  const { data, error } = await supabase
    .from("refunds")
    .update(update)
    .eq("id", refundId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update refund record: ${error.message}`);
  }

  return data;
}

/**
 * Get refund by booking ID
 */
export async function getRefundByBookingId(bookingId: string): Promise<RefundRow | null> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("refunds")
    .select("*")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch refund: ${error.message}`);
  }

  return data;
}

/**
 * Waive a penalty (admin action)
 */
export async function waivePenalty(penaltyId: string, reason?: string): Promise<PenaltyRow> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("penalties")
    .update({
      status: "WAIVED",
      reason: reason ? `Waived: ${reason}` : undefined,
      recovered_at: new Date().toISOString(),
    })
    .eq("id", penaltyId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to waive penalty: ${error.message}`);
  }

  return data;
}
