"""Tests for scripts/catalogue/import_series.py (synthetic files in a temp repo)."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1] / "catalogue"))
import import_series as imp  # noqa: E402

MONTHS = imp.months_between("2000-03", "2001-02")


def make_repo(tmp_path: Path, files: dict) -> Path:
    (tmp_path / "data" / "series" / "maiac-aod-monthly").mkdir(parents=True)
    (tmp_path / "lib" / "catalogue").mkdir(parents=True)
    catalogue = {
        "products": [{"id": "imerg-monthly"}],
        "variables": [{"id": "precipitation", "productId": "imerg-monthly"}, {"id": "haze", "reason": "pending"}],
        "regions": [{"id": "sarawak"}, {"id": "perlis"}],
        "readiness": [{"regionId": "sarawak", "variableId": "precipitation", "seriesPath": "series/imerg-monthly/sarawak.json"}],
        "citations": [{"id": "imerg-monthly"}],
    }
    (tmp_path / "data" / "catalogue.json").write_text(json.dumps(catalogue))
    for name, doc in files.items():
        (tmp_path / "data" / "series" / "maiac-aod-monthly" / f"{name}.json").write_text(json.dumps(doc))
    return tmp_path


def series_doc(region="sarawak", **over):
    doc = {
        "regionId": region, "variableId": "haze", "productId": "maiac-aod-monthly", "version": "6.1",
        "units": "AOD", "sourceUnits": "x", "gridCellCount": 900, "readiness": "ready", "reason": None,
        "period": {"start": MONTHS[0], "end": MONTHS[-1]},
        "series": [{"date": m, "value": 0.3, "validFraction": 0.95} for m in MONTHS],
    }
    doc.update(over)
    return doc


def test_import_adds_haze_and_keeps_rainfall(tmp_path):
    root = make_repo(tmp_path, {"sarawak": series_doc()})
    summary = imp.import_product("maiac-aod-monthly", root)
    cat = json.loads((root / "data" / "catalogue.json").read_text())
    assert summary["regions"] == 1
    haze = next(v for v in cat["variables"] if v["id"] == "haze")
    assert haze["productId"] == "maiac-aod-monthly" and "reason" not in haze
    assert {r["variableId"] for r in cat["readiness"]} == {"precipitation", "haze"}
    assert {p["id"] for p in cat["products"]} == {"imerg-monthly", "maiac-aod-monthly"}
    index = (root / "lib" / "catalogue" / "series.generated.ts").read_text()
    assert "series/imerg-monthly/sarawak.json" in index and "series/maiac-aod-monthly/sarawak.json" in index
    imp.import_product("maiac-aod-monthly", root)  # rerun replaces, never duplicates
    cat = json.loads((root / "data" / "catalogue.json").read_text())
    assert sum(r["variableId"] == "haze" for r in cat["readiness"]) == 1


@pytest.mark.parametrize("bad, message", [
    (series_doc(gridCellCount=None), "gridCellCount"),
    (series_doc(regionId="atlantis"), "unknown regionId"),
    (series_doc(readiness="limited"), "needs a reason"),
    (series_doc(series=[{"date": m, "value": 0.3} for m in MONTHS[1:]]), "every month"),
])
def test_refuses_bad_files(tmp_path, bad, message):
    root = make_repo(tmp_path, {"sarawak": bad})
    with pytest.raises(imp.ImportError_, match=message):
        imp.import_product("maiac-aod-monthly", root)


def test_maiac_keeps_low_coverage_months(tmp_path):
    low = series_doc(series=[{"date": m, "value": 0.3, "validFraction": 0.5, "obs": 0.7} for m in MONTHS])
    root = make_repo(tmp_path, {"sarawak": low})
    imp.import_product("maiac-aod-monthly", root)  # MAIAC sets minValidFraction None: no month is refused


def test_default_rule_still_refuses_low_coverage_values():
    low = series_doc(series=[{"date": m, "value": 0.3, "validFraction": 0.5} for m in MONTHS])
    with pytest.raises(imp.ImportError_, match="validFraction"):
        imp.check_file(low, "maiac-aod-monthly", "haze", {"sarawak"}, "sarawak.json")
