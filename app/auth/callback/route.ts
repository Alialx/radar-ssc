import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * OAuth return point (Google). Supabase redirects here with ?code=; we
 * exchange it for a session (sets the auth cookies) and send the user back to
 * where they started. Must be listed under Supabase → Authentication → URL
 * Configuration → Redirect URLs.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = supabase ? await supabase.auth.exchangeCodeForSession(code) : { error: true };
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  const failed = new URL("/sign-in", origin);
  failed.searchParams.set("error", searchParams.get("error") === "access_denied" ? "cancelled" : "oauth");
  failed.searchParams.set("next", next);
  return NextResponse.redirect(failed);
}
