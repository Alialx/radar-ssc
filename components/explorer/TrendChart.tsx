"use client";

import { useId, useMemo, useState } from "react";
import type { AnalysisResult, MonthlyValue } from "@/lib/analysis";
import type { Period } from "@/lib/evidence/schema";
import { unitDigits } from "@/lib/explore/format";
import { formatMonth } from "@/lib/explore/period";
import { addMonths, monthsInclusive } from "@/lib/utils/dates";
import type { VariableColor } from "@/components/variable/variableColors";

const W = 1000;
const H = 380;
const M = { top: 16, right: 16, bottom: 36, left: 56 };

function niceStep(range: number, target: number): number {
  const raw = range / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

export interface TrendChartProps {
  series: readonly MonthlyValue[];
  period: Period;
  result: AnalysisResult;
  units: string;
  title: string;
  /** Observed series in the variable colour, CI band in its tint. */
  color: Pick<VariableColor, "fill" | "tint">;
  titleClassName?: string;
}

/**
 * Observed monthly series (variable colour) with the black Sen's-slope trend
 * line and a band (variable tint) spanning
 * its 95% confidence interval. Missing months are marked on the axis. The
 * trend is fitted to deseasonalized anomalies and drawn at the series mean.
 */
export function TrendChart({ series, period, result, units, title, color, titleClassName = "text-lg font-bold" }: TrendChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const descId = useId();
  const n = monthsInclusive(period.start, period.end);

  const months = useMemo(() => {
    const byDate = new Map(series.map((p) => [p.date, p.value]));
    return Array.from({ length: n }, (_, i) => {
      const date = addMonths(period.start, i);
      const value = byDate.get(date);
      return { date, value: value === undefined || value === null || !Number.isFinite(value) ? null : value };
    });
  }, [series, period.start, n]);

  const values = months.flatMap((m) => (m.value === null ? [] : [m.value]));
  const maxValue = values.length ? Math.max(...values) : 1;
  const yStep = niceStep(maxValue, 4);
  const yMax = Math.ceil((maxValue * 1.05) / yStep) * yStep || 1;
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => M.top + innerH - (Math.max(0, Math.min(v, yMax)) / yMax) * innerH;

  // Observed line, broken at missing months.
  const segments: string[] = [];
  let current = "";
  months.forEach((m, i) => {
    if (m.value === null) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(m.value).toFixed(1)}`;
  });
  if (current) segments.push(current);

  // Trend line and CI band (only for a tested result).
  const trend = (() => {
    const d = result.diagnostics;
    if (result.status !== "ok" || result.slopePerYear === undefined || !result.slopeCI95 || !d) return null;
    const tEnd = (n - 1) / 12;
    const tMid = tEnd / 2;
    const level = (t: number) => d.mean + d.sensIntercept + result.slopePerYear! * t;
    const pivot = level(tMid);
    const at = (slope: number, t: number) => pivot + slope * (t - tMid);
    const [lo, hi] = result.slopeCI95;
    const band = [
      [0, Math.max(at(lo, 0), at(hi, 0))],
      [tEnd, Math.max(at(lo, tEnd), at(hi, tEnd))],
      [tEnd, Math.min(at(lo, tEnd), at(hi, tEnd))],
      [0, Math.min(at(lo, 0), at(hi, 0))],
    ]
      .map(([t, v], k) => `${k ? "L" : "M"}${x(t * 12).toFixed(1)},${y(v).toFixed(1)}`)
      .join("") + "Z";
    return { line: { x1: x(0), y1: y(level(0)), x2: x(n - 1), y2: y(level(tEnd)) }, band };
  })();

  const yearStep = Math.max(1, Math.ceil(n / 12 / 8));
  const xTicks = months
    .map((m, i) => ({ i, year: Number(m.date.slice(0, 4)), month: m.date.slice(5, 7) }))
    .filter((t) => t.month === "01" && (t.year - Number(period.start.slice(0, 4))) % yearStep === 0);
  const yTicks = Array.from({ length: Math.floor(yMax / yStep) + 1 }, (_, k) => k * yStep);
  const gaps = months.flatMap((m, i) => (m.value === null ? [i] : []));
  const hovered = hover === null ? null : months[hover];

  return (
    <figure className="m-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <figcaption className={titleClassName}>{title}</figcaption>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: color.fill }} /> Observed values
          </li>
          {trend && (
            <>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-5 bg-ink" /> Trend line (Sen&apos;s slope)
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-3 w-5 rounded-sm" style={{ background: color.tint }} /> 95% CI of trend
              </li>
            </>
          )}
          {gaps.length > 0 && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rotate-45 bg-warn" /> Missing month
            </li>
          )}
        </ul>
      </div>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-describedby={descId}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const px = ((event.clientX - box.left) / box.width) * W;
            const i = Math.round(((px - M.left) / innerW) * (n - 1));
            setHover(i >= 0 && i < n ? i : null);
          }}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} className="stroke-line" strokeDasharray={v === 0 ? undefined : "3 4"} />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[11px]">
                {Number(v.toFixed(6))}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t.i} x={x(t.i)} y={H - M.bottom + 20} textAnchor="middle" className="fill-muted font-mono text-[11px]">
              {t.year}
            </text>
          ))}
          <text transform={`translate(14 ${M.top + innerH / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[11px]">
            {units}
          </text>

          {trend && <path d={trend.band} style={{ fill: color.tint }} />}
          {segments.map((d, k) => (
            <path key={k} d={d} fill="none" style={{ stroke: color.fill }} strokeWidth={1.6} strokeLinejoin="round" />
          ))}
          {months.map((m, i) =>
            m.value === null ? null : <circle key={m.date} cx={x(i)} cy={y(m.value)} r={2} className="fill-surface" style={{ stroke: color.fill }} strokeWidth={1.2} />,
          )}
          {trend && <line {...trend.line} className="stroke-ink" strokeWidth={2} />}
          {gaps.map((i) => (
            <rect key={i} x={x(i) - 3.5} y={H - M.bottom - 3.5} width={7} height={7} transform={`rotate(45 ${x(i)} ${H - M.bottom})`} className="fill-warn" />
          ))}
          {hovered && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} className="stroke-line-strong" />
              {hovered.value !== null && <circle cx={x(hover)} cy={y(hovered.value)} r={4.5} style={{ fill: color.fill }} />}
            </g>
          )}
        </svg>
        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > n / 2 ? "-105%" : "5%"})` }}
          >
            <span className="text-muted">{formatMonth(hovered.date)}</span>{" "}
            <span className="font-mono">{hovered.value === null ? "missing" : `${hovered.value.toFixed(unitDigits(units))} ${units}`}</span>
          </div>
        )}
      </div>
      <p id={descId} className="sr-only">
        {chartSummary(months, period, units)}
      </p>
    </figure>
  );
}

function chartSummary(months: { date: string; value: number | null }[], period: Period, units: string): string {
  const valid = months.filter((m) => m.value !== null) as { date: string; value: number }[];
  if (!valid.length) return "No valid months in this period.";
  const max = valid.reduce((a, b) => (b.value > a.value ? b : a));
  const min = valid.reduce((a, b) => (b.value < a.value ? b : a));
  return `Monthly series from ${formatMonth(period.start)} to ${formatMonth(period.end)}: ${valid.length} of ${months.length} months valid. Highest ${max.value.toFixed(unitDigits(units))} ${units} in ${formatMonth(max.date)}; lowest ${min.value.toFixed(unitDigits(units))} ${units} in ${formatMonth(min.date)}.`;
}
