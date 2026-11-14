import type { YearMonth } from "@/lib/utils/dates";

/** One month of a regional series. `null` means the month is missing. */
export interface MonthlyValue {
  date: YearMonth;
  value: number | null;
  validFraction?: number;
}

export interface Period {
  start: YearMonth;
  end: YearMonth;
}

export type Verdict =
  | "significant_increase"
  | "significant_decrease"
  | "not_yet_significant"
  | "no_detectable_trend"
  | "not_testable";

/** A valid observation positioned in time. `t` is decimal years since the period start. */
export interface TimedValue {
  date: YearMonth;
  monthIndex: number;
  t: number;
  value: number;
}
