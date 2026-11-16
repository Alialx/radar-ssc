"use client";

/**
 * "Get to know Radar Agent" (landing). A floating pill holding the hero's
 * agent cursor and its name, with the kinds of questions the agent helps with drifting around it on two depth
 * layers. Strictly neutral greys. The phrases are illustrative, not buttons;
 * screen readers get them as one plain list instead of the scattered layout.
 * Continuous motion is CSS (app/globals.css, "Radar Agent section"); motion
 * only runs the one-time entrance when the section scrolls into view.
 */
import { motion, useReducedMotion, type Variants } from "motion/react";
import type { CSSProperties } from "react";
import { PointerSvg } from "./AgentCursor";

type Depth = "front" | "back";
type Size = "lg" | "md" | "sm";

interface Phrase {
  text: string;
  /** Centre of the phrase from 1024 px up / below it, as % of the stage. Compact null: shown from 1024 px only. */
  at: [number, number];
  mobile: [number, number] | null;
  rotate: number;
  depth: Depth;
  size: Size;
  /** Brightens when the agent is hovered. */
  near?: boolean;
  /** Slowly fades between opacity levels while drifting. */
  fade?: boolean;
  drift: { dx: number; dy: number; dur: number; delay: number };
}

// Placed around the pill (which covers roughly 28–72% × 38–62% on desktop),
// balanced left/right and above/below rather than on a grid.
const PHRASES: Phrase[] = [
  { text: "How complete is the data?", at: [33, 13], mobile: [32, 9], rotate: -6, depth: "front", size: "lg", near: true, drift: { dx: 2, dy: -6, dur: 9, delay: -1 } },
  { text: "Try another period", at: [70, 6], mobile: null, rotate: 4, depth: "back", size: "md", fade: true, drift: { dx: -3, dy: -4, dur: 11, delay: -4 } },
  { text: "Is this trend significant?", at: [73, 26], mobile: [66, 22], rotate: -3, depth: "front", size: "lg", near: true, drift: { dx: -2, dy: -7, dur: 10, delay: -6 } },
  { text: "What does this mean?", at: [14, 31], mobile: [30, 31], rotate: -2, depth: "back", size: "sm", fade: true, drift: { dx: 3, dy: -5, dur: 12, delay: -2 } },
  { text: "Compare regions", at: [11, 54], mobile: [74, 69], rotate: -4, depth: "back", size: "md", near: true, drift: { dx: 2, dy: -4, dur: 10.5, delay: -7 } },
  { text: "Is the record long enough?", at: [88, 57], mobile: null, rotate: 6, depth: "back", size: "sm", fade: true, drift: { dx: -2, dy: -5, dur: 13, delay: -3 } },
  { text: "Explain this pattern", at: [27, 79], mobile: [30, 76], rotate: 3, depth: "front", size: "md", near: true, drift: { dx: -3, dy: -6, dur: 9.5, delay: -5 } },
  { text: "What should I explore next?", at: [65, 86], mobile: [56, 90], rotate: 5, depth: "front", size: "lg", drift: { dx: 2, dy: -8, dur: 11.5, delay: -8 } },
];

const SIZE: Record<Size, string> = {
  lg: "text-[15px] sm:text-lg lg:text-[26px]",
  md: "text-sm sm:text-base lg:text-[22px]",
  sm: "text-[13px] sm:text-[15px] lg:text-lg",
};

/** Front: medium grey, sharp. Back: very light grey, softer. The pill stays the darkest thing on stage. */
const DEPTH: Record<Depth, string> = {
  front: "text-subtle opacity-90",
  back: "text-[#c4c9d1] opacity-75 blur-[0.4px]",
};

const EASE = [0.22, 1, 0.36, 1] as const;

export function RadarAgentSection() {
  const reduced = useReducedMotion() ?? false;
  // One-time entrance: heading → pill → phrases (staggered) → tagline. Each part
  // starts when it scrolls in, so the heading shows while it peeks under the hero.
  // The hidden state is the same on server and client (no hydration mismatch);
  // reduced motion only makes the reveal instant.
  const reveal = (delay: number, y = 12): Variants => ({
    hidden: { opacity: 0, y },
    shown: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.7, delay: reduced ? 0 : delay, ease: EASE } },
  });

  return (
    <section aria-labelledby="radar-agent-title" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-4 sm:px-6 sm:pb-28 sm:pt-6">
      <motion.header
        variants={reveal(0)}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.6 }}
        className="mx-auto max-w-2xl text-center"
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Your research companion</p>
        <h2 id="radar-agent-title" className="mt-3 font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          Get to know Radar Agent
        </h2>
      </motion.header>

      {/* The composition is decorative; this list carries the same content for screen readers. */}
      <ul className="sr-only">
        {PHRASES.map((p) => (
          <li key={p.text}>{p.text}</li>
        ))}
      </ul>

      <motion.div
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.35 }}
        aria-hidden="true"
        className="agent-stage relative mx-auto mt-8 h-[360px] w-full max-w-5xl select-none sm:mt-10 sm:h-[400px] lg:h-[440px]">
        {PHRASES.map((p, i) => (
          <PhraseItem key={p.text} phrase={p} variants={reveal(0.35 + i * 0.09, 6)} />
        ))}

        <motion.div variants={reveal(0, 18)} className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="agent-float">
            <div className="agent-pill group flex items-center gap-4 rounded-full border border-line bg-surface py-3 pl-6 pr-8 shadow-[0_18px_48px_-20px_rgb(0_0_0/0.22),0_2px_6px_rgb(0_0_0/0.04)] transition-shadow duration-500 ease-out hover:shadow-[0_26px_64px_-20px_rgb(0_0_0/0.3),0_3px_10px_rgb(0_0_0/0.06)] sm:gap-6 sm:py-4 sm:pl-9 sm:pr-12">
              <AgentPointer />
              <span className="whitespace-nowrap text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[2.5rem]">Radar Agent</span>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        variants={reveal(0.2)}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.5 }}
        className="mx-auto mt-10 max-w-2xl text-center sm:mt-12"
      >
        <p className="font-headline text-2xl leading-[1.15] tracking-[-0.03em] sm:text-3xl">
          From questions to insights, Radar guides every step of your investigation.
        </p>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted">
          Explore patterns, test whether trends are real, and see the local context around environmental change, with an agent that helps you ask
          better questions.
        </p>
      </motion.div>
    </section>
  );
}

function PhraseItem({ phrase: p, variants }: { phrase: Phrase; variants: Variants }) {
  const position = {
    "--x": `${p.at[0]}%`,
    "--y": `${p.at[1]}%`,
    "--mx": `${(p.mobile ?? p.at)[0]}%`,
    "--my": `${(p.mobile ?? p.at)[1]}%`,
    "--r": `${p.rotate}deg`,
  } as CSSProperties;
  const drift = { "--dx": `${p.drift.dx}px`, "--dy": `${p.drift.dy}px`, "--dur": `${p.drift.dur}s`, "--delay": `${p.drift.delay}s` } as CSSProperties;
  return (
    <div
      className={`agent-phrase absolute left-[var(--mx)] top-[var(--my)] -translate-x-1/2 -translate-y-1/2 rotate-[var(--r)] lg:left-[var(--x)] lg:top-[var(--y)] ${p.mobile ? "" : "hidden lg:block"} ${p.depth === "front" ? "z-[2]" : "z-[1]"}`}
      data-near={p.near ? "" : undefined}
      style={position}
    >
      <motion.div variants={variants}>
        <div className="agent-drift" data-fade={p.fade ? "" : undefined} style={drift}>
          <span className={`agent-phrase-text block cursor-default whitespace-nowrap font-medium tracking-[-0.02em] ${SIZE[p.size]} ${DEPTH[p.depth]}`}>{p.text}</span>
        </div>
      </motion.div>
    </div>
  );
}

/** The Radar agent cursor from the hero (same character); breathes slowly and grows a little when the pill is hovered. */
function AgentPointer() {
  return (
    <span className="block origin-top-left transition-transform duration-500 ease-out group-hover:scale-[1.08]">
      <span className="agent-sway block origin-top-left">
        <PointerSvg className="h-auto w-12 sm:w-16" />
      </span>
    </span>
  );
}
