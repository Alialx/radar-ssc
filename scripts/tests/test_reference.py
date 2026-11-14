"""Cross-check the Python reference against independent library implementations."""

import sys
from pathlib import Path

import numpy as np
import pymannkendall as pmk
import pytest
from scipy import stats

sys.path.insert(0, str(Path(__file__).parents[1] / "reference"))
import radar_stats as rs  # noqa: E402


def test_sens_slope_matches_scipy_theilslopes():
    rng = np.random.default_rng(0)
    t = np.arange(150) / 12
    y = 2.0 * t + rng.normal(0, 3, t.size)
    slope, intercept, (lo, hi) = rs.sens_slope(list(t), list(y))
    ref = stats.theilslopes(y, t, alpha=0.95)
    assert slope == pytest.approx(ref.slope, rel=1e-12)
    assert intercept == pytest.approx(ref.intercept, rel=1e-12)
    assert lo == pytest.approx(ref.low_slope, rel=1e-12)
    assert hi == pytest.approx(ref.high_slope, rel=1e-12)


def test_sens_slope_ci_with_ties_matches_scipy():
    rng = np.random.default_rng(1)
    t = np.arange(130) / 12
    y = np.round(1.5 * t + rng.normal(0, 4, t.size))  # many exact ties
    _, _, (lo, hi) = rs.sens_slope(list(t), list(y))
    ref = stats.theilslopes(y, t, alpha=0.95)
    assert (lo, hi) == pytest.approx((ref.low_slope, ref.high_slope), rel=1e-12)


def test_mann_kendall_matches_pymannkendall():
    rng = np.random.default_rng(2)
    y = np.round(0.05 * np.arange(200) + rng.normal(0, 2, 200), 1)
    s, var, z, p = rs.mann_kendall(list(y))
    ref = pmk.original_test(y)
    assert s == ref.s
    assert var == pytest.approx(ref.var_s, rel=1e-12)
    assert z == pytest.approx(ref.z, rel=1e-12)
    assert p == pytest.approx(ref.p, rel=1e-10)


def test_ols_matches_linregress():
    rng = np.random.default_rng(3)
    t = np.arange(140) / 12
    y = -1.2 * t + rng.normal(0, 2, t.size)
    slope, (lo, hi) = rs.ols(t, y)
    ref = stats.linregress(t, y)
    q = stats.t.ppf(0.975, t.size - 2)
    assert slope == pytest.approx(ref.slope, rel=1e-12)
    assert (lo, hi) == pytest.approx((ref.slope - q * ref.stderr, ref.slope + q * ref.stderr), rel=1e-12)


def _series(values, start="2001-01"):
    y, m = int(start[:4]), int(start[5:])
    out = []
    for v in values:
        out.append({"date": f"{y:04d}-{m:02d}", "value": v})
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def test_planted_trend_recovered_and_short_record_untestable():
    rng = np.random.default_rng(4)
    n = 240
    values = 200 + 3.0 * np.arange(n) / 12 + 80 * np.sin(2 * np.pi * np.arange(n) / 12) + rng.normal(0, 15, n)
    series = _series(list(values))
    r = rs.analyze(series, series[0]["date"], series[-1]["date"])
    assert r.verdict == "significant_increase"
    assert r.slope_ci95[0] < 3.0 < r.slope_ci95[1]
    short = rs.analyze(series[:119], series[0]["date"], series[118]["date"])
    assert short.verdict == "not_testable" and short.p_value is None
