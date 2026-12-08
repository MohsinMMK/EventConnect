import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import VendorOnboardingPage from "./page";

const mocks = vi.hoisted(() => ({
  connected: true,
  getStatus: vi.fn(),
  successToast: vi.fn(),
  errorToast: vi.fn(),
  infoToast: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => ({ get: (key: string) => key === "connected" && mocks.connected ? "true" : null }),
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.successToast, error: mocks.errorToast, info: mocks.infoToast },
}));
vi.mock("@/app/(auth)/actions", () => ({
  getCurrentUser: async () => ({ email: "vendor@example.test" }),
}));
vi.mock("@/app/vendor/onboarding/actions", () => ({ updateVendorOnboarding: vi.fn(), uploadKYCFile: vi.fn() }));
vi.mock("@/app/(vendor)/actions/stripe-connect", () => ({
  initiateConnectOnboarding: vi.fn(),
  getConnectOnboardingStatus: mocks.getStatus,
}));
vi.mock("@/app/(vendor)/actions/razorpay-onboard", () => ({ initiateRazorpayOnboarding: vi.fn() }));
vi.mock("@/features/auth/sla-content", () => ({ SLAContent: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connected = true;
});
afterEach(() => cleanup());

describe("Stripe return verification", () => {
  it("a return query cannot claim payouts are enabled while Stripe setup is incomplete", async () => {
    mocks.getStatus.mockResolvedValue({ success: true, isOnboardingComplete: false });
    render(<VendorOnboardingPage />);
    expect(screen.getByText("Setup Payouts")).toBeInTheDocument();
    expect(screen.queryByText("Payouts Enabled")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Connect with Stripe" })).toBeEnabled());
    expect(screen.queryByText("Payouts Enabled")).not.toBeInTheDocument();
    expect(mocks.successToast).not.toHaveBeenCalled();
    expect(mocks.infoToast).toHaveBeenCalled();
  });

  it("shows connected only when the authenticated server confirms Stripe charges and payouts", async () => {
    mocks.getStatus.mockResolvedValue({ success: true, isOnboardingComplete: true, accountId: "acct_own" });
    render(<VendorOnboardingPage />);
    expect(screen.queryByText("Payouts Enabled")).not.toBeInTheDocument();
    await screen.findByText("Payouts Enabled");
    expect(mocks.getStatus).toHaveBeenCalledExactlyOnceWith();
    expect(mocks.successToast).toHaveBeenCalledWith("Stripe connection verified!");
  });

  it("failed verification leaves payouts unconfirmed and lets the vendor retry setup", async () => {
    mocks.getStatus.mockRejectedValue(new Error("Status unavailable"));
    render(<VendorOnboardingPage />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Connect with Stripe" })).toBeEnabled());
    expect(screen.queryByText("Payouts Enabled")).not.toBeInTheDocument();
    expect(mocks.successToast).not.toHaveBeenCalled();
    expect(mocks.errorToast).toHaveBeenCalledWith("Failed to verify Stripe connection");
  });

  it("ordinary onboarding starts on profile without asking Stripe to verify a return", async () => {
    mocks.connected = false;
    render(<VendorOnboardingPage />);
    expect(screen.getByText("Business Information")).toBeInTheDocument();
    await act(async () => {});
    expect(mocks.getStatus).not.toHaveBeenCalled();
  });
});
