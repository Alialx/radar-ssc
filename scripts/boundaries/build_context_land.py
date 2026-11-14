"""
Build the neighbouring-country land layer drawn under the Malaysian states, so
the map needs no third-party tile server.

Source: Natural Earth 1:50m Admin 0 countries (public domain), from the
nvkelso/natural-earth-vector repository. Malaysia itself is excluded (the
state layer covers it). Polygons are clipped to the map window, simplified and
rounded. Display only.

Standard library only:
    python scripts/boundaries/build_context_land.py [path/to/ne_50m_admin_0_countries.geojson]
"""

from __future__ import annotations

import json
import sys
import urllib.request
from datetime import date
from pathlib import Path

from build_regions import douglas_peucker, polygons_of, ring_area

SOURCE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson"
)
OUTPUT = Path(__file__).resolve().parents[2] / "data" / "regions" / "context-land.geo.json"

COUNTRIES = {"THA": "Thailand", "IDN": "Indonesia", "BRN": "Brunei", "SGP": "Singapore", "PHL": "Philippines", "VNM": "Vietnam", "KHM": "Cambodia"}
WINDOW = (94.0, -7.0, 124.0, 13.0)  # min lon, min lat, max lon, max lat
TOLERANCE_DEG = 0.02
MIN_RING_AREA_DEG2 = 0.002
DECIMALS = 3


def clip_ring(ring: list, window: tuple) -> list:
    """Sutherland–Hodgman clip of one ring to an axis-aligned rectangle."""
    min_x, min_y, max_x, max_y = window
    edges = [
        (lambda p: p[0] >= min_x, lambda a, b: _cross_x(a, b, min_x)),
        (lambda p: p[0] <= max_x, lambda a, b: _cross_x(a, b, max_x)),
        (lambda p: p[1] >= min_y, lambda a, b: _cross_y(a, b, min_y)),
        (lambda p: p[1] <= max_y, lambda a, b: _cross_y(a, b, max_y)),
    ]
    points = ring[:-1] if ring and ring[0] == ring[-1] else ring
    for inside, intersect in edges:
        if not points:
            break
        out = []
        prev = points[-1]
        for cur in points:
            if inside(cur):
                if not inside(prev):
                    out.append(intersect(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(intersect(prev, cur))
            prev = cur
        points = out
    return points + points[:1] if points else []


def _cross_x(a, b, x):
    t = (x - a[0]) / (b[0] - a[0])
    return [x, a[1] + t * (b[1] - a[1])]


def _cross_y(a, b, y):
    t = (y - a[1]) / (b[1] - a[1])
    return [a[0] + t * (b[0] - a[0]), y]


def simplify(ring: list) -> list | None:
    clipped = clip_ring(ring, WINDOW)
    if len(clipped) < 4 or ring_area(clipped) < MIN_RING_AREA_DEG2:
        return None
    out = [[round(x, DECIMALS), round(y, DECIMALS)] for x, y in douglas_peucker(clipped, TOLERANCE_DEG)]
    if out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else None


def build(source: dict) -> dict:
    features = []
    for feature in source["features"]:
        code = feature["properties"].get("ADM0_A3")
        if code not in COUNTRIES:
            continue
        polygons = []
        for polygon in polygons_of(feature["geometry"]):
            outer = simplify(polygon[0])
            if outer is not None:
                polygons.append([outer])
        if polygons:
            features.append({
                "type": "Feature",
                "properties": {"code": code, "name": COUNTRIES[code]},
                "geometry": {"type": "MultiPolygon", "coordinates": polygons},
            })
    return {
        "type": "FeatureCollection",
        "provenance": {
            "source": "Natural Earth 1:50m Admin 0 countries",
            "sourceUrl": SOURCE_URL,
            "licence": "Public domain (Natural Earth)",
            "attribution": "Made with Natural Earth",
            "accessedAt": date.today().isoformat(),
            "processing": f"Clipped to {WINDOW}, Douglas-Peucker {TOLERANCE_DEG}°, {DECIMALS} decimals. Display only.",
        },
        "features": features,
    }


def main() -> None:
    if len(sys.argv) > 1:
        source = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    else:
        with urllib.request.urlopen(SOURCE_URL, timeout=180) as response:
            source = json.load(response)
    result = build(source)
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size / 1024:.0f} KB, {len(result['features'])} countries)")


if __name__ == "__main__":
    main()
