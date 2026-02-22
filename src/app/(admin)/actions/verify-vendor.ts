"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logAdminAction } from "@/services/admin-audit";
import { headers } from "next/headers";

export interface VerifyVendorInput {
  vendorId: string;
  verified: boolean;
  reason: string;
  verificationNotes?: string;
  notifyVendor?: boolean;
}

export interface VendorVerificationResult {
  success: boolean;
  error?: string;
  vendorId?: string;
  isVerified?: boolean;
  verifiedAt?: string;
}

/**
 * Verify or reject vendor verification
 * Requires ADMIN role
 * Updates vendor is_verified status
 * Logs the action to audit trail
 */
export async function verifyVendor(input: VerifyVendorInput): Promise<VendorVerificationResult> {
  try {
    // Verify admin role
    const admin = await requireAdmin();

    if (!input.reason || input.reason.trim().length < 10) {
      return {
        success: false,
        error: "Verification reason is required (minimum 10 characters)",
      };
    }

    const supabase = await createSupabaseServerClient();

    // Get current vendor state for audit
    const { data: vendor } = await supabase
      .from("vendor_profiles")
      .select("business_name, is_verified")
      .eq("id", input.vendorId)
      .single();

    const verifiedAt = new Date().toISOString();

    // Update vendor verification status
    const { error } = await supabase
      .from("vendor_profiles")
      .update({
        is_verified: input.verified,
        verified_at: input.verified ? verifiedAt : null,
        verified_by: input.verified ? admin.id : null,
        verification_notes: input.verificationNotes || null,
        updated_at: verifiedAt,
      })
      .eq("id", input.vendorId);

    if (error) {
      console.error("Error updating vendor verification:", error);
      return {
        success: false,
        error: "Failed to update vendor verification status",
      };
    }

    // Log admin action
    const headersList = await headers();
    await logAdminAction({
      actionType: input.verified ? 'VENDOR_VERIFY' : 'VENDOR_REJECT',
      targetEntityType: 'VENDOR',
      targetEntityId: input.vendorId,
      actionSummary: `${input.verified ? 'Verified' : 'Rejected'} vendor "${vendor?.business_name}": ${input.reason.substring(0, 100)}`,
      metadata: {
        reason: input.reason,
        verificationNotes: input.verificationNotes,
        notifyVendor: input.notifyVendor,
        previousState: vendor?.is_verified ? 'VERIFIED' : 'UNVERIFIED',
        newState: input.verified ? 'VERIFIED' : 'REJECTED',
        vendorName: vendor?.business_name,
      },
      ipAddress: headersList.get("x-forwarded-for") ?? undefined,
      userAgent: headersList.get("user-agent") ?? undefined,
    });

    // Revalidate admin paths
    revalidatePath(`/admin/vendors/${input.vendorId}`);
    revalidatePath("/admin/vendors");
    revalidatePath("/admin/dashboard");

    return {
      success: true,
      vendorId: input.vendorId,
      isVerified: input.verified,
      verifiedAt,
    };
  } catch (error) {
    console.error("Error verifying vendor:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update vendor verification",
    };
  }
}

/**
 * Get pending vendor verifications
 */
export async function getPendingVerifications(): Promise<
  Array<{
    vendorId: string;
    businessName: string;
    businessType: string;
    submittedAt: string;
    documents: Array<{
      type: string;
      url: string;
      uploadedAt: string;
    }>;
  }>
> {
  // Verify admin role
  await requireAdmin();

  // In production, fetch vendors where is_verified = false
  // and include their uploaded KYC documents

  return [];
}

/**
 * Get vendor verification details
 */
export async function getVendorVerificationDetails(vendorId: string): Promise<{
  vendorId: string;
  businessName: string;
  isVerified: boolean;
  submittedAt: string;
  documents: Array<{
    type: string;
    url: string;
    uploadedAt: string;
  }>;
  verificationHistory: Array<{
    action: "VERIFIED" | "REJECTED";
    reason: string;
    adminName: string;
    timestamp: string;
  }>;
} | null> {
  // Verify admin role
  await requireAdmin();

  // In production, fetch from database

  return null;
}
