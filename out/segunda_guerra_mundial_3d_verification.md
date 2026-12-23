# Verificación final independiente

Decodifiqué el MP4 regenerado en 22,5; 33,5; 38,0; 44,33; 44,53; 50,4; 50,5; 52,0; 56,5 y 58,5 s, con ampliaciones de la ruta y del memorial. **No escuché la pista**: solo medí sus niveles.

## Defectos anteriores

1. **Ruta soviética — FIXED.** En 22,5 s la ruta gruesa es continua y entra en el anillo/base del pin. Ya no termina aproximadamente 80 px antes ni deja únicamente una línea fina como conexión; la ampliación confirma la unión.
2. **Franja inferior vacía — FIXED.** En 50,5 y 52,0 s están presentes los **11 puntos** juntos en la franja inferior. En 50,5 son tenues por estar al inicio del fundido, pero son localizables todos en ampliación; en 52,0 se leen claramente. En 58,5 continúan los 11 y el cierre conserva texto memorial legible. La franja ya no está vacía.

## Regresiones

- **Rótulos secos — FIXED / sin regresión.** 38,0; 44,33; 44,53 y 50,4 no muestran cruces, años fantasma ni rótulos superpuestos. En 50,4 no reaparece el pin alemán.
- **Safe area — FIXED.** Encabezado, años, rótulos y cajas ASS respetan las guías inspeccionadas; los puntos no colisionan con los subtítulos. `validation_final.json` marca `text_safe_area_no_collisions` y `subtitle_safe_area` como verdaderos.
- **Base en 33,5 — FIXED / sin regresión.** Se conserva el borde y grosor biselado; el fotograma decodificado es idéntico al `final_33_5.png` anterior.
- **Contraste memorial — FIXED.** Tras el fundido inicial, puntos y textos USHMM tienen contraste legible en 52,0; 56,5 y 58,5 s.

## Máster

ffprobe confirma 42.241.317 bytes, 1080×1920, 30 fps, 1.758 fotogramas, 58,6 s, H.264 High + AAC LC y `mov_text` con idioma `spa`, `default=0`. Los átomos son `ftyp → moov → free → mdat`: faststart correcto. Medición EBU R128 independiente: **−16,0 LUFS integrados y −1,5 dBTP**, coincidente con `validation_final.json`.

SHIP
