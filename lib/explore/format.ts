/**
 * Display formatting and the deterministic plain-language summary (the
 * no-AI reading, CLAUDE.md section 9). Every number comes from the analysis.
 */
import { VERDICT_WORDING, type AnalysisResult } from "@/lib/analysis";
import { formatPeriod } from "./period";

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

export function plainSummary(result: AnalysisResult, place: string, variable: string, units: string): string {
  const when = formatPeriod(result.period);
  const coverage = `${result.coverage.valid} of ${result.coverage.expected} months had valid data`;
  if (result.verdict === "not_testable" || result.slopePerYear === undefined || result.pValue === undefined) {
    return `${variable} in ${place}, ${when}: ${coverage}, which is not enough to test for a trend. ${result.reason ?? ""}`.trim();
  }
  const rate = `${formatSigned(perDecade(result.slopePerYear))} ${units} per decade`;
  const ci = result.slopeCI95 ? ` (95% CI ${formatSigned(perDecade(result.slopeCI95[0]))} to ${formatSigned(perDecade(result.slopeCI95[1]))})` : "";
  const size =
    result.changePercentOfMean !== undefined ? ` Over the period that is about ${formatSigned(result.changePercentOfMean, 0)}% of the average month.` : "";
  return `${variable} in ${place}, ${when}: the estimated trend is ${rate}${ci}. ${VERDICT_WORDING[result.verdict].label} (${formatP(result.pValue)}). ${VERDICT_WORDING[result.verdict].summary}${size} ${coverage}.`;
}
