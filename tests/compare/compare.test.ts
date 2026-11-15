import { describe, expect, it } from "vitest";
import { catalogue, loadSeries, readinessFor } from "@/lib/catalogue";
import { compareRegions } from "@/lib/compare/compare";
import { cellWord, checkCompatibility, clampToRecord, overlapOf, sizeNote, type CompareSide } from "@/lib/compare/compatibility";
import { COMPARE_VIEWS, differenceVerdict, walkthrough, type WalkInput } from "@/lib/compare/walkthrough";
import type { RegionVariableReadiness } from "@/lib/evidence/schema";
import { compareUrl } from "@/lib/explore/urls";
import { periodOf, syntheticSeries } from "../analysis/synthetic";

const TWENTY_YEARS = 240;

function entry(overrides: Partial<RegionVariableReadiness> = {}): RegionVariableReadiness {
  return {
    regionId: "x",
    variableId: "precipitation",
    productId: "imerg-monthly",
    readiness: "ready",
    seriesPath: "series/imerg-monthly/x.json",
    gridCellCount: 100,
    validPeriod: { start: "1998-01", end: "2025-09" },
    ...overrides,
  };
}
const side = (id: string, e: Partial<RegionVariableReadiness> = {}): CompareSide => ({ id, name: id.toUpperCase(), entry: entry({ regionId: id, ...e }) });

describe("comparison compatibility", () => {
  it("accepts two regions on the same product with an overlapping record", () => {
    const result = checkCompatibility("precipitation", side("a"), side("b", { validPeriod: { start: "2001-01", end: "2030-01" } }), catalogue.products);
    expect(result.compatible).toBe(true);
    if (result.compatible) expect(result.matchedPeriod).toEqual({ start: "2001-01", end: "2025-09" });
  });

  it("refuses the same region twice, a region without data, a different product, or no overlap", () => {
    const products = catalogue.products;
    expect(checkCompatibility("precipitation", side("a"), side("a"), products).compatible).toBe(false);
    const soon = checkCompatibility(
      "precipitation",
      side("a"),
      side("b", { readiness: "coming_soon", seriesPath: undefined, validPeriod: undefined, reason: "Not processed." }),
      products,
    );
    expect(soon.compatible).toBe(false);
    if (!soon.compatible) expect(soon.reasons.join(" ")).toContain("B has no verified series");
    const mixed = checkCompatibility("precipitation", side("a"), side("b", { productId: "maiac-aod-monthly" }), products);
    expect(mixed.compatible).toBe(false);
    if (!mixed.compatible) expect(mixed.reasons.join(" ")).toContain("same product");
    const apart = checkCompatibility(
      "precipitation",
      side("a", { validPeriod: { start: "1998-01", end: "2000-12" } }),
      side("b", { validPeriod: { start: "2001-01", end: "2010-12" } }),
      products,
    );
    expect(apart.compatible).toBe(false);
    if (!apart.compatible) expect(apart.reasons).toEqual(["The two valid records do not overlap in time."]);
  });

  it("discloses region size", () => {
    expect(sizeNote(side("a", { gridCellCount: 1158 }), side("b", { gridCellCount: 15 }))).toBe(
      "A spans 1,158 grid cells and B 15, so A's average smooths over much more local variation.",
    );
    expect(sizeNote(side("a", { gridCellCount: 100 }), side("b", { gridCellCount: 120 }))).toContain("about the same size");
    expect(cellWord({ spatialResolution: "1 km" })).toBe("pixels");
    expect(cellWord({ spatialResolution: "0.1°" })).toBe("grid cells");
  });

  it("finds real pairs of states compatible for each loaded variable", () => {
    for (const variableId of ["precipitation", "haze"]) {
      const ids = catalogue.regions.map((r) => r.id).filter((id) => readinessFor(id, variableId).readiness !== "coming_soon");
      expect(ids.length).toBe(16);
      const [x, y] = ids;
      const result = checkCompatibility(
        variableId,
        { id: x, name: x, entry: readinessFor(x, variableId) },
        { id: y, name: y, entry: readinessFor(y, variableId) },
        catalogue.products,
      );
      expect(result.compatible).toBe(true);
    }
  });
});

describe("matched period", () => {
  const record = { start: "1998-01", end: "2025-09" };

  it("clips a requested period to the record and says so", () => {
    expect(clampToRecord("2001-01", "2020-12", record)).toEqual({ period: { start: "2001-01", end: "2020-12" }, adjusted: false });
    expect(clampToRecord("1990-01", "2030-12", record)).toEqual({ period: record, adjusted: true });
    expect(clampToRecord(undefined, undefined, record)).toEqual({ period: record, adjusted: false });
    expect(clampToRecord("2020-01", "2010-01", record).period).toEqual(record);
    expect(clampToRecord("1980-01", "1990-01", record)).toEqual({ period: record, adjusted: true });
  });

  it("intersects two periods", () => {
    expect(overlapOf({ start: "2000-01", end: "2010-12" }, { start: "2005-06", end: "2020-01" })).toEqual({ start: "2005-06", end: "2010-12" });
  });

  it("builds compare URLs with an optional second region", () => {
    expect(compareUrl("precipitation", "sabah")).toBe("/compare?variable=precipitation&a=sabah");
    expect(compareUrl("precipitation", "sabah", "sarawak", { start: "2001-01", end: "2020-12" })).toBe(
      "/compare?variable=precipitation&a=sabah&b=sarawak&from=2001-01&to=2020-12",
    );
  });
});

function input(a: ReturnType<typeof syntheticSeries>, b: ReturnType<typeof syntheticSeries>): WalkInput {
  const comparison = compareRegions(a, b, periodOf(a));
  const sideInfo = { readiness: "ready" as const, gridCellCount: 100, lowCoverage: 0 };
  return { comparison, a: { name: "Alpha", ...sideInfo }, b: { name: "Beta", ...sideInfo }, units: "mm/month", variableWord: "rainfall" };
}

describe("comparison walkthrough", () => {
  const rising = () => syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 4, noiseSd: 5, seed: 33 });
  const flat = () => syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 0, noiseSd: 5, seed: 34 });

  it("runs each region and the difference test on the matched period", () => {
    const { comparison } = input(rising(), flat());
    expect(comparison.a.verdict).toBe("significant_increase");
    expect(comparison.difference.verdict).toBe("significant_increase");
    expect(comparison.sharedValid).toBe(TWENTY_YEARS);
    expect(comparison.differenceSeries).toHaveLength(TWENTY_YEARS);
  });

  it("has three stops per question: A, B, then both together", () => {
    const w = input(rising(), flat());
    for (const view of COMPARE_VIEWS) {
      const stops = walkthrough(view.id, w);
      expect(stops.map((s) => s.target)).toEqual([`${view.id}:a`, `${view.id}:b`, stops[2].target]);
      for (const s of stops) {
        expect(s.detail.length).toBeGreaterThan(20);
        expect(s.detail).not.toMatch(/\bcaus/i);
      }
    }
    const real = walkthrough("real", w)[2].detail;
    expect(real).toContain("Two separate results can't show that the trends differ");
    expect(real).toContain("the trends differ (p");
    expect(real).toContain("Alpha has risen relative to Beta");
    expect(walkthrough("rate", w)[2].detail).toMatch(/Alpha's rainfall trend is about \d+(\.\d)? mm\/month per decade higher than Beta's/);
  });

  it("never says the trends differ when the difference test is not significant", () => {
    const w = input(
      syntheticSeries({ months: TWENTY_YEARS, trendPerYear: 3, seasonalAmplitude: 100, noiseSd: 5, seed: 31 }),
      syntheticSeries({ months: TWENTY_YEARS, base: 150, trendPerYear: 3, seasonalAmplitude: 60, noiseSd: 5, seed: 32 }),
    );
    expect(["no_detectable_trend", "not_yet_significant"]).toContain(w.comparison.difference.verdict);
    const real = walkthrough("real", w)[2].detail;
    expect(real).not.toContain("the trends differ (p");
    expect(real).not.toMatch(/risen relative|fallen relative/);
  });

  it("explains a short shared record instead of testing it", () => {
    const w = input(syntheticSeries({ months: 60, noiseSd: 5, seed: 1 }), syntheticSeries({ months: 60, noiseSd: 5, seed: 2 }));
    expect(w.comparison.difference.verdict).toBe("not_testable");
    expect(walkthrough("rate", w)[0].tooltip).toBe("Alpha: no rate");
    expect(walkthrough("rate", w)[2].detail).toContain("only 60 months have data in both regions");
    expect(differenceVerdict("not_testable", "A", "B").label).toBe("Not enough data to test");
  });

  it("flags low-coverage months and Limited regions in the coverage card", () => {
    const w = input(syntheticSeries({ months: TWENTY_YEARS, seed: 3 }), syntheticSeries({ months: TWENTY_YEARS, seed: 4 }));
    w.a = { ...w.a, readiness: "limited", limitedReason: "few pixels.", lowCoverage: 12 };
    w.hasValueWording = true;
    w.sizeNote = "Alpha and Beta are about the same size.";
    const [a, , shared] = walkthrough("coverage", w);
    expect(a.detail).toContain("have a value");
    expect(a.detail).toContain("In 12 of them");
    expect(a.detail).toContain("Limited: few pixels.");
    expect(shared.detail).toContain("Alpha and Beta are about the same size.");
  });

  it("works on real IMERG series", () => {
    const pahang = loadSeries(readinessFor("pahang", "precipitation"));
    const terengganu = loadSeries(readinessFor("terengganu", "precipitation"));
    const result = compareRegions(pahang, terengganu, { start: "2001-01", end: "2024-12" });
    expect(result.sharedValid).toBe(288);
    expect(result.difference.status).toBe("ok");
  });
});
