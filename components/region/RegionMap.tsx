"use client";

import dynamic from "next/dynamic";
import type { Readiness } from "@/lib/evidence/schema";

export type MapFocus = { kind: "all" | "peninsular" | "borneo" } | { kind: "region"; id: string };

export interface RegionMapProps {
  /** Readiness per region id; regions not listed are Coming soon. */
  statuses: Record<string, Readiness>;
  selectedId?: string;
  /** Neighbouring / compatible regions, drawn in the neighbour colour. */
  highlightIds?: string[];
  /** Comparison region, drawn in the comparison colour. */
  secondaryId?: string;
  onSelect?: (regionId: string) => void;
  focus: MapFocus;
  heightClass?: string;
  padding?: number;
  label: string;
}

const LeafletRegionMap = dynamic(() => import("./LeafletRegionMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-64 items-center justify-center rounded-[var(--radius-control)] bg-tint text-sm text-muted">
      Loading map…
    </div>
  ),
});

/** Client-only Leaflet map. The region list is the accessible alternative. */
export function RegionMap(props: RegionMapProps) {
  return (
    <div className={props.heightClass ?? "h-[420px]"}>
      <LeafletRegionMap {...props} />
    </div>
  );
}

/** Map legend: colour is always paired with text. */
export function MapLegend({ items }: { items: { swatch: "selected" | "neighbor" | "compare" | "ready" | "limited" | "soon"; label: string }[] }) {
  const swatches = {
    selected: "bg-selected",
    neighbor: "bg-neighbor",
    compare: "bg-compare",
    ready: "border border-selected bg-tint",
    limited: "border border-dashed border-warn bg-tint",
    soon: "border border-line-strong bg-wash",
  } as const;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-3 rounded-sm ${swatches[item.swatch]}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
