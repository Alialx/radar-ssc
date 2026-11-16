import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogue, SUGGESTED_REGION_ID } from "@/lib/catalogue";
import { STATE_EMOJI, stateEmojiSrc } from "@/lib/catalogue/stateEmoji";
import { regionEntries } from "@/lib/explore/regionEntries";

describe("region step data", () => {
  const entries = regionEntries("precipitation");

  it("has one entry per catalogue region, with the suggested state flagged", () => {
    expect(entries.map((e) => e.id).sort()).toEqual(catalogue.regions.map((r) => r.id).sort());
    expect(entries.filter((e) => e.suggested).map((e) => e.id)).toEqual([SUGGESTED_REGION_ID]);
  });

  it("gives every state a self-hosted Fluent emoji", () => {
    for (const r of catalogue.regions) {
      expect(STATE_EMOJI[r.id], r.id).toBeDefined();
      expect(existsSync(`public${stateEmojiSrc(r.id)}`), r.id).toBe(true);
    }
  });

  it("carries readiness and record length from the catalogue", () => {
    for (const e of entries) {
      expect(e.selectable).toBe(e.readiness !== "coming_soon");
      if (e.selectable) {
        expect(e.validPeriod).toBeDefined();
        expect(e.recordMonths).toBeGreaterThan(0);
      }
      if (e.readiness === "limited") expect(e.reason).toMatch(/grid cells' worth of area/);
    }
  });

  it("lists neighbours by name with their own readiness", () => {
    const pahang = entries.find((e) => e.id === "pahang")!;
    expect(pahang.neighbors.map((n) => n.name)).toContain("Terengganu");
    expect(pahang.neighbors.every((n) => typeof n.selectable === "boolean")).toBe(true);
  });

  it("has no Coming soon rainfall states (all 16 are processed)", () => {
    expect(entries.some((e) => e.readiness === "coming_soon")).toBe(false);
  });
});
