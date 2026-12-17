# Release log

## v0.1 - 2026-12-16
- Added `scripts/01_vectors.py`: five vector layers to GeoJSON (reproject, repair, simplify, add `fid`).
- Added MapLibre viewer with OSM basemap, layer toggles, and attribute popups.
- Deferred: imagery comparison (v0.2), limits panel (v0.3), MRMS layer, soil burn severity (classified data not provided).
- Not yet run or tested against the real data.

## v0.2 (in progress) - 2026-12-16
- Basemap selector: OpenTopoMap (default), OpenStreetMap, USGS Topo, USGS Imagery.
- Added `scripts/02_mrms.py` and the radar rainfall layer (cells with popups; off by default).
- Added `scripts/03_imagery.py` and local-only Planet imagery selector (one date at a time).
- Deferred: swipe comparison, limits panel (v0.3). Not yet run or tested.
