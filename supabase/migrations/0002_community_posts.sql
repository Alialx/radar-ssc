-- Community posts: investigations a user has explicitly published for other
-- Radar users to see. Run once in the Supabase SQL editor after 0001.
--
-- A post is a separate, public copy of an investigation's URL state (variable,
-- region, period) plus a title. Publishing never changes a private saved
-- investigation, and deleting a post never deletes one. No measurements or
-- statistics are stored: the feed recomputes them from the catalogue data.

create table if not exists public.community_posts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id      text not null unique check (post_id ~ '^[A-Za-z0-9]{10}$'),
  title        text not null check (char_length(title) between 1 and 120),
  variable_id  text not null check (variable_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  region_id    text not null check (region_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  period_start text not null check (period_start ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  period_end   text not null check (period_end ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at   timestamptz not null default now(),
  constraint community_posts_period_order check (period_start <= period_end),
  -- One post per user per selection, so a double click cannot publish twice.
  constraint community_posts_one_per_selection unique (user_id, variable_id, region_id, period_start, period_end)
);

create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

-- Row-level security: the table is readable and writable only by the owner.
-- Everyone else (including guests) reads the feed through list_community_posts,
-- which never returns user_id or any account detail.
alter table public.community_posts enable row level security;

drop policy if exists "Owners read their posts" on public.community_posts;
create policy "Owners read their posts" on public.community_posts
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Owners publish posts" on public.community_posts;
create policy "Owners publish posts" on public.community_posts
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Owners remove their posts" on public.community_posts;
create policy "Owners remove their posts" on public.community_posts
  for delete to authenticated using ((select auth.uid()) = user_id);

-- No update policy: a post is published as it is, and removed to change it.

-- Public feed, newest first. Returns only what a shared investigation needs,
-- plus is_mine so owners can remove their own posts from the feed.
create or replace function public.list_community_posts(p_limit integer default 50, p_before timestamptz default null)
returns table (
  post_id text,
  title text,
  variable_id text,
  region_id text,
  period_start text,
  period_end text,
  created_at timestamptz,
  is_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.post_id, p.title, p.variable_id, p.region_id, p.period_start, p.period_end, p.created_at,
         coalesce(p.user_id = auth.uid(), false) as is_mine
  from public.community_posts p
  where p_before is null or p.created_at < p_before
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.list_community_posts(integer, timestamptz) from public;
grant execute on function public.list_community_posts(integer, timestamptz) to anon, authenticated;
