"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MonthlyValue } from "@/lib/analysis";
import { MIN_VALID_MONTHS } from "@/lib/analysis";
import { contextFor } from "@/lib/context";
import type { Period } from "@/lib/evidence/schema";
import {
  clampToRecord,
  coverageOf,
  formatPeriod,
  isTestable,
  MONTH_NAMES,
  periodPresets,
  yearsIn,
} from "@/lib/explore/period";
import { formatYearMonth } from "@/lib/utils/dates";
import { Button } from "@/components/ui/Button";

export interface PeriodDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (period: Period) => void;
  variableId: string;
  variableLabel: string;
  regionId: string;
  regionName: string;
  units: string;
  gridCellCount?: number;
  record: Period;
  series: readonly MonthlyValue[];
  initial?: Period;
  confirmLabel?: string;
}

/**
 * Step 3 — choose the analysis period. Limited to the verified valid record,
 * shows the coverage that period would have, and lists approved Malaysian
 * context datasets with their overlap so the user can choose a useful window.
 */
export function PeriodDialog(props: PeriodDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, onClose } = props;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="period-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[min(56rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {open && <PeriodDialogBody key={`${props.regionId}:${props.initial?.start}:${props.initial?.end}`} {...props} />}
    </dialog>
  );
}

function PeriodDialogBody({
  onClose,
  onConfirm,
  variableId,
  variableLabel,
  regionId,
  regionName,
  units,
  gridCellCount,
  record,
  series,
  initial,
  confirmLabel = "Run analysis",
}: PeriodDialogProps) {
  const [period, setPeriod] = useState<Period>(initial ?? record);
  const presets = useMemo(() => periodPresets(series, record), [series, record]);
  const coverage = coverageOf(series, period);
  const testable = isTestable(coverage);
  const context = contextFor(variableId, regionId, period);
  const years = yearsIn(record);
  const ids = { start: useId(), end: useId() };

  const setBound = (which: "start" | "end", part: "year" | "month", value: number) => {
    const current = period[which];
    const year = part === "year" ? value : Number(current.slice(0, 4));
    const month = part === "month" ? value : Number(current.slice(5, 7));
    const next = { ...period, [which]: clampToRecord(formatYearMonth(year, month), record) };
    if (next.start > next.end) {
      if (which === "start") next.end = next.start;
      else next.start = next.end;
    }
    setPeriod(next);
  };

  return (
    <form
      method="dialog"
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm(period);
      }}
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-selected">Step 3 · Period</p>
          <h2 id="period-dialog-title" className="mt-1 text-2xl font-bold tracking-tight">
            Choose a period for {variableLabel.toLowerCase()} in {regionName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Valid record: <span className="font-mono">{formatPeriod(record)}</span>. Aggregation: monthly.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-muted hover:bg-wash hover:text-ink">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className="grid gap-6 px-6 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="Period" className="space-y-5">
          <fieldset>
            <legend className="text-sm font-medium">Quick choices</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {presets.map((preset) => {
                const active = preset.period.start === period.start && preset.period.end === period.end;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(preset.period)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                      active ? "border-selected bg-selected text-white" : "border-line-strong bg-surface hover:border-selected"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="grid grid-cols-2 gap-4">
            <legend className="mb-2 text-sm font-medium">Custom range</legend>
            {(["start", "end"] as const).map((which) => (
              <div key={which}>
                <label htmlFor={ids[which]} className="text-xs text-muted">
                  {which === "start" ? "From" : "To"}
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    aria-label={`${which === "start" ? "From" : "To"} month`}
                    value={Number(period[which].slice(5, 7))}
                    onChange={(e) => setBound(which, "month", Number(e.target.value))}
                    className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-2 py-2 font-mono text-sm"
                  >
                    {MONTH_NAMES.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <select
                    id={ids[which]}
                    aria-label={`${which === "start" ? "From" : "To"} year`}
                    value={Number(period[which].slice(0, 4))}
                    onChange={(e) => setBound(which, "year", Number(e.target.value))}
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
            ))}
          </fieldset>

          <div className="rounded-[var(--radius-control)] bg-wash p-4" aria-live="polite">
            <h3 className="text-sm font-medium">Coverage check</h3>
            <dl className="mt-2 grid grid-cols-3 gap-3 text-sm">
              <Stat term="Valid months" value={`${coverage.valid} / ${coverage.expected}`} />
              <Stat term="Missing" value={String(coverage.missing)} />
              <Stat term="Grid cells" value={gridCellCount === undefined ? "—" : String(gridCellCount)} />
            </dl>
            {testable ? (
              <p className="mt-3 text-sm text-muted">Long enough to test for a trend (at least {MIN_VALID_MONTHS / 12} years of valid months).</p>
            ) : (
              <p className="mt-3 flex gap-2 text-sm">
                <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
                <span>
                  <strong className="font-medium">Too short to test.</strong> A trend test needs at least {MIN_VALID_MONTHS} valid months
                  ({MIN_VALID_MONTHS / 12} years).{" "}
                  <button type="button" onClick={() => setPeriod(record)} className="font-medium text-selected underline underline-offset-2">
                    Use the full record
                  </button>
                </span>
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="local-context-title" className="space-y-3">
          <div>
            <h3 id="local-context-title" className="text-sm font-medium">
              Local context for {regionName}
            </h3>
            <p className="text-xs text-muted">
              Malaysian open data (data.gov.my) that can frame this signal. Context only — not NASA data, and never evidence of a cause.
            </p>
          </div>
          {context.length === 0 ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-line-strong p-4 text-sm text-muted">
              No approved Malaysian context dataset matches this variable and region yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {context.map(({ dataset, overlap }) => (
                <li key={dataset.id} className="rounded-[var(--radius-control)] border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{dataset.title}</p>
                    <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted">Context only</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {dataset.agency} · {dataset.cadence} · {dataset.geography} ·{" "}
                    <span className="font-mono">
                      {dataset.coverage.start}–{dataset.coverage.end}
                    </span>
                  </p>
                  <p className="mt-2 text-sm">{dataset.why}</p>
                  <p className={`mt-2 text-xs ${overlap ? "text-selected" : "text-muted"}`}>
                    {overlap ? (
                      <>
                        Overlaps your period in <span className="font-mono">{overlap.start}–{overlap.end}</span>
                      </>
                    ) : (
                      "No overlap with this period"
                    )}
                  </p>
                  <a href={dataset.pageUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-muted underline underline-offset-2 hover:text-ink">
                    View on data.gov.my ({dataset.licence})
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <footer className="flex flex-col-reverse gap-3 border-t border-line px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Selected: <span className="font-mono text-ink">{formatPeriod(period)}</span> · {units}
        </p>
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{confirmLabel}</Button>
        </div>
      </footer>
    </form>
  );
}

function Stat({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{term}</dt>
      <dd className="mt-0.5 font-mono">{value}</dd>
    </div>
  );
}
