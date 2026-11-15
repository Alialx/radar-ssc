import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { advance, aimFor, initialCycle, isRestStop, REST_EVERY, type CycleState } from "@/lib/discover/cycle";
import { VARIABLE_COLORS } from "@/components/variable/variableColors";
import { discoverOptions, FEATURED_STATES } from "@/lib/discover/options";

const counts = { variables: 4, states: 8 };
const words = { variables: ["rainfall", "haze", "moisture", "temperature"], states: ["Sarawak", "Pahang", "Terengganu", "Selangor", "Kelantan", "Sabah", "Johor", "Penang"] };

function run(stops: number): { cycle: CycleState; changes: (string | null)[] } {
  let cycle = initialCycle;
  const changes: (string | null)[] = [];
  for (let i = 0; i < stops; i++) {
    const step = advance(cycle, counts);
    changes.push(step.changed);
    cycle = step.next;
  }
  return { cycle, changes };
}

describe("discovery cycle", () => {
  it("alternates variable and state changes, with a rest every REST_EVERY stops", () => {
    const { changes } = run(REST_EVERY * 2);
    expect(changes.slice(0, 4)).toEqual(["variable", "state", "variable", "state"]);
    expect(changes[REST_EVERY - 1]).toBeNull();
    expect(changes.filter((c) => c === null)).toHaveLength(2);
    // After a rest the alternation continues where it left off.
    expect(changes[REST_EVERY]).not.toBe(changes[REST_EVERY - 2]);
  });

  it("wraps around the lists", () => {
    const { cycle } = run(200);
    expect(cycle.variable).toBeLessThan(counts.variables);
    expect(cycle.state).toBeLessThan(counts.states);
  });

  it("aims at the element that is about to change, alternating headline and row", () => {
    expect(aimFor(initialCycle, words)).toEqual({ target: { kind: "variable-word" }, tooltip: "Checking haze data…" });
    const afterOne = advance(initialCycle, counts).next;
    expect(aimFor(afterOne, words)).toEqual({ target: { kind: "state-word" }, tooltip: "Looking at Pahang…" });
    const afterTwo = advance(afterOne, counts).next;
    expect(aimFor(afterTwo, words).target).toEqual({ kind: "chip", index: 2 });
    const afterThree = advance(afterTwo, counts).next;
    expect(aimFor(afterThree, words).target).toEqual({ kind: "state-item", index: 2 });
  });

  it("rests on the CTA on rest stops", () => {
    const cycle = { ...initialCycle, stop: REST_EVERY - 1 };
    expect(isRestStop(cycle.stop)).toBe(true);
    expect(aimFor(cycle, words)).toEqual({ target: { kind: "cta" }, tooltip: "Ready when you are" });
  });
});

describe("landing options", () => {
  const { variables, states } = discoverOptions();

  it("has the four variables in order, with catalogue readiness", () => {
    expect(variables.map((v) => v.chipLabel)).toEqual(["Rainfall", "Haze", "Moisture", "Temperature"]);
    expect(variables.map((v) => v.word)).toEqual(["rainfall", "haze", "moisture", "temperature"]);
    expect(variables.map((v) => v.ready)).toEqual([true, true, false, false]); // Haze is Limited, which is selectable
    expect(variables[0].href).toBe("/explore/precipitation");
    expect(variables[1].href).toBe("/explore/haze");
    expect(variables[2].href).toBe("/explore");
  });

  it("has the eight featured states with self-hosted emoji files", () => {
    expect(states.map((s) => s.name)).toEqual(["Sarawak", "Pahang", "Terengganu", "Selangor", "Kelantan", "Sabah", "Johor", "Penang"]);
    for (const s of states) expect(existsSync(`public${s.emojiSrc}`), s.emojiSrc).toBe(true);
    // All featured states have processed IMERG rainfall (Ready or Limited).
    expect(states.every((s) => s.ready)).toBe(true);
    expect(FEATURED_STATES).toHaveLength(8);
  });
});

describe("headline colours", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it.each(["rain", "haze", "moisture", "heat"])("--color-var-%s has at least 3:1 contrast on white", (name) => {
    const hex = new RegExp(String.raw`--color-var-${name}:\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1];
    expect(hex, `token --color-var-${name}`).toBeDefined();
    expect(1.05 / (luminance(hex!) + 0.05)).toBeGreaterThanOrEqual(3);
  });
});

describe("variable card colours", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each(Object.entries(VARIABLE_COLORS))("%s: white on fill and black on tint/wash meet 4.5:1", (_, color) => {
    expect(contrast(color.fill, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.tint, "#000000")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.wash, "#000000")).toBeGreaterThanOrEqual(4.5);
  });

  it("covers every catalogue variable, so the landing and the folder share one source", () => {
    for (const v of discoverOptions().variables) expect(VARIABLE_COLORS[v.id], v.id).toBeDefined();
  });
});
