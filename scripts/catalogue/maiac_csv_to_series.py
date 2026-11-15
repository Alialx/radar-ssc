"""
Convert a processed MAIAC monthly AOD CSV into data/series/maiac-aod-monthly/<region>.json.

    python scripts/catalogue/maiac_csv_to_series.py path/to/maiac_aod055_monthly_mys.csv
    python scripts/catalogue/import_series.py maiac-aod-monthly

CSV columns: regionId, shapeName, date (YYYY-MM), aod, valid, obs
  aod    monthly mean MAIAC AOD at 550 nm
  valid  fraction of sampled state pixels with at least one qualifying retrieval
  obs    mean number of qualifying retrievals per sampled pixel

The whole CSV is validated before any file is written. Values are copied, never
changed: aod is null only where the CSV has no value. The 80% spatial-coverage
rule is NOT used to remove months; it only sets the readiness label (the same
Ready rule as rainfall: >= 90% of months with >= 80% of the area covered).
Stdlib only.
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from import_series import ImportError_, months_between  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PIXELS = Path(__file__).with_name("maiac_pixel_counts.json")
PRODUCT_ID, VARIABLE_ID, VERSION, UNITS = "maiac-aod-monthly", "haze", "6.1", "AOD"
START, END = "2000-03", "2025-09"
HIGH_COVERAGE, READY_MONTHS, READY_MIN_CELLS = 0.80, 0.90, 20
COLUMNS = ["regionId", "shapeName", "date", "aod", "valid", "obs"]


def _number(text: str, where: str) -> float | None:
    if text.strip() == "":
        return None
    try:
        x = float(text)
    except ValueError:
        raise ImportError_(f"{where}: '{text}' is not a number") from None
    if not math.isfinite(x):
        raise ImportError_(f"{where}: '{text}' is not finite")
    return x


def read_and_validate(csv_path: Path, region_ids: list[str], pixels: dict[str, int]) -> dict[str, list[dict]]:
    """Every check runs before anything is written."""
    months = months_between(START, END)
    with csv_path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != COLUMNS:
            raise ImportError_(f"columns must be {COLUMNS}, got {reader.fieldnames}")
        rows = list(reader)

    known = set(region_ids)
    found = {r["regionId"] for r in rows}
    if found != known:
        raise ImportError_(f"regions differ from the catalogue: missing {sorted(known - found)}, unknown {sorted(found - known)}")
    for rid in region_ids:
        n = pixels.get(rid)
        if not isinstance(n, int) or isinstance(n, bool) or n <= 0:
            raise ImportError_(f"{rid}: grid-cell count must be a positive integer, got {n!r}")

    by_region: dict[str, dict[str, dict]] = {rid: {} for rid in region_ids}
    for i, r in enumerate(rows, start=2):
        where = f"line {i} ({r['regionId']} {r['date']})"
        if r["date"] in by_region[r["regionId"]]:
            raise ImportError_(f"{where}: duplicate region-month")
        aod = _number(r["aod"], where + " aod")
        valid = _number(r["valid"], where + " valid")
        obs = _number(r["obs"], where + " obs")
        if valid is None or not 0 <= valid <= 1:
            raise ImportError_(f"{where}: valid must be between 0 and 1")
        if obs is None or obs < 0:
            raise ImportError_(f"{where}: obs must be a non-negative number")
        if aod is not None and aod < 0:
            raise ImportError_(f"{where}: aod must not be negative")
        if aod is not None and valid == 0:
            raise ImportError_(f"{where}: aod present but no pixel had a retrieval")
        by_region[r["regionId"]][r["date"]] = {"date": r["date"], "value": aod, "validFraction": valid, "obs": obs}

    out = {}
    for rid, points in by_region.items():
        if sorted(points) != months:
            missing = sorted(set(months) - set(points))[:5]
            extra = sorted(set(points) - set(months))[:5]
            raise ImportError_(f"{rid}: needs {len(months)} consecutive months {START}..{END}; missing {missing}, outside {extra}")
        out[rid] = [points[m] for m in months]
    return out


def series_doc(rid: str, series: list[dict], cells: int, csv_sha: str, accessed: str) -> dict:
    n = len(series)
    available = sum(p["value"] is not None for p in series)
    high = sum(p["validFraction"] >= HIGH_COVERAGE for p in series)
    high_frac = high / n
    ready = cells >= READY_MIN_CELLS and high_frac >= READY_MONTHS
    reason = None if ready else (
        f"AOD is available for {available} of {n} months, but retrievals covered at least 80% of the state's area "
        f"in only {high} of {n} months ({high_frac:.0%}), mainly because of cloud. Monthly values in low-coverage "
        "months may not represent the whole state."
    )
    return {
        "regionId": rid,
        "variableId": VARIABLE_ID,
        "productId": PRODUCT_ID,
        "version": VERSION,
        "units": UNITS,
        "sourceUnits": "unitless (scaled integer, scale factor 0.001)",
        "unitConversion": "value × 0.001; monthly mean of qualifying 550 nm retrievals",
        "aggregationMethod": "Mean of qualifying 1 km MAIAC retrievals over the state's pixels (Google Earth Engine)",
        "validFractionMeaning": "fraction of sampled state pixels with at least one qualifying retrieval that month",
        "obsMeaning": "mean number of qualifying retrievals per sampled pixel that month",
        "coverageRule": "No month is removed for low coverage; aod is null only where no value was produced. "
                        "The readiness label uses the rainfall rule: Ready needs >= 90% of months with >= 80% of pixels covered.",
        "gridCellCount": cells,
        "availableMonthFraction": round(available / n, 4),
        "highCoverageMonthFraction": round(high_frac, 4),
        "readiness": "ready" if ready else "limited",
        "reason": reason,
        "period": {"start": series[0]["date"], "end": series[-1]["date"]},
        "source": {
            "provider": "NASA LP DAAC",
            "product": "MCD19A2 Collection 6.1 (MAIAC), via Google Earth Engine MODIS/061/MCD19A2_GRANULES",
            "doi": "10.5067/MODIS/MCD19A2.061",
            "csvSha256": csv_sha,
            "accessedAt": accessed,
        },
        "series": series,
    }


def convert(csv_path: Path, root: Path = ROOT, pixels_path: Path = PIXELS, accessed: str | None = None) -> list[dict]:
    catalogue = json.loads((root / "data" / "catalogue.json").read_text(encoding="utf-8"))
    region_ids = [r["id"] for r in catalogue["regions"]]
    pixels = {k: v for k, v in json.loads(pixels_path.read_text(encoding="utf-8")).items() if not k.startswith("_")}
    data = read_and_validate(csv_path, region_ids, pixels)
    sha = hashlib.sha256(csv_path.read_bytes()).hexdigest()
    accessed = accessed or date.today().isoformat()
    docs = [series_doc(rid, data[rid], pixels[rid], sha, accessed) for rid in region_ids]
    out_dir = root / "data" / "series" / PRODUCT_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    for d in docs:
        (out_dir / f"{d['regionId']}.json").write_text(json.dumps(d, separators=(",", ":"), ensure_ascii=False), encoding="utf-8", newline="\n")
    return docs


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    try:
        docs = convert(Path(sys.argv[1]))
    except ImportError_ as e:
        sys.exit(f"Conversion refused, nothing written: {e}")
    for d in docs:
        print(f"{d['regionId']:16s} cells={d['gridCellCount']:6d} available={d['availableMonthFraction']:.1%} "
              f">=80%-covered={d['highCoverageMonthFraction']:.1%} {d['readiness']}")
