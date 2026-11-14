"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "./redirect";

export interface AuthFormState {
  error?: string;
  email?: string;
}

const CredentialsSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
  mode: z.enum(["sign-in", "sign-up"]),
});

/**
 * Email + password sign-in / sign-up. No confirmation email is sent: the
 * Supabase project must have "Confirm email" switched off (see docs/accounts.md).
 */
export async function authenticate(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const parsed = CredentialsSchema.safeParse({ email, password: formData.get("password"), mode: formData.get("mode") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your details.", email };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Accounts are not set up on this deployment.", email };

  const { email: validEmail, password, mode } = parsed.data;
  if (mode === "sign-up") {
    const { data, error } = await supabase.auth.signUp({ email: validEmail, password });
    if (error) return { error: friendly(error.message), email };
    if (!data.session) {
      return { error: "Account created, but this project still requires email confirmation. Ask the site owner to switch it off.", email };
    }
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email: validEmail, password });
    // Same message for unknown email and wrong password: no account enumeration.
    if (error) return { error: "Email or password is incorrect.", email };
  }

  redirect(safeNextPath(formData.get("next")));
}

/**
 * Starts Google sign-in (OAuth with PKCE, handled by Supabase). The PKCE
 * verifier is stored in a cookie here; /auth/callback exchanges the returned
 * code for a session. The Google client id/secret live in Supabase, not here.
 */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const next = safeNextPath(formData.get("next"));
  if (!supabase) redirect(`/sign-in?error=not_configured`);

  const callback = new URL("/auth/callback", await siteOrigin());
  callback.searchParams.set("next", next);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) redirect(`/sign-in?error=oauth&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

/** Public origin for OAuth redirects: SITE_URL when set (production), else the request's own host (local dev). */
async function siteOrigin(): Promise<string> {
  const configured = process.env.SITE_URL;
  if (configured) return new URL(configured).origin;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signOut(formData: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase?.auth.signOut();
  redirect(safeNextPath(formData.get("next"), "/"));
}

function friendly(message: string): string {
  if (/already registered|already exists/i.test(message)) return "An account with this email already exists. Sign in instead.";
  if (/rate limit/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  if (/password/i.test(message)) return message;
  return "Could not create the account. Please try again.";
}
