import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getRegion, getVariable } from "@/lib/catalogue";
import { formatPeriod } from "@/lib/explore/period";
import { getSharedInvestigation } from "@/lib/investigations/data";
import { analysisPath, validateInvestigationState } from "@/lib/investigations/schema";

export const metadata: Metadata = { title: "Shared investigation", robots: { index: false } };

/** Public share link. Shows what was shared, then opens it as a normal (recomputed) analysis. No sign-in needed. */
export default function SharedInvestigationPage({ params }: PageProps<"/i/[shareId]">) {
  return (
    <div className="mx-auto max-w-xl py-8 sm:py-14">
      <Suspense fallback={<p className="text-muted">Loading shared investigation…</p>}>
        <Shared params={params} />
      </Suspense>
    </div>
  );
}

async function Shared({ params }: Pick<PageProps<"/i/[shareId]">, "params">) {
  const { shareId } = await params;
  let shared;
  try {
    shared = await getSharedInvestigation(shareId);
  } catch {
    return (
      <Card>
        <h1 className="text-2xl font-bold">Couldn&apos;t load this link</h1>
        <p className="mt-2 text-muted">Saved investigations are unavailable right now. Please try again later.</p>
        <ButtonLink href="/explore" className="mt-6">
          Explore as a guest
        </ButtonLink>
      </Card>
    );
  }
  if (!shared) {
    return (
      <Card>
        <h1 className="text-2xl font-bold">Link not found</h1>
        <p className="mt-2 text-muted">This investigation was deleted, or the link is incomplete.</p>
        <ButtonLink href="/explore" className="mt-6">
          Start exploring
        </ButtonLink>
      </Card>
    );
  }

  const checked = validateInvestigationState({
    variableId: shared.variableId,
    regionId: shared.regionId,
    compareRegionId: shared.compareRegionId,
    from: shared.period.start,
    to: shared.period.end,
  });
  const regions = [shared.regionId, shared.compareRegionId].filter((id): id is string => Boolean(id)).map((id) => getRegion(id)?.name ?? id);
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wider text-selected">{shared.compareRegionId ? "Shared comparison" : "Shared investigation"}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{shared.title}</h1>
      <p className="mt-2 text-muted">
        {getVariable(shared.variableId)?.label ?? shared.variableId} · {regions.join(" vs ")} ·{" "}
        <span className="font-mono">{formatPeriod(shared.period)}</span>
      </p>
      <p className="mt-4 text-sm text-muted">
        Results are recomputed from the current data when you open it, so they always match Radar&apos;s published method.
      </p>
      {checked.ok ? (
        <ButtonLink href={analysisPath(checked.state)} className="mt-6">
          {shared.compareRegionId ? "Open comparison" : "Open investigation"}
        </ButtonLink>
      ) : (
        <p className="mt-6 text-sm">
          This investigation can no longer be opened: {checked.reason}{" "}
          <Link href="/explore" className="text-selected underline underline-offset-2">
            Explore instead
          </Link>
        </p>
      )}
    </Card>
  );
}
