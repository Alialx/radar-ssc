/**
 * Pure maths for the period timeline (step 3): month offsets inside the valid
 * record, handle movement that snaps to whole months, and year ticks.
 */
import type { Period } from "@/lib/evidence/schema";
import { addMonths, monthIndex, monthsInclusive } from "@/lib/utils/dates";

export type Bound = "start" | "end";

/** Number of months in the record (positions 0 … n − 1). */
export function recordLength(record: Period): number {
  return monthsInclusive(record.start, record.end);
}

/** Offset of a month from the record start, clamped into the record. */
export function offsetOf(record: Period, month: string): number {
  return clamp(monthIndex(month) - monthIndex(record.start), 0, recordLength(record) - 1);
}

export function monthAt(record: Period, offset: number): string {
  return addMonths(record.start, clamp(Math.round(offset), 0, recordLength(record) - 1));
}

/** Nearest whole month for a position (0 = left edge, 1 = right edge). */
export function offsetFromFraction(fraction: number, n: number): number {
  return clamp(Math.round(fraction * (n - 1)), 0, n - 1);
}

/** Position of a month offset as a fraction of the track. */
export function fractionOf(offset: number, n: number): number {
  return n <= 1 ? 0 : offset / (n - 1);
}

/** Moves one bound to a month offset, never past the other bound. */
export function setBound(period: Period, which: Bound, offset: number, record: Period): Period {
  const start = offsetOf(record, period.start);
  const end = offsetOf(record, period.end);
  const n = recordLength(record);
  const next = clamp(Math.round(offset), 0, n - 1);
  return which === "start"
    ? { start: monthAt(record, Math.min(next, end)), end: period.end }
    : { start: period.start, end: monthAt(record, Math.max(next, start)) };
}

/** Which handle a click on the track should move: the nearer one (ties go to the end handle if right of it). */
export function nearestBound(period: Period, offset: number, record: Period): Bound {
  const start = offsetOf(record, period.start);
  const end = offsetOf(record, period.end);
  if (offset <= start) return "start";
  if (offset >= end) return "end";
  return offset - start < end - offset ? "start" : "end";
}

/** Slider keys: arrows move a month, Page keys a year, Home / End jump to the record edges. */
export function keyTarget(key: string, current: number, n: number): number | null {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(current - 1, 0, n - 1);
    case "ArrowRight":
    case "ArrowUp":
      return clamp(current + 1, 0, n - 1);
    case "PageDown":
      return clamp(current - 12, 0, n - 1);
    case "PageUp":
      return clamp(current + 12, 0, n - 1);
    case "Home":
      return 0;
    case "End":
      return n - 1;
    default:
      return null;
  }
}

/** January ticks, thinned so at most `maxTicks` labels are shown (step of 1, 2, 5 or 10 years). */
export function yearTicks(record: Period, maxTicks: number): { year: number; offset: number }[] {
  const first = Number(record.start.slice(0, 4)) + (record.start.endsWith("-01") ? 0 : 1);
  const last = Number(record.end.slice(0, 4));
  const span = last - first + 1;
  const step = [1, 2, 5, 10, 20].find((s) => Math.ceil(span / s) <= Math.max(1, maxTicks)) ?? 50;
  const ticks: { year: number; offset: number }[] = [];
  for (let year = first; year <= last; year++) {
    if (year % step === 0) ticks.push({ year, offset: offsetOf(record, `${year}-01`) });
  }
  return ticks;
}

/** Month offsets covered by a context dataset's years, clipped to the record (null when outside it). */
export function yearSpanOffsets(span: { start: number; end: number }, record: Period): { from: number; to: number } | null {
  const from = monthIndex(`${span.start}-01`) - monthIndex(record.start);
  const to = monthIndex(`${span.end}-12`) - monthIndex(record.start);
  const n = recordLength(record);
  if (to < 0 || from > n - 1) return null;
  return { from: clamp(from, 0, n - 1), to: clamp(to, 0, n - 1) };
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}
