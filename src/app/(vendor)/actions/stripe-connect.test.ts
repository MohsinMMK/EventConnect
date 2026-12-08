import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getConnectOnboardingStatus,
  initiateConnectOnboarding,
  refreshConnectLink,
} from "./stripe-connect";
import { requireVendor } from "@/lib/supabase/server";
import { getVendorByUserId, updateVendorStripeAccountId } from "@/services/vendors";
import { createAccountLink, createConnectAccount, retrieveConnectAccount } from "@/services/stripe";
import type { VendorProfile } from "@/types/domain";

vi.mock("@/lib/supabase/server", () => ({ requireVendor: vi.fn() }));
vi.mock("@/services/vendors", () => ({
  getVendorByUserId: vi.fn(),
  updateVendorStripeAccountId: vi.fn(),
}));
vi.mock("@/services/stripe", () => ({
  createAccountLink: vi.fn(),
  createConnectAccount: vi.fn(),
  retrieveConnectAccount: vi.fn(),
}));

const ownUserId = "vendor-user-own";
const otherUserId = "vendor-user-other";
const refreshUrl = "https://example.test/vendor/onboarding";
const returnUrl = `${refreshUrl}?connected=true`;
const onboardingInput = {
  email: "vendor@example.test",
  businessName: "Own Vendor",
  businessType: "individual",
  refreshUrl,
  returnUrl,
};
const vendor: VendorProfile = {
  id: "vendor-profile-own",
  userId: ownUserId,
  businessName: "Own Vendor",
  businessType: "VENUE",
  description: "Fixture vendor",
  serviceAreas: ["Mumbai"],
  pricingMin: 1000,
  pricingMax: 2000,
  totalMonthlySlots: 10,
  usedMonthlySlots: 0,
  reliabilityScore: 100,
  isVerified: true,
  isSuspended: false,
  stripeConnectAccountId: "acct_own",
  blockedDates: [],
};

const connectedAccount: Awaited<ReturnType<typeof retrieveConnectAccount>> = {
  id: "acct_own",
  object: "account",
  charges_enabled: true,
  payouts_enabled: true,
  details_submitted: true,
  email: "vendor@example.test",
  type: "express",
  lastResponse: { headers: {}, requestId: "req_fixture", statusCode: 200 },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(requireVendor).mockResolvedValue({ id: ownUserId } as Awaited<ReturnType<typeof requireVendor>>);
  vi.mocked(getVendorByUserId).mockResolvedValue(vendor);
  vi.mocked(retrieveConnectAccount).mockResolvedValue(connectedAccount);
  vi.mocked(createAccountLink).mockResolvedValue({
    url: "https://connect.stripe.test/own-onboarding-link",
  } as Awaited<ReturnType<typeof createAccountLink>>);
});
afterEach(() => vi.restoreAllMocks());

function expectNoDownstreamAccess() {
  expect(getVendorByUserId).not.toHaveBeenCalled();
  expect(retrieveConnectAccount).not.toHaveBeenCalled();
  expect(createAccountLink).not.toHaveBeenCalled();
  expect(createConnectAccount).not.toHaveBeenCalled();
  expect(updateVendorStripeAccountId).not.toHaveBeenCalled();
}

describe("Stripe Connect server action authorization", () => {
  const actions = [
    { name: "status", run: () => getConnectOnboardingStatus(ownUserId) },
    { name: "link refresh", run: () => refreshConnectLink(ownUserId, refreshUrl, returnUrl) },
    { name: "onboarding", run: () => initiateConnectOnboarding(onboardingInput) },
  ];

  for (const action of actions) {
    it.each([
      "Unauthorized: Authentication required",
      "Forbidden: Role 'CUSTOMER' is not authorized for this action",
    ])(`denies ${action.name} before database/Stripe access when vendor auth fails: %s`, async (error) => {
      vi.mocked(requireVendor).mockRejectedValue(new Error(error));
      const result = await action.run();
      expect(result.success).toBe(false);
      expectNoDownstreamAccess();
    });
  }

  it("rejects another vendor's identity on status without looking it up", async () => {
    expect(await getConnectOnboardingStatus(otherUserId)).toMatchObject({
      success: false,
      isOnboardingComplete: false,
      error: "Unauthorized",
    });
    expectNoDownstreamAccess();
  });

  it("rejects another vendor's identity on link refresh before minting a Stripe link", async () => {
    expect(await refreshConnectLink(otherUserId, refreshUrl, returnUrl)).toMatchObject({
      success: false,
      error: "Unauthorized",
    });
    expectNoDownstreamAccess();
  });

  it("resolves no-input status from the authenticated vendor only", async () => {
    const result = await getConnectOnboardingStatus();
    expect(getVendorByUserId).toHaveBeenCalledExactlyOnceWith(ownUserId);
    expect(retrieveConnectAccount).toHaveBeenCalledExactlyOnceWith("acct_own");
    expect(result).toMatchObject({ success: true, accountId: "acct_own", isOnboardingComplete: true });
  });

  it("preserves the authenticated owner's status lookup", async () => {
    expect((await getConnectOnboardingStatus(ownUserId)).success).toBe(true);
    expect(getVendorByUserId).toHaveBeenCalledExactlyOnceWith(ownUserId);
  });

  it("does not declare onboarding complete while payouts are disabled", async () => {
    vi.mocked(retrieveConnectAccount).mockResolvedValue({
      ...connectedAccount,
      payouts_enabled: false,
    });
    expect(await getConnectOnboardingStatus()).toMatchObject({ success: true, isOnboardingComplete: false });
  });

  it("refreshes only the authenticated owner's stored Stripe account", async () => {
    expect(await refreshConnectLink(ownUserId, refreshUrl, returnUrl)).toMatchObject({
      success: true, accountId: "acct_own",
      onboardingUrl: "https://connect.stripe.test/own-onboarding-link",
    });
    expect(getVendorByUserId).toHaveBeenCalledExactlyOnceWith(ownUserId);
    expect(createAccountLink).toHaveBeenCalledExactlyOnceWith("acct_own", refreshUrl, returnUrl);
  });

  it("does not allow a supplied userId to redirect onboarding to someone else's profile", async () => {
    const result = await initiateConnectOnboarding({ ...onboardingInput, userId: otherUserId });
    expect(result).toMatchObject({ success: true, accountId: "acct_own" });
    expect(getVendorByUserId).toHaveBeenCalledExactlyOnceWith(ownUserId);
    expect(retrieveConnectAccount).toHaveBeenCalledExactlyOnceWith("acct_own");
    expect(updateVendorStripeAccountId).not.toHaveBeenCalled();
  });
});
