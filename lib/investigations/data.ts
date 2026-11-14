import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SHARE_ID_PATTERN, type SavedInvestigation } from "./schema";

interface Row {
  share_id: string;
  title: string;
  variable_id: string;
  region_id: string;
  period_start: string;
  period_end: string;
  created_at: string;
}

const COLUMNS = "share_id, title, variable_id, region_id, period_start, period_end, created_at";

function fromRow(row: Row): SavedInvestigation {
  return {
    shareId: row.share_id,
    title: row.title,
    variableId: row.variable_id,
    regionId: row.region_id,
    period: { start: row.period_start, end: row.period_end },
    createdAt: row.created_at,
  };
}

/** The signed-in user's investigations, newest first (row-level security limits rows to the owner). */
export async function listMyInvestigations(): Promise<SavedInvestigation[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("investigations").select(COLUMNS).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(`Could not load investigations: ${error.message}`);
  return (data as Row[]).map(fromRow);
}

/** One shared investigation by share id, readable by anyone with the link. */
export async function getSharedInvestigation(shareId: string): Promise<SavedInvestigation | null> {
  if (!SHARE_ID_PATTERN.test(shareId)) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_shared_investigation", { p_share_id: shareId });
  if (error) throw new Error(`Could not load shared investigation: ${error.message}`);
  const row = (data as Row[] | null)?.[0];
  return row ? fromRow(row) : null;
}
