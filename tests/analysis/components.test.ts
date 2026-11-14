import { describe, expect, it } from "vitest";
import { deseasonalize } from "@/lib/analysis/deseasonalize";
import { mannKendall } from "@/lib/analysis/mannKendall";
import { ols } from "@/lib/analysis/ols";
import { lag1Autocorrelation, trendFreePrewhiten } from "@/lib/analysis/prewhitening";
import { sensSlope } from "@/lib/analysis/sensSlope";
import { classifyVerdict, VERDICT_WORDING } from "@/lib/analysis/verdict";
import type { TimedValue } from "@/lib/analysis/types";
import { addMonths, monthIndex } from "@/lib/utils/dates";
import { gaussian } from "./synthetic";

function timed(values: number[], start = "2001-01"): TimedValue[] {
  return values.map((value, i) => {
    const date = addMonths(start, i);
    return { date, monthIndex: monthIndex(date), t: i / 12, value };
  });
}

describe("mannKendall", () => {
  it("computes S, variance and p for a strictly increasing series", () => {
    const result = mannKendall([1, 2, 3, 4, 5]);
    expect(result.s).toBe(10);
    expect(result.varianceS).toBeCloseTo((5 * 4 * 15) / 18, 12);
    expect(result.z).toBeCloseTo(9 / Math.sqrt(50 / 3), 12);
    expect(result.pValue).toBeCloseTo(0.027486, 5);
  });

  it("applies the tie correction to the variance", () => {
    // Values 2 and 3 each appear twice: two tie groups of size 2.
    const result = mannKendall([1, 2, 2, 3, 3, 4]);
    expect(result.varianceS).toBeCloseTo((6 * 5 * 17 - 2 * (2 * 1 * 9)) / 18, 12);
    expect(result.s).toBe(13);
  });

  it("treats floating-point noise as ties", () => {
    const result = mannKendall([1e-16, -2e-16, 0, 3e-17]);
    expect(result.s).toBe(0);
    expect(result.pValue).toBe(1);
  });
});

describe("sensSlope", () => {
  it("returns the median pairwise slope", () => {
    // Pairwise slopes: -1, 0.5, 2/3, 1, 1.5, 2 → median 5/6.
    const result = sensSlope([0, 1, 2, 3], [0, 1, 3, 2]);
    expect(result.slope).toBeCloseTo(5 / 6, 12);
  });

  it("recovers an exact line with a zero-width interval", () => {
    const t = Array.from({ length: 30 }, (_, i) => i / 12);
    const result = sensSlope(t, t.map((x) => 3 + 2.5 * x));
    expect(result.slope).toBeCloseTo(2.5, 10);
    expect(result.intercept).toBeCloseTo(3, 10);
    expect(result.ci[0]).toBeCloseTo(2.5, 10);
    expect(result.ci[1]).toBeCloseTo(2.5, 10);
  });

  it("brackets the slope with its confidence interval", () => {
    const noise = gaussian(7);
    const t = Array.from({ length: 120 }, (_, i) => i / 12);
    const result = sensSlope(t, t.map((x) => x + noise()));
    expect(result.ci[0]).toBeLessThan(result.slope);
    expect(result.ci[1]).toBeGreaterThan(result.slope);
  });
});

describe("ols", () => {
  it("recovers an exact line", () => {
    const t = [0, 1, 2, 3, 4];
    const result = ols(t, t.map((x) => 1 + 2 * x));
    expect(result.slope).toBeCloseTo(2, 12);
    expect(result.intercept).toBeCloseTo(1, 12);
    expect(result.standardError).toBeCloseTo(0, 12);
  });

  it("matches a hand-computed t interval", () => {
    // y = [1, 3, 2, 5, 4]: slope 0.8, intercept 1.4, SSE 3.6, Sxx 10.
    const result = ols([0, 1, 2, 3, 4], [1, 3, 2, 5, 4]);
    expect(result.slope).toBeCloseTo(0.8, 12);
    const se = Math.sqrt(3.6 / 3 / 10);
    expect(result.standardError).toBeCloseTo(se, 12);
    expect(result.ci[1] - result.slope).toBeCloseTo(3.182446305284263 * se, 8);
  });
});

describe("deseasonalize", () => {
  it("removes a pure seasonal cycle completely", () => {
    const values = Array.from({ length: 48 }, (_, i) => 100 + 50 * Math.sin((2 * Math.PI * i) / 12));
    const { anomalies, climatology } = deseasonalize(timed(values));
    for (const a of anomalies) expect(Math.abs(a.value)).toBeLessThan(1e-9);
    expect(climatology[0]).toBeCloseTo(100, 9);
  });

  it("returns null climatology for months with no data", () => {
    const { climatology } = deseasonalize(timed([1, 2, 3]));
    expect(climatology.slice(3).every((m) => m === null)).toBe(true);
  });
});

describe("prewhitening", () => {
  it("only pairs points exactly one month apart", () => {
    const points = timed([1, 2, 1, 2]);
    const withGap = [points[0], points[1], { ...points[3], monthIndex: points[3].monthIndex + 5 }];
    // With the gap, only the first pair contributes to the numerator.
    const mean = (1 + 2 + 2) / 3;
    const denominator = (1 - mean) ** 2 + 2 * (2 - mean) ** 2;
    expect(lag1Autocorrelation(withGap)).toBeCloseTo(((2 - mean) * (1 - mean)) / denominator, 12);
  });

  it("leaves white noise unchanged and removes strong AR(1) memory", () => {
    const noise = gaussian(11);
    const white = timed(Array.from({ length: 240 }, () => noise()));
    expect(trendFreePrewhiten(white, 0).applied).toBe(false);

    const ar: number[] = [0];
    for (let i = 1; i < 240; i++) ar.push(0.7 * ar[i - 1] + noise());
    const result = trendFreePrewhiten(timed(ar), 0);
    expect(result.applied).toBe(true);
    expect(result.lag1).toBeGreaterThan(0.5);
    expect(Math.abs(lag1Autocorrelation(result.series))).toBeLessThan(0.2);
    expect(result.dropped).toBe(1);
  });
});

describe("verdict", () => {
  it("applies the thresholds from CLAUDE.md section 7", () => {
    expect(classifyVerdict(0.01, 5)).toBe("significant_increase");
    expect(classifyVerdict(0.049, -5)).toBe("significant_decrease");
    expect(classifyVerdict(0.05, 5)).toBe("not_yet_significant");
    expect(classifyVerdict(0.099, -5)).toBe("not_yet_significant");
    expect(classifyVerdict(0.1, 5)).toBe("no_detectable_trend");
    expect(classifyVerdict(undefined, 0)).toBe("not_testable");
  });

  it("never words a non-detection as 'no change'", () => {
    for (const { label, summary } of Object.values(VERDICT_WORDING)) {
      expect(`${label} ${summary}`.toLowerCase()).not.toMatch(/no change/);
    }
  });
});
