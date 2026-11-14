import { describe, expect, it } from "vitest";
import type { AnalysisResult } from "@/lib/analysis";
import { coverageSentence, rateSentence, significanceSentence, VERDICT_PLAIN } from "@/lib/explore/format";

function result(over: Partial<AnalysisResult>): AnalysisResult {
  return { status: "ok", verdict: "significant_increase", ...over } as AnalysisResult;
}

describe("plain sentences", () => {
  it("describes the rate per decade and the size of the change", () => {
    expect(rateSentence(result({ slopePerYear: 1.83, changePercentOfMean: 19.6 }), "mm/month")).toBe(
      "About 18 mm/month more each decade; over the whole period that is roughly 20% of the average month.",
    );
    expect(rateSentence(result({ slopePerYear: -0.42 }), "mm/month")).toBe("About 4.2 mm/month less each decade.");
    expect(rateSentence(result({ slopePerYear: 0.001 }), "mm/month")).toBe("Close to zero change each decade.");
    expect(rateSentence(result({ status: "insufficient_data" }), "mm/month")).toBeNull();
  });

  it("explains the p-value without calling it the chance of a fluke", () => {
    expect(significanceSentence(result({ pValue: 0.0004 }))).toBe("A trend this strong would be very unlikely if there were no real trend (p < 0.001).");
    expect(significanceSentence(result({ pValue: 0.03 }))).toContain("less than 1 time in 20");
    expect(significanceSentence(result({ pValue: 0.07 }))).toContain("fairly often (p = 0.070)");
    expect(significanceSentence(result({ pValue: 0.5 }))).toContain("could easily turn up by chance");
  });

  it("uses the required verdict wording", () => {
    expect(VERDICT_PLAIN.not_yet_significant.note).toBe("A change may be present, but the evidence isn't strong enough yet.");
    expect(VERDICT_PLAIN.no_detectable_trend.note).toBe("This is not proof of no change.");
  });

  it("describes coverage", () => {
    expect(coverageSentence({ expected: 333, valid: 333, missing: 0 })).toBe("All 333 months have valid data.");
    expect(coverageSentence({ expected: 288, valid: 286, missing: 2 })).toBe(
      "286 of 288 months have valid data; 2 missing months are left out, never filled in.",
    );
  });
});
