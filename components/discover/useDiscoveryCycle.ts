"use client";

import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  advance,
  aimFor,
  BEAT_MS,
  initialCycle,
  INTRO_TOOLTIP,
  LEAD_MS,
  PIN_MS,
  READY_TOOLTIP,
  WORD_EXIT_MS,
  targetKey,
  type Aim,
  type ChangeKind,
  type CursorTarget,
  type CycleState,
} from "@/lib/discover/cycle";

/** Reduced motion: the cursor rests beside the headline. Stable object so effects don't re-run. */
const REST_AIM: Aim = { target: { kind: "rest" }, tooltip: INTRO_TOOLTIP };

/**
 * Shared clock for the landing hero: alternating variable/state beats, an aim
 * for the agent cursor LEAD_MS before each change, pin-to-pause (PIN_MS), and
 * a full stop while the tab is hidden or the user prefers reduced motion.
 */
export function useDiscoveryCycle(words: { variables: string[]; states: string[] }) {
  const reduced = useReducedMotion() ?? false;
  const [cycle, setCycle] = useState<CycleState>(initialCycle);
  /** What the chip and state rows show: follows `cycle` once the new headline word appears. */
  const [shown, setShown] = useState<CycleState>(initialCycle);
  const [aim, setAim] = useState<Aim>({ target: { kind: "variable-word" }, tooltip: INTRO_TOOLTIP });
  const [clicks, setClicks] = useState(0);
  const cycleRef = useRef(cycle);
  const pinnedUntil = useRef(0);
  const targets = useRef(new Map<string, HTMLElement>());
  const counts = useMemo(() => ({ variables: words.variables.length, states: words.states.length }), [words]);

  useEffect(() => {
    cycleRef.current = cycle;
  }, [cycle]);

  useEffect(() => {
    if (reduced) return;
    let timers: number[] = [];
    const clear = () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers = [];
    };
    const pinned = () => Date.now() < pinnedUntil.current;

    const run = () => {
      clear();
      if (document.hidden) return; // resumed by visibilitychange
      timers.push(
        window.setTimeout(() => {
          if (pinned()) return run();
          setAim(aimFor(cycleRef.current, words));
          timers.push(
            window.setTimeout(() => {
              if (pinned() || document.hidden) return run();
              const { next, changed } = advance(cycleRef.current, counts);
              cycleRef.current = next;
              setCycle(next);
              if (changed) setClicks((c) => c + 1);
              window.setTimeout(() => setShown(cycleRef.current), WORD_EXIT_MS);
              run();
            }, LEAD_MS),
          );
        }, BEAT_MS - LEAD_MS),
      );
    };

    const onVisibility = () => (document.hidden ? clear() : run());
    document.addEventListener("visibilitychange", onVisibility);
    run();
    return () => {
      clear();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced, counts, words]);

  /** User picked a variable or state: show it now and pause cycling for PIN_MS. */
  const pin = useCallback(
    (kind: ChangeKind, index: number) => {
      pinnedUntil.current = Date.now() + PIN_MS;
      const next = { ...cycleRef.current, [kind]: index };
      cycleRef.current = next;
      setCycle(next);
      setShown(next);
      setAim({ target: { kind: "cta" }, tooltip: READY_TOOLTIP });
    },
    [],
  );

  const nextState = useCallback(() => pin("state", (cycleRef.current.state + 1) % counts.states), [pin, counts.states]);

  /** Ref callback factory so the cursor can find each target element. */
  const registerTarget = useCallback(
    (target: CursorTarget) => (element: HTMLElement | null) => {
      const key = targetKey(target);
      if (element) targets.current.set(key, element);
      else targets.current.delete(key);
    },
    [],
  );

  return { cycle, shown, aim: reduced ? REST_AIM : aim, clicks, reduced, pin, nextState, registerTarget, targets };
}
