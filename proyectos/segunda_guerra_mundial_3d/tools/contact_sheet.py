#!/usr/bin/env python3
"""Extract a true 30-frame contact sheet and a native poster from the delivered MP4."""
from pathlib import Path
import argparse
import json
import subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser()
p.add_argument("--video", required=True)
p.add_argument("--out", required=True)
p.add_argument("--poster", required=True)
p.add_argument("--poster-time", type=float, default=4.0)
a = p.parse_args()
video = Path(a.video).resolve()
out = Path(a.out).resolve()
poster = Path(a.poster).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
poster.parent.mkdir(parents=True, exist_ok=True)
info = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_format","-of","json",str(video)], text=True))
duration = float(info["format"]["duration"])
frames = ROOT / "tmp" / "contact_frames"
frames.mkdir(parents=True, exist_ok=True)
times = [i * max(0, duration - 0.08) / 29 for i in range(30)]
for i, t in enumerate(times):
    subprocess.run(["ffmpeg","-y","-hide_banner","-loglevel","error","-ss",f"{t:.3f}","-i",str(video),
                    "-frames:v","1","-vf","scale=270:480","-q:v","2",str(frames/f"frame_{i:02d}.jpg")], check=True)
subprocess.run(["ffmpeg","-y","-hide_banner","-loglevel","error","-ss",str(a.poster_time),"-i",str(video),
                "-frames:v","1","-q:v","2",str(poster)], check=True)

W, H = 270, 480
LABEL, GAP, MARGIN, COLS = 32, 12, 24, 5
ROWS = 6
canvas = Image.new("RGB", (MARGIN*2 + COLS*W + (COLS-1)*GAP,
                           MARGIN*2 + ROWS*(H+LABEL) + (ROWS-1)*GAP), "#2B3A42")
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype(str(ROOT/"assets"/"fonts"/"BarlowCondensed-SemiBold.ttf"), 23)
for i, t in enumerate(times):
    row, col = divmod(i, COLS)
    x = MARGIN + col*(W+GAP)
    y = MARGIN + row*(H+LABEL+GAP)
    image = Image.open(frames/f"frame_{i:02d}.jpg").convert("RGB")
    canvas.paste(image, (x,y))
    draw.rectangle((x,y+H,x+W,y+H+LABEL), fill="#0B1F2E")
    draw.text((x+8,y+H+3), f"{t:05.2f} s", font=font, fill="#E6A23C")
canvas.save(out, quality=93)
print(f"Contact sheet: {out} {canvas.size}; poster: {poster}")
