"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

interface SuspendVendorInput {
  vendorId: string;
  reason: string;
  duration?: "TEMPORARY" | "PERMANENT";
}

export async function suspendVendor(input: SuspendVendorInput) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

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

  revalidatePath("/admin/dashboard");
  revalidatePath("/explore");

  return {
    success: true,
    message: "Vendor suspended successfully",
  };
}

export async function unsuspendVendor(vendorId: string) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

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

  revalidatePath("/admin/dashboard");
  revalidatePath("/explore");

  return {
    success: true,
    message: "Vendor unsuspended successfully",
  };
}
