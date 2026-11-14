import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";

export const metadata: Metadata = { title: "Trend explorer" };

/** Screen 5 — trend explorer (?start=&end=). */
export default function TrendExplorerPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore", href: "/explore" }, { label: "Region" }, { label: "Trend" }]} />
      <PageTitle
        title="Explore trends"
        subtitle="Time series, trend rate and significance for the selected region and period."
      />
      <WorkspaceLayout
        sidebar={
          <>
            <PlaceholderPanel title="Geographic context" milestone={3} minHeight="min-h-80" />
            <PlaceholderPanel title="Suggested comparisons" milestone={4} />
          </>
        }
      >
        <PlaceholderPanel title="Monthly time series" milestone={3} minHeight="min-h-96" />
        <div className="grid gap-6 md:grid-cols-3">
          <PlaceholderPanel title="Rate of change" milestone={3} minHeight="min-h-40" />
          <PlaceholderPanel title="Significance" milestone={3} minHeight="min-h-40" />
          <PlaceholderPanel title="Coverage" milestone={3} minHeight="min-h-40" />
        </div>
        <PlaceholderPanel title="Radar reading" milestone={4} minHeight="min-h-32" />
        <PlaceholderPanel title="Sources & methods" milestone={3} minHeight="min-h-24" />
      </WorkspaceLayout>
    </>
  );
}
