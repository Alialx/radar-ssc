import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/analysis";
import { getProduct, loadSeries, readinessFor } from "@/lib/catalogue";
import { formatP, formatSigned, perDecade, VERDICT_PLAIN } from "@/lib/explore/format";
import { lowCoverageMonths } from "@/lib/explore/period";
import { buildSummaryCard } from "@/lib/share/summaryCard";

const product = getProduct("imerg-monthly")!;

function cardFor(regionId: string, period: { start: string; end: string }, extra: { url?: string; series?: { date: string; value: number | null }[] } = {}) {
  const entry = readinessFor(regionId, "precipitation");
  const series = extra.series ?? loadSeries(entry);
  const result = analyze(series, period);
  const card = buildSummaryCard({
    result,
    series,
    period,
    variable: { label: "Rainfall" },
    region: { name: regionId === "sarawak" ? "Sarawak" : "Perlis" },
    units: product.displayUnits,
    product,
    readiness: entry.readiness,
    lowCoverageMonths: lowCoverageMonths(series, period),
    isFixture: false,
    url: extra.url,
  });
  return { card, result };
}

describe("summary image data", () => {
  it("copies the rate, interval, p-value, verdict and coverage from the analysis result", () => {
    const { card, result } = cardFor("sarawak", { start: "2005-01", end: "2024-12" });
    expect(result.status).toBe("ok");
    expect(card.verdict.label).toBe(VERDICT_PLAIN[result.verdict].label);
    const [rate, significance, coverage] = card.stats;
    expect(rate.value).toBe(`${formatSigned(perDecade(result.slopePerYear!))} mm/month/decade`);
    expect(rate.detail).toBe(`95% CI ${formatSigned(perDecade(result.slopeCI95![0]))} to ${formatSigned(perDecade(result.slopeCI95![1]))}`);
    expect(significance.value).toBe(formatP(result.pValue!));
    expect(coverage.value).toBe(`${result.coverage.valid} of ${result.coverage.expected}`);
    expect(card.periodLabel).toBe("Jan 2005 – Dec 2024 · monthly");
    expect(card.source).toBe(`NASA GES DISC · GPM_3IMERGM V07 · doi:${product.doi}`);
    expect(card.chart.points).toHaveLength(240);
    expect(card.chart.trend).toBeDefined();
    expect(card.fileName).toBe("radar-rainfall-sarawak-2005-01-2024-12.png");
  });

  it("omits the rate and p-value when the record is too short to test", () => {
    const { card } = cardFor("sarawak", { start: "2020-01", end: "2024-12" });
    expect(card.stats.map((s) => s.label)).toEqual(["Coverage"]);
    expect(card.verdict.label).toBe("Not enough data to test");
    expect(card.notTestableReason).toBeTruthy();
    expect(card.chart.trend).toBeUndefined();
    expect(card.method).not.toMatch(/Mann–Kendall/);
  });

  it("adds no link unless a public URL is given", () => {
    expect(cardFor("sarawak", { start: "2005-01", end: "2024-12" }).card.url).toBeUndefined();
    const url = "https://radar.example/explore/precipitation/sarawak?from=2005-01&to=2024-12";
    expect(cardFor("sarawak", { start: "2005-01", end: "2024-12" }, { url }).card.url).toBe(url);
  });

  it("flags Limited states and keeps missing months missing", () => {
    const { card } = cardFor("perlis", { start: "2005-01", end: "2024-12" });
    expect(card.caveats.join(" ")).toMatch(/Limited coverage/);

    const series = loadSeries(readinessFor("sarawak", "precipitation")).map((p) => (p.date === "2010-06" ? { ...p, value: null } : p));
    const gappy = cardFor("sarawak", { start: "2005-01", end: "2024-12" }, { series }).card;
    expect(gappy.chart.points[65]).toBeNull();
    expect(gappy.stats.at(-1)!.detail).toBe("months valid · 1 missing");
    for (const v of gappy.chart.points) if (v !== null) expect(v).toBeGreaterThanOrEqual(0);
  });
});
