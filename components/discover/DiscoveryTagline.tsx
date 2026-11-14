"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { WORD_EXIT_MS, type CursorTarget } from "@/lib/discover/cycle";
import type { DiscoverState, DiscoverVariable } from "@/lib/discover/options";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * "Discover [variable] / trends in [emoji state]". Screen readers get one
 * static sentence; the animated lines are aria-hidden. Each slot animates its
 * width to the measured width of the incoming word, so lines stay centred and
 * nothing jumps.
 */
export function DiscoveryTagline({
  variables,
  states,
  variableIndex,
  stateIndex,
  reduced,
  registerTarget,
}: {
  variables: DiscoverVariable[];
  states: DiscoverState[];
  variableIndex: number;
  stateIndex: number;
  reduced: boolean;
  registerTarget: (target: CursorTarget) => (element: HTMLElement | null) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const variableMeasures = useRef<(HTMLSpanElement | null)[]>([]);
  const stateMeasures = useRef<(HTMLSpanElement | null)[]>([]);
  const [widths, setWidths] = useState<{ variables: number[]; states: number[] } | null>(null);

  useLayoutEffect(() => {
    const measure = () =>
      setWidths({
        variables: variableMeasures.current.map((el) => el?.getBoundingClientRect().width ?? 0),
        states: stateMeasures.current.map((el) => el?.getBoundingClientRect().width ?? 0),
      });
    measure();
    void document.fonts?.ready.then(measure);
    const observer = new ResizeObserver(measure);
    if (headingRef.current) observer.observe(headingRef.current);
    return () => observer.disconnect();
  }, []);

  const variable = variables[variableIndex];
  const state = states[stateIndex];
  const widthTransition = { duration: reduced ? 0 : 0.45, ease: EASE_OUT };

  return (
    <h1
      ref={headingRef}
      className="relative font-headline text-[clamp(2rem,8.4vw,7rem)] font-extrabold leading-[0.98] tracking-[-0.04em]"
    >
      <span className="sr-only">Discover Earth science trends across Malaysian states</span>

      <span aria-hidden="true" className="block">
        Discover{" "}
        <Slot width={widths?.variables[variableIndex]} transition={widthTransition}>
          <span ref={registerTarget({ kind: "variable-word" })} className="inline-block">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={variable.id}
                className={`inline-block whitespace-nowrap ${variable.colorClass}`}
                initial={reduced ? false : { opacity: 0, y: 5, filter: "blur(3px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -5, filter: "blur(3px)" }}
                transition={{ duration: WORD_EXIT_MS / 1000, ease: EASE_OUT }}
              >
                {variable.word}
              </motion.span>
            </AnimatePresence>
          </span>
        </Slot>
      </span>

      <span aria-hidden="true" className="block">
        trends in{" "}
        <Slot width={widths?.states[stateIndex]} transition={widthTransition}>
          <span ref={registerTarget({ kind: "state-word" })} className="inline-block">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={state.id} className="inline-flex items-baseline whitespace-nowrap" exit={{ opacity: 0, transition: { duration: WORD_EXIT_MS / 1000 } }}>
                <motion.span
                  className="mr-[0.12em] inline-block self-center"
                  initial={reduced ? false : { scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 18, mass: 0.7 }}
                >
                  <Emoji state={state} />
                </motion.span>
                <motion.span
                  initial={reduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, ease: EASE_OUT, delay: reduced ? 0 : 0.06 }}
                >
                  {state.name}
                </motion.span>
              </motion.span>
            </AnimatePresence>
          </span>
        </Slot>
      </span>

      {/* Invisible copies of every option, measured to size the slots. */}
      <span aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 w-0 overflow-hidden whitespace-nowrap">
        {variables.map((v, i) => (
          <span key={v.id} ref={(el) => void (variableMeasures.current[i] = el)} className="inline-block">
            {v.word}
          </span>
        ))}
        {states.map((s, i) => (
          <span key={s.id} ref={(el) => void (stateMeasures.current[i] = el)} className="inline-flex items-baseline">
            <span className="mr-[0.12em] inline-block self-center">
              <span className="inline-block size-[0.82em]" />
            </span>
            {s.name}
          </span>
        ))}
      </span>
    </h1>
  );
}

function Slot({ width, transition, children }: { width?: number; transition: object; children: ReactNode }) {
  return (
    <motion.span
      className="inline-block whitespace-nowrap text-left align-bottom"
      initial={false}
      animate={width ? { width } : undefined}
      transition={transition}
    >
      {children}
    </motion.span>
  );
}

export function Emoji({ state, className = "size-[0.82em]" }: { state: DiscoverState; className?: string }) {
  return <Image src={state.emojiSrc} alt={state.name} width={32} height={32} unoptimized draggable={false} className={`inline-block ${className}`} />;
}
