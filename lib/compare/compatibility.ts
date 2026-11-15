/**
 * Whether two regions can be compared (CLAUDE.md section 8): same variable and
 * product (so the same version, units, cadence and aggregation), both with a
 * verified series, and an overlapping valid record. A comparison holds at most
 * two regions. Pure: the caller passes catalogue entries in.
 */
import type { CatalogueProduct, ComparisonCompatibility, Period, RegionVariableReadiness } from "@/lib/evidence/schema";

export interface CompareSide {
  id: string;
  name: string;
  entry: RegionVariableReadiness;
}

/** Months covered by both periods, or null when they do not overlap. */
export function overlapOf(a: Period, b: Period): Period | null {
  const start = a.start > b.start ? a.start : b.start;
  const end = a.end < b.end ? a.end : b.end;
  return start <= end ? { start, end } : null;
}

/** "grid cells" for gridded products (e.g. IMERG 0.1°), "pixels" for km-scale retrievals (e.g. MAIAC 1 km). */
export function cellWord(product: Pick<CatalogueProduct, "spatialResolution">): string {
  return /km/.test(product.spatialResolution) ? "pixels" : "grid cells";
}

export function checkCompatibility(
  variableId: string,
  a: CompareSide,
  b: CompareSide,
  products: readonly CatalogueProduct[],
): ComparisonCompatibility {
  const reasons: string[] = [];
  if (a.id === b.id) reasons.push("Choose two different regions.");
  for (const side of [a, b]) {
    if (side.entry.variableId !== variableId) reasons.push(`${side.name} is not loaded for this variable.`);
    else if (side.entry.readiness === "coming_soon" || !side.entry.seriesPath || !side.entry.validPeriod) {
      reasons.push(`${side.name} has no verified series for this variable yet${side.entry.reason ? `: ${side.entry.reason}` : "."}`);
    }
  }
  const productA = products.find((p) => p.id === a.entry.productId);
  const productB = products.find((p) => p.id === b.entry.productId);
  if (!productA || !productB) {
    reasons.push("The data product for one of the regions is not in the catalogue.");
  } else if (productA.id !== productB.id) {
    reasons.push(
      `${a.name} uses ${productA.collection} V${productA.version} and ${b.name} uses ${productB.collection} V${productB.version}; Radar only compares regions on the same product.`,
    );
  } else if (productA.displayUnits !== productB.displayUnits || productA.cadence !== productB.cadence) {
    reasons.push("The two series do not share units and cadence.");
  }
  const overlap = a.entry.validPeriod && b.entry.validPeriod ? overlapOf(a.entry.validPeriod, b.entry.validPeriod) : null;
  if (reasons.length === 0 && !overlap) reasons.push("The two valid records do not overlap in time.");

  if (reasons.length > 0 || !overlap || !productA) {
    return { compatible: false, regionA: a.id, regionB: b.id, variableId, reasons: [...new Set(reasons)] };
  }
  return {
    compatible: true,
    regionA: a.id,
    regionB: b.id,
    variableId,
    productId: productA.id,
    matchedPeriod: overlap,
    notes: [sizeNote(a, b, cellWord(productA))].filter((n): n is string => n !== null),
  };
}

/** Discloses a difference in region size (section 8). */
export function sizeNote(a: CompareSide, b: CompareSide, cells = "grid cells"): string | null {
  const ca = a.entry.gridCellCount;
  const cb = b.entry.gridCellCount;
  if (ca === undefined || cb === undefined) return null;
  const [big, small] = ca >= cb ? [{ name: a.name, n: ca }, { name: b.name, n: cb }] : [{ name: b.name, n: cb }, { name: a.name, n: ca }];
  if (small.n > 0 && big.n / small.n < 1.5) {
    return `${a.name} and ${b.name} are about the same size (${ca.toLocaleString("en")} and ${cb.toLocaleString("en")} ${cells}).`;
  }
  return `${big.name} spans ${big.n.toLocaleString("en")} ${cells} and ${small.name} ${small.n.toLocaleString("en")}, so ${big.name}'s average smooths over much more local variation.`;
}

/**
 * The requested ?from=&to= clipped to the matched record. Returns the whole
 * record when nothing (or nothing usable) was requested.
 */
export function clampToRecord(from: unknown, to: unknown, record: Period): { period: Period; adjusted: boolean } {
  const valid = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
  if (!valid(from) || !valid(to) || from > to) return { period: record, adjusted: valid(from) || valid(to) };
  const period = overlapOf({ start: from, end: to }, record);
  if (!period) return { period: record, adjusted: true };
  return { period, adjusted: period.start !== from || period.end !== to };
}
