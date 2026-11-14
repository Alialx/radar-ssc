import type { Metadata } from "next";
import { Inter_Tight } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RegionStepView } from "@/components/region/RegionStepView";
import { IllustrativeTag } from "@/components/ui/IllustrativeTag";
import { variableColor } from "@/components/variable/variableColors";
import { catalogue, getProduct, getVariable, isFixture } from "@/lib/catalogue";
import { regionEntries } from "@/lib/explore/regionEntries";

export const metadata: Metadata = { title: "Choose a region" };

/** Same heavy face as the landing headline. */
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["800"] });

export function generateStaticParams() {
  return catalogue.variables.filter((v) => v.productId !== undefined).map((v) => ({ variableId: v.id }));
}

/** Step 2 of the journey — pick a state from the dropdown or the map. */
export default function ChooseRegionPage({ params }: PageProps<"/explore/[variableId]">) {
  return (
    <section className={`${interTight.variable} mx-auto flex w-full max-w-6xl flex-col items-center py-6 text-center sm:py-10`}>
      <Suspense fallback={<p className="text-muted">Loading states…</p>}>
        <RegionStep params={params} />
      </Suspense>
    </section>
  );
}

async function RegionStep({ params }: Pick<PageProps<"/explore/[variableId]">, "params">) {
  const { variableId } = await params;
  const variable = getVariable(variableId);
  const product = getProduct(variable?.productId);
  if (!variable || !product) notFound();
  const color = variableColor(variable.id);

  const heading = (
    <>
      <h1 className="font-headline text-4xl leading-[1.05] tracking-[-0.04em] sm:text-5xl">
        Where should we look at <span className={color.textClass}>{variable.taglineWord}</span>?
      </h1>
      <p className="mt-4 mb-8 flex flex-wrap items-center justify-center gap-2 text-base text-muted sm:text-lg">
        Pick a state on the map or from the list.
        {isFixture && <IllustrativeTag />}
      </p>
    </>
  );
  return <RegionStepView heading={heading} variableId={variable.id} regions={regionEntries(variable.id)} />;
}
