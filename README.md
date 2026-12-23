# VideosIA3D — Estudio local de producción de video

Pipeline 100 % local para producir videos verticales escribiendo código: escenas 3D en Three.js, render determinista en Chromium, narración con Kokoro en español, música y foley procedurales, subtítulos y ensamblaje con FFmpeg.

Sin Blender, sin APIs de pago, sin MCP y sin instalar herramientas globales dentro del proyecto.

Incluye como ejemplo reproducible el documental:

**Segunda Guerra Mundial · 1939–1945**
- 1080×1920, 30 fps, 58,6 s
- H.264 High + AAC, `+faststart`
- Subtítulos ASS quemados y pista `mov_text` en español opcional
- −16 LUFS integrados, −1,5 dBTP
- Narración local Kokoro `em_alex`, 127 palabras, 15 cues
- Estilo `map-explainer` con Natural Earth y AWS/Mapzen Terrarium

▶ **Ver video:** [Releases — v1.0](https://github.com/TU_USUARIO/VideasIA3D/releases/tag/v1.0)

---

## Requisitos

- Git
- Node.js 20+ y npm
- FFmpeg 7+ con `ffprobe` (con `libass` y `drawtext` para subtítulos)
- Python 3.11+ o `uv` (recomendado: `uv` gestiona Python 3.12/3.14 dentro del proyecto)
- `curl`
- Opcional: [OpenCode](https://opencode.ai) para producir videos nuevos con un agente

Ejemplo en Ubuntu/Debian:

```bash
sudo apt update && sudo apt install -y git ffmpeg curl
# Instala Node.js 20+ con nvm o con el gestor de tu distribución
curl -LsSf https://astral.sh/uv/install.sh | sh
```

En macOS con Homebrew:

```bash
brew install git ffmpeg node uv
```

En Windows se recomienda WSL2 con Ubuntu y seguir los comandos de Linux.

Verifica las versiones:

```bash
git --version
node -v
npm -v
ffmpeg -version | head -1
uv --version
```

> Si tu distribución trae FFmpeg 6.1 o inferior, instala una build estática de FFmpeg 7+ antes de continuar.

---

## Inicio rápido

### 1. Clonar el repositorio

```bash
git clone https://github.com/TU_USUARIO/VideasIA3D.git
cd VideosIA3D
source .env.sh
```

`.env.sh` calcula automáticamente `$PROYECTO` a partir de la ubicación del clon y redirige todas las cachés y dependencias a `.cache/`, `lemo-opuscar/` y `.venv-manimgx/` dentro del proyecto.

### 2. Instalar Lemo-Opuscar dentro del proyecto

```bash
source .env.sh

git clone --depth 1 --filter=blob:none --sparse --branch main \
  https://github.com/lemomo-ai/lemo-opuscar.git "$LEMO_OPUSCAR_HOME"

git -C "$LEMO_OPUSCAR_HOME" sparse-checkout set --no-cone \
  '/*' '!/styles/*/demo/' '!/styleboard/' '!/docs/readme/' \
  '!/docs/cover.jpg' '!/styles/*/poster.jpg'

git -C "$LEMO_OPUSCAR_HOME" config lemo.managed true

sh "$LEMO_OPUSCAR_HOME/plugin/skills/lemo-opuscar/scripts/setup.sh" deps voice
```

Esto instala dentro de `lemo-opuscar/` y `.cache/`:

- `node_modules` con Three.js y Playwright
- Chromium headless shell para el render
- `.venv` con NumPy, SciPy, Pillow, SoundFile, Kokoro, etc.
- Modelo de voz Kokoro para español

No instala nada en `~/.agents`, `~/.config/opencode` ni en el Python del sistema.

### 3. Verificar la instalación

```bash
source .env.sh
sh "$LEMO_OPUSCAR_HOME/plugin/skills/lemo-opuscar/scripts/setup.sh"
```

Debe mostrar `packages: core ✓ · voice ✓` y la ruta `LIB=.../lemo-opuscar`.

### 4. Reconstruir el documental incluido

```bash
source .env.sh
cd "$PROYECTO/proyectos/segunda_guerra_mundial_3d"
bash build.sh
```

Salida:

```text
$PROYECTO/out/segunda_guerra_mundial_3d.mp4
$PROYECTO/out/segunda_guerra_mundial_3d_poster.jpg
$PROYECTO/out/segunda_guerra_mundial_3d_contact.jpg
```

En máquinas con menos recursos:

```bash
SSAA=1 WORKERS=4 bash build.sh
```

Para regenerar la voz después de editar `lineas.json`:

```bash
REGENERATE_VOICE=1 bash build.sh
```

Después de la instalación inicial, el render es completamente local y no necesita red.

### 5. Instalar ManimGX (opcional, solo para insertos)

```bash
source .env.sh
uv venv --python 3.14 .venv-manimgx
uv pip install --python .venv-manimgx/bin/python "manimgx==0.1.1"
```

Si solo vas a reconstruir el documental de la Segunda Guerra Mundial, puedes saltarte este paso.

---

## Producir un video nuevo con OpenCode

```bash
cd ~/Videos/VideasIA3D
source .env.sh
opencode
```

OpenCode carga automáticamente:

- `AGENTS.md`: reglas del estudio, flujo obligatorio y criterios de terminado
- `.agents/skills/`: skills locales del proyecto
- `opencode.json`: configuración del proyecto, sin MCP

Configura tu propio proveedor y modelo en OpenCode; esas credenciales no forman parte del repositorio.

Flujo resumido:

1. Elegir estilo en `$LEMO_OPUSCAR_HOME/styles/<slug>/STYLE.md`
2. Escribir el guion en `proyectos/<slug>/guion.txt`
3. Generar la voz con Kokoro en `proyectos/<slug>/audio/voz`
4. Construir `timeline.json`, subtítulos y escena Three.js determinista
5. Renderizar stills de control y corregir
6. Renderizar el video, mezclar audio, ensamblar con FFmpeg y validar loudness/formato
7. Entregar en `out/<slug>.mp4`

---

## Estructura del repositorio

```text
.
├── AGENTS.md                      # Reglas del estudio y flujo obligatorio
├── .env.sh                        # Entorno local: cachés, PATH y variables
├── .gitignore
├── opencode.json                  # Configuración de OpenCode, sin MCP
├── .agents/skills/                # Skills locales del proyecto
│   ├── lemo-opuscar/
│   ├── ffmpeg-skill/
│   ├── manimgx/
│   ├── business-motion-film/
│   ├── motionmaxxing/
│   └── find-skills/
├── proyectos/
│   └── segunda_guerra_mundial_3d/
│       ├── build.sh
│       ├── guion.txt
│       ├── lineas.json
│       ├── timeline.json
│       ├── cues.json
│       ├── index.html
│       ├── scene.js
│       ├── post.js
│       ├── subtitulos.srt / .vtt / .ass
│       ├── assets/
│       │   ├── map/               # Elevación, albedo y metadatos procesados
│       │   ├── data/              # GeoJSON, teselas y atribuciones
│       │   └── fonts/
│       ├── tools/                 # Timeline, mapa, mezcla, ensamblaje, validación
│       ├── README.md
│       ├── TREATMENT.md
│       ├── FACTS.md
│       ├── QA.md
│       └── CREDITS
└── out/                           # Entregables y reportes de la última corrida
```

### Se versiona

- Fuentes, escenas, herramientas, guiones y documentación
- `.agents/skills/` para que el proyecto sea autocontenido
- `proyectos/*/assets/map/`, fuentes, teselas de terreno y GeoJSON
- Posters, hojas de contacto y reportes de entrega

### No se versiona

Se reconstruye con los pasos de instalación o con `build.sh`:

- `.cache/`, `.venv*/`, `node_modules/`, `lemo-opuscar/`, `herramientas/`
- `proyectos/*/video/`, `stills/`, `tmp/`, `audio/voz/`, `audio/*.wav`
- `proyectos/*/out/`
- `proyectos/*/assets/data/NE1_50M_SR_W/` (TIF crudo de 175 MB)
- El MP4 final de `out/` (se publica en GitHub Releases o Git LFS)

---

## Skills locales

| Skill | Uso | Nota de licencia |
|---|---|---|
| `lemo-opuscar` | Biblioteca y toolkit principal: estilos, render determinista, audio, TTS | Código MIT; documentación CC BY-NC 4.0 |
| `ffmpeg-skill` | Edición, subtítulos, loudness y verificación con FFmpeg local | Conserva su `LICENSE` |
| `manimgx` | Insertos 3D/matemáticos con ManimGX | MIT |
| `business-motion-film` | Dirección, gramática de movimiento, Three.js y crítico independiente | MIT |
| `motionmaxxing` | Solo referencia: easings, ritmo y gates de QA | Apache-2.0 con GSAP propietario; no usar GSAP ni ElevenLabs como base |
| `find-skills` | Ayuda a descubrir e instalar nuevas skills | Ver `SKILL.md` |

---

## Créditos y licencias

Los créditos completos del documental están en `proyectos/segunda_guerra_mundial_3d/CREDITS`. Incluyen, entre otros:

- Natural Earth 1:50m (dominio público)
- AWS Open Data Terrain Tiles / Mapzen–Tilezen Terrarium (USGS, NOAA, Copernicus)
- Barlow Condensed (SIL Open Font License 1.1)
- Kokoro-82M (Apache 2.0) y `kokoro-onnx` (MIT)
- Three.js (MIT)
- Lemo-Opuscar (código MIT)
- FFmpeg, Node.js, Python, NumPy, SciPy, SoundFile, Pillow y Playwright/Chromium

Cada componente de terceros conserva su propia licencia. Si publicas este repositorio, mantén los archivos `LICENSE`, `NOTICE` y `CREDITS` correspondientes y añade aquí la licencia que elijas para tu código propio.

---

## Solución de problemas

- **FFmpeg demasiado antiguo:** Lemo necesita FFmpeg 7+; instala una build reciente o estática.
- **Error con `kokoro-onnx`:** la voz requiere Python 3.11–3.13; usa `uv` para que `setup.sh deps voice` cree el `.venv` con Python 3.12.
- **El render no encuentra `lemo-opuscar`:** ejecuta `source .env.sh` en la raíz del proyecto antes de cualquier comando.
- **OpenCode no lista las skills:** inicia OpenCode desde la raíz del proyecto y, si hace falta, reinicia la sesión.
- **El clon está en otra carpeta:** `build.sh` y `.env.sh` funcionan en cualquier ruta; solo asegúrate de ejecutar `source .env.sh` antes de abrir OpenCode.
