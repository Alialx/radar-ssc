import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageTitle } from "@/components/layout/PageTitle";
import { PlaceholderPanel } from "@/components/layout/PlaceholderPanel";

export const metadata: Metadata = { title: "Configure analysis" };

/** Screen 4 — period and coverage check. */
export default function SetupPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Explore", href: "/explore" }, { label: "Region" }, { label: "Period" }]} />
      <PageTitle title="Configure analysis" subtitle="The period is limited to the actual coverage of the product." />
      <div className="grid gap-6 md:grid-cols-2">
        <PlaceholderPanel title="Period" milestone={3} />
        <PlaceholderPanel title="Coverage check" milestone={3} />
      </div>
    </>
  );
}
