# Gauntlet y control de calidad

## Rondas independientes

1. **Componente — `stills/review2/critic_component.md` (REVISE).** Señaló geografía ambigua de EE. UU./Japón, markers antiguos competitivos y rutas débiles. Se reformularon los pasajes como rótulos de contexto, se atenuaron historia y se reforzaron casing, grosor y flechas. El crítico del draft posterior marcó la geografía como **FIXED**.
2. **Corte completo — `out/critic_draft.md` (REVISE).** Detectó sentido/destino de rutas, eventos tardíos, pins cortados, colisiones, fundidos de texto y safe area insuficiente. Las correcciones y medidas están en la tabla siguiente.
3. **Verificación del nuevo draft — `out/critic_verification_draft.md` (ONE MORE PASS).** Aún señalaba fantasmas de fundidos, continuidad visual de la ruta soviética, cuña de base y contraste del memorial. Último pase: años y rótulos con sustitución seca, rutas calculadas sobre la misma triangulación que la malla, acercamiento de Stalingrado, fuente USHMM mayor y puntos memoriales.
4. **Máster — `out/critic_final.md` (ONE MORE PASS).** Confirmó como FIXED los reemplazos secos, safe area, clipping, base, memorial, specs, faststart y `mov_text default=0`; señaló dos defectos restantes: el trazado soviético aún se dibujaba en 22,5 s y la banda de 50,5–52,5 s. Corrección: duración de ruta URSS reducida a 2,2 s con prueba `urss_complete_by_22_5`, y 11 puntos memoriales visibles juntos desde el Pacífico. Regeneración completada mediante `build.sh`; verificación acotada **SHIP** en `out/critic_final_verification.md`.

## Hallazgo → cambio → medida

| Hallazgo | Cambio implementado | Verificación |
|---|---|---|
| Flecha de Polonia ambigua | Apertura norte arriba; flecha ámbar y flecha norte proyectada | `geometry_checks.polonia_east=true` en `stills/determinism/report.json` |
| Ruta de 1941 no terminaba en el pin | Pin trasladado al extremo real; cámara ampliada/desplazada al este; misma triangulación; trazado completo en 2,2 s | `urss_endpoint_at_pin=true`; `urss_complete_by_22_5=true`; stills `final_fix` |
| Normandía y rendición llegaban tarde | Cámara y pins anticipados; entrada de 0,35 s | `normandia_ready_at_voice=true`; `europe_ready_at_voice=true` |
| Pins cortados y colisiones | Desvanecimiento por borde seguro; rótulo de Normandía debajo y líder separado | `stills/safe_area/report.json`: 0 violaciones de límites y 0 colisiones en pasos de 0,1 s |
| Texto sobre texto | Años y rótulos con sustitución seca e intervalos no solapados; persistente sale antes del cierre; Pacífico alineado con su año | `readcheck` OK; safe area sin colisiones; stills 37.75–38.2, 44.33–45.25, 50.4 y 52.8–53.2 |
| Subtítulos demasiado bajos/anchas | Bottom y=1480; anchura máxima 712 px; caja y regla vectoriales ASS | `caption_layout.json`: x≥184, right≤896, bottom≤1480; validador OK |
| Rutas finas | Casing 14 px, núcleo 6 px, flechas 16 px; historia atenuada | Stills review4–final_fix y draft v4 |
| Borde negro y cierre vacío | Base `RoundedBoxGeometry`, luz de relleno; cierre a d=36–37 y reciente | Stills review5 y hoja `out/draft_v4_contact.jpg` |
| Cierre sin elemento memorial / banda vacía | Cifra «55 millones de muertos», fuente USHMM mayor, contraste y 11 puntos visibles juntos desde 50,363 s | `FACTS.md` punto 10; `readcheck` OK; stills `final_fix` y `final_fix2` |

## Medidas del draft v4

- Duración: **58,600 s**; guion: **127 palabras**; 15 cues.
- Audio: **−16,0 LUFS integrados**, **−1,5 dBTP**.
- `tools/validate.py --draft`: **pass=true** en todas las comprobaciones.
- Determinismo 2×: frames 4 s y 33 s idénticos al cambiar el orden de seek; **25 peticiones locales, 0 externas**.
- Safe area: **0 violaciones de límites, 0 colisiones**.
- Blackdetect/freezedetect: sin eventos.
- Pista `mov_text` español con `default=0`, lograda mediante parche local de `tkhd` sin recodificar.

## Medidas del máster final

- `out/validation_final.json`: **pass=true** en las 18 comprobaciones; 1758 frames, 58,600 s, 1080×1920, 30 fps, H.264 High + AAC, faststart.
- Tamaño: **42.241.317 bytes (40,29 MiB)**. SHA-256: `b4cadf99630b59be445c412f37de0154e8e63534b719823a45eaea3c760c52bb`.
- Audio: **−16,0 LUFS**, **−1,5 dBTP**; `silencedetect` no encontró silencios de 1 s o más a −50 dB.
- `mov_text` español: `default=0`; extracción independiente recuperó los **15 cues**, desde 0,760 hasta 58,347 s.
- Foley: **15 eventos** sincronizados con `window.EV`.
- Hoja de contacto y póster revisados sobre el MP4 final, no sobre el draft.

## Veredicto independiente final

**SHIP** en `out/critic_final_verification.md`: los dos defectos restantes quedaron FIXED y no hay defectos críticos ni regresiones. Veredicto anterior y correcciones documentados en `out/critic_final.md`.

## Límites de la revisión

La revisión visual usa stills, hojas de contacto y críticos independientes. El audio se midió con EBU R128 y comprobaciones de eventos; **no se afirma una escucha humana** de la mezcla. Todas las medidas se repitieron sobre el archivo entregado.
