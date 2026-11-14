# Data sources: haze and rainfall acquisition

This document covers how Radar gets the raw data for its Malaysia **haze** and **rainfall** investigations. It records where each file comes from, what it means, its limits, and how to re-run or resume the downloads.

The scripts in `scripts/acquire/` **only download and catalogue** files. Nothing here builds time series, monthly or annual totals, trends, significance tests, correlations or AI readings; that happens later. Inventory checked on **2026-11-14**.

## Status at a glance

| Source | Role | Folder | Status | Size |
|---|---|---|---|---|
| MAIAC MCD19A2 V061 (daily, 1 km) | Primary: haze-related satellite signal | `data/raw/maiac-mcd19a2/` | **Catalogued.** Sample downloaded (1 day, 3 tiles). Bulk run waiting for approval. | ~102 GB for 2001–2024 |
| AERONET V3 Level 2.0, USM_Penang | Primary: ground AOD reference at one point | `data/raw/aeronet/` | **Downloaded (complete)** | 77 MB |
| GPM IMERG daily Final V07 | Context: rainfall | `data/context/imerg-daily/files/` | **Catalogued.** Sample downloaded (3 days). Bulk run waiting for approval. | ~1.7 GB (server subset) |
| DOE/APIMS archive (annual API max/min) | Context: surface air quality | `data/context/apims/files/` | **Downloaded (complete)** | 6 KB |
| NASA FIRMS (MODIS/VIIRS standard archive) | Context: fire / smoke source | `data/context/firms/files/` | **Blocked:** needs a FIRMS MAP_KEY | not yet known |

**Where things live:**
- **Manifests**, one JSON line per downloaded file, are committed in `data/raw/manifests/` and `data/context/manifests/`.
- **Bulk files** stay local: `data/raw/*` and `data/context/*/files/` are git-ignored.
- **Logs** go to `data/raw/logs/` (also ignored).
- **Nothing is written to `data/series/`**, which is reserved for later analysis.

## Study area and period

- **Period:** 2001-01-01 to 2024-12-31 (`scripts/acquire/sources.toml`). Each product's actual coverage is recorded below and in the manifests. Not every source covers the full period.
- **Malaysia area:** 99.6–119.3° E, 0.8–7.4° N (EPSG:4326). This is the bounding box of the geoBoundaries gbOpen MYS ADM1 boundaries already used by Radar (ODbL 1.0; `data/raw/boundaries/`, display copy in `data/regions/`), rounded outward to 0.1°.
- **Haze source region (FIRMS only):** 95–120° E, 6° S–8° N, covering Sumatra and Kalimantan. Peatland fires there are the documented origin of Malaysia's transboundary haze, so fire detections there are relevant context. The files are stored separately (`files/<product>/haze_source_region/`) and are **never merged** into the Malaysia area.

## Sources

### 1. MAIAC MCD19A2 V061: primary haze-related signal

- **What it is:** daily aerosol optical depth (AOD) from MODIS Terra and Aqua, processed with the MAIAC algorithm, at 1 km on the MODIS sinusoidal grid. Format: HDF4 (HDF-EOS2).
  - DOI: [10.5067/MODIS/MCD19A2.061](https://doi.org/10.5067/MODIS/MCD19A2.061)
  - Catalogue: <https://www.earthdata.nasa.gov/data/catalog/lpcloud-mcd19a2-061>
  - User Guide: <https://lpdaac.usgs.gov/documents/1500/MCD19_User_Guide_V61.pdf>
- **Fields of interest:** `Optical_Depth_055`, `Optical_Depth_047`, `AOD_QA`, `AOD_Uncertainty`.
- **What is retained:** whole original tiles (**h27v08, h28v08, h29v08**, the tiles CMR returns for the Malaysia area), unchanged.
  - **Tiles are kept whole** because LP DAAC offers no documented subsetting for these files in this workflow (see "Options for MAIAC" below).
  - **Nothing is transformed:** scale factors, fill values, QA bit encoding, the projection and the per-orbit timestamps all stay inside each file, with no QA filtering, rescaling or date compositing.
- **Coverage (CMR, 2001–2024):** 26,160 tile-days.

  | Tile | Days present | Days missing |
  |---|---|---|
  | h27v08 | 8,718 | 48 |
  | h28v08 | 8,720 | 46 |
  | h29v08 | 8,722 | 44 |

  The missing days fall mainly in 2001 (16 Jun – 3 Jul, 6 Nov, 5 Dec) and 2002 (20–28 Mar, 15 Apr, 30 Jul – 7 Aug, 14 Sep), plus 13–15 and 20–21 Jan 2022. The exact gap list is in `data/raw/manifests/maiac-mcd19a2.coverage.json`.
- **Caveats to carry into analysis:**
  - AOD is a **column optical depth, not surface PM2.5** or human exposure.
  - NASA's catalogue notes an **AOD dip in January–May 2022**. This is recorded as a product caveat, not corrected.
  - Cloud cover makes daily retrievals patchy, especially in monsoon months.
- **Access:** NASA Earthdata login. NASA data are free and open; cite the DOI.

### 2. AERONET V3 Level 2.0, USM_Penang: ground reference at one point

- **What it is:** sun-photometer AOD at Universiti Sains Malaysia, Penang (100.3023° E, 5.3584° N, 51 m). Version 3 Direct Sun, **Level 2.0**: cloud-screened and quality-assured, with pre- and post-field calibration.
  - Service: <https://aeronet.gsfc.nasa.gov/cgi-bin/print_web_data_v3>
  - Site list: <https://aeronet.gsfc.nasa.gov/aeronet_locations_v3.txt>
- **Files:**
  - `USM_Penang_v3_lev20_all_points_…csv`: individual observations, 69,768 rows on 2,563 days.
  - `USM_Penang_v3_lev20_daily_…csv`: AERONET's own daily averages, 2,478 days.

  Both are saved exactly as served. Missing values appear as −999.
- **Actual coverage:** **9 Nov 2011 to 8 Dec 2024**. There is no Level 2.0 data before November 2011, and gaps are left as gaps.
- **Caveat:** one point measurement. It is a reference for satellite AOD near Penang, not a Malaysia-wide dataset.
- **Access:** public. The AERONET data policy asks users to acknowledge the site PI (Lim Hwee San, USM) and the AERONET project.

### 3. GPM IMERG daily Final V07: rainfall context

- **What it is:** `GPM_3IMERGDF` V07, the daily mean precipitation estimate on a 0.1° grid (granules `3B-DAY.MS.MRG.3IMERG.*.V07B.nc4`). Units in the file: **mm/day**.
  - DOI: [10.5067/GPM/IMERGDF/DAY/07](https://doi.org/10.5067/GPM/IMERGDF/DAY/07)
- **What is retained:** a **server-side subset** made by the GES DISC OPeNDAP (DAP4) service. It is not the original file. Each file:
  - covers the window 98.05–121.05° E, 0.45° S–8.55° N (cell centres);
  - holds all nine per-day fields: `precipitation`, `precipitation_cnt`, `precipitation_cnt_cond`, `MWprecipitation`, `MWprecipitation_cnt`, `MWprecipitation_cnt_cond`, `randomError`, `randomError_cnt`, `probabilityLiquidPrecipitation`, plus `lon`, `lat`, `time` and `time_bnds`;
  - keeps native values, fill values and attributes;
  - is named `<original name>.malaysia-subset.nc4`, and each manifest entry records the original granule, its URL and the exact OPeNDAP constraint.
- **Coverage:** 8,766 daily granules for 2001–2024, no gaps. The collection itself runs 1998-01-01 to 2025-09-30.
- **Size:** about 185–220 KB per day, so about **1.7 GB** in total, against 262 GB for full global files.
- **Caveat:** IMERG is an estimate of precipitation, not haze. Radar's existing monthly product (`GPM_3IMERGM`, `scripts/imerg/`) is separate and unchanged.
- **Access:** NASA Earthdata login with the GES DISC application authorised. Free and open; cite the DOI.

### 4. DOE/APIMS archive: surface air-quality context

- **What it is:** annual minimum and maximum Air Pollutant Index (API) for 7 selected stations, **1998–2020**, 161 rows (`Year, Selected Stations, Maximum, Minimum`). Published by the Department of Environment Malaysia through the data.gov.my archive.
  - Landing page: <https://archive.data.gov.my/data/en_US/dataset/annual-minimum-and-maximum-air-pollutant-index-for-selected-stations-malaysia>
- **What is retained:** the original CSV, unchanged.
- **Caveats:**
  - It is **not** a monthly or pollutant-specific (PM2.5) series. The API is a composite index.
  - The live APIMS dashboard (<https://eqms.doe.gov.my/APIMS/main>) is **not** scraped: no official download or API for historical station-level data was verified.
- **Access:** Malaysian open-data portal. The licence wording on the landing page has **not yet been recorded**; check it before redistributing.

### 5. NASA FIRMS: fire / smoke-source context (blocked)

- **What it is:** active-fire (thermal anomaly) detections from the **standard, science-quality** archives:
  - `MODIS_SP` (1 km);
  - `VIIRS_SNPP_SP` and `VIIRS_NOAA20_SP` (375 m).

  Each product is kept in its own folder, by area.
  - Tool page: <https://www.earthdata.nasa.gov/data/tools/firms>
  - Attributes: <https://www.earthdata.nasa.gov/data/tools/firms/active-fire-data-attributes-modis-viirs>
- **What will be retained:** unchanged CSV responses from the FIRMS area API, with every attribute as served: date and UTC time, latitude and longitude, confidence, FRP, satellite, instrument, version and so on. Near-real-time products are not used.
- **Blocker:** the API needs a free **MAP_KEY**, and none is configured. Even the availability check returns "Invalid MAP_KEY". Request one at <https://firms.modaps.eosdis.nasa.gov/api/map_key/> and add `FIRMS_MAP_KEY=…` to `.env.local`. It is never written to manifests or logs.
- **Plan once unblocked:** about 10,500 requests (3 products × 2 areas × 5-day chunks), throttled to stay under the FIRMS transaction limits. Each product's real start date comes from the availability endpoint, so requests outside its record are skipped.
- **Caveat:** FIRMS detects fires; it does not measure haze or PM2.5.

## Options for MAIAC (decision needed)

The full MAIAC record is **about 102 GB**, and this machine had about 29 GB free on 2026-11-14. The options:

1. **External or cloud storage:** run the bulk download onto a larger disk. Set `out_dir` in `sources.toml` to that disk.
2. **Haze season only:** for example June–October each year, about 42 GB. Run `--start/--end` per year, or add a month filter.
3. **NASA AppEEARS area subset:** request only the four fields over the Malaysia polygon. Smaller output, but in a different format (GeoTIFF/NetCDF, reprojected or not). Needs a size test before deciding.
4. **Fewer years:** for example 2012–2024, the years overlapping AERONET.

## Running and resuming

One-time setup is shared with the IMERG monthly pipeline:

```bash
python -m venv .venv
.venv/Scripts/pip install -r scripts/requirements.txt
```

Credentials go in `.env.local`, which is never committed:
- `EARTHDATA_USERNAME` and `EARTHDATA_PASSWORD`, for MAIAC and IMERG;
- `FIRMS_MAP_KEY`, for FIRMS.

```bash
cd scripts/acquire
../../.venv/Scripts/python acquire.py all --dry-run              # metadata only: counts, sizes, coverage
../../.venv/Scripts/python acquire.py imerg_daily --limit 3      # small test download
../../.venv/Scripts/python acquire.py imerg_daily --confirm-bulk # full run (~1.7 GB)
../../.venv/Scripts/python acquire.py maiac --start 2015-06-01 --end 2015-10-31 --confirm-bulk
../../.venv/Scripts/python acquire.py firms --dry-run             # needs FIRMS_MAP_KEY
```

How the scripts behave:
- **Resumable:** re-running the same command skips files already in the manifest with a matching size, and retries any that failed.
- **Bounded:** concurrency, retries and backoff come from `[http]` in `sources.toml`.
- **Guarded:** anything estimated above 2 GB needs `--confirm-bulk`.
- **Configurable:** dates, areas, products and output folders all live in `sources.toml`, not in the code.

## Manifest fields

Each line of a manifest is one file. The latest line for a given `local_path` wins. Fields:

| Field | What it holds |
|---|---|
| `dataset`, `role` | Which source, and `primary` or `context` |
| `product_id`, `version`, `doi` | The product and version, cited by DOI where one exists |
| `source_url` | Where the file came from. The FIRMS key is replaced by a placeholder. |
| `opendap_constraint` | For subsets only: the exact OPeNDAP request |
| `granule_id` | The original NASA granule |
| `original_filename`, `local_path` | The file's name at the source and where it sits locally |
| `time_start` / `time_end` or `time_observed` | When the file's data was observed |
| `spatial_bounds` or `spatial_extent` | The area the file covers |
| `variables` | Names and units |
| `retrieved_at`, `size_bytes`, `sha256` | When it was downloaded, its size and its checksum |
| `status` | Download result |
| `kind` | `original`, `server_subset` or `converted` |
| `processing` | What was done to it, if anything |
| `access` | Licence and access notes |
| `caveats` | Known limitations of the data |
