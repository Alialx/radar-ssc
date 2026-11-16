import { describe, expect, it } from "vitest";
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import { contextFor } from "@/lib/context";
import { coverageOf } from "@/lib/explore/period";
import { buildQuestions, CONTEXT_REMINDER, missingMonthsIn, rangeComment } from "@/lib/period/questions";
import { addMonths, monthsInclusive } from "@/lib/utils/dates";

const record = { start: "1998-01", end: "2025-09" };
const months = monthsInclusive(record.start, record.end);
const gaps = new Set(["2003-02", "2003-03"]);
const availability = Array.from({ length: months }, (_, i) => {
  const date = addMonths(record.start, i);
  return { date, value: gaps.has(date) ? null : 1 };
});

function questionsFor(period: { start: string; end: string }, regionId = "sarawak") {
  return buildQuestions({
    variableWord: "rainfall",
    record,
    period,
    coverage: coverageOf(availability, period),
    missingMonths: missingMonthsIn(availability, period),
    context: contextFor("precipitation", regionId, period),
  });
}

describe("agent questions", () => {
  it("asks about each context dataset and ends every context answer with the reminder", () => {
    const context = questionsFor(record).filter((q) => q.target.startsWith("context:"));
    expect(context.map((q) => q.question)).toContain("How could fish landings relate to rainfall?");
    expect(context.map((q) => q.question)).toContain("Why does this data start in 2014?");
    for (const q of context) expect(q.answer.endsWith(CONTEXT_REMINDER)).toBe(true);
  });

  it("reports the overlap with the selected range from computed years", () => {
    const fish = questionsFor({ start: "2010-01", end: "2019-12" }).find((q) => q.id === "fish-landings:relate")!;
    expect(fish.answer).toContain("overlap your selected period in 2010–2019");
    const early = questionsFor({ start: "1998-01", end: "2003-12" }).find((q) => q.id === "crops-state-paddy:relate")!;
    expect(early.answer).toContain("do not overlap");
  });

  it("explains missing months with the computed count and dates", () => {
    const q = questionsFor({ start: "2000-01", end: "2010-12" }).find((x) => x.target === "coverage")!;
    expect(q.question).toBe("Why are 2 months missing?");
    expect(q.answer).toContain("Feb 2003, Mar 2003");
    const none = questionsFor({ start: "2010-01", end: "2020-12" }).find((x) => x.target === "coverage")!;
    expect(none.question).toBe("Are any months missing?");
  });

  it("describes kept low-coverage months for haze and never claims 80% coverage", () => {
    const period = { start: "2010-01", end: "2020-12" };
    const haze = (missing: boolean) =>
      buildQuestions({
        variableWord: "haze",
        record,
        period,
        coverage: missing ? coverageOf(availability, { start: "2000-01", end: "2010-12" }) : coverageOf(availability, period),
        missingMonths: missing ? ["2003-02", "2003-03"] : [],
        context: [],
        keepsLowCoverage: true,
        lowCoverageMonths: 40,
      }).find((q) => q.target === "coverage")!;
    const none = haze(false);
    expect(none.answer).toContain("have a value");
    expect(none.answer).toContain("In 40 of the months with a value, retrievals covered less than 80% of the state");
    expect(none.answer).not.toContain("over at least 80%");
    const gap = haze(true);
    expect(gap.answer).toContain("had no retrieval over the state at all");
    expect(gap.answer).not.toContain("less than 80% of the state's area, so");
  });

  it("answers the length question from the minimum-record rule", () => {
    const short = questionsFor({ start: "2015-01", end: "2019-12" }).find((q) => q.target === "check")!;
    expect(short.answer).toContain(`at least ${MIN_VALID_MONTHS} valid months`);
    expect(short.answer).toContain("cannot be tested");
    const long = questionsFor({ start: "2005-01", end: "2024-12" }).find((q) => q.target === "check")!;
    expect(long.question).toBe("Is 20 years long enough?");
    expect(long.answer).toContain("can be tested");
  });

  it("has no context questions where no dataset applies, and never names a cause", () => {
    expect(questionsFor(record, "putrajaya").some((q) => q.target.startsWith("context:"))).toBe(false);
    for (const q of questionsFor(record)) expect(q.answer).not.toMatch(/\bcaused by\b|\bbecause of\b/i);
  });

  it("comments on a range change", () => {
    const coverage = coverageOf(availability, { start: "2010-10", end: "2025-09" });
    expect(rangeComment("Last 15 years", coverage)).toBe("Last 15 years · 180 valid months, good to test");
    expect(rangeComment("x", { expected: 60, valid: 60, missing: 0 })).toMatch(/too short/);
  });
});
