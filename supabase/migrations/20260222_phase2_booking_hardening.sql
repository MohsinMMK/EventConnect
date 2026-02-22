-- Phase 2: Booking Engine Hardening
-- Date: 2026-02-22
-- Purpose: Close DB-level gaps — duplicate detection, missing transitions,
--          reliability score alignment, system user, pg_cron scheduling.

-- 1. System user seed (for cron actor)
INSERT INTO public.users (id, email, full_name, role)
VALUES ('00000000-0000-0000-0000-000000000000', 'system@eventconnect.internal', 'System', 'ADMIN')
ON CONFLICT (id) DO NOTHING;

-- 2. Replace submit_booking_request — add duplicate event+vendor detection
CREATE OR REPLACE FUNCTION public.submit_booking_request(
  p_event_id uuid,
  p_customer_id uuid,
  p_vendor_id uuid,
  p_service_type public.business_type,
  p_quoted_price numeric,
  p_idempotency_key text,
  p_expires_at timestamptz default null,
  p_metadata jsonb default '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing_booking_id uuid;
  v_expires_at timestamptz;
  v_new_booking_id uuid;
  v_existing_status public.booking_status;
  v_existing_active uuid;
BEGIN
  -- Check for existing booking with same idempotency key
  SELECT id, status INTO v_existing_booking_id, v_existing_status
  FROM public.bookings
  WHERE metadata->>'idempotency_key' = p_idempotency_key
  LIMIT 1;

  IF v_existing_booking_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'booking_id', v_existing_booking_id,
      'status', v_existing_status,
      'is_duplicate', true
    );
  END IF;

  -- Check for existing active booking for same event+vendor (duplicate detection)
  SELECT id INTO v_existing_active
  FROM public.bookings
  WHERE event_id = p_event_id AND vendor_id = p_vendor_id
    AND status NOT IN ('REJECTED', 'EXPIRED_12H', 'VENDOR_CANCELLED', 'CUSTOMER_CANCELLED')
  LIMIT 1;

  IF v_existing_active IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'An active booking already exists for this event and vendor',
      'existing_booking_id', v_existing_active
    );
  END IF;

  -- Set default expiry to 12 hours if not provided
  v_expires_at := coalesce(p_expires_at, now() + interval '12 hours');

  -- Create new booking
  INSERT INTO public.bookings (
    event_id,
    customer_id,
    vendor_id,
    service_type,
    status,
    quoted_price,
    request_sent_at,
    expires_at,
    metadata
  ) VALUES (
    p_event_id,
    p_customer_id,
    p_vendor_id,
    p_service_type,
    'PENDING',
    p_quoted_price,
    now(),
    v_expires_at,
    p_metadata || jsonb_build_object('idempotency_key', p_idempotency_key)
  )
  RETURNING id INTO v_new_booking_id;

  -- Log initial state
  INSERT INTO public.booking_transition_logs (
    booking_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    reason,
    metadata
  ) VALUES (
    v_new_booking_id,
    'PENDING',
    'PENDING',
    p_customer_id,
    'CUSTOMER',
    'Booking request submitted',
    jsonb_build_object('idempotency_key', p_idempotency_key)
  );

  RETURN jsonb_build_object(
    'success', true,
    'booking_id', v_new_booking_id,
    'status', 'PENDING',
    'is_duplicate', false
  );
END;
$$;

-- 3. Replace transition_booking_status — add CUSTOMER_CANCELLED from PENDING + REJECTED decrement
CREATE OR REPLACE FUNCTION public.transition_booking_status(
  p_booking_id uuid,
  p_new_status public.booking_status,
  p_actor_id uuid,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_status public.booking_status;
  v_vendor_id uuid;
  v_customer_id uuid;
  v_version integer;
  v_actor_role public.user_role;
  v_valid_transition boolean;
  v_result jsonb;
  v_new_version integer;
BEGIN
  -- Get current booking state with lock
  SELECT status, vendor_id, customer_id, version
  INTO v_current_status, v_vendor_id, v_customer_id, v_version
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_current_status IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Booking not found'
    );
  END IF;

  -- Get actor role
  SELECT role INTO v_actor_role
  FROM public.users
  WHERE id = p_actor_id;

  -- Validate the transition (CUSTOMER_CANCELLED now allowed from PENDING)
  SELECT CASE v_current_status
    WHEN 'PENDING' THEN p_new_status IN ('ACCEPTED', 'REJECTED', 'EXPIRED_12H', 'CUSTOMER_CANCELLED')
    WHEN 'ACCEPTED' THEN p_new_status IN ('PAID', 'VENDOR_CANCELLED')
    WHEN 'PAID' THEN p_new_status IN ('CUSTOMER_CANCELLED', 'COMPLETED', 'DISPUTED')
    WHEN 'DISPUTED' THEN p_new_status IN ('COMPLETED', 'CUSTOMER_CANCELLED', 'VENDOR_CANCELLED')
    ELSE false
  END INTO v_valid_transition;

  IF NOT v_valid_transition THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', format('Invalid transition from %s to %s', v_current_status, p_new_status)
    );
  END IF;

  -- Additional role-based validation
  IF v_current_status = 'PENDING' AND p_new_status = 'ACCEPTED' AND v_actor_role = 'VENDOR' THEN
    -- Verify vendor owns the booking
    IF NOT EXISTS (
      SELECT 1 FROM public.vendor_profiles
      WHERE id = v_vendor_id AND user_id = p_actor_id
    ) AND v_actor_id NOT IN (SELECT id FROM public.users WHERE role = 'ADMIN') THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Only the assigned vendor or admin can accept this booking'
      );
    END IF;
  END IF;

  -- Perform the update with optimistic locking
  UPDATE public.bookings
  SET
    status = p_new_status,
    version = version + 1,
    updated_at = now(),
    responded_at = CASE
      WHEN p_new_status IN ('ACCEPTED', 'REJECTED') THEN now()
      ELSE responded_at
    END,
    cancelled_at = CASE
      WHEN p_new_status IN ('VENDOR_CANCELLED', 'CUSTOMER_CANCELLED') THEN now()
      ELSE cancelled_at
    END,
    cancellation_reason = CASE
      WHEN p_new_status IN ('VENDOR_CANCELLED', 'CUSTOMER_CANCELLED') THEN p_reason
      ELSE cancellation_reason
    END,
    paid_at = CASE
      WHEN p_new_status = 'PAID' THEN now()
      ELSE paid_at
    END
  WHERE id = p_booking_id AND version = v_version;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Booking was modified by another process, please retry'
    );
  END IF;

  -- Log the transition
  INSERT INTO public.booking_transition_logs (
    booking_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    reason,
    metadata
  ) VALUES (
    p_booking_id,
    v_current_status,
    p_new_status,
    p_actor_id,
    v_actor_role,
    p_reason,
    p_metadata
  );

  v_new_version := v_version + 1;

  -- Reliability score decrements for negative outcomes
  IF p_new_status = 'REJECTED' THEN
    PERFORM public.decrement_reliability_score(v_vendor_id, 0.05);
  ELSIF p_new_status = 'EXPIRED_12H' THEN
    PERFORM public.decrement_reliability_score(v_vendor_id, 0.1);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'previous_status', v_current_status,
    'new_status', p_new_status,
    'version', v_new_version
  );
END;
$$;

-- 4. Replace expire_pending_bookings — remove explicit decrement (transition handles it now)
CREATE OR REPLACE FUNCTION public.expire_pending_bookings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_expired_count integer := 0;
  v_booking record;
  v_batch_size integer := 100;
BEGIN
  -- Process expired bookings in batches
  FOR v_booking IN
    SELECT id, vendor_id
    FROM public.bookings
    WHERE status = 'PENDING'
      AND expires_at < now()
    LIMIT v_batch_size
  LOOP
    -- Use transition function to ensure proper logging and reliability decrement
    PERFORM public.transition_booking_status(
      v_booking.id,
      'EXPIRED_12H'::public.booking_status,
      '00000000-0000-0000-0000-000000000000'::uuid, -- system user
      '12-hour vendor response window expired',
      jsonb_build_object('expired_by', 'cron_job')
    );

    v_expired_count := v_expired_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'expired_count', v_expired_count
  );
END;
$$;

-- 5. Partial unique index for active event+vendor bookings
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_event_vendor
ON public.bookings (event_id, vendor_id)
WHERE status NOT IN ('REJECTED', 'EXPIRED_12H', 'VENDOR_CANCELLED', 'CUSTOMER_CANCELLED');

-- 6. pg_cron schedule with graceful fallback
DO $$
BEGIN
  PERFORM cron.schedule(
    'expire-pending-bookings',
    '*/5 * * * *',
    'SELECT public.expire_pending_bookings()'
  );
EXCEPTION WHEN undefined_function OR invalid_schema_name THEN
  RAISE NOTICE 'pg_cron not available — enable the extension in Supabase dashboard or use Edge Function cron trigger';
END;
$$;
