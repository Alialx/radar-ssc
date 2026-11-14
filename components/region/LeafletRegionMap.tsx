"use client";

/**
 * Leaflet map of Malaysian states. Loaded client-only (Leaflet needs `window`)
 * through RegionMap. Self-hosted layers only — no tile server or API key:
 * tinted water (container background), neighbouring countries from Natural
 * Earth, Malaysian states from geoBoundaries, and text labels for countries,
 * seas and cities (orientation only). State shapes are SVG paths,
 * keyboard-focusable when selectable.
 */
import "leaflet/dist/leaflet.css";
import L, { type GeoJSON as GeoJSONLayer, type Layer, type PathOptions } from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { GeoJSON, MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import contextLandGeoJson from "@/data/regions/context-land.geo.json";
import regionsGeoJson from "@/data/regions/malaysia-adm1.geo.json";
import type { Readiness } from "@/lib/evidence/schema";
import { MAP_LABELS } from "@/lib/map/labels";
import type { MapFocus, RegionMapProps } from "./RegionMap";

interface RegionProperties {
  id: string;
  name: string;
  landmass: "peninsular" | "borneo";
}

const regions = regionsGeoJson as unknown as FeatureCollection<Geometry, RegionProperties>;
const contextLand = contextLandGeoJson as unknown as FeatureCollection;

const ATTRIBUTION =
  'States: <a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">geoBoundaries</a>, © OpenStreetMap contributors (ODbL) · Land: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>';

const MAX_BOUNDS = L.latLngBounds([-7, 94], [13, 124]);

const STATUS_TEXT: Record<Readiness, string> = {
  ready: "Ready",
  limited: "Limited coverage",
  coming_soon: "Coming soon",
};

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function featuresFor(focus: MapFocus) {
  return regions.features.filter((f) => {
    if (focus.kind === "region") return f.properties.id === focus.id;
    if (focus.kind === "all") return true;
    return f.properties.landmass === focus.kind;
  });
}

function FitToFocus({ focus, padding }: { focus: MapFocus; padding: number }) {
  const map = useMap();
  const key = focus.kind === "region" ? `region:${focus.id}` : focus.kind;
  useEffect(() => {
    const bounds = L.geoJSON({ type: "FeatureCollection", features: featuresFor(focus) } as FeatureCollection).getBounds();
    map.fitBounds(bounds, { padding: [padding, padding], animate: !prefersReducedMotion(), maxZoom: 8.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the focus target changes
  }, [map, key, padding]);
  return null;
}

/** Country, sea and city labels; each appears from its own zoom level. */
function Labels({ extra }: { extra: { text: string; lat: number; lon: number; tone: "selected" | "neighbor" }[] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const icon = (html: string) => L.divIcon({ className: "radar-map-label", html, iconSize: [0, 0] });
  return (
    <>
      {MAP_LABELS.filter((l) => zoom >= l.minZoom).map((l) => (
        <Marker
          key={`${l.text}-${l.lat}`}
          position={[l.lat, l.lon]}
          interactive={false}
          keyboard={false}
          icon={icon(l.kind === "city" ? `<span class="label-city"><i></i>${l.text}</span>` : `<span class="label-${l.kind}">${l.text}</span>`)}
        />
      ))}
      {extra.map((l) => (
        <Marker
          key={`state-${l.text}`}
          position={[l.lat, l.lon]}
          interactive={false}
          keyboard={false}
          icon={icon(`<span class="label-state label-state-${l.tone}">${l.text}</span>`)}
        />
      ))}
    </>
  );
}

export default function LeafletRegionMap({
  statuses,
  selectedId,
  highlightIds = [],
  secondaryId,
  onSelect,
  focus,
  padding = 24,
  label,
}: RegionMapProps) {
  const layerRef = useRef<GeoJSONLayer | null>(null);
  const onSelectRef = useRef(onSelect);
  const statusesRef = useRef(statuses);
  useEffect(() => {
    onSelectRef.current = onSelect;
    statusesRef.current = statuses;
  });

  const highlights = useMemo(() => new Set(highlightIds), [highlightIds]);

  const styleFor = useMemo(() => {
    return (feature?: Feature<Geometry, RegionProperties>): PathOptions => {
      const id = feature?.properties.id ?? "";
      const status = statuses[id] ?? "coming_soon";
      const base: PathOptions = { className: "radar-region", weight: 1, color: token("line-strong"), fillColor: token("surface"), fillOpacity: 1 };
      if (id === selectedId) return { ...base, color: token("selected"), weight: 2, fillColor: token("selected"), fillOpacity: 0.85 };
      if (id === secondaryId) return { ...base, color: token("compare"), weight: 2, fillColor: token("compare"), fillOpacity: 0.75 };
      if (highlights.has(id) && status !== "coming_soon") {
        return { ...base, color: token("selected"), weight: 1.25, fillColor: token("neighbor"), fillOpacity: 0.7 };
      }
      if (status === "ready") return { ...base, color: token("selected"), weight: 1.5 };
      if (status === "limited") return { ...base, color: token("warn"), weight: 1.5, dashArray: "4 3" };
      return base;
    };
  }, [statuses, selectedId, secondaryId, highlights]);

  // Restyle in place when selection changes (react-leaflet does not re-run `style`).
  useEffect(() => {
    layerRef.current?.setStyle(styleFor as L.StyleFunction);
  }, [styleFor]);

  // Permanent labels for the selected / comparison / neighbouring states.
  const stateLabels = useMemo(() => {
    const wanted = new Map<string, "selected" | "neighbor">();
    if (selectedId) wanted.set(selectedId, "selected");
    if (secondaryId) wanted.set(secondaryId, "selected");
    highlightIds.forEach((id) => wanted.has(id) || wanted.set(id, "neighbor"));
    return regions.features
      .filter((f) => wanted.has(f.properties.id))
      .map((f) => {
        const center = L.geoJSON(f).getBounds().getCenter();
        return { text: f.properties.name, lat: center.lat, lon: center.lng, tone: wanted.get(f.properties.id)! };
      });
  }, [selectedId, secondaryId, highlightIds]);

  const onEachFeature = (feature: Feature<Geometry, RegionProperties>, layer: Layer) => {
    const { id, name } = feature.properties;
    const selectable = () => (statusesRef.current[id] ?? "coming_soon") !== "coming_soon" && Boolean(onSelectRef.current);
    const status = statuses[id] ?? "coming_soon";
    layer.bindTooltip(`${name} · ${STATUS_TEXT[status]}`, { sticky: true, direction: "top", opacity: 0.95 });
    layer.on("click", () => {
      if (selectable()) onSelectRef.current?.(id);
    });
    layer.on("add", () => {
      const element = (layer as L.Path).getElement();
      if (!element) return;
      element.setAttribute("aria-label", `${name}, ${STATUS_TEXT[status]}`);
      if (selectable()) {
        element.setAttribute("tabindex", "0");
        element.setAttribute("role", "button");
        element.addEventListener("keydown", (event) => {
          const key = (event as KeyboardEvent).key;
          if (key === "Enter" || key === " ") {
            event.preventDefault();
            onSelectRef.current?.(id);
          }
        });
      } else {
        element.setAttribute("aria-disabled", "true");
        element.classList.add("radar-region-disabled");
      }
    });
  };

  return (
    <div role="region" aria-label={label} className="h-full overflow-hidden rounded-[var(--radius-control)]">
      <MapContainer
        className="radar-map h-full w-full"
        center={[4.2, 108]}
        zoom={5}
        minZoom={4}
        maxZoom={10}
        zoomSnap={0.25}
        zoomDelta={0.5}
        maxBounds={MAX_BOUNDS}
        maxBoundsViscosity={0.8}
        scrollWheelZoom={false}
        attributionControl
      >
        <GeoJSON data={contextLand} interactive={false} style={() => ({ color: token("line-strong"), weight: 0.75, fillColor: token("wash"), fillOpacity: 1 })} attribution={ATTRIBUTION} />
        <GeoJSON ref={layerRef} data={regions} style={styleFor as L.StyleFunction} onEachFeature={onEachFeature} />
        <Labels extra={stateLabels} />
        <FitToFocus focus={focus} padding={padding} />
      </MapContainer>
    </div>
  );
}
