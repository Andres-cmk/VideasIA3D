#!/usr/bin/env bash
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
PROJECT_ROOT=$(cd "$HERE/../.." && pwd)
source "$PROJECT_ROOT/.env.sh"
export SSAA=${SSAA:-2}
PY="$LEMO_OPUSCAR_HOME/.venv/bin/python"
SLUG=segunda_guerra_mundial_3d

cd "$HERE"
if [[ ${REGENERATE_VOICE:-0} == 1 || ! -f audio/voz/dur.json ]]; then
  "$PY" "$LEMO_OPUSCAR_HOME/core/tts/tts.py" lineas.json audio/voz
fi
"$PY" tools/build_timeline.py
if [[ ! -f assets/map/elevation_f32_le.bin || ! -f assets/map/albedo.jpg ]]; then
  "$PY" tools/prepare_map.py
fi

cd "$LEMO_OPUSCAR_HOME"
node core/render/events.mjs "$HERE" --out "$HERE/events.json"
node core/render/readcheck.mjs "$HERE" --size 1080x1920 --q 'captions=0' --step 0.05
node "$HERE/tools/check_safe_area.mjs"
node core/render/video.mjs "$HERE" --fps 30 --workers "${WORKERS:-4}" --size 1080x1920 \
  --q "captions=0&ssaa=$SSAA" --out "$HERE/video/final_clean.mp4"

cd "$HERE"
"$PY" tools/mix.py
"$PY" tools/assemble.py --video video/final_clean.mp4 \
  --out "$PROJECT_ROOT/out/$SLUG.mp4" --report out/master_final.json --crf 17 --preset medium
SSAA=$SSAA node tools/check_determinism.mjs
"$PY" tools/validate.py --video "$PROJECT_ROOT/out/$SLUG.mp4" --report out/validation_final.json
"$PY" tools/contact_sheet.py --video "$PROJECT_ROOT/out/$SLUG.mp4" \
  --out "$PROJECT_ROOT/out/${SLUG}_contact.jpg" --poster "$PROJECT_ROOT/out/${SLUG}_poster.jpg" --poster-time 4
cp "$PROJECT_ROOT/out/$SLUG.mp4" "$HERE/out/$SLUG.mp4"
cp "$PROJECT_ROOT/out/${SLUG}_poster.jpg" "$HERE/out/poster.jpg"
cp "$PROJECT_ROOT/out/${SLUG}_contact.jpg" "$HERE/out/contact.jpg"
cp subtitulos.srt "$HERE/out/subtitles_spa.srt"
cp subtitulos.vtt "$HERE/out/subtitles_spa.vtt"

printf 'Entregado: %s\n' "$PROJECT_ROOT/out/$SLUG.mp4"
