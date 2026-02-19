-- Phase 3: Authentication, RBAC, and Onboarding Schema Updates
-- Date: 2026-02-18

-- Add onboarding and verification columns to users table
alter table public.users 
add column if not exists onboarding_completed boolean not null default true,
add column if not exists phone_verified boolean not null default false,
add column if not exists onboarding_skipped boolean not null default false;

-- Add KYC document URLs to vendor_profiles
alter table public.vendor_profiles
add column if not exists government_id_url text,
add column if not exists business_registration_url text;

-- Create function to handle new user registration
-- This function is called by a trigger when a new auth.users record is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  -- The user record is created by the application, this is just a backup/sync
  -- Check if user already exists (created by the app)
  if not exists (select 1 from public.users where id = new.id) then
    insert into public.users (
      id,
      email,
      full_name,
      role,
      onboarding_completed,
      created_at,
      updated_at
    ) values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'full_name', ''),
      coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'CUSTOMER'),
      coalesce((new.raw_user_meta_data->>'role')::public.user_role = 'CUSTOMER', true),
      now(),
      now()
    );

    -- If vendor, create vendor profile
    if coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'CUSTOMER') = 'VENDOR' then
      insert into public.vendor_profiles (
        user_id,
        business_name,
        business_type,
        service_areas,
        pricing,
        is_verified,
        is_suspended
      ) values (
        new.id,
        '',
        'OTHER',
        '{}',
        '{}'::jsonb,
        false,
        false
      );
    end if;
  end if;
  
  return new;
end;
$$;

-- Create trigger for new user signup (optional, for redundancy)
-- Note: This is disabled by default as the app handles user creation
-- Uncomment if you want database-level user creation
-- drop trigger if exists on_auth_user_created on auth.users;
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute procedure public.handle_new_user();

-- Update RLS policies for better security

-- Users can only read their own profile
create policy if not exists "users_read_own_profile"
  on public.users
  for select
  using (auth.uid() = id);

-- Users can only update their own profile (limited fields)
create policy if not exists "users_update_own_profile"
  on public.users
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id and
    -- Prevent role changes through direct updates
    role = (select role from public.users where id = auth.uid())
  );

-- Vendor profile policies
create policy if not exists "vendors_read_own_profile"
  on public.vendor_profiles
  for select
  using (user_id = auth.uid());

-- Vendors can update their own profile
create policy if not exists "vendors_update_own_profile"
  on public.vendor_profiles
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Admin can read all users
create policy if not exists "admin_read_all_users"
  on public.users
  for select
  using (
    exists (
      select 1 from public.users where id = auth.uid() and role = 'ADMIN'
    )
  );

-- Admin can read all vendor profiles
create policy if not exists "admin_read_all_vendors"
  on public.vendor_profiles
  for select
  using (
    exists (
      select 1 from public.users where id = auth.uid() and role = 'ADMIN'
    )
  );

-- Admin can update all vendor profiles (for moderation)
create policy if not exists "admin_update_all_vendors"
  on public.vendor_profiles
  for update
  using (
    exists (
      select 1 from public.users where id = auth.uid() and role = 'ADMIN'
    )
  );

-- Create function to check if user has completed onboarding
create or replace function public.check_vendor_onboarding(p_user_id uuid)
returns boolean
language plpgsql
security definer
as $$
declare
  v_completed boolean;
begin
  select onboarding_completed into v_completed
  from public.users
  where id = p_user_id and role = 'VENDOR';
  
  return coalesce(v_completed, false);
end;
$$;

-- Create function to get user role
create or replace function public.get_user_role(p_user_id uuid)
returns public.user_role
language plpgsql
security definer
as $$
declare
  v_role public.user_role;
begin
  select role into v_role
  from public.users
  where id = p_user_id;
  
  return v_role;
end;
$$;

-- Indexes for better query performance
create index if not exists idx_users_role on public.users(role);
create index if not exists idx_users_onboarding on public.users(onboarding_completed);
create index if not exists idx_vendor_profiles_user_id on public.vendor_profiles(user_id);
create index if not exists idx_vendor_profiles_verified on public.vendor_profiles(is_verified);

-- Add comments for documentation
comment on column public.users.onboarding_completed is 'Whether the user has completed required onboarding';
comment on column public.users.phone_verified is 'Whether the user phone number is verified via OTP';
comment on column public.vendor_profiles.government_id_url is 'URL to uploaded government ID document in storage';
comment on column public.vendor_profiles.business_registration_url is 'URL to uploaded business registration document';
