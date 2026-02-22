/**
 * Payment Gateway Abstraction Types
 * Provides a gateway-agnostic interface for payment operations.
 */

export type GatewayType = "razorpay" | "stripe";

export interface CreateOrderParams {
  /** Amount in paisa (smallest currency unit) */
  amountPaisa: number;
  currency?: string;
  bookingId: string;
  vendorId: string;
  customerEmail?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}

export interface GatewayOrder {
  /** Gateway-specific order/payment-intent ID */
  orderId: string;
  /** Gateway type that created this order */
  gateway: GatewayType;
  /** Amount in paisa */
  amountPaisa: number;
  currency: string;
  /** Client secret or key needed for frontend checkout */
  clientSecret?: string;
  /** Additional data needed by frontend (e.g. Razorpay key_id) */
  checkoutData?: Record<string, string>;
}

export interface RefundParams {
  /** Gateway-specific payment ID (PI for Stripe, payment_id for Razorpay) */
  gatewayPaymentId: string;
  /** Refund amount in paisa */
  amountPaisa: number;
  reason?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}

export interface GatewayRefund {
  refundId: string;
  gateway: GatewayType;
  amountPaisa: number;
  status: "pending" | "processed" | "failed";
}

export interface TransferParams {
  /** Amount in paisa to transfer to vendor */
  amountPaisa: number;
  /** Gateway-specific vendor account ID */
  vendorAccountId: string;
  /** Source transaction ID (charge ID for Stripe) */
  sourceTransactionId?: string;
  metadata?: Record<string, string>;
  idempotencyKey: string;
}

export interface GatewayTransfer {
  transferId: string;
  gateway: GatewayType;
  amountPaisa: number;
  status: string;
}

export interface VendorOnboardParams {
  email: string;
  businessName: string;
  businessType: "individual" | "company";
  /** URL to redirect back to after onboarding */
  returnUrl: string;
  refreshUrl: string;
}

export interface VendorOnboardResult {
  /** Gateway-specific account ID */
  accountId: string;
  /** URL to redirect vendor to for onboarding */
  onboardingUrl?: string;
  /** Whether onboarding is already complete */
  isComplete: boolean;
}

/**
 * Gateway-agnostic payment interface.
 * Both Stripe and Razorpay implement this.
 */
export interface PaymentGateway {
  readonly type: GatewayType;

  /** Create a payment order/intent */
  createOrder(params: CreateOrderParams): Promise<GatewayOrder>;

  /** Refund a payment */
  createRefund(params: RefundParams): Promise<GatewayRefund>;

  /** Transfer funds to vendor account */
  createTransfer(params: TransferParams): Promise<GatewayTransfer>;

  /** Onboard a vendor for payouts */
  onboardVendor(params: VendorOnboardParams): Promise<VendorOnboardResult>;
}
