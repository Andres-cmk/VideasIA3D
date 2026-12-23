#!/usr/bin/env python3
"""Deterministic local score, foley, narration processing and pre-master mix."""
from pathlib import Path
import json
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, lfilter

ROOT = Path(__file__).resolve().parents[1]
SR = 24000
FILM = json.loads((ROOT / "timeline.json").read_text(encoding="utf-8"))
EVENTS = json.loads((ROOT / "events.json").read_text(encoding="utf-8"))
DUR = FILM["duration"]
N = int(round(DUR * SR))
LINES = {line["id"]: line for line in FILM["lines"]}
def LS(line_id, offset=0.0):
    return LINES[line_id]["start"] + offset
def LE(line_id, offset=0.0):
    return LINES[line_id]["end"] + offset
RNG = np.random.default_rng(19391945)


def times(duration):
    return np.arange(int(round(duration * SR)), dtype=np.float64) / SR


def filt(x, low=None, high=None, order=3):
    if low and high:
        sos = butter(order, [low, high], btype="bandpass", fs=SR, output="sos")
    elif low:
        sos = butter(order, low, btype="highpass", fs=SR, output="sos")
    elif high:
        sos = butter(order, high, btype="lowpass", fs=SR, output="sos")
    else:
        return x
    return sosfilt(sos, x)


def add(buf, sound, at, gain=1.0, pan=0.0):
    start = int(round(at * SR))
    if start >= N or start + len(sound) <= 0:
        return
    src0 = max(0, -start)
    dst0 = max(0, start)
    count = min(len(sound) - src0, N - dst0)
    if count <= 0:
        return
    angle = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    buf[dst0:dst0+count, 0] += sound[src0:src0+count] * gain * np.cos(angle)
    buf[dst0:dst0+count, 1] += sound[src0:src0+count] * gain * np.sin(angle)


def midi(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def pluck(note, duration=1.5):
    t = times(duration)
    f = midi(note)
    sound = np.zeros_like(t)
    for harmonic in range(1, 7):
        sound += np.sin(2*np.pi*f*harmonic*t + 0.03*harmonic) * np.exp(-t*(2.0+harmonic*0.72)) / harmonic
    noise = filt(RNG.normal(0, 1, len(t)), high=2500) * np.exp(-t*85) * 0.12
    sound += noise
    attack = np.clip(t / 0.004, 0, 1)
    release = np.clip((duration - t) / 0.22, 0, 1)
    return sound * attack * release * 0.32


def bowed(note, duration=4.0, vibraphone=False):
    t = times(duration)
    f = midi(note)
    vibrato = 1 + 0.0025*np.sin(2*np.pi*5.1*t)
    phase = 2*np.pi*f*np.cumsum(vibrato) / SR
    if vibraphone:
        sound = np.sin(phase) + 0.24*np.sin(phase*3.98) + 0.08*np.sin(phase*8.02)
        sound *= 0.86 + 0.14*np.sin(2*np.pi*3.7*t)
    else:
        sound = np.sin(phase) + 0.32*np.sin(2*phase) + 0.14*np.sin(3*phase)
    envelope = np.sin(np.pi*np.clip(t/duration, 0, 1)) ** 1.4
    return sound * envelope * 0.24


def frame_drum():
    t = times(0.42)
    frequency = 72 + 105*np.exp(-t*18)
    phase = 2*np.pi*np.cumsum(frequency)/SR
    membrane = np.sin(phase) * np.exp(-t*15)
    skin = filt(RNG.normal(0, 1, len(t)), high=900) * np.exp(-t*35) * 0.22
    return (membrane + skin) * np.clip(t/0.003, 0, 1) * 0.42


def whoosh(duration=0.38):
    t = times(duration)
    noise = filt(RNG.normal(0, 1, len(t)), low=180, high=6200)
    envelope = np.sin(np.pi*t/duration) ** 2
    return noise * envelope * 0.12


def tick(soft=False):
    t = times(0.18)
    sound = np.sin(2*np.pi*1320*t) + 0.38*np.sin(2*np.pi*1980*t)
    return sound * np.exp(-t*36) * np.clip(t/0.003, 0, 1) * (0.10 if soft else 0.15)


music = np.zeros((N, 2), dtype=np.float64)
foley = np.zeros((N, 2), dtype=np.float64)

# Low pedal with second and third harmonics; no sub-bass rumble.
sections = [
    (0.0, LS("02_expansion"), 50),
    (LS("02_expansion"), LS("04_urss"), 53),
    (LS("04_urss"), LS("06_stalingrado"), 50),
    (LS("06_stalingrado"), LS("07_normandia"), 53),
    (LS("07_normandia"), LS("08_europa"), 57),
    (LS("08_europa"), LS("10_memoria"), 50),
    (LS("10_memoria"), DUR, 50),
]
for start, end, note in sections:
    add(music, bowed(note, end-start+0.8), start, gain=0.12, pan=-0.08)

# Sparse plucked pulse at 72 BPM, thinning for the ending.
beat = 60 / 72
pattern = [50, 57, 53, 60, 55, 57, 53, 48]
for i, at in enumerate(np.arange(0, LS("10_memoria")+0.3, beat*2)):
    if LS("06_stalingrado")-0.9 < at < LS("06_stalingrado")-0.05 or LS("10_memoria")-0.8 < at < LS("10_memoria")+0.2:
        continue
    if at > LS("08_europa") and i % 2:
        continue
    add(music, pluck(pattern[i % len(pattern)]), float(at), gain=0.12, pan=(-0.28 if i % 2 else 0.24))

for at, note in [(0.0,74),(LS("02_expansion"),77),(LS("04_urss"),81),(LS("06_stalingrado"),77),
                 (LS("07_normandia"),81),(LS("08_europa"),74),(LS("10_memoria",0.2),74)]:
    add(music, bowed(note, 4.2, vibraphone=True), at, gain=0.055, pan=0.32)

for at in np.arange(LS("02_expansion"), LS("08_europa")-0.2, beat*4):
    if LS("06_stalingrado")-0.9 < at < LS("06_stalingrado")+0.3:
        continue
    add(music, frame_drum(), float(at), gain=0.075, pan=0.0)
add(music, frame_drum(), LS("06_stalingrado"), gain=0.045, pan=0.0)

# Thin high-altitude air, with no low-frequency rumble.
t = np.arange(N) / SR
for channel in range(2):
    air = filt(RNG.normal(0, 1, N), low=140, high=3600)
    air *= 0.55 + 0.20*np.sin(2*np.pi*0.047*t + channel*1.7)
    foley[:, channel] += air * 0.006

# All action sounds come from the exported page events, so picture and foley share one clock.
cue_report = []
last_tick = -10.0
for event in sorted(EVENTS["ev"], key=lambda e: e["t"]):
    at = float(event["t"])
    if event["type"] == "route":
        add(foley, whoosh(), at, gain=0.12, pan=-0.15 if at < 30 else 0.18)
        cue_report.append({"event": event["id"], "type": "route", "picture": at, "foley": at})
    elif event["type"] in {"marker", "context"}:
        soft = at - last_tick < 0.15
        add(foley, tick(soft), at, gain=0.10 if event["type"] == "context" else (0.12 if soft else 0.16), pan=0.10)
        last_tick = at
        cue_report.append({"event": event["id"], "type": event["type"], "picture": at, "foley": at})

# Music level, narration ducking and two deliberate near-silences.
def rms(x):
    return float(np.sqrt(np.mean(np.square(x)) + 1e-18))

music *= 0.035 / rms(music)
duck = np.ones(N)
for line in FILM["lines"]:
    a = max(0, int((line["start"]-0.18)*SR))
    b = min(N, int((line["end"]+0.18)*SR))
    duck[a:b] = np.minimum(duck[a:b], 0.70)
# Smooth the ducking envelope without moving event times.
duck = lfilter([0.002], [1, -0.998], duck)
duck = np.clip(duck, 0.68, 1.0)
section_gain = np.ones(N)
for a, b, level in [(LS("06_stalingrado")-0.9, LS("06_stalingrado")-0.05, 0.08),
                    (LS("10_memoria")-0.8, LS("10_memoria"), 0.06)]:
    ia, ib = int(a*SR), int(b*SR)
    section_gain[ia:ib] = level
    ramp = int(0.25*SR)
    section_gain[max(0,ia-ramp):ia] = np.linspace(1, level, min(ramp, ia))
    section_gain[ib:min(N,ib+ramp)] = np.linspace(level, 1, min(ramp, N-ib))
section_gain[-int(1.1*SR):] *= np.linspace(1, 0, int(1.1*SR))
music *= (duck * section_gain)[:, None]

# Narration: high-pass, gentle 3:1 compression, RMS balance and peak safety.
voice, voice_sr = sf.read(ROOT / "audio" / "voz.wav", dtype="float64")
assert voice_sr == SR and voice.ndim == 1 and len(voice) == N
voice = filt(voice, low=70)
envelope = np.sqrt(lfilter([0.001], [1, -0.999], voice*voice) + 1e-12)
over = envelope > 0.075
gain = np.ones(N)
gain[over] = (0.075 + (envelope[over]-0.075)/3.0) / envelope[over]
gain = lfilter([0.004], [1, -0.996], gain)
voice *= gain
voice *= 0.11 / rms(voice)
peak = np.max(np.abs(voice))
if peak > 0.82:
    voice *= 0.82 / peak

mix = music + foley
mix += voice[:, None]
# Transparent safety only; final two-pass loudnorm and true-peak limiting happen in FFmpeg.
peak = np.max(np.abs(mix))
if peak > 0.94:
    mix *= 0.94 / peak

(ROOT / "audio").mkdir(exist_ok=True)
(ROOT / "out").mkdir(exist_ok=True)
sf.write(ROOT / "audio" / "musica.wav", music, SR, subtype="PCM_16")
sf.write(ROOT / "audio" / "foley.wav", foley, SR, subtype="PCM_16")
sf.write(ROOT / "audio" / "mezcla.wav", mix, SR, subtype="PCM_16")
sf.write(ROOT / "out" / "music_only.wav", music + foley, SR, subtype="PCM_16")
(ROOT / "audio" / "cue_report.json").write_text(json.dumps(cue_report, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
print(f"Duración {DUR:.3f}s | voz RMS {rms(voice):.4f} | música RMS {rms(music):.4f} | pico previa {np.max(np.abs(mix)):.4f}")
print(f"Eventos de foley sincronizados: {len(cue_report)}")
