import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMessagesRealtime } from "./use-messages-realtime";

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
const message = { id: "m1", bookingId: "b1", senderId: "u2", content: "hello", isRead: false, createdAt: "2026-10-09T00:00:00Z" };

describe("Realtime conversation state", () => {
  it("loads initial messages, preserves pagination loading and prepends older messages", async () => {
    let resolveMore: ((value: Response) => void) | undefined;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("unread")) return Promise.resolve(response({ count: 2 }));
      if (url.includes("cursor")) return new Promise<Response>((resolve) => { resolveMore = resolve; });
      return Promise.resolve(response({ messages: [message], hasMore: true, nextCursor: "older" }));
    });
    const { result } = renderHook(() => useMessagesRealtime({ bookingId: "b1", currentUserId: "u1" }));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.messages).toEqual([message]);
    expect(result.current.unreadCount).toBe(2);
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.loadMore(); });
    expect(result.current.isLoading).toBe(true);
    await act(async () => { resolveMore?.(response({ messages: [{ ...message, id: "m0" }], hasMore: false })); await pending; });
    expect(result.current.messages.map((entry) => entry.id)).toEqual(["m0", "m1"]);
    expect(result.current.isLoading).toBe(false);
  });

  it("aborts old booking message reads and resets a new conversation", async () => {
    let resolveOld: ((value: Response) => void) | undefined;
    let oldSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((url: string, options?: RequestInit) => {
      if (url.includes("unread")) return Promise.resolve(response({ count: 0 }));
      if (url.includes("b1")) { oldSignal = options?.signal as AbortSignal; return new Promise<Response>((resolve) => { resolveOld = resolve; }); }
      return Promise.resolve(response({ messages: [], hasMore: false }));
    });
    const { result, rerender } = renderHook(({ bookingId }) => useMessagesRealtime({ bookingId, currentUserId: "u1" }), { initialProps: { bookingId: "b1" } });
    rerender({ bookingId: "b2" });
    expect(oldSignal?.aborted).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => { resolveOld?.(response({ messages: [message], hasMore: false })); });
    expect(result.current.messages).toEqual([]);
  });

  it("old pagination cannot append messages to a newly selected booking", async () => {
    let resolveMore: ((value: Response) => void) | undefined;
    let moreSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((url: string, options?: RequestInit) => {
      if (url.includes("unread")) return Promise.resolve(response({ count: 0 }));
      if (url.includes("cursor")) { moreSignal = options?.signal as AbortSignal; return new Promise<Response>((resolve) => { resolveMore = resolve; }); }
      return Promise.resolve(response({ messages: url.includes("b1") ? [message] : [], hasMore: url.includes("b1"), nextCursor: "older" }));
    });
    const { result, rerender } = renderHook(({ bookingId }) => useMessagesRealtime({ bookingId, currentUserId: "u1" }), { initialProps: { bookingId: "b1" } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.loadMore(); });
    rerender({ bookingId: "b2" });
    expect(moreSignal?.aborted).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => { resolveMore?.(response({ messages: [{ ...message, id: "m0" }], hasMore: false })); await pending; });
    expect(result.current.messages).toEqual([]);
  });

  it("changing a realtime callback does not cancel an in-flight message send", async () => {
    let resolveSend: ((value: Response) => void) | undefined;
    fetchMock.mockImplementation((url: string, options?: RequestInit) => {
      if (options?.method === "POST") return new Promise<Response>((resolve) => { resolveSend = resolve; });
      if (url.includes("unread")) return Promise.resolve(response({ count: 0 }));
      return Promise.resolve(response({ messages: [], hasMore: false }));
    });
    const firstCallback = vi.fn();
    const { result, rerender } = renderHook(({ onNewMessage }) => useMessagesRealtime({ bookingId: "b1", currentUserId: "u1", onNewMessage }), { initialProps: { onNewMessage: firstCallback } });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.sendMessage("my message"); });
    expect(result.current.isSending).toBe(true);
    rerender({ onNewMessage: vi.fn() });
    await act(async () => { resolveSend?.(response({ ...message, id: "sent1", senderId: "u1", content: "my message" })); await pending; });
    expect(result.current.isSending).toBe(false);
    expect(result.current.messages.map((entry) => entry.id)).toEqual(["sent1"]);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith("/api/messages?")).length).toBe(1);
  });

  it("handles unread-count failures without breaking the loaded conversation", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation((url: string) =>
      url.includes("unread")
        ? Promise.reject(new Error("Unread status unavailable"))
        : Promise.resolve(response({ messages: [message], hasMore: false }))
    );
    const { result } = renderHook(() =>
      useMessagesRealtime({ bookingId: "b1", currentUserId: "u1" })
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.messages).toEqual([message]);
    expect(result.current.unreadCount).toBe(0);
    expect(result.current.error).toBeNull();
    expect(errorLog).toHaveBeenCalledWith("Failed to fetch unread count:", expect.any(Error));
  });

});
