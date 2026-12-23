# Entrega — Segunda Guerra Mundial 1939–1945

## Máster

- Vídeo: `out/segunda_guerra_mundial_3d.mp4`
- Duración: **58,600 s**
- Imagen: **1080×1920**, **30 fps**, **1758 frames**
- Tamaño: **42.241.317 bytes** (**40,29 MiB**)
- Vídeo: **H.264 High**; audio: **AAC LC**, 48 kHz, estéreo
- Faststart: `ftyp → moov → free → mdat`
- Loudness medida: **−16,0 LUFS integrados**, **−1,5 dBTP**
- SHA-256: `b4cadf99630b59be445c412f37de0154e8e63534b719823a45eaea3c760c52bb`

Guion de **127 palabras** en 10 frases. Voz local Kokoro `em_alex`, español, velocidad 1.0. Música y foley procedural local, 15 eventos sincronizados.

## Subtítulos

15 cues sincronizados con las duraciones reales de `dur.json`, máximo dos líneas y 40 caracteres por línea. ASS quemado con Barlow Condensed local, caja azul translúcida y regla ámbar en x=184; bottom y=1480. Pista `mov_text` idioma `spa`, **default=0**, para evitar duplicar los subtítulos quemados. SRT y VTT incluidos en el proyecto editable.

## Archivos de revisión

- Hoja de contacto: `out/segunda_guerra_mundial_3d_contact.jpg`
- Póster: `out/segunda_guerra_mundial_3d_poster.jpg`
- Veredicto independiente: **SHIP**, sin defectos críticos restantes  
  `proyectos/segunda_guerra_mundial_3d/out/critic_final_verification.md`
- Validación automática: **pass=true en 18 comprobaciones**  
  `proyectos/segunda_guerra_mundial_3d/out/validation_final.json`
- Gauntlet completo: `proyectos/segunda_guerra_mundial_3d/QA.md`

## Proyecto editable

`proyectos/segunda_guerra_mundial_3d/`

Incluye `guion.txt`, `lineas.json`, WAV por frase y `audio/voz.wav`, `timeline.json`, SRT/VTT/ASS, escena Three.js, assets geográficos, fuentes, música/foley, `TREATMENT.md`, `FACTS.md`, `CREDITS`, `QA.md` y `build.sh`.

Reconstruir offline:

```bash
cd proyectos/segunda_guerra_mundial_3d
bash build.sh
```

También hay una copia del máster en `proyectos/segunda_guerra_mundial_3d/out/segunda_guerra_mundial_3d.mp4`, idéntica por SHA-256, con `poster.jpg`, `contact.jpg` y `subtitles_spa.srt`.

## Alternativas locales utilizadas

- Ensamblador propio en dos pasadas para −16 LUFS / −1,5 dBTP, adaptado a las claves JSON en minúsculas de FFmpeg 9.
- FFmpeg marcaba `mov_text` como default pese a `-disposition:s:0 0`; se limpió solo el bit `enabled` del `tkhd` de texto, sin recodificar, y se verificó `default=0` y extracción de los 15 cues.
- EE. UU. y el Pacífico se presentan como rótulos de contexto, no como pins falsos sobre el mapa europeo.
- Música, aire, whooshes y ticks sintetizados localmente; sin samples, servicios pagados, APIs con clave, Blender ni instalaciones globales.

## Límites y licencias

La revisión usó frames decodificados, hoja de contacto, críticos independientes y mediciones EBU R128. **No se afirma una escucha humana** de la mezcla. Licencias y atribución de Natural Earth, AWS/Mapzen, USGS, NOAA, Copernicus, Barlow, Kokoro, Three.js y Lemo-Opuscar están en `proyectos/segunda_guerra_mundial_3d/CREDITS`. El usuario es responsable de los materiales que reutilice o publique.
