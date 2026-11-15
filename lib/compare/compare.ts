/**
 * Runs a two-region comparison on one matched period: each region's own trend
 * plus the difference test (A anomalies − B anomalies, months valid in both).
 * Only the difference test can say the trends differ (CLAUDE.md section 8).
 */
import { analyze, differenceSeries, type AnalysisResult, type MonthlyValue, type Period } from "@/lib/analysis";

export interface RegionComparison {
  period: Period;
  a: AnalysisResult;
  b: AnalysisResult;
  difference: AnalysisResult;
  /** A anomalies − B anomalies per month (null unless valid in both): what the difference test runs on. */
  differenceSeries: MonthlyValue[];
  /** Months valid in both regions (the difference test's sample). */
  sharedValid: number;
}

export function compareRegions(seriesA: readonly MonthlyValue[], seriesB: readonly MonthlyValue[], period: Period): RegionComparison {
  const diff = differenceSeries(seriesA, seriesB, period);
  const difference = analyze(diff, period);
  return {
    period,
    a: analyze(seriesA, period),
    b: analyze(seriesB, period),
    difference,
    differenceSeries: diff,
    sharedValid: difference.coverage.valid,
  };
}
