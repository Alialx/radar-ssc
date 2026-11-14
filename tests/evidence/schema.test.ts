import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/analysis";
import {
  CatalogueSchema,
  ComparisonCompatibilitySchema,
  EvidencePacketSchema,
  type EvidencePacket,
} from "@/lib/evidence/schema";
import fixtureCatalogue from "@/data/fixtures/catalogue.fixture.json";
import { periodOf, syntheticSeries } from "../analysis/synthetic";

function fixturePacket(months: number): EvidencePacket {
  const series = syntheticSeries({ months, trendPerYear: 2, noiseSd: 5, seed: 1 });
  const period = periodOf(series);
  const result = analyze(series, period);
  return {
    packetHash: "fixture-hash",
    isFixture: true,
    readiness: "ready",
    regionId: "fixture-a",
    regionName: "Fixture Region A",
    geometryRef: "fixture#a",
    gridCellCount: 40,
    variableId: "fixture-variable",
    product: {
      provider: "Fixture provider (illustrative)",
      name: "Illustrative monthly product — not real data",
      collection: "FIXTURE_MONTHLY",
      version: "F0",
      sourceUrl: "https://example.org/fixture-product",
      accessedAt: "2026-01-01",
    },
    units: "mm/month",
    sourceUnits: "mm/hr",
    cadence: "monthly",
    spatialResolution: "0.1°",
    aggregationMethod: "Area-weighted mean (fractional overlap × cos(latitude))",
    period,
    series,
    coverage: result.coverage,
    statistics: {
      method: result.method,
      seasonalAdjustment: result.seasonalAdjustment,
      autocorrelationMethod: result.autocorrelationMethod,
      slopePerYear: result.slopePerYear,
      slopeCI95: result.slopeCI95,
      pValue: result.pValue,
      verdict: result.verdict,
      changePercentOfMean: result.changePercentOfMean,
      olsCrossCheck: result.olsCrossCheck,
      sampleSize: result.sampleSize,
      assumptions: result.assumptions,
      limitations: result.limitations,
    },
    compatibleComparisons: ["fixture-b"],
    allowedActions: ["compare-fixture-b", "try-another-period"],
    citations: [{ id: "fixture-product", label: "Illustrative product citation — not real", url: "https://example.org/fixture-product" }],
    dataVersion: "fixture-0",
    status: result.status,
  };
}

describe("CatalogueSchema", () => {
  it("accepts the fixture catalogue", () => {
    const result = CatalogueSchema.safeParse(fixtureCatalogue);
    expect(result.error?.issues).toBeUndefined();
    expect(result.data?.isFixture).toBe(true);
  });

  it("requires a reason for Limited and Coming soon entries", () => {
    const broken = structuredClone(fixtureCatalogue);
    delete (broken.readiness[2] as { reason?: string }).reason;
    expect(CatalogueSchema.safeParse(broken).success).toBe(false);
  });

  it("requires a series and valid period for Ready entries", () => {
    const broken = structuredClone(fixtureCatalogue);
    delete (broken.readiness[0] as { seriesPath?: string }).seriesPath;
    expect(CatalogueSchema.safeParse(broken).success).toBe(false);
  });

  it("rejects references to unknown ids", () => {
    const broken = structuredClone(fixtureCatalogue);
    broken.regions[0].neighbors.push("nowhere");
    const result = CatalogueSchema.safeParse(broken);
    expect(result.success).toBe(false);
    expect(result.error!.issues[0].message).toMatch(/Unknown region "nowhere"/);
  });
});

describe("EvidencePacketSchema", () => {
  it("accepts a packet built from the analysis output", () => {
    const result = EvidencePacketSchema.safeParse(fixturePacket(240));
    expect(result.error?.issues).toBeUndefined();
  });

  it("accepts an untestable packet with no p-value", () => {
    const packet = fixturePacket(60);
    expect(packet.statistics.verdict).toBe("not_testable");
    expect(packet.status).toBe("insufficient_data");
    expect(EvidencePacketSchema.safeParse(packet).success).toBe(true);
  });

  it("rejects a p-value on an untestable result", () => {
    const packet = fixturePacket(60);
    packet.statistics.pValue = 0.2;
    expect(EvidencePacketSchema.safeParse(packet).success).toBe(false);
  });

  it("rejects a tested result without a slope interval", () => {
    const packet = fixturePacket(240);
    delete packet.statistics.slopeCI95;
    expect(EvidencePacketSchema.safeParse(packet).success).toBe(false);
  });

  it("rejects inconsistent coverage, Coming soon readiness and duplicate citations", () => {
    const coverage = fixturePacket(240);
    coverage.coverage.missing = 3;
    expect(EvidencePacketSchema.safeParse(coverage).success).toBe(false);

    const comingSoon = fixturePacket(240);
    comingSoon.readiness = "coming_soon";
    expect(EvidencePacketSchema.safeParse(comingSoon).success).toBe(false);

    const duplicate = fixturePacket(240);
    duplicate.citations.push(duplicate.citations[0]);
    expect(EvidencePacketSchema.safeParse(duplicate).success).toBe(false);
  });

  it("rejects malformed dates", () => {
    const packet = fixturePacket(240);
    packet.period.start = "2001-13";
    expect(EvidencePacketSchema.safeParse(packet).success).toBe(false);
  });
});

describe("ComparisonCompatibilitySchema", () => {
  it("requires reasons when a comparison is not allowed", () => {
    const base = { compatible: false, regionA: "fixture-a", regionB: "fixture-c", variableId: "fixture-variable" };
    expect(ComparisonCompatibilitySchema.safeParse({ ...base, reasons: [] }).success).toBe(false);
    expect(ComparisonCompatibilitySchema.safeParse({ ...base, reasons: ["Region C is Coming soon."] }).success).toBe(true);
  });

  it("requires a matched period when a comparison is allowed", () => {
    const base = { compatible: true, regionA: "fixture-a", regionB: "fixture-b", variableId: "fixture-variable", productId: "fixture-product", notes: [] };
    expect(ComparisonCompatibilitySchema.safeParse(base).success).toBe(false);
    expect(ComparisonCompatibilitySchema.safeParse({ ...base, matchedPeriod: { start: "2001-01", end: "2020-12" } }).success).toBe(true);
  });
});
