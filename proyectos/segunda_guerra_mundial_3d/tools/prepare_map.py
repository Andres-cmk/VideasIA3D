#!/usr/bin/env python3
"""Prepare local, network-free map textures and real elevation for the Three.js scene."""
from pathlib import Path
import json
import math
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, sobel

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "assets" / "data"
OUT = ROOT / "assets" / "map"
OUT.mkdir(parents=True, exist_ok=True)
LON_MIN, LON_MAX = -12.0, 50.0
LAT_MIN, LAT_MAX = 35.0, 65.0
W = 1024
Z = 5
X0, X1 = 14, 20
Y0, Y1 = 8, 12
METERS_PER_UNIT = 220000.0
VERTICAL_EXAGGERATION = 12.0
MESH_WIDTH = 20.0


def merc(lon, lat):
    return ((lon + 180.0) / 360.0,
            (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0)


x0, y1 = merc(LON_MIN, LAT_MIN)
x1, y0 = merc(LON_MAX, LAT_MAX)
H = round(W * (y1 - y0) / (x1 - x0))
xs = np.linspace(x0, x1, W, dtype=np.float32)
ys = np.linspace(y0, y1, H, dtype=np.float32)
xx, yy = np.meshgrid(xs, ys)
lon = xx * 360.0 - 180.0
lat = np.degrees(np.arctan(np.sinh(np.pi * (1.0 - 2.0 * yy))))

# Merge the fixed local Terrarium tiles, then sample at the output grid.
tiles = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256, 3), dtype=np.uint8)
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        path = DATA / "terrain_z5" / f"{Z}_{x}_{y}.png"
        tile = np.asarray(Image.open(path).convert("RGB"))
        tiles[(y-Y0)*256:(y-Y0+1)*256, (x-X0)*256:(x-X0+1)*256] = tile
n = 2 ** Z
px = (xx * n - X0) * 256.0
py = (yy * n - Y0) * 256.0
channels = [map_coordinates(tiles[:, :, c].astype(np.float32), [py, px], order=1, mode="nearest") for c in range(3)]
height = channels[0] * 256.0 + channels[1] + channels[2] / 256.0 - 32768.0
height = np.clip(height, -8000.0, 6000.0).astype(np.float32)
height.tofile(OUT / "elevation_f32_le.bin")

# Natural Earth is equirectangular; resample it into the same Web Mercator grid.
source = Image.open(DATA / "NE1_50M_SR_W" / "NE1_50M_SR_W.tif").convert("RGB")
source_np = np.asarray(source)
source_h, source_w = source_np.shape[:2]
sx = (lon + 180.0) / 360.0 * source_w - 0.5
sy = (90.0 - lat) / 180.0 * source_h - 0.5
rgb = np.stack([map_coordinates(source_np[:, :, c].astype(np.float32), [sy, sx], order=1, mode="nearest") for c in range(3)], axis=-1)

# Warm, restrained land grade; sea colour comes from real elevation/bathymetry.
gray = rgb.mean(axis=2, keepdims=True)
rgb = gray + (rgb - gray) * 0.72
rgb = (rgb - 127.5) * 1.06 + 127.5
rgb *= np.array([1.04, 1.00, 0.91], dtype=np.float32)
# Baked low-sun relief, deliberately soft to avoid shimmering in camera moves.
smooth = gaussian_filter(height, sigma=1.2)
dy, dx = np.gradient(smooth)
azimuth = math.radians(315.0)
altitude = math.radians(20.0)
slope = np.pi / 2.0 - np.arctan(np.sqrt(dx * dx + dy * dy) * 0.015)
aspect = np.arctan2(-dx, dy)
shade = np.sin(altitude) * np.sin(slope) + np.cos(altitude) * np.cos(slope) * np.cos(azimuth - aspect)
shade = np.clip(0.82 + shade * 0.20, 0.68, 1.04)
rgb *= shade[:, :, None]

land = height > 0.0
depth = np.clip(-height / 4500.0, 0.0, 1.0)[:, :, None]
shallow = np.array([31.0, 90.0, 92.0], dtype=np.float32)
deep = np.array([11.0, 31.0, 46.0], dtype=np.float32)
sea = shallow * (1.0 - depth) + deep * depth
sea += (rgb - rgb.mean(axis=2, keepdims=True)) * 0.08
rgb = np.where(land[:, :, None], rgb, sea)
# A narrow, soft coastal shelf rather than a hard mask edge.
coast = np.clip((height + 180.0) / 360.0, 0.0, 1.0)[:, :, None]
rgb = sea * (1.0 - coast) + rgb * coast
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT / "albedo.jpg", quality=92, subsampling=0)

preview = np.clip((height + 8000.0) / 14000.0 * 255.0, 0, 255).astype(np.uint8)
Image.fromarray(preview).save(ROOT / "tmp" / "elevation_preview.png")
Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((512, round(512*H/W))).save(ROOT / "tmp" / "albedo_preview.jpg")

meta = {
    "width": W, "height": H,
    "bounds": {"lonMin": LON_MIN, "lonMax": LON_MAX, "latMin": LAT_MIN, "latMax": LAT_MAX},
    "projection": "Web Mercator",
    "meshWidth": MESH_WIDTH,
    "meshHeight": MESH_WIDTH * H / W,
    "metersPerUnit": METERS_PER_UNIT,
    "verticalExaggeration": VERTICAL_EXAGGERATION,
    "elevation": "elevation_f32_le.bin",
    "albedo": "albedo.jpg",
    "terrainZoom": Z,
    "credits": "Natural Earth 1:50m (public domain); AWS/Mapzen Terrarium z5 (attribution); routes schematic; relief ×12"
}
(OUT / "map_meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
print(json.dumps(meta, indent=2))
print(f"Elevación: mín {height.min():.1f} m, máx {height.max():.1f} m")
