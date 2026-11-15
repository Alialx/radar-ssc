import { describe, expect, it } from "vitest";
import { getProduct, loadSeries, readinessFor } from "@/lib/catalogue";
import { compareRegions } from "@/lib/compare/compare";
import { differenceVerdict } from "@/lib/compare/walkthrough";
import { formatP, formatSigned, perDecade, VERDICT_PLAIN } from "@/lib/explore/format";
import { lowCoverageMonths } from "@/lib/explore/period";
import { buildComparisonCard } from "@/lib/share/comparisonCard";

function cardFor(variableId: string, a: [string, string], b: [string, string], period: { start: string; end: string }, url?: string) {
  const product = getProduct(variableId === "haze" ? "maiac-aod-monthly" : "imerg-monthly")!;
  const entryA = readinessFor(a[0], variableId);
  const entryB = readinessFor(b[0], variableId);
  const seriesA = loadSeries(entryA);
  const seriesB = loadSeries(entryB);
  const comparison = compareRegions(seriesA, seriesB, period);
  const card = buildComparisonCard({
    comparison,
    a: { name: a[1], series: seriesA, readiness: entryA.readiness, lowCoverageMonths: lowCoverageMonths(seriesA, period) },
    b: { name: b[1], series: seriesB, readiness: entryB.readiness, lowCoverageMonths: lowCoverageMonths(seriesB, period) },
    variable: { label: variableId === "haze" ? "Haze" : "Rainfall" },
    units: product.displayUnits,
    product,
    sizeNote: "Pahang spans 358 grid cells and Terengganu 152.",
    isFixture: false,
    url,
  });
  return { card, comparison };
}

describe("comparison image data", () => {
  const period = { start: "2001-01", end: "2024-12" };

  it("leads with the difference test and copies every number from the comparison", () => {
    const { card, comparison } = cardFor("precipitation", ["pahang", "Pahang"], ["terengganu", "Terengganu"], period);
    const d = comparison.difference;
    expect(card.verdict.label).toBe(differenceVerdict(d.verdict, "Pahang", "Terengganu").label);
    expect(card.title).toEqual({ variable: "Rainfall", rest: " in Pahang and Terengganu" });
    expect(card.periodLabel).toBe("Jan 2001 – Dec 2024 · monthly · same product for both");

    const [gap, test, shared] = card.stats;
    expect(gap.value).toBe(`${formatSigned(perDecade(d.slopePerYear!))} mm/month/decade`);
    expect(test.value).toBe(formatP(d.pValue!));
    expect(test.detail).toBe("Mann–Kendall on the difference");
    expect(shared.value).toBe("288 of 288");

    const [pahang, terengganu] = card.sides;
    expect(pahang.rate).toBe(`${formatSigned(perDecade(comparison.a.slopePerYear!))} mm/month`);
    expect(pahang.verdict).toBe(VERDICT_PLAIN[comparison.a.verdict].label);
    expect(terengganu.coverage).toBe("288 of 288 months");

    expect(card.chart.a).toHaveLength(288);
    expect(card.chart.b).toHaveLength(288);
    expect(card.chart.trendA).toBeDefined();
    expect(card.chart.trendB).toBeDefined();
    for (const v of [...card.chart.a, ...card.chart.b]) if (v !== null) expect(v).toBeGreaterThanOrEqual(0);
    expect(card.caveats).toEqual(["Pahang spans 358 grid cells and Terengganu 152."]);
    expect(card.fileName).toBe("radar-rainfall-pahang-vs-terengganu-2001-01-2024-12.png");
    expect(card.url).toBeUndefined();
  });

  it("never claims the trends differ unless the difference test is significant", () => {
    const { card, comparison } = cardFor("precipitation", ["pahang", "Pahang"], ["terengganu", "Terengganu"], period);
    const significant = comparison.difference.verdict.startsWith("significant");
    expect(card.verdict.label === "The trends differ").toBe(significant);
    expect(card.method).toContain("Mann–Kendall (TFPW) on the monthly difference");
  });

  it("drops rates and the p-value for a record too short to test", () => {
    const { card } = cardFor("precipitation", ["sabah", "Sabah"], ["sarawak", "Sarawak"], { start: "2020-01", end: "2024-12" });
    expect(card.verdict.label).toBe("Not enough data to test");
    expect(card.verdict.sentence).toMatch(/at least 120/);
    expect(card.stats.map((s) => s.label)).toEqual(["Months in both"]);
    expect(card.sides.map((s) => s.rate)).toEqual([null, null]);
    expect(card.chart.trendA).toBeUndefined();
  });

  it("flags Limited regions and low-coverage haze months, and carries the page link", () => {
    const url = "https://radar.example/compare?variable=haze&a=kuala-lumpur&b=selangor";
    const { card } = cardFor("haze", ["kuala-lumpur", "Kuala Lumpur"], ["selangor", "Selangor"], { start: "2005-01", end: "2024-12" }, url);
    expect(card.caveats[0]).toMatch(/^Kuala Lumpur: limited coverage · \d+ months under 80% spatial coverage\. Read with caution\.$/);
    expect(card.caveats[1]).toMatch(/^Selangor: limited coverage/);
    expect(card.caveats).toHaveLength(3);
    expect(card.url).toBe(url);
    expect(card.title.variable).toBe("Haze");
  });
});
