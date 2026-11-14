"use client";

/**
 * Step 2 client view: dropdown, map and selection card share one selection and
 * one highlight. Continue goes to the period step (step 3). ?region= preselects
 * a state and ?from=&to= is carried forward, so going back keeps the choices.
 * The agent cursor rests by the dropdown, then glides to the
 * chosen state (decorative; hidden below 640 px; static under reduced motion).
 */
import { useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { AgentCursor } from "@/components/discover/AgentCursor";
import { StepNav } from "@/components/layout/StepNav";
import type { Aim } from "@/lib/discover/cycle";
import { parsePeriod } from "@/lib/explore/period";
import type { RegionEntry } from "@/lib/explore/regionEntries";
import { periodStepUrl, regionStepUrl, variableStepUrl } from "@/lib/explore/urls";
import { MalaysiaMap } from "./MalaysiaMap";
import { RegionDropdown } from "./RegionDropdown";
import { RegionSelectionCard } from "./RegionSelectionCard";

function aimText(region: RegionEntry): string {
  const years = region.recordMonths ? Math.floor(region.recordMonths / 12) : undefined;
  return years ? `${region.name} · ${years} years of data ready` : `${region.name} selected`;
}

const START_AIM: Aim = { target: { kind: "cta" }, tooltip: "Pick a state to start" };

export function RegionStepView({ heading, variableId, regions }: { heading: ReactNode; variableId: string; regions: RegionEntry[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reduced = useReducedMotion() ?? false;
  const [selectedId, setSelectedId] = useState<string | undefined>(() => {
    const id = searchParams.get("region");
    return regions.find((r) => r.id === id && r.selectable)?.id;
  });
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [aim, setAim] = useState<Aim>(() => {
    const region = regions.find((r) => r.id === selectedId);
    return region ? { target: { kind: "map-region" }, tooltip: aimText(region) } : START_AIM;
  });
  const [clicks, setClicks] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const targets = useRef(new Map<string, Element>());
  const selected = regions.find((r) => r.id === selectedId);
  // A period carried from a later step, kept only if it fits the chosen state's record.
  const carried = selected?.validPeriod ? parsePeriod(searchParams.get("from"), searchParams.get("to"), selected.validPeriod) : null;

  const select = (id: string) => {
    const region = regions.find((r) => r.id === id);
    if (!region?.selectable) return;
    setSelectedId(id);
    window.history.replaceState(null, "", regionStepUrl(variableId, { regionId: id, period: carried }));
    setAim({ target: { kind: "map-region" }, tooltip: aimText(region) });
    setClicks((c) => c + 1);
  };

  const register = useCallback(
    (key: string) => (el: Element | null) => {
      if (el) targets.current.set(key, el);
      else targets.current.delete(key);
    },
    [],
  );
  // After a zoom change, point at the selected state if it is in view; otherwise rest by the dropdown.
  const reaim = useCallback(() => {
    const region = regions.find((r) => r.id === selectedId);
    const path = targets.current.get("map-region");
    const map = path?.closest(".radar-svg-map")?.getBoundingClientRect();
    if (!region || !path || !map) return;
    const r = path.getBoundingClientRect();
    const visible = r.right > map.left + 20 && r.left < map.right - 20 && r.bottom > map.top + 20 && r.top < map.bottom - 20;
    setAim(
      visible
        ? { target: { kind: "map-region" }, tooltip: aimText(region) }
        : { target: { kind: "cta" }, tooltip: `${region.name} is outside this view` },
    );
  }, [regions, selectedId]);

  const triggerRef = useCallback((el: HTMLButtonElement | null) => register("cta")(el), [register]);
  const selectedPathRef = useCallback((el: SVGPathElement | null) => register("map-region")(el), [register]);

  return (
    <>
      <StepNav current={2} backHref={variableStepUrl({ variableId, regionId: selectedId, period: carried })} backLabel="Back" />
      {heading}
      <div ref={containerRef} className="relative flex w-full flex-col items-center gap-6 pb-48 md:gap-8 md:pb-0">
        <div className="w-full max-w-md">
          <RegionDropdown regions={regions} selectedId={selectedId} onSelect={select} onHighlight={setHighlightId} triggerRef={triggerRef} />
        </div>

        <MalaysiaMap
          regions={regions}
          variableId={variableId}
          selectedId={selectedId}
          highlightId={highlightId}
          onSelect={select}
          onSelectedElement={selectedPathRef}
          onViewChange={reaim}
          className="aspect-[5/6] w-full sm:aspect-[1000/420]"
        />

        {selected && (
          <RegionSelectionCard region={selected} onContinue={() => router.push(periodStepUrl(variableId, selected.id, carried))} onPickNeighbour={select} />
        )}

        <AgentCursor aim={aim} clicks={clicks} reduced={reduced} containerRef={containerRef} targets={targets} />
      </div>
    </>
  );
}
