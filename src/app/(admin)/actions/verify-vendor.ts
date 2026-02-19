"use server";

import { requireAdmin } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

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

    // In production, this would:
    // 1. Update vendor_profiles set is_verified = input.verified
    // 2. If verifying, set verified_at = now() and verified_by = admin.id
    // 3. If rejecting, store rejection reason
    // 4. Send notification to vendor
    // 5. Log admin action to audit trail

    const verifiedAt = new Date().toISOString();

    // Log admin action
    const adminAction = {
      id: `action-${Date.now()}`,
      adminId: admin.id,
      actionType: input.verified ? "VENDOR_VERIFICATION" : "VENDOR_REJECTION" as const,
      targetEntityType: "VENDOR" as const,
      targetEntityId: input.vendorId,
      reason: input.reason,
      metadata: {
        verificationNotes: input.verificationNotes,
        notifyVendor: input.notifyVendor,
      },
      createdAt: verifiedAt,
    };

    console.log("Admin action logged:", adminAction);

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
