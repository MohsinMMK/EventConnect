"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CartItem } from "@/types/domain";

interface EventCartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  totalAmount: () => number;
}

export const useEventCartStore = create<EventCartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const exists = get().items.some((existing) => existing.id === item.id);
        if (exists) {
          return;
        }

        set((state) => ({
          items: [...state.items, item],
        }));
      },
      removeItem: (id) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        }));
      },
      clearCart: () => {
        set({ items: [] });
      },
      totalAmount: () => get().items.reduce((sum, item) => sum + item.quotedPrice, 0),
    }),
    {
      name: "event-cart-store",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
