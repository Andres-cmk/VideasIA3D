#!/usr/bin/env python3
"""Burn ASS, mux optional Spanish subtitles and master to -16 LUFS / -1.5 dBTP."""
from pathlib import Path
import argparse
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PARSER = argparse.ArgumentParser()
PARSER.add_argument("--video", required=True)
PARSER.add_argument("--out", required=True)
PARSER.add_argument("--report", required=True)
PARSER.add_argument("--crf", default="18")
PARSER.add_argument("--preset", default="medium")
ARGS = PARSER.parse_args()
VIDEO = Path(ARGS.video).resolve()
OUT = Path(ARGS.out).resolve()
REPORT = Path(ARGS.report).resolve()
OUT.parent.mkdir(parents=True, exist_ok=True)
REPORT.parent.mkdir(parents=True, exist_ok=True)


def run(command, capture=False):
    result = subprocess.run(command, text=True, stdout=subprocess.PIPE if capture else None,
                            stderr=subprocess.PIPE if capture else None)
    if result.returncode:
        raise RuntimeError(f"Command failed ({result.returncode}): {' '.join(map(str,command))}\n{result.stderr or result.stdout}")
    return result


def probe(path):
    result = run(["ffprobe","-v","error","-show_format","-show_streams","-of","json",str(path)], capture=True)
    return json.loads(result.stdout)


def loudness(path):
    result = run(["ffmpeg","-hide_banner","-nostats","-i",str(path),"-map","0:a:0",
                  "-af","ebur128=peak=true","-f","null","-"], capture=True)
    log = result.stderr
    integrated = re.findall(r"I:\s*(-?[0-9.]+) LUFS", log)
    peaks = re.findall(r"Peak:\s*(-?[0-9.]+) dBFS", log)
    if not integrated or not peaks:
        raise RuntimeError("Could not parse ebur128 summary\n" + log[-3000:])
    return {"integrated_lufs": float(integrated[-1]), "true_peak_dbtp": float(peaks[-1]), "log": log}


video_info = probe(VIDEO)
video_duration = float(video_info["format"]["duration"])
history = []
tp_target = -1.5
final_measure = None
for attempt in range(1, 4):
    # First loudnorm pass: measure the local pre-master.
    first = run(["ffmpeg","-hide_banner","-nostats","-i",str(ROOT/"audio"/"mezcla.wav"),
                 "-af",f"loudnorm=I=-16:TP={tp_target}:LRA=11:print_format=json","-f","null","-"], capture=True)
    blocks = re.findall(r"\{\s*\"input_i\".*?\}", first.stderr, flags=re.S | re.I)
    if not blocks:
        raise RuntimeError("Could not parse loudnorm first pass\n" + first.stderr[-3000:])
    measured = {key.lower(): value for key, value in json.loads(blocks[-1]).items()}
    master = ROOT / "audio" / f"master_{attempt}.wav"
    second_filter = (
        f"loudnorm=I=-16:TP={tp_target}:LRA=11:"
        f"measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
        f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
        f"offset={measured['target_offset']}:linear=true:print_format=summary"
    )
    run(["ffmpeg","-y","-hide_banner","-loglevel","error","-i",str(ROOT/"audio"/"mezcla.wav"),
         "-af",second_filter,"-ar","48000","-ac","2","-c:a","pcm_s24le",str(master)])
    master_measure = loudness(master)

    temp = OUT.with_name(OUT.stem + f".tmp{attempt}.mp4")
    vf = f"ass={ROOT/'subtitulos.ass'}:fontsdir={ROOT/'assets/fonts'}"
    run(["ffmpeg","-y","-hide_banner","-loglevel","error",
         "-i",str(VIDEO),"-i",str(master),"-i",str(ROOT/"subtitulos.srt"),
         "-map","0:v:0","-map","1:a:0","-map","2:s:0",
         "-vf",vf,"-c:v","libx264","-preset",ARGS.preset,"-crf",str(ARGS.crf),
         "-profile:v","high","-level","4.2","-pix_fmt","yuv420p",
         "-color_primaries","bt709","-color_trc","bt709","-colorspace","bt709",
         "-c:a","aac","-b:a","256k","-ar","48000","-ac","2",
         "-c:s","mov_text","-metadata:s:s:0","language=spa","-metadata:s:s:0","title=Español",
         "-disposition:s:0","0","-metadata","title=Segunda Guerra Mundial · 1939–1945",
         "-metadata","comment=Maqueta 3D local; rutas esquemáticas; Natural Earth y AWS/Mapzen",
         "-movflags","+faststart","-t",f"{video_duration:.6f}",str(temp)])
    final_measure = loudness(temp)
    history.append({"attempt": attempt, "tp_target": tp_target, "master": master_measure,
                    "final": final_measure, "file": str(temp)})
    integrated_ok = abs(final_measure["integrated_lufs"] + 16.0) <= 0.20
    peak_ok = final_measure["true_peak_dbtp"] <= -1.5
    if integrated_ok and peak_ok:
        run([sys.executable, str(ROOT/"tools"/"mp4_subtitle_optional.py"), str(temp), str(OUT)])
        temp.unlink(missing_ok=True)
        break
    temp.unlink(missing_ok=True)
    tp_target -= 0.25
else:
    raise RuntimeError("Could not meet loudness/true-peak targets: " + json.dumps(history, indent=2))

final_info = probe(OUT)
report = {
    "output": str(OUT), "duration_seconds": float(final_info["format"]["duration"]),
    "size_bytes": OUT.stat().st_size, "ffprobe": final_info,
    "loudness": {k:v for k,v in final_measure.items() if k != "log"},
    "loudness_log": final_measure["log"], "attempts": history,
    "targets": {"integrated_lufs": -16.0, "true_peak_max_dbtp": -1.5},
    "ass_burned": True, "optional_subtitle_language": "spa", "optional_subtitle_default": 0,
    "subtitle_header_patch": "tkhd enabled bit cleared for timed text only", "faststart": True
}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"output": str(OUT), "duration": report["duration_seconds"],
                  "size_bytes": report["size_bytes"], "loudness": report["loudness"]}, indent=2))
