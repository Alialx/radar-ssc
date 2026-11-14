"use client";

/**
 * Local context datasets as "clues" on the period timeline: one thin bar per
 * dataset on the same year scale. The part inside the selected range is
 * highlighted and follows the handles. A bar opens a small card with the
 * source details. Context only, never NASA data and never evidence of a cause.
 */
import { AnimatePresence, motion, useTransform } from "motion/react";
import { useId, useState } from "react";
import type { ContextMatch } from "@/lib/context";
import type { Period } from "@/lib/evidence/schema";
import { CONTEXT_REMINDER } from "@/lib/period/questions";
import { fractionOf, recordLength, yearSpanOffsets } from "@/lib/period/timeline";
import type { VariableColor } from "@/components/variable/variableColors";
import type { RangeFractions } from "./PeriodTimeline";

export function ContextClues({
  matches,
  record,
  fractions,
  color,
  reduced,
  register,
}: {
  matches: ContextMatch[];
  record: Period;
  fractions: RangeFractions;
  color: VariableColor;
  reduced: boolean;
  /** Registers each bar for the agent cursor (key "context:<id>"). */
  register: (key: string) => (element: Element | null) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (matches.length === 0) {
    return <p className="text-sm text-muted">No approved Malaysian context dataset matches this variable and state yet.</p>;
  }
  return (
    <section aria-labelledby="context-clues-title" className="w-full text-left">
      <h2 id="context-clues-title" className="text-center text-sm font-medium">
        Local clues <span className="font-normal text-muted">· Malaysian open data that can frame this signal</span>
      </h2>
      <ul className="mt-4 space-y-4">
        {matches.map((match) => (
          <ContextBar
            key={match.dataset.id}
            match={match}
            record={record}
            fractions={fractions}
            color={color}
            reduced={reduced}
            open={openId === match.dataset.id}
            onToggle={() => setOpenId((id) => (id === match.dataset.id ? null : match.dataset.id))}
            barRef={register(`context:${match.dataset.id}`)}
          />
        ))}
      </ul>
    </section>
  );
}

function ContextBar({
  match: { dataset, overlap },
  record,
  fractions,
  color,
  reduced,
  open,
  onToggle,
  barRef,
}: {
  match: ContextMatch;
  record: Period;
  fractions: RangeFractions;
  color: VariableColor;
  reduced: boolean;
  open: boolean;
  onToggle: () => void;
  barRef: (element: Element | null) => void;
}) {
  const n = recordLength(record);
  const span = yearSpanOffsets(dataset.coverage, record);
  const from = span ? fractionOf(span.from, n) : 0;
  const to = span ? fractionOf(span.to, n) : 0;
  const lit = useTransform([fractions.start, fractions.end], ([s, e]: number[]) => ({ lo: Math.max(from, s), hi: Math.min(to, e) }));
  const litX = useTransform(lit, ({ lo }) => `${lo * 100}%`);
  const litScale = useTransform(lit, ({ lo, hi }) => Math.max(0, hi - lo));
  const cardId = useId();
  const years = `${dataset.coverage.start}–${dataset.coverage.end}`;

  return (
    <li>
      <button
        type="button"
        ref={barRef}
        aria-expanded={open}
        aria-controls={cardId}
        onClick={onToggle}
        className="group block w-full rounded-lg py-1.5 text-left transition-colors hover:bg-wash"
      >
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
          <span className="font-medium">{dataset.title}</span>
          <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted group-hover:bg-surface">Context only</span>
          <span className="font-mono text-xs text-muted">{years}</span>
          <span className="ml-auto text-xs text-muted">
            {overlap ? (
              <>
                In your range: <span className="font-mono">{overlap.start === overlap.end ? overlap.start : `${overlap.start}–${overlap.end}`}</span>
              </>
            ) : (
              "Outside your range"
            )}
          </span>
        </span>
        <span aria-hidden="true" className="relative mt-2 block h-1.5 w-full">
          {span ? (
            <>
              <span className="absolute inset-y-0 rounded-full bg-line-strong" style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }} />
              <motion.span className="absolute inset-0 origin-left rounded-full" style={{ x: litX, scaleX: litScale, background: color.fill }} />
            </>
          ) : (
            <span className="absolute inset-0 rounded-full border border-dashed border-line-strong" />
          )}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={cardId}
            initial={reduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="mt-2 rounded-2xl border border-line bg-surface p-4 text-sm shadow-[var(--shadow-card)]"
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">Source</dt>
              <dd>{dataset.agency}</dd>
              <dt className="text-muted">Cadence</dt>
              <dd className="capitalize">{dataset.cadence}</dd>
              <dt className="text-muted">Years</dt>
              <dd className="font-mono">{years}</dd>
              <dt className="text-muted">Licence</dt>
              <dd>{dataset.licence}</dd>
            </dl>
            <p className="mt-3">{dataset.why}</p>
            <p className="mt-3 text-xs text-muted">{CONTEXT_REMINDER}</p>
            <a href={dataset.pageUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-medium underline underline-offset-2 hover:text-selected">
              View on data.gov.my
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
