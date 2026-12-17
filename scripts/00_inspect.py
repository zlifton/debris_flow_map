#!/usr/bin/env python3
"""
00_inspect.py - Print a factual inventory of every input file.

What it does
  Walks a folder, and for each file reports what is actually in it:
    - Shapefiles: CRS, feature count, geometry types, extent, attribute
      columns (name, type, null count), first rows, missing sidecar files.
    - Rasters (GeoTIFF, GRIB2): driver, CRS, size, bands, resolution,
      extent, nodata, tiling/overviews, and value range for small grids.
    - PDFs / anything else: file size only.
  It changes nothing. It writes the same report to inventory.txt.

How to run
  pip install geopandas rasterio
  python scripts/00_inspect.py data/raw

  Then paste the contents of inventory.txt back into the chat.
"""
import argparse
from pathlib import Path

import geopandas as gpd
import rasterio
from rasterio.warp import transform_bounds

SHP_SIDECARS = [".shx", ".dbf", ".prj", ".cpg"]
RASTER_EXTS = {".tif", ".tiff", ".grib2", ".grb2", ".grib"}
lines = []


def out(text=""):
    """Print a line and remember it for inventory.txt."""
    print(text)
    lines.append(text)


def human(num_bytes):
    """Turn a byte count into a readable size."""
    size = float(num_bytes)
    for unit in ["B", "KB", "MB", "GB"]:
        if size < 1024 or unit == "GB":
            return f"{size:.1f} {unit}"
        size /= 1024


def fmt_bounds(bounds):
    return ", ".join(f"{v:.5f}" for v in bounds)


def inspect_vector(path):
    # Size of the .shp plus every sidecar file that sits next to it.
    total = path.stat().st_size
    missing = []
    for ext in SHP_SIDECARS:
        side = path.with_suffix(ext)
        if side.exists():
            total += side.stat().st_size
        else:
            missing.append(ext)
    out(f"  Format: ESRI Shapefile   Total size with sidecars: {human(total)}")
    out(f"  Missing sidecar files: {', '.join(missing) if missing else 'none'}")

    gdf = gpd.read_file(path)
    out(f"  Features: {len(gdf)}")
    out(f"  Geometry types: {sorted(gdf.geom_type.dropna().unique().tolist())}")
    out(f"  Empty geometries: {int(gdf.geometry.is_empty.sum())}   "
        f"Invalid geometries: {int((~gdf.geometry.is_valid).sum())}")

    if gdf.crs is None:
        out("  CRS: NONE DEFINED (.prj missing or unreadable)")
    else:
        out(f"  CRS: {gdf.crs.name}  (EPSG: {gdf.crs.to_epsg()})")
        out(f"  Extent, native CRS (minx, miny, maxx, maxy): "
            f"{fmt_bounds(gdf.total_bounds)}")
        wgs = gdf.to_crs(4326).total_bounds
        out(f"  Extent, WGS84 lon/lat: {fmt_bounds(wgs)}")

    out("  Attributes (name | dtype | nulls):")
    for col in gdf.columns:
        if col == "geometry":
            continue
        out(f"    {col} | {gdf[col].dtype} | {int(gdf[col].isna().sum())}")

    out("  First 3 rows (attributes only):")
    sample = gdf.drop(columns="geometry").head(3)
    for _, row in sample.iterrows():
        out("    " + str(row.to_dict()))


def inspect_raster(path):
    out(f"  Size on disk: {human(path.stat().st_size)}")
    with rasterio.open(path) as src:
        out(f"  Driver: {src.driver}")
        out(f"  Dimensions: {src.width} x {src.height} px, {src.count} band(s), "
            f"dtype {src.dtypes[0]}")
        out(f"  Pixel size (native units): {src.res}")
        out(f"  Nodata: {src.nodata}")
        out(f"  Tiled: {src.profile.get('tiled', 'n/a')}   "
            f"Compression: {src.compression}   "
            f"Overviews: {src.overviews(1) if src.count else 'n/a'}")

        if src.crs is None:
            out("  CRS: NONE DEFINED")
        else:
            out(f"  CRS: {src.crs.to_string()}")
            out(f"  Extent, native CRS (left, bottom, right, top): "
                f"{fmt_bounds(src.bounds)}")
            wgs = transform_bounds(src.crs, "EPSG:4326", *src.bounds)
            out(f"  Extent, WGS84 lon/lat: {fmt_bounds(wgs)}")

        # Metadata tags. For GRIB2 these hold the variable name, units and
        # valid time, so print them instead of assuming what they are.
        for i in range(1, min(src.count, 3) + 1):
            out(f"  Band {i} description: {src.descriptions[i - 1]}")
            out(f"  Band {i} tags: {src.tags(i)}")
        out(f"  Dataset tags: {src.tags()}")

        # Value range only for small grids (reading a big image is slow).
        if src.width * src.height <= 25_000_000:
            data = src.read(1, masked=True)
            out(f"  Band 1 value range (masked): min {data.min()}, "
                f"max {data.max()}, mean {data.mean():.3f}")
            out("  NOTE: if nodata is None above, special 'missing' codes "
                "(e.g. negative values) would show up in this range.")
        else:
            out("  Value range skipped (large raster).")


def main():
    parser = argparse.ArgumentParser(description="Inventory input files.")
    parser.add_argument("folder", help="Folder holding the input files")
    parser.add_argument("--out", default="inventory.txt")
    args = parser.parse_args()

    folder = Path(args.folder)
    files = sorted(p for p in folder.rglob("*") if p.is_file())
    out(f"Inventory of {folder.resolve()}")
    out(f"{len(files)} files found")
    out("=" * 70)

    for path in files:
        ext = path.suffix.lower()
        # Sidecar files are reported under their .shp, so skip them here.
        if ext in SHP_SIDECARS + [".sbn", ".sbx", ".xml", ".qix"]:
            continue
        out(f"\n{path.name}")
        try:
            if ext == ".shp":
                inspect_vector(path)
            elif ext in RASTER_EXTS:
                inspect_raster(path)
            else:
                out(f"  Size on disk: {human(path.stat().st_size)}  "
                    "(not inspected; use pdftotext for PDFs)")
        except Exception as err:  # report the failure instead of hiding it
            out(f"  ERROR reading file: {err}")

    Path(args.out).write_text("\n".join(lines), encoding="utf-8")
    print(f"\nReport also saved to {args.out}")


if __name__ == "__main__":
    main()
