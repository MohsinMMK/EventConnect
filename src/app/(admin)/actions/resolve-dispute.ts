"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

interface ResolveDisputeInput {
  bookingId: string;
  resolution: "CUSTOMER_WINS" | "VENDOR_WINS" | "SPLIT";
  customerRefundAmount: number;
  vendorPayoutAmount: number;
  notes: string;
}

export async function resolveDispute(input: ResolveDisputeInput) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  // Verify booking is in DISPUTED status
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("*, customer:customer_id(full_name), vendor:vendor_id(business_name)")
    .eq("id", input.bookingId)
    .eq("status", "DISPUTED")
    .single();

  if (bookingError || !booking) {
    return {
      success: false,
      error: "Booking not found or not in disputed status",
    };
  }

  // Update booking with resolution
  const { error: updateError } = await supabase
    .from("bookings")
    .update({
      status: "COMPLETED",
      dispute_resolution: input.resolution,
      dispute_resolved_by: admin.id,
      dispute_resolved_at: new Date().toISOString(),
      dispute_notes: input.notes,
      final_price: input.vendorPayoutAmount,
      platform_fee_amount: booking.quoted_price - input.vendorPayoutAmount - input.customerRefundAmount,
      vendor_payout_amount: input.vendorPayoutAmount,
    })
    .eq("id", input.bookingId);

  if (updateError) {
    console.error("Error resolving dispute:", updateError);
    return {
      success: false,
      error: "Failed to resolve dispute",
    };
  }

  // Create refund record if customer gets money back
  if (input.customerRefundAmount > 0) {
    const { error: refundError } = await supabase.from("refunds").insert({
      booking_id: input.bookingId,
      customer_id: booking.customer_id,
      original_amount: booking.quoted_price,
      refund_amount: input.customerRefundAmount,
      retained_amount: booking.quoted_price - input.customerRefundAmount,
      refund_reason: `Dispute resolution: ${input.resolution}. ${input.notes}`,
      status: "PENDING",
    });

    if (refundError) {
      console.error("Error creating refund:", refundError);
    }
  }

  // Log admin action
  const headersList = await headers();
  const actionResult = await logAdminAction({
    actionType: 'DISPUTE_RESOLVE',
    targetEntityType: 'DISPUTE',
    targetEntityId: input.bookingId,
    actionSummary: `Resolved dispute for "${booking.vendor?.business_name}" (${input.resolution}): ${input.notes.substring(0, 60)}`,
    metadata: {
      resolution: input.resolution,
      customerRefundAmount: input.customerRefundAmount,
      vendorPayoutAmount: input.vendorPayoutAmount,
      notes: input.notes,
      vendorName: booking.vendor?.business_name,
      customerName: booking.customer?.full_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  // Create detail record
  if (actionResult) {
    await supabase.from("dispute_resolution_details").insert({
      admin_action_id: actionResult.id,
      booking_id: input.bookingId,
      resolution_type: input.resolution,
      customer_refund_amount: input.customerRefundAmount,
      vendor_payout_amount: input.vendorPayoutAmount,
      admin_notes: input.notes,
    });
  }

  revalidatePath("/admin/disputes");
  revalidatePath("/admin/dashboard");

  return {
    success: true,
  };
}

export async function getDisputedBookings() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: bookings, error } = await supabase
    .from("bookings")
    .select(`
      *,
      customer:customer_id (id, email, full_name),
      vendor:vendor_id (id, business_name),
      event:event_id (id, event_name, event_date)
    `)
    .eq("status", "DISPUTED")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching disputed bookings:", error);
    return { success: false, error: "Failed to fetch disputes" };
  }

  return { success: true, bookings };
}
