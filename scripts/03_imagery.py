#!/usr/bin/env python3
"""
03_imagery.py - Cut the Planet GeoTIFFs into XYZ map tiles for the LOCAL map.

Input : data/raw/planet/<date>_..._3B_Visual_clip.tif
Output: docs/tiles/planet-<date>/{z}/{x}/{y}.png  and  docs/tiles/imagery.json
        (docs/tiles/ is in .gitignore: do NOT publish Planet tiles until the
        license question is settled.)

The app reads imagery.json to build its imagery list, so re-clipping an image
only needs: delete its folder in docs/tiles/, run this script again.

Uses gdal2tiles (part of GDAL). It must be on your PATH. Check with:
    gdal2tiles.py --help
No gdal2tiles? Make the tiles by hand in any GDAL shell (the OSGeo4W Shell that
comes with QGIS works), one command per image, with the folder named
planet-<YYYYMMDD>:
    gdal2tiles.py --xyz -z 10-15 -w none -x --processes 4 <image>.tif docs/tiles/planet-<YYYYMMDD>
Then run this script: it skips folders that exist and only writes imagery.json.
Tiles are PNG with transparency, zoom 10-15. At 3 m pixels, going deeper adds
file size but little detail (the map zooms in further on its own). Expect a large
folder per date; check the size. If your gdal2tiles lists a --tiledriver option,
WEBP tiles are smaller (add "--tiledriver", "WEBP" to the command below).

Run:  pip install rasterio
      python scripts/03_imagery.py
"""
import importlib.util
import json
import shutil
import subprocess
import sys
from pathlib import Path

import rasterio
from rasterio.warp import transform_bounds

SRC = Path("data/raw/planet")
OUT = Path("docs/tiles")
MIN_ZOOM, MAX_ZOOM = 10, 15
LABELS = {  # wording follows Staff Report 26-04
    "20260711": "Jul 11, 2026 (pre-event)",
    "20260720": "Jul 20, 2026",
    "20260724": "Jul 24, 2026 (post-event)",
}

# Planet told the author (December 2026) that the original imagery cannot be displayed
# on the map, so this tile step is switched off. Static JPEG copies are made by
# 05_grandjean_jpegs.py instead. Set ENABLED = True only for private experiments.
ENABLED = False
if not ENABLED:
    sys.exit("03_imagery.py is switched off (see ENABLED in the script).")

# Find a way to run gdal2tiles: on PATH, or through the GDAL Python package.
found = shutil.which("gdal2tiles.py") or shutil.which("gdal2tiles")
if importlib.util.find_spec("osgeo_utils"):
    # Preferred: on Windows a bare .py file cannot be run directly.
    runner = [sys.executable, "-m", "osgeo_utils.gdal2tiles"]
elif found and found.lower().endswith(".py"):
    runner = [sys.executable, found]
elif found:
    runner = [found]
else:
    runner = None  # fine if the tiles were already made by hand (see docstring)

OUT.mkdir(parents=True, exist_ok=True)
manifest = []
for tif in sorted(SRC.glob("*_3B_Visual_clip.tif")):
    date = tif.name[:8]
    image_id = f"planet-{date}"
    with rasterio.open(tif) as src:
        bounds = [round(v, 5) for v in transform_bounds(src.crs, "EPSG:4326", *src.bounds)]
    dest = OUT / image_id
    if dest.exists():
        print(f"{image_id}: tiles already exist, skipping (delete {dest} to rebuild)")
    else:
        if runner is None:
            sys.exit(f"gdal2tiles not found, and {dest} does not exist yet. "
                     "Make that folder by hand (see the top of this script), then rerun.")
        print(f"{image_id}: tiling {tif.name} ...")
        subprocess.run(
            [*runner, "--xyz", "-z", f"{MIN_ZOOM}-{MAX_ZOOM}", "-w", "none", "-x",
             "--processes", "4", str(tif), str(dest)],
            check=True,
        )
    manifest.append({
        "id": image_id,
        "label": LABELS.get(date, date),
        "bounds": bounds,  # west, south, east, north (WGS84)
        "minzoom": MIN_ZOOM,
        "maxzoom": MAX_ZOOM,
    })

(OUT / "imagery.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
print(f"\nWrote {OUT / 'imagery.json'} with {len(manifest)} images")
