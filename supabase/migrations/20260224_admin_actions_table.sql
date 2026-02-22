-- Create enums
CREATE TYPE admin_action_type AS ENUM (
  'VENDOR_SUSPEND',
  'VENDOR_UNSUSPEND',
  'VENDOR_VERIFY',
  'VENDOR_REJECT',
  'PENALTY_WAIVE',
  'PENALTY_REINSTATE',
  'DISPUTE_RESOLVE',
  'BOOKING_CANCEL',
  'BOOKING_REFUND'
);

CREATE TYPE admin_target_type AS ENUM (
  'VENDOR',
  'BOOKING',
  'PENALTY',
  'DISPUTE',
  'USER'
);

-- Core audit table
CREATE TABLE admin_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  action_type admin_action_type NOT NULL,
  target_entity_type admin_target_type NOT NULL,
  target_entity_id UUID NOT NULL,
  action_summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_admin_actions_admin_id ON admin_actions(admin_id);
CREATE INDEX idx_admin_actions_target ON admin_actions(target_entity_type, target_entity_id);
CREATE INDEX idx_admin_actions_created_at ON admin_actions(created_at DESC);
CREATE INDEX idx_admin_actions_type ON admin_actions(action_type);

-- RLS
ALTER TABLE admin_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_view_actions" ON admin_actions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'
  )
);

-- Type-specific detail tables
CREATE TABLE dispute_resolution_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_action_id UUID NOT NULL REFERENCES admin_actions(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES bookings(id),
  resolution_type TEXT NOT NULL,
  customer_refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  vendor_payout_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE penalty_waiver_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_action_id UUID NOT NULL REFERENCES admin_actions(id) ON DELETE CASCADE,
  penalty_id UUID NOT NULL REFERENCES penalties(id),
  waived_amount NUMERIC(12,2) NOT NULL,
  remaining_amount NUMERIC(12,2) NOT NULL,
  waiver_reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
