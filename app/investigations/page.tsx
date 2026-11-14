import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InvestigationList, type InvestigationItem } from "@/components/account/InvestigationList";
import { PageTitle } from "@/components/layout/PageTitle";
import { getCurrentUser } from "@/lib/auth/user";
import { getRegion, getVariable } from "@/lib/catalogue";
import { listMyInvestigations } from "@/lib/investigations/data";
import { analysisPath, validateInvestigationState } from "@/lib/investigations/schema";
import { isAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "My investigations" };

export default function InvestigationsPage() {
  return (
    <>
      <PageTitle title="My investigations" subtitle="Saved analyses. Opening one recomputes it from the current data." />
      <Suspense fallback={<p className="text-muted">Loading your investigations…</p>}>
        <Investigations />
      </Suspense>
    </>
  );
}

async function Investigations() {
  if (!isAuthConfigured()) return <p className="text-muted">Accounts are not set up on this deployment.</p>;
  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="text-muted">
        <Link href="/sign-in?next=/investigations" className="font-medium text-selected underline underline-offset-2">
          Sign in
        </Link>{" "}
        to see your saved investigations.
      </p>
    );
  }

  let saved;
  try {
    saved = await listMyInvestigations();
  } catch {
    return <p className="text-muted">Saved investigations are unavailable right now. Please try again later.</p>;
  }
  const items: InvestigationItem[] = saved.map((s) => {
    const checked = validateInvestigationState({ variableId: s.variableId, regionId: s.regionId, from: s.period.start, to: s.period.end });
    return {
      shareId: s.shareId,
      title: s.title,
      href: analysisPath(s),
      variableLabel: getVariable(s.variableId)?.label ?? s.variableId,
      regionName: getRegion(s.regionId)?.name ?? s.regionId,
      period: s.period,
      createdAt: s.createdAt,
      unavailable: checked.ok ? undefined : checked.reason,
    };
  });
  return <InvestigationList items={items} />;
}
