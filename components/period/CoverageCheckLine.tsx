"use client";

/**
 * Live coverage check under the timeline: valid and missing months, low-coverage
 * months (products that keep them), grid cells or pixels, and whether the range
 * is long enough to test. Numbers ease to their
 * new value (instant under reduced motion). A separate, debounced live region
 * announces the result so a slider drag is not read out month by month.
 */
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useState, type Ref } from "react";
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import type { Coverage } from "@/lib/explore/period";

export function CoverageCheckLine({
  coverage,
  gridCellCount,
  cellWord = "grid cells",
  keepsLowCoverage = false,
  lowCoverage = 0,
  ref,
}: {
  coverage: Coverage;
  gridCellCount?: number;
  cellWord?: string;
  /** Say "with a value" rather than "valid": low-coverage months are kept, not checked against the 80% rule. */
  keepsLowCoverage?: boolean;
  lowCoverage?: number;
  ref?: Ref<HTMLParagraphElement>;
}) {
  const testable = coverage.valid >= MIN_VALID_MONTHS;
  const years = MIN_VALID_MONTHS / 12;
  const validWord = keepsLowCoverage ? "with a value" : "valid";
  const lowText = lowCoverage > 0 ? ` ${lowCoverage} under 80% coverage.` : "";
  const announcement = `${coverage.valid} of ${coverage.expected} months ${validWord}, ${coverage.missing} missing.${lowText} ${
    testable ? `Long enough to test.` : `Chart only: the trend test needs at least ${years} years of valid months.`
  }`;
  const [spoken, setSpoken] = useState(announcement);
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(announcement), 600);
    return () => clearTimeout(timer);
  }, [announcement]);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <p ref={ref} className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted" aria-hidden="true">
        <span>
          <Num value={coverage.valid} className="text-ink" /> of <Num value={coverage.expected} /> months {validWord}
        </span>
        <Dot />
        <span>
          <Num value={coverage.missing} className={coverage.missing ? "text-ink" : undefined} /> missing
        </span>
        {lowCoverage > 0 && (
          <>
            <Dot />
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-warn" />
              <Num value={lowCoverage} className="text-ink" /> under 80% coverage
            </span>
          </>
        )}
        {gridCellCount !== undefined && (
          <>
            <Dot />
            <span>
              <Num value={gridCellCount} /> {cellWord}
            </span>
          </>
        )}
        <Dot />
        {testable ? (
          <span className="font-medium text-ink">✓ Long enough to test ({years}+ years)</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warn px-2.5 py-0.5 font-medium text-ink">
            <span aria-hidden="true" className="size-2 rounded-full bg-warn" />
            Chart only · trend test needs {years}+ years
          </span>
        )}
      </p>
      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>
    </div>
  );
}

function Dot() {
  return <span aria-hidden="true">·</span>;
}

/** Integer that eases from its previous value (a motion value rendered as text, no React render per frame). */
function Num({ value, className = "" }: { value: number; className?: string }) {
  const reduced = useReducedMotion() ?? false;
  const current = useMotionValue(value);
  const rounded = useTransform(current, (v) => Math.round(v).toLocaleString("en"));
  useEffect(() => {
    if (reduced) {
      current.jump(value);
      return;
    }
    const controls = animate(current, value, { duration: 0.35, ease: "easeOut" });
    return () => controls.stop();
  }, [value, reduced, current]);
  return <motion.span className={`font-mono tabular-nums ${className}`}>{rounded}</motion.span>;
}
