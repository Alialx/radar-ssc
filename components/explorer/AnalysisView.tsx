"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { analyze, type MonthlyValue } from "@/lib/analysis";
import { contextFor } from "@/lib/context";
import type { CatalogueProduct, Citation, Period, RegionVariableReadiness } from "@/lib/evidence/schema";
import { cellWord, plainSummary } from "@/lib/explore/format";
import { formatPeriod, lowCoverageMonths } from "@/lib/explore/period";
import type { RegionEntry } from "@/lib/explore/regionEntries";
import { analysisUrl, compareUrl, periodStepUrl, regionStepUrl, variableStepUrl } from "@/lib/explore/urls";
import { investigationImage } from "@/lib/share/images";
import { MapDrawer } from "@/components/layout/MapDrawer";
import { StepNav } from "@/components/layout/StepNav";
import { ContextMapLegend, MalaysiaMap } from "@/components/region/MalaysiaMap";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IllustrativeTag } from "@/components/ui/IllustrativeTag";
import { variableColor } from "@/components/variable/variableColors";
import { ContextPanel, type NextAction } from "./ContextPanel";
import { SourcesMethods } from "./SourcesMethods";
import { InvestigationActions } from "./SaveInvestigation";
import { StatCards } from "./StatCards";
import { TrendChart } from "./TrendChart";

export interface AnalysisViewProps {
  isFixture: boolean;
  variable: { id: string; label: string; taglineWord: string };
  variables: { id: string; label: string; selectable: boolean }[];
  product: CatalogueProduct;
  region: { id: string; name: string; subtitle?: string; emojiSrc: string };
  regions: { id: string; name: string; selectable: boolean }[];
  /** All states for the sidebar map. */
  mapRegions: RegionEntry[];
  readiness: RegionVariableReadiness & { validPeriod: Period };
  /** Already checked against the valid record by the page. */
  period: Period;
  series: MonthlyValue[];
  neighbors: { id: string; name: string }[];
  nasaCitations: Citation[];
  boundaryCitation?: Citation;
  /** Accounts (and so Community sharing) are configured on this deployment. */
  communityEnabled: boolean;
}

/** Headings use the landing face (Inter Tight 800, set on the page). */
const HEADING = "font-headline tracking-[-0.02em]";

/** Step 4 — the trend explorer. Statistics recompute in the browser for the period in the URL. */
export function AnalysisView({
  isFixture,
  variable,
  variables,
  product,
  region,
  regions,
  mapRegions,
  readiness,
  period,
  series,
  neighbors,
  nasaCitations,
  boundaryCitation,
  communityEnabled,
}: AnalysisViewProps) {
  const router = useRouter();
  const color = variableColor(variable.id);
  const [draft, setDraft] = useState({ variableId: variable.id, regionId: region.id });
  const result = useMemo(() => analyze(series, period), [series, period]);
  const context = contextFor(variable.id, region.id, period);
  const units = product.displayUnits;
  const journey = { variableId: variable.id, regionId: region.id, period };
  const setupHref = periodStepUrl(variable.id, region.id, period);
  const lowCoverage = lowCoverageMonths(series, period);
  const shareCard = useMemo(
    () => ({
      result,
      series,
      period,
      variable: { label: variable.label },
      region: { name: region.name },
      units,
      product,
      readiness: readiness.readiness,
      lowCoverageMonths: lowCoverage,
      isFixture,
    }),
    [result, series, period, variable.label, region.name, units, product, readiness.readiness, lowCoverage, isFixture],
  );

  const actions: NextAction[] = [
    ...neighbors.slice(0, 2).map((n) => ({
      id: `compare:${n.id}`,
      label: `Compare with ${n.name}`,
      href: compareUrl(variable.id, region.id, n.id, period),
      icon: "compare" as const,
    })),
    { id: "another-period", label: "Try another period", href: setupHref, icon: "calendar" as const },
  ];

  const changed = draft.variableId !== variable.id || draft.regionId !== region.id;
  const update = () => {
    if (draft.variableId !== variable.id) router.push(regionStepUrl(draft.variableId, { regionId: region.id, period }));
    else router.push(analysisUrl(variable.id, draft.regionId, period));
  };

  const map = (
    <Card>
      <h2 className={`${HEADING} text-lg`}>Geographic context</h2>
      <div className="mt-3">
        <MalaysiaMap
          mode="context"
          regions={mapRegions}
          variableId={variable.id}
          selectedId={region.id}
          neighbourIds={neighbors.map((n) => n.id)}
          onSelect={(id) => id !== region.id && router.push(analysisUrl(variable.id, id, period))}
          className="aspect-[4/3] w-full !rounded-2xl"
        />
      </div>
      <div className="mt-3">
        <ContextMapLegend
          variableId={variable.id}
          selectedName={region.name}
          hasNeighbours={neighbors.length > 0}
          hasSoon={mapRegions.some((r) => r.readiness === "coming_soon")}
        />
      </div>
    </Card>
  );

  // Beside the results on large screens (under the map); after the chart on small ones.
  const summary = (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={`${HEADING} text-lg`}>Agent summary</h2>
      </div>
      <p className="mt-3 leading-relaxed">
        {plainSummary(result, region.name, variable.label, units, {
          readiness: readiness.readiness,
          lowCoverage,
          keepsLowCoverage: product.validMonthRule !== undefined,
        })}
      </p>
      <p className="mt-3 text-xs text-muted">Written by code from the computed results above. No AI is used for this summary.</p>
    </Card>
  );

  return (
    <>
      <StepNav
        current={4}
        backHref={setupHref}
        hrefs={{ 1: variableStepUrl(journey), 2: regionStepUrl(variable.id, journey), 3: setupHref }}
      />
      <div className="mb-6 flex flex-col items-center gap-4 text-center lg:mb-8">
        <div>
          <h1 className="font-headline text-3xl leading-[1.08] tracking-[-0.04em] sm:text-4xl">
            Explore <span className={color.textClass}>{variable.taglineWord}</span> trends in{" "}
            <span className="whitespace-nowrap">
              <Image src={region.emojiSrc} alt="" width={40} height={40} unoptimized className="mb-1 inline-block size-[0.9em] align-middle" />{" "}
              {region.name}
            </span>
          </h1>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-base text-muted sm:text-lg">
            Historical {variable.taglineWord} patterns and long-term change in {region.name}, Malaysia.
            {isFixture && <IllustrativeTag />}
          </p>
        </div>
        <div className="shrink-0">
          <InvestigationActions
            variableId={variable.id}
            regionId={region.id}
            period={period}
            defaultTitle={`${variable.label} in ${region.name}, ${formatPeriod(period)}`}
            share={{ image: (url) => investigationImage(shareCard, color.fill, url), communityEnabled }}
          />
        </div>
      </div>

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
                  <Link href={setupHref} className={`${selectClass} block text-left font-mono`} aria-label={`Period ${formatPeriod(period)}, change on the period step`}>
                    {period.start.slice(0, 4)} — {period.end.slice(0, 4)}
                  </Link>
                </Control>
                <Control label="Aggregation" icon="bars">
                  <select value="monthly" disabled className={selectClass} aria-describedby="aggregation-note">
                    <option value="monthly">Monthly</option>
                  </select>
                  <span id="aggregation-note" className="sr-only">
                    Only monthly aggregation is available.
                  </span>
                </Control>
                <button
                  type="button"
                  onClick={update}
                  disabled={!changed}
                  aria-describedby={changed ? undefined : "update-note"}
                  className={`${buttonClasses("primary", "self-end sm:col-span-2 xl:col-span-1")} ${changed ? "" : "!bg-wash !text-muted !opacity-100"}`}
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
                    <path d="M7 4.5v15l12-7.5-12-7.5Z" />
                  </svg>
                  Update analysis
                </button>
                <span id="update-note" className="sr-only">
                  Change the variable or region to update.
                </span>
              </div>
            </Card>

            <StatCards
              result={result}
              units={units}
              gridCellCount={readiness.gridCellCount}
              cellWord={cellWord(product)}
              readiness={readiness.readiness}
              limitedReason={readiness.reason}
              validMonthRule={product.validMonthRule}
              lowCoverage={lowCoverage}
              color={color}
              headingClassName={HEADING}
            />

            <Card>
              <TrendChart
                series={series}
                period={period}
                result={result}
                units={units}
                color={color}
                title={`Monthly ${variable.taglineWord}, ${formatPeriod(period)}`}
                titleClassName={`${HEADING} text-lg`}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <p>
                  <span className="font-medium text-ink">Source:</span> {product.provider}, {product.collection} ·{" "}
                  <span className="font-mono">{formatPeriod(period)}</span>
                </p>
                {isFixture && <IllustrativeTag />}
              </div>
            </Card>

            <div className="lg:hidden">{summary}</div>
          </div>

          <aside aria-label="Geographic context and agent summary" className="order-1 lg:sticky lg:top-24 lg:order-2">
            <MapDrawer label="Geographic context">{map}</MapDrawer>
            <div className="mt-6 hidden lg:block">{summary}</div>
          </aside>
        </div>

        <ContextPanel matches={context} actions={actions} regionName={region.name} />
        <SourcesMethods product={product} result={result} units={units} nasaCitations={nasaCitations} boundaryCitation={boundaryCitation} context={context} />
      </div>
    </>
  );
}

const selectClass =
  "w-full appearance-none rounded-[var(--radius-control)] border border-line-strong bg-surface py-2.5 pl-9 pr-3 text-sm disabled:bg-wash disabled:text-muted";

function Control({ label, icon, children }: { label: string; icon: "drop" | "pin" | "calendar" | "bars"; children: ReactNode }) {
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
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {paths[icon]}
        </svg>
        {children}
      </span>
    </label>
  );
}
