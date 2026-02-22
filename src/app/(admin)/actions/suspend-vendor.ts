"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

interface SuspendVendorInput {
  vendorId: string;
  reason: string;
  duration?: "TEMPORARY" | "PERMANENT";
}

export async function suspendVendor(input: SuspendVendorInput) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  // Get current state for audit
  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_name, is_suspended")
    .eq("id", input.vendorId)
    .single();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({
      is_suspended: true,
      suspension_reason: input.reason,
      suspended_at: new Date().toISOString(),
      suspension_duration: input.duration || "TEMPORARY",
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.vendorId);

  if (error) {
    console.error("Error suspending vendor:", error);
    return {
      success: false,
      error: "Failed to suspend vendor",
    };
  }

  // Log admin action
  const headersList = await headers();
  await logAdminAction({
    actionType: 'VENDOR_SUSPEND',
    targetEntityType: 'VENDOR',
    targetEntityId: input.vendorId,
    actionSummary: `Suspended vendor "${vendor?.business_name}"${input.duration === 'PERMANENT' ? ' permanently' : ''}: ${input.reason.substring(0, 100)}`,
    metadata: {
      reason: input.reason,
      duration: input.duration || 'TEMPORARY',
      previousState: vendor?.is_suspended ? 'SUSPENDED' : 'ACTIVE',
      newState: 'SUSPENDED',
      vendorName: vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  revalidatePath("/admin/dashboard");
  revalidatePath("/explore");

  return {
    success: true,
    message: "Vendor suspended successfully",
  };
}

export async function unsuspendVendor(vendorId: string, reason: string) {
  const admin = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: vendor } = await supabase
    .from("vendor_profiles")
    .select("business_name, is_suspended")
    .eq("id", vendorId)
    .single();

  const { error } = await supabase
    .from("vendor_profiles")
    .update({
      is_suspended: false,
      suspension_reason: null,
      suspended_at: null,
      suspension_duration: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vendorId);

  if (error) {
    console.error("Error unsuspending vendor:", error);
    return {
      success: false,
      error: "Failed to unsuspend vendor",
    };
  }

  const headersList = await headers();
  await logAdminAction({
    actionType: 'VENDOR_UNSUSPEND',
    targetEntityType: 'VENDOR',
    targetEntityId: vendorId,
    actionSummary: `Unsuspended vendor "${vendor?.business_name}": ${reason.substring(0, 100)}`,
    metadata: {
      reason,
      previousState: 'SUSPENDED',
      newState: 'ACTIVE',
      vendorName: vendor?.business_name,
    },
    ipAddress: headersList.get("x-forwarded-for") ?? undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  });

  revalidatePath("/admin/dashboard");
  revalidatePath("/explore");

  return {
    success: true,
    message: "Vendor unsuspended successfully",
  };
}
