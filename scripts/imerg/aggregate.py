"""
Aggregate IMERG V07 monthly precipitation to Malaysian states (CLAUDE.md section 6).

  - Weight of each 0.1° cell = fraction of the cell inside the state polygon
    (full-resolution geoBoundaries ADM1) × cos(latitude).
  - A month is valid when ≥ 80% of the state's weighted area has data;
    otherwise it is recorded as missing (null), never filled.
  - Source units mm/hr (mean rate) → mm/month: rate × 24 × days in month.
  - Readiness: Ready if the state covers ≥ 20 cells' worth of area (sum of
    overlap fractions, so coastal slivers don't count as whole cells) and
    ≥ 90% of months are valid; otherwise Limited.

Writes data/series/imerg-monthly/<region>.json and data/catalogue.json.

    .venv/Scripts/python scripts/imerg/aggregate.py            # all states (Sarawak first)
    .venv/Scripts/python scripts/imerg/aggregate.py sarawak    # one state, no catalogue
"""

from __future__ import annotations

import calendar
import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import shape

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "boundaries"))
sys.path.insert(0, str(Path(__file__).parents[1] / "catalogue"))
from build_regions import NAMES, slug  # noqa: E402
from common import ROOT  # noqa: E402
from import_series import write_series_index as write_index  # noqa: E402

WINDOW_DIR = ROOT / "data" / "raw" / "imerg-window"
BOUNDARIES = ROOT / "data" / "raw" / "boundaries" / "geoBoundaries-MYS-ADM1.geojson"
SERIES_DIR = ROOT / "data" / "series" / "imerg-monthly"
CATALOGUE = ROOT / "data" / "catalogue.json"
SERIES_INDEX = ROOT / "lib" / "catalogue" / "series.generated.ts"
FIXTURE = ROOT / "data" / "fixtures" / "catalogue.malaysia.fixture.json"

CELL = 0.1
VALID_AREA = 0.80
READY_MIN_CELLS = 20
READY_MIN_VALID = 0.90
FIRST = "sarawak"

PRODUCT = {
    "id": "imerg-monthly",
    "provider": "NASA GES DISC",
    "name": "GPM IMERG Final Precipitation L3 1 month 0.1 degree x 0.1 degree V07 (GPM_3IMERGM)",
    "collection": "GPM_3IMERGM",
    "version": "07",
    "sourceUrl": "https://disc.gsfc.nasa.gov/datasets/GPM_3IMERGM_07/summary",
    "doi": "10.5067/GPM/IMERG/3B-MONTH/07",
    "measurementType": "satellite_estimate",
    "spatialResolution": "0.1°",
    "cadence": "monthly",
    "sourceUnits": "mm/hr",
    "displayUnits": "mm/month",
    "unitConversion": "mean rate (mm/hr) × 24 × days in the month",
    "caveats": [
        "Satellite estimates have lower skill in coastal zones and complex terrain.",
        "The record spans the TRMM era (1998–2014) and the GPM era (2014 onward); changes in the satellite constellation can affect multi-year comparisons.",
        "The monthly Final product is adjusted with rain-gauge analyses, whose density varies by place and year.",
    ],
    "citationId": "imerg-monthly",
}


def load_months() -> tuple[list[str], np.ndarray, np.ndarray, np.ndarray]:
    files = sorted(WINDOW_DIR.glob("????-??.npz"))
    if not files:
        raise SystemExit("No extracted months; run download.py first.")
    months, cubes, lon, lat = [], [], None, None
    for f in files:
        with np.load(f) as z:
            if lon is None:
                lon, lat = z["lon"], z["lat"]
            elif not (np.array_equal(lon, z["lon"]) and np.array_equal(lat, z["lat"])):
                raise ValueError(f"{f.name}: grid differs from the first month")
            if str(z["version"]) != PRODUCT["version"]:
                raise ValueError(f"{f.name}: version {z['version']} (do not splice versions)")
            cubes.append(z["precipitation"])
            months.append(f.stem)
    expected = month_range(months[0], months[-1])
    if months != expected:
        missing = sorted(set(expected) - set(months))
        raise SystemExit(f"Gaps in downloaded months (rerun download.py): {missing[:12]}")
    return months, np.stack(cubes), lon, lat


def month_range(start: str, end: str) -> list[str]:
    y, m = int(start[:4]), int(start[5:])
    out = []
    while f"{y:04d}-{m:02d}" <= end:
        out.append(f"{y:04d}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def cell_fractions(polygon, lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """Fraction of each (lon, lat) cell inside the polygon."""
    frac = np.zeros((lon.size, lat.size))
    minx, miny, maxx, maxy = polygon.bounds
    li = np.where((lon + CELL / 2 > minx) & (lon - CELL / 2 < maxx))[0]
    lj = np.where((lat + CELL / 2 > miny) & (lat - CELL / 2 < maxy))[0]
    if li.size == 0 or lj.size == 0:
        return frac
    gi, gj = np.meshgrid(li, lj, indexing="ij")
    boxes = shapely.box(lon[gi] - CELL / 2, lat[gj] - CELL / 2, lon[gi] + CELL / 2, lat[gj] + CELL / 2)
    shapely.prepare(polygon)
    hit = shapely.intersects(polygon, boxes)
    areas = np.zeros(boxes.shape)
    areas[hit] = shapely.area(shapely.intersection(boxes[hit], polygon)) / (CELL * CELL)
    frac[np.ix_(li, lj)] = np.clip(areas, 0, 1)
    return frac


def aggregate_region(region_id: str, polygon, months, cube, lon, lat) -> dict:
    frac = cell_fractions(polygon, lon, lat)
    weights = frac * np.cos(np.deg2rad(lat))[None, :]
    total = weights.sum()
    if total <= 0:
        raise ValueError(f"{region_id}: no grid cells overlap the polygon")
    cells = int((frac > 0).sum())
    effective = float(frac.sum())
    series = []
    for k, month in enumerate(months):
        p = cube[k]
        valid = ~np.isnan(p)
        valid_fraction = float(weights[valid].sum() / total)
        if valid_fraction >= VALID_AREA:
            rate = float((weights * np.where(valid, p, 0)).sum() / weights[valid].sum())
            hours = 24 * calendar.monthrange(int(month[:4]), int(month[5:]))[1]
            value = round(rate * hours, 1)
        else:
            value = None
        series.append({"date": month, "value": value, "validFraction": round(valid_fraction, 3)})
    valid_months = sum(1 for s in series if s["value"] is not None)
    valid_share = valid_months / len(series)
    ready = effective >= READY_MIN_CELLS and valid_share >= READY_MIN_VALID
    reasons = []
    if effective < READY_MIN_CELLS:
        reasons.append(
            f"Covers about {effective:.1f} grid cells' worth of area (Ready needs at least {READY_MIN_CELLS}), "
            "so much of each 0.1° cell lies outside the state"
        )
    if valid_share < READY_MIN_VALID:
        reasons.append(f"Only {valid_share:.0%} of months are valid (Ready needs at least {READY_MIN_VALID:.0%})")
    return {
        "regionId": region_id,
        "variableId": "precipitation",
        "productId": PRODUCT["id"],
        "version": PRODUCT["version"],
        "units": PRODUCT["displayUnits"],
        "sourceUnits": PRODUCT["sourceUnits"],
        "unitConversion": PRODUCT["unitConversion"],
        "aggregationMethod": "Area-weighted mean of 0.1° cells (fraction of cell inside the state × cos latitude)",
        "validMonthRule": f"valid when at least {VALID_AREA:.0%} of the weighted area has data",
        "gridCellCount": cells,
        "effectiveCellCount": round(effective, 1),
        "validMonthFraction": round(valid_share, 4),
        "readiness": "ready" if ready else "limited",
        "reason": None if ready else "; ".join(reasons) + ".",
        "period": {"start": months[0], "end": months[-1]},
        "series": series,
        "provenance": {
            "collection": PRODUCT["collection"],
            "version": PRODUCT["version"],
            "doi": PRODUCT["doi"],
            "sourceUrl": PRODUCT["sourceUrl"],
            "months": len(months),
            "boundaries": "geoBoundaries gbOpen MYS ADM1 (MYS-ADM1-15666254), full resolution, ODbL 1.0",
            "generatedAt": date.today().isoformat(),
            "script": "scripts/imerg/aggregate.py",
        },
    }


def load_polygons() -> dict:
    geo = json.loads(BOUNDARIES.read_text(encoding="utf-8"))
    return {slug(NAMES[f["properties"]["shapeISO"]]): shape(f["geometry"]) for f in geo["features"]}


def write_catalogue(results: list[dict], months: list[str]) -> None:
    base = json.loads(FIXTURE.read_text(encoding="utf-8"))
    order = {r["id"]: i for i, r in enumerate(base["regions"])}
    readiness = []
    for r in sorted(results, key=lambda r: order[r["regionId"]]):
        entry = {
            "regionId": r["regionId"],
            "variableId": "precipitation",
            "productId": PRODUCT["id"],
            "readiness": r["readiness"],
            "gridCellCount": r["gridCellCount"],
            "validMonthFraction": r["validMonthFraction"],
            "validPeriod": r["period"],
            "seriesPath": f"series/imerg-monthly/{r['regionId']}.json",
        }
        if r["reason"]:
            entry["reason"] = r["reason"]
        readiness.append(entry)
    # Keep other products (e.g. haze, added by scripts/catalogue/import_series.py).
    existing = json.loads(CATALOGUE.read_text(encoding="utf-8")) if CATALOGUE.exists() else base
    others = lambda items, key, value: [i for i in items if i.get(key) != value]  # noqa: E731
    product = {**PRODUCT, "accessedAt": date.today().isoformat(), "recordStart": months[0], "recordEnd": months[-1]}
    catalogue = {
        "_note": "Generated by scripts/imerg/aggregate.py from NASA GPM_3IMERGM V07. Do not edit by hand.",
        "dataVersion": f"imerg-v07-{months[-1]}",
        "isFixture": False,
        "products": [product, *others(existing["products"], "id", PRODUCT["id"])],
        "variables": existing["variables"],
        "countries": base["countries"],
        "regions": base["regions"],
        "readiness": readiness + others(existing["readiness"], "variableId", "precipitation"),
        "citations": [
            {
                "id": "imerg-monthly",
                "label": "Huffman, G.J. et al. GPM IMERG Final Precipitation L3 1 month 0.1° V07 (GPM_3IMERGM). NASA GES DISC.",
                "url": f"https://doi.org/{PRODUCT['doi']}",
            },
            next(c for c in base["citations"] if c["id"] == "geoboundaries-mys-adm1"),
            *[c for c in existing["citations"] if c["id"] not in ("imerg-monthly", "geoboundaries-mys-adm1")],
        ],
    }
    CATALOGUE.write_text(json.dumps(catalogue, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {CATALOGUE.relative_to(ROOT)}")
    write_index(catalogue["readiness"], SERIES_INDEX)


def main() -> None:
    only = sys.argv[1] if len(sys.argv) > 1 else None
    months, cube, lon, lat = load_months()
    print(f"{len(months)} months {months[0]}..{months[-1]}, window {cube.shape[1]}x{cube.shape[2]} cells")
    polygons = load_polygons()
    ids = [only] if only else [FIRST] + sorted(i for i in polygons if i != FIRST)
    SERIES_DIR.mkdir(parents=True, exist_ok=True)
    results = []
    for region_id in ids:
        r = aggregate_region(region_id, polygons[region_id], months, cube, lon, lat)
        (SERIES_DIR / f"{region_id}.json").write_text(json.dumps(r, separators=(",", ":"), ensure_ascii=False), encoding="utf-8", newline="\n")
        values = [s["value"] for s in r["series"] if s["value"] is not None]
        annual = np.mean(values) * 12 if values else float("nan")
        print(f"  {region_id:16s} cells={r['gridCellCount']:5d} eff={r['effectiveCellCount']:7.1f} "
              f"valid={r['validMonthFraction']:.1%} mean~{annual:6.0f} mm/yr  {r['readiness']}")
        results.append(r)
    if not only:
        write_catalogue(results, months)


if __name__ == "__main__":
    main()
