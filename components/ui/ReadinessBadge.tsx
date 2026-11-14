import type { Readiness } from "@/lib/evidence/schema";
import { Badge } from "./Badge";

const LABEL: Record<Readiness, string> = { ready: "Ready", limited: "Limited", coming_soon: "Coming soon" };
const TONE = { ready: "selected", limited: "warn", coming_soon: "neutral" } as const;

export function ReadinessBadge({ readiness }: { readiness: Readiness }) {
  return <Badge tone={TONE[readiness]}>{LABEL[readiness]}</Badge>;
}
