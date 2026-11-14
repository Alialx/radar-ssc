"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";

const STEPS = ["Variable", "Region", "Period", "Analysis"];

/**
 * Investigation progress: variable → region → period → analysis. On arrival
 * the connector into the current step fills and the current dot pulses
 * (transform and opacity only; static under reduced motion). Completed steps
 * with an href are links back to that step, selections kept in the URL.
 */
export function StepIndicator({
  current,
  align = "start",
  className = "mb-5",
  hrefs = {},
}: {
  current: 1 | 2 | 3 | 4;
  align?: "start" | "center";
  className?: string;
  hrefs?: Partial<Record<1 | 2 | 3, string>>;
}) {
  const reduced = useReducedMotion() ?? false;
  const centered = align === "center";

  return (
    <nav aria-label="Investigation progress" className={`flex flex-col gap-2 ${centered ? "items-center text-center" : "items-start"} ${className}`}>
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
        Investigation <span aria-hidden="true">·</span> Step {current} of {STEPS.length}
      </p>
      <ol className={`flex flex-wrap items-center gap-2 text-xs ${centered ? "justify-center" : ""}`}>
        {STEPS.map((label, i) => {
          const step = i + 1;
          const state = step < current ? "done" : step === current ? "current" : "todo";
          // Connector after this step: filled when the next step has been reached.
          const filled = step < current;
          const justFilled = step === current - 1;
          return (
            <li key={label} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
              <StepLink href={state === "done" ? hrefs[step as 1 | 2 | 3] : undefined} label={label}>
                <span className="relative flex size-5 items-center justify-center">
                  {state === "current" && !reduced && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-ink"
                      initial={{ scale: 1, opacity: 0.3 }}
                      animate={{ scale: 1.9, opacity: 0 }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: 0.6 }}
                    />
                  )}
                  <motion.span
                    className={`relative flex size-5 items-center justify-center rounded-full font-mono text-[11px] ${
                      state === "todo" ? "bg-wash text-muted" : "bg-ink text-white"
                    }`}
                    initial={state === "current" && !reduced ? { scale: 0.6, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 22, delay: 0.35 }}
                  >
                    {state === "done" ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : step}
                  </motion.span>
                </span>
                <span className={state === "todo" ? "text-muted" : "font-medium text-ink"}>
                  {label}
                  {state === "done" && <span className="sr-only"> (done)</span>}
                </span>
              </StepLink>
              {step < STEPS.length && (
                <span aria-hidden="true" className="relative mx-0.5 h-px w-4 sm:mx-1 sm:w-6 overflow-hidden bg-line-strong">
                  {filled && (
                    <motion.span
                      className="absolute inset-0 origin-left bg-ink"
                      initial={justFilled && !reduced ? { scaleX: 0 } : false}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.45, ease: "easeOut", delay: 0.1 }}
                    />
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A completed step is a link back to it; other steps are plain text. */
function StepLink({ href, label, children }: { href?: string; label: string; children: ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <Link
      href={href}
      aria-label={`${label} (done), go back to this step`}
      className="-mx-1.5 -my-1 flex items-center gap-2 rounded-full px-1.5 py-1 transition-colors hover:bg-wash"
    >
      {children}
    </Link>
  );
}
