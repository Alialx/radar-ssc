import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { variableColor } from "@/components/variable/variableColors";
import type { InvestigationSummary } from "@/lib/investigations/summary";

/**
 * One investigation as a card: title, variable, state, period and the verdict
 * recomputed from the data. Shared by My investigations and the Community page.
 */
export function InvestigationCard({
  summary,
  title,
  meta,
  actions,
  badge,
}: {
  summary: InvestigationSummary;
  title: ReactNode;
  /** e.g. "Saved 14 Nov 2026". */
  meta: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  const color = variableColor(summary.variableId);
  return (
    <article className="flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 text-left shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm">
          <span className="rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ background: color.tint, color: color.fill }}>
            {summary.variableLabel}
          </span>
          <span className="flex flex-wrap items-center gap-1.5 text-muted">
            <Image src={summary.emojiSrc} alt="" width={16} height={16} unoptimized className="size-4" />
            {summary.regionName}
            {summary.compare && (
              <>
                <span className="text-xs">vs</span>
                <Image src={summary.compare.emojiSrc} alt="" width={16} height={16} unoptimized className="size-4" />
                {summary.compare.regionName}
              </>
            )}
          </span>
        </p>
        {badge}
      </div>

      <h3 className="mt-3 font-medium leading-snug">{title}</h3>
      <p className="mt-1 font-mono text-xs text-muted">
        {summary.periodLabel}
        {summary.compare && <span className="ml-2 font-sans">· comparison</span>}
      </p>

      <div className="mt-4 flex-1">
        {summary.verdict ? (
          <p className="text-sm">
            <span aria-hidden="true" className="mr-1.5 font-mono text-xs text-muted">
              {summary.verdict.direction === "up" ? "▲" : summary.verdict.direction === "down" ? "▼" : "◆"}
            </span>
            <span className="font-medium">{summary.verdict.label}</span>
            {summary.verdict.rate && <span className="ml-1.5 font-mono text-xs text-muted">{summary.verdict.rate}</span>}
          </p>
        ) : (
          <p className="text-sm text-muted">Can no longer be opened: {summary.unavailable}</p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <p className="text-xs text-muted">{meta}</p>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {summary.href && (
            <Link href={summary.href} className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white">
              Open <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/** Placeholder card while a list loads (motion-safe pulse). */
export function InvestigationCardSkeleton() {
  return (
    <div aria-hidden="true" className="h-56 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="h-5 w-40 rounded-full bg-wash motion-safe:animate-pulse" />
      <div className="mt-4 h-4 w-3/4 rounded-full bg-wash motion-safe:animate-pulse" />
      <div className="mt-2 h-3 w-1/2 rounded-full bg-wash motion-safe:animate-pulse" />
      <div className="mt-8 h-4 w-2/3 rounded-full bg-wash motion-safe:animate-pulse" />
    </div>
  );
}

export function CardGridSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-label={label} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <InvestigationCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Centred message for empty, error and signed-out states. */
export function ListMessage({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      <div className="mt-2 text-sm text-muted">{children}</div>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function formatSavedDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
