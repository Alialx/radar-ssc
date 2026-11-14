import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { StepIndicator } from "@/components/layout/StepIndicator";
import { RegionPicker } from "@/components/region/RegionPicker";
import { FixtureNotice } from "@/components/ui/FixtureNotice";
import { catalogue, getProduct, getVariable, isFixture } from "@/lib/catalogue";
import { regionOptions } from "@/lib/catalogue/regions";

export const metadata: Metadata = { title: "Choose a region" };

export function generateStaticParams() {
  return catalogue.variables.filter((v) => v.productId !== undefined).map((v) => ({ variableId: v.id }));
}

/** Step 2 of the journey — pick a region on the map or in the list. */
export default function ChooseRegionPage({ params }: PageProps<"/explore/[variableId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading regions…</p>}>
      <RegionStep params={params} />
    </Suspense>
  );
}

async function RegionStep({ params }: Pick<PageProps<"/explore/[variableId]">, "params">) {
  const { variableId } = await params;
  const variable = getVariable(variableId);
  const product = getProduct(variable?.productId);
  if (!variable || !product) notFound();

  return (
    <>
      <Breadcrumbs items={[{ label: "Explore", href: "/explore" }, { label: variable.label }]} />
      <StepIndicator current={2} />
      <PageTitle
        title={`Where should we look at ${variable.label.toLowerCase()}?`}
        subtitle="Pick a state or territory on the map or in the list. Readiness comes from the verified catalogue."
        aside={isFixture ? <FixtureNotice detail="readiness preview" /> : undefined}
      />
      <RegionPicker variableId={variable.id} variableLabel={variable.label} units={product.displayUnits} regions={regionOptions(variable.id)} />
    </>
  );
}
