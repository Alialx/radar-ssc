"use client";

/**
 * Screen 6 — comparison of up to two regions on one variable, product and
 * matched period (CLAUDE.md section 8). Statistics recompute in the browser
 * from the two series; the agent cursor walks through the question cards.
 */
import { useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { InvestigationActions } from "@/components/explorer/SaveInvestigation";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { MapDrawer } from "@/components/layout/MapDrawer";
import { MalaysiaMap } from "@/components/region/MalaysiaMap";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IllustrativeTag } from "@/components/ui/IllustrativeTag";
import { variableColor } from "@/components/variable/variableColors";
import { analyze, type MonthlyValue } from "@/lib/analysis";
import { compareRegions } from "@/lib/compare/compare";
import { cellWord as cellWordFor } from "@/lib/compare/compatibility";
import type { SideInfo, WalkInput } from "@/lib/compare/walkthrough";
import type { CatalogueProduct, Citation, ComparisonCompatibility, Period, RegionVariableReadiness } from "@/lib/evidence/schema";
import { formatPeriod, lowCoverageMonths } from "@/lib/explore/period";
import type { RegionEntry } from "@/lib/explore/regionEntries";
import { analysisUrl, compareUrl, variableStepUrl } from "@/lib/explore/urls";
import { comparisonImage } from "@/lib/share/images";
import { CompareCards, SERIES_COLORS } from "./CompareCards";
import { ComparisonChart, type ChartLine } from "./ComparisonChart";

export interface CompareSideProps {
  id: string;
  name: string;
  emojiSrc: string;
  entry: RegionVariableReadiness;
  series: MonthlyValue[];
}

export interface ComparisonViewProps {
  isFixture: boolean;
  variable: { id: string; label: string; taglineWord: string };
  variables: { id: string; label: string; selectable: boolean }[];
  product: CatalogueProduct;
  regions: { id: string; name: string; selectable: boolean }[];
  mapRegions: RegionEntry[];
  a: CompareSideProps;
  /** Absent until a second region is chosen (a comparison holds at most two). */
  b: CompareSideProps | null;
  compatibility: ComparisonCompatibility | null;
  /** Matched valid record: both regions' overlap, or region A's record alone. */
  record: Period;
  period: Period;
  /** The requested period was clamped to the matched record. */
  periodAdjusted: boolean;
  /** Region A's neighbours with data, offered as a second region. */
  suggestions: { id: string; name: string }[];
  nasaCitations: Citation[];
  boundaryCitation?: Citation;
  /** Accounts (and so Save and Community sharing) are configured on this deployment. */
  communityEnabled: boolean;
}

const HEADING = "font-headline tracking-[-0.02em]";

export function ComparisonView(props: ComparisonViewProps) {
  const { isFixture, variable, variables, product, regions, mapRegions, a, b, compatibility, record, period, periodAdjusted, suggestions, communityEnabled } = props;
  const router = useRouter();
  const reduced = useReducedMotion() ?? false;
  const color = variableColor(variable.id);
  const units = product.displayUnits;
  const ready = b !== null && compatibility?.compatible === true;
  const [chartMode, setChartMode] = useState<"values" | "difference">("values");

  const comparison = useMemo(() => (ready && b ? compareRegions(a.series, b.series, period) : null), [ready, a.series, b, period]);

  const sideInfo = (side: CompareSideProps): SideInfo => ({
    name: side.name,
    readiness: side.entry.readiness,
    limitedReason: product.validMonthRule ? side.entry.reason : undefined,
    gridCellCount: side.entry.gridCellCount,
    lowCoverage: lowCoverageMonths(side.series, period),
  });
  const walkInput = useMemo<WalkInput | null>(
    () =>
      comparison && b
        ? {
            comparison,
            a: sideInfo(a),
            b: sideInfo(b),
            units,
            variableWord: variable.taglineWord,
            hasValueWording: Boolean(product.validMonthRule),
            sizeNote: compatibility?.compatible ? compatibility.notes[0] : undefined,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sideInfo reads only the listed values
    [comparison, a, b, units, variable.taglineWord, product.validMonthRule, compatibility, period],
  );

  const chartLines: ChartLine[] = useMemo(() => {
    if (!comparison || !b) return [];
    if (chartMode === "difference") {
      return [{ key: "diff", label: `${a.name} − ${b.name} (anomalies)`, color: "var(--color-ink)", series: comparison.differenceSeries, result: comparison.difference }];
    }
    return [
      { key: "a", label: a.name, color: SERIES_COLORS.a, series: a.series, result: comparison.a },
      { key: "b", label: b.name, color: SERIES_COLORS.b, series: b.series, result: comparison.b },
    ];
  }, [comparison, chartMode, a, b]);

  // Controls (applied with "Update comparison", like the trend explorer).
  const startYear = Number(record.start.slice(0, 4));
  const endYear = Number(record.end.slice(0, 4));
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  const initial = { variableId: variable.id, a: a.id, b: b?.id ?? "", from: Number(period.start.slice(0, 4)), to: Number(period.end.slice(0, 4)) };
  const [draft, setDraft] = useState(initial);
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).some((k) => draft[k] !== initial[k]);
  const update = () => {
    if (draft.variableId !== variable.id) return router.push(compareUrl(draft.variableId, draft.a, draft.b || null));
    const yearsChanged = draft.from !== initial.from || draft.to !== initial.to;
    const from = Math.min(draft.from, draft.to);
    const to = Math.max(draft.from, draft.to);
    const next: Period = yearsChanged
      ? { start: maxMonth(`${from}-01`, record.start), end: minMonth(`${to}-12`, record.end) }
      : period;
    router.push(compareUrl(variable.id, draft.a, draft.b || null, next));
  };

  const title = (
    <h1 className="font-headline text-3xl leading-[1.08] tracking-[-0.04em] sm:text-4xl">
      Compare <span className={color.textClass}>{variable.taglineWord}</span> in <Place side={a} />
      {b ? (
        <>
          {" "}
          and <Place side={b} />
        </>
      ) : null}
    </h1>
  );

  const actions: { label: string; href: string }[] = b
    ? [
        { label: "Swap the two regions", href: compareUrl(variable.id, b.id, a.id, period) },
        { label: `Open ${a.name} on its own`, href: analysisUrl(variable.id, a.id, period) },
        { label: `Open ${b.name} on its own`, href: analysisUrl(variable.id, b.id, period) },
      ]
    : [{ label: `Open ${a.name} on its own`, href: analysisUrl(variable.id, a.id, period) }];

  const map = (
    <Card>
      <h2 className={`${HEADING} text-lg`}>Geographic context</h2>
      <p className="mt-1 text-xs text-muted">Click a state to compare it with {a.name}.</p>
      <div className="mt-3">
        <MalaysiaMap
          mode="context"
          regions={mapRegions}
          variableId={variable.id}
          selectedId={a.id}
          compareId={b?.id}
          fills={{ selected: SERIES_COLORS.a, compare: SERIES_COLORS.b }}
          neighbourIds={b ? [] : suggestions.map((s) => s.id)}
          onSelect={(id) => id !== a.id && id !== b?.id && router.push(compareUrl(variable.id, a.id, id, period))}
          className="aspect-[4/3] w-full !rounded-2xl"
        />
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: SERIES_COLORS.a }} />
          {a.name} (region 1)
        </li>
        {b && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: SERIES_COLORS.b }} />
            {b.name} (region 2)
          </li>
        )}
        {!b && suggestions.length > 0 && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border border-line-strong" style={{ background: color.tint }} />
            Neighbour with data
          </li>
        )}
      </ul>
    </Card>
  );

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Explore", href: variableStepUrl() },
          { label: `${variable.label} in ${a.name}`, href: analysisUrl(variable.id, a.id, period) },
          { label: "Compare regions" },
        ]}
      />
      <div className="mb-6 flex flex-col items-center gap-4 text-center lg:mb-8">
        <div>
          {title}
          <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-base text-muted sm:text-lg">
            Same product, period, units and monthly aggregation for both regions.
            {isFixture && <IllustrativeTag />}
          </p>
        </div>
        {comparison && b && walkInput && (
          <InvestigationActions
            variableId={variable.id}
            regionId={a.id}
            compareRegionId={b.id}
            period={period}
            defaultTitle={`${variable.label}: ${a.name} vs ${b.name}, ${formatPeriod(period)}`}
            share={{
              communityEnabled,
              image: (url) =>
                comparisonImage(
                  {
                    comparison,
                    a: { name: a.name, series: a.series, readiness: a.entry.readiness, lowCoverageMonths: walkInput.a.lowCoverage },
                    b: { name: b.name, series: b.series, readiness: b.entry.readiness, lowCoverageMonths: walkInput.b.lowCoverage },
                    variable: { label: variable.label },
                    units,
                    product,
                    sizeNote: walkInput.sizeNote,
                    isFixture,
                  },
                  color.fill,
                  url,
                ),
            }}
          />
        )}
      </div>

      <div className="space-y-6">
        <Card className="!p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
            <Control label="Variable">
              <select value={draft.variableId} onChange={(e) => setDraft({ ...draft, variableId: e.target.value })} className={selectClass}>
                {variables.map((v) => (
                  <option key={v.id} value={v.id} disabled={!v.selectable}>
                    {v.label}
                    {v.selectable ? "" : " (coming soon)"}
                  </option>
                ))}
              </select>
            </Control>
            <Control label="Region 1">
              <select value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value, b: draft.b === e.target.value ? "" : draft.b })} className={selectClass} disabled={draft.variableId !== variable.id}>
                {regions.map((r) => (
                  <option key={r.id} value={r.id} disabled={!r.selectable}>
                    {r.name}
                    {r.selectable ? "" : " (coming soon)"}
                  </option>
                ))}
              </select>
            </Control>
            <Control label="Region 2">
              <select value={draft.b} onChange={(e) => setDraft({ ...draft, b: e.target.value })} className={selectClass} disabled={draft.variableId !== variable.id}>
                <option value="">Choose a region…</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id} disabled={!r.selectable || r.id === draft.a}>
                    {r.name}
                    {!r.selectable ? " (coming soon)" : r.id === draft.a ? " (region 1)" : ""}
                  </option>
                ))}
              </select>
            </Control>
            <fieldset className="min-w-0" disabled={draft.variableId !== variable.id}>
              <legend className="mb-1 block text-xs text-muted">Period (years)</legend>
              <div className="flex items-center gap-1.5">
                <YearSelect label="From" value={draft.from} years={years} onChange={(from) => setDraft({ ...draft, from })} />
                <span aria-hidden="true" className="text-muted">—</span>
                <YearSelect label="To" value={draft.to} years={years} onChange={(to) => setDraft({ ...draft, to })} />
              </div>
            </fieldset>
            <button
              type="button"
              onClick={update}
              disabled={!changed}
              className={`${buttonClasses("primary", "self-end sm:col-span-2 xl:col-span-1")} ${changed ? "" : "!bg-wash !text-muted !opacity-100"}`}
            >
              Update comparison
            </button>
          </div>
          <p className="mt-3 text-xs text-muted">
            Matched period <span className="font-mono text-ink">{formatPeriod(period)}</span> · {units} · monthly
            {periodAdjusted && <> · adjusted to the record both regions share (<span className="font-mono">{formatPeriod(record)}</span>)</>}
          </p>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,24rem)] lg:items-start">
          <div className="order-2 min-w-0 space-y-6 lg:order-1">
            {!b && (
              <Card>
                <h2 className={`${HEADING} text-lg`}>Pick a second region</h2>
                <p className="mt-1 text-sm text-muted">A comparison holds two regions. Choose one below, in Region 2 above, or on the map.</p>
                {suggestions.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {suggestions.map((s) => (
                      <li key={s.id}>
                        <Link href={compareUrl(variable.id, a.id, s.id, period)} className={chip}>
                          Compare with {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {b && compatibility && !compatibility.compatible && (
              <Card>
                <h2 className={`${HEADING} text-lg`}>These regions can&apos;t be compared</h2>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                  {compatibility.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </Card>
            )}

            {comparison && b && walkInput && (
              <>
                <Card>
                  <div className="mb-3 flex justify-end">
                    <div role="group" aria-label="Chart view" className="flex gap-1 rounded-full bg-wash p-1">
                      {(
                        [
                          ["values", "Both regions"],
                          ["difference", "Difference"],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={chartMode === mode}
                          onClick={() => setChartMode(mode)}
                          className={`rounded-full px-3 py-1 text-xs transition-colors ${chartMode === mode ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ComparisonChart
                    lines={chartLines}
                    period={period}
                    units={units}
                    zeroLine={chartMode === "difference"}
                    title={
                      chartMode === "values"
                        ? `Monthly ${variable.taglineWord}, ${formatPeriod(period)}`
                        : `${a.name} minus ${b.name}, seasonal cycle removed`
                    }
                    titleClassName={`${HEADING} text-lg`}
                    summary={chartSummary(comparison, a.name, b.name, variable.taglineWord, chartMode)}
                  />
                  <p className="mt-3 text-xs text-muted">
                    <span className="font-medium text-ink">Source:</span> {product.provider}, {product.collection} V{product.version} · both regions ·{" "}
                    <span className="font-mono">{formatPeriod(period)}</span>
                    {chartMode === "difference" && <> · the line the difference test runs on</>}
                  </p>
                </Card>

                <CompareCards
                  key={`${a.id}/${b.id}/${period.start}/${period.end}`}
                  input={walkInput}
                  cellWord={cellWordFor(product)}
                  headingClassName={HEADING}
                  reduced={reduced}
                />
              </>
            )}

            {!comparison && (
              <Card>
                <ComparisonChart
                  lines={[{ key: "a", label: a.name, color: SERIES_COLORS.a, series: a.series, result: analyze(a.series, period) }]}
                  period={period}
                  units={units}
                  title={`Monthly ${variable.taglineWord} in ${a.name}, ${formatPeriod(period)}`}
                  titleClassName={`${HEADING} text-lg`}
                  summary={`Monthly ${variable.taglineWord} in ${a.name}. Add a second region to compare.`}
                />
              </Card>
            )}
          </div>

          <aside aria-label="Geographic context and next steps" className="order-1 space-y-6 lg:sticky lg:top-24 lg:order-2">
            <MapDrawer label="Geographic context">{map}</MapDrawer>
            <Card>
              <h2 className={`${HEADING} text-lg`}>Next steps</h2>
              <ul className="mt-3 space-y-2">
                {actions.map((action) => (
                  <li key={action.href}>
                    <Link href={action.href} className={`${chip} w-full justify-between`}>
                      {action.label}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">Regions are compared only when product, period and resolution match.</p>
            </Card>
          </aside>
        </div>

        <SourcesCard product={product} a={a} b={b} compatibility={compatibility} citations={props.nasaCitations} boundaryCitation={props.boundaryCitation} />
      </div>
    </>
  );
}

function Place({ side }: { side: { name: string; emojiSrc: string } }) {
  return (
    <span className="whitespace-nowrap">
      <Image src={side.emojiSrc} alt="" width={40} height={40} unoptimized className="mb-1 inline-block size-[0.9em] align-middle" /> {side.name}
    </span>
  );
}

function SourcesCard({
  product,
  a,
  b,
  compatibility,
  citations,
  boundaryCitation,
}: {
  product: CatalogueProduct;
  a: CompareSideProps;
  b: CompareSideProps | null;
  compatibility: ComparisonCompatibility | null;
  citations: Citation[];
  boundaryCitation?: Citation;
}) {
  const links = [...citations, ...(boundaryCitation ? [boundaryCitation] : [])];
  return (
    <Card>
      <details>
        <summary className={`${HEADING} cursor-pointer text-lg`}>Sources &amp; methods</summary>
        <div className="mt-4 grid gap-6 text-sm md:grid-cols-2">
          <div className="space-y-2">
            <p>
              <span className="font-medium">Data:</span> {product.provider}, {product.name} ({product.collection} V{product.version}), {product.spatialResolution}, monthly,{" "}
              {product.displayUnits}. The same product and version for {a.name}
              {b ? ` and ${b.name}` : ""}.
            </p>
            <p>
              <span className="font-medium">Each region:</span> {product.aggregationMethod ?? "area-weighted mean of grid cells overlapping the state (fractional overlap × cos latitude)"}.
            </p>
            <p>
              <span className="font-medium">Difference test:</span> each region&apos;s seasonal cycle is removed over the months valid in both, {b ? b.name : "region 2"}&apos;s anomalies are
              subtracted from {a.name}&apos;s, and the difference runs through the same Mann–Kendall (TFPW) and Sen&apos;s slope pipeline. Only that test can show the trends differ.
            </p>
            {compatibility?.compatible && compatibility.notes.map((n) => <p key={n}>{n}</p>)}
            <p>
              <Link href="/methods" className="underline underline-offset-2">
                Full method and limitations
              </Link>
            </p>
          </div>
          <div className="space-y-2">
            {product.caveats.length > 0 && (
              <>
                <p className="font-medium">Caveats</p>
                <ul className="list-disc space-y-1 pl-5 text-muted">
                  {product.caveats.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="font-medium">Citations</p>
            <ul className="space-y-1">
              {links.map((c) => (
                <li key={c.id}>
                  <a href={c.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {c.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </Card>
  );
}

const selectClass =
  "w-full appearance-none rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2.5 text-sm disabled:bg-wash disabled:text-muted";
const chip =
  "inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm transition-colors hover:border-selected hover:text-selected";

function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

function YearSelect({ label, value, years, onChange }: { label: string; value: number; years: number[]; onChange: (year: number) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${selectClass} font-mono`}>
      {years.map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  );
}

function maxMonth(x: string, y: string): string {
  return x > y ? x : y;
}
function minMonth(x: string, y: string): string {
  return x < y ? x : y;
}

function chartSummary(
  comparison: NonNullable<ReturnType<typeof compareRegions>>,
  aName: string,
  bName: string,
  word: string,
  mode: "values" | "difference",
): string {
  const when = formatPeriod(comparison.period);
  if (mode === "difference") {
    return `Monthly difference in ${word} anomalies, ${aName} minus ${bName}, ${when}: ${comparison.sharedValid} months with data in both regions.`;
  }
  return `Monthly ${word} in ${aName} (${comparison.a.coverage.valid} of ${comparison.a.coverage.expected} months with data) and ${bName} (${comparison.b.coverage.valid} months), ${when}, on one shared axis.`;
}
