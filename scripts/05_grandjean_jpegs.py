#!/usr/bin/env python3
"""
05_grandjean_jpegs.py - Make small, matching JPEG pictures of the Grandjean area
from the Planet images, for the "Compare Grandjean satellite images" popup.

Input : data/raw/planet/*_3B_Visual_clip.tif   (original GeoTIFFs; never published)
        data/raw/grandjean_area.shp            (optional polygon; see AREA_FILE)
Output: docs/images/grandjean/planet-<date>.jpg   (these ARE committed and published)
        docs/images/grandjean/images.json         (frame size, bounds, labels)

Why JPEGs: Planet told the author the original GeoTIFFs cannot be displayed on the
map, but screenshots or JPEG images may be used.

How the pictures line up: every image is clipped to ONE shared frame and resampled
onto ONE shared pixel grid, so all JPEGs have the same size and cover exactly the
same ground. The popup can then stack them with no georeferencing.

Steps:
  1. Pick the Grandjean area: the polygon in AREA_FILE if it exists, otherwise
     AREA_BOUNDS. For a polygon, its bounding rectangle is used (a JPEG is a
     rectangle, so one frame is the simplest way to keep every image identical).
  2. Shrink the frame to the part that ALL images cover, so no JPEG has empty edges.
  3. Warp each image onto the shared grid (UTM 11N, bilinear), keep red, green, blue.
  4. Save each as a JPEG. Width is capped at MAX_WIDTH pixels.
  5. Print the percent of empty pixels for each image (should be 0).

Run (from the project root):  pip install rasterio geopandas numpy pillow
                              python scripts/05_grandjean_jpegs.py
"""
import json
import math
import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.warp import Resampling, transform_bounds

SRC = Path("data/raw/planet")
OUT = Path("docs/images/grandjean")
AREA_FILE = Path("data/raw/grandjean_area.shp")  # optional: draw a polygon in ArcGIS Pro
AREA_BOUNDS = (-115.24, 44.14, -115.09, 44.23)  # west, south, east, north (eyeballed; adjust)
MAX_WIDTH = 1600  # pixels
QUALITY = 85  # JPEG quality
CRS = "EPSG:32611"
LABELS = {  # wording follows Staff Report 26-04
    "20260711": "Jul 11, 2026 (pre-event)",
    "20260720": "Jul 20, 2026",
    "20260724": "Jul 24, 2026 (post-event)",
}

files = sorted(SRC.glob("*_3B_Visual_clip.tif"))
if not files:
    sys.exit(f"No *_3B_Visual_clip.tif files found in {SRC}")

# 1. The area, converted to UTM.
if AREA_FILE.exists():
    west, south, east, north = gpd.read_file(AREA_FILE).to_crs(4326).total_bounds
else:
    west, south, east, north = AREA_BOUNDS
left, bottom, right, top = transform_bounds("EPSG:4326", CRS, west, south, east, north)

# 2. Keep only the frame that every image covers.
for f in files:
    with rasterio.open(f) as src:
        if src.crs.to_string() != CRS:
            sys.exit(f"{f.name} is not {CRS}; the script expects UTM 11N")
        l, b, r, t = src.bounds
        left, bottom, right, top = max(left, l), max(bottom, b), min(right, r), min(top, t)
if left >= right or bottom >= top:
    sys.exit("The images and the area do not overlap. Check AREA_BOUNDS or AREA_FILE.")

# One shared pixel grid, snapped inward so it stays inside every image.
res = max(3.0, (right - left) / MAX_WIDTH)
left, right = math.ceil(left / res) * res, math.floor(right / res) * res
bottom, top = math.ceil(bottom / res) * res, math.floor(top / res) * res
width, height = round((right - left) / res), round((top - bottom) / res)
transform = from_origin(left, top, res, res)
print(f"Frame: {width} x {height} px at {res:.1f} m ({width * res / 1000:.1f} x {height * res / 1000:.1f} km)")

OUT.mkdir(parents=True, exist_ok=True)
images = []
for f in files:
    date = f.name[:8]
    # 3. Warp onto the shared grid.
    with rasterio.open(f) as src, WarpedVRT(
            src, crs=CRS, transform=transform, width=width, height=height,
            resampling=Resampling.bilinear) as vrt:
        data = vrt.read(list(range(1, min(vrt.count, 4) + 1)))
    alpha = data[3] if data.shape[0] == 4 else np.full((height, width), 255, dtype="uint8")
    rgb = np.moveaxis(data[:3], 0, -1).copy()
    rgb[alpha == 0] = 128  # grey where an image has no data
    # 4. Save the JPEG.
    path = OUT / f"planet-{date}.jpg"
    Image.fromarray(rgb, "RGB").save(path, "JPEG", quality=QUALITY, optimize=True)
    # 5. Report.
    print(f"{path.name}: {path.stat().st_size / 1e3:.0f} KB, {100 * np.mean(alpha == 0):.1f}% empty pixels")
    images.append({
        "file": f"images/grandjean/{path.name}",
        "label": LABELS.get(date, date),
        "date": f"{date[:4]}-{date[4:6]}-{date[6:]}",
    })

bounds = [round(v, 5) for v in transform_bounds(CRS, "EPSG:4326", left, bottom, right, top)]
meta = {"width": width, "height": height, "bounds": bounds, "images": images}
(OUT / "images.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
print(f"Frame bounds (lon/lat): {bounds}\nWrote {OUT / 'images.json'}")
