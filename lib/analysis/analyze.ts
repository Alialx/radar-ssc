import { isYearMonth, monthIndex, monthsInclusive, yearsSince } from "@/lib/utils/dates";
import { deseasonalize } from "./deseasonalize";
import { mannKendall } from "./mannKendall";
import { ols } from "./ols";
import { trendFreePrewhiten } from "./prewhitening";
import { sensSlope } from "./sensSlope";
import type { MonthlyValue, Period, TimedValue, Verdict } from "./types";
import { classifyVerdict } from "./verdict";

/** At least 10 years of valid months (CLAUDE.md section 7). */
export const MIN_VALID_MONTHS = 120;

export const METHOD = "Mann-Kendall test with trend-free prewhitening (TFPW) + Sen's slope";
export const SEASONAL_ADJUSTMENT = "Monthly climatology of the selected period removed (anomalies)";
export const AUTOCORRELATION_METHOD =
  "Trend-free prewhitening (Yue et al., 2002): lag-1 autocorrelation removed when significant at 5%";

const BASE_ASSUMPTIONS = [
  "After removing the seasonal cycle and lag-1 autocorrelation, monthly anomalies are treated as independent.",
  "The trend test looks for a steady (monotonic) change; it does not describe step changes or cycles.",
  "Sen's slope assumes the change is roughly linear over the selected period.",
];

const BASE_LIMITATIONS = [
  "A non-significant result is not evidence that no change occurred.",
  "Monthly climatology is estimated from the selected period, so results change when the period changes.",
  "Prewhitening removes only lag-1 autocorrelation; longer-memory variability can still affect the p-value.",
];

export interface AnalysisResult {
  status: "ok" | "insufficient_data";
  period: Period;
  coverage: { expected: number; valid: number; missing: number };
  sampleSize: number;
  verdict: Verdict;
  /** Why the series could not be tested (only when verdict is "not_testable"). */
  reason?: string;
  slopePerYear?: number;
  slopeCI95?: [number, number];
  pValue?: number;
  changePercentOfMean?: number;
  olsCrossCheck?: { slopePerYear: number; ci95: [number, number] };
  diagnostics?: {
    mannKendallS: number;
    mannKendallZ: number;
    lag1Autocorrelation: number;
    prewhitened: boolean;
    testedSampleSize: number;
    sensIntercept: number;
    olsIntercept: number;
    mean: number;
  };
  /** Deseasonalized valid points, for charting. */
  anomalies: TimedValue[];
  climatology: (number | null)[];
  method: string;
  seasonalAdjustment: string;
  autocorrelationMethod: string;
  assumptions: string[];
  limitations: string[];
}

export interface AnalysisOptions {
  minValidMonths?: number;
}

/** Restricts a series to the period and returns its valid points in time order. */
export function selectPeriod(series: readonly MonthlyValue[], period: Period): TimedValue[] {
  if (!isYearMonth(period.start) || !isYearMonth(period.end)) throw new Error("Period dates must be YYYY-MM");
  if (monthIndex(period.end) < monthIndex(period.start)) throw new Error("Period end is before period start");
  const seen = new Set<string>();
  const points: TimedValue[] = [];
  for (const entry of series) {
    if (seen.has(entry.date)) throw new Error(`Duplicate month ${entry.date} in series`);
    seen.add(entry.date);
    if (entry.date < period.start || entry.date > period.end) continue;
    if (entry.value === null || !Number.isFinite(entry.value)) continue;
    points.push({
      date: entry.date,
      monthIndex: monthIndex(entry.date),
      t: yearsSince(entry.date, period.start),
      value: entry.value,
    });
  }
  return points.sort((a, b) => a.monthIndex - b.monthIndex);
}

/**
 * Runs the full trend workflow for one series and period:
 * drop missing months → deseasonalize → Sen's slope (+95% CI) → TFPW →
 * Mann-Kendall → verdict, plus an OLS cross-check and practical size.
 * Slopes are in series units per year.
 */
export function analyze(series: readonly MonthlyValue[], period: Period, options: AnalysisOptions = {}): AnalysisResult {
  const minValidMonths = options.minValidMonths ?? MIN_VALID_MONTHS;
  const points = selectPeriod(series, period);
  const expected = monthsInclusive(period.start, period.end);
  const coverage = { expected, valid: points.length, missing: expected - points.length };
  const { anomalies, climatology } = deseasonalize(points);
  const limitations = [...BASE_LIMITATIONS];
  if (coverage.missing > 0) {
    limitations.push(`${coverage.missing} of ${expected} months in the period are missing and were excluded.`);
  }
  const base = {
    period,
    coverage,
    sampleSize: points.length,
    anomalies,
    climatology,
    method: METHOD,
    seasonalAdjustment: SEASONAL_ADJUSTMENT,
    autocorrelationMethod: AUTOCORRELATION_METHOD,
    assumptions: [...BASE_ASSUMPTIONS],
    limitations,
  };

  if (points.length < minValidMonths) {
    return {
      ...base,
      status: "insufficient_data",
      verdict: "not_testable",
      reason: `Only ${points.length} valid months in this period; at least ${minValidMonths} (${minValidMonths / 12} years) are needed to test for a trend.`,
    };
  }

  const t = anomalies.map((p) => p.t);
  const y = anomalies.map((p) => p.value);
  const sen = sensSlope(t, y);
  const prewhitening = trendFreePrewhiten(anomalies, sen.slope);
  if (prewhitening.dropped > 0) {
    limitations.push(
      `Prewhitening dropped ${prewhitening.dropped} months that had no valid preceding month (gaps in the record).`,
    );
  }
  const mk = mannKendall(prewhitening.series.map((p) => p.value));
  const crossCheck = ols(t, y);
  const mean = points.reduce((sum, p) => sum + p.value, 0) / points.length;
  const spanYears = (expected - 1) / 12;

  return {
    ...base,
    status: "ok",
    verdict: classifyVerdict(mk.pValue, mk.s),
    slopePerYear: sen.slope,
    slopeCI95: sen.ci,
    pValue: mk.pValue,
    changePercentOfMean: mean > 0 ? ((sen.slope * spanYears) / mean) * 100 : undefined,
    olsCrossCheck: { slopePerYear: crossCheck.slope, ci95: crossCheck.ci },
    diagnostics: {
      mannKendallS: mk.s,
      mannKendallZ: mk.z,
      lag1Autocorrelation: prewhitening.lag1,
      prewhitened: prewhitening.applied,
      testedSampleSize: mk.n,
      sensIntercept: sen.intercept,
      olsIntercept: crossCheck.intercept,
      mean,
    },
  };
}
