"""
Python reference for Radar's trend workflow (CLAUDE.md section 7). Mirrors the
TypeScript implementation in lib/analysis/ decision by decision, so the two can
be compared on shared cases (tests/parity/). Uses scipy for distributions and
is itself cross-checked against scipy.stats.theilslopes and pymannkendall.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
from scipy import stats

MIN_VALID_MONTHS = 120
RELATIVE_TIE_TOLERANCE = 1e-9
SIGNIFICANCE_LEVEL = 0.05
SUGGESTIVE_LEVEL = 0.10


def month_index(ym: str) -> int:
    return int(ym[:4]) * 12 + int(ym[5:7]) - 1


# ---------- ties ----------

def tie_tolerance(values) -> float:
    return RELATIVE_TIE_TOLERANCE * max(1.0, max((abs(v) for v in values), default=0.0))


def tie_group_sizes(values, tolerance: float) -> list[int]:
    s = sorted(values)
    groups, run = [], 1
    for i in range(1, len(s) + 1):
        if i < len(s) and s[i] - s[i - 1] <= tolerance:
            run += 1
        else:
            if run > 1:
                groups.append(run)
            run = 1
    return groups


def mk_variance(n: int, groups) -> float:
    return (n * (n - 1) * (2 * n + 5) - sum(t * (t - 1) * (2 * t + 5) for t in groups)) / 18


# ---------- components ----------

def deseasonalize(points):
    """points: list of (date, monthIndex, t, value). Returns anomalies and the 12-month climatology."""
    sums, counts = [0.0] * 12, [0] * 12
    for date, _, _, v in points:
        m = int(date[5:7]) - 1
        sums[m] += v
        counts[m] += 1
    clim = [sums[m] / counts[m] if counts[m] else None for m in range(12)]
    return [(d, mi, t, v - clim[int(d[5:7]) - 1]) for d, mi, t, v in points], clim


def sens_slope(t, y, confidence=0.95):
    n = len(y)
    slopes = sorted((y[j] - y[i]) / (t[j] - t[i]) for i in range(n - 1) for j in range(i + 1, n) if t[j] != t[i])
    if not slopes:
        return math.nan, math.nan, (math.nan, math.nan)
    slope = float(np.median(slopes))
    intercept = float(np.median(y)) - slope * float(np.median(t))
    z = stats.norm.ppf((1 - confidence) / 2)
    groups = tie_group_sizes(t, tie_tolerance(t)) + tie_group_sizes(y, tie_tolerance(y))
    sigma = math.sqrt(max(0.0, mk_variance(n, groups)))
    nt = len(slopes)
    upper = min(int(np.round((nt - z * sigma) / 2)), nt - 1)  # np.round = half to even
    lower = max(int(np.round((nt + z * sigma) / 2)) - 1, 0)
    return slope, intercept, (slopes[lower], slopes[upper])


def lag1_autocorrelation(points) -> float:
    n = len(points)
    if n < 3:
        return 0.0
    mean = sum(p[3] for p in points) / n
    den = sum((p[3] - mean) ** 2 for p in points)
    if not den > 0:
        return 0.0
    num = sum((points[i][3] - mean) * (points[i - 1][3] - mean) for i in range(1, n) if points[i][1] == points[i - 1][1] + 1)
    return num / den


def prewhiten(points, slope):
    n = len(points)
    detrended = [(d, mi, t, v - slope * t) for d, mi, t, v in points]
    r1 = lag1_autocorrelation(detrended)
    zc = stats.norm.ppf(0.975)
    lower = (-1 - zc * math.sqrt(n - 2)) / (n - 1)
    upper = (-1 + zc * math.sqrt(n - 2)) / (n - 1)
    significant = n >= 3 and (r1 < lower or r1 > upper)
    if not significant:
        return list(points), r1, False, 0
    out = []
    for i in range(1, n):
        if detrended[i][1] != detrended[i - 1][1] + 1:
            continue
        d, mi, t, _ = points[i]
        out.append((d, mi, t, detrended[i][3] - r1 * detrended[i - 1][3] + slope * t))
    return out, r1, True, n - len(out)


def mann_kendall(values):
    n = len(values)
    tol = tie_tolerance(values)
    s = 0
    for i in range(n - 1):
        for j in range(i + 1, n):
            diff = values[j] - values[i]
            s += 0 if abs(diff) <= tol else (1 if diff > 0 else -1)
    var = mk_variance(n, tie_group_sizes(values, tol)) if n >= 2 else 0.0
    if not var > 0:
        return s, var, 0.0, 1.0
    sd = math.sqrt(var)
    z = (s - 1) / sd if s > 0 else (s + 1) / sd if s < 0 else 0.0
    return s, var, z, min(1.0, 2 * stats.norm.cdf(-abs(z)))


def ols(t, y, confidence=0.95):
    t, y = np.asarray(t, float), np.asarray(y, float)
    n = t.size
    if n < 3:
        return math.nan, (math.nan, math.nan)
    sxx = ((t - t.mean()) ** 2).sum()
    slope = ((t - t.mean()) * (y - y.mean())).sum() / sxx
    intercept = y.mean() - slope * t.mean()
    se = math.sqrt(((y - intercept - slope * t) ** 2).sum() / (n - 2) / sxx)
    q = stats.t.ppf(1 - (1 - confidence) / 2, n - 2)
    return float(slope), (float(slope - q * se), float(slope + q * se))


def verdict(p, s) -> str:
    if p is None or not math.isfinite(p):
        return "not_testable"
    if p < SIGNIFICANCE_LEVEL and s != 0:
        return "significant_increase" if s > 0 else "significant_decrease"
    return "not_yet_significant" if p < SUGGESTIVE_LEVEL else "no_detectable_trend"


# ---------- pipeline ----------

@dataclass
class Result:
    status: str
    verdict: str
    coverage: dict
    slope_per_year: float | None = None
    slope_ci95: tuple | None = None
    p_value: float | None = None
    change_percent_of_mean: float | None = None
    ols_slope: float | None = None
    ols_ci95: tuple | None = None
    diagnostics: dict = field(default_factory=dict)


def analyze(series, start: str, end: str, min_valid_months: int = MIN_VALID_MONTHS) -> Result:
    """series: list of {"date": "YYYY-MM", "value": float | None}."""
    s0, s1 = month_index(start), month_index(end)
    points = sorted(
        ((p["date"], month_index(p["date"]), (month_index(p["date"]) - s0) / 12, float(p["value"]))
         for p in series
         if start <= p["date"] <= end and p["value"] is not None and math.isfinite(p["value"])),
        key=lambda x: x[1],
    )
    expected = s1 - s0 + 1
    coverage = {"expected": expected, "valid": len(points), "missing": expected - len(points)}
    if len(points) < min_valid_months:
        return Result("insufficient_data", "not_testable", coverage)
    anomalies, _ = deseasonalize(points)
    t = [p[2] for p in anomalies]
    y = [p[3] for p in anomalies]
    slope, intercept, ci = sens_slope(t, y)
    whitened, r1, applied, dropped = prewhiten(anomalies, slope)
    s, _, z, p = mann_kendall([q[3] for q in whitened])
    o_slope, o_ci = ols(t, y)
    mean = sum(q[3] for q in points) / len(points)
    span = (expected - 1) / 12
    return Result(
        "ok",
        verdict(p, s),
        coverage,
        slope_per_year=slope,
        slope_ci95=ci,
        p_value=p,
        change_percent_of_mean=(slope * span / mean * 100) if mean > 0 else None,
        ols_slope=o_slope,
        ols_ci95=o_ci,
        diagnostics={"mannKendallS": s, "mannKendallZ": z, "lag1Autocorrelation": r1, "prewhitened": applied,
                     "testedSampleSize": len(whitened), "droppedByPrewhitening": dropped},
    )
