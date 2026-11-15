import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/analysis";
import { loadSeries, readinessFor } from "@/lib/catalogue";
import { VERDICT_PLAIN } from "@/lib/explore/format";
import { summarizeInvestigation } from "@/lib/investigations/summary";
import { compareRegions } from "@/lib/compare/compare";
import { differenceVerdict } from "@/lib/compare/walkthrough";

describe("investigation card summary", () => {
  it("recomputes the verdict with the same analysis as the result page", () => {
    const period = { start: "2005-01", end: "2024-12" };
    const summary = summarizeInvestigation({ variableId: "precipitation", regionId: "sarawak", period });
    const result = analyze(loadSeries(readinessFor("sarawak", "precipitation")), period);
    expect(summary.href).toBe("/explore/precipitation/sarawak?from=2005-01&to=2024-12");
    expect(summary.verdict?.label).toBe(VERDICT_PLAIN[result.verdict].label);
    expect(summary.verdict?.rate).toMatch(/mm\/month \/ decade$/);
    expect(summary.periodLabel).toBe("Jan 2005 – Dec 2024");
    expect(summary.regionName).toBe("Sarawak");
  });

  it("explains instead of showing a result when the data no longer supports it", () => {
    const summary = summarizeInvestigation({ variableId: "precipitation", regionId: "sarawak", period: { start: "1990-01", end: "2000-12" } });
    expect(summary.href).toBeNull();
    expect(summary.verdict).toBeUndefined();
    expect(summary.unavailable).toMatch(/outside the valid record/);
  });

  it("summarises a comparison by its difference test", () => {
    const period = { start: "2001-01", end: "2024-12" };
    const summary = summarizeInvestigation({ variableId: "precipitation", regionId: "pahang", compareRegionId: "terengganu", period });
    const comparison = compareRegions(loadSeries(readinessFor("pahang", "precipitation")), loadSeries(readinessFor("terengganu", "precipitation")), period);
    expect(summary.href).toBe("/compare?variable=precipitation&a=pahang&b=terengganu&from=2001-01&to=2024-12");
    expect(summary.compare?.regionName).toBe("Terengganu");
    expect(summary.verdict?.label).toBe(differenceVerdict(comparison.difference.verdict, "Pahang", "Terengganu").label);
    expect(summary.verdict?.rate).toMatch(/^gap [+−]?\d+\.\d mm\/month \/ decade$/);
  });

  it("shows no rate for a period too short to test", () => {
    const summary = summarizeInvestigation({ variableId: "precipitation", regionId: "sarawak", period: { start: "2022-01", end: "2024-12" } });
    expect(summary.verdict?.label).toBe("Not enough data to test");
    expect(summary.verdict?.rate).toBeUndefined();
  });
});
