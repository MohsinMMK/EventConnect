"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LegacySheet as Sheet } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { useEventCartStore } from "@/store/event-cart-store";
import { formatCurrencyInr } from "@/lib/utils";

interface EventCartProps {
  onSubmitRequest: () => Promise<void> | void;
}

export function EventCart({ onSubmitRequest }: EventCartProps) {
  const [open, setOpen] = useState(false);
  const items = useEventCartStore((state) => state.items);
  const removeItem = useEventCartStore((state) => state.removeItem);
  const clearCart = useEventCartStore((state) => state.clearCart);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.quotedPrice, 0), [items]);

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-30 h-12 rounded-full px-5 shadow-lg"
      >
        <ShoppingBag className="size-4" />
        Event Cart ({items.length})
      </Button>

      <Sheet open={open} onOpenChange={setOpen} title="Event Cart">
        <div className="flex h-full flex-col gap-4">
          <div className="space-y-3">
            <AnimatePresence>
              {items.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{item.vendorName}</p>
                      <p className="text-xs text-zinc-500">{item.serviceType}</p>
                      <p className="text-xs text-zinc-500">Date: {item.requestedDate}</p>
                      <p className="text-sm font-medium text-zinc-900">{formatCurrencyInr(item.quotedPrice)}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeItem(item.id)}>
                      <Trash2 className="size-4 text-rose-600" />
                    </Button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <Separator className="my-1" />

          <div className="mt-auto space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Estimated total</span>
              <span className="font-semibold">{formatCurrencyInr(total)}</span>
            </div>
            <Button
              disabled={items.length === 0}
              className="w-full"
              onClick={async () => {
                await onSubmitRequest();
                clearCart();
                setOpen(false);
              }}
            >
              Submit Request
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
