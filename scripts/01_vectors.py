#!/usr/bin/env python3
"""
01_vectors.py - Convert the five vector inputs to web-ready GeoJSON.

Input : data/raw/*.shp   (original files, never modified)
Output: docs/data/<layer>.geojson   (EPSG:4326, what MapLibre expects)

Steps applied to every layer (each is printed when the script runs):
  1. Read the shapefile and check it has a CRS.
  2. Keep all fields for the observed layers. For the two USGS layers keep
     only the 24 mm/h scenario fields (the scenario the report maps) plus a
     few basin descriptors, because the full 77-80 fields make the files too
     big for a phone.
  3. Deposits and paths: Shape_Leng / Shape_Area were computed in Web
     Mercator, which overstates size at this latitude. Add length/area
     recomputed in UTM 11N (EPSG:32611). Originals are kept.
  4. Reproject to EPSG:4326. (NAD83 is treated as WGS84; they differ by
     roughly a meter or two, negligible at this scale.)
  5. Repair invalid polygons (basins had 414) with shapely.make_valid.
  6. Simplify USGS layers slightly (tolerances below) to cut file size.
  7. Round USGS numeric values to 3 decimals and coordinates to 5 decimals
     (about 1 m).
  8. Add `fid` (1..n). The inputs have no ID field; popups use this one.

Run:  pip install geopandas shapely
      python scripts/01_vectors.py
"""
from pathlib import Path

import geopandas as gpd
from shapely import make_valid
from shapely.ops import unary_union

RAW = Path("data/raw")
OUT = Path("docs/data")
COORD_DECIMALS = 5
SCENARIO = "24mmh"  # combined hazard at 24 mm/h, as in the report's Figs. 2-3

USGS_KEEP = (
    [f"{p}_{SCENARIO}{s}" for p in ("H", "P", "V") for s in ("", "_LG")]
    + [f"Vmin_{SCENARIO}", f"Vmax_{SCENARIO}", "Area_km2", "Relief", "BurnRatio"]
)

# name -> (input file, fields to keep or None for all, simplify tolerance in degrees)
LAYERS = {
    "deposits": ("Debris_Flow_Deposits.shp", None, 0),
    "paths": ("Debris_Flow_Paths.shp", None, 0),
    "perimeter": ("wap2024-perimeter.shp", None, 0),
    "segments": ("wap2024-segments.shp", USGS_KEEP, 0.00002),  # about 2 m
    "basins": ("wap2024-basins.shp", USGS_KEEP, 0.00005),  # about 5 m
}


def repair(geom):
    """Make an invalid polygon valid, keeping only polygon parts."""
    fixed = make_valid(geom)
    if fixed.geom_type == "GeometryCollection":
        polys = [g for g in fixed.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
        fixed = unary_union(polys) if polys else geom.buffer(0)
    return fixed


def process(name, filename, keep, tolerance):
    gdf = gpd.read_file(RAW / filename)
    if gdf.crs is None:
        raise ValueError(f"{filename} has no CRS; stop and check the .prj file")
    print(f"\n{name}: {len(gdf)} features, input CRS EPSG:{gdf.crs.to_epsg()}")

    if keep:
        gdf = gdf[keep + ["geometry"]]

    if name in ("deposits", "paths"):
        utm = gdf.to_crs(32611)
        if gdf.geom_type.iloc[0] == "Polygon":
            gdf["area_m2_calc"] = utm.area.round(1)
            gdf["perimeter_m_calc"] = utm.length.round(1)
        else:
            gdf["length_m_calc"] = utm.length.round(1)

    gdf = gdf.to_crs(4326)

    bad = ~gdf.is_valid
    if bad.any():
        gdf.loc[bad, "geometry"] = gdf.loc[bad, "geometry"].apply(repair)
        print(f"  repaired {int(bad.sum())} invalid geometries")

    if tolerance:
        gdf["geometry"] = gdf.geometry.simplify(tolerance, preserve_topology=True)
        print(f"  simplified, tolerance {tolerance} degrees")

    if keep:  # USGS layers only
        gdf = gdf.round(3)

    gdf.insert(0, "fid", range(1, len(gdf) + 1))

    path = OUT / f"{name}.geojson"
    gdf.to_file(path, driver="GeoJSON", COORDINATE_PRECISION=COORD_DECIMALS)
    print(f"  wrote {path} ({path.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for layer, (file, fields, tol) in LAYERS.items():
        process(layer, file, fields, tol)
    print("\nDone. Check the file sizes above before committing.")
