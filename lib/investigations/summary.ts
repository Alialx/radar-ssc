/**
 * Card summary for a saved or shared investigation: names, period and the
 * verdict, recomputed from the catalogue data with the same analysis as the
 * result page. Nothing is stored; if the data no longer supports the
 * selection, the card says why instead of showing a result.
 */
import { analyze } from "@/lib/analysis";
import { getProduct, getRegion, getVariable, loadSeries, readinessFor } from "@/lib/catalogue";
import { stateEmojiSrc } from "@/lib/catalogue/stateEmoji";
import { compareRegions } from "@/lib/compare/compare";
import { differenceVerdict } from "@/lib/compare/walkthrough";
import { formatSigned, perDecade, unitDigits, VERDICT_PLAIN } from "@/lib/explore/format";
import { formatPeriod } from "@/lib/explore/period";
import { analysisPath, validateInvestigationState, type InvestigationState } from "./schema";

export type VerdictDirection = "up" | "down" | "flat";

export interface InvestigationSummary {
  href: string | null;
  variableId: string;
  variableLabel: string;
  regionName: string;
  emojiSrc: string;
  /** Second region, for a comparison. */
  compare?: { regionName: string; emojiSrc: string };
  periodLabel: string;
  /** Present only when the selection can still be analysed. */
  verdict?: { label: string; direction: VerdictDirection; rate?: string };
  /** Why it can no longer be opened (the data changed), if so. */
  unavailable?: string;
}

export function summarizeInvestigation(state: InvestigationState): InvestigationSummary {
  const variable = getVariable(state.variableId);
  const compare = state.compareRegionId
    ? { id: state.compareRegionId, regionName: getRegion(state.compareRegionId)?.name ?? state.compareRegionId, emojiSrc: stateEmojiSrc(state.compareRegionId) }
    : undefined;
  const base: Omit<InvestigationSummary, "href"> = {
    variableId: state.variableId,
    variableLabel: variable?.label ?? state.variableId,
    regionName: getRegion(state.regionId)?.name ?? state.regionId,
    emojiSrc: stateEmojiSrc(state.regionId),
    ...(compare ? { compare: { regionName: compare.regionName, emojiSrc: compare.emojiSrc } } : {}),
    periodLabel: formatPeriod(state.period),
  };
  const checked = validateInvestigationState({
    variableId: state.variableId,
    regionId: state.regionId,
    compareRegionId: state.compareRegionId,
    from: state.period.start,
    to: state.period.end,
  });
  if (!checked.ok) return { ...base, href: null, unavailable: checked.reason };

  const units = getProduct(variable?.productId)?.displayUnits ?? "";
  const seriesA = loadSeries(readinessFor(state.regionId, state.variableId));
  if (compare) {
    // A comparison card shows the difference test, the only evidence that the trends differ.
    const comparison = compareRegions(seriesA, loadSeries(readinessFor(compare.id, state.variableId)), checked.state.period);
    const d = comparison.difference;
    const direction: VerdictDirection = d.verdict === "significant_increase" ? "up" : d.verdict === "significant_decrease" ? "down" : "flat";
    const rate = d.status === "ok" && d.slopePerYear !== undefined ? `gap ${formatSigned(perDecade(d.slopePerYear), unitDigits(units))} ${units} / decade` : undefined;
    return { ...base, href: analysisPath(checked.state), verdict: { label: differenceVerdict(d.verdict, base.regionName, compare.regionName).label, direction, rate } };
  }

  const result = analyze(seriesA, checked.state.period);
  const direction: VerdictDirection =
    result.verdict === "significant_increase" ? "up" : result.verdict === "significant_decrease" ? "down" : "flat";
  const rate =
    result.status === "ok" && result.slopePerYear !== undefined
      ? `${formatSigned(perDecade(result.slopePerYear), unitDigits(units))} ${units} / decade`
      : undefined;
  return { ...base, href: analysisPath(checked.state), verdict: { label: VERDICT_PLAIN[result.verdict].label, direction, rate } };
}
