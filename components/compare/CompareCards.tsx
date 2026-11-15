"use client";

/**
 * The comparison's three questions as toggles (How fast / Is it real / How
 * complete). One question shows at a time, with both regions side by side and
 * what the pair shows together underneath. The agent cursor walks through each
 * card: region A, region B, then the joint result, reading a sentence built
 * from the computed results (lib/compare/walkthrough.ts, no AI). The step list
 * under the card drives the same walkthrough from the keyboard and carries the
 * text for screen readers and small screens, where the cursor is hidden.
 */
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AgentCursor } from "@/components/discover/AgentCursor";
import { readingMs } from "@/components/period/AgentQuestions";
import { Card } from "@/components/ui/Card";
import type { AnalysisResult } from "@/lib/analysis";
import { differenceVerdict, COMPARE_VIEWS, ratePerDecade, walkthrough, type CompareView, type SideInfo, type WalkInput } from "@/lib/compare/walkthrough";
import type { Aim } from "@/lib/discover/cycle";
import { coverageSentence, formatP, formatSigned, perDecade, rateSentence, significanceSentence, unitDigits, VERDICT_PLAIN } from "@/lib/explore/format";

export const SERIES_COLORS = { a: "var(--color-selected)", b: "var(--color-compare)" } as const;

/** Where the cursor tip lands on a card: low on the left, so the bubble hangs below the text it explains. */
function aimFor(target: string, tooltip: string): Aim {
  return { target: { kind: "element", key: target, fx: 0.12, fy: 0.92 }, tooltip };
}

export function CompareCards({
  input,
  cellWord,
  headingClassName,
  reduced,
}: {
  input: WalkInput;
  cellWord: string;
  headingClassName: string;
  reduced: boolean;
}) {
  const [view, setView] = useState<CompareView>("rate");
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [guide, setGuide] = useState(true);
  const [clicks, setClicks] = useState(0);
  const stops = useMemo(() => walkthrough(view, input), [view, input]);
  const stop = stops[Math.min(step, stops.length - 1)];

  const choose = (next: CompareView) => {
    if (next === view) return;
    setView(next);
    setStep(0);
    setClicks((c) => c + 1);
  };
  const goTo = (index: number) => {
    setStep(index);
    setClicks((c) => c + 1);
  };

  // Read each stop, then glide to the next; rest on the last one.
  useEffect(() => {
    if (paused || reduced || !guide || step >= stops.length - 1) return;
    const timer = setTimeout(() => {
      setStep((s) => s + 1);
      setClicks((c) => c + 1);
    }, readingMs(stop.detail));
    return () => clearTimeout(timer);
  }, [paused, reduced, guide, step, stops.length, stop.detail]);

  const containerRef = useRef<HTMLDivElement>(null);
  const targets = useRef(new Map<string, Element>());
  const register = useCallback(
    (key: string) => (el: Element | null) => {
      if (el) targets.current.set(key, el);
      else targets.current.delete(key);
    },
    [],
  );

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const i = COMPARE_VIEWS.findIndex((v) => v.id === view);
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = COMPARE_VIEWS[(i + delta + COMPARE_VIEWS.length) % COMPARE_VIEWS.length];
    choose(next.id);
    document.getElementById(`compare-tab-${next.id}`)?.focus();
  };

  const { comparison, a, b, units } = input;
  const active = (key: string) => guide && stop.target === key;

  return (
    <div ref={containerRef} className="relative">
      <div role="tablist" aria-label="Compare by question" className="flex flex-wrap gap-2">
        {COMPARE_VIEWS.map((v) => {
          const selected = v.id === view;
          return (
            <button
              key={v.id}
              id={`compare-tab-${v.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="compare-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => choose(v.id)}
              onKeyDown={onTabKey}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                selected ? "border-ink bg-ink font-medium text-white" : "border-line-strong bg-surface text-ink hover:border-ink"
              }`}
            >
              <ViewIcon view={v.id} />
              {v.title}
            </button>
          );
        })}
      </div>

      <Card id="compare-panel" role="tabpanel" aria-labelledby={`compare-tab-${view}`} className="mt-4 !p-0">
        <div className="grid divide-y divide-line md:grid-cols-2 md:divide-x md:divide-y-0">
          {(["a", "b"] as const).map((key) => {
            const side = key === "a" ? a : b;
            const result = key === "a" ? comparison.a : comparison.b;
            return (
              <section key={key} ref={register(`${view}:${key}`)} aria-label={side.name} className={`p-5 transition-colors ${active(`${view}:${key}`) ? "bg-wash/70" : ""}`}>
                <SideName name={side.name} color={SERIES_COLORS[key]} />
                {view === "rate" && <RateSide result={result} units={units} />}
                {view === "real" && <RealSide result={result} />}
                {view === "coverage" && <CoverageSide side={side} result={result} cellWord={cellWord} hasValueWording={input.hasValueWording ?? false} />}
              </section>
            );
          })}
        </div>
        <section
          ref={register(view === "rate" ? "rate:gap" : view === "real" ? "real:diff" : "coverage:shared")}
          aria-label="Both regions together"
          className={`border-t border-line p-5 transition-colors ${active(stops[2].target) ? "bg-wash/70" : ""}`}
        >
          {view === "rate" && <RateGap input={input} headingClassName={headingClassName} />}
          {view === "real" && <DifferenceTest input={input} headingClassName={headingClassName} />}
          {view === "coverage" && <SharedCoverage input={input} headingClassName={headingClassName} />}
        </section>
      </Card>

      {/* Walkthrough steps: keyboard control for the cursor, and the full text where the cursor is hidden. */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Agent walkthrough:</span>
        <ol className="flex flex-wrap gap-1.5">
          {stops.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={guide && i === step ? "step" : undefined}
                onClick={() => {
                  setGuide(true);
                  goTo(i);
                }}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  guide && i === step ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink hover:border-ink"
                }`}
              >
                <span className="font-mono">{i + 1}</span> {i === 0 ? a.name : i === 1 ? b.name : "Together"}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setGuide((g) => !g)} className="ml-auto hidden text-xs text-muted underline-offset-2 hover:text-ink hover:underline sm:block">
          {guide ? "Hide guide" : "Show guide"}
        </button>
      </div>
      <p aria-live="polite" className="mt-2 rounded-2xl bg-wash px-4 py-3 text-sm leading-relaxed sm:sr-only">
        {stop.detail}
      </p>

      {guide && (
        <AgentCursor aim={aimFor(stop.target, stop.tooltip)} clicks={clicks} reduced={reduced} containerRef={containerRef} targets={targets}>
          <div onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={stop.id + stop.detail}
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="rounded-2xl border border-line bg-surface p-3 text-left text-xs leading-relaxed text-ink shadow-lg"
              >
                {stop.detail}
              </motion.p>
            </AnimatePresence>
          </div>
        </AgentCursor>
      )}
    </div>
  );
}

function SideName({ name, color }: { name: string; color: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium">
      <span aria-hidden="true" className="h-1 w-5 rounded-full" style={{ background: color }} />
      {name}
    </p>
  );
}

function Method({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-xs text-muted">{children}</p>;
}

function tested(r: AnalysisResult): boolean {
  return r.status === "ok" && r.slopePerYear !== undefined && r.pValue !== undefined;
}

function RateSide({ result, units }: { result: AnalysisResult; units: string }) {
  if (!tested(result)) return <p className="mt-3 text-sm text-muted">No rate: {result.reason}</p>;
  const d = unitDigits(units);
  return (
    <>
      <p className="mt-3 font-mono text-2xl font-medium tracking-tight">
        {formatSigned(perDecade(result.slopePerYear!), d)}
        <span className="ml-1.5 font-sans text-sm font-normal text-muted">{units} per decade</span>
      </p>
      <p className="mt-2 text-sm">{rateSentence(result, units)}</p>
      {result.slopeCI95 && (
        <Method>
          Sen&apos;s slope on deseasonalized anomalies · 95% CI <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[0]), d)}</span> to{" "}
          <span className="font-mono">{formatSigned(perDecade(result.slopeCI95[1]), d)}</span>
        </Method>
      )}
    </>
  );
}

function RealSide({ result }: { result: AnalysisResult }) {
  const verdict = VERDICT_PLAIN[result.verdict];
  return (
    <>
      <p className="mt-3 text-xl font-bold">{verdict.label}</p>
      {verdict.note && <p className="mt-1 text-sm text-muted">{verdict.note}</p>}
      <p className="mt-2 text-sm">{tested(result) ? significanceSentence(result) : result.reason}</p>
      {tested(result) && (
        <Method>
          This region on its own · Mann–Kendall with TFPW · <span className="font-mono">{formatP(result.pValue!)}</span>
        </Method>
      )}
    </>
  );
}

function CoverageSide({ side, result, cellWord, hasValueWording }: { side: SideInfo; result: AnalysisResult; cellWord: string; hasValueWording: boolean }) {
  const sentence = coverageSentence(result.coverage);
  return (
    <>
      <p className="mt-3 font-mono text-2xl font-medium tracking-tight">
        {result.coverage.valid}
        <span className="text-muted"> / {result.coverage.expected}</span>
        <span className="ml-1.5 font-sans text-sm font-normal text-muted">months</span>
      </p>
      <p className="mt-2 text-sm">{hasValueWording ? sentence.replace("valid data", "a value") : sentence}</p>
      {side.lowCoverage > 0 && (
        <Flag>
          Low coverage: in <span className="font-mono">{side.lowCoverage}</span> of these months, retrievals covered less than 80% of the state.
        </Flag>
      )}
      {side.readiness === "limited" && <Flag>Limited: {side.limitedReason ?? "a small state, so few satellite grid cells."}</Flag>}
      {side.gridCellCount !== undefined && (
        <Method>
          <span className="font-mono">{side.gridCellCount.toLocaleString("en")}</span> {cellWord}
        </Method>
      )}
    </>
  );
}

function Flag({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 flex items-start gap-1.5 text-sm">
      <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-warn" />
      <span>{children}</span>
    </p>
  );
}

function TogetherHeading({ children, className }: { children: ReactNode; className: string }) {
  return <h3 className={`${className} text-lg`}>{children}</h3>;
}

/** Both rates with their 95% CIs on one axis that includes zero. */
function RateGap({ input, headingClassName }: { input: WalkInput; headingClassName: string }) {
  const { comparison, a, b, units } = input;
  const rows = [
    { key: "a", name: a.name, r: comparison.a, color: SERIES_COLORS.a },
    { key: "b", name: b.name, r: comparison.b, color: SERIES_COLORS.b },
  ].filter((row) => tested(row.r));
  const d = comparison.difference;
  const gap = tested(d) ? ratePerDecade(d, units) : null;
  const bounds = rows.flatMap(({ r }) => [perDecade(r.slopeCI95?.[0] ?? r.slopePerYear!), perDecade(r.slopeCI95?.[1] ?? r.slopePerYear!)]);
  const lo = Math.min(0, ...bounds);
  const hi = Math.max(0, ...bounds);
  const pad = (hi - lo || 1) * 0.08;
  const pos = (v: number) => `${((v - (lo - pad)) / (hi - lo + 2 * pad)) * 100}%`;

  return (
    <>
      <TogetherHeading className={headingClassName}>How far apart?</TogetherHeading>
      {rows.length > 0 && (
        <div className="mt-3 space-y-2" aria-hidden="true">
          {rows.map(({ key, name, r, color }) => (
            <div key={key} className="grid grid-cols-[minmax(0,7rem)_1fr] items-center gap-3 text-xs">
              <span className="truncate text-muted">{name}</span>
              <div className="relative h-5">
                <span className="absolute inset-y-0 w-px bg-ink/40" style={{ left: pos(0) }} />
                {r.slopeCI95 && (
                  <span
                    className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full opacity-40"
                    style={{ left: pos(perDecade(r.slopeCI95[0])), width: `calc(${pos(perDecade(r.slopeCI95[1]))} - ${pos(perDecade(r.slopeCI95[0]))})`, background: color }}
                  />
                )}
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface" style={{ left: pos(perDecade(r.slopePerYear!)), background: color }} />
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[minmax(0,7rem)_1fr] gap-3 text-[11px] text-muted">
            <span />
            <span>Dot: rate per decade · bar: 95% CI · line: zero</span>
          </div>
        </div>
      )}
      <p className="mt-3 text-sm">
        {gap ? (
          <>
            Trend of the difference ({a.name} − {b.name}): <span className="font-mono">{gap}</span>.
          </>
        ) : (
          <>The gap can&apos;t be estimated: too few months have data in both regions.</>
        )}
      </p>
      <Method>Sen&apos;s slope of the month-by-month difference in anomalies. Whether the gap is real: see &ldquo;Is the change real?&rdquo;</Method>
    </>
  );
}

function DifferenceTest({ input, headingClassName }: { input: WalkInput; headingClassName: string }) {
  const { comparison, a, b } = input;
  const d = comparison.difference;
  const verdict = differenceVerdict(d.verdict, a.name, b.name);
  return (
    <>
      <TogetherHeading className={headingClassName}>Do the trends differ?</TogetherHeading>
      <p className="mt-2 text-xl font-bold">{verdict.label}</p>
      <p className="mt-1 text-sm">{verdict.sentence}</p>
      <Method>
        Difference test: {b.name}&apos;s monthly anomalies subtracted from {a.name}&apos;s for <span className="font-mono">{comparison.sharedValid}</span> shared months, then
        Mann–Kendall with TFPW{tested(d) && <> · <span className="font-mono">{formatP(d.pValue!)}</span></>}. Two separate p-values are never used as evidence of a
        difference.
      </Method>
    </>
  );
}

function SharedCoverage({ input, headingClassName }: { input: WalkInput; headingClassName: string }) {
  const { comparison, sizeNote } = input;
  return (
    <>
      <TogetherHeading className={headingClassName}>Months in both regions</TogetherHeading>
      <p className="mt-2 font-mono text-2xl font-medium tracking-tight">
        {comparison.sharedValid}
        <span className="text-muted"> / {comparison.difference.coverage.expected}</span>
      </p>
      <p className="mt-2 text-sm">The difference test uses only months with data in both regions.</p>
      {sizeNote && <p className="mt-2 text-sm">{sizeNote}</p>}
    </>
  );
}

const iconProps = { className: "size-4", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function ViewIcon({ view }: { view: CompareView }) {
  if (view === "rate") return <svg {...iconProps}><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>;
  if (view === "real") return <svg {...iconProps}><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3Z" /></svg>;
  return <svg {...iconProps}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>;
}
