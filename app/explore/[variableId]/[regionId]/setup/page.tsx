import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PeriodSetupView } from "@/components/period/PeriodSetupView";
import { IllustrativeTag } from "@/components/ui/IllustrativeTag";
import { variableColor } from "@/components/variable/variableColors";
import { analysableParams, getProduct, getRegion, getVariable, isFixture, isSelectable, loadSeries, readinessFor } from "@/lib/catalogue";
import { stateEmojiSrc } from "@/lib/catalogue/stateEmoji";
import { cellWord } from "@/lib/explore/format";
import { formatPeriod } from "@/lib/explore/period";

export const metadata: Metadata = { title: "Choose a period" };

/** Same heavy face as the landing headline. */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

export function generateStaticParams() {
  return analysableParams();
}

/** Step 3 — choose the period on a timeline of the valid record (?from=YYYY-MM&to=YYYY-MM keeps the choice). */
export default function PeriodSetupPage({ params }: PageProps<"/explore/[variableId]/[regionId]/setup">) {
  return (
    <section className={`${interTight.variable} mx-auto flex w-full max-w-5xl flex-col items-center py-6 text-center sm:py-10`}>
      <Suspense fallback={<p className="text-muted">Loading the record…</p>}>
        <PeriodStep params={params} />
      </Suspense>
    </section>
  );
}

async function PeriodStep({ params }: Pick<PageProps<"/explore/[variableId]/[regionId]/setup">, "params">) {
  const { variableId, regionId } = await params;
  const variable = getVariable(variableId);
  const region = getRegion(regionId);
  const product = getProduct(variable?.productId);
  const entry = readinessFor(regionId, variableId);
  if (!variable || !region || !product || !isSelectable(entry.readiness) || !entry.validPeriod) notFound();
  const color = variableColor(variable.id);
  const record = entry.validPeriod;

  const heading = (
    <>
      <h1 className="font-headline text-4xl leading-[1.08] tracking-[-0.04em] sm:text-5xl">
        When should we look at <span className={color.textClass}>{variable.taglineWord}</span> in{" "}
        <span className="whitespace-nowrap">
          <Image src={stateEmojiSrc(region.id)} alt="" width={48} height={48} unoptimized className="mb-1 inline-block size-[0.9em] align-middle" />{" "}
          {region.name}
        </span>
        ?
      </h1>
      <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-base text-muted sm:text-lg">
        Valid record: <span className="font-mono text-ink">{formatPeriod(record)}</span> · monthly
        {isFixture && <IllustrativeTag />}
      </p>
    </>
  );

  return (
    <PeriodSetupView
      heading={heading}
      variable={{ id: variable.id, label: variable.label }}
      regionId={region.id}
      units={product.displayUnits}
      gridCellCount={entry.gridCellCount}
      cellWord={cellWord(product)}
      keepsLowCoverage={product.validMonthRule !== undefined}
      record={record}
      availability={loadSeries(entry).map((p) => ({ date: p.date, value: p.value === null ? null : 1, validFraction: p.validFraction }))}
    />
  );
}
