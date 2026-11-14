import { twoSidedNormalP } from "./distributions";
import { mannKendallVariance, signWithTolerance, tieGroupSizes, tieTolerance } from "./ties";

export interface MannKendallResult {
  n: number;
  s: number;
  varianceS: number;
  z: number;
  pValue: number;
}

/**
 * Mann-Kendall test for a monotonic trend. `values` must be in time order.
 * Variance is tie-corrected; Z uses the usual continuity correction; the
 * p-value is two-sided.
 */
export function mannKendall(values: readonly number[]): MannKendallResult {
  const n = values.length;
  const tolerance = tieTolerance(values);
  let s = 0;
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) s += signWithTolerance(values[j] - values[i], tolerance);
  }
  const varianceS = n < 2 ? 0 : mannKendallVariance(n, tieGroupSizes(values, tolerance));
  if (!(varianceS > 0)) return { n, s, varianceS, z: 0, pValue: 1 };
  const sd = Math.sqrt(varianceS);
  const z = s > 0 ? (s - 1) / sd : s < 0 ? (s + 1) / sd : 0;
  return { n, s, varianceS, z, pValue: twoSidedNormalP(z) };
}
