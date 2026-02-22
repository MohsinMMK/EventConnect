-- Phase 4: Payment Gateway Abstraction Migration
-- Adds gateway-agnostic columns to support both Razorpay and Stripe

-- 1. Add payment_gateway enum type
DO $$ BEGIN
  CREATE TYPE payment_gateway AS ENUM ('razorpay', 'stripe');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Add gateway columns to bookings
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS payment_gateway payment_gateway,
  ADD COLUMN IF NOT EXISTS payment_gateway_order_id text;

-- 3. Add Razorpay linked account to vendor_profiles
ALTER TABLE vendor_profiles
  ADD COLUMN IF NOT EXISTS razorpay_linked_account_id text;

-- 4. Generalize payouts - add gateway_transfer_id alongside stripe_transfer_id
ALTER TABLE payouts
  ADD COLUMN IF NOT EXISTS payment_gateway payment_gateway,
  ADD COLUMN IF NOT EXISTS gateway_transfer_id text;

-- 5. Generalize refunds - add gateway_refund_id alongside stripe_refund_id
ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS payment_gateway payment_gateway,
  ADD COLUMN IF NOT EXISTS gateway_refund_id text;

-- 6. Index for looking up bookings by gateway order ID
CREATE INDEX IF NOT EXISTS idx_bookings_gateway_order_id
  ON bookings (payment_gateway_order_id)
  WHERE payment_gateway_order_id IS NOT NULL;

-- 7. Index for vendor Razorpay lookups
CREATE INDEX IF NOT EXISTS idx_vendor_profiles_razorpay_account
  ON vendor_profiles (razorpay_linked_account_id)
  WHERE razorpay_linked_account_id IS NOT NULL;
