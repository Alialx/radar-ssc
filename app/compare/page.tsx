import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComparisonView, type CompareSideProps } from "@/components/compare/ComparisonView";
import {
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
import { checkCompatibility, clampToRecord } from "@/lib/compare/compatibility";
import { regionEntries } from "@/lib/explore/regionEntries";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Compare regions" };

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

/** Screen 6 — comparison of up to two regions (?variable=&a=&b=&from=&to=). */
export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <div className={interTight.variable}>
      <Suspense fallback={<p className="text-muted">Loading comparison…</p>}>
        <Compare searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function one(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

async function Compare({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  const query = await searchParams;
  const selectableVariables = catalogue.variables.filter((v) => isSelectable(variableStatus(v).readiness));
  const requested = getVariable(one(query.variable) ?? "");
  const variable = requested && selectableVariables.includes(requested) ? requested : selectableVariables[0];
  const product = getProduct(variable?.productId);
  if (!variable || !product) notFound();

  const usable = (id: string | undefined): id is string => id !== undefined && getRegion(id) !== undefined && isSelectable(readinessFor(id, variable.id).readiness);
  const firstUsable = [SUGGESTED_REGION_ID, ...catalogue.regions.map((r) => r.id)].find(usable);
  const aId = usable(one(query.a)) ? one(query.a)! : firstUsable;
  if (!aId) notFound();
  const bRequested = one(query.b);
  const bId = bRequested && bRequested !== aId && getRegion(bRequested) ? bRequested : null;

  const side = (id: string): CompareSideProps => {
    const entry = readinessFor(id, variable.id);
    const region = getRegion(id)!;
    const ok = isSelectable(entry.readiness) && entry.validPeriod !== undefined;
    return { id, name: region.name, emojiSrc: stateEmojiSrc(id), entry, series: ok ? loadSeries(entry) : [] };
  };
  const a = side(aId);
  const b = bId ? side(bId) : null;
  const compatibility = b ? checkCompatibility(variable.id, a, b, catalogue.products) : null;
  const record = compatibility?.compatible ? compatibility.matchedPeriod : a.entry.validPeriod!;
  const { period, adjusted } = clampToRecord(query.from, query.to, record);

  const statuses = Object.fromEntries(catalogue.regions.map((r) => [r.id, readinessFor(r.id, variable.id).readiness]));
  const regionA = getRegion(aId)!;
  return (
    <ComparisonView
      key={`${variable.id}/${aId}/${bId ?? ""}/${period.start}/${period.end}`}
      isFixture={isFixture}
      variable={{ id: variable.id, label: variable.label, taglineWord: variable.taglineWord }}
      variables={catalogue.variables.map((v) => ({ id: v.id, label: v.label, selectable: isSelectable(variableStatus(v).readiness) }))}
      product={product}
      regions={[...catalogue.regions]
        .sort((x, y) => Number(y.id === SUGGESTED_REGION_ID) - Number(x.id === SUGGESTED_REGION_ID))
        .map((r) => ({ id: r.id, name: r.name, selectable: isSelectable(statuses[r.id]) }))}
      mapRegions={regionEntries(variable.id)}
      a={a}
      b={b}
      compatibility={compatibility}
      record={record}
      period={period}
      periodAdjusted={adjusted}
      suggestions={regionA.neighbors.filter((id) => isSelectable(statuses[id] ?? "coming_soon")).map((id) => ({ id, name: getRegion(id)!.name }))}
      nasaCitations={[getCitation(product.citationId)].filter((c) => c !== undefined)}
      boundaryCitation={getCitation("geoboundaries-mys-adm1")}
      communityEnabled={isAuthConfigured()}
    />
  );
}
