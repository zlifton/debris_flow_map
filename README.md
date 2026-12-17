# debris_flow_map

A static web map of the July 2026 post-wildfire debris flows along SH-21 near Grandjean, Idaho.
Built from Idaho Geological Survey Staff Report 26-04 (Lifton, 2026). Portfolio project.

**Status: v0.1** (vector layers and attribute popups). Imagery comparison (v0.2) and the
"What this map does and doesn't tell you" panel (v0.3) are not built yet.

**Named user:** a highway maintenance engineer or emergency manager responsible for the SH-21
corridor after a wildfire.

## Run it
1. Put the original shapefiles in `data/raw/` (not committed).
2. `pip install geopandas shapely`
3. `python scripts/01_vectors.py`, then `python scripts/02_mrms.py` (writes `docs/data/*.geojson`)
   Optional, local only: put the Planet .tif files in `data/raw/planet/` and run `python scripts/03_imagery.py`
5. `python -m http.server -d docs 8000`, then open http://localhost:8000

## AI-use disclosure
This project is built with an AI coding assistant (Claude). The author reviews every file,
and runs the scripts on the real data. Not yet independently verified: see RELEASE_LOG.md.

## More
DATA_SOURCES.md (layer sources and licenses), RELEASE_LOG.md (changes).
Code license: MIT (planned; add LICENSE before publishing). Data keeps its own terms.
