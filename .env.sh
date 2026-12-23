#!/usr/bin/env bash
# Entorno 100% local del proyecto VideosIA3D
export PROYECTO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export LEMO_OPUSCAR_HOME="$PROYECTO/lemo-opuscar"
export PLAYWRIGHT_BROWSERS_PATH="$PROYECTO/.cache/ms-playwright"
export npm_config_cache="$PROYECTO/.cache/npm"
export UV_CACHE_DIR="$PROYECTO/.cache/uv"
export PIP_CACHE_DIR="$PROYECTO/.cache/pip"
export HF_HOME="$PROYECTO/.cache/huggingface"
export PATH="$PROYECTO/.venv-manimgx/bin:$PROYECTO/lemo-opuscar/node_modules/.bin:$PATH"
