-- Saved investigations (CLAUDE.md section 3, accounts stretch).
-- Run once in the Supabase SQL editor (or `supabase db push`).
-- An investigation stores only the URL state (variable, region, period) and a
-- title. No measurements or statistics are stored: those are always recomputed.

create table if not exists public.investigations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  share_id     text not null unique check (share_id ~ '^[A-Za-z0-9]{10}$'),
  title        text not null check (char_length(title) between 1 and 120),
  variable_id  text not null check (variable_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  region_id    text not null check (region_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  period_start text not null check (period_start ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  period_end   text not null check (period_end ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint investigations_period_order check (period_start <= period_end)
);

create index if not exists investigations_user_created_idx
  on public.investigations (user_id, created_at desc);

-- Row-level security: owners only. Shared links are read through the
-- function below, so the table itself is never readable by other users.
alter table public.investigations enable row level security;

drop policy if exists "Owners read their investigations" on public.investigations;
create policy "Owners read their investigations" on public.investigations
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Owners create investigations" on public.investigations;
create policy "Owners create investigations" on public.investigations
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Owners update their investigations" on public.investigations;
create policy "Owners update their investigations" on public.investigations
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Owners delete their investigations" on public.investigations;
create policy "Owners delete their investigations" on public.investigations
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep updated_at current.
create or replace function public.investigations_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists investigations_touch_updated_at on public.investigations;
create trigger investigations_touch_updated_at
  before update on public.investigations
  for each row execute function public.investigations_touch_updated_at();

-- Public share links: look up ONE investigation by its unguessable share id.
-- Returns no owner information and cannot list or enumerate rows.
create or replace function public.get_shared_investigation(p_share_id text)
returns table (
  share_id text,
  title text,
  variable_id text,
  region_id text,
  period_start text,
  period_end text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.share_id, i.title, i.variable_id, i.region_id, i.period_start, i.period_end, i.created_at
  from public.investigations i
  where i.share_id = p_share_id
  limit 1;
$$;

revoke all on function public.get_shared_investigation(text) from public;
grant execute on function public.get_shared_investigation(text) to anon, authenticated;
