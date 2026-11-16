"use client";

import type { CursorTarget } from "@/lib/discover/cycle";
import type { DiscoverVariable } from "@/lib/discover/options";
import { VariableIcon } from "@/components/variable/variableIcons";

/** Variable chips; clicking one pins it in the headline. Not-Ready variables carry a "Soon" tag. */
export function VariableChips({
  variables,
  activeIndex,
  onPick,
  registerTarget,
}: {
  variables: DiscoverVariable[];
  activeIndex: number;
  onPick: (index: number) => void;
  registerTarget: (target: CursorTarget) => (element: HTMLElement | null) => void;
}) {
  return (
    <ul aria-label="Variables" className="flex flex-wrap justify-center gap-2">
      {variables.map((v, i) => {
        const active = i === activeIndex;
        return (
          <li key={v.id}>
            <button
              ref={registerTarget({ kind: "chip", index: i })}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(i)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                active ? "border-ink/70 bg-wash font-medium text-ink" : "border-line-strong bg-surface text-muted hover:border-ink/40 hover:text-ink"
              }`}
            >
              <VariableIcon id={v.id} className={`size-4 ${active ? v.colorClass : ""}`} />
              {v.chipLabel}
              {!v.ready && <span className="rounded-full bg-wash px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">Soon</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
