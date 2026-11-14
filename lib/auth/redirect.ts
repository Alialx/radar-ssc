/**
 * Only same-site relative paths are accepted as a post-sign-in destination,
 * so ?next= cannot be used to send users to another site.
 */
export function safeNextPath(value: unknown, fallback = "/explore"): string {
  if (typeof value !== "string" || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
