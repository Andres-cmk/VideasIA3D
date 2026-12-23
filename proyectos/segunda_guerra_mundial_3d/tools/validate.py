#!/usr/bin/env python3
"""Independent delivery checks for the final MP4 and editable project."""
from pathlib import Path
import argparse
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser()
p.add_argument("--video", required=True)
p.add_argument("--report", required=True)
p.add_argument("--draft", action="store_true")
a = p.parse_args()
video = Path(a.video).resolve()
report_path = Path(a.report).resolve()
checks = {}

def run(cmd):
    return subprocess.run(cmd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

probe = run(["ffprobe","-v","error","-show_format","-show_streams","-of","json",str(video)])
assert probe.returncode == 0, probe.stderr
info = json.loads(probe.stdout)
streams = info["streams"]
v = next(s for s in streams if s["codec_type"] == "video")
audio = next(s for s in streams if s["codec_type"] == "audio")
subs = [s for s in streams if s["codec_type"] == "subtitle"]
duration = float(info["format"]["duration"])
expected = (540,960,"15/1") if a.draft else (1080,1920,"30/1")
checks["duration_45_60"] = 45 <= duration <= 60
checks["dimensions_fps"] = (v["width"],v["height"],v["r_frame_rate"]) == expected
checks["h264_high"] = v["codec_name"] == "h264" and v.get("profile") == "High"
checks["aac"] = audio["codec_name"] == "aac"
checks["optional_spanish_mov_text"] = any(s["codec_name"] == "mov_text" and s.get("tags",{}).get("language") == "spa" and s.get("disposition",{}).get("default") == 0 for s in subs)
raw = video.read_bytes()[:2_000_000]
checks["faststart_moov_before_mdat"] = 0 < raw.find(b"moov") < raw.find(b"mdat")

loud = run(["ffmpeg","-hide_banner","-nostats","-i",str(video),"-map","0:a:0","-af","ebur128=peak=true","-f","null","-"])
integrated = re.findall(r"I:\s*(-?[0-9.]+) LUFS", loud.stderr)
peaks = re.findall(r"Peak:\s*(-?[0-9.]+) dBFS", loud.stderr)
I = float(integrated[-1]); TP = float(peaks[-1])
checks["loudness_minus_16"] = abs(I + 16) <= 0.20
checks["true_peak_max_minus_1_5"] = TP <= -1.5

frame = run(["ffmpeg","-hide_banner","-nostats","-i",str(video),"-vf",
             "blackdetect=d=0.2:pix_th=0.05,freezedetect=n=0.003:d=0.8","-an","-f","null","-"])
frame_log = frame.stderr
black_events = re.findall(r"black_start:", frame_log)
freeze_events = re.findall(r"freeze_start:", frame_log)
checks["no_black_frames"] = not black_events
checks["no_freezes_over_0_8s"] = not freeze_events

cues = json.loads((ROOT/"cues.json").read_text(encoding="utf-8"))
checks["subtitle_two_lines_40_chars"] = all(len(c["text"].splitlines()) <= 2 and all(len(line) <= 40 for line in c["text"].splitlines()) for c in cues)
checks["subtitle_no_overlap"] = all(x["t1"] <= y["t0"] for x,y in zip(cues,cues[1:]))
checks["subtitle_min_1_8s"] = all(c["t1"]-c["t0"] >= 1.79 for c in cues)
checks["subtitle_inside_film"] = all(0 <= c["t0"] < c["t1"] <= duration + 0.05 for c in cues)
words = len((ROOT/"guion.txt").read_text(encoding="utf-8").split())
checks["script_120_145_words"] = 120 <= words <= 145
determinism_path = ROOT/"stills"/"determinism"/"report.json"
determinism = json.loads(determinism_path.read_text()) if determinism_path.exists() else {"pass":False}
checks["deterministic_no_external_requests"] = determinism.get("pass") is True and not determinism.get("external_requests")
safe_path = ROOT/"stills"/"safe_area"/"report.json"
safe = json.loads(safe_path.read_text()) if safe_path.exists() else {"pass":False}
checks["text_safe_area_no_collisions"] = safe.get("pass") is True
layout_path = ROOT/"caption_layout.json"
layout = json.loads(layout_path.read_text()) if layout_path.exists() else []
checks["subtitle_safe_area"] = bool(layout) and all(c["x"] >= 184 and c["right"] <= 896 and c["bottom"] <= 1480 for c in layout)

result = {
    "pass": all(checks.values()), "checks": checks, "duration_seconds": duration,
    "size_bytes": video.stat().st_size, "integrated_lufs": I, "true_peak_dbtp": TP,
    "script_words": words, "subtitle_cues": len(cues),
    "video_stream": v, "audio_stream": audio, "subtitle_streams": subs,
    "black_events": black_events, "freeze_events": freeze_events,
    "frame_check_log": frame_log, "ffprobe": info,
}
report_path.parent.mkdir(parents=True, exist_ok=True)
report_path.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
print(json.dumps({"pass":result["pass"],"checks":checks,"duration":duration,"size_bytes":result["size_bytes"],
                  "integrated_lufs":I,"true_peak_dbtp":TP,"script_words":words}, indent=2))
if not result["pass"]:
    raise SystemExit(1)
