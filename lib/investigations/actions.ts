"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { generateShareId, MAX_INVESTIGATIONS_PER_USER, SHARE_ID_PATTERN, TitleSchema, validateInvestigationState } from "./schema";

export type SaveResult =
  | { ok: true; shareId: string }
  | { ok: false; error: "signin_required" | "not_configured" | "invalid" | "limit" | "failed"; message: string };

/** Saves the current analysis or comparison (URL state only) for the signed-in user. */
export async function saveInvestigation(input: {
  variableId: string;
  regionId: string;
  /** Second region of a comparison. */
  compareRegionId?: string;
  from: string;
  to: string;
  title: string;
}): Promise<SaveResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "not_configured", message: "Accounts are not set up on this deployment." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signin_required", message: "Sign in to save investigations." };

  const checked = validateInvestigationState(input);
  if (!checked.ok) return { ok: false, error: "invalid", message: checked.reason };
  const title = TitleSchema.safeParse(input.title);
  if (!title.success) return { ok: false, error: "invalid", message: title.error.issues[0]?.message ?? "Invalid title." };

  const { count } = await supabase.from("investigations").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_INVESTIGATIONS_PER_USER) {
    return { ok: false, error: "limit", message: `You can keep up to ${MAX_INVESTIGATIONS_PER_USER} investigations. Delete some to save more.` };
  }

  const { state } = checked;
  for (let attempt = 0; attempt < 3; attempt++) {
    const shareId = generateShareId();
    const { error } = await supabase.from("investigations").insert({
      share_id: shareId,
      title: title.data,
      variable_id: state.variableId,
      region_id: state.regionId,
      ...(state.compareRegionId ? { compare_region_id: state.compareRegionId } : {}),
      period_start: state.period.start,
      period_end: state.period.end,
    });
    if (!error) {
      revalidatePath("/investigations");
      return { ok: true, shareId };
    }
    if (error.code !== "23505") break; // retry only on a share-id collision
  }
  return { ok: false, error: "failed", message: "Could not save right now. Please try again." };
}

export async function renameInvestigation(shareId: string, rawTitle: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase || !SHARE_ID_PATTERN.test(shareId)) return { ok: false, message: "Not available." };
  const title = TitleSchema.safeParse(rawTitle);
  if (!title.success) return { ok: false, message: title.error.issues[0]?.message };
  // Row-level security restricts the update to the owner's rows.
  const { error } = await supabase.from("investigations").update({ title: title.data }).eq("share_id", shareId);
  if (error) return { ok: false, message: "Could not rename. Please try again." };
  revalidatePath("/investigations");
  return { ok: true };
}

export async function deleteInvestigation(shareId: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createSupabaseServerClient();
  if (!supabase || !SHARE_ID_PATTERN.test(shareId)) return { ok: false, message: "Not available." };
  const { error } = await supabase.from("investigations").delete().eq("share_id", shareId);
  if (error) return { ok: false, message: "Could not delete. Please try again." };
  revalidatePath("/investigations");
  return { ok: true };
}
