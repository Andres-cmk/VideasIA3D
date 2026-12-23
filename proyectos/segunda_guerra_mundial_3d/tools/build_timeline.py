#!/usr/bin/env python3
"""Build the single film timeline, joined narration and synchronized subtitles."""
from pathlib import Path
import json
import math
import numpy as np
import soundfile as sf
from PIL import ImageFont

ROOT = Path(__file__).resolve().parents[1]
LINES = json.loads((ROOT / "lineas.json").read_text(encoding="utf-8"))
DURS = json.loads((ROOT / "audio" / "voz" / "dur.json").read_text(encoding="utf-8"))
SR = 24000
LEAD = 0.8
GAP = 0.35
TAIL = 0.8


def wrap_two(text, width=40, max_chars=80):
    words = text.split()
    chunks, current = [], ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if current and len(candidate) > max_chars:
            chunks.append(current)
            current = word
        else:
            current = candidate
    if current:
        chunks.append(current)

    def wrap_chunk(chunk):
        if len(chunk) <= width:
            return [chunk]
        spaces = [i for i, char in enumerate(chunk) if char == " "]
        valid = [i for i in spaces if i <= width and len(chunk) - i - 1 <= width]
        if valid:
            cut = min(valid, key=lambda i: abs(i - len(chunk) / 2))
            return [chunk[:cut] + "\n" + chunk[cut + 1:]]
        # Split into shorter cues, always on a word boundary; every recursion shortens the text.
        cut = min(spaces, key=lambda i: abs(i - len(chunk) / 2))
        return wrap_chunk(chunk[:cut]) + wrap_chunk(chunk[cut + 1:])

    wrapped = []
    for chunk in chunks:
        wrapped.extend(wrap_chunk(chunk))
    return wrapped


def srt_time(t, decimal=","):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{decimal}{ms:03d}"


def ass_time(t):
    cs = int(round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


timeline = []
cues = []
parts = [np.zeros(int(LEAD * SR), dtype=np.float32)]
cursor = LEAD
for index, line in enumerate(LINES):
    audio, sr = sf.read(ROOT / "audio" / "voz" / f"{line['id']}.wav", dtype="float32")
    assert sr == SR and audio.ndim == 1
    expected = DURS[line["id"]]
    assert abs(len(audio) / SR - expected) < 0.002
    start = cursor
    end = start + len(audio) / SR
    timeline.append({**line, "start": round(start, 3), "end": round(end, 3), "duration": round(end - start, 3)})
    parts.append(audio)
    raw_parts = line.get("caption_parts") or [line["subtitle"]]
    chunks = []
    for part in raw_parts:
        chunks.extend(wrap_two(part))
    weights = [max(1, len(c.replace("\n", " "))) for c in chunks]
    total = sum(weights)
    # Reserve 1.8 s per cue when the spoken line allows it, then distribute the rest by length.
    minimum = 1.8
    spoken = end - start
    if len(chunks) > 1 and spoken >= minimum * len(chunks):
        extra = spoken - minimum * len(chunks)
        cue_durations = [minimum + extra * weight / total for weight in weights]
    else:
        cue_durations = [spoken * weight / total for weight in weights]
    cue_cursor = start
    for j, (chunk, weight) in enumerate(zip(chunks, weights)):
        cue_end = end if j == len(chunks) - 1 else cue_cursor + cue_durations[j]
        # Only the last cue of a spoken line uses the following pause for reading.
        last_chunk = j == len(chunks) - 1
        hold = (0.20 if index < len(LINES) - 1 else 0.55) if last_chunk else 0.0
        cue_start = cue_cursor - (0.04 if j == 0 else 0.0)
        cues.append({"id": f"{line['id']}_{j+1}", "line": line["id"], "t0": round(max(0, cue_start), 3),
                     "t1": round(cue_end + hold, 3), "text": chunk})
        cue_cursor = cue_end
    parts.append(np.zeros(int((GAP if index < len(LINES) - 1 else TAIL) * SR), dtype=np.float32))
    cursor = end + (GAP if index < len(LINES) - 1 else TAIL)

# Ensure cue partitions use the full line exactly despite rounded cumulative weights.
for line in timeline:
    line_cues = [c for c in cues if c["line"] == line["id"]]
    if line_cues:
        line_cues[0]["t0"] = round(max(0, line["start"] - 0.04), 3)

voice = np.concatenate(parts)
# The sample-accurate WAV is the master clock; JSON no longer rounds it to milliseconds.
duration = len(voice) / SR
sf.write(ROOT / "audio" / "voz.wav", voice, SR, subtype="PCM_16")
assert abs(len(voice) / SR - cursor) < 1 / SR

payload = {"duration": duration, "fps": 30, "width": 1080, "height": 1920,
           "lead": LEAD, "gap": GAP, "tail": TAIL, "lines": timeline, "cues": cues}
(ROOT / "timeline.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(ROOT / "cues.json").write_text(json.dumps(cues, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

srt = []
vtt = ["WEBVTT", ""]
for i, cue in enumerate(cues, 1):
    srt.extend([str(i), f"{srt_time(cue['t0'])} --> {srt_time(cue['t1'])}", cue["text"], ""])
    vtt.extend([f"{srt_time(cue['t0'], '.')} --> {srt_time(cue['t1'], '.')}", cue["text"], ""])
(ROOT / "subtitulos.srt").write_text("\n".join(srt), encoding="utf-8")
(ROOT / "subtitulos.vtt").write_text("\n".join(vtt), encoding="utf-8")

ass_header = """[Script Info]
Title: Segunda Guerra Mundial 1939-1945
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Barlow Condensed,46,&H00E6EFF5,&H00E6EFF5,&H002E1F0B,&H002E1F0B,-1,0,0,0,100,100,0,0,1,0,0,8,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
caption_font = ImageFont.truetype(str(ROOT/"assets"/"fonts"/"BarlowCondensed-SemiBold.ttf"), 46)
ass_events = []
caption_layout = []
for cue in cues:
    start, end = ass_time(cue["t0"]), ass_time(cue["t1"])
    lines = cue["text"].splitlines()
    widths = [caption_font.getlength(line) for line in lines]
    assert max(widths) <= 636, f"Subtitle too wide for safe area: {cue['id']}"
    box_w = round(min(712, max(widths) + 76))
    box_h = len(lines) * 54 + 34
    box_x = 184
    box_y = 1480 - box_h
    caption_layout.append({"id": cue["id"], "x": box_x, "y": box_y, "w": box_w, "h": box_h,
                           "right": box_x + box_w, "bottom": box_y + box_h})
    background = (f"{{\\an7\\pos({box_x},{box_y})\\p1\\1a&H18&\\1c&H2E1F0B&\\3c&H2E1F0B&\\bord0\\shad0}}"
                  f"m 0 0 l {box_w} 0 {box_w} {box_h} 0 {box_h} 0 0{{\\p0}}")
    rule = (f"{{\\an7\\pos({box_x},{box_y})\\p1\\1a&H00&\\1c&H3CA2E6&\\3c&H3CA2E6&\\bord0\\shad0}}"
            f"m 0 0 l 5 0 5 {box_h} 0 {box_h} 0 0{{\\p0}}")
    text = cue["text"].replace("\n", "\\N").replace("{", "(").replace("}", ")")
    ass_events.append(f"Dialogue: 0,{start},{end},Caption,,0,0,0,,{background}")
    ass_events.append(f"Dialogue: 1,{start},{end},Caption,,0,0,0,,{rule}")
    ass_events.append(f"Dialogue: 2,{start},{end},Caption,,0,0,0,,{{\\an8\\pos({box_x+box_w//2},{box_y+17})}}{text}")
(ROOT / "subtitulos.ass").write_text(ass_header + "\n".join(ass_events) + "\n", encoding="utf-8")
(ROOT / "caption_layout.json").write_text(json.dumps(caption_layout, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

assert all(len(cue["text"].splitlines()) <= 2 for cue in cues)
assert all(len(line) <= 40 for cue in cues for line in cue["text"].splitlines())
assert all(a["t1"] <= b["t0"] for a, b in zip(cues, cues[1:])), "Subtítulos solapados"
print(f"Duración: {duration:.3f} s; voz: {sum(DURS.values()):.3f} s; subtítulos: {len(cues)}")
for line in timeline:
    print(f"{line['id']:20s} {line['start']:6.3f}–{line['end']:6.3f}")
assert 45 <= duration <= 60, f"Duración fuera de 45–60 s: {duration}"
assert len((ROOT / "guion.txt").read_text(encoding="utf-8").split()) >= 120
