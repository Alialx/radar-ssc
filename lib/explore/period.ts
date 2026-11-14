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
}

/** Full record plus trailing windows that still pass the minimum-record rule. */
export function periodPresets(series: readonly MonthlyValue[], record: Period): PeriodPreset[] {
  const full: PeriodPreset = { id: "full", label: "Full record", period: record, coverage: coverageOf(series, record) };
  const recordMonths = monthsInclusive(record.start, record.end);
  const windows = [20, 15, 10]
    .filter((years) => years * 12 < recordMonths)
    .map((years) => {
      const period = { start: addMonths(record.end, -(years * 12 - 1)), end: record.end };
      return { id: `last-${years}`, label: `Last ${years} years`, period, coverage: coverageOf(series, period) };
    })
    .filter((p) => isTestable(p.coverage));
  return [full, ...windows];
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
