#!/usr/bin/env python3
"""Clear only the MP4 track-enabled flag for timed-text tracks, without re-encoding.

FFmpeg's MP4 muxer marks mov_text as default even with -disposition:s:0 0.
This local, byte-preserving patch clears bit 0 in tkhd for subtitle tracks only.
"""
from pathlib import Path
import argparse
import struct

p = argparse.ArgumentParser()
p.add_argument("input")
p.add_argument("output")
a = p.parse_args()
src = Path(a.input)
dst = Path(a.output)
data = bytearray(src.read_bytes())
patched = []


def atoms(start, end):
    pos = start
    while pos + 8 <= end:
        size = struct.unpack_from(">I", data, pos)[0]
        kind = bytes(data[pos+4:pos+8])
        header = 8
        if size == 1:
            size = struct.unpack_from(">Q", data, pos+8)[0]
            header = 16
        elif size == 0:
            size = end - pos
        if size < header or pos + size > end:
            return
        yield pos, size, header, kind
        pos += size


def handler_in_mdia(start, end):
    for pos, size, header, kind in atoms(start, end):
        if kind == b"mdia":
            for child, child_size, child_header, child_kind in atoms(pos+header, pos+size):
                if child_kind == b"hdlr":
                    return bytes(data[child+child_header+8:child+child_header+12])
    return None


def walk(start, end, inside_trak=False):
    for pos, size, header, kind in atoms(start, end):
        if kind == b"trak":
            end_trak = pos + size
            handler = handler_in_mdia(pos+header, end_trak)
            for child, child_size, child_header, child_kind in atoms(pos+header, end_trak):
                if child_kind == b"tkhd" and handler in {b"sbtl", b"text", b"subt", b"srt"}:
                    flags = int.from_bytes(data[child+child_header+1:child+child_header+4], "big")
                    track_id = struct.unpack_from(">I", data, child+child_header+12)[0]
                    new_flags = flags & ~1
                    data[child+child_header+1:child+child_header+4] = new_flags.to_bytes(3, "big")
                    patched.append({"track_id": track_id, "handler": handler.decode("ascii", "replace"),
                                    "old_flags": flags, "new_flags": new_flags})
        elif kind in {b"moov", b"udta"}:
            walk(pos+header, pos+size, inside_trak)

walk(0, len(data))
if not patched:
    raise RuntimeError("No timed-text tkhd track found; output not written")
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_bytes(data)
print(patched)
