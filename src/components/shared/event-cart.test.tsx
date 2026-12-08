import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventCart } from "./event-cart";
import { useEventCartStore } from "@/store/event-cart-store";
import type { CartItem } from "@/types/domain";

const cartItem: CartItem = {
  id: "fixture-cart-item",
  vendorId: "19f2e516-013d-4274-89e6-4dcaf5a83623",
  vendorName: "Fixture Venue",
  serviceType: "VENUE",
  requestedDate: "2026-10-15",
  quotedPrice: 100000,
};
beforeEach(() => { useEventCartStore.setState({ items: [cartItem] }); });
afterEach(() => {
  cleanup();
  useEventCartStore.setState({ items: [] });
  localStorage.clear();
});

describe("Event cart submission boundary", () => {
  it("catches an unexpected callback rejection and retains the cart and sheet", async () => {
    const submit = vi.fn().mockRejectedValue(new Error("Unexpected failure"));
    render(<EventCart onSubmitRequest={submit} />);
    fireEvent.click(screen.getByRole("button", { name: "Event Cart (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Request" }));
    await screen.findByRole("alert");
    await waitFor(() => expect(screen.getByRole("button", { name: "Submit Request" })).toBeEnabled());
    expect(useEventCartStore.getState().items).toEqual([cartItem]);
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
