import Link from "next/link";
import type { AnalysisResult } from "@/lib/analysis";
import type { ContextMatch } from "@/lib/context";
import type { CatalogueProduct, Citation } from "@/lib/evidence/schema";
import { formatSigned, perDecade, unitDigits } from "@/lib/explore/format";
import { formatMonth } from "@/lib/explore/period";
import { Card } from "@/components/ui/Card";

export const AGGREGATION_METHOD = "Area-weighted mean of grid cells (fractional overlap × cos latitude)";

/** Sources & methods. NASA and context citations are listed separately and never merged. */
export function SourcesMethods({
  product,
  result,
  units,
  nasaCitations,
  boundaryCitation,
  context,
}: {
  product: CatalogueProduct;
  result: AnalysisResult;
  units: string;
  nasaCitations: Citation[];
  boundaryCitation?: Citation;
  context: ContextMatch[];
}) {
  return (
    <Card>
      <details>
        <summary className="cursor-pointer list-none text-lg font-bold [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-3">
            Sources &amp; methods
            <span className="text-sm font-normal text-muted">Show details ▾</span>
          </span>
        </summary>

        <div className="mt-5 grid gap-8 text-sm lg:grid-cols-2">
          <section>
            <h3 className="font-medium">NASA data</h3>
            <dl className="mt-2 space-y-1.5">
              <Row term="Product" value={`${product.name}`} />
              <Row term="Collection / version" value={`${product.collection} · ${product.version}`} mono />
              <Row term="Provider" value={product.provider} />
              <Row term="Source units" value={product.sourceUnits} />
              <Row term="Display units" value={`${product.displayUnits} (${product.unitConversion})`} />
              <Row term="Resolution" value={product.spatialResolution} mono />
              <Row term="Record" value={`${formatMonth(product.recordStart)} – ${formatMonth(product.recordEnd)}`} mono />
              <Row term="Regional value" value={product.aggregationMethod ?? AGGREGATION_METHOD} />
            </dl>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
              {product.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="font-medium">Method</h3>
            <dl className="mt-2 space-y-1.5">
              <Row term="Trend test" value={result.method} />
              <Row term="Seasonality" value={result.seasonalAdjustment} />
              <Row term="Autocorrelation" value={result.autocorrelationMethod} />
              {result.olsCrossCheck && (
                <Row
                  term="OLS cross-check"
                  value={`${formatSigned(perDecade(result.olsCrossCheck.slopePerYear), unitDigits(units))} ${units}/decade (95% CI ${formatSigned(perDecade(result.olsCrossCheck.ci95[0]), unitDigits(units))} to ${formatSigned(perDecade(result.olsCrossCheck.ci95[1]), unitDigits(units))}). Autocorrelation can make this interval too narrow.`}
                />
              )}
            </dl>
            <h4 className="mt-4 font-medium">Assumptions</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
              {result.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <h4 className="mt-4 font-medium">Limitations</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
              {result.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <Link href="/methods" className="mt-3 inline-block underline underline-offset-2 hover:text-selected">
              Full methods
            </Link>
          </section>

          <section className="lg:col-span-2">
            <h3 className="font-medium">Citations</h3>
            <div className="mt-2 grid gap-4 md:grid-cols-3">
              <CitationGroup title="NASA data" items={nasaCitations} />
              <CitationGroup title="Boundaries" items={boundaryCitation ? [boundaryCitation] : []} />
              <CitationGroup
                title="Context data (not NASA)"
                items={context.map(({ dataset }) => ({ id: dataset.id, label: `${dataset.title} — ${dataset.agency}, ${dataset.licence}`, url: dataset.pageUrl }))}
                empty="None for this selection."
              />
            </div>
          </section>
        </div>
      </details>
    </Card>
  );
}

function Row({ term, value, mono }: { term: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3">
      <dt className="text-muted">{term}</dt>
      <dd className={mono ? "font-mono text-[13px]" : undefined}>{value}</dd>
    </div>
  );
}

function CitationGroup({ title, items, empty = "—" }: { title: string; items: Citation[]; empty?: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-muted">{empty}</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {items.map((c) => (
            <li key={c.id}>
              <a href={c.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-selected">
                {c.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
