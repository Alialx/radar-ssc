import type { Metadata } from "next";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";

export const metadata: Metadata = { title: "Methods and provenance" };

/** Renders docs/methods.md and data provenance for judges. */
export default function MethodsPage() {
  return (
    <>
      <PageTitle title="Methods and provenance" subtitle="How Radar computes trends, and where every number comes from." />
      <PlaceholderPanel title="Methods" milestone={3} minHeight="min-h-64">
        The statistics method, thresholds, assumptions, limitations and data provenance will be published here.
      </PlaceholderPanel>
    </>
  );
}
