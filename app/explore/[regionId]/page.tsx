import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";

export const metadata: Metadata = { title: "Choose a variable" };

/** Screen 3 — variable and readiness. */
export default function VariablePage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore", href: "/explore" }, { label: "Region" }]} />
      <PageTitle title="What do you want to measure?" subtitle="Only variables with verified data can be selected." />
      <PlaceholderPanel title="Variables and data readiness" milestone={3} minHeight="min-h-80">
        Variable cards with product, version, units, cadence, resolution, record dates and caveats will appear here.
      </PlaceholderPanel>
    </>
  );
}
