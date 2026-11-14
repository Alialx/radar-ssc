"use client";

/**
 * Step 3 timeline: the full valid record with year ticks, a dual-handle range
 * slider that snaps to months, a thin coverage strip (one tick per month: valid
 * or missing, never the values, so the trend is not revealed early), quick
 * choice pills and an "Exact dates" fallback. Positions are fractions of the
 * track held in motion values, drawn with transforms only.
 */
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { MonthlyValue } from "@/lib/analysis";
import type { Period } from "@/lib/evidence/schema";
import { formatMonth, formatPeriod, MONTH_NAMES, yearsIn, type PeriodPreset } from "@/lib/explore/period";
import {
  fractionOf,
  keyTarget,
  monthAt,
  nearestBound,
  offsetFromFraction,
  offsetOf,
  recordLength,
  setBound,
  yearTicks,
  type Bound,
} from "@/lib/period/timeline";
import { formatYearMonth } from "@/lib/utils/dates";
import type { VariableColor } from "@/components/variable/variableColors";

const SPRING = { type: "spring", stiffness: 170, damping: 24 } as const;

export interface RangeFractions {
  start: MotionValue<number>;
  end: MotionValue<number>;
}

/**
 * Track positions (0–1) of the two handles. They spring to a new range when
 * `animateNext` is set (quick pills) and follow drags and keys directly.
 */
export function useRangeFractions(record: Period, period: Period, animateNextRef: { current: boolean }, reduced: boolean): RangeFractions {
  const n = recordLength(record);
  const start = useMotionValue(fractionOf(offsetOf(record, period.start), n));
  const end = useMotionValue(fractionOf(offsetOf(record, period.end), n));
  useEffect(() => {
    const to = [fractionOf(offsetOf(record, period.start), n), fractionOf(offsetOf(record, period.end), n)];
    const glide = animateNextRef.current && !reduced;
    animateNextRef.current = false;
    if (!glide) {
      start.jump(to[0]);
      end.jump(to[1]);
      return;
    }
    const controls = [animate(start, to[0], SPRING), animate(end, to[1], SPRING)];
    return () => controls.forEach((c) => c.stop());
  }, [record, period, n, start, end, animateNextRef, reduced]);
  return { start, end };
}

/** Full-width layer shifted by a fraction of the track (percent of its own width = percent of the track). */
export function useShift(fraction: MotionValue<number>) {
  return useTransform(fraction, (f) => `${f * 100}%`);
}

export interface PeriodTimelineProps {
  record: Period;
  period: Period;
  onChange: (period: Period, options?: { animate?: boolean }) => void;
  fractions: RangeFractions;
  availability: readonly MonthlyValue[];
  presets: PeriodPreset[];
  color: VariableColor;
  variableLabel: string;
  /** Registers the coverage strip for the agent cursor. */
  coverageRef?: (element: Element | null) => void;
}

export function PeriodTimeline({ record, period, onChange, fractions, availability, presets, color, variableLabel, coverageRef }: PeriodTimelineProps) {
  const n = recordLength(record);
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<Bound | null>(null);
  const [width, setWidth] = useState(900);
  const startShift = useShift(fractions.start);
  const endShift = useShift(fractions.end);
  const rangeScale = useTransform([fractions.start, fractions.end], ([s, e]: number[]) => Math.max(0, e - s));

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || 900));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const offsetAt = (clientX: number) => {
    const box = trackRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    return offsetFromFraction((clientX - box.left) / box.width, n);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const offset = offsetAt(event.clientX);
    const handle = (event.target as HTMLElement).closest<HTMLElement>("[data-bound]")?.dataset.bound as Bound | undefined;
    const bound = handle ?? nearestBound(period, offset, record);
    setDragging(bound);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (!handle) onChange(setBound(period, bound, offset, record));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const next = setBound(period, dragging, offsetAt(event.clientX), record);
    if (next.start !== period.start || next.end !== period.end) onChange(next);
  };
  const stopDrag = () => setDragging(null);

  const onKeyDown = (bound: Bound) => (event: KeyboardEvent<HTMLDivElement>) => {
    const target = keyTarget(event.key, offsetOf(record, period[bound]), n);
    if (target === null) return;
    event.preventDefault();
    onChange(setBound(period, bound, target, record));
  };

  const ticks = yearTicks(record, Math.max(3, Math.floor(width / 64)));
  const missing = availability.filter((p) => p.value === null).length;

  return (
    <div className="w-full">
      <p className="text-center font-mono text-lg tracking-tight sm:text-xl" aria-hidden="true">
        {formatPeriod(period)}
      </p>

      {/* Track: tinted range, coverage strip and handles share one coordinate system. */}
      <div
        ref={trackRef}
        className="relative mt-4 h-14 cursor-pointer touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-9 -translate-y-1/2 rounded-full bg-wash" />
        <motion.div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 h-9 origin-left -translate-y-1/2 rounded-md"
          style={{ x: startShift, scaleX: rangeScale, background: color.tint }}
        />
        <div ref={coverageRef} className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2">
          <CoverageStrip availability={availability} record={record} />
        </div>
        <Handle bound="start" shift={startShift} month={period.start} record={record} color={color} active={dragging === "start"} onKeyDown={onKeyDown("start")} label={`Start of the ${variableLabel.toLowerCase()} period`} />
        <Handle bound="end" shift={endShift} month={period.end} record={record} color={color} active={dragging === "end"} onKeyDown={onKeyDown("end")} label={`End of the ${variableLabel.toLowerCase()} period`} />
      </div>

      {/* Year ticks */}
      <div aria-hidden="true" className="relative h-5">
        {ticks.map((t) => (
          <span
            key={t.year}
            className="absolute top-0 -translate-x-1/2 font-mono text-[11px] text-muted"
            style={{ left: `${fractionOf(t.offset, n) * 100}%` }}
          >
            {t.year}
          </span>
        ))}
      </div>

      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-1 rounded-sm bg-subtle" /> Month with valid data
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-1 rounded-sm bg-warn" /> Missing month{missing ? ` (${missing} in record)` : " (none in record)"}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-4 rounded-sm" style={{ background: color.tint }} /> Selected range
        </span>
      </p>

      <QuickPills presets={presets} period={period} onPick={(p) => onChange(p, { animate: true })} />
      <ExactDates record={record} period={period} onChange={onChange} />
    </div>
  );
}

function Handle({
  bound,
  shift,
  month,
  record,
  color,
  active,
  onKeyDown,
  label,
}: {
  bound: Bound;
  shift: MotionValue<string>;
  month: string;
  record: Period;
  color: VariableColor;
  active: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  label: string;
}) {
  const n = recordLength(record);
  return (
    <motion.div className="pointer-events-none absolute inset-x-0 top-1/2 h-0" style={{ x: shift }}>
      <div
        role="slider"
        tabIndex={0}
        data-bound={bound}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={offsetOf(record, month)}
        aria-valuetext={formatMonth(month)}
        onKeyDown={onKeyDown}
        className={`pointer-events-auto absolute left-0 top-0 flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 bg-surface shadow-md transition-transform focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${
          active ? "scale-110 cursor-grabbing" : "hover:scale-105"
        }`}
        style={{ borderColor: color.fill, outline: "none" }}
      >
        <span aria-hidden="true" className="h-3 w-0.5 rounded-full" style={{ background: color.fill }} />
      </div>
    </motion.div>
  );
}

/** One tick per month: grey when valid, amber when missing. Values are never shown here. */
function CoverageStrip({ availability, record }: { availability: readonly MonthlyValue[]; record: Period }) {
  const n = recordLength(record);
  const valid = new Set(availability.filter((p) => p.value !== null).map((p) => p.date));
  return (
    <svg viewBox={`0 0 ${Math.max(1, n - 1)} 1`} preserveAspectRatio="none" className="block size-full overflow-visible" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const ok = valid.has(monthAt(record, i));
        return <rect key={i} x={i - 0.3} y={ok ? 0.2 : 0} width={0.6} height={ok ? 0.6 : 1} style={{ fill: ok ? "var(--color-subtle)" : "var(--color-warn)" }} />;
      })}
    </svg>
  );
}

function QuickPills({ presets, period, onPick }: { presets: PeriodPreset[]; period: Period; onPick: (period: Period) => void }) {
  return (
    <div role="group" aria-label="Quick choices" className="mt-6 flex flex-wrap justify-center gap-2">
      {presets.map((preset) => {
        const active = preset.period.start === period.start && preset.period.end === period.end;
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(preset.period)}
            className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
              active ? "border-ink bg-ink font-medium text-white" : "border-line-strong bg-surface text-ink hover:border-ink"
            }`}
          >
            {preset.label}
            {!preset.testable && <span className="sr-only"> (chart only, too short to test)</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Month / year selects: the accessible alternative to dragging. */
function ExactDates({ record, period, onChange }: { record: Period; period: Period; onChange: PeriodTimelineProps["onChange"] }) {
  const years = yearsIn(record);
  const set = (which: Bound, part: "year" | "month", value: number) => {
    const current = period[which];
    const year = part === "year" ? value : Number(current.slice(0, 4));
    const month = part === "month" ? value : Number(current.slice(5, 7));
    const offset = offsetOf(record, formatYearMonth(year, month));
    onChange(setBound(period, which, offset, record), { animate: true });
  };
  return (
    <details className="group mt-4 text-center">
      <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-3 py-1 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
        Exact dates <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-180">▾</span>
      </summary>
      <fieldset className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-4 text-left">
        <legend className="sr-only">Exact start and end month</legend>
        {(["start", "end"] as const).map((which) => {
          const word = which === "start" ? "From" : "To";
          return (
            <div key={which}>
              <span className="text-xs text-muted">{word}</span>
              <div className="mt-1 flex gap-2">
                <select
                  aria-label={`${word} month`}
                  value={Number(period[which].slice(5, 7))}
                  onChange={(e) => set(which, "month", Number(e.target.value))}
                  className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-2 py-2 font-mono text-sm"
                >
                  {MONTH_NAMES.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`${word} year`}
                  value={Number(period[which].slice(0, 4))}
                  onChange={(e) => set(which, "year", Number(e.target.value))}
                  className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-2 py-2 font-mono text-sm"
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </fieldset>
    </details>
  );
}
