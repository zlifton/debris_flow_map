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

## v0.3 (in progress) - 2026-12-16
- Scope change: the imagery swipe (R1) moves from v0.2 to v0.3, and the limits panel (R3) from v0.3 to v0.4, because basemaps, rainfall and local imagery shipped first as v0.2. v1.0 is unchanged.
- Added swipe comparison: pick a left and a right Planet image, drag the line or use the slider (keyboard works).
- Added "Go to site" buttons (SH-21, Grandjean). Site bounds are approximate.
- Basemap credits are now a custom line, since the basemap lives in a separate map.
- Not yet run or tested. Known gap: July 20 and July 24 clips do not cover the SH-21 deposits.
