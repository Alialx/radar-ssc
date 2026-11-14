import { studentTQuantile } from "./distributions";

export interface OlsResult {
  slope: number;
  intercept: number;
  standardError: number;
  ci: [number, number];
  degreesOfFreedom: number;
}

/**
 * Ordinary least squares slope with a t-based confidence interval.
 * Cross-check only: with autocorrelated residuals this CI is too narrow.
 */
export function ols(t: readonly number[], y: readonly number[], confidence = 0.95): OlsResult {
  if (t.length !== y.length) throw new Error("ols: t and y must have the same length");
  const n = t.length;
  const df = n - 2;
  if (n < 3) return { slope: NaN, intercept: NaN, standardError: NaN, ci: [NaN, NaN], degreesOfFreedom: df };
  const meanT = t.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (t[i] - meanT) ** 2;
    sxy += (t[i] - meanT) * (y[i] - meanY);
  }
  if (!(sxx > 0)) return { slope: NaN, intercept: NaN, standardError: NaN, ci: [NaN, NaN], degreesOfFreedom: df };
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanT;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (y[i] - (intercept + slope * t[i])) ** 2;
  const standardError = Math.sqrt(sse / df / sxx);
  const q = studentTQuantile(1 - (1 - confidence) / 2, df);
  return { slope, intercept, standardError, ci: [slope - q * standardError, slope + q * standardError], degreesOfFreedom: df };
}
