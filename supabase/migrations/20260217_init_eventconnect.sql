-- EventConnect initial schema
-- Date: 2026-02-17

create extension if not exists "uuid-ossp";

create type public.user_role as enum ('CUSTOMER', 'VENDOR', 'ADMIN');
create type public.business_type as enum ('VENUE', 'CATERING', 'DECOR', 'PHOTOGRAPHY', 'DJ', 'OTHER');
create type public.event_type as enum ('WEDDING', 'CORPORATE', 'BIRTHDAY', 'OTHER');
create type public.event_status as enum ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED');
create type public.booking_status as enum (
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED_12H',
  'PAID',
  'VENDOR_CANCELLED',
  'CUSTOMER_CANCELLED',
  'COMPLETED',
  'DISPUTED'
);
create type public.penalty_type as enum ('CANCELLATION', 'NO_SHOW', 'SLA_BREACH');
create type public.penalty_status as enum ('OUTSTANDING', 'PARTIALLY_RECOVERED', 'RECOVERED', 'WAIVED');
create type public.payout_status as enum ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
create type public.refund_status as enum ('PENDING', 'PROCESSED', 'FAILED');

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  phone text,
  full_name text,
  avatar_url text,
  role public.user_role not null default 'CUSTOMER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  business_name text not null,
  business_type public.business_type not null,
  description text,
  service_areas text[] not null default '{}',
  pricing jsonb not null default '{}'::jsonb,
  total_monthly_slots int not null default 0,
  used_monthly_slots int not null default 0,
  reliability_score numeric(3,2) not null default 5.0,
  is_verified boolean not null default false,
  is_suspended boolean not null default false,
  stripe_connect_account_id text,
  sla_agreement jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vendor_blocked_dates (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  blocked_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  unique(vendor_id, blocked_date)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.users(id) on delete cascade,
  event_name text not null,
  event_type public.event_type not null,
  event_date date not null,
  event_city text not null,
  event_address text not null,
  estimated_guests int,
  additional_notes jsonb not null default '{}'::jsonb,
  status public.event_status not null default 'DRAFT',
  total_estimated_cost numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  customer_id uuid not null references public.users(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  service_type public.business_type not null,
  status public.booking_status not null default 'PENDING',
  quoted_price numeric(12,2) not null,
  final_price numeric(12,2),
  platform_fee_amount numeric(12,2),
  vendor_payout_amount numeric(12,2),
  request_sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  stripe_payment_intent_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.penalties (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  penalty_type public.penalty_type not null,
  amount numeric(12,2) not null,
  amount_recovered numeric(12,2) not null default 0,
  status public.penalty_status not null default 'OUTSTANDING',
  reason text,
  created_at timestamptz not null default now(),
  recovered_at timestamptz
);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  gross_amount numeric(12,2) not null,
  platform_fee numeric(12,2) not null,
  penalty_deduction numeric(12,2) not null default 0,
  net_payout numeric(12,2) not null,
  stripe_transfer_id text,
  status public.payout_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  content text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  reviewer_id uuid not null references public.users(id) on delete cascade,
  reviewee_id uuid not null references public.users(id) on delete cascade,
  rating int not null check (rating >= 1 and rating <= 5),
  comment text,
  is_revealed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.users(id) on delete cascade,
  original_amount numeric(12,2) not null,
  refund_amount numeric(12,2) not null,
  retained_amount numeric(12,2) not null,
  refund_reason text,
  stripe_refund_id text,
  status public.refund_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create index if not exists idx_events_customer_id on public.events(customer_id);
create index if not exists idx_bookings_vendor_id on public.bookings(vendor_id);
create index if not exists idx_bookings_customer_id on public.bookings(customer_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_bookings_expires_at on public.bookings(expires_at);
create index if not exists idx_penalties_vendor_id on public.penalties(vendor_id);

create or replace function public.decrement_reliability_score(p_vendor_id uuid, p_decrement numeric)
returns void
language plpgsql
security definer
as $$
begin
  update public.vendor_profiles
  set reliability_score = greatest(reliability_score - coalesce(p_decrement, 0), 0),
      updated_at = now()
  where id = p_vendor_id;
end;
$$;

alter table public.users enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.vendor_blocked_dates enable row level security;
alter table public.events enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.penalties enable row level security;
alter table public.payouts enable row level security;
alter table public.reviews enable row level security;
alter table public.refunds enable row level security;

create policy "customers_own_bookings" on public.bookings
for select using (auth.uid() = customer_id);

create policy "vendors_own_bookings" on public.bookings
for select using (
  vendor_id in (
    select vp.id
    from public.vendor_profiles vp
    where vp.user_id = auth.uid()
  )
);

create policy "customers_own_events" on public.events
for select using (auth.uid() = customer_id);

create policy "booking_chat_visibility" on public.messages
for select using (
  exists (
    select 1
    from public.bookings b
    left join public.vendor_profiles vp on vp.id = b.vendor_id
    where b.id = messages.booking_id
      and (
        b.customer_id = auth.uid()
        or vp.user_id = auth.uid()
      )
  )
);
