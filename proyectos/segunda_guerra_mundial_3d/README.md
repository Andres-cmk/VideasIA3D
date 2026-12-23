# Segunda Guerra Mundial · 1939–1945

Video documental vertical creado completamente con herramientas locales. La versión de trabajo tiene **58,597 s**, **127 palabras**, narración Kokoro `em_alex` en español y 15 cues de subtítulos.

## Reconstruir

Desde esta carpeta:

```bash
bash build.sh
```

El script usa el `.env.sh` del proyecto, Three.js y las herramientas de `lemo-opuscar` ya instaladas. No instala nada global, no usa Blender, no llama a APIs con clave y no necesita red durante el render. Los assets procesados y las fuentes ya están incluidos. `WORKERS=4` controla el render; `SSAA=2` es el valor final predeterminado.

Para volver a sintetizar la voz local después de editar `lineas.json`:

```bash
REGENERATE_VOICE=1 bash build.sh
```

Para una pasada más ligera, `SSAA=1 bash build.sh`. El draft revisado se hizo a 540×960, 15 fps y 1×; el máster se hace a 1080×1920, 30 fps y 2×.

## Archivos editables principales

- `guion.txt`: una frase por línea, 127 palabras.
- `lineas.json`: texto hablado, texto de subtítulo, divisiones editoriales, voz, idioma y velocidad.
- `audio/voz/`: WAV por frase y `dur.json`; `audio/voz.wav`: narración unida con pausas reales.
- `timeline.json`, `cues.json`: única fuente de tiempos para escena, audio y subtítulos.
- `subtitulos.srt`, `subtitulos.vtt`, `subtitulos.ass`: subtítulos sincronizados; el ASS incluye caja y regla vectoriales.
- `index.html`, `scene.js`, `post.js`: escena Three.js determinista con `window.READY`, `window.DUR`, `window.render(t)`, `window.TEXTS(t)` y `window.EV`.
- `assets/map/`: elevación Float32, albedo y metadatos; `assets/data/`: fuentes geográficas y atribución.
- `tools/mix.py`: música y foley procedural; `audio/musica.wav`, `audio/foley.wav`, `audio/mezcla.wav` y `out/music_only.wav`.
- `TREATMENT.md`, `FACTS.md`, `CREDITS`: dirección, verificación histórica y licencias.

## Decisiones y alternativas locales

- Se eligió `map-explainer` con Natural Earth y AWS/Mapzen Terrarium locales. Relief ×12, rutas esquemáticas y ninguna frontera nacional.
- Para no asignar ubicaciones falsas sobre el mapa europeo, la entrada de EE. UU. y la rendición del Pacífico son rótulos de contexto, no pins geográficos.
- `tools/assemble.py` hace loudnorm en dos pasadas a −16 LUFS. Adapta las claves JSON en minúsculas de FFmpeg 9 y reintenta con más margen si AAC supera −1,5 dBTP.
- FFmpeg vuelve a marcar `mov_text` como default aunque se solicite lo contrario. `tools/mp4_subtitle_optional.py` limpia únicamente el bit `enabled` del `tkhd` de texto, sin recodificar; así la pista española queda opcional y no duplica el ASS quemado.
- No se usó `asr_check.py` para español, siguiendo el `AGENTS.md` del proyecto. Se verificaron duraciones reales, sincronía, legibilidad, determinismo y ausencia de peticiones externas.
- La revisión se hizo mediante stills, hojas de contacto, críticos independientes y medidas. No se afirma una escucha humana del máster.

## Entrega y validación

El máster se escribe en `../../out/segunda_guerra_mundial_3d.mp4`, con hoja de contacto y póster junto a él. También se copia en `out/` dentro de este proyecto editable, junto a `poster.jpg`, `contact.jpg` y `subtitles_spa.srt`. `tools/validate.py` comprueba duración, dimensiones, fps, H.264 High, AAC, `mov_text` español opcional, faststart, −16 LUFS, −1,5 dBTP, frames negros/congelados, subtítulos, número de palabras y determinismo. `tools/check_safe_area.mjs` revisa márgenes y colisiones cada 0,1 s; `tools/check_determinism.mjs` también verifica sentido este, extremos de ruta y entrada de pins sincronizada. Los informes quedan en `out/`.

Las licencias y atribución de Natural Earth, USGS, NOAA, Copernicus, Barlow, Kokoro, Three.js y Lemo-Opuscar están en `CREDITS`. El usuario es responsable de los materiales que reutilice o publique.
