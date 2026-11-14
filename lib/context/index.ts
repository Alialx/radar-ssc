import registryJson from "@/data/context/registry.json";
import { parseYearMonth } from "@/lib/utils/dates";
import type { Period } from "@/lib/evidence/schema";
import { ContextRegistrySchema, type ContextDataset } from "./schema";

export type { ContextDataset } from "./schema";

const registry = ContextRegistrySchema.parse(registryJson);

export interface ContextMatch {
  dataset: ContextDataset;
  /** Whole calendar years shared with the selected period, or null when none. */
  overlap: { start: number; end: number } | null;
}

/** At most this many context datasets are ever suggested for one selection. */
export const MAX_CONTEXT_SUGGESTIONS = 3;

/**
 * Approved context datasets for a variable and region, with their overlap
 * against the period. Only datasets at the same geography as the region are
 * returned, so national figures are never set against a state series.
 */
export function contextFor(variableId: string, regionId: string, period?: Period): ContextMatch[] {
  return registry.datasets
    .filter((d) => d.geography === "state" && d.regions.includes(regionId) && d.relatedVariables.includes(variableId))
    .slice(0, MAX_CONTEXT_SUGGESTIONS)
    .map((dataset) => ({ dataset, overlap: period ? yearOverlap(dataset.coverage, period) : null }));
}

export function yearOverlap(coverage: { start: number; end: number }, period: Period): { start: number; end: number } | null {
  const start = Math.max(coverage.start, parseYearMonth(period.start).year);
  const end = Math.min(coverage.end, parseYearMonth(period.end).year);
  return start <= end ? { start, end } : null;
}
