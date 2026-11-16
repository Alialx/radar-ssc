import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Server-only modules are replaced with fakes: these tests cover the action
// logic (consent, sign-in, validation, what is written). Row-level security
// itself is checked statically against the migration below.
const supabase = { current: null as FakeSupabase | null };
const user = { current: null as { id: string; email: string } | null };
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => supabase.current }));
vi.mock("@/lib/auth/user", () => ({ getCurrentUser: async () => user.current }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { publishToCommunity, removeCommunityPost } = await import("@/lib/community/actions");
const { toCommunityPost, PUBLISH_NOTICE } = await import("@/lib/community/schema");

/** Minimal chainable stand-in for the Supabase query builder. */
class FakeSupabase {
  inserts: Record<string, unknown>[] = [];
  existingPostId: string | null = null;
  deletedRows: { post_id: string }[] = [];
  /** Filters applied to the duplicate lookup, e.g. ["compare_region_id", "is", null]. */
  filters: unknown[][] = [];
  from = (table: string) => {
    expect(table).toBe("community_posts");
    const builder = {
      select: (_cols?: string, opts?: { count?: string; head?: boolean }) => (opts?.head ? Promise.resolve({ count: 0 }) : builder),
      eq: () => builder,
      filter: (...args: unknown[]) => {
        this.filters.push(args);
        return builder;
      },
      maybeSingle: async () => ({ data: this.existingPostId ? { post_id: this.existingPostId } : null }),
      insert: async (row: Record<string, unknown>) => {
        this.inserts.push(row);
        return { error: null };
      },
      delete: () => ({ eq: () => ({ select: async () => ({ data: this.deletedRows, error: null }) }) }),
    };
    return builder;
  };
}

const input = { variableId: "precipitation", regionId: "sarawak", from: "2005-01", to: "2024-12", title: "Rainfall in Sarawak", confirmed: true };

beforeEach(() => {
  supabase.current = new FakeSupabase();
  user.current = { id: "user-1", email: "someone@example.com" };
});

describe("publishToCommunity", () => {
  it("refuses to publish without explicit confirmation, before touching the database", async () => {
    const fake = supabase.current!;
    const result = await publishToCommunity({ ...input, confirmed: false });
    expect(result).toMatchObject({ ok: false, error: "consent_required" });
    expect(fake.inserts).toHaveLength(0);
  });

  it("needs accounts and a signed-in user", async () => {
    supabase.current = null;
    expect(await publishToCommunity(input)).toMatchObject({ ok: false, error: "not_configured" });
    supabase.current = new FakeSupabase();
    user.current = null;
    expect(await publishToCommunity(input)).toMatchObject({ ok: false, error: "signin_required" });
    expect(supabase.current.inserts).toHaveLength(0);
  });

  it("rejects selections Radar cannot analyse", async () => {
    expect(await publishToCommunity({ ...input, regionId: "atlantis" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await publishToCommunity({ ...input, from: "1990-01" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await publishToCommunity({ ...input, title: "   " })).toMatchObject({ ok: false, error: "invalid" });
  });

  it("writes only the public URL state and title, never account details or numbers", async () => {
    const result = await publishToCommunity(input);
    expect(result).toMatchObject({ ok: true, alreadyShared: false });
    const [row] = supabase.current!.inserts;
    expect(Object.keys(row).sort()).toEqual(["period_end", "period_start", "post_id", "region_id", "title", "variable_id"]);
    expect(JSON.stringify(row)).not.toContain("someone@example.com");
    expect(JSON.stringify(row)).not.toContain("user-1");
  });

  it("publishes a comparison with its second region, and looks up duplicates per second region", async () => {
    const result = await publishToCommunity({ ...input, regionId: "pahang", compareRegionId: "terengganu", title: "Pahang vs Terengganu" });
    expect(result).toMatchObject({ ok: true, alreadyShared: false });
    const [row] = supabase.current!.inserts;
    expect(row).toMatchObject({ region_id: "pahang", compare_region_id: "terengganu" });
    expect(supabase.current!.filters).toEqual([["compare_region_id", "eq", "terengganu"]]);

    supabase.current = new FakeSupabase();
    await publishToCommunity(input);
    expect(supabase.current.filters).toEqual([["compare_region_id", "is", null]]);
  });

  it("refuses a comparison Radar cannot make", async () => {
    expect(await publishToCommunity({ ...input, compareRegionId: "sarawak" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await publishToCommunity({ ...input, compareRegionId: "atlantis" })).toMatchObject({ ok: false, error: "invalid" });
    expect(supabase.current!.inserts).toHaveLength(0);
  });

  it("returns the existing post instead of publishing the same selection twice", async () => {
    supabase.current!.existingPostId = "AbCdEfGh12";
    expect(await publishToCommunity(input)).toEqual({ ok: true, postId: "AbCdEfGh12", alreadyShared: true });
    expect(supabase.current!.inserts).toHaveLength(0);
  });
});

describe("removeCommunityPost", () => {
  it("needs a signed-in owner and reports someone else's post as not found", async () => {
    user.current = null;
    expect(await removeCommunityPost("AbCdEfGh12")).toMatchObject({ ok: false });
    user.current = { id: "user-1", email: "" };
    // Row-level security returns no rows for a post the user does not own.
    expect(await removeCommunityPost("AbCdEfGh12")).toEqual({ ok: false, message: "That post was not found among yours." });
    supabase.current!.deletedRows = [{ post_id: "AbCdEfGh12" }];
    expect(await removeCommunityPost("AbCdEfGh12")).toEqual({ ok: true });
    expect(await removeCommunityPost("not-an-id")).toMatchObject({ ok: false });
  });
});

describe("community post mapping", () => {
  it("copies only public fields, even if a row carries more", () => {
    const post = toCommunityPost({
      post_id: "AbCdEfGh12",
      title: "t",
      variable_id: "precipitation",
      region_id: "sarawak",
      period_start: "2005-01",
      period_end: "2024-12",
      created_at: "2026-11-15T00:00:00Z",
      is_mine: null,
      ...({ user_id: "user-1", email: "someone@example.com" } as object),
    });
    expect(Object.keys(post).sort()).toEqual(["createdAt", "isMine", "period", "postId", "regionId", "title", "variableId"]);
    expect(post.isMine).toBe(false);
  });

  it("tells the user who will see a post before they confirm", () => {
    expect(PUBLISH_NOTICE).toMatch(/not signed in/);
    expect(PUBLISH_NOTICE).toMatch(/never your name or email/);
    expect(PUBLISH_NOTICE).toMatch(/saved investigations stay private/);
  });
});

describe("comparisons migration (0003)", () => {
  // Checkouts with core.autocrlf have CRLF line endings.
  const sql = readFileSync("supabase/migrations/0003_comparisons.sql", "utf8").replace(/\r\n/g, "\n");

  it("adds an optional, validated second region to both tables", () => {
    for (const table of ["investigations", "community_posts"]) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${table}\\s+add column if not exists compare_region_id text`));
      expect(sql).toMatch(new RegExp(`${table}_compare_differs check \\(compare_region_id is null or compare_region_id <> region_id\\)`));
    }
  });

  it("keeps one post per selection, counting the second region", () => {
    expect(sql).toMatch(/unique nulls not distinct \(user_id, variable_id, region_id, compare_region_id, period_start, period_end\)/);
  });

  it("returns the second region from both public functions, still without owner details", () => {
    for (const name of ["get_shared_investigation", "list_community_posts"]) {
      const fn = sql.slice(sql.indexOf(`create function public.${name}`));
      const returns = fn.slice(fn.indexOf("returns table"), fn.indexOf(")\nlanguage"));
      expect(returns).toMatch(/compare_region_id text/);
      expect(returns).not.toMatch(/user_id|email/);
      expect(fn).toMatch(/security definer/);
    }
    expect(sql).toMatch(/grant execute on function public\.get_shared_investigation\(text\) to anon, authenticated/);
    expect(sql).toMatch(/grant execute on function public\.list_community_posts\(integer, timestamptz\) to anon, authenticated/);
  });

  it("adds no new table policies", () => {
    expect(sql).not.toMatch(/create policy/);
  });
});

describe("community_posts migration (database-side rules)", () => {
  // Checkouts with core.autocrlf have CRLF line endings.
  const sql = readFileSync("supabase/migrations/0002_community_posts.sql", "utf8").replace(/\r\n/g, "\n");

  it("enables row-level security with owner-only policies and no update or public table read", () => {
    expect(sql).toMatch(/alter table public\.community_posts enable row level security/);
    const policies = [...sql.matchAll(/create policy "[^"]+" on public\.community_posts\s+for (\w+) to (\w+)/g)].map((m) => `${m[1]}:${m[2]}`);
    expect(policies.sort()).toEqual(["delete:authenticated", "insert:authenticated", "select:authenticated"]);
    for (const m of sql.matchAll(/create policy[\s\S]*?;/g)) expect(m[0]).toMatch(/auth\.uid\(\)\) = user_id/);
  });

  it("serves the public feed through a function that never returns the owner", () => {
    const fn = sql.slice(sql.indexOf("create or replace function public.list_community_posts"));
    const returns = fn.slice(fn.indexOf("returns table"), fn.indexOf(")\nlanguage"));
    expect(returns).not.toMatch(/user_id|email/);
    expect(fn).toMatch(/grant execute on function public\.list_community_posts\(integer, timestamptz\) to anon, authenticated/);
  });

  it("does not touch the private investigations table", () => {
    expect(sql).not.toMatch(/public\.investigations\b/);
  });
});
