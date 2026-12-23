# VideosIA3D — Estudio 3D cinematográfico local

Todo el proyecto vive dentro de esta carpeta (`$PROYECTO`). Nada global.

## Aislamiento (obligatorio)
- Trabaja solo dentro de `$PROYECTO`. No modifiques `~/.config/opencode`, `~/.agents`, `~/.claude`, `~/Videos/project_reel` ni otras carpetas del usuario.
- Prohibido instalar globalmente: nada de `npm install -g`, `pip install --user`, `uv tool install`, plugins/skills globales ni MCP globales.
- Antes de usar herramientas: `source "$PROYECTO/.env.sh"` (si `PROYECTO` no está definido: `source ~/Videos/VideasIA3D/.env.sh`).
- MCP: ninguno. `opencode.json` tiene `"mcp": {}`. Si algún día hace falta uno, solo se declara ahí con comando y rutas locales.
- Prohibido usar Blender, edge-tts, ElevenLabs, APIs pagas o cualquier servicio con clave.
- No borres archivos del usuario. Intermedios en `.cache/` o `proyectos/<slug>/tmp/`; entregables en `out/`.

## Herramientas instaladas
| Herramienta | Ubicación | Uso |
|---|---|---|
| Lemo-Opuscar | `$PROYECTO/lemo-opuscar/` (`$LEMO_OPUSCAR_HOME`) | Biblioteca y toolkit principal: estilos fílmicos, render determinista en Chrome, Three.js, TTS Kokoro, audio y mux |
| Skill lemo-opuscar | `.agents/skills/lemo-opuscar/` | Seguir `$LEMO_OPUSCAR_HOME/AGENTS.md`, `DIRECTOR.md` y el `STYLE.md` elegido |
| Kokoro español | `$LEMO_OPUSCAR_HOME/.venv/bin/python $LEMO_OPUSCAR_HOME/core/tts/tts.py` | Voz local offline (`lang: "es"`) |
| ManimGX | `.venv-manimgx/bin/manimgx` (en PATH) | Insertos 3D/matemáticos, mapas, rutas y datos |
| Skill business-motion-film | `.agents/skills/business-motion-film/` | Criterio de dirección, gramática de movimiento, Three.js, audio y crítico independiente |
| Skill motionmaxxing | `.agents/skills/motionmaxxing/` | Solo referencia: easings medidos, ritmo y gates de QA. Su runtime usa GSAP (licencia propietaria) y ofrece ElevenLabs: NO usar ElevenLabs ni GSAP como base |
| FFmpeg / FFprobe | sistema | Mezcla, subtítulos ASS, loudness, validación |

`video-talkcraft` no se instala: licencia PolyForm Noncommercial y stack Remotion.

## Flujo obligatorio
1. Lee `$LEMO_OPUSCAR_HOME/AGENTS.md`, `DIRECTOR.md` y `TECHNIQUE.md`. Elige un estilo en `$LEMO_OPUSCAR_HOME/styles/<slug>/STYLE.md`. Evita estilos marcados con ✦ (requieren generador de imágenes).
2. Guion en `proyectos/<slug>/guion.txt`: español latino, una frase por línea, sin acotaciones ni emojis, 120–145 palabras para 45–60 s. Verifica datos históricos.
3. Voz: crea `lineas.json` con `[{"id","text","voice","lang","speed"}]` por frase. Voces Kokoro: `em_alex` o `em_santa` (masculinas), `ef_dora` (femenina); `"lang": "es"`; `speed` 0.9–1.0. Ejecuta:
   `"$LEMO_OPUSCAR_HOME/.venv/bin/python" "$LEMO_OPUSCAR_HOME/core/tts/tts.py" proyectos/<slug>/lineas.json proyectos/<slug>/audio/voz`
   Genera `<id>.wav` (24 kHz mono) y `dur.json`. No uses `asr_check.py` para español (no valida ese idioma).
4. Timeline y subtítulos: une los WAV en orden con pausas (0.35 s entre frases; 0.8 s al inicio y al final) en `audio/voz.wav`. Calcula inicio/fin de cada frase con las duraciones reales de `dur.json` + pausas y genera `subtitulos.srt`, `.vtt` y `.ass`. Máximo 2 líneas por subtítulo (~40 caracteres por línea), sin cortar palabras; divide frases largas proporcionalmente. Subtítulo quemado: tipografía local legible, marfil `#F5EFE6` con caja oscura translúcida o contorno, parte inferior, dentro de zona segura 1080×1920.
5. Escena 3D: Three.js local desde `$LEMO_OPUSCAR_HOME/node_modules/three` (nunca CDN), HTML+JS con contrato Lemo: `window.READY`, `window.DUR`, `window.render(t)` determinista (sin `Date.now`, `Math.random` sin semilla ni `requestAnimationFrame`), y `window.TEXTS(t)` si hay textos. Cero peticiones de red durante el render. Assets locales: geometría procedural, GeoJSON/Natural Earth, Poly Haven CC0 vía `tools/fetch.sh`, fuentes de `$LEMO_OPUSCAR_HOME/core/fonts/`.
   Look: diorama cálido, hora dorada, sombras suaves, DOF, bloom sutil, cámara lenta ease-in-out, sin diapositivas ni neón. Paleta: ámbar #E6A23C, rojo #D95338, azul profundo #0B1F2E, pizarra #2B3A42, marfil #F5EFE6.
   ManimGX solo para insertos: `manimgx render escena.py Clase -r 1080x1920 --fps 30 -o inserto.mp4` y componer con FFmpeg.
   Música/foley: local, procedural (`core/audio/sfx.py`), samples CC0 o silencio; nada pago.
6. Antes del render final: renderiza stills (`cd "$LEMO_OPUSCAR_HOME" && node core/render/still.mjs "<ruta absoluta del proyecto>" <t> --size 1080x1920`), míralos y corrige composición, textos y legibilidad. Usa `readcheck.mjs` si hay textos.
7. Render: `cd "$LEMO_OPUSCAR_HOME" && node core/render/video.mjs "<ruta absoluta del proyecto>" --fps 30 --size 1080x1920 --out "<ruta>/video/escena.mp4"`. Para probar: draft a 540×960 y 15 fps; final 1080×1920 y 30 fps.
8. Ensamblaje con FFmpeg: voz + música/foley, subtítulos ASS quemados, pista opcional `mov_text` con idioma `spa`, H.264 High + AAC, `-movflags +faststart`. Loudness final: **−16 LUFS integrados y −1.5 dBTP**. Valida con `ffprobe` y mide loudness.
9. Entrega: `out/<slug>.mp4`, hoja de contacto en `out/`, y el proyecto editable en `proyectos/<slug>/` con `guion.txt`, `lineas.json`, `audio/voz.wav`, subtítulos y fuentes. Resume duración, resolución, fps, tamaño y rutas. No borres nada fuera del proyecto.

## Skills de apoyo
- `business-motion-film` (MIT): lee `references/motion-grammar.md`, `three-js-patterns.md`, `audio.md`, `quality-bar.md` y `critic-prompts.md`. Aplica el crítico independiente: ninguna entrega sale sin revisar stills y el corte completo. Ignora `business-offers.md`.
- `motionmaxxing` (Apache-2.0 con GSAP propietario): solo referencia de easings, ritmo y gates. No uses su integración con ElevenLabs ni lo pongas como base si se exige 100 % open source.

## Criterio de terminado
- [ ] 1080×1920, 30 fps, 45–60 s, H.264 + AAC, faststart.
- [ ] Voz española clara, sin clipping; −16 LUFS / −1.5 dBTP.
- [ ] Subtítulos sincronizados y legibles, sin tapar el sujeto.
- [ ] Escena 3D cálida y cinematográfica, cámara continua, sin slideshow.
- [ ] Render reproducible sin red; sin Blender; sin herramientas globales ni pagas.
- [ ] `out/<slug>.mp4` existe, pasa `ffprobe` y se revisó la hoja de contacto.
