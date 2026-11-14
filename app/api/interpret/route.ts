/**
 * POST /api/interpret — the only AI call (Milestone 4). Server-only: the
 * Anthropic key is read from process.env here and never reaches the client.
 * Until it is implemented, callers use the deterministic fallback reading.
 */
export async function POST() {
  return Response.json({ error: "not_implemented", fallback: true }, { status: 501 });
}
