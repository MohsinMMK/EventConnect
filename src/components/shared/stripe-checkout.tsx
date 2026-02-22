"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""
);

interface StripeCheckoutProps {
  clientSecret: string;
  amountPaisa: number;
  onSuccess?: () => void;
  onFailure?: () => void;
}

function StripePaymentForm({
  amountPaisa,
  onSuccess,
  onFailure,
}: Omit<StripeCheckoutProps, "clientSecret">) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}${window.location.pathname}?payment_status=success`,
      },
    });

    if (error) {
      toast.error(error.message ?? "Payment failed");
      onFailure?.();
    } else {
      onSuccess?.();
    }

    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button type="submit" disabled={!stripe || loading} className="w-full">
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          `Pay ₹${(amountPaisa / 100).toLocaleString("en-IN")}`
        )}
      </Button>
    </form>
  );
}

export function StripeCheckout({
  clientSecret,
  amountPaisa,
  onSuccess,
  onFailure,
}: StripeCheckoutProps) {
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: { theme: "stripe" },
      }}
    >
      <StripePaymentForm
        amountPaisa={amountPaisa}
        onSuccess={onSuccess}
        onFailure={onFailure}
      />
    </Elements>
  );
}
