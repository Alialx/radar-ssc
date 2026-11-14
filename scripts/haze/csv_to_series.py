"""Convert the MAIAC Drive CSV into data/series/maiac-aod-monthly/<region>.json (IMERG file shape).

Usage: python scripts/haze/csv_to_series.py maiac_aod055_monthly_mys.csv
Readiness: a month is valid if >=80% of the state's area has a retrieval; Ready needs >=90% valid months.
Area rule: 1 km pixels give every state far more than 20 cells, so readiness here depends on gaps.
"""
import json, re, sys, pathlib, datetime as dt
import pandas as pd

OUT = pathlib.Path("data/series/maiac-aod-monthly")
VALID_AREA, READY_MONTHS = 0.80, 0.90


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")   # check against existing region ids


def main(path):
    df = pd.read_csv(path)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, g in df.groupby("shapeName"):
        g = g.sort_values("date")
        series = [{"date": r.date,
                   "value": round(float(r.aod), 3) if r.valid >= VALID_AREA and pd.notna(r.aod) else None,
                   "validFraction": round(float(r.valid), 3)} for r in g.itertuples()]
        frac = sum(s["value"] is not None for s in series) / len(series)
        ready = frac >= READY_MONTHS
        doc = {"regionId": slug(name), "variableId": "aod", "productId": "maiac-aod-monthly",
               "version": "6.1", "units": "AOD (550 nm, unitless)", "sourceUnits": "scaled integer × 0.001",
               "unitConversion": "value × 0.001; monthly mean of clear-sky best-quality retrievals per pixel",
               "aggregationMethod": "Area mean of 1 km MAIAC pixels inside the state (Earth Engine reduceRegions)",
               "validMonthRule": "valid when at least 80% of the state's area has one or more retrievals",
               "validMonthFraction": round(frac, 3), "readiness": "ready" if ready else "limited",
               "reason": None if ready else f"Only {frac:.0%} of months pass the coverage rule (cloud and haze gaps)",
               "period": {"start": series[0]["date"], "end": series[-1]["date"]},
               "source": {"collection": "MODIS/061/MCD19A2_GRANULES", "doi": "10.5067/MODIS/MCD19A2.061",
                          "accessedAt": dt.date.today().isoformat()},
               "series": series}
        (OUT / f"{slug(name)}.json").write_text(json.dumps(doc, separators=(",", ":")))
        print(f"{name:20s} {frac:6.1%} {doc['readiness']}")


if __name__ == "__main__":
    main(sys.argv[1])
