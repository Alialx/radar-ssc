import type { Verdict } from "./types";

export const SIGNIFICANCE_LEVEL = 0.05;
export const SUGGESTIVE_LEVEL = 0.1;

/**
 * Maps a two-sided p-value and trend direction to a verdict.
 * Direction comes from the Mann-Kendall statistic (sign of S), which is what
 * the p-value tests.
 */
export function classifyVerdict(pValue: number | undefined, direction: number): Verdict {
  if (pValue === undefined || !Number.isFinite(pValue)) return "not_testable";
  if (pValue < SIGNIFICANCE_LEVEL && direction !== 0) {
    return direction > 0 ? "significant_increase" : "significant_decrease";
  }
  if (pValue < SUGGESTIVE_LEVEL) return "not_yet_significant";
  return "no_detectable_trend";
}

/**
 * Plain-language wording for each verdict. Always shown as text; colour is
 * never the only signal. "No detectable trend" must never be phrased as "no change".
 */
export const VERDICT_WORDING: Record<Verdict, { label: string; summary: string }> = {
  significant_increase: {
    label: "Significant increase",
    summary: "The upward trend is statistically significant at the 5% level (p < 0.05).",
  },
  significant_decrease: {
    label: "Significant decrease",
    summary: "The downward trend is statistically significant at the 5% level (p < 0.05).",
  },
  not_yet_significant: {
    label: "Not yet significant",
    summary: "A change may be present, but the evidence is not strong enough yet.",
  },
  no_detectable_trend: {
    label: "No detectable trend",
    summary:
      "The test did not detect a trend in this period. That is not evidence that the signal stayed the same; a longer or different record could show one.",
  },
  not_testable: {
    label: "Not enough data to test",
    summary: "There are too few valid months to run the trend test reliably.",
  },
};
