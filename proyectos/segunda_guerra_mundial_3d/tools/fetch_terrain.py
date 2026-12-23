#!/usr/bin/env python3
"""Download the small, fixed set of AWS Terrarium tiles used by this film."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
import json
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "data" / "terrain_z5"
OUT.mkdir(parents=True, exist_ok=True)
TILES = [(5, x, y) for x in range(14, 21) for y in range(8, 13)]

def fetch(tile):
    z, x, y = tile
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    path = OUT / f"{z}_{x}_{y}.png"
    if not path.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "VideosIA3D-local-educational-film/1.0"})
        with urllib.request.urlopen(req, timeout=45) as response:
            path.write_bytes(response.read())
    return {"z": z, "x": x, "y": y, "url": url, "file": str(path.relative_to(ROOT))}

with ThreadPoolExecutor(max_workers=6) as pool:
    records = list(pool.map(fetch, TILES))
log = {
    "downloaded": str(date.today()),
    "provider": "AWS Open Data Terrain Tiles, Terrarium format",
    "attribution": "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
    "tiles": records,
}
(ROOT / "assets" / "data" / "terrain_sources.json").write_text(
    json.dumps(log, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
)
print(f"Terrain tiles ready: {len(records)}")
