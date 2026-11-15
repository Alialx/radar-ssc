import "server-only";
import { UNDEFINED_COLUMN } from "@/lib/investigations/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FEED_PAGE_SIZE, toCommunityPost, type CommunityPost } from "./schema";

/**
 * The public feed, newest first. Read through list_community_posts, which
 * returns no owner details; private saved investigations are never included.
 * Future filters (region, variable, period, direction) belong in this options
 * object and in the SQL function, not in the page.
 */
export async function listCommunityPosts({ limit = FEED_PAGE_SIZE }: { limit?: number } = {}): Promise<CommunityPost[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc("list_community_posts", { p_limit: limit, p_before: null });
  if (error) throw new Error(`Could not load community posts: ${error.message}`);
  return ((data ?? []) as Parameters<typeof toCommunityPost>[0][]).map(toCommunityPost);
}

/** The signed-in user's own posts (row-level security limits rows to the owner). */
export async function listMyCommunityPosts(): Promise<CommunityPost[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const base = "post_id, title, variable_id, region_id, period_start, period_end, created_at";
  const query = (columns: string) => supabase.from("community_posts").select(columns).order("created_at", { ascending: false }).limit(100);
  let { data, error } = await query(`${base}, compare_region_id`);
  // Before migration 0003 there are no comparison posts.
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await query(base));
  if (error) throw new Error(`Could not load your community posts: ${error.message}`);
  return ((data ?? []) as unknown as Parameters<typeof toCommunityPost>[0][]).map((row) => toCommunityPost({ ...row, is_mine: true }));
}
