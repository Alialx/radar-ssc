"""
Build the display geometry for Malaysian states (ADM1) used by the region map.

Source: geoBoundaries gbOpen MYS ADM1 (boundaryID MYS-ADM1-15666254), pinned to
release commit 9469f09. Licence: Open Data Commons Open Database License 1.0
(data from OpenStreetMap contributors). The output is a derived database and
is therefore also ODbL 1.0, with attribution shown in the app.

This file is for drawing only (Douglas-Peucker simplified, rounded to ~100 m).
Regional aggregation of NASA grids (Milestone 2) must use the full-resolution
boundaries, not this output.

Standard library only:
    python scripts/boundaries/build_regions.py [path/to/downloaded.geojson]
Without a path the pinned file is downloaded.
"""

from __future__ import annotations

import json
import math
import sys
import urllib.request
from datetime import date
from pathlib import Path

SOURCE_URL = (
    "https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/MYS/ADM1/"
    "geoBoundaries-MYS-ADM1_simplified.geojson"
)
SOURCE_PAGE = "https://www.geoboundaries.org/api/current/gbOpen/MYS/ADM1/"
OUTPUT = Path(__file__).resolve().parents[2] / "data" / "regions" / "malaysia-adm1.geo.json"

TOLERANCE_DEG = 0.01  # Douglas-Peucker tolerance (~1 km): ample for a state map
MIN_RING_AREA_DEG2 = 0.0004  # drop islets smaller than ~5 km² (Labuan, Putrajaya, KL are far larger)
DECIMALS = 3

# Display names and slugs. geoBoundaries uses "Malacca"; Radar uses the official "Melaka".
NAMES = {
    "MY-01": "Johor", "MY-02": "Kedah", "MY-03": "Kelantan", "MY-04": "Melaka",
    "MY-05": "Negeri Sembilan", "MY-06": "Pahang", "MY-07": "Penang", "MY-08": "Perak",
    "MY-09": "Perlis", "MY-10": "Selangor", "MY-11": "Terengganu", "MY-12": "Sabah",
    "MY-13": "Sarawak", "MY-14": "Kuala Lumpur", "MY-15": "Labuan", "MY-16": "Putrajaya",
}
BORNEO = {"MY-12", "MY-13", "MY-15"}


def slug(name: str) -> str:
    return name.lower().replace(" ", "-")


def perpendicular_distance(p, a, b) -> float:
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(x - x1, y - y1)
    return abs(dy * x - dx * y + x2 * y1 - y2 * x1) / math.hypot(dx, dy)


def douglas_peucker(points: list, tolerance: float) -> list:
    """Iterative Douglas-Peucker; keeps the first and last point."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        best, index = 0.0, -1
        for i in range(start + 1, end):
            d = perpendicular_distance(points[i], points[start], points[end])
            if d > best:
                best, index = d, i
        if best > tolerance and index > 0:
            keep[index] = True
            stack.extend([(start, index), (index, end)])
    return [p for p, k in zip(points, keep) if k]


def ring_area(ring: list) -> float:
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:]))) / 2


def simplify_ring(ring: list) -> list | None:
    if ring_area(ring) < MIN_RING_AREA_DEG2:
        return None
    out = douglas_peucker(ring, TOLERANCE_DEG)
    out = [[round(x, DECIMALS), round(y, DECIMALS)] for x, y in out]
    if out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else None


def polygons_of(geometry: dict) -> list:
    return geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]


def build(source: dict) -> dict:
    features = []
    for feature in source["features"]:
        iso = feature["properties"]["shapeISO"]
        polygons = []
        for polygon in polygons_of(feature["geometry"]):
            outer = simplify_ring(polygon[0])
            if outer is None:
                continue
            holes = [h for h in (simplify_ring(r) for r in polygon[1:]) if h is not None]
            polygons.append([outer, *holes])
        if not polygons:
            raise ValueError(f"{iso}: every ring was dropped; lower MIN_RING_AREA_DEG2")
        name = NAMES[iso]
        features.append({
            "type": "Feature",
            "properties": {
                "id": slug(name),
                "name": name,
                "iso": iso,
                "landmass": "borneo" if iso in BORNEO else "peninsular",
                "sourceShapeId": feature["properties"]["shapeID"],
            },
            "geometry": {"type": "MultiPolygon", "coordinates": polygons},
        })
    features.sort(key=lambda f: f["properties"]["name"])
    return {
        "type": "FeatureCollection",
        "provenance": {
            "source": "geoBoundaries gbOpen MYS ADM1 (MYS-ADM1-15666254), simplified release file",
            "sourceUrl": SOURCE_URL,
            "sourcePage": SOURCE_PAGE,
            "licence": "ODbL-1.0",
            "attribution": "Boundaries: geoBoundaries (gbOpen), data © OpenStreetMap contributors, ODbL 1.0",
            "boundaryYearRepresented": "2017",
            "accessedAt": date.today().isoformat(),
            "processing": f"Douglas-Peucker {TOLERANCE_DEG}°, islets < {MIN_RING_AREA_DEG2} deg² dropped, "
                          f"{DECIMALS} decimals. Display only — not for aggregation.",
        },
        "features": features,
    }


def main() -> None:
    if len(sys.argv) > 1:
        source = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    else:
        with urllib.request.urlopen(SOURCE_URL, timeout=120) as response:
            source = json.load(response)
    result = build(source)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size / 1024:.0f} KB, {len(result['features'])} regions)")


if __name__ == "__main__":
    main()
