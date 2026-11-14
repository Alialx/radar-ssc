/**
 * Supabase connection settings. Server-only env vars (no NEXT_PUBLIC_ prefix):
 * every Supabase call goes through server actions or server components, so the
 * browser never needs the URL or key. When they are missing, accounts are
 * simply switched off and the guest experience is unchanged.
 */
export interface SupabaseConfig {
  url: string;
  key: string;
}

export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

export function isAuthConfigured(): boolean {
  return supabaseConfig() !== null;
}
