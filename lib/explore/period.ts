/**
 * Period selection rules for the period dialog and the analysis URL
 * (?from=YYYY-MM&to=YYYY-MM). A period is only accepted inside the verified
 * valid record.
 */
import { MIN_VALID_MONTHS, type MonthlyValue } from "@/lib/analysis";
import type { Period } from "@/lib/evidence/schema";
import { addMonths, isYearMonth, monthIndex, monthsInclusive } from "@/lib/utils/dates";

export interface Coverage {
  expected: number;
  valid: number;
  missing: number;
}

export function coverageOf(series: readonly MonthlyValue[], period: Period): Coverage {
  const expected = monthsInclusive(period.start, period.end);
  const valid = series.filter(
    (p) => p.date >= period.start && p.date <= period.end && p.value !== null && Number.isFinite(p.value),
  ).length;
  return { expected, valid, missing: expected - valid };
}

export function isTestable(coverage: Coverage): boolean {
  return coverage.valid >= MIN_VALID_MONTHS;
}

/** Share of the region covered below which a month is flagged (never dropped) as low coverage. */
export const HIGH_COVERAGE = 0.8;

/**
 * Months in the period that have a value but whose retrievals covered less
 * than HIGH_COVERAGE of the region. Only products that keep low-coverage
 * months (e.g. MAIAC) can have any; rainfall drops them upstream.
 */
export function lowCoverageMonths(series: readonly MonthlyValue[], period: Period): number {
  return series.filter(
    (p) => p.date >= period.start && p.date <= period.end && p.value !== null && p.validFraction !== undefined && p.validFraction < HIGH_COVERAGE,
  ).length;
}

/** Any range with at least one valid month can be viewed; the trend test still needs MIN_VALID_MONTHS. */
export function isViewable(coverage: Coverage): boolean {
  return coverage.valid > 0;
}

/** Parses ?from=&to= and accepts it only inside the valid record. */
export function parsePeriod(from: unknown, to: unknown, record: Period): Period | null {
  if (typeof from !== "string" || typeof to !== "string") return null;
  if (!isYearMonth(from) || !isYearMonth(to)) return null;
  if (from > to || from < record.start || to > record.end) return null;
  return { start: from, end: to };
}

export interface PeriodPreset {
  id: string;
  label: string;
  period: Period;
  coverage: Coverage;
  /** False for short windows: the chart shows, the trend test does not run. */
  testable: boolean;
}

/**
 * Full record, long trailing windows that pass the minimum-record rule, then
 * short monthly windows (6 / 12 / 24 / 60 months) for viewing recent months.
 * Short windows are offered even though they cannot be trend-tested.
 */
export function periodPresets(series: readonly MonthlyValue[], record: Period): PeriodPreset[] {
  const recordMonths = monthsInclusive(record.start, record.end);
  const make = (id: string, label: string, period: Period): PeriodPreset => {
    const coverage = coverageOf(series, period);
    return { id, label, period, coverage, testable: isTestable(coverage) };
  };
  const trailing = (months: number) => ({ start: addMonths(record.end, -(months - 1)), end: record.end });
  const full = make("full", "Full record", record);
  const long = [20, 15, 10]
    .filter((years) => years * 12 < recordMonths)
    .map((years) => make(`last-${years}`, `Last ${years} years`, trailing(years * 12)))
    .filter((p) => p.testable);
  const short = [
    [60, "Last 5 years"],
    [24, "Last 24 months"],
    [12, "Last 12 months"],
    [6, "Last 6 months"],
  ] as const;
  const shortPresets = short
    .filter(([months]) => months < recordMonths)
    .map(([months, label]) => make(`last-${months}m`, label, trailing(months)))
    .filter((p) => isViewable(p.coverage));
  return [full, ...long, ...shortPresets];
}

/** Years available for the start / end selectors. */
export function yearsIn(record: Period): number[] {
  const first = Number(record.start.slice(0, 4));
  const last = Number(record.end.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

export function formatPeriod(period: Period): string {
  return `${formatMonth(period.start)} – ${formatMonth(period.end)}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(value: string): string {
  return `${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`;
}

export const MONTH_NAMES = MONTHS;

/** Clamp a year-month into the record. */
export function clampToRecord(value: string, record: Period): string {
  if (monthIndex(value) < monthIndex(record.start)) return record.start;
  if (monthIndex(value) > monthIndex(record.end)) return record.end;
  return value;
}
