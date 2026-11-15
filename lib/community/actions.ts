"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/user";
import { generateShareId, TitleSchema, validateInvestigationState } from "@/lib/investigations/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_POSTS_PER_USER, POST_ID_PATTERN } from "./schema";

export type PublishResult =
  | { ok: true; postId: string; alreadyShared: boolean }
  | { ok: false; error: "consent_required" | "signin_required" | "not_configured" | "invalid" | "limit" | "failed"; message: string };

/**
 * Publishes the current analysis to the Community page. This is a separate,
 * explicit action: it requires `confirmed: true` (the user saw the visibility
 * notice) and never touches the user's private saved investigations.
 */
export async function publishToCommunity(input: {
  variableId: string;
  regionId: string;
  /** Second region of a comparison. */
  compareRegionId?: string;
  from: string;
  to: string;
  title: string;
  confirmed: boolean;
}): Promise<PublishResult> {
  if (input.confirmed !== true) {
    return { ok: false, error: "consent_required", message: "Confirm that this investigation will be visible to other Radar users." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "not_configured", message: "Community sharing is not set up on this deployment." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signin_required", message: "Sign in to share to the Community." };

  const checked = validateInvestigationState(input);
  if (!checked.ok) return { ok: false, error: "invalid", message: checked.reason };
  const title = TitleSchema.safeParse(input.title);
  if (!title.success) return { ok: false, error: "invalid", message: title.error.issues[0]?.message ?? "Invalid title." };
  const { state } = checked;

  // Already shared by this user? (Row-level security limits the lookup to their own posts.)
  const existing = await supabase
    .from("community_posts")
    .select("post_id")
    .eq("variable_id", state.variableId)
    .eq("region_id", state.regionId)
    .filter("compare_region_id", state.compareRegionId ? "eq" : "is", state.compareRegionId ?? null)
    .eq("period_start", state.period.start)
    .eq("period_end", state.period.end)
    .maybeSingle();
  if (existing.data?.post_id) return { ok: true, postId: existing.data.post_id as string, alreadyShared: true };

  const { count } = await supabase.from("community_posts").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_POSTS_PER_USER) {
    return { ok: false, error: "limit", message: `You can share up to ${MAX_POSTS_PER_USER} investigations. Remove one to share another.` };
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const postId = generateShareId();
    const { error } = await supabase.from("community_posts").insert({
      post_id: postId,
      title: title.data,
      variable_id: state.variableId,
      region_id: state.regionId,
      ...(state.compareRegionId ? { compare_region_id: state.compareRegionId } : {}),
      period_start: state.period.start,
      period_end: state.period.end,
    });
    if (!error) {
      revalidatePath("/community");
      revalidatePath("/investigations");
      return { ok: true, postId, alreadyShared: false };
    }
    if (error.code !== "23505") break; // retry only on an id collision
  }
  return { ok: false, error: "failed", message: "Could not share right now. Please try again." };
}

/** Removes one of the user's own posts from the Community page. Their saved investigations are untouched. */
export async function removeCommunityPost(postId: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase || !POST_ID_PATTERN.test(postId)) return { ok: false, message: "Not available." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Sign in to manage your posts." };
  // Row-level security limits the delete to the owner's rows; nothing is
  // returned for someone else's post, so it reports "not found".
  const { data, error } = await supabase.from("community_posts").delete().eq("post_id", postId).select("post_id");
  if (error) return { ok: false, message: "Could not remove it. Please try again." };
  if (!data || data.length === 0) return { ok: false, message: "That post was not found among yours." };
  revalidatePath("/community");
  revalidatePath("/investigations");
  return { ok: true };
}
