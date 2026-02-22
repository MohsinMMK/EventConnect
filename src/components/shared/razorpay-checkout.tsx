"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { verifyRazorpayPayment } from "@/app/(customer)/actions/verify-payment";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: () => void) => void;
    };
  }
}

interface RazorpayCheckoutProps {
  bookingId: string;
  orderId: string;
  amountPaisa: number;
  currency: string;
  keyId: string;
  customerEmail?: string;
  onSuccess?: () => void;
  onFailure?: () => void;
}

export function RazorpayCheckout({
  bookingId,
  orderId,
  amountPaisa,
  currency,
  keyId,
  customerEmail,
  onSuccess,
  onFailure,
}: RazorpayCheckoutProps) {
  const [loading, setLoading] = useState(false);

  const loadScript = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }, []);

  const handlePayment = async () => {
    setLoading(true);

    const loaded = await loadScript();
    if (!loaded) {
      toast.error("Failed to load payment gateway");
      setLoading(false);
      return;
    }

    const options = {
      key: keyId,
      amount: amountPaisa,
      currency,
      order_id: orderId,
      name: "EventConnect",
      description: `Payment for booking`,
      prefill: {
        email: customerEmail ?? "",
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        // Verify payment signature
        const result = await verifyRazorpayPayment({
          bookingId,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });

        if (result.success) {
          toast.success("Payment successful! Your booking is confirmed.");
          onSuccess?.();
        } else {
          toast.error(result.error ?? "Payment verification failed");
          onFailure?.();
        }
        setLoading(false);
      },
      modal: {
        ondismiss: () => {
          setLoading(false);
        },
      },
      theme: {
        color: "#0ea5e9",
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", () => {
      toast.error("Payment failed. Please try again.");
      onFailure?.();
      setLoading(false);
    });
    rzp.open();
  };

  return (
    <Button onClick={handlePayment} disabled={loading} className="w-full">
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Processing...
        </>
      ) : (
        `Pay ₹${(amountPaisa / 100).toLocaleString("en-IN")}`
      )}
    </Button>
  );
}
