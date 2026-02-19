-- Phase 2: Booking Engine and State-Machine Enforcement
-- Date: 2026-02-18

-- Add version column for optimistic locking
alter table public.bookings add column if not exists version integer not null default 1;

-- Create transition history table for audit trail
create table if not exists public.booking_transition_logs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  from_status public.booking_status not null,
  to_status public.booking_status not null,
  actor_id uuid not null references public.users(id),
  actor_role public.user_role not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Create index for efficient querying
create index if not exists idx_transition_logs_booking_id on public.booking_transition_logs(booking_id);
create index if not exists idx_transition_logs_created_at on public.booking_transition_logs(created_at);

-- Update decrement_reliability_score function to handle minimum score
create or replace function public.decrement_reliability_score(
  p_vendor_id uuid,
  p_decrement numeric
)
returns numeric
language plpgsql
security definer
as $$
declare
  v_new_score numeric(3,2);
begin
  update public.vendor_profiles
  set reliability_score = greatest(reliability_score - coalesce(p_decrement, 0), 0.00),
      updated_at = now()
  where id = p_vendor_id
  returning reliability_score into v_new_score;
  
  return v_new_score;
end;
$$;

-- Function to validate and perform booking state transition
create or replace function public.transition_booking_status(
  p_booking_id uuid,
  p_new_status public.booking_status,
  p_actor_id uuid,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_current_status public.booking_status;
  v_vendor_id uuid;
  v_customer_id uuid;
  v_version integer;
  v_actor_role public.user_role;
  v_valid_transition boolean;
  v_result jsonb;
  v_new_version integer;
begin
  -- Get current booking state with lock
  select status, vendor_id, customer_id, version
  into v_current_status, v_vendor_id, v_customer_id, v_version
  from public.bookings
  where id = p_booking_id
  for update;
  
  if v_current_status is null then
    return jsonb_build_object(
      'success', false,
      'error', 'Booking not found'
    );
  end if;
  
  -- Get actor role
  select role into v_actor_role
  from public.users
  where id = p_actor_id;
  
  -- Validate the transition
  select case v_current_status
    when 'PENDING' then p_new_status in ('ACCEPTED', 'REJECTED', 'EXPIRED_12H')
    when 'ACCEPTED' then p_new_status in ('PAID', 'VENDOR_CANCELLED')
    when 'PAID' then p_new_status in ('CUSTOMER_CANCELLED', 'COMPLETED', 'DISPUTED')
    when 'DISPUTED' then p_new_status in ('COMPLETED', 'CUSTOMER_CANCELLED', 'VENDOR_CANCELLED')
    else false
  end into v_valid_transition;
  
  if not v_valid_transition then
    return jsonb_build_object(
      'success', false,
      'error', format('Invalid transition from %s to %s', v_current_status, p_new_status)
    );
  end if;
  
  -- Additional role-based validation
  if v_current_status = 'PENDING' and p_new_status = 'ACCEPTED' and v_actor_role = 'VENDOR' then
    -- Verify vendor owns the booking
    if not exists (
      select 1 from public.vendor_profiles
      where id = v_vendor_id and user_id = p_actor_id
    ) and v_actor_id not in (select id from public.users where role = 'ADMIN') then
      return jsonb_build_object(
        'success', false,
        'error', 'Only the assigned vendor or admin can accept this booking'
      );
    end if;
  end if;
  
  -- Perform the update with optimistic locking
  update public.bookings
  set 
    status = p_new_status,
    version = version + 1,
    updated_at = now(),
    responded_at = case 
      when p_new_status in ('ACCEPTED', 'REJECTED') then now() 
      else responded_at 
    end,
    cancelled_at = case 
      when p_new_status in ('VENDOR_CANCELLED', 'CUSTOMER_CANCELLED') then now() 
      else cancelled_at 
    end,
    cancellation_reason = case 
      when p_new_status in ('VENDOR_CANCELLED', 'CUSTOMER_CANCELLED') then p_reason 
      else cancellation_reason 
    end,
    paid_at = case 
      when p_new_status = 'PAID' then now() 
      else paid_at 
    end
  where id = p_booking_id and version = v_version;
  
  if not found then
    return jsonb_build_object(
      'success', false,
      'error', 'Booking was modified by another process, please retry'
    );
  end if;
  
  -- Log the transition
  insert into public.booking_transition_logs (
    booking_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    reason,
    metadata
  ) values (
    p_booking_id,
    v_current_status,
    p_new_status,
    p_actor_id,
    v_actor_role,
    p_reason,
    p_metadata
  );
  
  v_new_version := v_version + 1;
  
  return jsonb_build_object(
    'success', true,
    'previous_status', v_current_status,
    'new_status', p_new_status,
    'version', v_new_version
  );
end;
$$;

-- Function for idempotent booking request submission
create or replace function public.submit_booking_request(
  p_event_id uuid,
  p_customer_id uuid,
  p_vendor_id uuid,
  p_service_type public.business_type,
  p_quoted_price numeric,
  p_idempotency_key text,
  p_expires_at timestamptz default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_existing_booking_id uuid;
  v_expires_at timestamptz;
  v_new_booking_id uuid;
  v_existing_status public.booking_status;
begin
  -- Check for existing booking with same idempotency key
  select id, status into v_existing_booking_id, v_existing_status
  from public.bookings
  where metadata->>'idempotency_key' = p_idempotency_key
  limit 1;
  
  if v_existing_booking_id is not null then
    return jsonb_build_object(
      'success', true,
      'booking_id', v_existing_booking_id,
      'status', v_existing_status,
      'is_duplicate', true
    );
  end if;
  
  -- Set default expiry to 12 hours if not provided
  v_expires_at := coalesce(p_expires_at, now() + interval '12 hours');
  
  -- Create new booking
  insert into public.bookings (
    event_id,
    customer_id,
    vendor_id,
    service_type,
    status,
    quoted_price,
    request_sent_at,
    expires_at,
    metadata
  ) values (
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
  returning id into v_new_booking_id;
  
  -- Log initial state
  insert into public.booking_transition_logs (
    booking_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    reason,
    metadata
  ) values (
    v_new_booking_id,
    'PENDING',
    'PENDING',
    p_customer_id,
    'CUSTOMER',
    'Booking request submitted',
    jsonb_build_object('idempotency_key', p_idempotency_key)
  );
  
  return jsonb_build_object(
    'success', true,
    'booking_id', v_new_booking_id,
    'status', 'PENDING',
    'is_duplicate', false
  );
end;
$$;

-- Function to expire pending bookings and update reliability scores
create or replace function public.expire_pending_bookings()
returns jsonb
language plpgsql
security definer
as $$
declare
  v_expired_count integer := 0;
  v_score_updates integer := 0;
  v_booking record;
  v_batch_size integer := 100;
begin
  -- Process expired bookings in batches
  for v_booking in
    select id, vendor_id
    from public.bookings
    where status = 'PENDING'
      and expires_at < now()
    limit v_batch_size
  loop
    -- Use transition function to ensure proper logging
    perform public.transition_booking_status(
      v_booking.id,
      'EXPIRED_12H'::public.booking_status,
      '00000000-0000-0000-0000-000000000000'::uuid, -- system user placeholder
      '12-hour vendor response window expired',
      jsonb_build_object('expired_by', 'cron_job')
    );
    
    -- Update reliability score
    perform public.decrement_reliability_score(v_booking.vendor_id, 0.1);
    
    v_expired_count := v_expired_count + 1;
    v_score_updates := v_score_updates + 1;
  end loop;
  
  return jsonb_build_object(
    'success', true,
    'expired_count', v_expired_count,
    'score_updates', v_score_updates
  );
end;
$$;

-- Function to calculate and record vendor cancellation penalty
create or replace function public.calculate_vendor_penalty(
  p_booking_id uuid,
  p_vendor_id uuid,
  p_penalty_rate numeric default 0.15 -- 15% default
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_booking record;
  v_penalty_amount numeric(12,2);
  v_penalty_id uuid;
begin
  -- Get booking details
  select id, final_price, quoted_price, vendor_id, customer_id
  into v_booking
  from public.bookings
  where id = p_booking_id;
  
  if v_booking is null then
    return jsonb_build_object('success', false, 'error', 'Booking not found');
  end if;
  
  if v_booking.vendor_id != p_vendor_id then
    return jsonb_build_object('success', false, 'error', 'Vendor mismatch');
  end if;
  
  -- Calculate penalty based on final or quoted price
  v_penalty_amount := round(
    coalesce(v_booking.final_price, v_booking.quoted_price, 0) * p_penalty_rate,
    2
  );
  
  -- Create penalty record
  insert into public.penalties (
    vendor_id,
    booking_id,
    penalty_type,
    amount,
    amount_recovered,
    status,
    reason
  ) values (
    p_vendor_id,
    p_booking_id,
    'CANCELLATION',
    v_penalty_amount,
    0,
    'OUTSTANDING',
    'Vendor cancelled after accepting booking'
  )
  returning id into v_penalty_id;
  
  -- Create refund record for customer
  insert into public.refunds (
    booking_id,
    customer_id,
    original_amount,
    refund_amount,
    retained_amount,
    refund_reason,
    status
  ) values (
    p_booking_id,
    v_booking.customer_id,
    coalesce(v_booking.final_price, v_booking.quoted_price, 0),
    coalesce(v_booking.final_price, v_booking.quoted_price, 0),
    0,
    'Vendor cancelled after accepting',
    'PENDING'
  );
  
  -- Decrease vendor reliability score more severely for cancellation
  perform public.decrement_reliability_score(p_vendor_id, 0.5);
  
  return jsonb_build_object(
    'success', true,
    'penalty_id', v_penalty_id,
    'penalty_amount', v_penalty_amount,
    'penalty_rate', p_penalty_rate
  );
end;
$$;

-- Enable RLS on transition logs
alter table public.booking_transition_logs enable row level security;

-- RLS policies for transition logs
create policy "transition_logs_visible_to_booking_participants" 
  on public.booking_transition_logs
  for select using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_transition_logs.booking_id
        and (b.customer_id = auth.uid() or 
             exists (select 1 from public.vendor_profiles vp 
                     where vp.id = b.vendor_id and vp.user_id = auth.uid()))
    )
    or exists (select 1 from public.users where id = auth.uid() and role = 'ADMIN')
  );

-- Grant permissions
grant all on public.booking_transition_logs to authenticated;
grant execute on function public.transition_booking_status to authenticated;
grant execute on function public.submit_booking_request to authenticated;
grant execute on function public.expire_pending_bookings to service_role;
grant execute on function public.calculate_vendor_penalty to authenticated;
