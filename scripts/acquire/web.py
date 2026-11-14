"""
Non-Earthdata sources: AERONET (primary point reference), DOE/APIMS archive
and NASA FIRMS (context). Acquisition only; files are saved exactly as served.
"""

from __future__ import annotations

import csv
import io
import time
from datetime import date, timedelta
from pathlib import Path

import requests

from common import ROOT, Manifest, atomic_write_bytes, file_entry, redact, secret, with_retries


def _get(url: str, cfg: dict, logger, what: str, **params) -> requests.Response:
    http = cfg["http"]

    def go():
        r = requests.get(url, params=params or None, timeout=http["timeout_seconds"])
        r.raise_for_status()
        return r

    return with_retries(go, retries=http["retries"], backoff=http["backoff_seconds"], logger=logger, what=what)


# ---------------- AERONET (primary, point) ----------------

def acquire_aeronet(cfg: dict, start: str, end: str, *, dry_run: bool, limit: int | None, logger) -> None:
    src = cfg["sources"]["aeronet"]
    sites = _get(src["site_list"], cfg, logger, "AERONET site list").text
    line = next((l for l in sites.splitlines() if l.startswith(src["site"] + ",")), None)
    if line is None:
        raise SystemExit(f"AERONET site {src['site']} not found in {src['site_list']}")
    _, lon, lat, elev = line.split(",")[:4]
    logger.info("AERONET %s: lon %s, lat %s, elevation %s m", src["site"], lon, lat, elev)
    if dry_run:
        return

    s, e = date.fromisoformat(start), date.fromisoformat(end)
    manifest = Manifest(ROOT / src["manifest"])
    for label, avg in src["averages"].items():
        params = {"site": src["site"], "year": s.year, "month": s.month, "day": s.day, "year2": e.year, "month2": e.month, "day2": e.day,
                  "AOD20": 1, "AVG": avg, "if_no_html": 1}
        local = ROOT / src["out_dir"] / f"{src['site']}_v3_lev20_{label}_{start}_{end}.csv"
        r = _get(src["endpoint"], cfg, logger, f"AERONET {label}", **params)
        atomic_write_bytes(local, r.content)
        dates = _aeronet_dates(r.text)
        manifest.record(file_entry(
            local,
            dataset="aeronet",
            role="primary",
            product_id="AERONET V3 Direct Sun AOD Level 2.0",
            version="3 (Level 2.0)",
            source_url=r.url,
            site={"name": src["site"], "lon": float(lon), "lat": float(lat), "elevation_m": float(elev)},
            time_requested={"start": start, "end": end},
            time_observed={"first": dates[0] if dates else None, "last": dates[-1] if dates else None, "days_with_data": len(dates), "rows": _aeronet_rows(r.text)},
            spatial_bounds={"point": [float(lon), float(lat)]},
            variables=[{"name": "AOD_<wavelength>nm", "units": "dimensionless"}, {"name": "Angstrom exponents", "units": "dimensionless"}],
            averaging=label,
            kind="original",
            processing="Unchanged response of the AERONET V3 web service (cloud-screened, quality-assured Level 2.0). Missing values are -999 as served. No interpolation.",
            access=src["access"],
            caveats=["Single-site point measurement (Penang); not representative of Malaysia as a whole.", "No records before the first observed date; gaps are left as gaps."],
        ))
        logger.info("AERONET %s: %d rows on %d days, %s to %s", label, _aeronet_rows(r.text), len(dates), dates[0] if dates else "-", dates[-1] if dates else "-")


def _aeronet_rows(text: str) -> int:
    lines = text.splitlines()
    header = next((i for i, l in enumerate(lines) if l.startswith("AERONET_Site,")), None)
    return 0 if header is None else sum(1 for l in lines[header + 1:] if l.strip())


def _aeronet_dates(text: str) -> list[str]:
    lines = text.splitlines()
    header = next((i for i, l in enumerate(lines) if l.startswith("AERONET_Site,")), None)
    if header is None:
        return []
    out = []
    for row in csv.reader(lines[header + 1:]):
        if len(row) > 1 and row[1].count(":") == 2:
            d, m, y = row[1].split(":")
            out.append(f"{y}-{m}-{d}")
    return sorted(set(out))


# ---------------- DOE / APIMS archive (context) ----------------

def acquire_apims(cfg: dict, start: str, end: str, *, dry_run: bool, limit: int | None, logger) -> None:
    src = cfg["sources"]["apims"]
    r = _get(src["url"], cfg, logger, "APIMS archive")
    rows = list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig"))))
    years = sorted({row["Year"] for row in rows})
    stations = sorted({row["Selected Stations"].strip() for row in rows})
    logger.info("APIMS archive: %d rows, years %s-%s, %d stations, columns %s", len(rows), years[0], years[-1], len(stations), list(rows[0].keys()))
    if dry_run:
        return
    local = ROOT / src["out_dir"] / Path(src["url"]).name.lstrip("_")
    atomic_write_bytes(local, r.content)
    Manifest(ROOT / src["manifest"]).record(file_entry(
        local,
        original_filename=Path(src["url"]).name,
        dataset="apims",
        role="context",
        product_id=src["product"],
        version="archive file 2023-07-31",
        source_url=src["url"],
        landing_page=src["landing"],
        publisher=src["publisher"],
        time_observed={"first_year": years[0], "last_year": years[-1], "rows": len(rows)},
        spatial_bounds={"stations": stations},
        variables=[{"name": "Maximum", "units": "API (index, unitless)"}, {"name": "Minimum", "units": "API (index, unitless)"}],
        kind="original",
        processing="Unchanged CSV from the data.gov.my archive.",
        access=src["access"],
        caveats=["Annual maximum/minimum Air Pollutant Index per station only; not a monthly or pollutant-specific (PM2.5) series.", "Covers 1998-2020 only."],
    ))


# ---------------- NASA FIRMS (context) ----------------

def acquire_firms(cfg: dict, start: str, end: str, *, dry_run: bool, limit: int | None, logger) -> None:
    src = cfg["sources"]["firms"]
    key = secret(src["key_env"])
    chunks = _date_chunks(date.fromisoformat(start), date.fromisoformat(end), src["day_range"])
    planned = len(chunks) * len(src["products"]) * len(src["areas"])
    logger.info("FIRMS plan: %d products x %d areas x %d %d-day chunks = up to %d requests", len(src["products"]), len(src["areas"]), len(chunks), src["day_range"], planned)
    if not key:
        logger.error("BLOCKED: %s is not set. Request a free MAP_KEY at https://firms.modaps.eosdis.nasa.gov/api/map_key/ and add it to .env.local.", src["key_env"])
        return
    avail = _get(f"{src['availability']}/{key}/all", cfg, logger, "FIRMS availability").text
    ranges = {row["data_id"]: (row["min_date"], row["max_date"]) for row in csv.DictReader(io.StringIO(avail))}
    for product in src["products"]:
        logger.info("FIRMS availability %s: %s", product, ranges.get(product, "not listed"))
    if dry_run:
        return

    manifest = Manifest(ROOT / src["manifest"])
    count = 0
    for product in src["products"]:
        if product not in ranges:
            logger.warning("FIRMS %s not available; skipped", product)
            continue
        p0, p1 = (date.fromisoformat(d) for d in ranges[product])
        for area_name in src["areas"]:
            a = cfg["areas"][area_name]
            coords = f"{a['west']},{a['south']},{a['east']},{a['north']}"
            for c0, n in chunks:
                c1 = c0 + timedelta(days=n - 1)
                if c1 < p0 or c0 > p1:
                    continue
                local = ROOT / src["out_dir"] / product / area_name / str(c0.year) / f"{product}_{area_name}_{c0}_{n}d.csv"
                if manifest.is_done(local):
                    continue
                if limit is not None and count >= limit:
                    return
                url = f"{src['endpoint']}/{key}/{product}/{coords}/{n}/{c0}"
                r = _get(url, cfg, logger, f"FIRMS {product} {area_name} {c0}")
                if r.text.startswith("Invalid") or "Exceeding" in r.text[:200]:
                    raise SystemExit(f"FIRMS refused the request: {r.text[:120]}")
                atomic_write_bytes(local, r.content)
                rows = max(0, r.text.count("\n") - 1)
                manifest.record(file_entry(
                    local,
                    dataset="firms",
                    role="context",
                    product_id=product,
                    version="standard processing (SP)",
                    source_url=redact(url).replace(key, "<FIRMS_MAP_KEY>"),
                    area=area_name,
                    spatial_bounds=a,
                    time_start=str(c0),
                    time_end=str(c1),
                    rows=rows,
                    variables=[{"name": "all FIRMS attributes as served (incl. acq_date, acq_time UTC, latitude, longitude, confidence, frp, satellite, instrument, version)", "units": "per FIRMS attribute documentation"}],
                    kind="original",
                    processing="Unchanged CSV from the FIRMS area API (standard, science-quality archive).",
                    access=src["access"],
                    caveats=["Active-fire (thermal anomaly) detections; not a haze or PM2.5 measurement.", "MODIS (1 km) and VIIRS (375 m) are kept in separate files."],
                ))
                count += 1
                time.sleep(src["min_seconds_between_requests"])


def _date_chunks(start: date, end: date, n: int) -> list[tuple[date, int]]:
    chunks, d = [], start
    while d <= end:
        size = min(n, (end - d).days + 1)
        chunks.append((d, size))
        d += timedelta(days=size)
    return chunks
