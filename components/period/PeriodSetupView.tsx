"use client";

/**
 * Step 3 client view: timeline, live coverage check, local context clues and
 * the agent's questions, with a footer to run the analysis. The selected range
 * is mirrored into the URL (?from=&to=) so Back, refresh and Copy link keep it.
 */
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AgentCursor } from "@/components/discover/AgentCursor";
import { StepNav } from "@/components/layout/StepNav";
import { buttonClasses } from "@/components/ui/Button";
import { variableColor } from "@/components/variable/variableColors";
import { MIN_VALID_MONTHS, type MonthlyValue } from "@/lib/analysis";
import { contextFor } from "@/lib/context";
import type { Period } from "@/lib/evidence/schema";
import { coverageOf, formatPeriod, isTestable, isViewable, lowCoverageMonths, parsePeriod, periodPresets } from "@/lib/explore/period";
import { analysisUrl, periodStepUrl, regionStepUrl, variableStepUrl } from "@/lib/explore/urls";
import { buildQuestions, missingMonthsIn, rangeComment } from "@/lib/period/questions";
import { AgentQuestionList, CursorChips, useAgentTour } from "./AgentQuestions";
import { ContextClues } from "./ContextClues";
import { CoverageCheckLine } from "./CoverageCheckLine";
import { PeriodTimeline, useRangeFractions } from "./PeriodTimeline";

export interface PeriodSetupViewProps {
  heading: ReactNode;
  variable: { id: string; label: string };
  regionId: string;
  units: string;
  gridCellCount?: number;
  /** "grid cells" or "pixels", from the product's resolution. */
  cellWord: string;
  /** The product keeps months with under 80% spatial coverage (flagged, not dropped). */
  keepsLowCoverage: boolean;
  record: Period;
  /** Month availability only (1 = valid, null = missing) and spatial coverage; never values. */
  availability: MonthlyValue[];
}

export function PeriodSetupView({ heading, variable, regionId, units, gridCellCount, cellWord, keepsLowCoverage, record, availability }: PeriodSetupViewProps) {
  const searchParams = useSearchParams();
  const reduced = useReducedMotion() ?? false;
  const color = variableColor(variable.id);
  const [period, setPeriod] = useState<Period>(() => parsePeriod(searchParams.get("from"), searchParams.get("to"), record) ?? record);
  const animateNext = useRef(false);
  const fractions = useRangeFractions(record, period, animateNext, reduced);

  const presets = useMemo(() => periodPresets(availability, record), [availability, record]);
  const coverage = coverageOf(availability, period);
  const lowCoverage = lowCoverageMonths(availability, period);
  const testable = isTestable(coverage);
  const viewable = isViewable(coverage);
  const context = contextFor(variable.id, regionId, period);
  const word = variable.label.toLowerCase();
  const questions = buildQuestions({
    variableWord: word,
    record,
    period,
    coverage,
    missingMonths: missingMonthsIn(availability, period),
    context,
    keepsLowCoverage,
    lowCoverageMonths: lowCoverage,
  });
  const preset = presets.find((p) => p.period.start === period.start && p.period.end === period.end);

  const onChange = useCallback((next: Period, options?: { animate?: boolean }) => {
    animateNext.current = options?.animate ?? false;
    setPeriod(next);
  }, []);

  // Mirror the range into the URL once it settles (no navigation, no history entry per drag step).
  useEffect(() => {
    const timer = setTimeout(() => window.history.replaceState(null, "", periodStepUrl(variable.id, regionId, period)), 300);
    return () => clearTimeout(timer);
  }, [variable.id, regionId, period]);

  // Agent cursor targets.
  const containerRef = useRef<HTMLDivElement>(null);
  const targets = useRef(new Map<string, Element>());
  const register = useCallback(
    (key: string) => (el: Element | null) => {
      if (el) targets.current.set(key, el);
      else targets.current.delete(key);
    },
    [],
  );
  const coverageRef = useMemo(() => register("coverage"), [register]);
  const checkRef = useMemo(() => register("check"), [register]);
  const tour = useAgentTour({
    questions,
    rangeKey: `${period.start}/${period.end}`,
    comment: rangeComment(preset?.label ?? formatPeriod(period), coverage),
    reduced,
  });

  const journey = { variableId: variable.id, regionId, period };
  return (
    <>
      <StepNav
        current={3}
        backHref={regionStepUrl(variable.id, journey)}
        hrefs={{ 1: variableStepUrl(journey), 2: regionStepUrl(variable.id, journey) }}
      />
      {heading}

      <div ref={containerRef} className="relative mt-10 flex w-full flex-col items-center">
        <PeriodTimeline
          record={record}
          period={period}
          onChange={onChange}
          fractions={fractions}
          availability={availability}
          presets={presets}
          color={color}
          variableLabel={variable.label}
          coverageRef={coverageRef}
        />

        <div className="mt-8 w-full">
          <CoverageCheckLine
            ref={checkRef}
            coverage={coverage}
            gridCellCount={gridCellCount}
            cellWord={cellWord}
            keepsLowCoverage={keepsLowCoverage}
            lowCoverage={lowCoverage}
          />
        </div>

        <div className="mt-12 w-full border-t border-line pt-8">
          <ContextClues matches={context} record={record} fractions={fractions} color={color} reduced={reduced} register={register} />
        </div>

        <div className="mt-8 w-full">
          <AgentQuestionList questions={questions} />
        </div>

        <AgentCursor aim={tour.aim} clicks={tour.clicks} reduced={reduced} containerRef={containerRef} targets={targets}>
          <CursorChips tour={tour} reduced={reduced} />
        </AgentCursor>
      </div>

      <footer className="z-30 mt-10 flex w-full flex-col gap-3 border-t border-line bg-canvas/95 py-4 backdrop-blur max-sm:sticky max-sm:bottom-0 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Selected: <span className="font-mono text-ink">{formatPeriod(period)}</span> · {units}
        </p>
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          {viewable ? (
            <>
              <Link href={analysisUrl(variable.id, regionId, period)} className={buttonClasses("primary", "rounded-full px-6")}>
                {testable ? "Run analysis" : "View months"} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              {!testable && (
                <p className="text-xs text-muted">
                  Under {MIN_VALID_MONTHS / 12} years: the chart shows, but no trend test is run.
                </p>
              )}
            </>
          ) : (
            <>
              <button type="button" disabled aria-describedby="run-disabled-reason" className={buttonClasses("primary", "rounded-full px-6")}>
                Run analysis <ArrowRight className="size-4" aria-hidden="true" />
              </button>
              <p id="run-disabled-reason" className="text-xs text-muted">
                No valid months in this range.
              </p>
            </>
          )}
        </div>
      </footer>
    </>
  );
}
