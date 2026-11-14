import Link from "next/link";
import type { CatalogueProduct, Readiness, Variable } from "@/lib/evidence/schema";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import { formatMonth } from "@/lib/explore/period";
import { VariableIcon } from "./variableIcons";

const MEASUREMENT: Record<CatalogueProduct["measurementType"], string> = {
  satellite_estimate: "Satellite estimate",
  model: "Model output",
  reanalysis: "Reanalysis",
};


export function VariableCard({
  variable,
  product,
  readiness,
  reason,
  readyRegions,
  href,
}: {
  variable: Variable;
  product?: CatalogueProduct;
  readiness: Readiness;
  reason?: string;
  readyRegions: number;
  href: string;
}) {
  const selectable = readiness !== "coming_soon";
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={`flex size-11 items-center justify-center rounded-xl ${selectable ? "bg-tint text-selected" : "bg-wash text-subtle"}`}>
          <VariableIcon id={variable.id} />
        </span>
        <ReadinessBadge readiness={readiness} />
      </div>
      <h2 className="mt-4 text-xl font-bold">{variable.label}</h2>
      {variable.description && <p className="mt-1 text-sm text-muted">{variable.description}</p>}

      {product && selectable ? (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
          <Detail term="Product" value={`${product.collection} · ${product.provider}`} wide />
          <Detail term="Type" value={MEASUREMENT[product.measurementType]} />
          <Detail term="Units" value={product.displayUnits} mono />
          <Detail term="Cadence" value={product.cadence} />
          <Detail term="Resolution" value={product.spatialResolution} mono />
          <Detail term="Record" value={`${formatMonth(product.recordStart)} – ${formatMonth(product.recordEnd)}`} mono wide />
          <Detail term="Regions available" value={String(readyRegions)} mono wide />
        </dl>
      ) : (
        <p className="mt-5 border-t border-line pt-4 text-sm text-muted">{reason}</p>
      )}

      {selectable && (
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-selected">
          Choose a region <span aria-hidden="true">→</span>
        </span>
      )}
    </>
  );

  const frame = "flex h-full flex-col rounded-[var(--radius-card)] border bg-surface p-6 shadow-[var(--shadow-card)]";
  if (!selectable) {
    return (
      <div className={`${frame} border-line opacity-80`} aria-disabled="true">
        {body}
      </div>
    );
  }
  return (
    <Link href={href} className={`${frame} border-line transition-colors hover:border-selected focus-visible:border-selected`}>
      {body}
    </Link>
  );
}

function Detail({ term, value, mono, wide }: { term: string; value: string; mono?: boolean; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <dt className="text-xs text-muted">{term}</dt>
      <dd className={`mt-0.5 ${mono ? "font-mono text-[13px]" : ""}`}>{value}</dd>
    </div>
  );
}
