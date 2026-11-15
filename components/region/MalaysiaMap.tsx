"use client";

/**
 * Clean SVG map of Malaysia for the region step (d3-geo, no tiles). States come
 * from geoBoundaries ADM1 (ODbL), neighbouring land from Natural Earth (public
 * domain); both are the simplified display files already in data/regions/.
 * Zoom pills animate the SVG viewBox. Every state path is focusable, with an
 * aria-label; the region dropdown is the full accessible alternative.
 * `mode="context"` is the analysis sidebar: it opens on the selected state's
 * landmass, tints only the neighbours with data, and the caller shows
 * ContextMapLegend below it.
 */
import { geoArea, geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import contextLandGeoJson from "@/data/regions/context-land.geo.json";
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import type { Readiness } from "@/lib/evidence/schema";
import type { Landmass, RegionEntry } from "@/lib/explore/regionEntries";
import { MAP_LABELS } from "@/lib/map/labels";
import { variableColor } from "@/components/variable/variableColors";

type Scope = "all" | Landmass;
type ViewBox = [number, number, number, number];

const W = 1000;
const H = 420;
/** Frame of the "All" view: Malaysia plus a little sea and neighbouring land (clockwise ring, as d3-geo expects). */
const FRAME: Feature = {
  type: "Feature",
  properties: {},
  geometry: { type: "Polygon", coordinates: [[[98.6, -0.2], [98.6, 8.0], [120.4, 8.0], [120.4, -0.2], [98.6, -0.2]]] },
};

/**
 * d3-geo works on the sphere and treats a counter-clockwise ring as "everything
 * except this shape". GeoJSON (RFC 7946) rings are counter-clockwise, so flip
 * any polygon whose spherical area is more than a hemisphere.
 */
function rewind<F extends Feature<Geometry, unknown>>(feature: F): F {
  const g = feature.geometry;
  const fix = (rings: number[][][]) => {
    const polygon = { type: "Polygon", coordinates: rings } as GeoPermissibleObjects;
    return geoArea(polygon) > 2 * Math.PI ? rings.map((ring) => [...ring].reverse()) : rings;
  };
  if (g.type === "Polygon") return { ...feature, geometry: { ...g, coordinates: fix(g.coordinates as number[][][]) } };
  if (g.type === "MultiPolygon") return { ...feature, geometry: { ...g, coordinates: (g.coordinates as number[][][][]).map(fix) } };
  return feature;
}
const EASE = [0.22, 1, 0.36, 1] as const;

interface StateProps {
  id: string;
  name: string;
  landmass: Landmass;
}

const states = (regionsGeoJson as unknown as FeatureCollection<Geometry, StateProps>).features.map(rewind);
const neighbours = (contextLandGeoJson as unknown as FeatureCollection<Geometry, { name: string }>).features.map(rewind);

const READINESS_TEXT: Record<Readiness, string> = { ready: "Ready", limited: "Limited coverage", coming_soon: "Coming soon" };
const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "peninsular", label: "Peninsular" },
  { id: "borneo", label: "Borneo" },
];

const SMALL_QUERY = "(max-width: 767px)";
function subscribeSmall(onChange: () => void) {
  const mq = window.matchMedia(SMALL_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function isSmall() {
  return window.matchMedia(SMALL_QUERY).matches;
}

export interface MalaysiaMapProps {
  regions: RegionEntry[];
  variableId: string;
  selectedId?: string;
  /** Highlighted from outside (e.g. the dropdown's active row). */
  highlightId?: string | null;
  onSelect: (id: string) => void;
  /** Receives the selected state's path, so the agent cursor can find it. */
  onSelectedElement?: (element: SVGPathElement | null) => void;
  /** Called after a zoom-pill view change has finished animating. */
  onViewChange?: () => void;
  /** "pick" (region step, default) or "context" (analysis sidebar). */
  mode?: "pick" | "context";
  /** Context mode: neighbouring states with data, drawn in the light tint. */
  neighbourIds?: string[];
  /** Comparison: the second region, filled and labelled like the selected one. */
  compareId?: string;
  /** Overrides the selected / compared fills (comparison uses the series colours). */
  fills?: { selected: string; compare: string };
  className?: string;
}

export function MalaysiaMap({
  regions,
  variableId,
  selectedId,
  highlightId,
  onSelect,
  onSelectedElement,
  onViewChange,
  mode = "pick",
  neighbourIds = [],
  compareId,
  fills,
  className = "",
}: MalaysiaMapProps) {
  const reduced = useReducedMotion() ?? false;
  const color = variableColor(variableId);
  const byId = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);

  // Geometry: one projection fitted to the frame; paths and bounds computed once.
  const geo = useMemo(() => {
    const projection = geoMercator().fitExtent([[0, 0], [W, H]], FRAME as GeoPermissibleObjects);
    // Rounded output: Node and browsers differ in the last float digits, which
    // would otherwise make server and client SVG attributes mismatch.
    const path = geoPath(projection).digits(2);
    const round = (v: number) => Math.round(v * 100) / 100;
    const stateShapes = states.map((f) => ({ id: f.properties.id, landmass: f.properties.landmass, d: path(f) ?? "", bounds: path.bounds(f) }));
    const landShapes = neighbours.map((f, i) => ({ key: `${f.properties.name}-${i}`, d: path(f) ?? "" }));
    const viewFor = (scope: Scope): ViewBox => {
      if (scope === "all") return [0, 0, W, H];
      const picked = stateShapes.filter((s) => s.landmass === scope);
      const x0 = Math.min(...picked.map((s) => s.bounds[0][0]));
      const y0 = Math.min(...picked.map((s) => s.bounds[0][1]));
      const x1 = Math.max(...picked.map((s) => s.bounds[1][0]));
      const y1 = Math.max(...picked.map((s) => s.bounds[1][1]));
      const pad = Math.max(x1 - x0, y1 - y0) * 0.12;
      return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(round) as ViewBox;
    };
    const labels = MAP_LABELS.filter((l) => l.kind !== "city").map((l) => {
      const [x, y] = projection([l.lon, l.lat]) ?? [0, 0];
      return { ...l, x: round(x), y: round(y) };
    });
    return { stateShapes, landShapes, viewFor, labels };
  }, []);

  // Small screens start on the Peninsula (most states, readable at phone width)
  // until the user picks a view.
  const small = useSyncExternalStore(subscribeSmall, isSmall, () => false);
  const [picked, setScope] = useState<Scope | null>(null);
  const selectedLandmass = byId.get(selectedId ?? "")?.landmass;
  const compareLandmass = compareId ? byId.get(compareId)?.landmass : undefined;
  const contextScope: Scope | undefined =
    mode !== "context" ? undefined : compareLandmass && compareLandmass !== selectedLandmass ? "all" : selectedLandmass;
  const scope: Scope = picked ?? contextScope ?? (small ? "peninsular" : "all");
  const target = useMemo(() => geo.viewFor(scope), [geo, scope]);

  // viewBox: animated by writing the attribute directly (no React render per frame).
  const svgRef = useRef<SVGSVGElement>(null);
  const current = useRef<ViewBox>([0, 0, W, H]);
  const viewChanged = useRef(onViewChange);
  useEffect(() => {
    viewChanged.current = onViewChange;
  });
  useEffect(() => {
    const to = target;
    const from = current.current;
    const apply = (vb: ViewBox) => {
      current.current = vb;
      svgRef.current?.setAttribute("viewBox", vb.join(" "));
    };
    if (reduced) {
      apply(to);
      viewChanged.current?.();
      return;
    }
    const controls = animate(0, 1, {
      duration: 0.5,
      ease: EASE,
      onUpdate: (t) => apply(from.map((v, i) => v + (to[i] - v) * t) as ViewBox),
      onComplete: () => viewChanged.current?.(),
    });
    return () => controls.stop();
  }, [target, reduced]);

  // Tooltip: follows the pointer, or sits above a keyboard-focused state.
  const wrapRef = useRef<HTMLDivElement>(null);
  // Rendered size of the map, so text can keep a steady size on any screen.
  const [box, setBox] = useState<{ w: number; h: number }>({ w: W, h: H });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width || W, h: entry.contentRect.height || H }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [clickedSoon, setClickedSoon] = useState<string | null>(null);
  /** State showing a keyboard focus ring (not set by mouse clicks). */
  const [ringId, setRingId] = useState<string | null>(null);
  const placeAt = (id: string, clientX: number, clientY: number) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (box) setHover({ id, x: clientX - box.left, y: clientY - box.top });
  };
  const placeOver = (id: string, element: Element) => {
    const r = element.getBoundingClientRect();
    placeAt(id, r.left + r.width / 2, r.top + r.height * 0.35);
  };

  const choose = (id: string, element?: Element) => {
    const region = byId.get(id);
    if (!region) return;
    if (region.selectable) {
      setClickedSoon(null);
      setHover(null);
      onSelect(id);
    } else {
      setClickedSoon(id);
      if (element) placeOver(id, element);
    }
  };

  const selectedRef = useCallback((el: SVGPathElement | null) => onSelectedElement?.(el), [onSelectedElement]);

  const active = hover?.id ?? highlightId ?? null;
  const fillFor = (r: RegionEntry | undefined, id: string): { fill: string; fillOpacity: number } => {
    if (id === selectedId) return { fill: fills?.selected ?? color.fill, fillOpacity: 1 };
    if (id === compareId) return { fill: fills?.compare ?? "var(--color-compare)", fillOpacity: 1 };
    if (!r || r.readiness === "coming_soon") return { fill: "var(--color-wash)", fillOpacity: 1 };
    if (id === active) return { fill: color.fill, fillOpacity: 0.4 };
    if (mode === "context") return { fill: neighbourIds.includes(id) && r.selectable ? color.tint : "var(--color-surface)", fillOpacity: 1 };
    if (r.readiness === "ready") return { fill: color.tint, fillOpacity: 1 };
    return { fill: "var(--color-surface)", fillOpacity: 1 }; // limited
  };

  // Text keeps a steady on-screen size: divide by the screen pixels per viewBox
  // unit (with "meet", the tighter of the two axes sets the scale).
  const pxPerUnit = Math.min(box.w / target[2], box.h / target[3]);
  const font = (px: number) => px / pxPerUnit;
  const labelZoom = scope === "all" ? 0 : 7; // detail labels (Brunei, Singapore, minor seas) only when zoomed in
  const labelledShapes = geo.stateShapes.filter((s) => (s.id === selectedId || s.id === compareId) && byId.get(s.id));
  const tooltipRegion = hover ? byId.get(hover.id) : undefined;
  const hasSoon = regions.some((r) => r.readiness === "coming_soon");
  const hasLimited = regions.some((r) => r.readiness === "limited");

  return (
    <div ref={wrapRef} className={`relative overflow-hidden rounded-[28px] bg-sea ${className}`} onPointerLeave={() => setHover(null)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="radar-svg-map block size-full"
        role="group"
        aria-label="Map of Malaysian states. Use the state list above for the same choices."
      >
        <rect x={-5 * W} y={-5 * H} width={11 * W} height={11 * H} style={{ fill: "var(--color-sea)" }} />
        <g aria-hidden="true">
          {geo.landShapes.map((l) => (
            <path key={l.key} d={l.d} style={{ fill: "var(--color-canvas)", stroke: "var(--color-line-strong)" }} strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
          ))}
        </g>

        <g>
          {geo.stateShapes.map((s) => {
            const r = byId.get(s.id);
            const { fill, fillOpacity } = fillFor(r, s.id);
            const selected = s.id === selectedId;
            const compared = s.id === compareId;
            const label = r
              ? `${r.name}, ${READINESS_TEXT[r.readiness]}${r.selectable ? "" : `: ${r.reason ?? "not available"}`}${selected ? ", selected" : compared ? ", compared" : ""}`
              : s.id;
            return (
              <path
                key={s.id}
                ref={selected ? selectedRef : undefined}
                d={s.d}
                className={`region ${r?.selectable ? "cursor-pointer" : "cursor-help"}`}
                style={{
                  fill,
                  fillOpacity,
                  outline: "none", // the stroke below is the focus indicator
                  stroke: s.id === ringId ? "var(--color-ink)" : selected || compared ? fill : "var(--color-line-strong)",
                }}
                strokeWidth={s.id === ringId ? 2.5 : selected || compared ? 1.5 : 0.8}
                strokeDasharray={mode === "pick" && r?.readiness === "limited" && !selected ? "3 2" : undefined}
                vectorEffect="non-scaling-stroke"
                tabIndex={0}
                role="button"
                aria-label={label}
                aria-pressed={r?.selectable ? selected : undefined}
                aria-disabled={r?.selectable ? undefined : true}
                onPointerMove={(e: PointerEvent) => placeAt(s.id, e.clientX, e.clientY)}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) {
                    setRingId(s.id);
                    placeOver(s.id, e.currentTarget);
                  }
                }}
                onBlur={() => {
                  setRingId(null);
                  setHover(null);
                }}
                onClick={(e) => choose(s.id, e.currentTarget)}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose(s.id, e.currentTarget);
                  }
                }}
              />
            );
          })}
        </g>

        <g aria-hidden="true" style={{ pointerEvents: "none" }}>
          {geo.labels.filter((l) => l.minZoom <= labelZoom).map((l) => (
            <text
              key={`${l.text}-${l.lat}`}
              x={l.x}
              y={l.y}
              textAnchor="middle"
              style={{ fill: "var(--color-subtle)", fontSize: font(l.kind === "country" ? 11 : 12), letterSpacing: l.kind === "country" ? "0.12em" : undefined, fontStyle: l.kind === "sea" ? "italic" : undefined }}
            >
              {l.text}
            </text>
          ))}
        </g>

        <AnimatePresence>
          {labelledShapes.map((shape) => (
            <motion.g
              key={shape.id}
              aria-hidden="true"
              initial={reduced ? false : { opacity: 0, y: font(6) }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 26 }}
              style={{ pointerEvents: "none" }}
            >
              <text
                x={(shape.bounds[0][0] + shape.bounds[1][0]) / 2}
                y={shape.bounds[0][1] - font(8)}
                textAnchor="middle"
                style={{ fill: "var(--color-ink)", fontSize: font(15), fontWeight: 700, paintOrder: "stroke", stroke: "var(--color-surface)", strokeWidth: font(4) }}
              >
                {byId.get(shape.id)!.name}
              </text>
            </motion.g>
          ))}
        </AnimatePresence>
      </svg>

      {/* Zoom pills */}
      <div role="group" aria-label="Map view" className="absolute left-4 top-4 flex gap-1 rounded-full bg-surface/90 p-1 shadow-sm backdrop-blur">
        {SCOPES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={scope === s.id}
            onClick={() => setScope(s.id)}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${scope === s.id ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Tooltip */}
      <AnimatePresence>
        {hover && tooltipRegion && (
          <motion.div
            key="tooltip"
            aria-hidden="true"
            initial={reduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-xl border border-line bg-surface px-3 py-2 text-left text-xs shadow-lg"
            style={{ left: hover.x, top: hover.y }}
          >
            <span className="flex items-center gap-1.5 font-medium text-ink">
              <Image src={tooltipRegion.emojiSrc} alt="" width={16} height={16} unoptimized className="size-4" />
              {tooltipRegion.name}
              <span className="font-normal text-muted">· {READINESS_TEXT[tooltipRegion.readiness]}</span>
            </span>
            {(!tooltipRegion.selectable || clickedSoon === tooltipRegion.id || tooltipRegion.readiness === "limited") && tooltipRegion.reason && (
              <span className="mt-1 block text-muted">{tooltipRegion.reason}</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend: text labels, never colour alone (context mode: ContextMapLegend, below the map) */}
      {mode === "pick" && (
        <ul className="absolute bottom-8 right-3 flex sm:bottom-3 sm:right-4 flex-wrap items-center gap-x-3 gap-y-1 rounded-full bg-surface/85 px-3 py-1.5 text-[11px] text-muted backdrop-blur">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: color.fill }} />
            Selected
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm border border-line-strong" style={{ background: color.tint }} />
            Ready
          </li>
          {hasLimited && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm border border-dashed border-subtle bg-surface" />
              Limited
            </li>
          )}
          {hasSoon && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm border border-line-strong bg-wash" />
              Coming soon
            </li>
          )}
        </ul>
      )}

      <p className="absolute bottom-2.5 left-3 text-[10px] text-muted sm:bottom-3 sm:left-4">
        States: <a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">geoBoundaries</a> (ODbL) ·
        Land: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">Natural Earth</a>
      </p>
    </div>
  );
}

/** Legend for the analysis sidebar map (text labels, never colour alone). */
export function ContextMapLegend({ variableId, selectedName, hasNeighbours, hasSoon }: { variableId: string; selectedName: string; hasNeighbours: boolean; hasSoon: boolean }) {
  const color = variableColor(variableId);
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: color.fill }} />
        {selectedName} (selected)
      </li>
      {hasNeighbours && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm border border-line-strong" style={{ background: color.tint }} />
          Neighbour with data
        </li>
      )}
      {hasSoon && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm border border-line-strong bg-wash" />
          Coming soon
        </li>
      )}
    </ul>
  );
}
