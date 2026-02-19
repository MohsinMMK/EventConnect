"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireVendor } from "@/lib/supabase/server";

export interface OnboardingResult {
  success: boolean;
  error?: string;
  message?: string;
}

export interface OnboardingData {
  businessName: string;
  businessType: string;
  description: string;
  serviceAreas: string[];
  pricingMin: number;
  pricingMax: number;
  totalMonthlySlots: number;
  slaAccepted: boolean;
}

export async function updateVendorOnboarding(data: OnboardingData): Promise<OnboardingResult> {
  try {
    const user = await requireVendor();
    const supabase = await createSupabaseServerClient();

    // Validate required fields
    if (!data.businessName || data.businessName.trim() === "") {
      return { success: false, error: "Business name is required" };
    }

    if (!data.serviceAreas || data.serviceAreas.length === 0) {
      return { success: false, error: "At least one service area is required" };
    }

    if (data.pricingMin <= 0 || data.pricingMax <= 0) {
      return { success: false, error: "Pricing must be greater than 0" };
    }

    if (data.pricingMax < data.pricingMin) {
      return { success: false, error: "Maximum price must be greater than minimum price" };
    }

    if (!data.slaAccepted) {
      return { success: false, error: "You must accept the Service Level Agreement" };
    }

    // Update vendor profile
    const { error: profileError } = await supabase
      .from("vendor_profiles")
      .update({
        business_name: data.businessName,
        business_type: data.businessType,
        description: data.description,
        service_areas: data.serviceAreas,
        pricing: {
          min: data.pricingMin,
          max: data.pricingMax,
        },
        total_monthly_slots: data.totalMonthlySlots,
        sla_agreement: {
          accepted: true,
          accepted_at: new Date().toISOString(),
          version: "1.0",
        },
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (profileError) {
      console.error("Error updating vendor profile:", profileError);
      return { success: false, error: "Failed to update vendor profile" };
    }

    // Mark onboarding as completed in users table
    const { error: userError } = await supabase
      .from("users")
      .update({
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (userError) {
      console.error("Error updating user onboarding status:", userError);
      return { success: false, error: "Failed to complete onboarding" };
    }

    revalidatePath("/", "layout");

    return {
      success: true,
      message: "Onboarding completed successfully",
    };
  } catch (error) {
    console.error("Onboarding error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

export async function getOnboardingStatus() {
  try {
    const user = await requireVendor();
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("users")
      .select("onboarding_completed")
      .eq("id", user.id)
      .single();

    if (error) {
      return { completed: false, error: error.message };
    }

    return { completed: data?.onboarding_completed ?? false };
  } catch (error) {
    return { completed: false, error: "Failed to get onboarding status" };
  }
}

export async function uploadKYCFile(file: File, type: "government_id" | "business_registration") {
  try {
    const user = await requireVendor();
    const supabase = await createSupabaseServerClient();

    const fileExt = file.name.split(".").pop();
    const fileName = `${user.id}/${type}_${Date.now()}.${fileExt}`;
    const filePath = `kyc/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from("vendor-kyc")
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      return { success: false, error: uploadError.message };
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from("vendor-kyc")
      .getPublicUrl(filePath);

    // Store reference in vendor_profiles
    const { error: updateError } = await supabase
      .from("vendor_profiles")
      .update({
        [`${type}_url`]: publicUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    return { success: true, url: publicUrl };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to upload file",
    };
  }
}
