import {
  createOrder,
  createRazorpayRefund,
  createRazorpayTransfer,
  createLinkedAccount,
} from "./razorpay";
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
 * Razorpay implementation of PaymentGateway.
 */
export class RazorpayGateway implements PaymentGateway {
  readonly type = "razorpay" as const;

  async createOrder(params: CreateOrderParams): Promise<GatewayOrder> {
    const order = await createOrder({
      amountPaisa: params.amountPaisa,
      currency: params.currency ?? "INR",
      receipt: params.bookingId,
      notes: {
        booking_id: params.bookingId,
        vendor_id: params.vendorId,
        ...(params.metadata ?? {}),
      },
    });

    return {
      orderId: order.id,
      gateway: "razorpay",
      amountPaisa: params.amountPaisa,
      currency: params.currency ?? "INR",
      checkoutData: {
        key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
        order_id: order.id,
      },
    };
  }

  async createRefund(params: RefundParams): Promise<GatewayRefund> {
    const refund = await createRazorpayRefund({
      paymentId: params.gatewayPaymentId,
      amountPaisa: params.amountPaisa,
      notes: params.metadata,
    });

    const refundData = refund as unknown as { id: string; status: string };

    return {
      refundId: refundData.id,
      gateway: "razorpay",
      amountPaisa: params.amountPaisa,
      status: refundData.status === "processed" ? "processed" : "pending",
    };
  }

  async createTransfer(params: TransferParams): Promise<GatewayTransfer> {
    const result = await createRazorpayTransfer({
      amountPaisa: params.amountPaisa,
      linkedAccountId: params.vendorAccountId,
      sourcePaymentId: params.sourceTransactionId,
      notes: params.metadata,
    });

    const transferData = result as unknown as { id?: string; items?: Array<{ id: string }> };
    const transferId = transferData.id ?? transferData.items?.[0]?.id ?? "unknown";

    return {
      transferId,
      gateway: "razorpay",
      amountPaisa: params.amountPaisa,
      status: "pending",
    };
  }

  async onboardVendor(params: VendorOnboardParams): Promise<VendorOnboardResult> {
    const account = await createLinkedAccount({
      email: params.email,
      businessName: params.businessName,
      businessType: params.businessType,
    });

    return {
      accountId: account.id,
      isComplete: false,
    };
  }
}
