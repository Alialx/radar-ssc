import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import { notFound, redirect } from "next/navigation";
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
import { stateEmojiSrc } from "@/lib/catalogue/stateEmoji";
import { parsePeriod } from "@/lib/explore/period";
import { regionEntries } from "@/lib/explore/regionEntries";
import { periodStepUrl } from "@/lib/explore/urls";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Trend explorer" };

/** Same heavy face as the landing headline. */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

export function generateStaticParams() {
  return analysableParams();
}

/** Step 4 — trend explorer (?from=YYYY-MM&to=YYYY-MM). Without a valid period the period step opens first. */
export default function TrendExplorerPage({ params, searchParams }: PageProps<"/explore/[variableId]/[regionId]">) {
  return (
    <div className={interTight.variable}>
      <Suspense fallback={<p className="text-muted">Loading analysis…</p>}>
        <Explorer params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Explorer({ params, searchParams }: Pick<PageProps<"/explore/[variableId]/[regionId]">, "params" | "searchParams">) {
  const { variableId, regionId } = await params;
  const query = await searchParams;
  const variable = getVariable(variableId);
  const region = getRegion(regionId);
  const product = getProduct(variable?.productId);
  const entry = readinessFor(regionId, variableId);
  if (!variable || !region || !product || !isSelectable(entry.readiness) || !entry.validPeriod) notFound();
  const period = parsePeriod(query.from, query.to, entry.validPeriod);
  if (!period) redirect(periodStepUrl(variableId, regionId));

  const statuses = Object.fromEntries(catalogue.regions.map((r) => [r.id, readinessFor(r.id, variableId).readiness]));
  const neighbors = region.neighbors
    .filter((id) => isSelectable(statuses[id] ?? "coming_soon"))
    .map((id) => ({ id, name: getRegion(id)!.name }));

  return (
    <AnalysisView
      key={`${variableId}/${regionId}`}
      isFixture={isFixture}
      variable={{ id: variable.id, label: variable.label, taglineWord: variable.taglineWord }}
      variables={catalogue.variables.map((v) => ({ id: v.id, label: v.label, selectable: isSelectable(variableStatus(v).readiness) }))}
      product={product}
      region={{ id: region.id, name: region.name, subtitle: region.subtitle, emojiSrc: stateEmojiSrc(region.id) }}
      regions={[...catalogue.regions]
        .sort((a, b) => Number(b.id === SUGGESTED_REGION_ID) - Number(a.id === SUGGESTED_REGION_ID))
        .map((r) => ({ id: r.id, name: r.id === SUGGESTED_REGION_ID ? `${r.name} (suggested)` : r.name, selectable: isSelectable(statuses[r.id]) }))}
      mapRegions={regionEntries(variableId)}
      readiness={{ ...entry, validPeriod: entry.validPeriod }}
      period={period}
      series={loadSeries(entry)}
      neighbors={neighbors}
      nasaCitations={[getCitation(product.citationId)].filter((c) => c !== undefined)}
      boundaryCitation={getCitation("geoboundaries-mys-adm1")}
      communityEnabled={isAuthConfigured()}
    />
  );
}
