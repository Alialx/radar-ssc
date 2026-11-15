"use client";

import { ArrowRight, ChevronDown, ExternalLink, X } from "lucide-react";
import { motion, type Variants } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ReadinessBadge } from "@/components/ui/ReadinessBadge";
import type { CatalogueProduct } from "@/lib/evidence/schema";
import { formatMonth } from "@/lib/explore/period";
import type { VariableEntry } from "@/lib/explore/variableEntries";
import { variableColor } from "./variableColors";
import { VariableIcon } from "./variableIcons";

const MEASUREMENT: Record<CatalogueProduct["measurementType"], string> = {
  satellite_estimate: "Satellite estimate",
  model: "Model output",
  reanalysis: "Reanalysis",
};

const list: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: 0.22, staggerChildren: 0.05 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 6 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } },
};
const itemReduced: Variants = { hidden: { opacity: 0 }, shown: { opacity: 1, transition: { duration: 0.15 } } };

/**
 * The selected card pulled out of the folder. Shares the card's layoutId so it
 * grows from the card (a plain fade under reduced motion). Focus moves to the
 * heading on open; the folder returns focus to the card on close.
 */
export function VariableDetailPanel({
  entry,
  id,
  reduced,
  onClose,
}: {
  entry: VariableEntry;
  id: string;
  reduced: boolean;
  onClose: () => void;
}) {
  const color = variableColor(entry.id);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <motion.section
      id={id}
      aria-labelledby={`${id}-heading`}
      layoutId={reduced ? undefined : `variable-${entry.id}`}
      initial={reduced ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={reduced ? { opacity: 0 } : undefined}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      style={{ borderRadius: 24 }}
      className="relative z-30 mx-auto w-full max-w-2xl overflow-hidden border border-line bg-surface text-center shadow-[0_30px_60px_-24px_rgb(16_24_40/0.35)]"
    >
      <motion.div
        layout="position"
        className="relative flex flex-col items-center px-8 pb-6 pt-8"
        style={{ backgroundColor: entry.selectable ? color.fill : color.tint, color: entry.selectable ? "#FFFFFF" : "#000000" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${entry.label} details and put the card back`}
          className={`absolute right-4 top-4 flex size-9 items-center justify-center rounded-full transition-colors ${
            entry.selectable ? "bg-white/15 hover:bg-white/25" : "bg-white/70 hover:bg-white"
          }`}
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.2} />
        </button>
        <span className={`flex size-12 items-center justify-center rounded-2xl ${entry.selectable ? "bg-white/15" : "bg-white/70"}`}>
          <VariableIcon id={entry.id} />
        </span>
        <h2 ref={headingRef} id={`${id}-heading`} tabIndex={-1} className="mt-3 text-2xl font-bold outline-offset-4">
          {entry.label}
        </h2>
        <div className="mt-2">
          <ReadinessBadge readiness={entry.readiness} />
        </div>
        {entry.description && <p className="mt-3 max-w-md text-sm opacity-95">{entry.description}</p>}
      </motion.div>
      <VariableDetails entry={entry} reduced={reduced} className="px-6 pb-8 pt-6 sm:px-10" />
    </motion.section>
  );
}

/** Product details, caveats, citations and the next step. Shared with the mobile accordion. */
export function VariableDetails({ entry, reduced, className = "" }: { entry: VariableEntry; reduced: boolean; className?: string }) {
  const { product } = entry;
  const fade = reduced ? itemReduced : item;

  return (
    <motion.div variants={list} initial="hidden" animate="shown" className={`flex flex-col items-center gap-6 text-center ${className}`}>
      {product && entry.selectable ? (
        <>
          <motion.dl variants={fade} className="grid w-full grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
            <Detail term="Product" value={`${product.collection} V${product.version}`} href={product.sourceUrl} mono />
            <Detail term="Provider" value={product.provider} />
            <Detail term="Measurement" value={MEASUREMENT[product.measurementType]} />
            <Detail term="Units" value={product.displayUnits} mono />
            <Detail term="Cadence" value={capitalise(product.cadence)} />
            <Detail term="Resolution" value={product.spatialResolution} mono />
            <Detail term="Record" value={`${formatMonth(product.recordStart)} – ${formatMonth(product.recordEnd)}`} mono />
            <Detail term="Regions" value={regionsText(entry)} mono />
            <Detail term="Source units" value={product.sourceUnits} mono />
          </motion.dl>

          {product.caveats.length > 0 && (
            <motion.div variants={fade} className="w-full border-t border-line pt-5">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted">Key caveats</h3>
              <ul className="mx-auto mt-3 max-w-lg space-y-2 text-sm">
                {product.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </motion.div>
          )}

          <motion.details variants={fade} className="group w-full border-t border-line pt-5">
            <summary className="cursor-pointer list-none rounded-sm text-xs font-medium uppercase tracking-wider text-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-selected [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                Citations
                <ChevronDown className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </span>
            </summary>
            <ul className="mx-auto mt-3 max-w-lg space-y-3 text-sm">
              <li>
                <p className="font-medium">{entry.citations[0]?.label ?? product.name}</p>
                <p className="mt-1 text-muted">
                  Version <span className="font-mono text-[13px] text-ink">{product.version}</span>
                  {product.doi && (
                    <>
                      {" · DOI "}
                      <a href={`https://doi.org/${product.doi}`} className="font-mono text-[13px] text-selected underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
                        {product.doi}
                      </a>
                    </>
                  )}
                </p>
              </li>
            </ul>
          </motion.details>

          {entry.suggestedQuestion && (
            <motion.p variants={fade} className="text-sm text-muted">
              Try asking: <span className="text-ink">“{entry.suggestedQuestion}”</span>
            </motion.p>
          )}

          <motion.div variants={fade}>
            <Link
              href={entry.href}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-transform hover:-translate-y-0.5"
            >
              Choose a region <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </motion.div>
        </>
      ) : (
        <>
          <motion.div variants={fade} className="w-full">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted">Planned product</h3>
            <p className="mx-auto mt-2 max-w-md text-sm">{entry.reason ?? "No product has been chosen yet."}</p>
          </motion.div>
          <motion.div variants={fade} className="w-full border-t border-line pt-5">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted">Not yet verified</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Product version, units, record dates and regional coverage have not been checked against the source, so Radar shows no
              data or citations for this variable yet.
            </p>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

function Detail({ term, value, mono, href }: { term: string; value: string; mono?: boolean; href?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{term}</dt>
      <dd className={`mt-0.5 ${mono ? "font-mono text-[13px]" : ""}`}>
        {href ? (
          <a href={href} className="text-selected underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-selected" target="_blank" rel="noreferrer">
            {value}
            <ExternalLink className="ml-1 inline-block size-3 align-super" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : value}
      </dd>
    </div>
  );
}

function regionsText(entry: VariableEntry): string {
  const { ready, limited } = entry.regions;
  return limited > 0 ? `${ready} Ready · ${limited} Limited` : `${ready} Ready`;
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
