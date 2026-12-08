import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReducedMotion } from "./use-reduced-motion";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Reduced motion accessibility preference", () => {
  it("reads reduced-motion initially and subscribes/unsubscribes to changes", () => {
    let matches = true;
    let listener: (() => void) | undefined;
    const remove = vi.fn();
    const media = { get matches() { return matches; }, addEventListener: (_: string, callback: () => void) => { listener = callback; }, removeEventListener: remove };
    vi.stubGlobal("matchMedia", () => media);
    const { result, unmount } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
    act(() => { matches = false; listener?.(); });
    expect(result.current).toBe(false);
    unmount();
    expect(remove).toHaveBeenCalledWith("change", listener);
  });
});
