import Stripe from "stripe";
import { getPublicEnv } from "@/lib/env";

// Lazy initialization of Stripe client to avoid build-time errors
let _stripe: Stripe | null = null;

function getStripe(): Stripe {
  if (_stripe) return _stripe;
  
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY environment variable");
  }
  
  _stripe = new Stripe(secretKey, {
    apiVersion: "2026-01-28.clover",
    typescript: true,
  });
  
  return _stripe;
}

// Export for backwards compatibility - lazily accessed
export const stripe = new Proxy({} as Stripe, {
  get(_, prop: string | symbol) {
    const client = getStripe();
    const value = ((client as unknown) as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});

// Platform fee percentage (default 12%)
export const PLATFORM_FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT ?? 12);

// Vendor cancellation penalty percentage (default 15%)
export const VENDOR_PENALTY_PERCENT = Number(process.env.VENDOR_CANCELLATION_PENALTY_PERCENT ?? 15);

// Maximum vendor debt in INR (default 50000)
export const MAX_VENDOR_DEBT_INR = Number(process.env.MAX_VENDOR_DEBT_INR ?? 50000);

/**
 * Create a Stripe Connect account for a vendor
 */
export async function createConnectAccount(params: {
  email: string;
  businessName: string;
  businessType: "individual" | "company";
  country?: string;
}) {
  const account = await stripe.accounts.create({
    type: "express",
    email: params.email,
    business_type: params.businessType,
    business_profile: {
      name: params.businessName,
    },
    capabilities: {
      transfers: { requested: true },
    },
    country: params.country ?? "IN",
  });

  return account;
}

/**
 * Create an account link for onboarding
 */
export async function createAccountLink(accountId: string, refreshUrl: string, returnUrl: string) {
  const accountLink = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: refreshUrl,
    return_url: returnUrl,
    type: "account_onboarding",
  });

  return accountLink;
}

/**
 * Retrieve a Connect account
 */
export async function retrieveConnectAccount(accountId: string) {
  return await stripe.accounts.retrieve(accountId);
}

/**
 * Create a PaymentIntent with split payment for marketplace
 * - application_fee_amount goes to platform
 * - transfer_data.destination sends remainder to vendor
 */
export async function createPaymentIntent(params: {
  amount: number; // in smallest currency unit (paisa for INR)
  currency?: string;
  vendorConnectAccountId: string;
  customerEmail?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}) {
  const { amount, currency = "inr", vendorConnectAccountId, customerEmail, metadata, idempotencyKey } = params;

  // Calculate platform fee (12%)
  const platformFee = Math.round((amount * PLATFORM_FEE_PERCENT) / 100);

  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount,
      currency,
      automatic_payment_methods: { enabled: true },
      application_fee_amount: platformFee,
      transfer_data: {
        destination: vendorConnectAccountId,
      },
      receipt_email: customerEmail,
      metadata: {
        ...metadata,
        platform_fee_percent: String(PLATFORM_FEE_PERCENT),
        platform_fee_amount: String(platformFee),
      },
    },
    {
      idempotencyKey,
    }
  );

  return paymentIntent;
}

/**
 * Confirm a PaymentIntent
 */
export async function confirmPaymentIntent(paymentIntentId: string, paymentMethodId?: string) {
  const params: Stripe.PaymentIntentConfirmParams = {};
  
  if (paymentMethodId) {
    params.payment_method = paymentMethodId;
  }

  return await stripe.paymentIntents.confirm(paymentIntentId, params);
}

/**
 * Retrieve a PaymentIntent
 */
export async function retrievePaymentIntent(paymentIntentId: string) {
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

/**
 * Cancel a PaymentIntent
 */
export async function cancelPaymentIntent(paymentIntentId: string) {
  return await stripe.paymentIntents.cancel(paymentIntentId);
}

/**
 * Create a refund for a payment
 */
export async function createRefund(params: {
  paymentIntentId: string;
  amount?: number; // partial refund amount (optional, for full refund omit)
  reason?: "duplicate" | "fraudulent" | "requested_by_customer";
  metadata?: Record<string, string>;
  idempotencyKey: string;
}) {
  const { paymentIntentId, amount, reason, metadata, idempotencyKey } = params;

  const refundParams: Stripe.RefundCreateParams = {
    payment_intent: paymentIntentId,
    reason,
    metadata,
  };

  if (amount !== undefined) {
    refundParams.amount = amount;
  }

  const refund = await stripe.refunds.create(refundParams, {
    idempotencyKey,
  });

  return refund;
}

/**
 * Create a transfer to a Connect account (for net payout after penalties)
 */
export async function createTransfer(params: {
  amount: number;
  destination: string;
  sourceTransaction?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}) {
  const { amount, destination, sourceTransaction, metadata, idempotencyKey } = params;

  const transferParams: Stripe.TransferCreateParams = {
    amount,
    currency: "inr",
    destination,
    metadata,
  };

  if (sourceTransaction) {
    transferParams.source_transaction = sourceTransaction;
  }

  const transfer = await stripe.transfers.create(transferParams, {
    idempotencyKey,
  });

  return transfer;
}

/**
 * Create a transfer reversal (for recovering penalties from vendor payouts)
 */
export async function createTransferReversal(params: {
  transferId: string;
  amount?: number;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}) {
  const { transferId, amount, metadata, idempotencyKey } = params;

  const reversalParams: { amount?: number; metadata?: Record<string, string> } = {
    amount,
    metadata,
  };

  const reversal = await stripe.transfers.createReversal(transferId, reversalParams, {
    idempotencyKey,
  });

  return reversal;
}

/**
 * Retrieve a transfer
 */
export async function retrieveTransfer(transferId: string) {
  return await stripe.transfers.retrieve(transferId);
}

/**
 * Construct webhook event from payload
 */
export function constructWebhookEvent(payload: string | Buffer, signature: string, webhookSecret: string) {
  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}

/**
 * Generate a unique idempotency key
 */
export function generateIdempotencyKey(prefix: string, ...parts: string[]): string {
  return `${prefix}_${parts.join("_")}_${Date.now()}`;
}

/**
 * Convert INR amount to smallest unit (paisa)
 * 1 INR = 100 paisa
 */
export function toSmallestCurrencyUnit(amountInr: number): number {
  return Math.round(amountInr * 100);
}

/**
 * Convert from smallest unit (paisa) to INR
 */
export function fromSmallestCurrencyUnit(amountPaisa: number): number {
  return Math.round(amountPaisa) / 100;
}
