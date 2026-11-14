"""
Download every GPM_3IMERGM V07 monthly file and keep only a window around
Malaysia (disk-light: each ~19 MB global file is deleted after extraction).
Resumable: months already extracted are skipped.

Output: data/raw/imerg-window/YYYY-MM.npz with
  precipitation (lon, lat) float32 in the source units (mm/hr), NaN = missing,
  lon, lat (cell centres), source_file, version.

    .venv/Scripts/python scripts/imerg/download.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import earthaccess
import h5py
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from common import RAW_DIR, ROOT, SHORT_NAME, login  # noqa: E402

VERSION = "07"
WINDOW_DIR = ROOT / "data" / "raw" / "imerg-window"
# lon_min, lon_max, lat_min, lat_max (degrees); Malaysia spans ~99.6–119.3 E, 0.85–7.4 N.
WINDOW = (98.0, 121.0, -0.5, 8.5)
BATCH = 8


def month_of(granule) -> str:
    return granule["umm"]["TemporalExtent"]["RangeDateTime"]["BeginningDateTime"][:7]


def extract(path: Path, out: Path) -> None:
    with h5py.File(path, "r") as f:
        grid = f["Grid"]
        lon = grid["lon"][:]
        lat = grid["lat"][:]
        units = grid["precipitation"].attrs.get("units")
        units = units.decode() if isinstance(units, bytes) else str(units)
        if units != "mm/hr":
            raise ValueError(f"{path.name}: unexpected units {units!r}")
        if grid["precipitation"].attrs.get("DimensionNames", b"").decode() != "time,lon,lat":
            raise ValueError(f"{path.name}: unexpected dimension order")
        lo = np.where((lon >= WINDOW[0]) & (lon <= WINDOW[1]))[0]
        la = np.where((lat >= WINDOW[2]) & (lat <= WINDOW[3]))[0]
        data = grid["precipitation"][0, lo[0]:lo[-1] + 1, la[0]:la[-1] + 1].astype(np.float32)
        data[data < 0] = np.nan  # _FillValue -9999.9
    tmp = out.with_suffix(".tmp.npz")
    np.savez_compressed(tmp, precipitation=data, lon=lon[lo], lat=lat[la], source_file=path.name, version=VERSION)
    tmp.replace(out)


def main() -> None:
    login()
    granules = earthaccess.search_data(short_name=SHORT_NAME, version=VERSION)
    granules.sort(key=month_of)
    WINDOW_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    todo = [g for g in granules if not (WINDOW_DIR / f"{month_of(g)}.npz").exists()]
    print(f"{len(granules)} granules, {len(granules) - len(todo)} already extracted, {len(todo)} to go", flush=True)

    for start in range(0, len(todo), BATCH):
        batch = todo[start:start + BATCH]
        paths = earthaccess.download(batch, local_path=str(RAW_DIR), threads=4, show_progress=False)
        if len(paths) != len(batch):
            raise SystemExit(f"Downloaded {len(paths)} of {len(batch)} files; rerun to resume.")
        by_month = {}
        for p in map(Path, paths):
            # 3B-MO.MS.MRG.3IMERG.YYYYMMDD-... -> YYYY-MM
            stamp = p.name.split(".")[4][:8]
            by_month[f"{stamp[:4]}-{stamp[4:6]}"] = p
        for g in batch:
            month = month_of(g)
            src = by_month[month]
            extract(src, WINDOW_DIR / f"{month}.npz")
            src.unlink()
        done = len(granules) - len(todo) + start + len(batch)
        print(f"  {done}/{len(granules)}  through {month_of(batch[-1])}", flush=True)
    print("Done.")


if __name__ == "__main__":
    main()
