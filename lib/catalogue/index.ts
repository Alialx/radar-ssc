/**
 * The catalogue the app reads: supported variables, regions and readiness.
 * Until Milestone 2 writes data/catalogue.json this is the illustrative
 * Malaysia fixture (isFixture: true), and every screen says so.
 */
import catalogueJson from "@/data/fixtures/catalogue.malaysia.fixture.json";
import type { MonthlyValue } from "@/lib/analysis";
import {
  CatalogueSchema,
  type CatalogueProduct,
  type Citation,
  type Readiness,
  type Region,
  type RegionVariableReadiness,
  type Variable,
} from "@/lib/evidence/schema";
import { fixtureSeries, isFixtureSeriesPath } from "./fixtureSeries";

export const catalogue = CatalogueSchema.parse(catalogueJson);
export const isFixture = catalogue.isFixture;

export const NOT_PROCESSED = "Not processed yet: no verified series for this region.";

export function getVariable(id: string): Variable | undefined {
  return catalogue.variables.find((v) => v.id === id);
}

export function getProduct(id: string | undefined): CatalogueProduct | undefined {
  return id === undefined ? undefined : catalogue.products.find((p) => p.id === id);
}

export function getRegion(id: string): Region | undefined {
  return catalogue.regions.find((r) => r.id === id);
}

export function getCitation(id: string): Citation | undefined {
  return catalogue.citations.find((c) => c.id === id);
}

/** Readiness for a region and variable; unlisted combinations are Coming soon. */
export function readinessFor(regionId: string, variableId: string): RegionVariableReadiness {
  const entry = catalogue.readiness.find((r) => r.regionId === regionId && r.variableId === variableId);
  return (
    entry ?? {
      regionId,
      variableId,
      productId: getVariable(variableId)?.productId ?? "none",
      readiness: "coming_soon",
      reason: NOT_PROCESSED,
    }
  );
}

/** A variable is as ready as its best region. */
export function variableStatus(variable: Variable): { readiness: Readiness; reason?: string; readyRegions: number } {
  if (variable.productId === undefined) return { readiness: "coming_soon", reason: variable.reason, readyRegions: 0 };
  const entries = catalogue.readiness.filter((r) => r.variableId === variable.id);
  const readyRegions = entries.filter((r) => r.readiness !== "coming_soon").length;
  if (entries.some((r) => r.readiness === "ready")) return { readiness: "ready", readyRegions };
  if (entries.some((r) => r.readiness === "limited")) return { readiness: "limited", readyRegions };
  return { readiness: "coming_soon", reason: variable.reason ?? "No region has been processed yet.", readyRegions };
}

export function isSelectable(readiness: Readiness): boolean {
  return readiness !== "coming_soon";
}

/** Loads the monthly series behind a Ready or Limited entry. */
export function loadSeries(entry: RegionVariableReadiness): MonthlyValue[] {
  if (!entry.seriesPath || !entry.validPeriod) throw new Error(`${entry.regionId}/${entry.variableId} has no series`);
  if (isFixtureSeriesPath(entry.seriesPath)) {
    return fixtureSeries(entry.seriesPath, entry.validPeriod.start, entry.validPeriod.end);
  }
  throw new Error(`Series loading for "${entry.seriesPath}" arrives with Milestone 2`);
}

/** Region + variable pairs that can be analysed, for static generation. */
export function analysableParams(): { variableId: string; regionId: string }[] {
  return catalogue.readiness.filter((r) => isSelectable(r.readiness)).map((r) => ({ variableId: r.variableId, regionId: r.regionId }));
}
