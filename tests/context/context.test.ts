import { describe, expect, it } from "vitest";
import registryJson from "@/data/context/registry.json";
import { contextFor, MAX_CONTEXT_SUGGESTIONS, yearOverlap } from "@/lib/context";
import { ContextDatasetSchema, ContextRegistrySchema } from "@/lib/context/schema";
import { catalogue } from "@/lib/catalogue";

const registry = ContextRegistrySchema.parse(registryJson);

describe("context registry", () => {
  it("only references known regions and variables", () => {
    const regions = new Set(catalogue.regions.map((r) => r.id));
    const variables = new Set(catalogue.variables.map((v) => v.id));
    for (const d of registry.datasets) {
      for (const r of d.regions) expect(regions.has(r), `${d.id}: ${r}`).toBe(true);
      for (const v of d.relatedVariables) expect(variables.has(v), `${d.id}: ${v}`).toBe(true);
    }
  });

  it("cannot express a causal relationship", () => {
    const entry = { ...registry.datasets[0], relation: "causal" };
    expect(ContextDatasetSchema.safeParse(entry).success).toBe(false);
  });

  it("links every dataset to its data.gov.my page", () => {
    for (const d of registry.datasets) expect(d.pageUrl).toBe(`https://data.gov.my/data-catalogue/${d.catalogueId}`);
  });
});

describe("contextFor", () => {
  it("returns state-level datasets that cover the region", () => {
    const ids = contextFor("precipitation", "pahang").map((m) => m.dataset.id);
    expect(ids).toEqual(["fish-landings", "crops-state-paddy"]);
  });

  it("returns nothing for a region no dataset covers", () => {
    expect(contextFor("precipitation", "putrajaya")).toEqual([]);
  });

  it("returns nothing for an unrelated variable", () => {
    expect(contextFor("air-temperature", "pahang")).toEqual([]);
  });

  it("never suggests more than the cap", () => {
    expect(contextFor("precipitation", "selangor").length).toBeLessThanOrEqual(MAX_CONTEXT_SUGGESTIONS);
  });

  it("computes overlap in whole years and reports none when disjoint", () => {
    expect(yearOverlap({ start: 2005, end: 2025 }, { start: "2001-01", end: "2024-12" })).toEqual({ start: 2005, end: 2024 });
    expect(yearOverlap({ start: 2014, end: 2024 }, { start: "2001-01", end: "2010-12" })).toBeNull();
  });
});
