# EventConnect API Contracts

**Service layer interfaces, server action signatures, edge functions, and webhook payloads for all phases.**

> Last updated: February 22, 2026
> Version: 1.2.0

---

## Table of Contents

1. [Contract Overview](#contract-overview)
2. [Service Layer Interfaces](#service-layer-interfaces)
3. [Server Action Signatures](#server-action-signatures)
4. [Edge Function Interfaces](#edge-function-interfaces)
5. [Webhook Payloads](#webhook-payloads)
6. [Database Event Contracts](#database-event-contracts)
7. [Cross-Phase Integration Points](#cross-phase-integration-points)

---

## Contract Overview

### Contract Hierarchy

```
┌─────────────────────────────────────────────────────────────┐
│                    API CONTRACT LAYER                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Service    │  │   Server     │  │    Edge      │      │
│  │   Layer      │  │   Actions    │  │  Functions   │      │
│  │              │  │              │  │              │      │
│  │ - Business   │  │ - Form       │  │ - Scheduled  │      │
│  │   logic      │  │   handling   │  │   jobs       │      │
│  │ - DB access  │  │ - Auth       │  │ - Webhooks   │      │
│  │ - Validation │  │ - Revalidate │  │ - External   │      │
│  │              │  │              │  │   APIs       │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                              │
│  All layers use shared types from:                          │
│  - src/types/domain.ts                                       │
│  - src/lib/supabase/types.ts                                 │
│  - src/lib/validation/schemas.ts                             │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Response Format Standard

All API contracts use the standard `Result<T>` pattern:

```typescript
// src/lib/types/api.ts

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };

// HTTP Status Code Mapping
const errorCodeToStatus: Record<string, number> = {
  "UNAUTHORIZED": 401,
  "FORBIDDEN": 403,
  "NOT_FOUND": 404,
  "VALIDATION_ERROR": 422,
  "CONFLICT": 409,
  "RATE_LIMITED": 429,
  "SERVER_ERROR": 500,
};
```

---

## Service Layer Interfaces

### Phase 1: Data Layer Services

```typescript
// src/services/vendors.ts

export interface VendorFilters {
  serviceType?: ServiceType;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  isVerified?: boolean;
  availableOn?: string; // ISO date
}

export interface VendorService {
  // Queries
  getById(id: string): Promise<Result<VendorProfile>>;
  getByUserId(userId: string): Promise<Result<VendorProfile>>;
  search(filters: VendorFilters): Promise<Result<VendorProfile[]>>;
  getAvailability(vendorId: string, month: string): Promise<Result<string[]>>;
  
  // Mutations
  create(input: CreateVendorInput): Promise<Result<VendorProfile>>;
  update(id: string, input: UpdateVendorInput): Promise<Result<VendorProfile>>;
  updateAvailability(id: string, blockedDates: string[]): Promise<Result<void>>;
  incrementUsedSlots(id: string): Promise<Result<void>>;
  
  // Phase 2+ integrations
  updateReliabilityScore(id: string, delta: number): Promise<Result<void>>;
  verify(id: string): Promise<Result<VendorProfile>>;
  suspend(id: string, reason: string): Promise<Result<VendorProfile>>;
}

// Input types
export interface CreateVendorInput {
  userId: string;
  businessName: string;
  businessType: ServiceType;
  description?: string;
  serviceAreas: string[];
  pricingMin: number;
  pricingMax: number;
  totalMonthlySlots: number;
}

export interface UpdateVendorInput {
  businessName?: string;
  description?: string;
  serviceAreas?: string[];
  pricingMin?: number;
  pricingMax?: number;
  totalMonthlySlots?: number;
}
```

```typescript
// src/services/events.ts

export interface EventService {
  // Queries
  getById(id: string): Promise<Result<EventEntity>>;
  getByCustomerId(customerId: string): Promise<Result<EventEntity[]>>;
  getWithBookings(id: string): Promise<Result<EventWithBookings>>;
  
  // Mutations
  create(input: CreateEventInput): Promise<Result<EventEntity>>;
  update(id: string, input: UpdateEventInput): Promise<Result<EventEntity>>;
  updateStatus(id: string, status: EventStatus): Promise<Result<EventEntity>>;
  delete(id: string): Promise<Result<void>>;
  
  // Calculated fields
  calculateTotalCost(eventId: string): Promise<Result<number>>;
}

export interface EventWithBookings extends EventEntity {
  bookings: BookingEntity[];
}
```

```typescript
// src/services/bookings.ts

export interface BookingService {
  // Queries
  getById(id: string): Promise<Result<BookingEntity>>;
  getByEventId(eventId: string): Promise<Result<BookingEntity[]>>;
  getByVendorId(vendorId: string): Promise<Result<BookingEntity[]>>;
  getByCustomerId(customerId: string): Promise<Result<BookingEntity[]>>;
  getPendingForVendor(vendorId: string): Promise<Result<BookingEntity[]>>;
  getRequiringAction(userId: string, role: Role): Promise<Result<BookingEntity[]>>;
  
  // Mutations - Core
  create(input: CreateBookingInput): Promise<Result<BookingEntity>>;
  update(id: string, input: UpdateBookingInput): Promise<Result<BookingEntity>>;
  
  // Mutations - Phase 2: State Machine
  requestBooking(input: BookingRequestInput): Promise<Result<BookingEntity>>;
  acceptBooking(id: string, vendorId: string): Promise<Result<BookingEntity>>;
  rejectBooking(id: string, vendorId: string, reason?: string): Promise<Result<BookingEntity>>;
  
  // Mutations - Phase 4: Payments
  markPaid(id: string, paymentIntentId: string): Promise<Result<BookingEntity>>;
  
  // Mutations - Cancellations
  customerCancel(id: string, reason: string): Promise<Result<BookingEntity>>;
  vendorCancel(id: string, reason: string): Promise<Result<BookingEntity>>;
  
  // Mutations - Phase 6: Admin
  escalateToDispute(id: string, reason: string): Promise<Result<BookingEntity>>;
  resolveDispute(
    id: string, 
    resolution: "COMPLETED" | "CUSTOMER_CANCELLED" | "VENDOR_CANCELLED",
    reason: string
  ): Promise<Result<BookingEntity>>;
  adminOverrideStatus(
    id: string,
    targetStatus: BookingStatus,
    reason: string,
    adminId: string
  ): Promise<Result<BookingEntity>>;
  
  // Domain operations
  checkAndExpire(): Promise<Result<number>>; // Returns count expired
  canTransition(from: BookingStatus, to: BookingStatus): boolean;
  getAllowedActions(booking: BookingEntity, userRole: Role): BookingAction[];
}

export interface CreateBookingInput {
  eventId: string;
  customerId: string;
  vendorId: string;
  serviceType: ServiceType;
  quotedPrice: number;
  expiresAt: string;
}

export interface UpdateBookingInput {
  quotedPrice?: number;
  finalPrice?: number;
  respondedAt?: string;
  cancellationReason?: string;
}

export type BookingAction = 
  | { type: "ACCEPT"; enabled: true }
  | { type: "REJECT"; enabled: true; reason?: string }
  | { type: "PAY"; enabled: true; amount: number }
  | { type: "CANCEL"; enabled: true; penalty?: number }
  | { type: "MESSAGE"; enabled: true }
  | { type: "DISPUTE"; enabled: true };
```

### Phase 4: Payment Services

```typescript
// src/services/payments.ts

export interface PaymentService {
  // Payment intents
  createPaymentIntent(
    bookingId: string,
    amount: number,
    customerId: string
  ): Promise<Result<PaymentIntentResult>>;
  
  getPaymentIntent(paymentIntentId: string): Promise<Result<Stripe.PaymentIntent>>;
  
  confirmPayment(
    bookingId: string,
    paymentIntentId: string
  ): Promise<Result<BookingEntity>>;
  
  // Refunds
  calculateRefund(bookingId: string): Promise<Result<RefundCalculation>>;
  
  processRefund(
    bookingId: string,
    amount: number,
    reason: string
  ): Promise<Result<RefundResult>>;
  
  // Payouts
  createVendorPayout(bookingId: string): Promise<Result<PayoutResult>>;
  
  // Platform fees
  calculatePlatformFee(amount: number): number;
  
  // Webhook handling
  handleWebhook(event: Stripe.Event): Promise<Result<void>>;
}

export interface PaymentIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  platformFee: number;
}

export interface RefundCalculation {
  bookingId: string;
  originalAmount: number;
  refundAmount: number;
  retainedAmount: number;
  refundPercent: number;
  tier: string;
  daysUntilEvent: number;
}

export interface RefundResult {
  refundId: string;
  stripeRefundId: string;
  amountRefunded: number;
  bookingStatus: BookingStatus;
}

export interface PayoutResult {
  payoutId: string;
  transferId: string;
  vendorId: string;
  grossAmount: number;
  platformFee: number;
  penaltyDeduction: number;
  netPayout: number;
  status: PayoutStatus;
}
```

```typescript
// src/services/ledger.ts

export interface LedgerService {
  // Recording
  recordPayment(bookingId: string, entry: PaymentEntry): Promise<Result<void>>;
  recordRefund(bookingId: string, entry: RefundEntry): Promise<Result<void>>;
  recordPayout(bookingId: string, entry: PayoutEntry): Promise<Result<void>>;
  recordPenalty(penaltyId: string, entry: PenaltyEntry): Promise<Result<void>>;
  
  // Queries
  getBalance(entityId: string, entityType: "customer" | "vendor" | "platform"): Promise<Result<number>>;
  getTransactions(filters: TransactionFilters): Promise<Result<LedgerEntry[]>>;
  getBookingTransactions(bookingId: string): Promise<Result<LedgerEntry[]>>;
  
  // Verification
  verifyBookingBalance(bookingId: string): Promise<Result<boolean>>;
  reconcileWithStripe(stripePayoutId: string): Promise<Result<void>>;
}

export interface LedgerEntry {
  id: string;
  bookingId: string;
  type: "PAYMENT" | "REFUND" | "PAYOUT" | "PENALTY" | "FEE";
  amount: number;
  currency: string;
  status: "PENDING" | "COMPLETED" | "FAILED";
  stripeReference?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
```

```typescript
// src/services/stripe.ts

export interface StripeService {
  // Connect
  createConnectAccount(vendorId: string, email: string): Promise<Result<ConnectAccount>>;
  getConnectAccount(accountId: string): Promise<Result<ConnectAccount>>;
  createAccountLink(accountId: string, type: "onboarding" | "update"): Promise<Result<string>>;
  
  // Payment intents
  createPaymentIntent(params: CreateIntentParams): Promise<Result<Stripe.PaymentIntent>>;
  retrievePaymentIntent(id: string): Promise<Result<Stripe.PaymentIntent>>;
  
  // Refunds
  createRefund(paymentIntentId: string, amount?: number): Promise<Result<Stripe.Refund>>;
  
  // Transfers
  createTransfer(params: CreateTransferParams): Promise<Result<Stripe.Transfer>>;
  
  // Webhooks
  constructEvent(payload: string, signature: string): Promise<Result<Stripe.Event>>;
}
```

### Phase 5: Messaging Service

```typescript
// src/services/messages.ts

export interface MessageService {
  // Queries
  getByBookingId(bookingId: string): Promise<Result<MessageEntity[]>>;
  getUnreadCount(userId: string): Promise<Result<number>>;
  
  // Mutations
  send(input: SendMessageInput): Promise<Result<MessageEntity>>;
  markAsRead(messageId: string): Promise<Result<void>>;
  markAllAsRead(bookingId: string, userId: string): Promise<Result<number>>;
  
  // Realtime
  subscribeToBooking(
    bookingId: string,
    callback: (message: MessageEntity) => void
  ): Promise<() => void>;
  
  // Privacy
  canRevealContact(bookingId: string): Promise<Result<boolean>>;
  getMaskedContact(bookingId: string, userRole: Role): Promise<Result<string>>;
}

export interface SendMessageInput {
  bookingId: string;
  senderId: string;
  content: string;
}

export interface MessageEntity {
  id: string;
  bookingId: string;
  senderId: string;
  senderRole: Role;
  content: string;
  isRead: boolean;
  createdAt: string;
}
```

### Phase 6: Admin Services

```typescript
// src/services/admin.ts

export interface AdminService {
  // Dashboard
  getOverview(): Promise<Result<AdminOverview>>;
  getPendingDisputes(): Promise<Result<DisputeCase[]>>;
  getRecentActivity(limit: number): Promise<Result<AdminActivity[]>>;
  
  // Disputes
  getDisputeDetails(bookingId: string): Promise<Result<DisputeDetails>>;
  resolveDispute(
    bookingId: string,
    resolution: DisputeResolution,
    adminNotes: string,
    adminId: string
  ): Promise<Result<BookingEntity>>;
  
  // Penalties
  waivePenalty(penaltyId: string, reason: string, adminId: string): Promise<Result<PenaltyEntity>>;
  adjustPenalty(penaltyId: string, newAmount: number, reason: string, adminId: string): Promise<Result<PenaltyEntity>>;
  
  // Vendor management
  verifyVendor(vendorId: string, adminId: string): Promise<Result<VendorProfile>>;
  suspendVendor(vendorId: string, reason: string, adminId: string): Promise<Result<VendorProfile>>;
  unsuspendVendor(vendorId: string, reason: string, adminId: string): Promise<Result<VendorProfile>>;
  
  // Refunds (Phase 4 integration)
  processPartialRefund(
    bookingId: string,
    amount: number,
    reason: string,
    adminId: string
  ): Promise<Result<RefundResult>>;
}

export interface AdminOverview {
  totalBookings: number;
  pendingRequests: number;
  activeDisputes: number;
  pendingPayouts: number;
  recentSignups: number;
}

export interface DisputeCase {
  bookingId: string;
  customerName: string;
  vendorName: string;
  disputedAt: string;
  reason: string;
  amount: number;
}

export interface DisputeResolution {
  outcome: "COMPLETED" | "CUSTOMER_CANCELLED" | "VENDOR_CANCELLED";
  refundAmount: number;
  penaltyAmount: number;
}
```

---

## Server Action Signatures

### Phase 1-2: Booking Actions

```typescript
// src/app/(customer)/actions/submit-request.ts
"use server";

export async function submitBookingRequest(
  formData: FormData
): Promise<Result<{ bookingIds: string[] }>>;

// Input schema (validated internally)
interface SubmitBookingRequestInput {
  eventId: string;
  items: Array<{
    vendorId: string;
    serviceType: ServiceType;
    quotedPrice: number;
    notes?: string;
  }>;
}
```

```typescript
// src/app/(customer)/actions/cancel-booking.ts
"use server";

export async function cancelBooking(
  formData: FormData
): Promise<Result<{ 
  bookingId: string; 
  refundAmount: number;
  status: BookingStatus;
}>>;

interface CancelBookingInput {
  bookingId: string;
  reason: string;
}
```

```typescript
// src/app/(vendor)/actions/respond-to-request.ts
"use server";

export async function acceptBookingRequest(
  formData: FormData
): Promise<Result<{ bookingId: string; status: BookingStatus }>>;

export async function rejectBookingRequest(
  formData: FormData
): Promise<Result<{ bookingId: string; status: BookingStatus }>>;

interface RespondToRequestInput {
  bookingId: string;
  action: "ACCEPT" | "REJECT";
  reason?: string; // Required for reject
}
```

```typescript
// src/app/(vendor)/actions/cancel-accepted.ts
"use server";

export async function cancelAcceptedBooking(
  formData: FormData
): Promise<Result<{
  bookingId: string;
  status: BookingStatus;
  penaltyAmount: number;
}>>;

interface CancelAcceptedInput {
  bookingId: string;
  reason: string;
}
```

### Phase 3: Auth Actions

```typescript
// src/app/(auth)/actions.ts
"use server";

export interface AuthResult {
  success: boolean;
  error?: string;
  message?: string;
  role?: string;                  // Returned by signIn: "CUSTOMER" | "VENDOR" | "ADMIN"
  onboardingCompleted?: boolean;  // Returned by signIn: vendor onboarding status
}

export async function signIn(
  email: string,
  password: string
): Promise<AuthResult>;
// Returns role + onboardingCompleted for post-login redirect:
//   VENDOR + onboardingCompleted → /vendor/dashboard
//   VENDOR + !onboardingCompleted → /vendor/onboarding
//   ADMIN → /admin/dashboard
//   CUSTOMER → /explore

export async function signUp(
  email: string,
  password: string,
  fullName: string,
  phone: string,
  role: "CUSTOMER" | "VENDOR"
): Promise<AuthResult>;
// Creates auth user, public.users row, and vendor_profiles row (for VENDOR role)
// Note: admin cleanup on profile failure removed (anon key cannot call auth.admin)

export async function signOut(): Promise<AuthResult>;

export async function resetPassword(email: string): Promise<AuthResult>;

export async function updatePassword(password: string): Promise<AuthResult>;

export async function getCurrentUser(): Promise<{
  id: string;
  email?: string;
  profile: {
    role: string;
    onboarding_completed: boolean;
    phone_verified: boolean;
    // ... other user fields
  };
} | null>;

// Phone verification
export async function sendPhoneOTP(phone: string): Promise<AuthResult>;
export async function verifyPhoneOTP(phone: string, token: string): Promise<AuthResult>;
```

```typescript
// src/app/auth/callback/route.ts
// Auth callback handler for Supabase email confirmation and password reset flows

export async function GET(request: Request): Promise<Response>;
// Expects: ?code=<supabase_auth_code>&next=<redirect_path>
// Exchanges code for session via supabase.auth.exchangeCodeForSession(code)
// On success: redirects to `next` param (defaults to "/")
// On failure: redirects to /login?error=auth_callback_failed
```

```typescript
// src/app/(vendor)/actions/stripe-connect.ts
"use server";

export interface ConnectOnboardingResult {
  success: boolean;
  accountId?: string;
  onboardingUrl?: string;
  isOnboardingComplete?: boolean;
  error?: string;
}

export async function initiateConnectOnboarding(input: {
  email: string;           // Must be real user email (fetched via getCurrentUser)
  businessName: string;
  businessType: "individual" | "company";
  refreshUrl: string;
  returnUrl: string;
}): Promise<ConnectOnboardingResult>;
// Uses requireVendor() for auth, then getVendorByUserId() for vendor profile
// Checks existing stripe_connect_account_id before creating new account

export async function getConnectOnboardingStatus(
  userId: string
): Promise<{ success: boolean; isOnboardingComplete: boolean; error?: string }>;

export async function refreshConnectLink(
  userId: string,
  refreshUrl: string,
  returnUrl: string
): Promise<ConnectOnboardingResult>;
```

```typescript
// src/app/vendor/onboarding/actions.ts
"use server";

export async function updateVendorOnboarding(data: {
  businessName: string;
  businessType: string;
  description: string;
  serviceAreas: string[];
  pricingMin: number;
  pricingMax: number;
  totalMonthlySlots: number;
  slaAccepted: boolean;
}): Promise<{ success: boolean; error?: string }>;

export async function getOnboardingStatus(): Promise<{
  completed: boolean;
  error?: string;
}>;

export async function uploadKYCFile(
  file: File,
  type: "government_id" | "business_registration"
): Promise<{ success: boolean; url?: string; error?: string }>;
// Called during handleSubmit before updateVendorOnboarding
// Uploads to Supabase Storage vendor-kyc bucket
// Stores reference URL in vendor_profiles
```

### Phase 4: Payment Actions (Implemented)

```typescript
// src/app/(customer)/actions/create-payment-order.ts
"use server";

export async function createPaymentOrder(input: {
  bookingId: string; // UUID
}): Promise<{
  success: boolean;
  gateway?: "razorpay" | "stripe";
  orderId?: string;       // Razorpay order_id or Stripe PI ID
  amountPaisa?: number;
  currency?: string;
  clientSecret?: string;  // Stripe only
  checkoutData?: {        // Razorpay only
    key_id: string;
    order_id: string;
  };
  error?: string;
}>;
// Resolves vendor's gateway, creates order/PI, stores gateway info on booking

// src/app/(customer)/actions/verify-payment.ts
"use server";

export async function verifyRazorpayPayment(input: {
  bookingId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ success: boolean; paymentId?: string; error?: string }>;
// Verifies HMAC-SHA256 signature; actual processing via webhook

// src/app/(customer)/actions/cancel-booking.ts (enhanced)
"use server";

export async function cancelBookingAsCustomer(input: {
  bookingId: string;
  reason: string;
}): Promise<{
  success: boolean;
  booking?: BookingEntity;
  refund?: {
    refundAmount: number;
    refundPercent: number;     // 100 | 50 | 25 | 0
    retainedAmount: number;
    gatewayRefundId?: string;
  };
  penalty?: { amount: number };
  error?: string;
}>;
// Calculates refund per spec tiers (24h/48h), processes gateway refund, records penalty

// src/app/(vendor)/actions/razorpay-onboard.ts
"use server";

export async function initiateRazorpayOnboarding(input: {
  businessName: string;
  businessType: "individual" | "company";
}): Promise<{
  success: boolean;
  accountId?: string;
  isComplete?: boolean;
  error?: string;
}>;
// Creates Razorpay Route linked account, stores ID on vendor_profiles
```

### Phase 4: Payment Gateway Abstraction

```typescript
// src/services/payment-gateway-types.ts

export type GatewayType = "razorpay" | "stripe";

export interface PaymentGateway {
  readonly type: GatewayType;
  createOrder(params: CreateOrderParams): Promise<GatewayOrder>;
  createRefund(params: RefundParams): Promise<GatewayRefund>;
  createTransfer(params: TransferParams): Promise<GatewayTransfer>;
  onboardVendor(params: VendorOnboardParams): Promise<VendorOnboardResult>;
}

// src/services/gateway-factory.ts
export function getPaymentGateway(type: GatewayType): PaymentGateway;
export function getDefaultGateway(): PaymentGateway; // returns Razorpay
export function resolveGatewayType(vendor: {
  razorpayLinkedAccountId?: string | null;
  stripeConnectAccountId?: string | null;
}): GatewayType;

// src/services/payment-orchestrator.ts
export async function processPaymentSuccess(params: {
  bookingId: string;
  gatewayPaymentId: string;
  gateway: GatewayType;
  grossAmountPaisa: number;
  vendorAccountId: string;
  sourceTransactionId?: string;
}): Promise<void>;
// Shared handler called by both Stripe and Razorpay webhooks
```

### Phase 4: Webhook Contracts

```typescript
// POST /api/webhooks/razorpay
// Headers: { "x-razorpay-signature": string }
// Events handled: payment.captured, payment.failed, refund.processed
// All handlers are idempotent

// POST /api/webhooks/stripe (updated)
// Now delegates payment_intent.succeeded to processPaymentSuccess()
// Other events unchanged
```

### Phase 6: Admin Actions

```typescript
// src/app/(admin)/actions/resolve-dispute.ts
"use server";

export async function resolveDispute(
  formData: FormData
): Promise<Result<{
  bookingId: string;
  resolution: BookingStatus;
  refundProcessed: boolean;
  refundAmount: number;
}>>;

interface ResolveDisputeInput {
  bookingId: string;
  resolution: "COMPLETED" | "CUSTOMER_CANCELLED" | "VENDOR_CANCELLED";
  refundAmount: number;
  adminNotes: string;
}
```

```typescript
// src/app/(admin)/actions/waive-penalty.ts
"use server";

export async function waivePenalty(
  formData: FormData
): Promise<Result<{ penaltyId: string; status: PenaltyStatus }>>;

interface WaivePenaltyInput {
  penaltyId: string;
  reason: string;
}
```

```typescript
// src/app/(admin)/actions/suspend-vendor.ts
"use server";

export async function suspendVendor(
  formData: FormData
): Promise<Result<{ vendorId: string; suspended: boolean }>>;

export async function unsuspendVendor(
  formData: FormData
): Promise<Result<{ vendorId: string; suspended: boolean }>>;

interface SuspendVendorInput {
  vendorId: string;
  reason: string;
}
```

---

## Edge Function Interfaces

### Booking Expiry Cron

```typescript
// supabase/functions/booking-expiry/index.ts

// Triggered by: Supabase Cron every 5 minutes
// Input: None (reads from database)
// Output: Expiry results

interface ExpiryJobInput {
  batchSize?: number; // Default: 100
}

interface ExpiryJobOutput {
  processed: number;
  expired: number;
  failed: number;
  errors: Array<{
    bookingId: string;
    error: string;
  }>;
}

// HTTP endpoint for manual trigger
POST /functions/v1/booking-expiry
Body: ExpiryJobInput
Response: ExpiryJobOutput
```

### Stripe Webhook Handler

```typescript
// supabase/functions/stripe-webhook/index.ts

// Triggered by: Stripe webhook events
// Input: Stripe Event JSON
// Output: Acknowledgment

interface StripeWebhookInput {
  // Raw Stripe event payload
}

interface StripeWebhookOutput {
  received: boolean;
  processed: boolean;
  error?: string;
}

// HTTP endpoint
POST /functions/v1/stripe-webhook
Headers: {
  "stripe-signature": string;
}
Body: Stripe.Event
Response: StripeWebhookOutput
```

### Notification Dispatcher

```typescript
// supabase/functions/notify/index.ts

// Triggered by: Database webhooks on status changes
// Input: Notification payload
// Output: Dispatch results

interface NotifyInput {
  bookingId: string;
  eventType: "BOOKING_REQUESTED" | "BOOKING_ACCEPTED" | "BOOKING_PAID" | 
             "BOOKING_CANCELLED" | "MESSAGE_RECEIVED";
  recipientId: string;
  recipientRole: Role;
  metadata: Record<string, unknown>;
}

interface NotifyOutput {
  dispatched: boolean;
  channels: ("push" | "email" | "sms")[];
  error?: string;
}

// HTTP endpoint
POST /functions/v1/notify
Body: NotifyInput
Response: NotifyOutput
```

---

## Webhook Payloads

### Stripe Webhook Events

```typescript
// payment_intent.succeeded
interface PaymentIntentSucceededEvent {
  id: string;
  object: "event";
  type: "payment_intent.succeeded";
  data: {
    object: {
      id: string;
      amount: number;
      application_fee_amount: number;
      transfer_data?: {
        destination: string;
      };
      metadata: {
        bookingId: string;
        customerId: string;
      };
      status: "succeeded";
    };
  };
}

// payment_intent.payment_failed
interface PaymentIntentFailedEvent {
  id: string;
  object: "event";
  type: "payment_intent.payment_failed";
  data: {
    object: {
      id: string;
      last_payment_error?: {
        message: string;
        code: string;
      };
      metadata: {
        bookingId: string;
      };
      status: "requires_payment_method";
    };
  };
}

// refund.created
interface RefundCreatedEvent {
  id: string;
  object: "event";
  type: "charge.refunded";
  data: {
    object: {
      id: string;
      payment_intent: string;
      amount_refunded: number;
      metadata: {
        bookingId: string;
      };
    };
  };
}

// transfer.paid (payout to vendor)
interface TransferPaidEvent {
  id: string;
  object: "event";
  type: "transfer.paid";
  data: {
    object: {
      id: string;
      amount: number;
      destination: string;
      metadata: {
        bookingId: string;
        vendorId: string;
      };
    };
  };
}
```

### Supabase Realtime Events

```typescript
// Database change payload (bookings table)
interface BookingChangeEvent {
  schema: "public";
  table: "bookings";
  commit_timestamp: string;
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: {
    id: string;
    status: BookingStatus;
    // ... other fields
  };
  old: {
    id: string;
    status: BookingStatus;
    // ... other fields
  };
  errors: null | string[];
}

// Database change payload (messages table)
interface MessageChangeEvent {
  schema: "public";
  table: "messages";
  commit_timestamp: string;
  eventType: "INSERT";
  new: {
    id: string;
    booking_id: string;
    sender_id: string;
    content: string;
    created_at: string;
  };
}
```

---

## Database Event Contracts

### Trigger-Based Events

```sql
-- Booking status change trigger
-- Emits: Booking status change notification
CREATE OR REPLACE FUNCTION notify_booking_change()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_notify(
    'booking_changes',
    json_build_object(
      'bookingId', NEW.id,
      'oldStatus', OLD.status,
      'newStatus', NEW.status,
      'timestamp', NOW()
    )::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Message insert trigger
-- Emits: New message notification
CREATE OR REPLACE FUNCTION notify_new_message()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_notify(
    'new_messages',
    json_build_object(
      'messageId', NEW.id,
      'bookingId', NEW.booking_id,
      'senderId', NEW.sender_id,
      'timestamp', NEW.created_at
    )::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## Cross-Phase Integration Points

### Phase 2 ↔ Phase 4: Booking Status → Payment

```typescript
// When booking transitions to ACCEPTED
// Phase 4 PaymentService responds:

interface BookingToPaymentTrigger {
  bookingId: string;
  trigger: "BOOKING_ACCEPTED";
  data: {
    customerId: string;
    vendorId: string;
    finalPrice: number;
  };
}

// Response: Payment intent created
interface PaymentTriggerResponse {
  paymentIntentId: string;
  clientSecret: string;
  platformFee: number;
  vendorPayout: number;
}

// When payment succeeds
// Phase 4 triggers Phase 2 state machine:

interface PaymentToBookingTrigger {
  bookingId: string;
  trigger: "PAYMENT_SUCCEEDED";
  data: {
    paymentIntentId: string;
    amount: number;
    platformFee: number;
  };
}

// Response: Booking marked PAID
interface PaymentSuccessResponse {
  bookingId: string;
  status: "PAID";
  paidAt: string;
}
```

### Phase 2 ↔ Phase 5: Booking Status → Realtime

```typescript
// When booking status changes
// Phase 2 emits event consumed by Phase 5:

interface BookingStatusChangeEvent {
  bookingId: string;
  previousStatus: BookingStatus;
  newStatus: BookingStatus;
  timestamp: string;
  actorId: string;
  actorRole: Role;
  
  // Phase 5 uses this to:
  // 1. Send notification to participants
  // 2. Update UI in real-time
  // 3. Trigger contact reveal if PAID
}
```

### Phase 4 ↔ Phase 6: Payment Dispute → Admin

```typescript
// When customer escalates to dispute
// Phase 2 (state machine) triggers:

interface DisputeEscalationEvent {
  bookingId: string;
  customerId: string;
  vendorId: string;
  reason: string;
  disputedAt: string;
  amount: number;
}

// Phase 6 AdminService processes and may trigger Phase 4:

interface DisputeResolutionWithRefund {
  bookingId: string;
  resolution: "CUSTOMER_CANCELLED" | "VENDOR_CANCELLED";
  refundAmount: number; // 0 to full amount
  adminNotes: string;
  resolvedAt: string;
}

// Phase 4 processes refund and confirms
interface RefundConfirmation {
  bookingId: string;
  refundId: string;
  stripeRefundId: string;
  amountRefunded: number;
  status: "processed";
}
```

---

## Contract Versioning

### Version Strategy

```typescript
// API versions are embedded in service interfaces
// Breaking changes bump major version

// src/services/vendors-v2.ts (future breaking change)
export interface VendorServiceV2 {
  // ... new interface
}

// Services are injected by version
export function createVendorService(version: "v1" | "v2"): VendorService {
  // Factory returns appropriate implementation
}
```

### Deprecation Protocol

1. Mark interface as `@deprecated` with replacement
2. Support both versions for 2 sprints
3. Migrate all consumers
4. Remove old version

---

## Document Maintenance

- **Update this document** when:
  - Service interfaces change
  - New server actions added
  - Edge functions modified
  - Webhook payloads updated

- **Review cycle**: Before each phase completion

- **Breaking changes**: Require migration guide and consumer notification
