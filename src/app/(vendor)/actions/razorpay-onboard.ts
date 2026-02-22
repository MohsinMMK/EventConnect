"use server";

import { z } from "zod";
import { createSupabaseServerClient, requireVendor } from "@/lib/supabase/server";
import { createLinkedAccount, fetchLinkedAccount } from "@/services/razorpay";

const onboardSchema = z.object({
  businessName: z.string().min(1),
  businessType: z.enum(["individual", "company"]),
});

export async function initiateRazorpayOnboarding(input: unknown) {
  try {
    const user = await requireVendor();
    const parsed = onboardSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Invalid input: " + parsed.error.message };
    }

    const supabase = await createSupabaseServerClient();

    // Check if vendor already has a Razorpay linked account
    const { data: vendor } = await supabase
      .from("vendor_profiles")
      .select("id, razorpay_linked_account_id")
      .eq("user_id", user.id)
      .single();

    if (!vendor) {
      return { success: false, error: "Vendor profile not found" };
    }

    // If already linked, check status
    if (vendor.razorpay_linked_account_id) {
      try {
        const existing = await fetchLinkedAccount(vendor.razorpay_linked_account_id);
        return {
          success: true,
          accountId: existing.id,
          isComplete: true,
        };
      } catch {
        // Account may have been deleted, create new one
      }
    }

    // Create linked account
    const account = await createLinkedAccount({
      email: user.email ?? "",
      businessName: parsed.data.businessName,
      businessType: parsed.data.businessType,
    });

    // Store the linked account ID
    await supabase
      .from("vendor_profiles")
      .update({ razorpay_linked_account_id: account.id })
      .eq("id", vendor.id);

    return {
      success: true,
      accountId: account.id,
      isComplete: false,
    };
  } catch (error) {
    console.error("Razorpay onboarding error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Onboarding failed",
    };
  }
}
