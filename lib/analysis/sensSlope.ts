import { normalQuantile } from "./distributions";
import { mannKendallVariance, tieGroupSizes, tieTolerance } from "./ties";

export interface SensSlopeResult {
  slope: number;
  intercept: number;
  ci: [number, number];
  confidence: number;
}

function median(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** numpy-style rounding (half to even), so CI ranks match scipy. */
function roundHalfEven(x: number): number {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

/**
 * Sen's slope (median of pairwise slopes) with a rank-based confidence interval
 * following Sen (1968) eq. 2.6, implemented the same way as
 * scipy.stats.theilslopes so the Python reference can be used for parity.
 * Slope units are y-units per unit of `t`.
 */
export function sensSlope(t: readonly number[], y: readonly number[], confidence = 0.95): SensSlopeResult {
  if (t.length !== y.length) throw new Error("sensSlope: t and y must have the same length");
  const n = y.length;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const dt = t[j] - t[i];
      if (dt !== 0) slopes.push((y[j] - y[i]) / dt);
    }
  }
  if (slopes.length === 0) return { slope: NaN, intercept: NaN, ci: [NaN, NaN], confidence };
  slopes.sort((a, b) => a - b);
  const slope = median(slopes);
  const intercept = median([...y].sort((a, b) => a - b)) - slope * median([...t].sort((a, b) => a - b));

  const z = normalQuantile((1 - confidence) / 2); // negative
  const groups = [...tieGroupSizes(t, tieTolerance(t)), ...tieGroupSizes(y, tieTolerance(y))];
  const sigma = Math.sqrt(Math.max(0, mannKendallVariance(n, groups)));
  const nt = slopes.length;
  const upperRank = Math.min(roundHalfEven((nt - z * sigma) / 2), nt - 1);
  const lowerRank = Math.max(roundHalfEven((nt + z * sigma) / 2) - 1, 0);
  return { slope, intercept, ci: [slopes[lowerRank], slopes[upperRank]], confidence };
}
