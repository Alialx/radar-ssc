/**
 * Pure timing logic for the landing headline. The variable and the state
 * change on alternating beats; the agent cursor aims at the element that is
 * about to change LEAD_MS before it changes, and rests on the CTA now and then.
 */
export const BEAT_MS = 1400;
export const LEAD_MS = 450;
export const PIN_MS = 8000;
/** The outgoing headline word fades for this long before the new one appears; the rows follow at that moment. */
export const WORD_EXIT_MS = 220;
/** Every REST_EVERY-th stop the cursor rests on the CTA instead of changing anything. */
export const REST_EVERY = 9;

export type ChangeKind = "variable" | "state";

export interface CycleState {
  variable: number;
  state: number;
  /** Which of the two changes next. */
  nextKind: ChangeKind;
  /** Stops so far (changes + rests). */
  stop: number;
  variableChanges: number;
  stateChanges: number;
}

export type CursorTarget =
  | { kind: "variable-word" }
  | { kind: "chip"; index: number }
  | { kind: "state-word" }
  | { kind: "state-item"; index: number }
  | { kind: "cta" }
  | { kind: "rest" }
  /** Region step: the selected state's shape on the map. */
  | { kind: "map-region" }
  /** Any registered element; the tip lands at (fx, fy) of its box (defaults 0.3, 0.6). */
  | { kind: "element"; key: string; fx?: number; fy?: number };

export interface Aim {
  target: CursorTarget;
  tooltip: string;
}

export const INTRO_TOOLTIP = "Radar agent · ready to investigate";
export const READY_TOOLTIP = "Ready when you are";

export const initialCycle: CycleState = { variable: 0, state: 0, nextKind: "variable", stop: 0, variableChanges: 0, stateChanges: 0 };

export function isRestStop(stop: number): boolean {
  return stop % REST_EVERY === REST_EVERY - 1;
}

/** Applies the next stop: a variable change, a state change, or a rest. */
export function advance(cycle: CycleState, counts: { variables: number; states: number }): { next: CycleState; changed: ChangeKind | null } {
  if (isRestStop(cycle.stop)) return { next: { ...cycle, stop: cycle.stop + 1 }, changed: null };
  if (cycle.nextKind === "variable") {
    return {
      next: {
        ...cycle,
        variable: (cycle.variable + 1) % counts.variables,
        nextKind: "state",
        stop: cycle.stop + 1,
        variableChanges: cycle.variableChanges + 1,
      },
      changed: "variable",
    };
  }
  return {
    next: { ...cycle, state: (cycle.state + 1) % counts.states, nextKind: "variable", stop: cycle.stop + 1, stateChanges: cycle.stateChanges + 1 },
    changed: "state",
  };
}

/** Where the cursor should be, and what it says, just before the next stop is applied. */
export function aimFor(cycle: CycleState, words: { variables: string[]; states: string[] }): Aim {
  if (isRestStop(cycle.stop)) return { target: { kind: "cta" }, tooltip: READY_TOOLTIP };
  if (cycle.nextKind === "variable") {
    const index = (cycle.variable + 1) % words.variables.length;
    return {
      target: cycle.variableChanges % 2 === 0 ? { kind: "variable-word" } : { kind: "chip", index },
      tooltip: `Checking ${words.variables[index]} data…`,
    };
  }
  const index = (cycle.state + 1) % words.states.length;
  return {
    target: cycle.stateChanges % 2 === 0 ? { kind: "state-word" } : { kind: "state-item", index },
    tooltip: `Looking at ${words.states[index]}…`,
  };
}

export function targetKey(target: CursorTarget): string {
  if (target.kind === "element") return target.key;
  return "index" in target ? `${target.kind}:${target.index}` : target.kind;
}
