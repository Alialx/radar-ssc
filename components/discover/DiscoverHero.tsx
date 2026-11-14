"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef } from "react";
import type { DiscoverState, DiscoverVariable } from "@/lib/discover/options";
import { AgentCursor } from "./AgentCursor";
import { DiscoveryTagline } from "./DiscoveryTagline";
import { StateRotator } from "./StateRotator";
import { useDiscoveryCycle } from "./useDiscoveryCycle";
import { VariableChips } from "./VariableChips";

/** Landing hero: one shared clock drives the headline, chips, state row and agent cursor. */
export function DiscoverHero({ variables, states }: { variables: DiscoverVariable[]; states: DiscoverState[] }) {
  const words = useMemo(() => ({ variables: variables.map((v) => v.word), states: states.map((s) => s.name) }), [variables, states]);
  const { cycle, shown, aim, clicks, reduced, pin, nextState, registerTarget, targets } = useDiscoveryCycle(words);
  const containerRef = useRef<HTMLDivElement>(null);
  const active = variables[shown.variable];

  return (
    <div ref={containerRef} className="relative flex flex-col items-center text-center">
      <DiscoveryTagline
        variables={variables}
        states={states}
        variableIndex={cycle.variable}
        stateIndex={cycle.state}
        reduced={reduced}
        registerTarget={registerTarget}
      />

      <div className="mt-10 sm:mt-12">
        <VariableChips variables={variables} activeIndex={shown.variable} onPick={(i) => pin("variable", i)} registerTarget={registerTarget} />
      </div>
      <div className="mt-5 max-w-3xl">
        <StateRotator states={states} activeIndex={shown.state} onPick={(i) => pin("state", i)} onNext={nextState} registerTarget={registerTarget} />
      </div>

      <Link
        ref={registerTarget({ kind: "cta" })}
        href={active.href}
        className="mt-12 inline-flex items-center gap-2.5 rounded-full bg-ink px-7 py-3 text-base font-medium text-white transition-colors hover:bg-neutral-800"
      >
        Explore a region
        <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden="true" />
      </Link>
      <Link href="/explore" className="mt-4 text-sm text-muted underline underline-offset-4 hover:text-ink">
        Explore as guest
      </Link>

      <AgentCursor aim={aim} clicks={clicks} reduced={reduced} containerRef={containerRef} targets={targets} />
    </div>
  );
}
