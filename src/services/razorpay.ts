import Razorpay from "razorpay";
import crypto from "crypto";

// Lazy initialization (same pattern as stripe.ts)
let _razorpay: Razorpay | null = null;

function getRazorpay(): Razorpay {
  if (_razorpay) return _razorpay;

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET");
  }

  _razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return _razorpay;
}

// Proxy for lazy access (matches stripe.ts pattern)
export const razorpay = new Proxy({} as Razorpay, {
  get(_, prop: string | symbol) {
    const client = getRazorpay();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});

/**
 * Create a Razorpay order
 */
export async function createOrder(params: {
  amountPaisa: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const order = await razorpay.orders.create({
    amount: params.amountPaisa,
    currency: params.currency ?? "INR",
    receipt: params.receipt,
    notes: params.notes ?? {},
  });

  return order;
}

/**
 * Verify Razorpay payment signature (HMAC-SHA256)
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new Error("Missing RAZORPAY_KEY_SECRET");

  const body = `${params.orderId}|${params.paymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return expectedSignature === params.signature;
}

/**
 * Create a refund via Razorpay
 */
export async function createRazorpayRefund(params: {
  paymentId: string;
  amountPaisa: number;
  notes?: Record<string, string>;
}) {
  const refund = await razorpay.payments.refund(params.paymentId, {
    amount: params.amountPaisa,
    notes: params.notes ?? {},
  });

  return refund;
}

/**
 * Create a transfer via Razorpay Route API
 */
export async function createRazorpayTransfer(params: {
  amountPaisa: number;
  linkedAccountId: string;
  sourcePaymentId?: string;
  notes?: Record<string, string>;
}) {
  // Route transfers are created on a payment
  if (params.sourcePaymentId) {
    const transfers = await (razorpay.payments as unknown as {
      transfer: (paymentId: string, params: Record<string, unknown>) => Promise<unknown>;
    }).transfer(params.sourcePaymentId, {
      transfers: [
        {
          account: params.linkedAccountId,
          amount: params.amountPaisa,
          currency: "INR",
          notes: params.notes ?? {},
        },
      ],
    });
    return transfers;
  }

  // Direct transfer (no source payment)
  const transfer = await (razorpay as unknown as {
    transfers: { create: (params: Record<string, unknown>) => Promise<unknown> };
  }).transfers.create({
    account: params.linkedAccountId,
    amount: params.amountPaisa,
    currency: "INR",
    notes: params.notes ?? {},
  });

  return transfer;
}

/**
 * Create a Razorpay Route linked account for vendor payouts
 */
export async function createLinkedAccount(params: {
  email: string;
  businessName: string;
  businessType: "individual" | "company";
}) {
  const account = await (razorpay as unknown as {
    accounts: { create: (params: Record<string, unknown>) => Promise<{ id: string }> };
  }).accounts.create({
    email: params.email,
    type: "route",
    legal_business_name: params.businessName,
    business_type: params.businessType === "individual" ? "individual" : "partnership",
    legal_info: {
      pan: "", // Will be collected during KYC
    },
  });

  return account;
}

/**
 * Fetch a linked account
 */
export async function fetchLinkedAccount(accountId: string) {
  const account = await (razorpay as unknown as {
    accounts: { fetch: (id: string) => Promise<{ id: string; status: string }> };
  }).accounts.fetch(accountId);

  return account;
}

/**
 * Verify webhook signature from Razorpay
 */
export function verifyWebhookSignature(
  body: string,
  signature: string,
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new Error("Missing RAZORPAY_WEBHOOK_SECRET");

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return expectedSignature === signature;
}
