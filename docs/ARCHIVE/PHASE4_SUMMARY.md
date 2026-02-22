# Phase 4 Implementation Summary: Payments, Ledger, and Refund Orchestration

## Overview
This document summarizes the implementation of Phase 4, which adds full Stripe Connect marketplace payment flow to EventConnect, including penalty tracking, refund processing, and ledger reconciliation.

## Files Created/Modified

### Core Services

#### 1. `src/services/stripe.ts` (NEW)
Stripe SDK integration with:
- `createConnectAccount()` - Create Stripe Express accounts for vendors
- `createAccountLink()` - Generate onboarding links
- `createPaymentIntent()` - Create payment intents with split payments (platform fee + vendor payout)
- `createRefund()` - Process refunds through Stripe
- `createTransfer()` - Transfer funds to vendor accounts
- `createTransferReversal()` - Reverse transfers for penalty recovery
- `constructWebhookEvent()` - Verify webhook signatures
- Currency conversion helpers (`toSmallestCurrencyUnit`, `fromSmallestCurrencyUnit`)
- Idempotency key generation

#### 2. `src/services/ledger.ts` (NEW)
Financial ledger management:
- `getOutstandingPenalties()` - Get all unpaid penalties for a vendor
- `calculateOutstandingPenaltyAmount()` - Calculate total outstanding penalty debt
- `createPenalty()` - Create penalty record when vendor cancels
- `recoverPenalty()` - Update penalty with recovered amount
- `processPenaltyRecovery()` - Process penalty recovery from payouts
- `createPayout()` - Record vendor payouts
- `updatePayoutStatus()` - Update payout status
- `createRefundRecord()` - Record customer refunds
- `waivePenalty()` - Admin action to waive penalties

#### 3. `src/services/payments.ts` (MODIFIED)
Payment calculation logic:
- `calculateSplitPayout()` - Calculate platform fee and vendor payout
- `calculateCustomerRefund()` - Calculate refund based on cancellation window
  - >14 days: 100% refund
  - 7-14 days: 85% refund
  - <7 days: 50% refund
  - <48 hours: 0% refund
- `calculateDaysBeforeEvent()` - Calculate days until event
- `calculateVendorPenalty()` - Calculate 15% penalty for vendor cancellation
- `calculateVendorPayout()` - Calculate net payout after penalty recovery
- `canProcessRefund()` - Check if refund can be processed
- `formatCurrency()` - Format amounts for display

#### 4. `src/services/bookings.ts` (MODIFIED)
Added database integration:
- `getBookingWithEvent()` - Get booking with event date for refund calculation
- `updateBookingPaymentIntent()` - Store Stripe payment intent ID
- `updateBookingPaymentDetails()` - Update booking with payment details
- `getVendorStripeAccountId()` - Get vendor's Stripe Connect account

#### 5. `src/services/vendors.ts` (MODIFIED)
Added Stripe Connect support:
- `updateVendorStripeAccountId()` - Link Stripe account to vendor
- `getVendorStripeAccountId()` - Retrieve vendor's Stripe account
- `decrementVendorReliabilityScore()` - Penalize vendor for cancellations

### Server Actions

#### 6. `src/app/(customer)/actions/process-payment.ts` (MODIFIED)
Payment processing action:
- Validates booking is in ACCEPTED status
- Checks vendor has completed Stripe onboarding
- Calculates penalty deductions from outstanding penalties
- Creates Stripe PaymentIntent with split payment
- Stores payment intent ID in booking record
- Returns client secret for frontend payment confirmation

#### 7. `src/app/(customer)/actions/cancel-booking.ts` (MODIFIED)
Customer cancellation with refund:
- Calculates refund tier based on days before event
- Processes Stripe refund for paid bookings
- Creates refund ledger record
- Updates booking status to CUSTOMER_CANCELLED
- `previewRefund()` - Preview refund without processing

#### 8. `src/app/(vendor)/actions/cancel-accepted.ts` (MODIFIED)
Vendor cancellation with penalty:
- Creates 15% penalty record for vendor cancellation
- Decrements vendor reliability score
- Processes full refund to customer
- Creates refund ledger record
- Updates booking status to VENDOR_CANCELLED

#### 9. `src/app/(vendor)/actions/stripe-connect.ts` (NEW)
Vendor Stripe Connect onboarding:
- `initiateConnectOnboarding()` - Create Connect account and onboarding link
- `getConnectOnboardingStatus()` - Check onboarding completion status
- `refreshConnectLink()` - Generate new onboarding link

### Webhook Handler

#### 10. `src/app/api/webhooks/stripe/route.ts` (NEW)
Stripe webhook handler for event reconciliation:
- `payment_intent.succeeded` - Process successful payments
  - Create payout record
  - Process penalty recovery
  - Transfer net amount to vendor
- `payment_intent.payment_failed` - Log payment failures
- `charge.refunded` - Update refund records
- `transfer.created` - Mark payout as completed
- `transfer.reversed` - Handle payout reversals
- `account.updated` - Track Connect account status

### Database Types

#### 11. `src/types/database.ts` (NEW)
TypeScript types for Supabase database schema:
- Tables: bookings, events, penalties, payouts, refunds, users, vendor_profiles
- Functions: decrement_reliability_score

### Configuration

#### 12. `src/lib/env.ts` (MODIFIED)
Added Stripe configuration:
- `getStripeConfig()` - Server-side Stripe configuration

#### 13. `.env.example` (MODIFIED)
Added environment variables:
```
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
NEXT_PUBLIC_APP_URL
```

#### 14. `next.config.ts` (MODIFIED)
- Removed deprecated eslint config
- Fixed typedRoutes location
- Added turbopack config

## Payment Flow

### Customer Payment Flow
1. Customer initiates payment via `processPayment()`
2. System calculates:
   - Platform fee (12%)
   - Outstanding penalties for vendor
   - Net vendor payout
3. Stripe PaymentIntent created with:
   - `application_fee_amount` for platform
   - `transfer_data.destination` for vendor
4. Customer confirms payment on frontend
5. Stripe webhook `payment_intent.succeeded` triggers:
   - Booking status updated to PAID
   - Payout record created
   - Penalties recovered from payout
   - Transfer created to vendor (net amount)

### Customer Cancellation Flow
1. Customer requests cancellation via `cancelBookingAsCustomer()`
2. System calculates refund based on cancellation window:
   - >14 days: 100% refund
   - 7-14 days: 85% refund
   - <7 days: 50% refund
   - <48 hours: 0% refund
3. Stripe refund processed (for paid bookings)
4. Refund record created in ledger
5. Booking status updated to CUSTOMER_CANCELLED

### Vendor Cancellation Flow
1. Vendor cancels via `cancelAcceptedBooking()`
2. System:
   - Calculates 15% penalty
   - Creates penalty record (OUTSTANDING)
   - Decrements vendor reliability score
   - Processes full refund to customer
3. Penalty will be recovered from future payouts

### Penalty Recovery Flow
1. When vendor receives new payout, `processPenaltyRecovery()` is called
2. System checks outstanding penalties
3. Deducts penalties from payout up to available amount
4. Updates penalty records (status: OUTSTANDING → PARTIALLY_RECOVERED → RECOVERED)
5. Creates transfer for net amount after penalty recovery

## Financial Model

### Platform Fee
- Default: 12% of booking value
- Automatically deducted by Stripe via `application_fee_amount`
- Goes to EventConnect platform account

### Vendor Penalty
- Cancellation penalty: 15% of booking value
- Logged as debt in penalties table
- Recovered from future payouts
- Status tracking: OUTSTANDING → PARTIALLY_RECOVERED → RECOVERED

### Customer Refund Tiers
| Days Before Event | Refund % | Retained % |
|-------------------|----------|------------|
| >14 days          | 100%     | 0%         |
| 7-14 days         | 85%      | 15%        |
| <7 days           | 50%      | 50%        |
| <48 hours         | 0%       | 100%       |

## Idempotency

All Stripe API calls use idempotency keys to ensure operations are safe to retry:
- Format: `{prefix}_{bookingId}_{timestamp}`
- Used for: payment intents, refunds, transfers

## Error Handling

- All service functions include try-catch blocks
- Stripe errors are logged and returned as user-friendly messages
- Database operations use transactions where appropriate
- Webhook failures return 500 for Stripe to retry

## Security

- Stripe webhook signatures verified using `STRIPE_WEBHOOK_SECRET`
- Server-side only Stripe operations (secret key not exposed)
- Database RLS policies protect financial records
- Idempotency keys prevent duplicate charges

## Testing Considerations

1. **Payment Flow**
   - Test with Stripe test mode
   - Use test card numbers for different scenarios
   - Verify webhook handling with Stripe CLI

2. **Refund Calculations**
   - Verify tier calculations match expected values
   - Test edge cases (exactly 14 days, 7 days, 48 hours)

3. **Penalty Recovery**
   - Test partial recovery when penalties exceed payout
   - Test full recovery when payout covers all penalties
   - Verify penalty status transitions

4. **Idempotency**
   - Retry payment creation with same idempotency key
   - Verify no duplicate charges created

## Next Steps

1. Create frontend payment confirmation components
2. Add vendor onboarding UI for Stripe Connect
3. Implement admin dashboard for penalty management
4. Add payment retry logic for failed payments
5. Create reporting dashboard for financial metrics
