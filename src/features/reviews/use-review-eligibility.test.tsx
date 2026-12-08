import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReviewEligibility } from "./use-review-eligibility";

const mocks = vi.hoisted(() => ({
  channel: { on: vi.fn(), subscribe: vi.fn() },
  removeChannel: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({
  createBrowserSupabaseClient: () => ({ channel: () => mocks.channel, removeChannel: mocks.removeChannel }),
}));
const response = (data: unknown, ok = true) => ({ ok, json: async () => data }) as Response;
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.channel.on.mockReturnValue(mocks.channel);
  mocks.channel.subscribe.mockReturnValue(mocks.channel);
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const status = { customerReviewed: false, vendorReviewed: false, bothSubmitted: false, daysSinceEvent: 1, shouldReveal: false };
const eligibility = { canReview: true, hasAlreadyReviewed: false };

describe("Review eligibility state", () => {
  it("loads review eligibility and refreshes with visible loading", async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(response(url.includes("eligibility") ? eligibility : status)));
    const { result, rerender } = renderHook(({ bookingId }) => useReviewEligibility({ bookingId, userId: "u1" }), { initialProps: { bookingId: "b1" } });
    await waitFor(() => expect(result.current.canReview).toBe(true));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.reviewStatus).toEqual(status);
    let refresh: Promise<void> = Promise.resolve();
    act(() => { refresh = result.current.refresh(); });
    expect(result.current.isLoading).toBe(true);
    await act(async () => { await refresh; });
    expect(result.current.isLoading).toBe(false);
    fetchMock.mockImplementation(() => new Promise(() => {}));
    rerender({ bookingId: "b2" });
    expect(result.current.canReview).toBe(false);
    expect(result.current.reviewStatus).toBeNull();
    expect(result.current.isLoading).toBe(true);
  });

  it("retains eligibility when the separate review-status request fails", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation((url: string) => url.includes("eligibility") ? Promise.resolve(response(eligibility)) : Promise.reject(new Error("Unavailable")));
    const { result } = renderHook(() => useReviewEligibility({ bookingId: "b1", userId: "u1" }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.canReview).toBe(true);
    expect(result.current.reviewStatus).toBeNull();
    expect(errorLog).toHaveBeenCalled();
    errorLog.mockRestore();
  });
});
