"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireVendor } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

interface UpdateProfileInput {
  businessName?: string;
  description?: string;
  serviceAreas?: string[];
  pricingMin?: number;
  pricingMax?: number;
  totalMonthlySlots?: number;
}

export async function updateVendorProfile(input: UpdateProfileInput) {
  const user = await requireVendor();
  const supabase = await createSupabaseServerClient();

  // Get vendor profile
  const { data: vendorProfile, error: vendorError } = await supabase
    .from("vendor_profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (vendorError || !vendorProfile) {
    return {
      success: false,
      error: "Vendor profile not found",
    };
  }

  // Build update object
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.businessName !== undefined) {
    updates.business_name = input.businessName;
  }
  if (input.description !== undefined) {
    updates.description = input.description;
  }
  if (input.serviceAreas !== undefined) {
    updates.service_areas = input.serviceAreas;
  }
  if (input.pricingMin !== undefined || input.pricingMax !== undefined) {
    const currentProfile = await supabase
      .from("vendor_profiles")
      .select("pricing")
      .eq("id", vendorProfile.id)
      .single();
    
    updates.pricing = {
      ...(currentProfile.data?.pricing || {}),
      ...(input.pricingMin !== undefined && { min: input.pricingMin }),
      ...(input.pricingMax !== undefined && { max: input.pricingMax }),
    };
  }
  if (input.totalMonthlySlots !== undefined) {
    updates.total_monthly_slots = input.totalMonthlySlots;
  }

  const { error } = await supabase
    .from("vendor_profiles")
    .update(updates)
    .eq("id", vendorProfile.id);

  if (error) {
    console.error("Error updating profile:", error);
    return {
      success: false,
      error: "Failed to update profile",
    };
  }

  revalidatePath("/vendor/dashboard");

  return {
    success: true,
  };
}

export async function getVendorProfile() {
  const user = await requireVendor();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vendor_profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (error) {
    console.error("Error fetching profile:", error);
    return { success: false, error: "Failed to fetch profile" };
  }

  return { success: true, profile: data };
}
