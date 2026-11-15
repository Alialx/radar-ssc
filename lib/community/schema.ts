/**
 * Community posts: investigations a signed-in user has explicitly published.
 * A post is a public copy of the URL state (variable, region, period) and a
 * title. It never carries account details and never changes a private saved
 * investigation. Numbers are recomputed from the catalogue when shown.
 */
import type { Period } from "@/lib/evidence/schema";
import type { InvestigationState } from "@/lib/investigations/schema";

export const POST_ID_PATTERN = /^[A-Za-z0-9]{10}$/;
export const MAX_POSTS_PER_USER = 50;
export const FEED_PAGE_SIZE = 50;

export interface CommunityPost extends InvestigationState {
  postId: string;
  title: string;
  createdAt: string;
  /** True only for the signed-in owner, so they can remove it. */
  isMine: boolean;
}

/** What publishing tells the user about visibility; shown before they confirm. */
export const PUBLISH_NOTICE =
  "Anyone who opens Radar's Community page will see this investigation, including people who are not signed in. It shows the title, variable, region and period, never your name or email. Your saved investigations stay private.";

interface Row {
  post_id: string;
  title: string;
  variable_id: string;
  region_id: string;
  compare_region_id?: string | null;
  period_start: string;
  period_end: string;
  created_at: string;
  is_mine?: boolean | null;
}

/**
 * Maps a database row to a post, copying only the public fields. Anything else
 * on the row (an owner id, an email) is dropped, so it can never reach a page.
 */
export function toCommunityPost(row: Row): CommunityPost {
  const period: Period = { start: row.period_start, end: row.period_end };
  return {
    postId: row.post_id,
    title: row.title,
    variableId: row.variable_id,
    regionId: row.region_id,
    ...(row.compare_region_id ? { compareRegionId: row.compare_region_id } : {}),
    period,
    createdAt: row.created_at,
    isMine: row.is_mine === true,
  };
}
