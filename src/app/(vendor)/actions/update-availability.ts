"use server";

import { blockVendorDates, unblockVendorDates, updateVendorProfile } from "@/services/vendors";
import { createSupabaseServerClient, requireVendor } from "@/lib/supabase/server";
import { getVendorByUserId } from "@/services/vendors";

export async function blockDates(input: { dates: string[]; reason?: string }) {
  // Verify the user is a vendor
  let user;
  try {
    user = await requireVendor();
  } catch (error) {
    return {
      success: false,
      error: "Authentication required",
    };
  }

  // Get the vendor profile for this user
  const vendor = await getVendorByUserId(user.id);
  if (!vendor) {
    return {
      success: false,
      error: "Vendor profile not found",
    };
  }

  try {
    await blockVendorDates(vendor.id, input.dates, input.reason);

    return {
      success: true,
      vendorId: vendor.id,
      blockedDates: input.dates,
      reason: input.reason ?? "Manual block",
    };
  } catch {
    return {
      success: false,
      error: "Failed to block dates",
    };
  }
}

export async function unblockDates(input: { dates: string[] }) {
  // Verify the user is a vendor
  let user;
  try {
    user = await requireVendor();
  } catch (error) {
    return {
      success: false,
      error: "Authentication required",
    };
  }

  // Get the vendor profile for this user
  const vendor = await getVendorByUserId(user.id);
  if (!vendor) {
    return {
      success: false,
      error: "Vendor profile not found",
    };
  }

  try {
    await unblockVendorDates(vendor.id, input.dates);

    return {
      success: true,
      vendorId: vendor.id,
      unblockedDates: input.dates,
    };
  } catch {
    return {
      success: false,
      error: "Failed to unblock dates",
    };
  }
}

export async function updateSlots(input: {
  totalMonthlySlots: number;
  usedMonthlySlots: number;
}) {
  const supabase = await createSupabaseServerClient();
  
  // Verify the user is a vendor
  let user;
  try {
    user = await requireVendor();
  } catch (error) {
    return {
      success: false,
      error: "Authentication required",
    };
  }

  // Get the vendor profile for this user
  const vendor = await getVendorByUserId(user.id);
  if (!vendor) {
    return {
      success: false,
      error: "Vendor profile not found",
    };
  }

  if (input.usedMonthlySlots > input.totalMonthlySlots) {
    return {
      success: false,
      error: "Used slots cannot exceed total slots",
    };
  }

  const { error } = await supabase
    .from("vendor_profiles")
    .update({
      total_monthly_slots: input.totalMonthlySlots,
      used_monthly_slots: input.usedMonthlySlots,
      updated_at: new Date().toISOString(),
    })
    .eq("id", vendor.id);

  if (error) {
    return {
      success: false,
      error: "Failed to update slots",
    };
  }

  return {
    success: true,
    vendorId: vendor.id,
    totalMonthlySlots: input.totalMonthlySlots,
    usedMonthlySlots: input.usedMonthlySlots,
  };
}
