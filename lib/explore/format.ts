/**
 * Display formatting and the deterministic plain-language summary (the
 * no-AI reading, CLAUDE.md section 9). Every number comes from the analysis.
 */
import { VERDICT_WORDING, type AnalysisResult } from "@/lib/analysis";
import type { Readiness } from "@/lib/evidence/schema";
import { formatPeriod } from "./period";

/**
 * Decimals for values in these display units. Rainfall (mm/month) reads fine
 * at one decimal; aerosol optical depth is ~0.1–1, so it needs three.
 */
export function unitDigits(units: string): number {
  return units === "AOD" ? 3 : 1;
}

/** "grid cells" for gridded products (e.g. IMERG 0.1°), "pixels" for km-scale retrievals (e.g. MAIAC 1 km). */
export function cellWord(product: { spatialResolution: string }): string {
  return /km/.test(product.spatialResolution) ? "pixels" : "grid cells";
}

export function formatSigned(value: number, digits = 1): string {
  const fixed = Math.abs(value).toFixed(digits);
  if (Number(fixed) === 0) return (0).toFixed(digits);
  return `${value > 0 ? "+" : "−"}${fixed}`;
}

export function formatP(p: number): string {
  return p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`;
}

export function perDecade(perYear: number): number {
  return perYear * 10;
}

export interface SummaryContext {
  readiness?: Readiness;
  /** Months in the period with a value but under 80% spatial coverage (MAIAC keeps them). */
  lowCoverage?: number;
  /** The product keeps low-coverage months, so "valid" would overstate them. */
  keepsLowCoverage?: boolean;
}

/** AOD is a column measurement; the reading must never pass it off as air quality (CLAUDE.md section 9). */
export const AOD_NOTE = "AOD measures aerosols in the whole air column, not the air people breathe at ground level.";

/** Disclosures every reading of this result must carry: Limited readiness, low-coverage months, what AOD is. */
function summaryNotes(place: string, units: string, context: SummaryContext): string[] {
  const notes: string[] = [];
  const low = context.lowCoverage ?? 0;
  if (low > 0) {
    notes.push(
      `In ${low} of those months, retrievals covered less than 80% of ${place} (mostly because of cloud), so they may not represent the whole state.`,
    );
  }
  if (context.readiness === "limited" && !context.keepsLowCoverage) {
    notes.push(`${place} is Limited: it covers few satellite grid cells, so read this as a local estimate rather than a firm state-wide finding.`);
  }
  if (units === "AOD") notes.push(AOD_NOTE);
  return notes;
}

export function plainSummary(result: AnalysisResult, place: string, variable: string, units: string, context: SummaryContext = {}): string {
  const when = formatPeriod(result.period);
  const coverage = `${result.coverage.valid} of ${result.coverage.expected} months had ${context.keepsLowCoverage ? "a value" : "valid data"}`;
  const notes = summaryNotes(place, units, context);
  const tail = notes.length ? ` ${notes.join(" ")}` : "";
  if (result.verdict === "not_testable" || result.slopePerYear === undefined || result.pValue === undefined) {
    return `${`${variable} in ${place}, ${when}: ${coverage}, which is not enough to test for a trend. ${result.reason ?? ""}`.trim()}${tail}`;
  }
  const d = unitDigits(units);
  const rate = `${formatSigned(perDecade(result.slopePerYear), d)} ${units} per decade`;
  const ci = result.slopeCI95 ? ` (95% CI ${formatSigned(perDecade(result.slopeCI95[0]), d)} to ${formatSigned(perDecade(result.slopeCI95[1]), d)})` : "";
  const size =
    result.changePercentOfMean !== undefined ? ` Over the period that is about ${formatSigned(result.changePercentOfMean, 0)}% of the average month.` : "";
  return `${variable} in ${place}, ${when}: the estimated trend is ${rate}${ci}. ${VERDICT_WORDING[result.verdict].label} (${formatP(result.pValue)}). ${VERDICT_WORDING[result.verdict].summary}${size} ${coverage}.${tail}`;
}

/** Plain verdict wording for the analysis cards (never colour alone). */
export const VERDICT_PLAIN: Record<AnalysisResult["verdict"], { label: string; note?: string }> = {
  significant_increase: { label: "Significant increase" },
  significant_decrease: { label: "Significant decrease" },
  not_yet_significant: { label: "Not yet significant", note: "A change may be present, but the evidence isn't strong enough yet." },
  no_detectable_trend: { label: "No detectable trend", note: "This is not proof of no change." },
  not_testable: { label: "Not enough data to test" },
};

/** Rounded for reading: whole numbers from 10 up, otherwise the units' decimals. */
function about(value: number, digits: number): string {
  const abs = Math.abs(value);
  return abs >= 10 ? String(Math.round(abs)) : abs.toFixed(digits);
}

/** "About 18 mm/month more each decade; over the whole period that is roughly 20% of the average month." */
export function rateSentence(result: AnalysisResult, units: string): string | null {
  if (result.status !== "ok" || result.slopePerYear === undefined) return null;
  const decade = perDecade(result.slopePerYear);
  const amount = about(decade, unitDigits(units));
  if (Number(amount) === 0) return "Close to zero change each decade.";
  const first = `About ${amount} ${units} ${decade > 0 ? "more" : "less"} each decade`;
  if (result.changePercentOfMean === undefined) return `${first}.`;
  const pct = Math.round(Math.abs(result.changePercentOfMean));
  return `${first}; over the whole period that is roughly ${pct}% of the average month.`;
}

/**
 * What the p-value means in plain words. A p-value is not the chance that the
 * result is a fluke, so the wording conditions on "no real trend".
 */
export function significanceSentence(result: AnalysisResult): string | null {
  const p = result.pValue;
  if (result.status !== "ok" || p === undefined) return null;
  const shown = `(${formatP(p)})`;
  if (p < 0.001) return `A trend this strong would be very unlikely if there were no real trend ${shown}.`;
  if (p < 0.01) return `A trend this strong would be unlikely if there were no real trend ${shown}.`;
  if (p < 0.05) return `A trend this strong would turn up less than 1 time in 20 if there were no real trend ${shown}.`;
  if (p < 0.1) return `A trend this size could still turn up by chance fairly often ${shown}.`;
  return `A trend this size could easily turn up by chance ${shown}.`;
}

/** "All 333 months have valid data." or "331 of 333 months have valid data; 2 missing months are left out, never filled in." */
export function coverageSentence(coverage: { expected: number; valid: number; missing: number }): string {
  if (coverage.missing === 0) return `All ${coverage.valid} months have valid data.`;
  const missing = coverage.missing === 1 ? "1 missing month is" : `${coverage.missing} missing months are`;
  return `${coverage.valid} of ${coverage.expected} months have valid data; ${missing} left out, never filled in.`;
}
