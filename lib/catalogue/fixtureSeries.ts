/**
 * Synthetic monthly series for the illustrative UI catalogue
 * (`fixture://<variable>/<region>` series paths). Seeded and deterministic.
 * These are NOT NASA measurements; every screen that shows them carries the
 * "Illustrative — not real data" label.
 */
import type { MonthlyValue } from "@/lib/analysis";
import { addMonths, calendarMonth, monthsInclusive } from "@/lib/utils/dates";

interface Shape {
  seed: number;
  /** Typical monthly total, mm/month. */
  base: number;
  /** Relative seasonal weight per calendar month (Jan..Dec). */
  season: number[];
  trendPerYear: number;
  /** Months forced missing, to exercise gap handling. */
  gaps: string[];
}

// Illustrative shapes only: an east-coast style wet season peaking Nov–Jan and a
// west-coast style double peak. Not derived from any observation.
const EAST = [1.3, 0.6, 0.6, 0.6, 0.7, 0.6, 0.6, 0.7, 0.8, 1.0, 1.9, 2.4];
const WEST = [0.9, 0.9, 1.2, 1.4, 1.1, 0.7, 0.7, 0.8, 1.0, 1.3, 1.4, 1.1];

const SHAPES: Record<string, Shape> = {
  pahang: { seed: 11, base: 190, season: EAST, trendPerYear: 1.4, gaps: ["2006-03", "2014-08"] },
  terengganu: { seed: 23, base: 230, season: EAST, trendPerYear: 0, gaps: ["2010-05"] },
  selangor: { seed: 37, base: 200, season: WEST, trendPerYear: 0.9, gaps: ["2003-07", "2016-02", "2021-09"] },
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isFixtureSeriesPath(path: string): boolean {
  return path.startsWith("fixture://");
}

export function fixtureSeries(path: string, start: string, end: string): MonthlyValue[] {
  const regionId = path.split("/").pop() ?? "";
  const shape = SHAPES[regionId];
  if (!shape) throw new Error(`No illustrative series for "${path}"`);
  const uniform = rng(shape.seed);
  const gaps = new Set(shape.gaps);
  return Array.from({ length: monthsInclusive(start, end) }, (_, i) => {
    const date = addMonths(start, i);
    // Log-normal multiplicative noise keeps totals positive and right-skewed.
    const u = Math.max(uniform(), 1e-9);
    const v = uniform();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const value = (shape.base * shape.season[calendarMonth(date) - 1] + shape.trendPerYear * (i / 12)) * Math.exp(0.3 * z - 0.045);
    return { date, value: gaps.has(date) ? null : Math.round(value * 10) / 10 };
  });
}
