"""Unit tests for the IMERG regional aggregation (synthetic grids only)."""

import sys
from pathlib import Path

import numpy as np
import pytest
from shapely.geometry import box

sys.path.insert(0, str(Path(__file__).parents[1] / "imerg"))
sys.path.insert(0, str(Path(__file__).parents[1] / "boundaries"))
import aggregate as ag  # noqa: E402

LON = np.round(np.arange(100.05, 101.0, 0.1), 2)  # 10 cells
LAT = np.round(np.arange(2.05, 3.0, 0.1), 2)  # 10 cells


def test_cell_fractions_whole_and_half_cells():
    frac = ag.cell_fractions(box(100.0, 2.0, 100.3, 2.2), LON, LAT)
    assert frac.sum() == pytest.approx(6.0)
    assert (frac > 0).sum() == 6
    half = ag.cell_fractions(box(100.0, 2.0, 100.05, 2.1), LON, LAT)
    assert half.max() == pytest.approx(0.5)


def test_constant_rate_converts_to_monthly_total():
    months = ["2024-01", "2024-02", "2023-02"]
    cube = np.full((3, LON.size, LAT.size), 0.5, dtype=np.float32)  # mm/hr
    r = ag.aggregate_region("x", box(100.0, 2.0, 101.0, 3.0), months, cube, LON, LAT)
    values = [s["value"] for s in r["series"]]
    assert values == [round(0.5 * 24 * 31, 1), round(0.5 * 24 * 29, 1), round(0.5 * 24 * 28, 1)]
    assert r["gridCellCount"] == 100 and r["readiness"] == "ready"


def test_month_missing_below_80_percent_valid_area():
    months = ["2024-01", "2024-02"]
    cube = np.full((2, LON.size, LAT.size), 1.0, dtype=np.float32)
    cube[0, :, :3] = np.nan  # ~30% of the area missing → invalid
    cube[1, :, :1] = np.nan  # ~10% missing → valid, mean of the rest
    r = ag.aggregate_region("x", box(100.0, 2.0, 101.0, 3.0), months, cube, LON, LAT)
    assert r["series"][0]["value"] is None
    assert r["series"][1]["value"] == round(1.0 * 24 * 29, 1)
    assert r["series"][1]["validFraction"] == pytest.approx(0.9, abs=0.01)


def test_slivers_do_not_count_as_whole_cells():
    # Cells touched vs area covered: Ready needs >= 20 cells of area, not 20 touched.
    months = ["2024-01"]
    cube = np.ones((1, LON.size, LAT.size), dtype=np.float32)
    r = ag.aggregate_region("strip", box(100.0, 2.0, 101.0, 2.25), months, cube, LON, LAT)
    assert r["gridCellCount"] == 30 and r["effectiveCellCount"] == pytest.approx(25.0)
    thin = ag.aggregate_region("thin", box(100.0, 2.0, 101.0, 2.15), months, cube, LON, LAT)
    assert thin["gridCellCount"] == 20 and thin["effectiveCellCount"] == pytest.approx(15.0)
    assert thin["readiness"] == "limited"


def test_small_region_is_limited_with_reason():
    months = ["2024-01"]
    cube = np.ones((1, LON.size, LAT.size), dtype=np.float32)
    r = ag.aggregate_region("tiny", box(100.0, 2.0, 100.2, 2.2), months, cube, LON, LAT)
    assert r["gridCellCount"] == 4
    assert r["readiness"] == "limited" and "grid cells" in r["reason"]
