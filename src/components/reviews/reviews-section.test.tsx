import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewsSection } from "./reviews-section";

vi.mock("./review-form", () => ({ ReviewForm: ({ onSubmitted }: { onSubmitted: () => void }) => <button onClick={onSubmitted}>Submit review</button> }));
vi.mock("./review-card", () => ({ ReviewCard: () => null }));
vi.mock("./double-blind-status", () => ({ DoubleBlindStatus: () => <span>Review status loaded</span> }));

const response = (data: unknown, ok = true) => ({ ok, json: async () => data }) as Response;
const status = { customerReviewed: false, vendorReviewed: false, bothSubmitted: false, daysSinceEvent: 1, shouldReveal: false };
const eligibility = { canReview: true, hasAlreadyReviewed: false };
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Booking reviews loading and refresh", () => {
  it("review section loads, refetches after submission and resets for another booking", async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(response(url.includes("eligibility") ? eligibility : status)));
    const { rerender } = render(<ReviewsSection bookingId="b1" userRole="customer" />);
    expect(screen.getByText("Loading reviews...")).toBeTruthy();
    await screen.findByText("Review status loaded");
    await act(async () => { screen.getByText("Submit review").click(); });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    fetchMock.mockImplementation(() => new Promise(() => {}));
    rerender(<ReviewsSection bookingId="b2" userRole="customer" />);
    expect(screen.getByText("Loading reviews...")).toBeTruthy();
    expect(screen.queryByText("Review status loaded")).toBeNull();
  });


  it("shows request errors and refreshes eligibility/status after retry", async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(response(url.includes("eligibility") ? { error: "Eligibility unavailable" } : status, !url.includes("eligibility"))));
    render(<ReviewsSection bookingId="b1" userRole="customer" />);
    await screen.findByText("Eligibility unavailable");
    fetchMock.mockImplementation((url: string) => Promise.resolve(response(url.includes("eligibility") ? eligibility : status)));
    act(() => screen.getByText("Try again").click());
    expect(screen.getByText("Loading reviews...")).toBeInTheDocument();
    await screen.findByText("Review status loaded");
    expect(screen.queryByText("Eligibility unavailable")).not.toBeInTheDocument();
  });
});
