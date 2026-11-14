"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import type { MonthlyValue } from "@/lib/analysis";
import type { Period, Readiness } from "@/lib/evidence/schema";
import { formatPeriod } from "@/lib/explore/period";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import { PeriodDialog } from "@/components/period/PeriodDialog";
import { MapLegend, RegionMap, type MapFocus } from "./RegionMap";

export interface RegionOption {
  id: string;
  name: string;
  subtitle?: string;
  /** The suggested starting region: listed first with a "Suggested" tag. */
  suggested?: boolean;
  landmass: "peninsular" | "borneo";
  readiness: Readiness;
  reason?: string;
  gridCellCount?: number;
  validPeriod?: Period;
  /** Month availability only (value 1 = valid, null = missing), for the coverage check. */
  series?: MonthlyValue[];
}

type Scope = "all" | "peninsular" | "borneo";
const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All Malaysia" },
  { id: "peninsular", label: "Peninsular" },
  { id: "borneo", label: "Borneo" },
];

/** Step 2 — map and list stay in sync; choosing a region opens the period dialog. */
export function RegionPicker({
  variableId,
  variableLabel,
  units,
  regions,
}: {
  variableId: string;
  variableLabel: string;
  units: string;
  regions: RegionOption[];
}) {
  const router = useRouter();
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const searchId = useId();

  const statuses = useMemo(() => Object.fromEntries(regions.map((r) => [r.id, r.readiness])), [regions]);
  const selected = regions.find((r) => r.id === selectedId);

  const visible = regions
    .filter((r) => scope === "all" || r.landmass === scope)
    .filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(
      (a, b) =>
        Number(Boolean(b.suggested)) - Number(Boolean(a.suggested)) ||
        Number(a.readiness === "coming_soon") - Number(b.readiness === "coming_soon") ||
        a.name.localeCompare(b.name),
    );

  const choose = (id: string) => {
    const region = regions.find((r) => r.id === id);
    if (!region || region.readiness === "coming_soon") return;
    setSelectedId(id);
    setDialogOpen(true);
  };

  const focus: MapFocus = selected ? { kind: "region", id: selected.id } : { kind: scope };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(320px,26rem)_minmax(0,1fr)] lg:items-start">
      <Card className="order-2 lg:order-1">
        <div role="tablist" aria-label="Area" className="flex gap-1 rounded-full bg-wash p-1">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              role="tab"
              type="button"
              aria-selected={scope === s.id}
              onClick={() => {
                setScope(s.id);
                setSelectedId(undefined);
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-sm transition-colors ${
                scope === s.id ? "bg-surface font-medium shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <label htmlFor={searchId} className="sr-only">
          Search states
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search states and territories"
          className="mt-4 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm placeholder:text-subtle"
        />

        <p className="mt-4 text-xs text-muted">
          States and federal territories. Cities appear on the map for orientation only: a city covers too few satellite grid cells
          for a reliable trend.
        </p>

        <ul aria-label="Regions" className="mt-3 divide-y divide-line">
          {visible.map((region) => {
            const selectable = region.readiness !== "coming_soon";
            const isSelected = region.id === selectedId;
            return (
              <li key={region.id}>
                <button
                  type="button"
                  disabled={!selectable}
                  aria-pressed={isSelected}
                  onClick={() => choose(region.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-3 text-left transition-colors ${
                    isSelected ? "bg-tint" : selectable ? "hover:bg-wash" : "cursor-not-allowed"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`size-2.5 rounded-full ${isSelected ? "bg-selected" : selectable ? "border-2 border-selected" : "bg-line-strong"}`}
                    />
                    <span>
                      <span className={`block font-medium ${selectable ? "" : "text-muted"}`}>{region.name}</span>
                      <span className="block text-xs text-muted">{selectable ? region.subtitle : region.reason}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
                    {region.suggested && (
                      <span className="rounded-full bg-selected px-2.5 py-1 text-xs font-medium text-white">Suggested</span>
                    )}
                    <ReadinessBadge readiness={region.readiness} />
                  </span>
                </button>
              </li>
            );
          })}
          {visible.length === 0 && <li className="py-6 text-center text-sm text-muted">No region matches “{query}”.</li>}
        </ul>
      </Card>

      <Card className="order-1 lg:sticky lg:top-24 lg:order-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Malaysia</h2>
          <MapLegend
            items={[
              { swatch: "selected", label: "Selected" },
              { swatch: "ready", label: "Ready" },
              { swatch: "limited", label: "Limited" },
              { swatch: "soon", label: "Coming soon" },
            ]}
          />
        </div>
        <div className="mt-4">
          <RegionMap
            label={`Map of Malaysian states for ${variableLabel.toLowerCase()}`}
            statuses={statuses}
            selectedId={selectedId}
            onSelect={choose}
            focus={focus}
            heightClass="h-[360px] lg:h-[560px]"
          />
        </div>
        {selected && selected.validPeriod && (
          <div className="mt-4 flex flex-col gap-3 rounded-[var(--radius-control)] border border-selected bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{selected.name}</p>
              <p className="text-sm text-muted">
                Record <span className="font-mono">{formatPeriod(selected.validPeriod)}</span> · {selected.gridCellCount} grid cells
              </p>
            </div>
            <Button type="button" onClick={() => setDialogOpen(true)}>
              Choose period
            </Button>
          </div>
        )}
      </Card>

      {selected && selected.validPeriod && selected.series && (
        <PeriodDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onConfirm={(period) => router.push(`/explore/${variableId}/${selected.id}?from=${period.start}&to=${period.end}`)}
          variableId={variableId}
          variableLabel={variableLabel}
          regionId={selected.id}
          regionName={selected.name}
          units={units}
          gridCellCount={selected.gridCellCount}
          record={selected.validPeriod}
          series={selected.series}
        />
      )}
    </div>
  );
}
