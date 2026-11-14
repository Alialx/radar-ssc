/** The required tests from CLAUDE.md section 7, on synthetic series only. */
import { describe, expect, it } from "vitest";
import { analyze, analyzeDifference, differenceSeries, MIN_VALID_MONTHS } from "@/lib/analysis";
import { periodOf, syntheticSeries } from "./synthetic";

const TWENTY_YEARS = 240;

describe("planted linear trend + noise", () => {
  it("detects an increase and recovers the slope", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 3, noiseSd: 10, seed: 42 });
    const result = analyze(series, periodOf(series));
    expect(result.verdict).toBe("significant_increase");
    expect(result.slopePerYear).toBeCloseTo(3, 0);
    expect(result.slopeCI95![0]).toBeLessThan(3);
    expect(result.slopeCI95![1]).toBeGreaterThan(3);
    expect(result.pValue).toBeLessThan(0.05);
  });

  it("detects a decrease with the correct sign", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: -2, noiseSd: 8, seed: 3 });
    const result = analyze(series, periodOf(series));
    expect(result.verdict).toBe("significant_decrease");
    expect(result.slopePerYear!).toBeLessThan(0);
    expect(result.olsCrossCheck!.slopePerYear).toBeLessThan(0);
  });

  it("reports practical size as a percentage of the mean", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, base: 200, trendPerYear: 2, noiseSd: 5, seed: 9 });
    const result = analyze(series, periodOf(series));
    const spanYears = (TWENTY_YEARS - 1) / 12;
    const expected = ((result.slopePerYear! * spanYears) / result.diagnostics!.mean) * 100;
    expect(result.changePercentOfMean).toBeCloseTo(expected, 10);
    expect(result.changePercentOfMean!).toBeGreaterThan(15);
    expect(result.changePercentOfMean!).toBeLessThan(25);
  });
});

describe("pure noise", () => {
  it("has a false-positive rate near 5% across many seeds", () => {
    const runs = 400;
    let falsePositives = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const series = syntheticSeries({ months: TWENTY_YEARS, noiseSd: 10, seed: 1000 + seed });
      const result = analyze(series, periodOf(series));
      if (result.verdict === "significant_increase" || result.verdict === "significant_decrease") falsePositives++;
    }
    const rate = falsePositives / runs;
    expect(rate).toBeGreaterThan(0.015);
    expect(rate).toBeLessThan(0.09);
  }, 60_000);
});

describe("seasonality", () => {
  it("finds no trend in a strong seasonal cycle without trend", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, seasonalAmplitude: 150 });
    const result = analyze(series, periodOf(series));
    expect(result.verdict).toBe("no_detectable_trend");
    expect(Math.abs(result.slopePerYear!)).toBeLessThan(1e-9);
  });

  it("removes the seasonal cycle completely: seasonal + noise tests the same as noise alone", () => {
    for (const seed of [5, 6, 7]) {
      const noiseOnly = syntheticSeries({ months: TWENTY_YEARS, noiseSd: 5, seed });
      const seasonal = syntheticSeries({ months: TWENTY_YEARS, seasonalAmplitude: 150, noiseSd: 5, seed });
      const a = analyze(noiseOnly, periodOf(noiseOnly));
      const b = analyze(seasonal, periodOf(seasonal));
      expect(b.pValue).toBeCloseTo(a.pValue!, 9);
      expect(b.slopePerYear).toBeCloseTo(a.slopePerYear!, 9);
    }
  });

  it("recovers a small trend underneath a strong seasonal cycle", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, seasonalAmplitude: 150, trendPerYear: 1.5, noiseSd: 5, seed: 6 });
    const result = analyze(series, periodOf(series));
    expect(result.verdict).toBe("significant_increase");
    expect(result.slopePerYear).toBeCloseTo(1.5, 0);
  });
});

describe("edge cases", () => {
  it("handles a constant series without a spurious trend", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, base: 0.1 });
    const result = analyze(series, periodOf(series));
    expect(result.status).toBe("ok");
    expect(result.verdict).toBe("no_detectable_trend");
    expect(result.pValue).toBe(1);
    expect(Math.abs(result.slopePerYear!)).toBeLessThan(1e-9);
  });

  it("drops missing months, reports them and still recovers the trend", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 3, noiseSd: 10, seed: 42 });
    const missing = new Set([5, 6, 7, 50, 51, 120, 200, 201, 202, 203]);
    const gappy = series.map((p, i) => (missing.has(i) ? { ...p, value: null } : p));
    gappy[30] = { ...gappy[30], value: Number.NaN };
    const result = analyze(gappy, periodOf(series));
    expect(result.coverage).toEqual({ expected: 240, valid: 229, missing: 11 });
    expect(result.sampleSize).toBe(229);
    expect(result.verdict).toBe("significant_increase");
    expect(result.slopePerYear).toBeCloseTo(3, 0);
    expect(result.limitations.some((l) => l.includes("11 of 240 months"))).toBe(true);
  });

  it("counts months absent from the series as missing", () => {
    const series = syntheticSeries({ months: TWENTY_YEARS, noiseSd: 1, seed: 2 });
    const result = analyze(series.slice(12), periodOf(series));
    expect(result.coverage).toEqual({ expected: 240, valid: 228, missing: 12 });
  });

  it("refuses to test fewer than 10 years of valid months, with a reason and no p-value", () => {
    const series = syntheticSeries({ months: MIN_VALID_MONTHS - 1, trendPerYear: 50, noiseSd: 1 });
    const result = analyze(series, periodOf(series));
    expect(result.status).toBe("insufficient_data");
    expect(result.verdict).toBe("not_testable");
    expect(result.pValue).toBeUndefined();
    expect(result.slopePerYear).toBeUndefined();
    expect(result.reason).toMatch(/119 valid months/);
  });

  it("counts valid months, not calendar span, toward the minimum", () => {
    const series = syntheticSeries({ months: 130, noiseSd: 1, seed: 4 });
    const gappy = series.map((p, i) => (i % 10 === 0 ? { ...p, value: null } : p));
    expect(analyze(gappy, periodOf(series)).verdict).toBe("not_testable");
  });

  it("rejects duplicate months and invalid periods", () => {
    const series = syntheticSeries({ months: 24 });
    expect(() => analyze([...series, series[0]], periodOf(series))).toThrow(/Duplicate/);
    expect(() => analyze(series, { start: "2005-01", end: "2004-01" })).toThrow();
    expect(() => analyze(series, { start: "2005-1", end: "2006-01" })).toThrow();
  });
});

describe("date filtering", () => {
  it("analyzes only the selected period", () => {
    // Flat noise for 2001–2010, then a steep rise for 2011–2025.
    const flat = syntheticSeries({ start: "2001-01", months: 120, noiseSd: 5, seed: 21 });
    const rising = syntheticSeries({ start: "2011-01", months: 180, trendPerYear: 6, noiseSd: 5, seed: 22 });
    const series = [...flat, ...rising];

    const early = analyze(series, { start: "2001-01", end: "2010-12" });
    expect(early.coverage.expected).toBe(120);
    expect(early.sampleSize).toBe(120);
    expect(early.anomalies[0].date).toBe("2001-01");
    expect(early.anomalies.at(-1)!.date).toBe("2010-12");
    expect(Math.abs(early.slopePerYear!)).toBeLessThan(1.5);

    const late = analyze(series, { start: "2011-01", end: "2025-12" });
    expect(late.verdict).toBe("significant_increase");
    expect(late.slopePerYear).toBeCloseTo(6, 0);
  });

  it("measures time from the period start", () => {
    const series = syntheticSeries({ months: 150, noiseSd: 1 });
    const result = analyze(series, { start: "2002-01", end: "2012-06" });
    expect(result.anomalies[0].t).toBe(0);
    expect(result.anomalies[12].t).toBeCloseTo(1, 12);
  });
});

describe("comparison difference test", () => {
  it("finds no difference between two regions with the same trend", () => {
    const a = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 3, seasonalAmplitude: 100, noiseSd: 5, seed: 31 });
    const b = syntheticSeries({ months: TWENTY_YEARS, base: 150, trendPerYear: 3, seasonalAmplitude: 60, noiseSd: 5, seed: 32 });
    const result = analyzeDifference(a, b, periodOf(a));
    expect(result.slopePerYear!).toBeCloseTo(0, 0);
    expect(["no_detectable_trend", "not_yet_significant"]).toContain(result.verdict);
  });

  it("detects a difference in trends and its sign", () => {
    const a = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 4, noiseSd: 5, seed: 33 });
    const b = syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 0, noiseSd: 5, seed: 34 });
    const result = analyzeDifference(a, b, periodOf(a));
    expect(result.verdict).toBe("significant_increase");
    expect(result.slopePerYear).toBeCloseTo(4, 0);
  });

  it("uses only months valid in both regions", () => {
    const a = syntheticSeries({ months: 36, noiseSd: 1, seed: 35 });
    const b = syntheticSeries({ months: 36, noiseSd: 1, seed: 36 });
    a[3] = { ...a[3], value: null };
    b[10] = { ...b[10], value: null };
    const diff = differenceSeries(a, b, periodOf(a));
    expect(diff).toHaveLength(36);
    expect(diff[3].value).toBeNull();
    expect(diff[10].value).toBeNull();
    expect(diff.filter((p) => p.value !== null)).toHaveLength(34);
  });
});
