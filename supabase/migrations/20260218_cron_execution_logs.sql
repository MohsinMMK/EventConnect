-- Create table for cron execution logging
create table if not exists public.cron_execution_logs (
  id uuid primary key default gen_random_uuid(),
  function_name text not null,
  executed_at timestamptz not null default now(),
  result jsonb,
  status text not null check (status in ('success', 'error')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_cron_logs_function_name on public.cron_execution_logs(function_name);
create index if not exists idx_cron_logs_executed_at on public.cron_execution_logs(executed_at);

-- Enable RLS
alter table public.cron_execution_logs enable row level security;

-- Only admins can view cron logs
create policy "cron_logs_visible_to_admins" 
  on public.cron_execution_logs
  for select using (
    exists (select 1 from public.users where id = auth.uid() and role = 'ADMIN')
  );

-- Grant permissions
grant all on public.cron_execution_logs to service_role;
