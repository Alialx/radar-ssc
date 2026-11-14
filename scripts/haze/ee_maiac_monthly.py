"""MAIAC AOD (MCD19A2 v6.1) -> monthly state means, exported to Drive as CSV.

Per month: keep clear-sky, best-quality 550 nm retrievals, average them per 1 km pixel,
then take the area mean over each state. validFraction = share of the state's area with
at least one valid retrieval that month (same 80% rule as IMERG, applied in csv_to_series.py).
"""
import ee
from ee_common import START, END, malaysia_states, month_starts, export_csv

BAND = "Optical_Depth_055"   # scale 0.001, unitless
SCALE_FACTOR = 0.001


def clean(img):
    qa = img.select("AOD_QA")
    clear = qa.bitwiseAnd(0b111).eq(1)                  # bits 0-2: cloud mask = clear
    best = qa.rightShift(8).bitwiseAnd(0b1111).eq(0)    # bits 8-11: AOD QA = best quality
    return img.select(BAND).multiply(SCALE_FACTOR).updateMask(clear.And(best))


states = malaysia_states()
maiac = ee.ImageCollection("MODIS/061/MCD19A2_GRANULES").filterDate(START, END).filterBounds(states)


def per_month(d):
    d = ee.Date(d)
    month = maiac.filterDate(d, d.advance(1, "month")).map(clean)
    aod = month.mean().rename("aod")
    has = month.count().gt(0).unmask(0).rename("valid")   # 1 where any retrieval, 0 otherwise
    days = month.count().unmask(0).rename("obs")
    img = aod.addBands(has).addBands(days)
    out = img.reduceRegions(collection=states, reducer=ee.Reducer.mean(), scale=1000, tileScale=4)
    return out.map(lambda f: f.set("date", d.format("YYYY-MM")))


table = ee.FeatureCollection(month_starts().map(per_month)).flatten()
export_csv(table, "maiac_aod055_monthly_mys", ["shapeName", "date", "aod", "valid", "obs"])
