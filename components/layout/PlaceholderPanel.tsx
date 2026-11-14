import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";

/** Marks a screen region that is not built yet. Shows no data of any kind. */
export function PlaceholderPanel({
  title,
  milestone,
  children,
  minHeight = "min-h-48",
}: {
  title: string;
  milestone: number;
  children?: ReactNode;
  minHeight?: string;
}) {
  return (
    <Card className={`flex flex-col ${minHeight}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <span className="rounded-full bg-wash px-2.5 py-1 text-xs text-muted">Not built yet · Milestone {milestone}</span>
      </div>
      <div className="mt-4 flex flex-1 items-center justify-center rounded-[var(--radius-control)] border border-dashed border-line-strong p-6 text-center text-sm text-muted">
        {children ?? "Shell placeholder — no data loaded."}
      </div>
    </Card>
  );
}
