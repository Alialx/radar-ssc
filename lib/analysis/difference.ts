import { fromMonthIndex, monthIndex } from "@/lib/utils/dates";
import { deseasonalize } from "./deseasonalize";
import { analyze, selectPeriod, type AnalysisOptions, type AnalysisResult } from "./analyze";
import type { MonthlyValue, Period } from "./types";

/**
 * Difference series for a two-region comparison (CLAUDE.md section 8):
 * region A anomalies − region B anomalies, for months valid in both regions.
 * Each region's climatology is computed over those shared months only, so both
 * are deseasonalized on the same footing. Every month of the period is
 * returned; months not valid in both are null.
 */
export function differenceSeries(a: readonly MonthlyValue[], b: readonly MonthlyValue[], period: Period): MonthlyValue[] {
  const pointsA = selectPeriod(a, period);
  const pointsB = selectPeriod(b, period);
  const datesB = new Set(pointsB.map((p) => p.date));
  const datesA = new Set(pointsA.map((p) => p.date));
  const anomaliesA = deseasonalize(pointsA.filter((p) => datesB.has(p.date))).anomalies;
  const anomaliesB = new Map(deseasonalize(pointsB.filter((p) => datesA.has(p.date))).anomalies.map((p) => [p.date, p.value]));
  const differences = new Map(anomaliesA.map((p) => [p.date, p.value - (anomaliesB.get(p.date) as number)]));

  const result: MonthlyValue[] = [];
  for (let i = monthIndex(period.start); i <= monthIndex(period.end); i++) {
    const date = fromMonthIndex(i);
    result.push({ date, value: differences.get(date) ?? null });
  }
  return result;
}

/** Runs the standard trend pipeline on the difference series. */
export function analyzeDifference(
  a: readonly MonthlyValue[],
  b: readonly MonthlyValue[],
  period: Period,
  options: AnalysisOptions = {},
): AnalysisResult {
  return analyze(differenceSeries(a, b, period), period, options);
}
