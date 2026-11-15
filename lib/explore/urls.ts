/**
 * Journey URLs. Every selection lives in the URL (variable, region, from, to),
 * so Back, refresh and Copy link keep the state on every step.
 */
import type { Period } from "@/lib/evidence/schema";

export interface JourneyState {
  variableId?: string;
  regionId?: string;
  period?: Period | null;
}

function query(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter((e): e is [string, string] => e[1] !== undefined);
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
}

function periodParams(period?: Period | null) {
  return { from: period?.start, to: period?.end };
}

/** Step 1, with the current choices carried along. */
export function variableStepUrl({ variableId, regionId, period }: JourneyState = {}): string {
  return `/explore${query({ variable: variableId, region: regionId, ...periodParams(period) })}`;
}

/** Step 2; `region` preselects a state. */
export function regionStepUrl(variableId: string, { regionId, period }: Omit<JourneyState, "variableId"> = {}): string {
  return `/explore/${variableId}${query({ region: regionId, ...periodParams(period) })}`;
}

/** Step 3. */
export function periodStepUrl(variableId: string, regionId: string, period?: Period | null): string {
  return `/explore/${variableId}/${regionId}/setup${query(periodParams(period))}`;
}

/** Step 4. */
export function analysisUrl(variableId: string, regionId: string, period: Period): string {
  return `/explore/${variableId}/${regionId}${query(periodParams(period))}`;
}

/** Query string (with "?") that carries region and period forward from step 1. */
export function carryQuery({ regionId, period }: Omit<JourneyState, "variableId">): string {
  return query({ region: regionId, ...periodParams(period) });
}

/** Comparison of up to two regions (b optional) on one variable and matched period. */
export function compareUrl(variableId: string, regionA: string, regionB?: string | null, period?: Period | null): string {
  return `/compare${query({ variable: variableId, a: regionA, b: regionB ?? undefined, ...periodParams(period) })}`;
}
