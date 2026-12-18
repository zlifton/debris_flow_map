# Release log

## v0.1 - 2026-12-16
- Added `scripts/01_vectors.py`: five vector layers to GeoJSON (reproject, repair, simplify, add `fid`).
- Added MapLibre viewer with OSM basemap, layer toggles, and attribute popups.
- Deferred: imagery comparison (v0.2), limits panel (v0.3), MRMS layer, soil burn severity (classified data not provided).
- Not yet run or tested against the real data.

## v0.2 - 2026-12-16
- Basemap selector: OpenTopoMap (default), OpenStreetMap, USGS Topo, USGS Imagery.
- Added `scripts/02_mrms.py` and the radar rainfall layer (cells with popups; off by default).
- Added `scripts/03_imagery.py` and local-only Planet imagery selector (one date at a time).
- Checked: 02_mrms.py output matches the report (valid time 00:00 UTC July 23; window peak 22.6 mm / 0.89 in vs the report's 0.8-0.9 in). The author confirmed the map runs locally with all layers.
- Not yet done: swipe comparison, limits panel. No automated tests yet.

## v0.3 - 2026-12-16
- Scope change: the imagery swipe (R1) moves from v0.2 to v0.3, and the limits panel (R3) from v0.3 to v0.4, because basemaps, rainfall and local imagery shipped first as v0.2. v1.0 is unchanged.
- Added swipe comparison: pick a left and a right Planet image, drag the line or use the slider (keyboard works).
- Added "Go to site" buttons (SH-21, Grandjean). Site bounds are approximate.
- Basemap credits are now a custom line, since the basemap lives in a separate map.
- Checked: the author tested the swipe locally; it works.
- Imagery covers the Grandjean area only, by design: SH-21 was mapped on the ground, Grandjean from imagery.

## v0.4 (in progress) - 2026-12-16
- Added the "What this map does and doesn't tell you" panel (R3): opens on every load, reopens from the Layers panel. Text is in docs/LIMITS.md (single source for the app and the repository), drawn from Staff Report 26-04 and the IGS data disclaimer.
- Not yet tested. No automated tests yet.

## v0.5 (in progress) - 2026-12-16
- Added the burn severity layer from the dnbr6 raster, shown as a colored image with a legend (off by default). Script: scripts/04_sbs.py.
- Scope note: the raster supplied is the provisional initial-assessment 6-class dNBR product, not the final BAER soil burn severity map. The layer is labeled "provisional satellite estimate" and LIMITS.md says so.
- Class names are not applied until confirmed from the raster legend; the script stops instead of guessing.
- Not yet run or tested.

## v0.6 (in progress) - 2026-12-18
- Scope change: Planet told the author the original GeoTIFFs cannot be displayed on the map; screenshots or JPEG images are allowed. The tile-based swipe is switched off (SHOW_PLANET_TILES = false in app.js; ENABLED = False in 03_imagery.py), and the code is kept.
- Added scripts/05_grandjean_jpegs.py: clips every Planet image to one shared Grandjean frame and saves matching JPEGs plus images.json in docs/images/grandjean/.
- Added a "Compare Grandjean satellite images" popup with left and right pickers and a swipe slider (drag or keyboard).
- LIMITS.md, README.md and DATA_SOURCES.md updated.
- Not yet run or tested.
