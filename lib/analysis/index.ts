/** Public entry point for runtime statistics: analyze(series, period) → statistics. */
export * from "./analyze";
export { analyzeDifference, differenceSeries } from "./difference";
export { classifyVerdict, SIGNIFICANCE_LEVEL, SUGGESTIVE_LEVEL, VERDICT_WORDING } from "./verdict";
export type { MonthlyValue, Period, TimedValue, Verdict } from "./types";
