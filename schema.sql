-- Alsam mı? - Supabase PostgreSQL Schema
-- Run this entire script once in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Devices table (stores per-phone ID and Expo push token)
create table if not exists public.devices (
  device_id text primary key,
  expo_push_token text,
  notify_below_added boolean not null default true,
  notify_new_lowest boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Favorites table (items stay here permanently until the user deletes them)
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.devices(device_id) on delete cascade,
  url text not null,
  source_platform text not null default 'web',
  source_name text not null default 'Web',
  title text not null,
  image_url text,
  currency text not null default 'TRY',
  added_price numeric(12, 2),
  current_price numeric(12, 2),
  lowest_price numeric(12, 2),
  lowest_price_at timestamptz,
  highest_price numeric(12, 2),
  last_checked_at timestamptz,
  last_check_status text not null default 'manual',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_favorites_device_created
  on public.favorites (device_id, created_at desc);

create index if not exists idx_favorites_last_checked
  on public.favorites (last_checked_at asc nulls first);

-- 3. Price history table (records every observed or manual price point)
create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  favorite_id uuid not null references public.favorites(id) on delete cascade,
  price numeric(12, 2) not null,
  currency text not null default 'TRY',
  source text not null default 'auto',
  recorded_at timestamptz not null default now()
);

create index if not exists idx_price_history_favorite_recorded
  on public.price_history (favorite_id, recorded_at desc);

-- 4. Notifications log (prevents duplicate alerts and powers in-app alerts tab)
create table if not exists public.notifications_log (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.devices(device_id) on delete cascade,
  favorite_id uuid not null references public.favorites(id) on delete cascade,
  trigger_type text not null check (trigger_type in ('below_added', 'new_lowest')),
  old_price numeric(12, 2),
  new_price numeric(12, 2) not null,
  is_read boolean not null default false,
  sent_at timestamptz not null default now()
);

create index if not exists idx_notifications_device_sent
  on public.notifications_log (device_id, sent_at desc);

-- Auto-update updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_devices_updated_at on public.devices;
create trigger trg_devices_updated_at
  before update on public.devices
  for each row execute function public.set_updated_at();

drop trigger if exists trg_favorites_updated_at on public.favorites;
create trigger trg_favorites_updated_at
  before update on public.favorites
  for each row execute function public.set_updated_at();

-- Row Level Security (prototype-friendly per-device policies)
-- Note: For a multi-user public launch, replace with Supabase Auth user_id policies.
alter table public.devices enable row level security;
alter table public.favorites enable row level security;
alter table public.price_history enable row level security;
alter table public.notifications_log enable row level security;

drop policy if exists "Allow prototype access to devices" on public.devices;
create policy "Allow prototype access to devices"
  on public.devices for all
  using (true)
  with check (true);

drop policy if exists "Allow prototype access to favorites" on public.favorites;
create policy "Allow prototype access to favorites"
  on public.favorites for all
  using (true)
  with check (true);

drop policy if exists "Allow prototype access to price_history" on public.price_history;
create policy "Allow prototype access to price_history"
  on public.price_history for all
  using (true)
  with check (true);

drop policy if exists "Allow prototype access to notifications_log" on public.notifications_log;
create policy "Allow prototype access to notifications_log"
  on public.notifications_log for all
  using (true)
  with check (true);
