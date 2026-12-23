# Tratamiento — Segunda Guerra Mundial, 1939–1945

## Brief

Pieza documental vertical de 45–60 s, 1080×1920 y 30 fps, en español latino. Narración sobria con Kokoro `em_alex`, subtítulos quemados y una maqueta cartográfica 3D continua. Estilo: **3D Map Explainer** (`map-explainer`), sin generador de imágenes. Paleta: ámbar `#E6A23C`, rojo `#D95338`, azul profundo `#0B1F2E`, pizarra `#2B3A42` y marfil `#F5EFE6`. No se glorifica la violencia ni se representan combates o víctimas de forma espectacular.

## Tres estructuras candidatas

1. **Un recorrido cronológico sobre una sola Europa.** La cámara comienza cerca de Polonia, se aleja para mostrar la expansión, desciende hacia el este en 1941 y Stalingrado, cruza a Normandía y termina alejándose sobre una Europa en calma. Es la elegida: conserva la geografía y hace que cada ruta herede la anterior.
2. **Un globo que gira alrededor de un contador de años.** Clara cronología, pero los saltos entre regiones romperían la continuidad y convertirían la pieza en una sucesión de tarjetas.
3. **Dos frentes comparados en pantallas divididas.** Útil para este/oeste, pero sacrifica contexto, legibilidad vertical y unidad visual.

## Logline y arco

Una maqueta de Europa muestra cómo una invasión en Polonia se convirtió en una guerra continental y mundial, cómo el curso cambió en Stalingrado y cómo la destrucción terminó en 1945. **Planteamiento:** Polonia y expansión. **Giro:** 1941 y Stalingrado. **Desenlace:** Normandía, rendiciones y memoria de las víctimas.

## Referencias de dirección, solo gramática

- **The World at War (1973):** serenidad, precisión cronológica y ausencia de triunfalismo. No se copian imágenes, música, textos ni diseño.
- **Planet Earth II (2016):** luz lateral baja, relieve legible y transiciones de escala continuas. No se copian planos, colores, movimientos ni música.

## Plano y cámara

La duración definitiva se deriva de `audio/voz/dur.json`: **58,597 s** en la versión entregada.

| Tramo | Encuadre y ángulo | Movimiento | Función |
|---|---|---|---|
| Polonia, 1939 | Medio, oblicuo sobre Europa central | Acercamiento lento y descenso | Fijar el origen en un punto ámbar |
| Expansión, 1939–1940 | General de Europa | Alejado y órbita suave | Mostrar rutas rojas esquemáticas que se ramifican |
| 1941 | Medio, este de Europa y después general | Deslizamiento hacia el este y alejado | Conectar la invasión de la URSS; rótulo de contexto global para la entrada de EE. UU., sin pin ambiguo |
| Stalingrado, 1942–1943 | Primer plano regional, 45° | Aproximación y foco sobre el Volga | Hacer del punto de giro el momento visual principal |
| Normandía, 1944 | Medio, canal y costa norte de Francia | Travelling lateral continuo | Cruzar el mapa siguiendo una ruta ámbar desde Gran Bretaña |
| 1945 y memoria | General, luz más serena | Gran alejado ease-in-out | Retirar las rutas y dejar marcas sobrias de recuerdo |

No hay cortes de diapositivas: todo ocurre en el mismo mundo. La cámara interpola distancia en espacio logarítmico y conserva un deriva mínima durante las lecturas.

## Beat sheet aproximado

- **0–6 s:** Europa ya visible en el primer frame; aparece Polonia y el año 1939.
- **6–16 s:** las rutas se extienden; Francia y Gran Bretaña reciben etiquetas sobrias.
- **16–26 s:** la cámara se desplaza al este; 1941 reúne URSS y Estados Unidos sin afirmar que la URSS entró por primera vez en la guerra ese año.
- **26–35 s:** Stalingrado; la música se reduce casi a un pedal antes del marcador.
- **35–44 s:** el retroceso oriental da paso visual a una ruta ámbar hacia Normandía.
- **44–53 s:** mayo y septiembre de 1945; las rutas pierden intensidad.
- **52–58,6 s:** alejado final, rótulo del Pacífico y frase de memoria; silencio musical casi total antes de la última frase. El cierre añade «55 millones de muertos», estimación mundial documentada por USHMM en `FACTS.md`.

## Cue map y sonido

Tempo base **72 BPM**, pulso de cuerdas pulsadas graves sintetizadas, vibráfono bowed muy tenue, pedal de seno con armónicos y tambor de marco solo en hitos. No se usan samples ni servicios externos. Los marcadores tienen ticks suaves; las rutas, un whoosh corto filtrado; no hay explosiones ni efectos bélicos.

| Sección | Música | Foley / ambiente |
|---|---|---|
| Apertura | Pulso grave escaso y aire filtrado | Tick de Polonia, whoosh de cámara |
| Expansión | Pulsos escalonados a 72 BPM | Ticks por ruta, sin impacto bélico |
| Antes de Stalingrado | Reducción a pedal durante 0,8 s | Aire casi silencioso |
| Stalingrado | Entrada grave y vibráfono | Un tick cálido, sin golpe épico |
| Normandía | Pulso más fluido | Whoosh suave al cruzar el canal |
| 1945 | Armonía resuelta y decrescendo | Ticks apagados |
| Memoria | Pedal y cola natural | Casi silencio antes de la última frase |

La voz se comprime y queda aproximadamente 10 dB RMS por encima de la música; el máster final requerido por el proyecto es **−16 LUFS integrados y −1,5 dBTP**.

## Títulos y subtítulos

Tipografía local Barlow Condensed (OFL) para años, etiquetas y subtítulos, por legibilidad en español. Año grande pero no protagonista absoluto, etiquetas proyectadas desde coordenadas geográficas y una única fuente pequeña en esquina. Subtítulos en la zona inferior segura: marfil `#F5EFE6`, caja azul profunda translúcida, regla ámbar, máximo dos líneas de unos 40 caracteres. La caja termina como máximo en y=1480, deja libre el 22 % inferior y limita su anchura a 712 px, con regla ámbar fija en x=184; encabezados comienzan en y≥230 y el año termina en x=880. Se generan SRT, VTT y ASS desde las duraciones reales; el ASS se quema en FFmpeg. `tools/check_safe_area.mjs` revisa márgenes y colisiones cada 0,1 s.

## Datos y responsabilidad visual

Natural Earth 1:50m aporta costa y raster físico; AWS Terrain Tiles/Mapzen aporta elevación Terrarium. No se dibujan fronteras nacionales. Las rutas son esquemáticas y se etiquetan como tales. La exageración vertical efectiva se declarará en pantalla y en `CREDITS`. `FACTS.md` recoge cada afirmación histórica con fuente.
