"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { analyze, type MonthlyValue } from "@/lib/analysis";
import { contextFor } from "@/lib/context";
import type { CatalogueProduct, Citation, Period, Readiness, RegionVariableReadiness } from "@/lib/evidence/schema";
import { plainSummary } from "@/lib/explore/format";
import { formatPeriod, parsePeriod } from "@/lib/explore/period";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { MapDrawer } from "@/components/layout/MapDrawer";
import { PageTitle } from "@/components/layout/PageTitle";
import { PeriodDialog } from "@/components/period/PeriodDialog";
import { MapLegend, RegionMap } from "@/components/region/RegionMap";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FixtureNotice } from "@/components/ui/FixtureNotice";
import { ContextPanel, type NextAction } from "./ContextPanel";
import { SourcesMethods } from "./SourcesMethods";
import { InvestigationActions } from "./SaveInvestigation";
import { StatCards } from "./StatCards";
import { TrendChart } from "./TrendChart";

export interface AnalysisViewProps {
  isFixture: boolean;
  variable: { id: string; label: string };
  variables: { id: string; label: string; selectable: boolean }[];
  product: CatalogueProduct;
  region: { id: string; name: string; subtitle?: string };
  regions: { id: string; name: string; selectable: boolean }[];
  statuses: Record<string, Readiness>;
  readiness: RegionVariableReadiness & { validPeriod: Period };
  series: MonthlyValue[];
  neighbors: { id: string; name: string }[];
  nasaCitations: Citation[];
  boundaryCitation?: Citation;
}

/** Step 4 — the trend explorer. Statistics recompute in the browser whenever the period changes. */
export function AnalysisView(props: AnalysisViewProps) {
  const { variable, product, region, readiness, series } = props;
  const router = useRouter();
  const searchParams = useSearchParams();
  const record = readiness.validPeriod;
  const period = parsePeriod(searchParams.get("from"), searchParams.get("to"), record);
  const [dialogOpen, setDialogOpen] = useState(false);

  const base = `/explore/${variable.id}/${region.id}`;
  const goTo = (p: Period) => {
    setDialogOpen(false);
    router.replace(`${base}?from=${p.start}&to=${p.end}`, { scroll: false });
  };

  const dialog = (
    <PeriodDialog
      open={period === null || dialogOpen}
      onClose={() => (period === null ? router.push(`/explore/${variable.id}`) : setDialogOpen(false))}
      onConfirm={goTo}
      variableId={variable.id}
      variableLabel={variable.label}
      regionId={region.id}
      regionName={region.name}
      units={product.displayUnits}
      gridCellCount={readiness.gridCellCount}
      record={record}
      series={series}
      initial={period ?? undefined}
      confirmLabel={period ? "Update analysis" : "Run analysis"}
    />
  );

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Explore", href: "/explore" },
          { label: variable.label, href: `/explore/${variable.id}` },
          { label: region.name },
        ]}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <PageTitle
          title={`Explore ${variable.label.toLowerCase()} trends in ${region.name}`}
          subtitle={`Investigate historical ${variable.label.toLowerCase()} patterns and long-term change in ${region.name}, Malaysia.`}
          aside={props.isFixture ? <FixtureNotice detail="synthetic series" /> : undefined}
        />
        {period && (
          <div className="mb-6 shrink-0 lg:mb-0">
            <InvestigationActions
              variableId={variable.id}
              regionId={region.id}
              period={period}
              defaultTitle={`${variable.label} in ${region.name}, ${formatPeriod(period)}`}
            />
          </div>
        )}
      </div>
      {period ? <Explorer {...props} period={period} onEditPeriod={() => setDialogOpen(true)} /> : <EmptyState />}
      {dialog}
    </>
  );
}

function EmptyState() {
  return (
    <Card className="flex min-h-64 items-center justify-center text-center text-muted">
      Choose a period to run the analysis.
    </Card>
  );
}

function Explorer({
  isFixture,
  variable,
  variables,
  product,
  region,
  regions,
  statuses,
  readiness,
  series,
  neighbors,
  nasaCitations,
  boundaryCitation,
  period,
  onEditPeriod,
}: AnalysisViewProps & { period: Period; onEditPeriod: () => void }) {
  const router = useRouter();
  const [draft, setDraft] = useState({ variableId: variable.id, regionId: region.id });
  const result = useMemo(() => analyze(series, period), [series, period]);
  const context = contextFor(variable.id, region.id, period);
  const units = product.displayUnits;
  const query = `from=${period.start}&to=${period.end}`;

  const actions: NextAction[] = [
    ...neighbors.slice(0, 2).map((n) => ({
      id: `compare:${n.id}`,
      label: `Compare with ${n.name}`,
      href: `/compare?variable=${variable.id}&a=${region.id}&b=${n.id}&${query}`,
      icon: "compare" as const,
    })),
    { id: "another-period", label: "Try another period", onClick: onEditPeriod, icon: "calendar" as const },
  ];

  const changed = draft.variableId !== variable.id || draft.regionId !== region.id;
  const update = () => {
    if (draft.variableId !== variable.id) router.push(`/explore/${draft.variableId}`);
    else router.push(`/explore/${variable.id}/${draft.regionId}?${query}`);
  };

  const map = (
    <Card>
      <h2 className="text-lg font-bold">Geographic context</h2>
      <div className="mt-3">
        <RegionMap
          label={`Map showing ${region.name} and neighbouring states`}
          statuses={statuses}
          selectedId={region.id}
          highlightIds={neighbors.map((n) => n.id)}
          focus={{ kind: "region", id: region.id }}
          padding={40}
          heightClass="h-[320px] lg:h-[440px]"
          onSelect={(id) => router.push(`/explore/${variable.id}/${id}?${query}`)}
        />
      </div>
      <div className="mt-3">
        <MapLegend
          items={[
            { swatch: "selected", label: `${region.name} (selected)` },
            ...(neighbors.length ? [{ swatch: "neighbor" as const, label: "Neighbour with data" }] : []),
            { swatch: "soon", label: "Coming soon" },
          ]}
        />
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,26rem)] lg:items-start">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <Card className="!p-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
              <Control label="Variable" icon="drop">
                <select value={draft.variableId} onChange={(e) => setDraft({ ...draft, variableId: e.target.value })} className={selectClass}>
                  {variables.map((v) => (
                    <option key={v.id} value={v.id} disabled={!v.selectable}>
                      {v.label}
                      {v.selectable ? "" : " (coming soon)"}
                    </option>
                  ))}
                </select>
              </Control>
              <Control label="Region" icon="pin">
                <select value={draft.regionId} onChange={(e) => setDraft({ ...draft, regionId: e.target.value })} className={selectClass} disabled={draft.variableId !== variable.id}>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id} disabled={!r.selectable}>
                      {r.name}
                      {r.selectable ? "" : " (coming soon)"}
                    </option>
                  ))}
                </select>
              </Control>
              <Control label="Period" icon="calendar">
                <button type="button" onClick={onEditPeriod} className={`${selectClass} text-left font-mono`}>
                  {period.start.slice(0, 4)} — {period.end.slice(0, 4)}
                </button>
              </Control>
              <Control label="Aggregation" icon="bars">
                <select value="monthly" disabled className={selectClass} aria-describedby="aggregation-note">
                  <option value="monthly">Monthly</option>
                </select>
                <span id="aggregation-note" className="sr-only">
                  Only monthly aggregation is available.
                </span>
              </Control>
              <Button type="button" onClick={update} disabled={!changed} className="self-end sm:col-span-2 xl:col-span-1">
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5-12-7.5Z" />
                </svg>
                Update analysis
              </Button>
            </div>
          </Card>

          <Card>
            <TrendChart series={series} period={period} result={result} units={units} title={`Monthly ${variable.label.toLowerCase()}`} />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <p>
                <span className="font-medium text-ink">Source:</span> {product.provider}, {product.collection} ·{" "}
                <span className="font-mono">{formatPeriod(period)}</span>
              </p>
              {isFixture && <p>Illustrative — not real data · synthetic series</p>}
            </div>
          </Card>

          <StatCards result={result} units={units} gridCellCount={readiness.gridCellCount} readiness={readiness.readiness} />

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Radar reading</h2>
              <span className="rounded-full bg-wash px-2.5 py-1 text-xs text-muted">Automatic summary · AI reading arrives in Milestone 4</span>
            </div>
            <p className="mt-3 leading-relaxed">{plainSummary(result, region.name, variable.label, units)}</p>
            <p className="mt-2 text-xs text-muted">Generated from the computed numbers above. No AI was used.</p>
          </Card>
        </div>

        <aside aria-label="Geographic context" className="order-1 lg:sticky lg:top-24 lg:order-2">
          <MapDrawer label="Geographic context">{map}</MapDrawer>
        </aside>
      </div>

      <ContextPanel matches={context} actions={actions} regionName={region.name} />
      <SourcesMethods product={product} result={result} units={units} nasaCitations={nasaCitations} boundaryCitation={boundaryCitation} context={context} />
    </div>
  );
}

const selectClass =
  "w-full appearance-none rounded-[var(--radius-control)] border border-line-strong bg-surface py-2.5 pl-9 pr-3 text-sm disabled:bg-wash disabled:text-muted";

function Control({ label, icon, children }: { label: string; icon: "drop" | "pin" | "calendar" | "bars"; children: React.ReactNode }) {
  const paths = {
    drop: <path d="M12 3s6 6.4 6 10.5A6 6 0 0 1 6 13.5C6 9.4 12 3 12 3Z" />,
    pin: <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />,
    calendar: <path d="M4 6.5h16V20H4zM4 10.5h16M8 4v4M16 4v4" />,
    bars: <path d="M6 20V12M12 20V5M18 20v-9" />,
  };
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <span className="relative block">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-selected" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {paths[icon]}
        </svg>
        {children}
      </span>
    </label>
  );
}
