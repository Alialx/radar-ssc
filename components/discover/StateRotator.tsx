"use client";

import { RotateCw } from "lucide-react";
import { Fragment } from "react";
import type { CursorTarget } from "@/lib/discover/cycle";
import type { DiscoverState } from "@/lib/discover/options";
import { Emoji } from "./DiscoveryTagline";

/** States as emoji + name, dot-separated; the active one is black. Not-Ready states carry a "soon" tag. */
export function StateRotator({
  states,
  activeIndex,
  onPick,
  onNext,
  registerTarget,
}: {
  states: DiscoverState[];
  activeIndex: number;
  onPick: (index: number) => void;
  onNext: () => void;
  registerTarget: (target: CursorTarget) => (element: HTMLElement | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 text-sm">
      <ul aria-label="States" className="contents">
        {states.map((s, i) => {
          const active = i === activeIndex;
          return (
            <Fragment key={s.id}>
              {i > 0 && (
                <li aria-hidden="true" className="px-0.5 text-line-strong">
                  ·
                </li>
              )}
              <li>
                <button
                  ref={registerTarget({ kind: "state-item", index: i })}
                  type="button"
                  aria-pressed={active}
                  aria-label={s.ready ? s.name : `${s.name}, coming soon`}
                  onClick={() => onPick(i)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition-colors ${
                    active ? "font-medium text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  <Emoji state={s} className="size-4" />
                  {s.name}
                  {!s.ready && <span className="text-[10px] text-muted">soon</span>}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onNext}
        aria-label="Show the next state"
        className="ml-1 inline-flex size-8 items-center justify-center rounded-full border border-line-strong text-muted transition-colors hover:border-ink/40 hover:text-ink"
      >
        <RotateCw className="size-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
