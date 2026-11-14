const STEPS = ["Variable", "Region", "Period", "Analysis"];

/** Journey progress: variable → region → period → analysis. */
export function StepIndicator({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Progress" className="mb-5 flex flex-wrap items-center gap-2 text-xs">
      {STEPS.map((label, i) => {
        const step = i + 1;
        const state = step < current ? "done" : step === current ? "current" : "todo";
        return (
          <li key={label} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`flex size-5 items-center justify-center rounded-full font-mono text-[11px] ${
                state === "current" ? "bg-selected text-white" : state === "done" ? "bg-ink text-white" : "bg-wash text-muted"
              }`}
            >
              {step}
            </span>
            <span className={state === "todo" ? "text-muted" : "font-medium text-ink"}>{label}</span>
            {step < STEPS.length && <span aria-hidden="true" className="mx-1 h-px w-6 bg-line-strong" />}
          </li>
        );
      })}
    </ol>
  );
}
