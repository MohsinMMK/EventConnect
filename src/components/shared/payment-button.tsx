"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { createPaymentOrder } from "@/app/(customer)/actions/create-payment-order";
import { RazorpayCheckout } from "./razorpay-checkout";
import { StripeCheckout } from "./stripe-checkout";

interface PaymentButtonProps {
  bookingId: string;
  amount: number; // in paisa
  onPaymentComplete?: () => void;
  className?: string;
}

type OrderState = {
  gateway: "razorpay" | "stripe";
  orderId: string;
  amountPaisa: number;
  currency: string;
  clientSecret?: string;
  checkoutData?: Record<string, string>;
};

export function PaymentButton({
  bookingId,
  amount,
  onPaymentComplete,
  className,
}: PaymentButtonProps) {
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<OrderState | null>(null);

  const handleInitiate = async () => {
    setLoading(true);
    try {
      const result = await createPaymentOrder({ bookingId });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create payment order");
        return;
      }

      setOrder({
        gateway: result.gateway!,
        orderId: result.orderId!,
        amountPaisa: result.amountPaisa!,
        currency: result.currency!,
        clientSecret: result.clientSecret ?? undefined,
        checkoutData: result.checkoutData ?? undefined,
      });
    } catch {
      toast.error("Failed to initiate payment");
    } finally {
      setLoading(false);
    }
  };

  // Razorpay checkout
  if (order?.gateway === "razorpay" && order.checkoutData) {
    return (
      <RazorpayCheckout
        bookingId={bookingId}
        orderId={order.checkoutData.order_id}
        amountPaisa={order.amountPaisa}
        currency={order.currency}
        keyId={order.checkoutData.key_id}
        onSuccess={onPaymentComplete}
        onFailure={() => setOrder(null)}
      />
    );
  }

  // Stripe checkout
  if (order?.gateway === "stripe" && order.clientSecret) {
    return (
      <StripeCheckout
        clientSecret={order.clientSecret}
        amountPaisa={order.amountPaisa}
        onSuccess={onPaymentComplete}
        onFailure={() => setOrder(null)}
      />
    );
  }

  // Initial pay button
  return (
    <Button
      onClick={handleInitiate}
      disabled={loading}
      className={className}
    >
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Processing...
        </>
      ) : (
        <>
          <CreditCard className="mr-2 h-4 w-4" />
          Pay {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount / 100)}
        </>
      )}
    </Button>
  );
}
