"""AERONET Version 3 monthly AOD for Malaysian sites (validation of MAIAC only, not a regional series).

Usage: python aeronet_fetch.py out_dir
Check the current site list at aeronet.gsfc.nasa.gov; site names below are case-sensitive.
Level 2.0 (quality-assured) is used; recent months may exist only at Level 1.5.
"""
import io, sys, pathlib, requests, pandas as pd

SITES = ["Kuching", "Kuala_Lumpur", "USM_Penang"]
URL = "https://aeronet.gsfc.nasa.gov/cgi-bin/print_web_data_v3"


def fetch(site):
    params = {"site": site, "year": 2000, "month": 1, "day": 1, "year2": 2025, "month2": 12, "day2": 31,
              "AOD20": 1, "AVG": 20, "if_no_html": 1}          # AVG=20 -> monthly averages
    text = requests.get(URL, params=params, timeout=60).text
    lines = text.splitlines()
    head = next(i for i, l in enumerate(lines) if l.startswith("AERONET_Site") or l.startswith("Month"))
    df = pd.read_csv(io.StringIO("\n".join(lines[head:])), na_values=[-999, "-999.", "-999.000000"])
    df["site"] = site
    return df


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "aeronet"); out.mkdir(exist_ok=True)
    for s in SITES:
        try:
            df = fetch(s); df.to_csv(out / f"{s}.csv", index=False); print(s, len(df), "rows")
        except Exception as e:
            print(s, "failed:", e)
