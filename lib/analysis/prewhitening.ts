import { normalQuantile } from "./distributions";
import type { TimedValue } from "./types";

export interface PrewhiteningResult {
  /** Series to feed into Mann-Kendall (prewhitened if applied, otherwise the input). */
  series: TimedValue[];
  /** Lag-1 autocorrelation of the detrended series. */
  lag1: number;
  /** Whether lag-1 autocorrelation was significant at 5% (two-sided). */
  significant: boolean;
  applied: boolean;
  /** Points dropped because they had no valid preceding month. */
  dropped: number;
}

/**
 * Lag-1 autocorrelation using only pairs of points exactly one month apart,
 * with the mean and variance taken over all points (standard ACF estimator
 * when there are no gaps).
 */
export function lag1Autocorrelation(points: readonly TimedValue[]): number {
  const n = points.length;
  if (n < 3) return 0;
  const mean = points.reduce((sum, p) => sum + p.value, 0) / n;
  let denominator = 0;
  for (const p of points) denominator += (p.value - mean) ** 2;
  if (!(denominator > 0)) return 0;
  let numerator = 0;
  for (let i = 1; i < n; i++) {
    if (points[i].monthIndex === points[i - 1].monthIndex + 1) {
      numerator += (points[i].value - mean) * (points[i - 1].value - mean);
    }
  }
  return numerator / denominator;
}

/**
 * Trend-free prewhitening (Yue et al., 2002):
 * 1. remove the Sen's slope trend; 2. estimate lag-1 autocorrelation r1;
 * 3. if r1 is significant, form x'_t = d_t - r1 * d_(t-1);
 * 4. add the trend back. Points whose previous month is missing are dropped.
 */
export function trendFreePrewhiten(points: readonly TimedValue[], slopePerYear: number): PrewhiteningResult {
  const n = points.length;
  const detrended = points.map((p) => ({ ...p, value: p.value - slopePerYear * p.t }));
  const lag1 = lag1Autocorrelation(detrended);
  const zCrit = normalQuantile(0.975);
  const lower = (-1 - zCrit * Math.sqrt(n - 2)) / (n - 1);
  const upper = (-1 + zCrit * Math.sqrt(n - 2)) / (n - 1);
  const significant = n >= 3 && (lag1 < lower || lag1 > upper);
  if (!significant) return { series: [...points], lag1, significant, applied: false, dropped: 0 };

  const series: TimedValue[] = [];
  for (let i = 1; i < n; i++) {
    if (detrended[i].monthIndex !== detrended[i - 1].monthIndex + 1) continue;
    const whitened = detrended[i].value - lag1 * detrended[i - 1].value;
    series.push({ ...points[i], value: whitened + slopePerYear * points[i].t });
  }
  return { series, lag1, significant, applied: true, dropped: n - series.length };
}
