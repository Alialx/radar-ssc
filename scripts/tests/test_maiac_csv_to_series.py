"""Tests for scripts/catalogue/maiac_csv_to_series.py (synthetic CSVs in a temp repo)."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1] / "catalogue"))
import maiac_csv_to_series as conv  # noqa: E402
from import_series import ImportError_, months_between  # noqa: E402

REGIONS = ["sarawak", "putrajaya"]
MONTHS = months_between(conv.START, conv.END)
HEADER = "regionId,shapeName,date,aod,valid,obs"


def rows(edit=None):
    out = []
    for rid in REGIONS:
        for i, m in enumerate(MONTHS):
            row = {"regionId": rid, "shapeName": rid.title(), "date": m,
                   "aod": f"{0.1 + i / 10000:.6f}", "valid": "0.95" if rid == "sarawak" else "0.4", "obs": "1.5"}
            if edit:
                row = edit(row)
            if row is not None:
                out.append(row)
    return out


def setup(tmp_path, data_rows, pixels=None):
    (tmp_path / "data").mkdir()
    (tmp_path / "data" / "catalogue.json").write_text(json.dumps({"regions": [{"id": r} for r in REGIONS]}))
    csv = tmp_path / "in.csv"
    csv.write_text("\n".join([HEADER] + [",".join(r[k] for k in conv.COLUMNS) for r in data_rows]) + "\n")
    px = tmp_path / "px.json"
    px.write_text(json.dumps(pixels or {"_source": "test", "sarawak": 1000, "putrajaya": 56}))
    return csv, px


def run(tmp_path, data_rows, pixels=None):
    csv, px = setup(tmp_path, data_rows, pixels)
    return conv.convert(csv, tmp_path, px, accessed="2026-11-15")


def test_converts_values_unchanged_with_nulls_only_where_missing(tmp_path):
    missing = lambda r: {**r, "aod": "", "valid": "0", "obs": "0"} if (r["regionId"], r["date"]) == ("putrajaya", "2001-06") else r  # noqa: E731
    docs = {d["regionId"]: d for d in run(tmp_path, rows(missing))}
    p = docs["putrajaya"]
    assert len(p["series"]) == 307 and p["period"] == {"start": "2000-03", "end": "2025-09"}
    assert [x["date"] for x in p["series"] if x["value"] is None] == ["2001-06"]
    assert p["series"][0] == {"date": "2000-03", "value": 0.1, "validFraction": 0.4, "obs": 1.5}  # low coverage kept, not nulled
    assert p["readiness"] == "limited" and "80%" in p["reason"]
    assert p["availableMonthFraction"] == round(306 / 307, 4) and p["highCoverageMonthFraction"] == 0
    s = docs["sarawak"]
    assert s["readiness"] == "ready" and s["reason"] is None and s["gridCellCount"] == 1000
    assert (s["variableId"], s["productId"], s["version"], s["units"]) == ("haze", "maiac-aod-monthly", "6.1", "AOD")
    assert s["source"]["doi"] == "10.5067/MODIS/MCD19A2.061" and len(s["source"]["csvSha256"]) == 64
    written = json.loads((tmp_path / "data/series/maiac-aod-monthly/sarawak.json").read_text())
    assert written["series"][5]["value"] == pytest.approx(0.1005)


@pytest.mark.parametrize("edit, pixels, message", [
    (lambda r: None if r["date"] == "2010-01" and r["regionId"] == "sarawak" else r, None, "consecutive months"),
    (lambda r: {**r, "regionId": "atlantis"} if r["regionId"] == "putrajaya" else r, None, "regions differ"),
    (lambda r: {**r, "valid": "1.2"} if r["date"] == "2005-05" else r, None, "between 0 and 1"),
    (lambda r: {**r, "obs": "-1"} if r["date"] == "2005-05" else r, None, "non-negative"),
    (lambda r: {**r, "aod": "abc"} if r["date"] == "2005-05" else r, None, "not a number"),
    (lambda r: {**r, "valid": "0"} if r["date"] == "2005-05" else r, None, "no pixel had a retrieval"),
    (None, {"sarawak": 1000, "putrajaya": 0}, "positive integer"),
    (None, {"sarawak": 1000}, "positive integer"),
])
def test_refuses_and_writes_nothing(tmp_path, edit, pixels, message):
    with pytest.raises(ImportError_, match=message):
        run(tmp_path, rows(edit), pixels)
    assert not (tmp_path / "data" / "series").exists()


def test_refuses_duplicate_region_month(tmp_path):
    data = rows()
    data.append(dict(data[10]))
    with pytest.raises(ImportError_, match="duplicate"):
        run(tmp_path, data)
    assert not (tmp_path / "data" / "series").exists()
