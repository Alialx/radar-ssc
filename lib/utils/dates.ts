/** Year-month helpers. All dates in Radar are "YYYY-MM" strings (monthly cadence). */

export type YearMonth = string;

const YEAR_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isYearMonth(value: string): value is YearMonth {
  return YEAR_MONTH.test(value);
}

export function parseYearMonth(value: YearMonth): { year: number; month: number } {
  const match = YEAR_MONTH.exec(value);
  if (!match) throw new Error(`Invalid year-month "${value}" (expected YYYY-MM)`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

export function formatYearMonth(year: number, month: number): YearMonth {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Months since year 0, so that consecutive months differ by exactly 1. */
export function monthIndex(value: YearMonth): number {
  const { year, month } = parseYearMonth(value);
  return year * 12 + (month - 1);
}

export function fromMonthIndex(index: number): YearMonth {
  return formatYearMonth(Math.floor(index / 12), (index % 12) + 1);
}

export function addMonths(value: YearMonth, months: number): YearMonth {
  return fromMonthIndex(monthIndex(value) + months);
}

/** Number of calendar months from start to end, inclusive. */
export function monthsInclusive(start: YearMonth, end: YearMonth): number {
  return monthIndex(end) - monthIndex(start) + 1;
}

/** Time in decimal years since `origin` (origin itself is 0; one month is 1/12). */
export function yearsSince(value: YearMonth, origin: YearMonth): number {
  return (monthIndex(value) - monthIndex(origin)) / 12;
}

/** Calendar month 1–12. */
export function calendarMonth(value: YearMonth): number {
  return parseYearMonth(value).month;
}

export function daysInMonth(value: YearMonth): number {
  const { year, month } = parseYearMonth(value);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
