"""
NASA Earthdata sources: MAIAC MCD19A2 V061 (original tiles) and IMERG daily
Final V07 (server-side OPeNDAP subset). Acquisition only.
"""

from __future__ import annotations

import io
import urllib.parse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from common import ROOT, Manifest, atomic_write_bytes, earthdata_login, file_entry, with_retries

MAIAC_CAVEATS = [
    "AOD is a column-integrated optical depth, not surface PM2.5 or human exposure.",
    "NASA's catalogue notes an AOD dip in the first five months of 2022 (product caveat; not corrected here).",
]


def _granule_time(g) -> tuple[str, str]:
    rng = g["umm"]["TemporalExtent"]["RangeDateTime"]
    return rng["BeginningDateTime"], rng.get("EndingDateTime", rng["BeginningDateTime"])


def _bbox(area: dict) -> tuple[float, float, float, float]:
    return (area["west"], area["south"], area["east"], area["north"])


def summarise(granules, logger, label: str) -> float:
    total_mb = sum(float(g.size) for g in granules)
    years = Counter(_granule_time(g)[0][:4] for g in granules)
    logger.info("%s: %d granules, %.1f MB total; per year: %s", label, len(granules), total_mb, dict(sorted(years.items())))
    if granules:
        logger.info("%s: first %s, last %s", label, _granule_time(granules[0])[0], _granule_time(granules[-1])[0])
    return total_mb


# ---------------- MAIAC (primary) ----------------

def search_maiac(cfg: dict, start: str, end: str):
    import earthaccess

    src = cfg["sources"]["maiac"]
    area = cfg["areas"][src["area"]]
    granules = earthaccess.search_data(short_name=src["product"], version=src["version"], temporal=(start, end), bounding_box=_bbox(area))
    tiles = set(src["tiles"])
    kept = [g for g in granules if g["umm"]["GranuleUR"].split(".")[2] in tiles]
    kept.sort(key=lambda g: (_granule_time(g)[0], g["umm"]["GranuleUR"]))
    return kept, sorted({g["umm"]["GranuleUR"].split(".")[2] for g in granules} - tiles)


def acquire_maiac(cfg: dict, start: str, end: str, *, dry_run: bool, limit: int | None, logger) -> None:
    import earthaccess

    earthdata_login()
    src = cfg["sources"]["maiac"]
    granules, other_tiles = search_maiac(cfg, start, end)
    if other_tiles:
        logger.warning("CMR returned tiles outside the configured list (not downloaded): %s", other_tiles)
    total_mb = summarise(granules, logger, "MCD19A2 V061")
    if dry_run:
        return
    granules = granules[:limit] if limit else granules
    guard_bulk(sum(float(g.size) for g in granules), cfg, logger)

    manifest = Manifest(ROOT / src["manifest"])
    out = ROOT / src["out_dir"]
    http = cfg["http"]
    todo = []
    for g in granules:
        name = Path(g.data_links()[0]).name
        local = out / _granule_time(g)[0][:4] / name
        if manifest.is_done(local):
            continue
        todo.append((g, local))
    logger.info("MAIAC: %d to download, %d already recorded (of %.1f MB in range)", len(todo), len(granules) - len(todo), total_mb)

    def fetch(g, local: Path):
        def go():
            paths = earthaccess.download([g], local_path=str(local.parent), threads=1, show_progress=False)
            if not paths or not Path(paths[0]).exists():
                raise RuntimeError("download returned no file")
            return Path(paths[0])
        path = with_retries(go, retries=http["retries"], backoff=http["backoff_seconds"], logger=logger, what=g["umm"]["GranuleUR"])
        t0, t1 = _granule_time(g)
        return file_entry(
            path,
            dataset="maiac-mcd19a2",
            role="primary",
            product_id=src["product"],
            version=src["version"],
            doi=src["doi"],
            source_url=g.data_links()[0],
            granule_id=g["umm"]["GranuleUR"],
            tile=g["umm"]["GranuleUR"].split(".")[2],
            time_start=t0,
            time_end=t1,
            spatial_extent=g["umm"].get("SpatialExtent"),
            variables=[{"name": f, "units": "see HDF attributes / User Guide (scale factors and fill values preserved in file)"} for f in src["fields"]],
            kind="original",
            processing="Unchanged HDF4 tile from LP DAAC. No QA filtering, rescaling, subsetting or aggregation.",
            access=src["access"],
            caveats=MAIAC_CAVEATS,
        )

    _run_pool(todo, fetch, manifest, cfg, logger, "MAIAC")


# ---------------- IMERG daily (context) ----------------

def _imerg_indices(window: dict) -> tuple[int, int, int, int]:
    """Index ranges on the 0.1° IMERG grid (centres at -179.95 + 0.1 i and -89.95 + 0.1 j)."""
    i0 = int(round((window["west"] + 179.95) / 0.1))
    i1 = int(round((window["east"] + 179.95) / 0.1))
    j0 = int(round((window["south"] + 89.95) / 0.1))
    j1 = int(round((window["north"] + 89.95) / 0.1))
    return max(i0, 0), min(i1, 3599), max(j0, 0), min(j1, 1799)


def imerg_constraint(src: dict) -> str:
    i0, i1, j0, j1 = _imerg_indices(src["window"])
    parts = [f"/{v}[0:1:0][{i0}:1:{i1}][{j0}:1:{j1}]" for v in src["fields"]]
    parts += [f"/lon[{i0}:1:{i1}]", f"/lat[{j0}:1:{j1}]", "/time[0:1:0]", "/time_bnds[0:1:0][0:1:1]"]
    return ";".join(parts)


def acquire_imerg_daily(cfg: dict, start: str, end: str, *, dry_run: bool, limit: int | None, logger) -> None:
    import earthaccess
    import h5py

    earthdata_login()
    src = cfg["sources"]["imerg_daily"]
    granules = earthaccess.search_data(short_name=src["product"], version=src["version"], temporal=(start, end))
    granules.sort(key=lambda g: _granule_time(g)[0])
    summarise(granules, logger, "GPM_3IMERGDF V07 (full global files)")
    subset_mb = len(granules) * 0.19  # measured: ~185 KB per day for the configured window and fields
    logger.info("Server-side subset estimate: %.0f MB for %d days (vs %.0f MB for full files)", subset_mb, len(granules), sum(float(g.size) for g in granules))
    if dry_run:
        return
    granules = granules[:limit] if limit else granules
    guard_bulk(len(granules) * 0.19, cfg, logger)

    session = earthaccess.get_requests_https_session()
    constraint = imerg_constraint(src)
    manifest = Manifest(ROOT / src["manifest"])
    out = ROOT / src["out_dir"]
    http = cfg["http"]
    todo = []
    for g in granules:
        name = Path(g.data_links()[0]).name  # 3B-DAY.MS.MRG.3IMERG.YYYYMMDD-S000000-E235959.V07B.nc4
        day = name.split(".")[4][:8]
        local = out / day[:4] / name.replace(".nc4", ".malaysia-subset.nc4")
        if not manifest.is_done(local):
            todo.append((g, name, day, local))
    logger.info("IMERG daily: %d to download, %d already recorded", len(todo), len(granules) - len(todo))

    def fetch(g, name, day, local: Path):
        base = f"{src['opendap_base']}/{day[:4]}/{day[4:6]}/{name}"
        url = base + ".dap.nc4?dap4.ce=" + urllib.parse.quote(constraint, safe="/[]:;")

        def go():
            r = session.get(url, timeout=http["timeout_seconds"])
            r.raise_for_status()
            if "netcdf" not in r.headers.get("content-type", ""):
                raise RuntimeError(f"unexpected content-type {r.headers.get('content-type')}")
            with h5py.File(io.BytesIO(r.content), "r") as f:  # validate before saving
                units = f["precipitation"].attrs.get("units")
                units = units.decode() if isinstance(units, bytes) else str(units)
            atomic_write_bytes(local, r.content)
            return units

        units = with_retries(go, retries=http["retries"], backoff=http["backoff_seconds"], logger=logger, what=name)
        t0, t1 = _granule_time(g)
        return file_entry(
            local,
            original_filename=name,
            dataset="imerg-daily",
            role="context",
            product_id=src["product"],
            version=src["version"],
            doi=src["doi"],
            source_url=base,
            opendap_constraint=constraint,
            granule_id=g["umm"]["GranuleUR"],
            time_start=t0,
            time_end=t1,
            spatial_bounds=src["window"],
            variables=[{"name": v, "units": units if v in ("precipitation", "MWprecipitation", "randomError") else "see file attributes"} for v in src["fields"]],
            kind="server_subset",
            processing="GES DISC OPeNDAP (DAP4) spatial subset of the original granule: native values, units, fill values and attributes for the listed fields only. No temporal aggregation.",
            access=src["access"],
            caveats=["IMERG is a precipitation estimate, not a haze measurement."],
        )

    _run_pool(todo, fetch, manifest, cfg, logger, "IMERG daily")


# ---------------- shared ----------------

BULK_LIMIT_MB = 2000


class BulkNotConfirmed(SystemExit):
    pass


_confirmed = False


def confirm_bulk(value: bool) -> None:
    global _confirmed
    _confirmed = value


def guard_bulk(mb: float, cfg: dict, logger) -> None:
    if mb > BULK_LIMIT_MB and not _confirmed:
        raise BulkNotConfirmed(f"Estimated {mb / 1024:.1f} GB exceeds {BULK_LIMIT_MB / 1024:.0f} GB. Re-run with --confirm-bulk after checking disk space.")


def _run_pool(todo, fetch, manifest: Manifest, cfg: dict, logger, label: str) -> None:
    done = failed = 0
    with ThreadPoolExecutor(max_workers=cfg["http"]["max_workers"]) as pool:
        futures = {pool.submit(fetch, *item): item for item in todo}
        for future in as_completed(futures):
            item = futures[future]
            local = item[-1]
            try:
                manifest.record(future.result())
                done += 1
            except Exception as exc:  # noqa: BLE001
                failed += 1
                logger.error("%s: failed %s: %s", label, local.name, exc)
            if (done + failed) % 25 == 0 or done + failed == len(todo):
                logger.info("%s: %d/%d done, %d failed", label, done + failed, len(todo), failed)
    if failed:
        logger.error("%s: %d files failed; re-run the same command to retry them.", label, failed)
