/** Region display data joined with readiness for one variable (server-side helper). */
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import type { RegionOption } from "@/components/region/RegionPicker";
import { catalogue, isSelectable, loadSeries, readinessFor, SUGGESTED_REGION_ID } from "./index";

const landmassById = new Map(
  (regionsGeoJson as { features: { properties: { id: string; landmass: "peninsular" | "borneo" } }[] }).features.map((f) => [
    f.properties.id,
    f.properties.landmass,
  ]),
);

export function regionOptions(variableId: string): RegionOption[] {
  return catalogue.regions.map((region) => {
    const entry = readinessFor(region.id, variableId);
    return {
      id: region.id,
      name: region.name,
      subtitle: region.subtitle,
      suggested: region.id === SUGGESTED_REGION_ID,
      landmass: landmassById.get(region.id) ?? "peninsular",
      readiness: entry.readiness,
      reason: entry.reason,
      gridCellCount: entry.gridCellCount,
      validPeriod: entry.validPeriod,
      // Only which months are valid (1 or null): the period dialog needs coverage, not values.
      series: isSelectable(entry.readiness) ? loadSeries(entry).map((p) => ({ date: p.date, value: p.value === null ? null : 1 })) : undefined,
    };
  });
}
