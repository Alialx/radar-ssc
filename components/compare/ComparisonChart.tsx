"use client";

import { useId, useMemo, useState } from "react";
import type { AnalysisResult, MonthlyValue } from "@/lib/analysis";
import type { Period } from "@/lib/evidence/schema";
import { unitDigits } from "@/lib/explore/format";
import { formatMonth } from "@/lib/explore/period";
import { addMonths, monthsInclusive } from "@/lib/utils/dates";

const W = 1000;
const H = 360;
const M = { top: 16, right: 16, bottom: 36, left: 60 };

export interface ChartLine {
  key: string;
  label: string;
  /** CSS colour (a token var). Every line also has a text label in the legend. */
  color: string;
  series: readonly MonthlyValue[];
  result: AnalysisResult;
}

function niceStep(range: number, target: number): number {
  const raw = range / target || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

/**
 * Shared-axis overlay for a comparison: each line's monthly values with its own
 * Sen's-slope trend line (drawn at the series mean, as on the trend explorer).
 * The axis includes zero, so the difference series (which swings around zero)
 * uses the same chart. Missing months break the line.
 */
export function ComparisonChart({
  lines,
  period,
  units,
  title,
  titleClassName = "text-lg font-bold",
  zeroLine = false,
  summary,
}: {
  lines: ChartLine[];
  period: Period;
  units: string;
  title: string;
  titleClassName?: string;
  /** Emphasise y = 0 (difference view). */
  zeroLine?: boolean;
  /** Text alternative for screen readers. */
  summary: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const descId = useId();
  const n = monthsInclusive(period.start, period.end);
  const digits = unitDigits(units);

  const grids = useMemo(
    () =>
      lines.map((line) => {
        const byDate = new Map(line.series.map((p) => [p.date, p.value]));
        return Array.from({ length: n }, (_, i) => {
          const v = byDate.get(addMonths(period.start, i));
          return v === undefined || v === null || !Number.isFinite(v) ? null : v;
        });
      }),
    [lines, n, period.start],
  );

  const values = grids.flat().filter((v): v is number => v !== null);
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(0, ...values);
  const step = niceStep(rawMax - rawMin, 5);
  const yMin = Math.floor(rawMin / step) * step;
  const yMax = Math.ceil((rawMax + (rawMax - rawMin) * 0.04) / step) * step || step;
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => M.top + innerH - ((Math.min(Math.max(v, yMin), yMax) - yMin) / (yMax - yMin)) * innerH;

  const paths = grids.map((grid) => {
    const segments: string[] = [];
    let current = "";
    grid.forEach((v, i) => {
      if (v === null) {
        if (current) segments.push(current);
        current = "";
        return;
      }
      current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    if (current) segments.push(current);
    return segments;
  });

  const trends = lines.map(({ result }) => {
    const d = result.diagnostics;
    if (result.status !== "ok" || result.slopePerYear === undefined || !d) return null;
    const level = (t: number) => d.mean + d.sensIntercept + result.slopePerYear! * t;
    return { x1: x(0), y1: y(level(0)), x2: x(n - 1), y2: y(level((n - 1) / 12)) };
  });

  const yearStep = Math.max(1, Math.ceil(n / 12 / 8));
  const xTicks = Array.from({ length: n }, (_, i) => ({ i, date: addMonths(period.start, i) })).filter(
    (t) => t.date.endsWith("-01") && (Number(t.date.slice(0, 4)) - Number(period.start.slice(0, 4))) % yearStep === 0,
  );
  const yTicks = Array.from({ length: Math.round((yMax - yMin) / step) + 1 }, (_, k) => yMin + k * step);
  const anyTrend = trends.some(Boolean);

  return (
    <figure className="m-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <figcaption className={titleClassName}>{title}</figcaption>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted" aria-label="Legend">
          {lines.map((line) => (
            <li key={line.key} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-0.5 w-5 rounded-full" style={{ background: line.color }} />
              {line.label}
            </li>
          ))}
          {anyTrend && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1 w-5 rounded-full border border-ink/40 bg-ink/10" />
              Thick line: trend (Sen&apos;s slope)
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
              <line
                x1={M.left}
                x2={W - M.right}
                y1={y(v)}
                y2={y(v)}
                className={v === 0 && zeroLine ? "stroke-ink/50" : "stroke-line"}
                strokeDasharray={v === 0 ? undefined : "3 4"}
              />
              <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[11px]">
                {Number(v.toFixed(6))}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t.i} x={x(t.i)} y={H - M.bottom + 20} textAnchor="middle" className="fill-muted font-mono text-[11px]">
              {t.date.slice(0, 4)}
            </text>
          ))}
          <text transform={`translate(14 ${M.top + innerH / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted text-[11px]">
            {units}
          </text>

          {paths.map((segments, k) =>
            segments.map((d, j) => (
              <path key={`${lines[k].key}-${j}`} d={d} fill="none" style={{ stroke: lines[k].color }} strokeWidth={1.4} strokeOpacity={0.8} strokeLinejoin="round" />
            )),
          )}
          {trends.map((t, k) =>
            t ? (
              <g key={lines[k].key}>
                <line {...t} className="stroke-surface" strokeWidth={6} strokeLinecap="round" />
                <line {...t} style={{ stroke: lines[k].color }} strokeWidth={3} strokeLinecap="round" />
              </g>
            ) : null,
          )}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} className="stroke-line-strong" />
              {grids.map((grid, k) =>
                grid[hover] === null ? null : <circle key={lines[k].key} cx={x(hover)} cy={y(grid[hover]!)} r={4.5} style={{ fill: lines[k].color }} />,
              )}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > n / 2 ? "-105%" : "5%"})` }}
          >
            <p className="text-muted">{formatMonth(addMonths(period.start, hover))}</p>
            {lines.map((line, k) => (
              <p key={line.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: line.color }} />
                {line.label}{" "}
                <span className="font-mono">{grids[k][hover] === null ? "missing" : `${grids[k][hover]!.toFixed(digits)} ${units}`}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <p id={descId} className="sr-only">
        {summary}
      </p>
    </figure>
  );
}
