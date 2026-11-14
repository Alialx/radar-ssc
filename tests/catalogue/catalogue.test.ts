import { describe, expect, it } from "vitest";
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import malaysiaFixture from "@/data/fixtures/catalogue.malaysia.fixture.json";
import { CatalogueSchema, VariableSchema } from "@/lib/evidence/schema";
import { catalogue, isFixture, isSelectable, loadSeries, readinessFor, variableStatus } from "@/lib/catalogue";
import { monthsInclusive } from "@/lib/utils/dates";

const geometryIds = (regionsGeoJson as { features: { properties: { id: string } }[] }).features.map((f) => f.properties.id).sort();

describe("real catalogue (NASA IMERG V07)", () => {
  it("is not a fixture and cites the product DOI", () => {
    expect(isFixture).toBe(false);
    const [product] = catalogue.products;
    expect(product).toMatchObject({ collection: "GPM_3IMERGM", version: "07", sourceUnits: "mm/hr", displayUnits: "mm/month" });
    expect(catalogue.citations.find((c) => c.id === product.citationId)?.url).toBe("https://doi.org/10.5067/GPM/IMERG/3B-MONTH/07");
  });

  it("has exactly one region per state boundary, with matching ids and geometry refs", () => {
    expect(catalogue.regions.map((r) => r.id).sort()).toEqual(geometryIds);
    expect(geometryIds).toHaveLength(16);
    for (const r of catalogue.regions) expect(r.geometryRef).toBe(`malaysia-adm1#${r.id}`);
  });

  it("has symmetric neighbours", () => {
    const byId = new Map(catalogue.regions.map((r) => [r.id, r]));
    for (const r of catalogue.regions) {
      for (const n of r.neighbors) expect(byId.get(n)?.neighbors, `${n} should list ${r.id}`).toContain(r.id);
    }
  });

  it("processed rainfall for all 16 regions, Ready or Limited with a reason", () => {
    for (const id of geometryIds) {
      const entry = readinessFor(id, "precipitation");
      expect(isSelectable(entry.readiness), id).toBe(true);
      if (entry.readiness === "limited") expect(entry.reason, id).toMatch(/Limited/);
    }
  });

  it.each(geometryIds)("%s series is complete, monthly and plausible", (id) => {
    const entry = readinessFor(id, "precipitation");
    const series = loadSeries(entry);
    expect(series).toHaveLength(monthsInclusive(entry.validPeriod!.start, entry.validPeriod!.end));
    expect(series[0].date).toBe(entry.validPeriod!.start);
    for (const p of series) {
      if (p.value !== null) expect(p.value).toBeGreaterThanOrEqual(0);
      if (p.value !== null) expect(p.value).toBeLessThan(3000); // mm/month
    }
  });

  it("keeps variables without a verified product Coming soon", () => {
    for (const id of ["haze", "soil-moisture", "air-temperature"]) {
      const v = catalogue.variables.find((x) => x.id === id)!;
      expect(variableStatus(v).readiness).toBe("coming_soon");
    }
    expect(variableStatus(catalogue.variables.find((v) => v.id === "precipitation")!).readiness).toBe("ready");
  });

  it("treats unknown combinations as Coming soon", () => {
    expect(readinessFor("pahang", "soil-moisture").readiness).toBe("coming_soon");
  });
});

describe("illustrative fixture (schema tests only)", () => {
  it("still validates and is flagged as a fixture", () => {
    expect(CatalogueSchema.parse(malaysiaFixture).isFixture).toBe(true);
  });

  it("rejects a variable with neither product nor reason", () => {
    expect(VariableSchema.safeParse({ id: "x", label: "X", taglineWord: "x" }).success).toBe(false);
  });
});
