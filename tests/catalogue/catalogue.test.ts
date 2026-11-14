import { describe, expect, it } from "vitest";
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import malaysiaCatalogue from "@/data/fixtures/catalogue.malaysia.fixture.json";
import { CatalogueSchema, VariableSchema } from "@/lib/evidence/schema";
import { catalogue, loadSeries, NOT_PROCESSED, readinessFor, variableStatus } from "@/lib/catalogue";

const geometryIds = (regionsGeoJson as { features: { properties: { id: string } }[] }).features.map((f) => f.properties.id).sort();

describe("Malaysia UI catalogue (fixture)", () => {
  it("validates and is flagged as a fixture", () => {
    const parsed = CatalogueSchema.parse(malaysiaCatalogue);
    expect(parsed.isFixture).toBe(true);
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

  it("treats unlisted region + variable combinations as Coming soon with a reason", () => {
    const entry = readinessFor("perlis", "precipitation");
    expect(entry.readiness).toBe("coming_soon");
    expect(entry.reason).toBe(NOT_PROCESSED);
  });

  it("marks variables without a product as Coming soon with their reason", () => {
    const soil = catalogue.variables.find((v) => v.id === "soil-moisture")!;
    expect(variableStatus(soil)).toMatchObject({ readiness: "coming_soon", reason: soil.reason });
    expect(variableStatus(catalogue.variables.find((v) => v.id === "precipitation")!).readiness).toBe("ready");
  });

  it("rejects a variable with neither product nor reason", () => {
    expect(VariableSchema.safeParse({ id: "x", label: "X", taglineWord: "x" }).success).toBe(false);
  });

  it("loads deterministic illustrative series inside the valid period, with gaps as null", () => {
    const entry = readinessFor("pahang", "precipitation");
    const a = loadSeries(entry);
    const b = loadSeries(entry);
    expect(a).toEqual(b);
    expect(a[0].date).toBe(entry.validPeriod!.start);
    expect(a.at(-1)!.date).toBe(entry.validPeriod!.end);
    expect(a.some((p) => p.value === null)).toBe(true);
    expect(a.every((p) => p.value === null || p.value > 0)).toBe(true);
  });
});
