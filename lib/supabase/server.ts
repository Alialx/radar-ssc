import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseConfig } from "./config";

/**
 * Supabase client for server components and server actions, bound to the
 * request's auth cookies. Returns null when accounts are not configured.
 * Server components cannot write cookies; proxy.ts refreshes the session
 * before rendering, so the swallowed write below is expected there.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const config = supabaseConfig();
  if (!config) return null;
  // Auth checks compare token expiry with Date.now(), which Cache Components
  // forbids during any prerender (including cookie-aware prefetch prerenders).
  // connection() defers everything below to real request time.
  await connection();
  const cookieStore = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there.
        }
      },
    },
  });
}
