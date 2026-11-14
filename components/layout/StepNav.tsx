import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { StepIndicator } from "./StepIndicator";

/**
 * Shared header for the four journey steps: a quiet "← Back" link on the left
 * and the centred step indicator, whose completed steps link back with the
 * selections kept in the URL.
 */
export function StepNav({
  current,
  backHref,
  backLabel = "Back",
  hrefs,
  className = "mb-8",
}: {
  current: 1 | 2 | 3 | 4;
  backHref: string;
  backLabel?: string;
  hrefs?: Partial<Record<1 | 2 | 3, string>>;
  className?: string;
}) {
  return (
    <div className={`grid w-full grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto_1fr] ${className}`}>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 justify-self-start rounded-full px-2 py-1 text-sm text-muted transition-colors hover:bg-wash hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </Link>
      <StepIndicator current={current} align="center" className="" hrefs={hrefs} />
    </div>
  );
}
