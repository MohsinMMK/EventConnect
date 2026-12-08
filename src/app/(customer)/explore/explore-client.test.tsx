import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExploreClient } from "./explore-client";
import { useEventCartStore } from "@/store/event-cart-store";
import type { CartItem } from "@/types/domain";
import type { submitBookingRequestAction } from "@/app/actions/bookings";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  successToast: vi.fn(),
  errorToast: vi.fn(),
  announce: vi.fn(),
}));
vi.mock("@/app/actions/bookings", () => ({ submitBookingRequestAction: mocks.submit }));
vi.mock("sonner", () => ({ toast: { success: mocks.successToast, error: mocks.errorToast } }));
vi.mock("@/hooks/use-announce", () => ({ useAnnounce: () => mocks.announce }));

const vendorId = "19f2e516-013d-4274-89e6-4dcaf5a83623";
const eventDate = "2026-10-15";
const cartItem: CartItem = {
  id: `${vendorId}-${eventDate}`,
  vendorId,
  vendorName: "Fixture Venue",
  serviceType: "VENUE",
  requestedDate: eventDate,
  quotedPrice: 100000,
};
type SubmissionResult = Awaited<ReturnType<typeof submitBookingRequestAction>>;

function pendingSubmission() {
  let resolve!: (result: SubmissionResult) => void;
  const promise = new Promise<SubmissionResult>((resolvePromise) => { resolve = resolvePromise; });
  return { promise, resolve };
}

function openCart() {
  render(<ExploreClient initialVendors={[]} />);
  fireEvent.change(screen.getByLabelText("Select event date"), { target: { value: eventDate } });
  fireEvent.click(screen.getByRole("button", { name: "Event Cart (1)" }));
  return screen.getByRole("button", { name: "Submit Request" });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.submit.mockReset();
  localStorage.clear();
  useEventCartStore.setState({ items: [cartItem] });
});
afterEach(() => {
  cleanup();
  useEventCartStore.setState({ items: [] });
  localStorage.clear();
});

describe("Explore booking submission", () => {
  it("sends the complete vendor UUID and clears the cart only after confirmed success", async () => {
    mocks.submit.mockResolvedValue({ success: true, count: 1 });
    fireEvent.click(openCart());
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith({
      eventDate,
      items: [{ vendorId, serviceType: "VENUE", quotedPrice: 100000 }],
    });
    await waitFor(() => expect(useEventCartStore.getState().items).toEqual([]));
    expect(screen.queryByRole("button", { name: "Submit Request" })).not.toBeInTheDocument();
    expect(mocks.successToast).toHaveBeenCalledWith(
      "Submitted 1 booking request(s). Vendors have 12 hours to respond."
    );
  });

  it("keeps pending requests in the cart and blocks duplicate submission clicks", async () => {
    const pending = pendingSubmission();
    mocks.submit.mockReturnValue(pending.promise);
    const submit = openCart();
    act(() => {
      fireEvent.click(submit);
      fireEvent.click(submit);
    });
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(useEventCartStore.getState().items).toEqual([cartItem]);
    expect(screen.getByRole("button", { name: "Submitting requests..." })).toBeDisabled();
    expect(mocks.successToast).not.toHaveBeenCalled();
    await act(async () => pending.resolve({ success: true, count: 1 }));
    expect(useEventCartStore.getState().items).toEqual([]);
    expect(screen.queryByRole("button", { name: "Submitting requests..." })).not.toBeInTheDocument();
  });

  it("a server-declared failure preserves the cart and open sheet for retry", async () => {
    mocks.submit.mockResolvedValue({ error: "Vendor is unavailable" });
    fireEvent.click(openCart());
    await waitFor(() => expect(screen.getByRole("button", { name: "Submit Request" })).toBeEnabled());
    expect(useEventCartStore.getState().items).toEqual([cartItem]);
    expect(mocks.errorToast).toHaveBeenCalledWith("Vendor is unavailable");
    expect(mocks.successToast).not.toHaveBeenCalled();
    expect(mocks.announce).toHaveBeenCalledWith(
      "Failed to submit request: Vendor is unavailable", "assertive"
    );
  });

  it("a rejected server action preserves the cart without a success message", async () => {
    mocks.submit.mockRejectedValue(new Error("Connection failed"));
    fireEvent.click(openCart());
    await waitFor(() => expect(screen.getByRole("button", { name: "Submit Request" })).toBeEnabled());
    expect(useEventCartStore.getState().items).toEqual([cartItem]);
    expect(mocks.errorToast).toHaveBeenCalledWith("Failed to submit booking request. Please try again.");
    expect(mocks.successToast).not.toHaveBeenCalled();
  });

  it("preserves newly added items when the submitted snapshot succeeds", async () => {
    const pending = pendingSubmission();
    mocks.submit.mockReturnValue(pending.promise);
    fireEvent.click(openCart());
    const newVendorId = "231efbb3-dc26-4c5b-85be-1f5042eb0a34";
    const newItem: CartItem = {
      ...cartItem,
      id: `${newVendorId}-${eventDate}`,
      vendorId: newVendorId,
      vendorName: "Added During Submission",
    };
    act(() => useEventCartStore.getState().addItem(newItem));
    await act(async () => pending.resolve({ success: true, count: 1 }));
    expect(useEventCartStore.getState().items).toEqual([newItem]);
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith({
      eventDate,
      items: [{ vendorId, serviceType: "VENUE", quotedPrice: 100000 }],
    });
  });
});
