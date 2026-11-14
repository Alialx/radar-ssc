"use client";

/**
 * The agent's questions on the period step. The cursor tours the context bars,
 * the coverage strip and the check line, offering two or three question chips
 * at each; a chip turns into a short answer bubble, then the cursor moves on.
 * When the range changes it moves to the check line and comments. Answers come
 * from lib/period/questions.ts (catalogue metadata and computed values, no AI).
 * The cursor is decorative; AgentQuestionList offers the same questions to
 * keyboard and screen-reader users, and on small screens.
 */
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Aim } from "@/lib/discover/cycle";
import type { AgentQuestion, QuestionTarget } from "@/lib/period/questions";

const ASK_MS = 7000;
const MAX_CHIPS = 3;

function readingMs(text: string): number {
  return Math.min(14000, Math.max(5000, text.split(/\s+/).length * 280));
}

function stopTooltip(target: QuestionTarget): string {
  if (target.startsWith("context:")) return "Radar agent · a local clue";
  if (target === "coverage") return "Radar agent · which months have data";
  return "Radar agent · can this range be tested?";
}

/** Where the cursor tip lands on each kind of target. */
function aimAt(target: QuestionTarget, tooltip: string): Aim {
  const anchor = target === "check" ? { fx: 0.12, fy: 0.85 } : target === "coverage" ? { fx: 0.2, fy: 0.7 } : { fx: 0.5, fy: 0.95 };
  return { target: { kind: "element", key: target, ...anchor }, tooltip };
}

export interface AgentTour {
  aim: Aim;
  clicks: number;
  chips: AgentQuestion[];
  answer: AgentQuestion | null;
  ask: (id: string) => void;
  setPaused: (paused: boolean) => void;
}

/**
 * Drives the cursor. `rangeKey` changes whenever the selected range changes;
 * after a short pause the cursor goes to the check line with `comment`.
 */
export function useAgentTour({
  questions,
  rangeKey,
  comment,
  reduced,
}: {
  questions: AgentQuestion[];
  rangeKey: string;
  comment: string;
  reduced: boolean;
}): AgentTour {
  const stops = useMemo(() => [...new Set(questions.map((q) => q.target))], [questions]);
  const checkStop = Math.max(0, stops.indexOf("check"));
  // Under reduced motion the cursor stays at the check line (no tour).
  const [stop, setStop] = useState(reduced ? checkStop : 0);
  const [answerId, setAnswerId] = useState<string | null>(null);
  const [commented, setCommented] = useState(false);
  const [paused, setPaused] = useState(false);
  const [clicks, setClicks] = useState(0);
  const firstRange = useRef(rangeKey);

  // A range change sends the cursor to the check line (debounced, so a drag is one comment).
  useEffect(() => {
    if (rangeKey === firstRange.current) return;
    const timer = setTimeout(() => {
      setStop(checkStop);
      setAnswerId(null);
      setCommented(true);
    }, 450);
    return () => clearTimeout(timer);
  }, [rangeKey, checkStop]);

  const target = stops[Math.min(stop, stops.length - 1)] ?? "check";
  const answer = questions.find((q) => q.id === answerId) ?? null;
  const atLast = stop >= stops.length - 1;

  // Ask for a while, or read the answer, then move on. The tour rests at the last stop (the check line).
  useEffect(() => {
    if (paused || reduced) return;
    if (!answer && (atLast || commented)) return;
    const timer = setTimeout(
      () => {
        setAnswerId(null);
        setCommented(false);
        if (!atLast) setStop((s) => s + 1);
      },
      answer ? readingMs(answer.answer) : ASK_MS,
    );
    return () => clearTimeout(timer);
  }, [paused, reduced, answer, atLast, commented, stop]);

  const tooltip = answer ? answer.question : target === "check" && commented ? comment : stopTooltip(target);
  return {
    aim: aimAt(target, tooltip),
    clicks,
    chips: questions.filter((q) => q.target === target).slice(0, MAX_CHIPS),
    answer,
    ask: (id) => {
      setAnswerId(id);
      setClicks((c) => c + 1);
    },
    setPaused,
  };
}

/** Chips or the answer bubble, shown under the cursor (mouse only; the list below is the accessible path). */
export function CursorChips({ tour, reduced }: { tour: AgentTour; reduced: boolean }) {
  return (
    <div onPointerEnter={() => tour.setPaused(true)} onPointerLeave={() => tour.setPaused(false)}>
      <AnimatePresence mode="wait" initial={false}>
        {tour.answer ? (
          <motion.p
            key={`answer:${tour.answer.id}`}
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="rounded-2xl border border-line bg-surface p-3 text-left text-xs leading-relaxed text-ink shadow-lg"
          >
            {tour.answer.answer}
          </motion.p>
        ) : (
          <motion.ul
            key={`chips:${tour.chips.map((c) => c.id).join(",")}`}
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="flex flex-col items-start gap-1.5"
          >
            {tour.chips.map((q) => (
              <li key={q.id}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => tour.ask(q.id)}
                  className="rounded-full border border-line-strong bg-surface px-3 py-1 text-left text-xs text-ink shadow-sm transition-colors hover:border-ink"
                >
                  {q.question}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The same questions and answers as a keyboard- and screen-reader-friendly list. */
export function AgentQuestionList({ questions }: { questions: AgentQuestion[] }) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpenIds((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <details className="group w-full text-left">
      <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-3 py-1 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
        Questions about this data ({questions.length}){" "}
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <ul className="mx-auto mt-3 max-w-2xl divide-y divide-line rounded-2xl border border-line bg-surface">
        {questions.map((q) => {
          const open = openIds.has(q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`answer-${q.id}`}
                onClick={() => toggle(q.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium hover:bg-wash"
              >
                {q.question}
                <span aria-hidden="true" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>
              {open && (
                <p id={`answer-${q.id}`} className="px-4 pb-4 text-sm leading-relaxed text-muted">
                  {q.answer}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
