import {
  createPaymentIntent,
  createRefund,
  createTransfer,
  createConnectAccount,
  createAccountLink,
  retrieveConnectAccount,
  generateIdempotencyKey,
  PLATFORM_FEE_PERCENT,
} from "./stripe";
import type {
  PaymentGateway,
  CreateOrderParams,
  GatewayOrder,
  RefundParams,
  GatewayRefund,
  TransferParams,
  GatewayTransfer,
  VendorOnboardParams,
  VendorOnboardResult,
} from "./payment-gateway-types";

/**
 * Stripe implementation of PaymentGateway.
 * Thin adapter over existing stripe.ts functions.
 */
export class StripeGateway implements PaymentGateway {
  readonly type = "stripe" as const;

  async createOrder(params: CreateOrderParams): Promise<GatewayOrder> {
    const pi = await createPaymentIntent({
      amount: params.amountPaisa,
      currency: params.currency ?? "inr",
      vendorConnectAccountId: params.vendorId,
      customerEmail: params.customerEmail,
      metadata: {
        ...params.metadata,
        booking_id: params.bookingId,
        gross_amount_inr: String(Math.round(params.amountPaisa / 100)),
      },
      idempotencyKey: params.idempotencyKey,
    });

    return {
      orderId: pi.id,
      gateway: "stripe",
      amountPaisa: params.amountPaisa,
      currency: params.currency ?? "inr",
      clientSecret: pi.client_secret ?? undefined,
    };
  }

  async createRefund(params: RefundParams): Promise<GatewayRefund> {
    const refund = await createRefund({
      paymentIntentId: params.gatewayPaymentId,
      amount: params.amountPaisa,
      reason: "requested_by_customer",
      metadata: params.metadata,
      idempotencyKey: params.idempotencyKey,
    });

    return {
      refundId: refund.id,
      gateway: "stripe",
      amountPaisa: params.amountPaisa,
      status: refund.status === "succeeded" ? "processed" : "pending",
    };
  }

  async createTransfer(params: TransferParams): Promise<GatewayTransfer> {
    const transfer = await createTransfer({
      amount: params.amountPaisa,
      destination: params.vendorAccountId,
      sourceTransaction: params.sourceTransactionId,
      metadata: params.metadata,
      idempotencyKey: params.idempotencyKey,
    });

    return {
      transferId: transfer.id,
      gateway: "stripe",
      amountPaisa: params.amountPaisa,
      status: "pending",
    };
  }

  async onboardVendor(params: VendorOnboardParams): Promise<VendorOnboardResult> {
    const account = await createConnectAccount({
      email: params.email,
      businessName: params.businessName,
      businessType: params.businessType,
    });

    const accountLink = await createAccountLink(
      account.id,
      params.refreshUrl,
      params.returnUrl,
    );

    return {
      accountId: account.id,
      onboardingUrl: accountLink.url,
      isComplete: false,
    };
  }
}
