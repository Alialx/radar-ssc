/**
 * The agent's walkthrough of a comparison. Each of the three question cards
 * (How fast / Is it real / How complete) has three stops: region A, region B,
 * then what the two together show. The agent cursor glides to each stop and
 * reads its sentence. Every sentence is built from computed results and
 * catalogue metadata only (no AI, no text written for a particular state).
 */
import type { AnalysisResult, Verdict } from "@/lib/analysis";
import type { Readiness } from "@/lib/evidence/schema";
import { coverageSentence, formatP, formatSigned, perDecade, rateSentence, significanceSentence, unitDigits, VERDICT_PLAIN } from "@/lib/explore/format";
import type { RegionComparison } from "./compare";

export type CompareView = "rate" | "real" | "coverage";

export const COMPARE_VIEWS: { id: CompareView; title: string; short: string }[] = [
  { id: "rate", title: "How fast is it changing?", short: "How fast" },
  { id: "real", title: "Is the change real?", short: "Is it real" },
  { id: "coverage", title: "How complete is the data?", short: "How complete" },
];

export interface SideInfo {
  name: string;
  readiness: Readiness;
  /** Catalogue reason a region is Limited. */
  limitedReason?: string;
  gridCellCount?: number;
  /** Months in the period with a value but under 80% spatial coverage (MAIAC only). */
  lowCoverage: number;
}

export interface WalkInput {
  comparison: RegionComparison;
  a: SideInfo;
  b: SideInfo;
  units: string;
  /** Lower-case word for running text, e.g. "rainfall". */
  variableWord: string;
  /** Products that keep every month with a value (MAIAC) say "a value", not "valid data". */
  hasValueWording?: boolean;
  /** Size disclosure from the compatibility check. */
  sizeNote?: string;
}

export interface WalkStop {
  id: string;
  /** Element key the cursor glides to. */
  target: string;
  /** Short pill next to the cursor. */
  tooltip: string;
  /** The explanation, read under the cursor and in the step list. */
  detail: string;
}

/** Plain wording for the difference test's verdict (the only evidence that trends differ). */
export function differenceVerdict(verdict: Verdict, a: string, b: string): { label: string; sentence: string } {
  switch (verdict) {
    case "significant_increase":
      return { label: "The trends differ", sentence: `${a} has risen relative to ${b} over the period.` };
    case "significant_decrease":
      return { label: "The trends differ", sentence: `${a} has fallen relative to ${b} over the period.` };
    case "not_yet_significant":
      return { label: "Not yet clear", sentence: "A difference may be present, but the evidence is not strong enough yet." };
    case "no_detectable_trend":
      return { label: "No detectable difference", sentence: "This is not proof that the two regions change at the same rate." };
    case "not_testable":
      return { label: "Not enough data to test", sentence: "Too few months have data in both regions to test the difference." };
  }
}

function tested(r: AnalysisResult): boolean {
  return r.status === "ok" && r.slopePerYear !== undefined && r.pValue !== undefined;
}

/** "+12.3 mm/month per decade" */
export function ratePerDecade(r: AnalysisResult, units: string): string | null {
  return tested(r) ? `${formatSigned(perDecade(r.slopePerYear!), unitDigits(units))} ${units} per decade` : null;
}

/** "About 12 mm/month higher each decade than Terengganu's", from the difference series' Sen's slope. */
export function gapSentence(input: WalkInput): string {
  const { comparison, a, b, units, variableWord } = input;
  const d = comparison.difference;
  if (!tested(d)) return `The gap between the two trends can't be estimated: only ${comparison.sharedValid} months have data in both regions, and the test needs at least 120.`;
  const digits = unitDigits(units);
  const decade = perDecade(d.slopePerYear!);
  const amount = Math.abs(decade).toFixed(digits);
  const ci = d.slopeCI95 ? ` (95% CI ${formatSigned(perDecade(d.slopeCI95[0]), digits)} to ${formatSigned(perDecade(d.slopeCI95[1]), digits)})` : "";
  const size =
    Number(amount) === 0
      ? `${a.name}'s and ${b.name}'s ${variableWord} trends are almost the same`
      : `${a.name}'s ${variableWord} trend is about ${amount} ${units} per decade ${decade > 0 ? "higher" : "lower"} than ${b.name}'s`;
  return `${size}${ci}, estimated from the month-by-month difference between them. Whether that gap is real is the next question.`;
}

function rateStop(key: "a" | "b", side: SideInfo, r: AnalysisResult, units: string): WalkStop {
  const rate = ratePerDecade(r, units);
  return {
    id: `rate:${key}`,
    target: `rate:${key}`,
    tooltip: rate ? `${side.name}: ${rate}` : `${side.name}: no rate`,
    detail: rate ? `${side.name}: ${rateSentence(r, units)}` : `${side.name}: no rate. ${r.reason ?? ""}`.trim(),
  };
}

function realStop(key: "a" | "b", side: SideInfo, r: AnalysisResult): WalkStop {
  const verdict = VERDICT_PLAIN[r.verdict];
  const sentence = tested(r) ? significanceSentence(r) : r.reason;
  return {
    id: `real:${key}`,
    target: `real:${key}`,
    tooltip: `${side.name}: ${verdict.label.toLowerCase()}`,
    detail: [`${side.name} on its own: ${verdict.label.toLowerCase()}.`, sentence, verdict.note].filter(Boolean).join(" "),
  };
}

function coverageStop(key: "a" | "b", side: SideInfo, r: AnalysisResult, hasValueWording: boolean): WalkStop {
  const base = coverageSentence(r.coverage);
  const parts = [`${side.name}: ${hasValueWording ? base.replace("valid data", "a value") : base}`];
  if (side.lowCoverage > 0) {
    parts.push(`In ${side.lowCoverage} of them, retrievals covered less than 80% of the state, so read those months with caution.`);
  }
  if (side.readiness === "limited") parts.push(`Limited: ${side.limitedReason ?? "a small state, so few satellite grid cells."}`);
  return {
    id: `coverage:${key}`,
    target: `coverage:${key}`,
    tooltip: `${side.name}: ${r.coverage.valid} of ${r.coverage.expected} months`,
    detail: parts.join(" "),
  };
}

export function walkthrough(view: CompareView, input: WalkInput): WalkStop[] {
  const { comparison, a, b, units } = input;
  if (view === "rate") {
    return [
      rateStop("a", a, comparison.a, units),
      rateStop("b", b, comparison.b, units),
      { id: "rate:gap", target: "rate:gap", tooltip: "How far apart are they?", detail: gapSentence(input) },
    ];
  }
  if (view === "real") {
    const d = comparison.difference;
    const verdict = differenceVerdict(d.verdict, a.name, b.name);
    const p = tested(d) ? ` (${formatP(d.pValue!)})` : "";
    const caution = a.lowCoverage > 0 || b.lowCoverage > 0 ? " Some months had low spatial coverage, so read this with caution." : "";
    return [
      realStop("a", a, comparison.a),
      realStop("b", b, comparison.b),
      {
        id: "real:diff",
        target: "real:diff",
        tooltip: "Do the trends differ?",
        detail: `Two separate results can't show that the trends differ. Radar subtracted ${b.name}'s monthly anomalies from ${a.name}'s for the ${comparison.sharedValid} months with data in both, then tested that difference: ${verdict.label.toLowerCase()}${p}. ${verdict.sentence}${caution}`,
      },
    ];
  }
  const hasValue = input.hasValueWording ?? false;
  return [
    coverageStop("a", a, comparison.a, hasValue),
    coverageStop("b", b, comparison.b, hasValue),
    {
      id: "coverage:shared",
      target: "coverage:shared",
      tooltip: "Months in both regions",
      detail: [
        `${comparison.sharedValid} of ${comparison.difference.coverage.expected} months have data in both regions; the difference test uses only those.`,
        input.sizeNote,
      ]
        .filter(Boolean)
        .join(" "),
    },
  ];
}
