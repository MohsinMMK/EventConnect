import type { GatewayType, PaymentGateway } from "./payment-gateway-types";
import { StripeGateway } from "./stripe-gateway";

// Lazy-initialized singletons
let _stripeGateway: StripeGateway | null = null;
let _razorpayGateway: PaymentGateway | null = null;

/**
 * Get a payment gateway instance by type.
 */
export function getPaymentGateway(type: GatewayType): PaymentGateway {
  switch (type) {
    case "stripe":
      if (!_stripeGateway) {
        _stripeGateway = new StripeGateway();
      }
      return _stripeGateway;

    case "razorpay": {
      if (!_razorpayGateway) {
        const { RazorpayGateway } = require("./razorpay-gateway") as { RazorpayGateway: new () => PaymentGateway };
        _razorpayGateway = new RazorpayGateway();
      }
      return _razorpayGateway!;
    }

    default:
      throw new Error(`Unknown payment gateway: ${type}`);
  }
}

/**
 * Get the default payment gateway (Razorpay for India).
 */
export function getDefaultGateway(): PaymentGateway {
  return getPaymentGateway("razorpay");
}

/**
 * Get gateway type for a vendor based on their onboarding.
 * Vendors with Razorpay linked accounts use Razorpay, otherwise Stripe.
 */
export function resolveGatewayType(vendor: {
  razorpayLinkedAccountId?: string | null;
  stripeConnectAccountId?: string | null;
}): GatewayType {
  if (vendor.razorpayLinkedAccountId) return "razorpay";
  if (vendor.stripeConnectAccountId) return "stripe";
  return "razorpay"; // default
}
