"""
Generate TypeScript-vs-Python parity cases (CLAUDE.md section 7).

Synthetic cases cover trends, pure noise, seasonality, AR(1) autocorrelation,
gaps, ties and short records. Real cases use the aggregated IMERG series when
they exist. Expected values come from radar_stats.py.

    .venv/Scripts/python scripts/reference/make_parity_cases.py
Writes tests/parity/cases.json.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from radar_stats import analyze  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "parity" / "cases.json"
SERIES_DIR = ROOT / "data" / "series" / "imerg-monthly"


def months(start: str, n: int) -> list[str]:
    y, m = int(start[:4]), int(start[5:])
    out = []
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def synthetic(name, n=240, base=200.0, trend=0.0, season=0.0, noise=20.0, ar1=0.0, gaps=(), seed=1, decimals=3):
    rng = np.random.default_rng(seed)
    e = np.zeros(n)
    for i in range(n):
        e[i] = (ar1 * e[i - 1] if i else 0.0) + rng.normal(0, noise)
    dates = months("2001-01", n)
    values = base + trend * np.arange(n) / 12 + season * np.sin(2 * np.pi * np.arange(n) / 12) + e
    series = [{"date": d, "value": None if i in gaps else round(float(v), decimals)} for i, (d, v) in enumerate(zip(dates, values))]
    return {"name": name, "series": series, "period": {"start": dates[0], "end": dates[-1]}}


def expected(case) -> dict:
    r = analyze(case["series"], case["period"]["start"], case["period"]["end"])
    clean = lambda x: None if x is None or (isinstance(x, float) and not math.isfinite(x)) else x  # noqa: E731
    return {
        "status": r.status,
        "verdict": r.verdict,
        "coverage": r.coverage,
        "slopePerYear": clean(r.slope_per_year),
        "slopeCI95": list(r.slope_ci95) if r.slope_ci95 else None,
        "pValue": clean(r.p_value),
        "changePercentOfMean": clean(r.change_percent_of_mean),
        "olsSlopePerYear": clean(r.ols_slope),
        "olsCI95": list(r.ols_ci95) if r.ols_ci95 else None,
        "mannKendallS": r.diagnostics.get("mannKendallS"),
        "lag1Autocorrelation": r.diagnostics.get("lag1Autocorrelation"),
        "prewhitened": r.diagnostics.get("prewhitened"),
        "testedSampleSize": r.diagnostics.get("testedSampleSize"),
    }


def main() -> None:
    cases = [
        synthetic("planted increase", trend=3.0, seed=1),
        synthetic("planted decrease", trend=-2.5, seed=2),
        synthetic("pure noise", seed=3),
        synthetic("seasonal, no trend", season=120.0, seed=4),
        synthetic("seasonal + small trend", season=120.0, trend=1.5, seed=5),
        synthetic("AR(1) 0.6 + trend (prewhitening applies)", ar1=0.6, trend=1.0, seed=6),
        synthetic("gaps + AR(1)", ar1=0.5, trend=1.0, gaps={5, 6, 40, 41, 42, 100, 199}, seed=7),
        synthetic("heavy ties (rounded to 10)", trend=2.0, decimals=-1, seed=8),
        synthetic("constant", noise=0.0, base=150.0, seed=9),
        synthetic("short record (not testable)", n=100, trend=5.0, seed=10),
        synthetic("exactly 120 months", n=120, trend=2.0, seed=11),
    ]
    for region, (start, end) in {"sarawak": (None, None), "selangor": ("2001-01", "2020-12"), "perlis": (None, None)}.items():
        path = SERIES_DIR / f"{region}.json"
        if not path.exists():
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        series = [{"date": s["date"], "value": s["value"]} for s in data["series"]]
        period = {"start": start or data["period"]["start"], "end": end or data["period"]["end"]}
        cases.append({"name": f"IMERG {region} {period['start']}..{period['end']}", "series": series, "period": period})
    for case in cases:
        case["expected"] = expected(case)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"generatedBy": "scripts/reference/make_parity_cases.py", "cases": cases}, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"Wrote {len(cases)} cases to {OUT.relative_to(ROOT)}")
    for c in cases:
        e = c["expected"]
        print(f"  {c['name']:45s} {e['verdict']:22s} p={e['pValue']}  prewhitened={e['prewhitened']}")


if __name__ == "__main__":
    main()
