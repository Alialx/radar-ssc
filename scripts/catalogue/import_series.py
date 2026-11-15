"""
Import a processed monthly series product (made outside this repo, e.g. the
Colab notebook) into data/catalogue.json and lib/catalogue/series.generated.ts.

    python scripts/catalogue/import_series.py maiac-aod-monthly

Reads data/series/<productId>/<region>.json, checks every file against the
contract in lib/catalogue/seriesFile.ts (plus the 80% valid-area rule) and
fails loudly instead of fixing anything. Values are never edited here.
Rerunning is safe: entries for the product are replaced, others are kept.
Stdlib only.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOGUE = ROOT / "data" / "catalogue.json"
SERIES_INDEX = ROOT / "lib" / "catalogue" / "series.generated.ts"
YM = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")

# Product metadata: the catalogue's CatalogueProductSchema fields that do not
# depend on the data. recordStart / recordEnd / accessedAt come from the files.
PRODUCTS = {
    "maiac-aod-monthly": {
        "variableId": "haze",
        # Months are never dropped for low spatial coverage (decided 2026-11-15); coverage is kept as validFraction.
        "minValidFraction": None,
        "product": {
            "id": "maiac-aod-monthly",
            "provider": "NASA LP DAAC",
            "name": "MODIS/Terra+Aqua Land Aerosol Optical Depth Daily L2G Global 1km SIN Grid V061 (MCD19A2, MAIAC)",
            "collection": "MCD19A2",
            "version": "6.1",
            "sourceUrl": "https://lpdaac.usgs.gov/products/mcd19a2v061/",
            "doi": "10.5067/MODIS/MCD19A2.061",
            "measurementType": "satellite_estimate",
            "spatialResolution": "1 km",
            "cadence": "monthly",
            "sourceUnits": "unitless (scaled integer, scale factor 0.001)",
            "displayUnits": "AOD",
            "unitConversion": "value × 0.001; monthly mean of clear-sky, best-quality 550 nm retrievals per pixel",
            "aggregationMethod": "Mean of qualifying 1 km MAIAC retrievals over the state's pixels",
            "validMonthRule": "No month is removed for low coverage. Each month records the share of the state's pixels with a retrieval; months under 80% are flagged, not dropped.",
            "caveats": [
                "Aerosol optical depth (AOD) measures aerosol loading in the whole atmospheric column, not ground-level PM2.5 or the air people breathe.",
                "Cloud cover and retrieval gaps mean many months are sampled from only part of the state, or on few days; low-coverage months may not represent the whole state and should be interpreted cautiously.",
                "NASA notes an AOD dip in MAIAC data for January–May 2022 (a product caveat, not corrected here).",
                "Thick smoke can be screened out as cloud, so the haziest days may be under-represented.",
                "Terra (from 2000) and Aqua (from mid-2002) are combined; the number of overpasses changes over the record.",
            ],
            "citationId": "maiac-aod-monthly",
        },
        "citation": {
            "id": "maiac-aod-monthly",
            "label": "Lyapustin, A. & Wang, Y. MCD19A2 MODIS/Terra+Aqua Land Aerosol Optical Depth Daily L2G Global 1km SIN Grid V061. NASA LP DAAC.",
            "url": "https://doi.org/10.5067/MODIS/MCD19A2.061",
        },
    },
}

VALID_AREA = 0.80


class ImportError_(Exception):
    pass


def months_between(start: str, end: str) -> list[str]:
    y, m = map(int, start.split("-"))
    out = []
    while f"{y:04d}-{m:02d}" <= end:
        out.append(f"{y:04d}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def check_file(doc: dict, product_id: str, variable_id: str, region_ids: set[str], name: str, min_valid: float | None = VALID_AREA) -> None:
    def fail(msg: str) -> None:
        raise ImportError_(f"{name}: {msg}")

    for key in ("regionId", "variableId", "productId", "version", "units", "sourceUnits", "gridCellCount", "period", "series", "readiness"):
        if key not in doc:
            fail(f"missing '{key}'")
    if doc["regionId"] not in region_ids:
        fail(f"unknown regionId '{doc['regionId']}'")
    if doc["regionId"] + ".json" != name:
        fail("file name does not match regionId")
    if doc["variableId"] != variable_id or doc["productId"] != product_id:
        fail(f"expected {variable_id}/{product_id}, got {doc['variableId']}/{doc['productId']}")
    if not isinstance(doc["gridCellCount"], int) or doc["gridCellCount"] <= 0:
        fail("gridCellCount must be a positive integer")
    if doc["readiness"] not in ("ready", "limited"):
        fail("readiness must be ready or limited")
    if doc["readiness"] == "limited" and not doc.get("reason"):
        fail("a limited region needs a reason")
    start, end = doc["period"]["start"], doc["period"]["end"]
    if not (YM.match(start) and YM.match(end)):
        fail("period must be YYYY-MM")
    dates = [p["date"] for p in doc["series"]]
    if dates != months_between(start, end):
        fail("series must list every month of the period once, in order")
    for p in doc["series"]:
        v, f = p.get("value"), p.get("validFraction")
        if v is not None and not isinstance(v, (int, float)):
            fail(f"{p['date']}: value must be a number or null")
        if f is not None and not 0 <= f <= 1:
            fail(f"{p['date']}: validFraction outside 0..1")
        if min_valid is not None and v is not None and f is not None and f < min_valid:
            fail(f"{p['date']}: value present but validFraction {f} < {min_valid}")


def import_product(product_id: str, root: Path = ROOT) -> dict:
    spec = PRODUCTS.get(product_id)
    if spec is None:
        raise ImportError_(f"unknown product '{product_id}' (add it to PRODUCTS)")
    catalogue_path = root / "data" / "catalogue.json"
    series_dir = root / "data" / "series" / product_id
    catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))
    variable_id = spec["variableId"]
    region_order = {r["id"]: i for i, r in enumerate(catalogue["regions"])}
    files = sorted(series_dir.glob("*.json"))
    if not files:
        raise ImportError_(f"no series files in {series_dir.relative_to(root)}")

    docs = []
    for f in files:
        doc = json.loads(f.read_text(encoding="utf-8"))
        check_file(doc, product_id, variable_id, set(region_order), f.name, spec.get("minValidFraction", VALID_AREA))
        docs.append(doc)
    docs.sort(key=lambda d: region_order[d["regionId"]])

    entries = []
    for d in docs:
        valid = sum(p["value"] is not None for p in d["series"])
        entry = {
            "regionId": d["regionId"],
            "variableId": variable_id,
            "productId": product_id,
            "readiness": d["readiness"],
            "gridCellCount": d["gridCellCount"],
            "validMonthFraction": round(valid / len(d["series"]), 4),
            "validPeriod": d["period"],
            **({"highCoverageMonthFraction": d["highCoverageMonthFraction"]} if "highCoverageMonthFraction" in d else {}),
            "seriesPath": f"series/{product_id}/{d['regionId']}.json",
        }
        if d.get("reason"):
            entry["reason"] = d["reason"]
        entries.append(entry)

    accessed = next((d.get("source", {}).get("accessedAt") for d in docs if d.get("source", {}).get("accessedAt")), None)
    product = {
        **spec["product"],
        "version": docs[0]["version"],
        "accessedAt": accessed or date.today().isoformat(),
        "recordStart": min(d["period"]["start"] for d in docs),
        "recordEnd": max(d["period"]["end"] for d in docs),
    }
    catalogue["products"] = [p for p in catalogue["products"] if p["id"] != product_id] + [product]
    catalogue["readiness"] = [r for r in catalogue["readiness"] if r["variableId"] != variable_id] + entries
    catalogue["citations"] = [c for c in catalogue["citations"] if c["id"] != spec["citation"]["id"]] + [spec["citation"]]
    for v in catalogue["variables"]:
        if v["id"] == variable_id:
            v["productId"] = product_id
            v.pop("reason", None)
    catalogue_path.write_text(json.dumps(catalogue, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    write_series_index(catalogue["readiness"], root / "lib" / "catalogue" / "series.generated.ts")
    return {"regions": len(entries), "ready": sum(e["readiness"] == "ready" for e in entries), "record": (product["recordStart"], product["recordEnd"])}


def write_series_index(readiness: list[dict], path: Path = SERIES_INDEX) -> None:
    """Static imports for every series file in the catalogue (no runtime fs reads)."""
    paths = [r["seriesPath"] for r in readiness if r.get("seriesPath")]
    ident = lambda p: "s_" + re.sub(r"[^a-z0-9]", "_", p.removeprefix("series/").removesuffix(".json"))  # noqa: E731
    lines = [
        "// Generated by scripts/catalogue/import_series.py and scripts/imerg/aggregate.py. Do not edit by hand.",
        *[f'import {ident(p)} from "@/data/{p}";' for p in paths],
        "",
        "export const SERIES_FILES: Record<string, unknown> = {",
        *[f'  "{p}": {ident(p)},' for p in paths],
        "};",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    try:
        summary = import_product(sys.argv[1])
    except ImportError_ as e:
        sys.exit(f"Import refused: {e}")
    print(f"Imported {sys.argv[1]}: {summary['regions']} regions ({summary['ready']} ready), record {summary['record'][0]} to {summary['record'][1]}")
