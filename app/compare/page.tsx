import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";

export const metadata: Metadata = { title: "Compare regions" };

/** Screen 6 — comparison (?variable=&a=&b=&start=&end=). */
export default function ComparePage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore", href: "/explore" }, { label: "Compare regions" }]} />
      <PageTitle title="Compare nearby regions" subtitle="Same product, period, units and aggregation for both regions." />
      <WorkspaceLayout sidebar={<PlaceholderPanel title="Geographic context" milestone={5} minHeight="min-h-80" />}>
        <PlaceholderPanel title="Time series · same product, period and units" milestone={5} minHeight="min-h-96" />
        <div className="grid gap-6 md:grid-cols-3">
          <PlaceholderPanel title="Difference in trend" milestone={5} minHeight="min-h-40" />
          <PlaceholderPanel title="Significance" milestone={5} minHeight="min-h-40" />
          <PlaceholderPanel title="Coverage" milestone={5} minHeight="min-h-40" />
        </div>
      </WorkspaceLayout>
    </>
  );
}
