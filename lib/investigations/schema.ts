/**
 * What a saved investigation is: the URL state of an analysis (variable,
 * region, period) plus a title. No numbers are stored; opening a saved or
 * shared investigation always recomputes from the catalogue data.
 */
import { z } from "zod";
import { getRegion, getVariable, isSelectable, readinessFor } from "@/lib/catalogue";
import type { Period } from "@/lib/evidence/schema";
import { formatPeriod, parsePeriod } from "@/lib/explore/period";

export const SHARE_ID_PATTERN = /^[A-Za-z0-9]{10}$/;
export const MAX_INVESTIGATIONS_PER_USER = 100;

export const TitleSchema = z
  .string()
  .trim()
  .min(1, "Give the investigation a title.")
  .max(120, "Keep the title under 120 characters.");

export interface InvestigationState {
  variableId: string;
  regionId: string;
  period: Period;
}

export interface SavedInvestigation extends InvestigationState {
  shareId: string;
  title: string;
  createdAt: string;
}

/**
 * Checks that an investigation points at something Radar can analyse today:
 * a known variable, a Ready/Limited region for it, and a period inside the
 * valid record. Returns a reason when it does not.
 */
export function validateInvestigationState(input: {
  variableId: unknown;
  regionId: unknown;
  from: unknown;
  to: unknown;
}): { ok: true; state: InvestigationState } | { ok: false; reason: string } {
  if (typeof input.variableId !== "string" || !getVariable(input.variableId)) return { ok: false, reason: "Unknown variable." };
  if (typeof input.regionId !== "string" || !getRegion(input.regionId)) return { ok: false, reason: "Unknown region." };
  const entry = readinessFor(input.regionId, input.variableId);
  if (!isSelectable(entry.readiness) || !entry.validPeriod) return { ok: false, reason: "This region has no data for the variable yet." };
  const period = parsePeriod(input.from, input.to, entry.validPeriod);
  if (!period) return { ok: false, reason: "The period is outside the valid record." };
  return { ok: true, state: { variableId: input.variableId, regionId: input.regionId, period } };
}

export function analysisPath(state: InvestigationState): string {
  return `/explore/${state.variableId}/${state.regionId}?from=${state.period.start}&to=${state.period.end}`;
}

export function defaultTitle(state: InvestigationState): string {
  const variable = getVariable(state.variableId)?.label ?? state.variableId;
  const region = getRegion(state.regionId)?.name ?? state.regionId;
  return `${variable} in ${region}, ${formatPeriod(state.period)}`;
}

/** Unguessable 10-character share id (base62, ~59 bits). */
export function generateShareId(randomBytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  while (id.length < 10) {
    for (const byte of randomBytes(16)) {
      // Rejection sampling keeps the distribution uniform (248 = 4 × 62).
      if (byte < 248 && id.length < 10) id += alphabet[byte % 62];
    }
  }
  return id;
}
