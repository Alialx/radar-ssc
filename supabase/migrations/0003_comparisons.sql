-- Comparisons (CLAUDE.md screen 6 and 8): a saved investigation or Community
-- post may name a second region. Run once in the Supabase SQL editor after
-- 0001 and 0002.
--
-- Still URL state only: the second region joins variable, region and period.
-- No measurements or statistics are stored; both regions and the difference
-- test are recomputed from the catalogue data whenever a card or link opens.

alter table public.investigations
  add column if not exists compare_region_id text
    check (compare_region_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$');
alter table public.investigations drop constraint if exists investigations_compare_differs;
alter table public.investigations
  add constraint investigations_compare_differs check (compare_region_id is null or compare_region_id <> region_id);

alter table public.community_posts
  add column if not exists compare_region_id text
    check (compare_region_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$');
alter table public.community_posts drop constraint if exists community_posts_compare_differs;
alter table public.community_posts
  add constraint community_posts_compare_differs check (compare_region_id is null or compare_region_id <> region_id);

-- One post per user per selection, now including the second region. NULLS NOT
-- DISTINCT keeps a single-region post unique too (Postgres 15+).
alter table public.community_posts drop constraint if exists community_posts_one_per_selection;
alter table public.community_posts
  add constraint community_posts_one_per_selection
    unique nulls not distinct (user_id, variable_id, region_id, compare_region_id, period_start, period_end);

-- The two read functions return the new column. Their result type changes,
-- so they are dropped and recreated (grants are restated below).
drop function if exists public.get_shared_investigation(text);
create function public.get_shared_investigation(p_share_id text)
returns table (
  share_id text,
  title text,
  variable_id text,
  region_id text,
  compare_region_id text,
  period_start text,
  period_end text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.share_id, i.title, i.variable_id, i.region_id, i.compare_region_id, i.period_start, i.period_end, i.created_at
  from public.investigations i
  where i.share_id = p_share_id
  limit 1;
$$;

revoke all on function public.get_shared_investigation(text) from public;
grant execute on function public.get_shared_investigation(text) to anon, authenticated;

drop function if exists public.list_community_posts(integer, timestamptz);
create function public.list_community_posts(p_limit integer default 50, p_before timestamptz default null)
returns table (
  post_id text,
  title text,
  variable_id text,
  region_id text,
  compare_region_id text,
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
  select p.post_id, p.title, p.variable_id, p.region_id, p.compare_region_id, p.period_start, p.period_end, p.created_at,
         coalesce(p.user_id = auth.uid(), false) as is_mine
  from public.community_posts p
  where p_before is null or p.created_at < p_before
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.list_community_posts(integer, timestamptz) from public;
grant execute on function public.list_community_posts(integer, timestamptz) to anon, authenticated;
