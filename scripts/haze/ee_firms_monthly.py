"""FIRMS active-fire pixels per month (context only, never a cause).

The EE "FIRMS" collection is MODIS-based, rasterised at 1 km, from 2000-11, with bands
T21 (brightness) and confidence. It has NO fire radiative power: for FRP, download the
FIRMS archive (MODIS/VIIRS CSVs) from firms.modaps.eosdis.nasa.gov with a MAP_KEY.

Regions: the 16 Malaysian states plus the Indonesian provinces that usually source
transboundary haze. Check the shapeName spellings in the EE table before running.
"""
import ee
from ee_common import START, END, malaysia_states, month_starts, export_csv

MIN_CONFIDENCE = 50
IDN_SOURCES = ["Riau", "Jambi", "Sumatera Selatan", "Kalimantan Barat", "Kalimantan Tengah"]

idn = (ee.FeatureCollection("WM/geoLab/geoBoundaries/600/ADM1")
       .filter(ee.Filter.eq("shapeGroup", "IDN"))
       .filter(ee.Filter.inList("shapeName", IDN_SOURCES)).select(["shapeName"]))
print("Indonesian provinces matched:", idn.aggregate_array("shapeName").getInfo())
regions = malaysia_states().merge(idn)

firms = ee.ImageCollection("FIRMS").filterDate(START, END).select("confidence")


def per_month(d):
    d = ee.Date(d)
    fire = firms.filterDate(d, d.advance(1, "month")).map(lambda i: i.gte(MIN_CONFIDENCE).selfMask())
    img = fire.sum().unmask(0).rename("fire_pixel_days")    # fire-detected pixel-days in the month
    out = img.reduceRegions(collection=regions, reducer=ee.Reducer.sum(), scale=1000, tileScale=4)
    return out.map(lambda f: f.set("date", d.format("YYYY-MM")))


table = ee.FeatureCollection(month_starts().map(per_month)).flatten()
export_csv(table, "firms_modis_monthly", ["shapeName", "date", "fire_pixel_days"])
