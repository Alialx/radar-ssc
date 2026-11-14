import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";

export const metadata: Metadata = { title: "Choose a region" };

/** Screen 2 — region selection (?variable= for the variable-first path). */
export default function ExplorePage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore" }]} />
      <PageTitle
        title="Choose a region to investigate"
        subtitle="Available choices depend on the selected variable and verified data coverage."
      />
      <WorkspaceLayout sidebar={<PlaceholderPanel title="Geographic context" milestone={3} minHeight="min-h-96" />}>
        <PlaceholderPanel title="Regions" milestone={3} minHeight="min-h-96">
          Global / Malaysia tabs, search, country cards and the region list will appear here, driven by the verified
          catalogue.
        </PlaceholderPanel>
      </WorkspaceLayout>
    </>
  );
}
