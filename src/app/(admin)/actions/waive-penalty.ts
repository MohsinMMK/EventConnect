"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

interface WaivePenaltyInput {
  penaltyId: string;
  reason: string;
  waiveAmount?: number; // If partial waiver
}

export async function waivePenalty(input: WaivePenaltyInput) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  // Get penalty details
  const { data: penalty, error: penaltyError } = await supabase
    .from("penalties")
    .select("*")
    .eq("id", input.penaltyId)
    .single();

  if (penaltyError || !penalty) {
    return {
      success: false,
      error: "Penalty not found",
    };
  }

  if (penalty.status === "RECOVERED" || penalty.status === "WAIVED") {
    return {
      success: false,
      error: "Penalty has already been resolved",
    };
  }

  // Calculate new status and amounts
  const waiveAmount = input.waiveAmount || penalty.amount;
  const newStatus = waiveAmount >= penalty.amount ? "WAIVED" : "PARTIALLY_RECOVERED";
  const newAmountRecovered = penalty.amount - waiveAmount;

  const { error } = await supabase
    .from("penalties")
    .update({
      status: newStatus,
      amount_recovered: newAmountRecovered,
      waived_by: (await requireAdmin()).id,
      waived_at: new Date().toISOString(),
      waive_reason: input.reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.penaltyId);

  if (error) {
    console.error("Error waiving penalty:", error);
    return {
      success: false,
      error: "Failed to waive penalty",
    };
  }

  revalidatePath("/admin/dashboard");
  revalidatePath("/vendor/earnings");

  return {
    success: true,
    message: `Penalty ${newStatus === "WAIVED" ? "fully waived" : "partially waived"}`,
  };
}

export async function getOutstandingPenalties() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: penalties, error } = await supabase
    .from("penalties")
    .select(`
      *,
      vendor:vendor_id (id, business_name),
      booking:booking_id (id)
    `)
    .in("status", ["OUTSTANDING", "PARTIALLY_RECOVERED"])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching penalties:", error);
    return { success: false, error: "Failed to fetch penalties" };
  }

  return { success: true, penalties };
}
