#!/usr/bin/env python3
"""
02_mrms.py - Crop the MRMS 3-hour rainfall grid to the study area and write each
grid cell as a GeoJSON polygon, so the map can color it and show exact values.

Input : data/raw/MRMS_MultiSensor_QPE_03H_Pass1_00.00_20260723-000000.grib2
Output: docs/data/mrms.geojson

Steps:
  1. Read a window around the Wapiti fire (BOUNDS below) from the national grid.
  2. Drop cells with negative values. The inventory showed a minimum of -3.0 and
     no nodata value set, so negatives look like "no coverage" codes. Confirm
     this against NOAA's MRMS documentation.
  3. Turn each remaining 0.01-degree cell into a square polygon.
  4. Treat the GRIB grid as EPSG:4326. (GDAL reads it with an unnamed datum; a
     difference this small is invisible at 1 km cells.)
  5. Add precip_in_3h_calc (mm / 25.4) to compare with the report's inches,
     and fid.

Run:  pip install geopandas rasterio shapely
      python scripts/02_mrms.py
"""
from datetime import datetime, timezone
from pathlib import Path

import geopandas as gpd
import rasterio
from rasterio.windows import from_bounds
from shapely.geometry import box

SRC = Path("data/raw/MRMS_MultiSensor_QPE_03H_Pass1_00.00_20260723-000000.grib2")
OUT = Path("docs/data/mrms.geojson")
BOUNDS = (-115.45, 44.00, -114.90, 44.45)  # west, south, east, north

with rasterio.open(SRC) as src:
    window = from_bounds(*BOUNDS, transform=src.transform).round_offsets().round_lengths()
    data = src.read(1, window=window)
    transform = src.window_transform(window)
    valid_time = datetime.fromtimestamp(int(src.tags(1)["GRIB_VALID_TIME"]), tz=timezone.utc)

rows, dropped = [], 0
for r in range(data.shape[0]):
    for c in range(data.shape[1]):
        value = float(data[r, c])
        if value < 0:
            dropped += 1
            continue
        x0, y0 = transform * (c, r)  # top-left corner of the cell
        x1, y1 = transform * (c + 1, r + 1)  # bottom-right corner
        rows.append({
            "precip_mm_3h": round(value, 2),
            "precip_in_3h_calc": round(value / 25.4, 2),
            "valid_time_utc": valid_time.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "geometry": box(x0, y1, x1, y0),
        })

gdf = gpd.GeoDataFrame(rows, crs="EPSG:4326")
gdf.insert(0, "fid", range(1, len(gdf) + 1))
OUT.parent.mkdir(parents=True, exist_ok=True)
gdf.to_file(OUT, driver="GeoJSON", COORDINATE_PRECISION=5)
print(f"Valid time {valid_time.isoformat()}; {len(gdf)} cells kept, {dropped} negative cells dropped")
print(f"Max in window: {gdf.precip_mm_3h.max()} mm ({gdf.precip_in_3h_calc.max()} in)")
print(f"Wrote {OUT} ({OUT.stat().st_size / 1e6:.2f} MB)")
