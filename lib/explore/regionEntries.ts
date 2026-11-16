/**
 * Step 2 data: every region joined with readiness for one variable, its emoji,
 * neighbours and record. Server-side; plain data for the client. Values come
 * from the catalogue only; nothing is computed from the series.
 */
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import { catalogue, getProduct, getRegion, getVariable, isSelectable, readinessFor, SUGGESTED_REGION_ID } from "@/lib/catalogue";
import { stateEmojiSrc } from "@/lib/catalogue/stateEmoji";
import type { Period, Readiness } from "@/lib/evidence/schema";
import { cellWord } from "@/lib/explore/format";
import { monthsInclusive } from "@/lib/utils/dates";

export type Landmass = "peninsular" | "borneo";

export interface RegionEntry {
  id: string;
  name: string;
  /** Coast or area, e.g. "East coast". */
  subtitle?: string;
  landmass: Landmass;
  emojiSrc: string;
  suggested: boolean;
  readiness: Readiness;
  selectable: boolean;
  /** Why the region is Limited or Coming soon. */
  reason?: string;
  gridCellCount?: number;
  /** "grid cells" or "pixels", from the variable's product. */
  cellWord: string;
  validPeriod?: Period;
  /** Months in the valid record. */
  recordMonths?: number;
  neighbors: { id: string; name: string; selectable: boolean }[];
}

const landmassById = new Map(
  (regionsGeoJson as { features: { properties: { id: string; landmass: Landmass } }[] }).features.map((f) => [f.properties.id, f.properties.landmass]),
);

export function regionEntries(variableId: string): RegionEntry[] {
  const product = getProduct(getVariable(variableId)?.productId);
  const cells = product ? cellWord(product) : "grid cells";
  return catalogue.regions.map((region) => {
    const entry = readinessFor(region.id, variableId);
    const selectable = isSelectable(entry.readiness);
    return {
      id: region.id,
      name: region.name,
      subtitle: region.subtitle,
      landmass: landmassById.get(region.id) ?? "peninsular",
      emojiSrc: stateEmojiSrc(region.id),
      suggested: region.id === SUGGESTED_REGION_ID,
      readiness: entry.readiness,
      selectable,
      reason: entry.reason,
      gridCellCount: entry.gridCellCount,
      cellWord: cells,
      validPeriod: entry.validPeriod,
      recordMonths: entry.validPeriod ? monthsInclusive(entry.validPeriod.start, entry.validPeriod.end) : undefined,
      neighbors: region.neighbors.map((id) => ({
        id,
        name: getRegion(id)?.name ?? id,
        selectable: isSelectable(readinessFor(id, variableId).readiness),
      })),
    };
  });
}
