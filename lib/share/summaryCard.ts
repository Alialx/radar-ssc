/**
 * Data for the downloadable summary image. Every value is copied from the
 * computed analysis result, the series and the catalogue product; nothing is
 * estimated or filled in. Fields that are unavailable are omitted, so the
 * drawing code simply leaves them out.
 */
import type { AnalysisResult, MonthlyValue } from "@/lib/analysis";
import type { Period } from "@/lib/evidence/schema";
import { formatP, formatSigned, perDecade, unitDigits, VERDICT_PLAIN } from "@/lib/explore/format";
import { formatMonth, formatPeriod } from "@/lib/explore/period";
import { addMonths, monthsInclusive } from "@/lib/utils/dates";

export interface SummaryCardInput {
  result: AnalysisResult;
  series: readonly MonthlyValue[];
  period: Period;
  variable: { label: string };
  region: { name: string };
  units: string;
  product: { provider: string; collection: string; version: string; doi?: string };
  readiness: "ready" | "limited" | "coming_soon";
  /** Months kept but covering less than 80% of the region (MAIAC). */
  lowCoverageMonths: number;
  isFixture: boolean;
  /** Public URL of this investigation; omitted when there is none. */
  url?: string;
}

export interface SummaryCardStat {
  label: string;
  value: string;
  detail?: string;
}

export interface SummaryCardModel {
  title: { variable: string; rest: string };
  periodLabel: string;
  verdict: { label: string; note?: string; direction: "up" | "down" | "flat" };
  stats: SummaryCardStat[];
  /** Why there is no rate or p-value, when the record is too short. */
  notTestableReason?: string;
  caveats: string[];
  chart: {
    /** One entry per month in the period: 0 (bottom) to 1 (top), null when missing. */
    points: (number | null)[];
    /** Trend line at the period start and end, same 0–1 scale; only for a tested result. */
    trend?: [number, number];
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

export function buildSummaryCard(input: SummaryCardInput): SummaryCardModel {
  const { result, period, units } = input;
  const digits = unitDigits(units);
  const tested = result.status === "ok" && result.slopePerYear !== undefined && result.pValue !== undefined;
  const direction = result.verdict === "significant_increase" ? "up" : result.verdict === "significant_decrease" ? "down" : "flat";

  const stats: SummaryCardStat[] = [];
  if (tested) {
    stats.push({
      label: "Rate of change",
      value: `${formatSigned(perDecade(result.slopePerYear!), digits)} ${units}/decade`,
      detail: result.slopeCI95
        ? `95% CI ${formatSigned(perDecade(result.slopeCI95[0]), digits)} to ${formatSigned(perDecade(result.slopeCI95[1]), digits)}`
        : undefined,
    });
    stats.push({ label: "Significance", value: formatP(result.pValue!), detail: "Mann–Kendall test" });
  }
  stats.push({
    label: "Coverage",
    value: `${result.coverage.valid} of ${result.coverage.expected}`,
    detail: result.coverage.missing ? `months valid · ${result.coverage.missing} missing` : "months valid",
  });

  const caveats: string[] = [];
  if (input.readiness === "limited") caveats.push("Limited coverage: read this result with extra caution.");
  if (input.lowCoverageMonths > 0) {
    caveats.push(`${input.lowCoverageMonths} month${input.lowCoverageMonths === 1 ? "" : "s"} covered less than 80% of the region.`);
  }

  const verdict = VERDICT_PLAIN[result.verdict];
  return {
    title: { variable: input.variable.label, rest: ` in ${input.region.name}` },
    periodLabel: `${formatPeriod(period)} · monthly`,
    verdict: { label: verdict.label, note: verdict.note, direction },
    stats,
    notTestableReason: tested ? undefined : result.reason,
    caveats,
    chart: chartFor(input, digits),
    source: [
      `${input.product.provider} · ${input.product.collection} V${input.product.version}`,
      input.product.doi ? `doi:${input.product.doi}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    method: tested
      ? "Seasonal cycle removed · Sen's slope · Mann–Kendall test with trend-free prewhitening"
      : "Trend test needs at least 10 years of valid months",
    url: input.url,
    isFixture: input.isFixture,
    fileName: `radar-${slug(input.variable.label)}-${slug(input.region.name)}-${period.start}-${period.end}.png`,
  };
}

function chartFor(input: SummaryCardInput, digits: number): SummaryCardModel["chart"] {
  const { series, period, result, units } = input;
  const n = monthsInclusive(period.start, period.end);
  const byDate = new Map(series.map((p) => [p.date, p.value]));
  const values = Array.from({ length: n }, (_, i) => {
    const v = byDate.get(addMonths(period.start, i));
    return v === undefined || v === null || !Number.isFinite(v) ? null : v;
  });
  const present = values.filter((v): v is number => v !== null);
  const lo = Math.min(0, ...present);
  const hi = present.length ? Math.max(...present) * 1.05 : 1;
  const span = hi - lo || 1;
  const scale = (v: number) => Math.min(1, Math.max(0, (v - lo) / span));

  let trend: [number, number] | undefined;
  const d = result.diagnostics;
  if (result.status === "ok" && result.slopePerYear !== undefined && d) {
    const tEnd = (n - 1) / 12;
    const level = (t: number) => d.mean + d.sensIntercept + result.slopePerYear! * t;
    trend = [scale(level(0)), scale(level(tEnd))];
  }
  return {
    points: values.map((v) => (v === null ? null : scale(v))),
    trend,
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
