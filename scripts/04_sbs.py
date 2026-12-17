#!/usr/bin/env python3
"""
04_sbs.py - Turn the burn severity raster (dnbr6) into a colored picture for the map.

Input : data/raw/provisional_..._dnbr6.tif  (30 m, EPSG:32611, codes 1-5, 0 = nodata)
Output: docs/data/sbs.png   colored image, transparent where there is no data
        docs/data/sbs.json  image corner coordinates and legend

IMPORTANT: this is the provisional initial-assessment (Provisional IA) satellite
product. It is NOT the final soil burn severity map the Forest Service BAER team
adjusted with field observations.

Use it in two steps:
  1. Run it once. It prints each class code with its pixel count and area, then
     stops, because CLASS_NAMES below is empty. The portal's glossary names six
     classes for this product (unburned to low, low, moderate, high, increased
     greenness, non-processing mask) but does not give their codes, so do not
     guess. Read the codes from the raster's legend in ArcGIS Pro or from the
     product metadata.
  2. Fill in CLASS_NAMES and run again.

Steps: read, reproject to Web Mercator with nearest-neighbor (no blending of
class values), color each class, write the PNG, and write the corner coordinates
MapLibre needs to place the picture.

Run:  pip install rasterio numpy pillow
      python scripts/04_sbs.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.warp import Resampling, calculate_default_transform, reproject, transform_bounds

SRC = Path("data/raw/provisional_id4415011520520240725_10031596_20230914_20240924_dnbr6.tif")
OUT = Path("docs/data")

# Fill in after checking the legend. Example format: {1: "Low", 2: "Moderate"}
CLASS_NAMES = {
    1: "Unburned to low",
    2: "Low",
    3: "Moderate",
    4: "High",
    5: "Increased greenness",
}

COLORS = {  # sequential purples for severity, so it does not clash with the yellow-red hazard layers
    "Unburned to low": "#efedf5",
    "Low": "#bcbddc",
    "Moderate": "#807dba",
    "High": "#4a1486",
    "Increased greenness": "#80cdc1",
    "Non-processing mask": "#bdbdbd",
}

with rasterio.open(SRC) as src:
    data = src.read(1)
    pixel_km2 = abs(src.res[0] * src.res[1]) / 1e6
    codes, counts = np.unique(data[data != 0], return_counts=True)
    print(f"{'code':>4} {'pixels':>10} {'km2':>9} {'% of mapped':>12}")
    for code, count in zip(codes, counts):
        print(f"{code:>4} {count:>10} {count * pixel_km2:>9.1f} {100 * count / counts.sum():>11.1f}%")

    missing = [int(c) for c in codes if int(c) not in CLASS_NAMES]
    if missing:
        sys.exit(f"\nStopped: no name for code(s) {missing}. Fill in CLASS_NAMES, then rerun.")

    # Reproject to Web Mercator with nearest-neighbor so class codes are never blended.
    transform, width, height = calculate_default_transform(
        src.crs, "EPSG:3857", src.width, src.height, *src.bounds)
    warped = np.zeros((height, width), dtype="uint8")
    reproject(source=data, destination=warped, src_transform=src.transform, src_crs=src.crs,
              dst_transform=transform, dst_crs="EPSG:3857", src_nodata=0, dst_nodata=0,
              resampling=Resampling.nearest)

left, top = transform * (0, 0)
right, bottom = transform * (width, height)

rgba = np.zeros((height, width, 4), dtype="uint8")  # fully transparent to start
for code, name in CLASS_NAMES.items():
    hex_color = COLORS.get(name, "#999999").lstrip("#")
    rgba[warped == code] = [int(hex_color[i:i + 2], 16) for i in (0, 2, 4)] + [255]

OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray(rgba, "RGBA").save(OUT / "sbs.png", optimize=True)

west, south, east, north = transform_bounds("EPSG:3857", "EPSG:4326", left, bottom, right, top)
meta = {
    "coordinates": [[west, north], [east, north], [east, south], [west, south]],
    "classes": [{"code": int(c), "name": CLASS_NAMES[int(c)], "color": COLORS.get(CLASS_NAMES[int(c)], "#999999")}
                for c in codes],
}
(OUT / "sbs.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
print(f"\nWrote {OUT / 'sbs.png'} ({(OUT / 'sbs.png').stat().st_size / 1e3:.0f} KB) and {OUT / 'sbs.json'}")
