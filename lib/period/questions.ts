/**
 * "Questions about this data" for the period step. Every answer is built from
 * catalogue metadata and computed values (coverage, overlap, the minimum-record
 * rule). No AI call and no text written for a particular state. Context answers
 * always end with the context-only reminder.
 */
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import type { ContextMatch } from "@/lib/context";
import type { Period } from "@/lib/evidence/schema";
import type { Coverage } from "@/lib/explore/period";
import { formatMonth, formatPeriod } from "@/lib/explore/period";
import { addMonths } from "@/lib/utils/dates";

export const CONTEXT_REMINDER = "Context only, not NASA data and never evidence of a cause.";

/** What a question is about; the agent cursor glides to that element. */
export type QuestionTarget = "coverage" | "check" | `context:${string}`;

export interface AgentQuestion {
  id: string;
  target: QuestionTarget;
  question: string;
  answer: string;
}

export interface QuestionInput {
  /** Lower-case word for running text, e.g. "rainfall". */
  variableWord: string;
  record: Period;
  period: Period;
  coverage: Coverage;
  /** Months in the selected period without valid data. */
  missingMonths: string[];
  context: ContextMatch[];
  /**
   * The product keeps months whose retrievals covered under 80% of the state
   * (MAIAC), so a missing month means no retrieval at all. Otherwise (IMERG) a
   * month under 80% valid area is the one left out.
   */
  keepsLowCoverage?: boolean;
  /** Months in the period with a value but under 80% spatial coverage. */
  lowCoverageMonths?: number;
}

export function contextTarget(datasetId: string): QuestionTarget {
  return `context:${datasetId}`;
}

export function buildQuestions(input: QuestionInput): AgentQuestion[] {
  return [...input.context.flatMap((match) => contextQuestions(match, input)), ...coverageQuestions(input), lengthQuestion(input)];
}

function contextQuestions({ dataset, overlap }: ContextMatch, { variableWord, record }: QuestionInput): AgentQuestion[] {
  const target = contextTarget(dataset.id);
  const years = `${dataset.coverage.start}–${dataset.coverage.end}`;
  const overlapSentence = overlap
    ? `Its records (${years}) overlap your selected period in ${span(overlap)}.`
    : `Its records (${years}) do not overlap your selected period.`;
  const questions: AgentQuestion[] = [
    {
      id: `${dataset.id}:relate`,
      target,
      question: `How could ${dataset.shortTitle} relate to ${variableWord}?`,
      answer: `${dataset.why} ${dataset.caveats[0]} ${overlapSentence} ${CONTEXT_REMINDER}`,
    },
  ];
  const recordStartYear = Number(record.start.slice(0, 4));
  if (dataset.coverage.start > recordStartYear) {
    questions.push({
      id: `${dataset.id}:start`,
      target,
      question: `Why does this data start in ${dataset.coverage.start}?`,
      answer: `The ${dataset.agency} dataset on data.gov.my is published for ${years}, ${dataset.cadence}. Radar has no earlier years for it, so it can only frame the ${variableWord} record from ${dataset.coverage.start}. ${CONTEXT_REMINDER}`,
    });
  }
  return questions;
}

function coverageQuestions({ coverage, missingMonths, keepsLowCoverage = false, lowCoverageMonths = 0 }: QuestionInput): AgentQuestion[] {
  const lowNote =
    lowCoverageMonths > 0
      ? ` In ${lowCoverageMonths} of the months with a value, retrievals covered less than 80% of the state (mostly because of cloud); those months are kept but may not represent the whole state.`
      : "";
  if (coverage.missing === 0) {
    return [
      {
        id: "coverage:missing",
        target: "coverage",
        question: "Are any months missing?",
        answer: keepsLowCoverage
          ? `No. All ${coverage.valid} months in this range have a value.${lowNote || " Each one had retrievals over at least 80% of the state."}`
          : `No. All ${coverage.valid} months in this range have valid satellite data over at least 80% of the state's area.`,
      },
    ];
  }
  const shown = missingMonths.slice(0, 3).map(formatMonth).join(", ");
  const more = missingMonths.length > 3 ? ` and ${missingMonths.length - 3} more` : "";
  const them = coverage.missing === 1 ? "it is" : "they are";
  const why = keepsLowCoverage
    ? `had no retrieval over the state at all, so ${them} left out, never filled in or set to zero.`
    : `had valid satellite data over less than 80% of the state's area, so ${them} left out, never filled in.`;
  return [
    {
      id: "coverage:missing",
      target: "coverage",
      question: `Why ${coverage.missing === 1 ? "is 1 month" : `are ${coverage.missing} months`} missing?`,
      answer: `${plural(coverage.missing, "month")} in this range (${shown}${more}) ${why} The test uses the other ${coverage.valid}.${lowNote}`,
    },
  ];
}

function lengthQuestion({ coverage, period }: QuestionInput): AgentQuestion {
  const years = Math.floor(coverage.expected / 12);
  const enough = coverage.valid >= MIN_VALID_MONTHS;
  return {
    id: "check:length",
    target: "check",
    question: `Is ${plural(years, "year")} long enough?`,
    answer: `The trend test needs at least ${MIN_VALID_MONTHS} valid months (${MIN_VALID_MONTHS / 12} years). ${formatPeriod(period)} has ${coverage.valid}, so it ${
      enough ? "can" : "cannot"
    } be tested. A longer record gives a steadier estimate, but no record length can show what caused a change.`,
  };
}

/** The agent's remark after the range changes, e.g. "Last 15 years · 180 valid months, good to test". */
export function rangeComment(label: string, coverage: Coverage): string {
  const verdict = coverage.valid >= MIN_VALID_MONTHS ? "good to test" : `too short, needs ${MIN_VALID_MONTHS / 12}+ years`;
  return `${label} · ${coverage.valid} valid months, ${verdict}`;
}

/** Months in the period with no valid value. */
export function missingMonthsIn(availability: readonly { date: string; value: number | null }[], period: Period): string[] {
  const valid = new Set(availability.filter((p) => p.value !== null && Number.isFinite(p.value)).map((p) => p.date));
  const months: string[] = [];
  for (let m = period.start; m <= period.end; m = addMonths(m, 1)) if (!valid.has(m)) months.push(m);
  return months;
}

function span({ start, end }: { start: number; end: number }): string {
  return start === end ? String(start) : `${start}–${end}`;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
