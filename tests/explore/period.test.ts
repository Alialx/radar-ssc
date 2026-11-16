import { describe, expect, it } from "vitest";
import { analyze, MIN_VALID_MONTHS } from "@/lib/analysis";
import { AOD_NOTE, cellWord, formatP, formatSigned, plainSummary } from "@/lib/explore/format";
import { clampToRecord, coverageOf, isTestable, lowCoverageMonths, parsePeriod, periodPresets } from "@/lib/explore/period";
import { syntheticSeries } from "../analysis/synthetic";

const record = { start: "2001-01", end: "2024-12" };
const series = syntheticSeries({ start: "2001-01", months: 288, base: 200, seasonalAmplitude: 80, noiseSd: 20, trendPerYear: 1.5, seed: 4 });

describe("parsePeriod", () => {
  it("accepts a period inside the record", () => {
    expect(parsePeriod("2005-01", "2020-12", record)).toEqual({ start: "2005-01", end: "2020-12" });
  });

  it.each([
    [undefined, "2020-12"],
    ["2005-1", "2020-12"],
    ["2020-12", "2005-01"],
    ["2000-12", "2020-12"],
    ["2005-01", "2025-01"],
    [["2005-01"], "2020-12"],
  ])("rejects from=%s to=%s", (from, to) => {
    expect(parsePeriod(from, to, record)).toBeNull();
  });
});

describe("coverage and presets", () => {
  it("counts missing months, including months absent from the series", () => {
    const withGaps = series.map((p, i) => (i % 50 === 0 ? { ...p, value: null } : p)).slice(0, 200);
    const cov = coverageOf(withGaps, record);
    expect(cov.expected).toBe(288);
    expect(cov.valid).toBe(200 - 4);
    expect(cov.missing).toBe(288 - 196);
  });

  it("offers testable year windows, then short monthly windows flagged as not testable", () => {
    const presets = periodPresets(series, record);
    expect(presets[0]).toMatchObject({ id: "full", period: record });
    expect(presets.map((p) => p.id)).toEqual(["full", "last-20", "last-15", "last-10", "last-60m", "last-24m", "last-12m", "last-6m"]);
    for (const p of presets) expect(p.testable).toBe(isTestable(p.coverage));
    expect(presets.find((p) => p.id === "last-6m")).toMatchObject({ period: { start: "2024-07", end: "2024-12" }, testable: false });
  });

  it("drops a trailing window that falls below the minimum record once gaps are counted", () => {
    const gappy = series.map((p) => (p.date >= "2015-01" && p.date <= "2015-06" ? { ...p, value: null } : p));
    const ids = periodPresets(gappy, record).map((p) => p.id);
    expect(ids).not.toContain("last-10");
    expect(coverageOf(gappy, { start: "2015-01", end: "2024-12" }).valid).toBeLessThan(MIN_VALID_MONTHS);
  });

  it("counts low-coverage months inside the period without dropping them", () => {
    const s = [
      { date: "2020-01", value: 0.2, validFraction: 0.5 },
      { date: "2020-02", value: 0.3, validFraction: 0.9 },
      { date: "2020-03", value: null, validFraction: 0 },
      { date: "2020-04", value: 0.4, validFraction: 0.79 },
      { date: "2020-05", value: 0.4 },
    ];
    expect(lowCoverageMonths(s, { start: "2020-01", end: "2020-05" })).toBe(2);
    expect(lowCoverageMonths(s, { start: "2020-02", end: "2020-05" })).toBe(1);
    expect(coverageOf(s, { start: "2020-01", end: "2020-05" }).valid).toBe(4);
  });

  it("clamps into the record", () => {
    expect(clampToRecord("1999-05", record)).toBe("2001-01");
    expect(clampToRecord("2030-01", record)).toBe("2024-12");
    expect(clampToRecord("2010-06", record)).toBe("2010-06");
  });
});

describe("plain summary (no-AI reading)", () => {
  it("uses only computed numbers for a tested result", () => {
    const result = analyze(series, record);
    const text = plainSummary(result, "Pahang", "Rainfall", "mm/month");
    expect(text).toContain(formatSigned(result.slopePerYear! * 10));
    expect(text).toContain(formatP(result.pValue!));
    expect(text).toContain(`${result.coverage.valid} of ${result.coverage.expected}`);
  });

  it("gives no rate or p-value when the record is too short", () => {
    const short = { start: "2020-01", end: "2024-12" };
    const result = analyze(series, short);
    const text = plainSummary(result, "Pahang", "Rainfall", "mm/month");
    expect(result.verdict).toBe("not_testable");
    expect(text).not.toMatch(/p [=<]/);
    expect(text).not.toContain("per decade");
  });

  it("discloses Limited readiness and low-coverage months, and says what AOD is", () => {
    const result = analyze(series, record);
    const limited = plainSummary(result, "Putrajaya", "Rainfall", "mm/month", { readiness: "limited" });
    expect(limited).toContain("Putrajaya is Limited");
    expect(limited).toContain("valid data");
    const haze = plainSummary(result, "Johor", "Haze", "AOD", { readiness: "limited", lowCoverage: 305, keepsLowCoverage: true });
    expect(haze).toContain("months had a value");
    expect(haze).not.toContain("valid data");
    expect(haze).toContain("In 305 of those months, retrievals covered less than 80% of Johor");
    expect(haze).toContain(AOD_NOTE);
    expect(haze).not.toMatch(/air quality/i);
    expect(plainSummary(result, "Pahang", "Rainfall", "mm/month", { readiness: "ready" })).not.toMatch(/Limited|80%|aerosol/);
  });

  it("names pixels for km-scale products and grid cells for gridded ones", () => {
    expect(cellWord({ spatialResolution: "1 km" })).toBe("pixels");
    expect(cellWord({ spatialResolution: "0.1°" })).toBe("grid cells");
  });

  it("never prints a negative zero", () => {
    expect(formatSigned(-0.01, 1)).toBe("0.0");
  });
});
