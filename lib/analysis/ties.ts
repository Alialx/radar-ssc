/**
 * Tie handling shared by Mann-Kendall and Sen's slope.
 *
 * Values closer than a tiny relative tolerance are treated as ties, so that
 * floating-point noise left by deseasonalizing (e.g. 1e-15 instead of 0) does
 * not count as a real difference. The Python reference uses the same rule.
 */

export const RELATIVE_TIE_TOLERANCE = 1e-9;

export function tieTolerance(values: readonly number[]): number {
  let scale = 1;
  for (const v of values) scale = Math.max(scale, Math.abs(v));
  return RELATIVE_TIE_TOLERANCE * scale;
}

export function signWithTolerance(diff: number, tolerance: number): -1 | 0 | 1 {
  if (Math.abs(diff) <= tolerance) return 0;
  return diff > 0 ? 1 : -1;
}

/** Sizes of tied groups (only groups of 2 or more). */
export function tieGroupSizes(values: readonly number[], tolerance: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const groups: number[] = [];
  let run = 1;
  for (let i = 1; i <= sorted.length; i++) {
    if (i < sorted.length && sorted[i] - sorted[i - 1] <= tolerance) {
      run += 1;
    } else {
      if (run > 1) groups.push(run);
      run = 1;
    }
  }
  return groups;
}

/** Tie-corrected variance of the Mann-Kendall S statistic. */
export function mannKendallVariance(n: number, tieGroups: readonly number[]): number {
  let correction = 0;
  for (const t of tieGroups) correction += t * (t - 1) * (2 * t + 5);
  return (n * (n - 1) * (2 * n + 5) - correction) / 18;
}
