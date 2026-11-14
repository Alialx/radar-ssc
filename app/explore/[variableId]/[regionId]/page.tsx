import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalysisView } from "@/components/explorer/AnalysisView";
import {
  analysableParams,
  catalogue,
  getCitation,
  getProduct,
  getRegion,
  getVariable,
  isFixture,
  isSelectable,
  loadSeries,
  readinessFor,
  SUGGESTED_REGION_ID,
  variableStatus,
} from "@/lib/catalogue";

export const metadata: Metadata = { title: "Trend explorer" };

export function generateStaticParams() {
  return analysableParams();
}

/** Step 4 — trend explorer (?from=YYYY-MM&to=YYYY-MM). Without a valid period the period dialog opens first. */
export default function TrendExplorerPage({ params }: PageProps<"/explore/[variableId]/[regionId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading analysis…</p>}>
      <Explorer params={params} />
    </Suspense>
  );
}

async function Explorer({ params }: Pick<PageProps<"/explore/[variableId]/[regionId]">, "params">) {
  const { variableId, regionId } = await params;
  const variable = getVariable(variableId);
  const region = getRegion(regionId);
  const product = getProduct(variable?.productId);
  const entry = readinessFor(regionId, variableId);
  if (!variable || !region || !product || !isSelectable(entry.readiness) || !entry.validPeriod) notFound();

  const statuses = Object.fromEntries(catalogue.regions.map((r) => [r.id, readinessFor(r.id, variableId).readiness]));
  const neighbors = region.neighbors
    .filter((id) => isSelectable(statuses[id] ?? "coming_soon"))
    .map((id) => ({ id, name: getRegion(id)!.name }));

  return (
    <AnalysisView
      key={`${variableId}/${regionId}`}
      isFixture={isFixture}
      variable={{ id: variable.id, label: variable.label }}
      variables={catalogue.variables.map((v) => ({ id: v.id, label: v.label, selectable: isSelectable(variableStatus(v).readiness) }))}
      product={product}
      region={{ id: region.id, name: region.name, subtitle: region.subtitle }}
      regions={[...catalogue.regions]
        .sort((a, b) => Number(b.id === SUGGESTED_REGION_ID) - Number(a.id === SUGGESTED_REGION_ID))
        .map((r) => ({ id: r.id, name: r.id === SUGGESTED_REGION_ID ? `${r.name} (suggested)` : r.name, selectable: isSelectable(statuses[r.id]) }))}
      statuses={statuses}
      readiness={{ ...entry, validPeriod: entry.validPeriod }}
      series={loadSeries(entry)}
      neighbors={neighbors}
      nasaCitations={[getCitation(product.citationId)].filter((c) => c !== undefined)}
      boundaryCitation={getCitation("geoboundaries-mys-adm1")}
    />
  );
}
