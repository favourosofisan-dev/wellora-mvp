-- Optional durable storage for Wellora Web Push subscriptions on Vercel.
-- Run this once in your Supabase SQL Editor, then set SUPABASE_URL and
-- SUPABASE_SERVICE_ROLE_KEY in your Vercel environment variables.

create table if not exists public.push_subscriptions (
  id text not null,
  user_id text not null default 'guest',
  endpoint text primary key,
  subscription jsonb not null,
  hydration_enabled boolean not null default false,
  interval_hours integer not null default 2,
  start_hour integer not null default 8,
  end_hour integer not null default 20,
  daily_goal integer not null default 6,
  movement_enabled boolean not null default false,
  movement_time text not null default '09:00',
  timezone text not null default 'UTC',
  last_hydration_sent_at timestamptz null,
  last_movement_sent_date text null,
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Lock down direct browser access; server API routes use the service role key.
create policy "No public read or write on push subscriptions"
  on public.push_subscriptions
  for all
  using (false)
  with check (false);
