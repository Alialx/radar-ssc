/**
 * Data for the downloadable comparison image. Every value is copied from the
 * computed comparison (each region's analysis and the difference test), the
 * two series and the catalogue product; nothing is estimated or filled in.
 * The headline is the difference test, the only evidence that trends differ.
 */
import type { AnalysisResult, MonthlyValue } from "@/lib/analysis";
import type { RegionComparison } from "@/lib/compare/compare";
import { differenceVerdict } from "@/lib/compare/walkthrough";
import { formatP, formatSigned, perDecade, unitDigits, VERDICT_PLAIN } from "@/lib/explore/format";
import { formatMonth, formatPeriod } from "@/lib/explore/period";
import { addMonths, monthsInclusive } from "@/lib/utils/dates";
import type { SummaryCardStat } from "./summaryCard";

export interface ComparisonCardRegion {
  name: string;
  series: readonly MonthlyValue[];
  readiness: "ready" | "limited" | "coming_soon";
  /** Months kept but covering less than 80% of the region (MAIAC). */
  lowCoverageMonths: number;
}

export interface ComparisonCardInput {
  comparison: RegionComparison;
  a: ComparisonCardRegion;
  b: ComparisonCardRegion;
  variable: { label: string };
  units: string;
  product: { provider: string; collection: string; version: string; doi?: string };
  /** Region-size disclosure from the compatibility check. */
  sizeNote?: string;
  isFixture: boolean;
  /** Public URL of this comparison; omitted when there is none. */
  url?: string;
}

export interface ComparisonCardSide {
  name: string;
  /** "+3.1 mm/month" (per decade), or null when the record is too short to test. */
  rate: string | null;
  verdict: string;
  coverage: string;
}

export interface ComparisonCardModel {
  title: { variable: string; rest: string };
  periodLabel: string;
  verdict: { label: string; sentence: string; direction: "up" | "down" | "flat" };
  sides: [ComparisonCardSide, ComparisonCardSide];
  /** Gap in trend, difference test, months in both. */
  stats: SummaryCardStat[];
  caveats: string[];
  chart: {
    /** Per month, 0 (bottom) to 1 (top) on one shared scale; null when missing. */
    a: (number | null)[];
    b: (number | null)[];
    trendA?: [number, number];
    trendB?: [number, number];
    yMaxLabel: string;
    yMinLabel: string;
    startLabel: string;
    endLabel: string;
    units: string;
  };
  source: string;
  method: string;
  url?: string;
  isFixture: boolean;
  fileName: string;
}

function tested(r: AnalysisResult): boolean {
  return r.status === "ok" && r.slopePerYear !== undefined && r.pValue !== undefined;
}

export function buildComparisonCard(input: ComparisonCardInput): ComparisonCardModel {
  const { comparison, a, b, units } = input;
  const digits = unitDigits(units);
  const d = comparison.difference;
  const verdict = differenceVerdict(d.verdict, a.name, b.name);
  const direction = d.verdict === "significant_increase" ? "up" : d.verdict === "significant_decrease" ? "down" : "flat";

  const side = (region: ComparisonCardRegion, r: AnalysisResult): ComparisonCardSide => ({
    name: region.name,
    rate: tested(r) ? `${formatSigned(perDecade(r.slopePerYear!), digits)} ${units}` : null,
    verdict: VERDICT_PLAIN[r.verdict].label,
    coverage: `${r.coverage.valid} of ${r.coverage.expected} months`,
  });

  const stats: SummaryCardStat[] = [];
  if (tested(d)) {
    stats.push({
      label: "Gap in trend",
      value: `${formatSigned(perDecade(d.slopePerYear!), digits)} ${units}/decade`,
      detail: d.slopeCI95 ? `95% CI ${formatSigned(perDecade(d.slopeCI95[0]), digits)} to ${formatSigned(perDecade(d.slopeCI95[1]), digits)}` : undefined,
    });
    stats.push({ label: "Difference test", value: formatP(d.pValue!), detail: "Mann–Kendall on the difference" });
  }
  stats.push({ label: "Months in both", value: `${comparison.sharedValid} of ${d.coverage.expected}`, detail: "used by the difference test" });

  // One line per region, so the card stays readable when both are flagged.
  const caveats: string[] = [];
  for (const region of [a, b]) {
    const parts: string[] = [];
    if (region.readiness === "limited") parts.push("limited coverage");
    if (region.lowCoverageMonths > 0) {
      parts.push(`${region.lowCoverageMonths} month${region.lowCoverageMonths === 1 ? "" : "s"} under 80% spatial coverage`);
    }
    if (parts.length) caveats.push(`${region.name}: ${parts.join(" · ")}. Read with caution.`);
  }
  if (input.sizeNote) caveats.push(input.sizeNote);

  return {
    title: { variable: input.variable.label, rest: ` in ${a.name} and ${b.name}` },
    periodLabel: `${formatPeriod(comparison.period)} · monthly · same product for both`,
    verdict: { label: verdict.label, sentence: tested(d) ? verdict.sentence : (d.reason ?? verdict.sentence), direction },
    sides: [side(a, comparison.a), side(b, comparison.b)],
    stats,
    caveats,
    chart: chartFor(input, digits),
    source: [`${input.product.provider} · ${input.product.collection} V${input.product.version}`, input.product.doi ? `doi:${input.product.doi}` : null]
      .filter(Boolean)
      .join(" · "),
    method: tested(d)
      ? "Seasonal cycle removed · Sen's slope · Mann–Kendall (TFPW) on the monthly difference"
      : "Trend tests need at least 10 years of months with data in both regions",
    url: input.url,
    isFixture: input.isFixture,
    fileName: `radar-${slug(input.variable.label)}-${slug(a.name)}-vs-${slug(b.name)}-${comparison.period.start}-${comparison.period.end}.png`,
  };
}

function chartFor(input: ComparisonCardInput, digits: number): ComparisonCardModel["chart"] {
  const { comparison, a, b, units } = input;
  const { period } = comparison;
  const n = monthsInclusive(period.start, period.end);
  const grid = (series: readonly MonthlyValue[]) => {
    const byDate = new Map(series.map((p) => [p.date, p.value]));
    return Array.from({ length: n }, (_, i) => {
      const v = byDate.get(addMonths(period.start, i));
      return v === undefined || v === null || !Number.isFinite(v) ? null : v;
    });
  };
  const valuesA = grid(a.series);
  const valuesB = grid(b.series);
  const present = [...valuesA, ...valuesB].filter((v): v is number => v !== null);
  const lo = Math.min(0, ...present);
  const hi = present.length ? Math.max(...present) * 1.05 : 1;
  const span = hi - lo || 1;
  const scale = (v: number) => Math.min(1, Math.max(0, (v - lo) / span));
  const trend = (r: AnalysisResult): [number, number] | undefined => {
    const diag = r.diagnostics;
    if (r.status !== "ok" || r.slopePerYear === undefined || !diag) return undefined;
    const level = (t: number) => diag.mean + diag.sensIntercept + r.slopePerYear! * t;
    return [scale(level(0)), scale(level((n - 1) / 12))];
  };
  return {
    a: valuesA.map((v) => (v === null ? null : scale(v))),
    b: valuesB.map((v) => (v === null ? null : scale(v))),
    trendA: trend(comparison.a),
    trendB: trend(comparison.b),
    yMaxLabel: hi.toFixed(digits > 1 ? digits : 0),
    yMinLabel: lo.toFixed(digits > 1 ? digits : 0),
    startLabel: formatMonth(period.start),
    endLabel: formatMonth(period.end),
    units,
  };
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
