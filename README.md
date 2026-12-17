# debris_flow_map

An interactive web map of the July 2026 post-wildfire debris flows along State Highway 21 (SH-21) near Grandjean, Idaho. It is built from Idaho Geological Survey Staff Report 26-04 (Lifton, 2026) and is a portfolio project that demonstrates product practice for a geohazard map.

**Named user:** a highway maintenance engineer or emergency manager responsible for the SH-21 corridor after a wildfire. They need to see where debris flows ran, how conditions changed from before the fire to after the event, and how far to trust what the map shows.

## What the map shows

| Layer | Observed or modeled | Source |
|---|---|---|
| Debris-flow deposits (ground-mapped, SH-21) | Observed, July 2026 | IGS |
| Debris-flow paths (from satellite imagery) | Observed, July 2026 | IGS |
| Radar rainfall, 3 hours to 6 PM MDT July 22 | Estimated from radar | NOAA MRMS |
| Wapiti fire perimeter (2024) | Context | USGS |
| Burn severity, provisional satellite estimate (dNBR, 2024) | Context; not the final BAER map | USGS / USDA Forest Service |
| Channel segment and basin combined hazard at 24 mm/h | **Modeled** (2024 assessment, not an observation) | USGS |
| Planet imagery, Jul 11 / 20 / 24, 2026 (Grandjean area), with swipe comparison | Observed; **local copy only** | Planet |

Click any feature for its attributes. Basemaps: OpenTopoMap (default), OpenStreetMap, USGS Topo, USGS Imagery.

## Status

| Requirement | State |
|---|---|
| R1 Compare imagery at a site | Swipe built and tested locally by the author (v0.3); imagery stays local only; no automated test yet |
| R2 Attribute popups | Implemented; formal 10-feature check planned for v1.0 |
| R3 "What this map does and doesn't tell you" panel | Built (v0.4), not yet tested; text in docs/LIMITS.md, shown on load, reopen from the Layers panel |
| R4 Sources and licenses | DATA_SOURCES.md filled in; credits shown in the app |

Roadmap: v0.1 vectors and popups (done), v0.2 basemaps, rainfall, local imagery (done), v0.3 swipe comparison (done), v0.4 limits panel (done), v0.5 burn severity layer, v1.0 tests, documentation and deployment. See RELEASE_LOG.md.

## Run it locally

You need Python 3 with `geopandas`, `shapely` and `rasterio`. Imagery tiling also needs GDAL, which is easiest in a separate conda environment (`conda create -n gdaltools -c conda-forge gdal`).

1. Put the original inputs in `data/raw/` (not in the repository): five shapefiles (`Debris_Flow_Deposits`, `Debris_Flow_Paths`, `wap2024-perimeter`, `wap2024-segments`, `wap2024-basins`) the MRMS `.grib2` file, and the burn severity `..._dnbr6.tif`. Keep each shapefile's `.shx`, `.dbf` and `.prj` beside it.
2. `python scripts/01_vectors.py` and `python scripts/02_mrms.py` write `docs/data/*.geojson`.
3. Optional, local only: put the Planet `.tif` files in `data/raw/planet/`, make tiles with `python -m osgeo_utils.gdal2tiles --xyz -z 10-15 -w none -x --processes 4 <image>.tif docs/tiles/planet-<YYYYMMDD>` (one per image, run in the GDAL environment), then run `python scripts/03_imagery.py` to write `docs/tiles/imagery.json`.
4. `python -m http.server -d docs 8000`, then open http://localhost:8000. Stop the server with Ctrl+C.

## Folder structure

```
scripts/     data prep, one script per step (rerunnable)
data/raw/    original inputs; never edited, not committed
docs/        the website (index.html, app.js, style.css, LIMITS.md)
docs/data/   generated GeoJSON (committed)
docs/tiles/  local Planet tiles (never committed)
```

## What the scripts do

- `00_inspect.py` prints the format, CRS, extent, attributes and size of every input.
- `01_vectors.py` reprojects to WGS84, repairs invalid polygons, lightly simplifies the USGS layers, trims them to the 24 mm/h scenario fields, recomputes deposit and path lengths and areas in UTM (the originals were measured in Web Mercator, which distorts size), and adds a feature ID (`fid`). Original fields are kept for the observed layers.
- `02_mrms.py` crops the national rainfall grid to the study area and writes each cell as a polygon with its value.
- `03_imagery.py` writes the imagery list used by the app after the tiles are made.
- `04_sbs.py` colors the burn severity raster and writes `docs/data/sbs.png`. Its first run prints class counts and stops until the class names are filled in; it never guesses them.

## How the swipe works

Three maps are stacked and share one camera: a bottom map (basemap and the left image), a middle map (the right image, clipped by CSS to the right of the line), and a transparent top map that holds the vector layers and takes all mouse, touch and keyboard input.

## Data and licensing

- IGS data (deposits, paths) are public domain; IGS is a state agency. USGS and NOAA data are US federal data (terms still to be confirmed on their pages). See DATA_SOURCES.md.
- **Planet imagery is not published.** It comes from Planet's Education and Research Program, and public hosting is not cleared. Tiles and GeoTIFFs stay out of the repository (`.gitignore`). A public build shows no imagery section. Where imagery is shown, it carries "Imagery © 2026 Planet Labs Inc." and this citation: Planet Team, 2026, Planet Application Program Interface: In Space for Life on Earth. San Francisco, CA. https://api.planet.com.
- Code license: MIT (add a LICENSE file before publishing). Data keeps its own terms.

## Data disclaimer

The Idaho Geological Survey (IGS) provides these geographic data and any associated metadata "as is" without warranty of any kind, including but not limited to its completeness, fitness for a particular use, or accuracy of its content, positional or otherwise. Landslide location and attributes should be used as general information only, not for site-specific investigations. It is the sole responsibility of the user to determine the usability of the data for their purposes. In no event shall IGS have any liability whatsoever for payment of any consequential, incidental, indirect, special, or tort damages of any kind arising out of the use of or reliance on the geographic data or metadata. In providing these data or access to it, IGS assumes no obligation to assist the user in the use of such data or in the development, use, or maintenance of any applications applied to or associated with the data or metadata.

This map describes what happened in July 2026. It is not a forecast. The USGS hazard layers are model outputs from 2024.

## AI-use disclosure

This project was built with an AI coding assistant (Claude, by Anthropic). The author directed the work, supplied all data, ran every script on the real data, and reviews the code.

Checked so far: the vector script, the map and the imagery swipe ran locally on the author's data; the rainfall output matches the report (valid time 00:00 UTC July 23, window peak 0.89 in against the report's 0.8 to 0.9 in).

Not independently verified: the 10-feature popup test (R2) and imagery swipe (R1) have no automated tests yet (planned for v1.0); NOAA and USGS license terms still need confirming on their pages; positional accuracy of the mapped features and of the hazard model was not assessed; the code has not been checked for accessibility with assistive technology.

## Credits

Lifton, Z.M., 2026, July 2026 Post-Wildfire Debris Flows Impacting SH-21 near Grandjean, Idaho: Idaho Geological Survey Staff Report 26-04. King, J.M., Kostelnik, J., and Kean, J.W., 2025, 2024 Post-Wildfire Debris-Flow Hazard Assessments: USGS data release, https://doi.org/10.5066/P13GTMAX. NOAA Multi-Radar/Multi-Sensor System, https://registry.opendata.aws/noaa-mrms-pds. Basemaps: OpenStreetMap contributors, OpenTopoMap (CC-BY-SA), USGS The National Map.
