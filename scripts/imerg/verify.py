"""
Verify the IMERG monthly product before any bulk download (CLAUDE.md section 6):
collection versions, record start/end, and the units read from a real file.

    .venv/Scripts/python scripts/imerg/verify.py
"""

from __future__ import annotations

import json
import sys

import earthaccess
import h5py

from common import RAW_DIR, SHORT_NAME, login


def main() -> None:
    login()

    collections = earthaccess.search_datasets(short_name=SHORT_NAME)
    print(f"Collections for {SHORT_NAME}:")
    for c in collections:
        umm = c["umm"]
        extent = umm.get("TemporalExtents", [{}])[0].get("RangeDateTimes", [{}])[0]
        dois = umm.get("DOI", {}).get("DOI")
        print(f"  version={umm.get('Version')}  concept={c['meta']['concept-id']}  "
              f"start={extent.get('BeginningDateTime')}  end={extent.get('EndingDateTime')}  doi={dois}")

    versions = sorted({c["umm"]["Version"] for c in collections})
    version = max(versions, key=lambda v: v.lstrip("0"))
    print(f"\nUsing latest version: {version}")

    granules = earthaccess.search_data(short_name=SHORT_NAME, version=version)
    times = sorted(g["umm"]["TemporalExtent"]["RangeDateTime"]["BeginningDateTime"] for g in granules)
    print(f"Granules: {len(granules)}  first={times[0]}  last={times[-1]}")

    latest = max(granules, key=lambda g: g["umm"]["TemporalExtent"]["RangeDateTime"]["BeginningDateTime"])
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    [path] = earthaccess.download([latest], local_path=str(RAW_DIR))
    print(f"\nSample file: {path}")

    with h5py.File(path, "r") as f:
        def show(name, obj):
            if isinstance(obj, h5py.Dataset):
                attrs = {k: (v.decode() if isinstance(v, bytes) else v.tolist() if hasattr(v, "tolist") else v)
                         for k, v in obj.attrs.items() if k in ("units", "Units", "long_name", "LongName", "_FillValue", "CodeMissingValue", "DimensionNames")}
                print(f"  {name}  shape={obj.shape}  dtype={obj.dtype}  {json.dumps(attrs, default=str)}")
        f.visititems(show)
        file_attrs = {k: (v.decode()[:300] if isinstance(v, bytes) else str(v)[:300]) for k, v in f.attrs.items()}
        for key in ("FileHeader", "FileInfo"):
            if key in file_attrs:
                print(f"\n{key}: {file_attrs[key]}")
        grid = f.get("Grid")
        if grid is not None:
            for k, v in grid.attrs.items():
                print(f"Grid attr {k}: {(v.decode() if isinstance(v, bytes) else v)!s:.400}")


if __name__ == "__main__":
    sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
    main()
