"use server";

import { z } from "zod";
import { createConnectAccount, createAccountLink, retrieveConnectAccount } from "@/services/stripe";
import { updateVendorStripeAccountId, getVendorByUserId } from "@/services/vendors";
import { requireVendor } from "@/lib/supabase/server";

const onboardingSchema = z.object({
  // userId is no longer needed as we get it from session
  email: z.string().email(),
  businessName: z.string().min(2),
  businessType: z.enum(["individual", "company"]),
  refreshUrl: z.string().url(),
  returnUrl: z.string().url(),
});

export interface ConnectOnboardingResult {
  success: boolean;
  accountId?: string;
  onboardingUrl?: string;
  isOnboardingComplete?: boolean;
  error?: string;
}

/**
 * Initiate Stripe Connect onboarding for a vendor
 */
export async function initiateConnectOnboarding(input: unknown): Promise<ConnectOnboardingResult> {
  try {
    const parsed = onboardingSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid input: " + parsed.error.message,
      };
    }

    const { email, businessName, businessType, refreshUrl, returnUrl } = parsed.data;

    // Get authorized vendor from session (returns users row)
    const user = await requireVendor();

    // Fetch actual vendor profile with stripe_connect_account_id
    const vendorProfile = await getVendorByUserId(user.id);
    if (!vendorProfile) {
      return { success: false, error: "Vendor profile not found" };
    }

    // Check if vendor already has a Connect account
    if (vendorProfile.stripeConnectAccountId) {
      // Check if onboarding is complete
      const account = await retrieveConnectAccount(vendorProfile.stripeConnectAccountId);

      if (account.charges_enabled && account.payouts_enabled) {
        return {
          success: true,
          accountId: vendorProfile.stripeConnectAccountId,
          isOnboardingComplete: true,
        };
      }

      // Onboarding not complete, create new account link
      const accountLink = await createAccountLink(vendorProfile.stripeConnectAccountId, refreshUrl, returnUrl);

      return {
        success: true,
        accountId: vendorProfile.stripeConnectAccountId,
        onboardingUrl: accountLink.url,
        isOnboardingComplete: false,
      };
    }

    // Create new Connect account
    const account = await createConnectAccount({
      email,
      businessName,
      businessType,
    });

    // Store account ID in vendor profile
    await updateVendorStripeAccountId(vendorProfile.id, account.id);

    // Create onboarding link
    const accountLink = await createAccountLink(account.id, refreshUrl, returnUrl);

    return {
      success: true,
      accountId: account.id,
      onboardingUrl: accountLink.url,
      isOnboardingComplete: false,
    };
  } catch (error) {
    console.error("Connect onboarding error:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return {
      success: false,
      error: `Onboarding failed: ${errorMessage}`,
    };
  }
}

/**
 * Check Connect onboarding status
 */
export async function getConnectOnboardingStatus(userId?: string): Promise<{
  success: boolean;
  accountId?: string;
  isOnboardingComplete: boolean;
  requirements?: {
    currentlyDue: string[];
    eventuallyDue: string[];
    pastDue: string[];
  };
  error?: string;
}> {
  try {
    const user = await requireVendor();
    if (userId !== undefined && userId !== user.id) {
      return { success: false, isOnboardingComplete: false, error: "Unauthorized" };
    }
    const vendor = await getVendorByUserId(user.id);
    if (!vendor) {
      return { success: false, isOnboardingComplete: false, error: "Vendor not found" };
    }

    if (!vendor.stripeConnectAccountId) {
      return { success: true, isOnboardingComplete: false };
    }

    const account = await retrieveConnectAccount(vendor.stripeConnectAccountId);

    return {
      success: true,
      accountId: vendor.stripeConnectAccountId,
      isOnboardingComplete: account.charges_enabled && account.payouts_enabled,
      requirements: {
        currentlyDue: account.requirements?.currently_due ?? [],
        eventuallyDue: account.requirements?.eventually_due ?? [],
        pastDue: account.requirements?.past_due ?? [],
      },
    };
  } catch (error) {
    console.error("Get onboarding status error:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return {
      success: false,
      isOnboardingComplete: false,
      error: errorMessage,
    };
  }
}

/**
 * Refresh Connect onboarding link
 */
export async function refreshConnectLink(
  userId: string,
  refreshUrl: string,
  returnUrl: string
): Promise<ConnectOnboardingResult> {
  try {
    const user = await requireVendor();
    if (userId !== user.id) {
      return { success: false, error: "Unauthorized" };
    }
    const vendor = await getVendorByUserId(user.id);
    if (!vendor?.stripeConnectAccountId) {
      return { success: false, error: "No Connect account found" };
    }

    const accountLink = await createAccountLink(vendor.stripeConnectAccountId, refreshUrl, returnUrl);

    return {
      success: true,
      accountId: vendor.stripeConnectAccountId,
      onboardingUrl: accountLink.url,
    };
  } catch (error) {
    console.error("Refresh connect link error:", error);
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return {
      success: false,
      error: errorMessage,
    };
  }
}
