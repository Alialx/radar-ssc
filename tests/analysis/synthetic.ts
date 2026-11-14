/**
 * Synthetic series for analysis tests. Seeded and deterministic.
 * These are NOT NASA data and never leave the test suite.
 */
import type { MonthlyValue } from "@/lib/analysis";
import { addMonths } from "@/lib/utils/dates";

/** mulberry32 PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal sampler (Box-Muller). */
export function gaussian(seed: number): () => number {
  const uniform = rng(seed);
  return () => {
    const u = Math.max(uniform(), 1e-12);
    const v = uniform();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

export interface SyntheticOptions {
  start?: string;
  months: number;
  base?: number;
  /** Trend in units per year. */
  trendPerYear?: number;
  /** Amplitude of a sinusoidal annual cycle. */
  seasonalAmplitude?: number;
  noiseSd?: number;
  seed?: number;
}

export function syntheticSeries(options: SyntheticOptions): MonthlyValue[] {
  const { start = "2001-01", months, base = 200, trendPerYear = 0, seasonalAmplitude = 0, noiseSd = 0, seed = 1 } = options;
  const noise = gaussian(seed);
  return Array.from({ length: months }, (_, i) => ({
    date: addMonths(start, i),
    value:
      base +
      trendPerYear * (i / 12) +
      seasonalAmplitude * Math.sin((2 * Math.PI * i) / 12) +
      (noiseSd > 0 ? noiseSd * noise() : 0),
  }));
}

export function periodOf(series: MonthlyValue[]) {
  return { start: series[0].date, end: series[series.length - 1].date };
}
