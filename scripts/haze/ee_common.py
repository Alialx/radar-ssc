"""Shared Earth Engine setup for the haze scripts (run in Colab).

    import ee; ee.Authenticate(); ee.Initialize(project="YOUR_GCP_PROJECT")
"""
import ee

START, END = "2000-03-01", "2025-10-01"   # MAIAC starts 2000-02-24; end matches IMERG's last month
DRIVE_FOLDER = "radar_haze"


def malaysia_states():
    """geoBoundaries ADM1 for Malaysia (16 units). Check the EE copy's vintage against
    data/regions/malaysia-adm1.geo.json (MYS-ADM1-15666254); upload that file as an asset if they differ."""
    fc = ee.FeatureCollection("WM/geoLab/geoBoundaries/600/ADM1").filter(ee.Filter.eq("shapeGroup", "MYS"))
    return fc.select(["shapeName"])


def month_starts():
    n = ee.Date(END).difference(ee.Date(START), "month").round()
    return ee.List.sequence(0, n.subtract(1)).map(lambda i: ee.Date(START).advance(i, "month"))


def export_csv(fc, name, selectors):
    task = ee.batch.Export.table.toDrive(
        collection=fc, description=name, folder=DRIVE_FOLDER,
        fileNamePrefix=name, fileFormat="CSV", selectors=selectors)
    task.start()
    print("started", name, task.id)
    return task
