"use client";

/**
 * Selected-state summary with the Continue button. The card slides up once;
 * changing the selection crossfades only its content. Below 768 px it is a
 * sticky bottom sheet. All values come from the catalogue (RegionEntry).
 */
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import type { RegionEntry } from "@/lib/explore/regionEntries";

export function RegionSelectionCard({
  region,
  onContinue,
  onPickNeighbour,
}: {
  region: RegionEntry;
  onContinue: () => void;
  onPickNeighbour: (id: string) => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const years = region.validPeriod ? `${region.validPeriod.start.slice(0, 4)}–${region.validPeriod.end.slice(0, 4)}` : "—";
  const fullYears = region.recordMonths ? Math.floor(region.recordMonths / 12) : undefined;
  const neighbours = region.neighbors.filter((n) => n.selectable);

  return (
    <motion.section
      aria-label="Selected state"
      aria-live="polite"
      initial={reduced ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-8px_24px_rgb(16_24_40/0.08)] md:static md:mx-auto md:w-full md:max-w-2xl md:rounded-[28px] md:border md:px-6 md:py-5 md:shadow-[var(--shadow-card)]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={region.id}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="flex flex-col items-center gap-4 text-center md:flex-row md:text-left"
        >
          <div className="flex min-w-0 flex-1 flex-col items-center gap-2 md:items-start">
            <div className="flex items-center gap-2.5">
              <Image src={region.emojiSrc} alt="" width={32} height={32} unoptimized className="size-8" />
              <h2 className="text-xl font-bold">{region.name}</h2>
              <ReadinessBadge readiness={region.readiness} />
              {region.suggested && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white">Suggested</span>}
            </div>
            <dl className="hidden flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted sm:flex md:justify-start">
              {region.subtitle && (
                <div>
                  <dt className="sr-only">Area</dt>
                  <dd>{region.subtitle}</dd>
                </div>
              )}
              <div>
                <dt className="sr-only">Size in {region.cellWord}</dt>
                <dd>
                  <span className="font-mono text-ink">{region.gridCellCount?.toLocaleString("en") ?? "—"}</span> {region.cellWord}
                </dd>
              </div>
              <div>
                <dt className="sr-only">Record</dt>
                <dd>
                  <span className="font-mono text-ink">{years}</span>
                  {fullYears !== undefined && <> · {fullYears} years</>}
                </dd>
              </div>
            </dl>
            {region.readiness === "limited" && region.reason && <p className="text-xs text-muted">{region.reason}</p>}
            {neighbours.length > 0 && (
              <p className="hidden flex-wrap items-center justify-center gap-1.5 text-xs text-muted sm:flex md:justify-start">
                Compare later with
                {neighbours.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onPickNeighbour(n.id)}
                    className="rounded-full border border-line-strong px-2 py-0.5 text-ink transition-colors hover:border-ink/40"
                  >
                    {n.name}
                  </button>
                ))}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 md:w-auto"
          >
            Continue with {region.name}
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </motion.div>
      </AnimatePresence>
    </motion.section>
  );
}
