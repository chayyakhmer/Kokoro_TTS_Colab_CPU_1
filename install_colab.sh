#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

APT="apt-get"
if command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
else
  SUDO=""
fi

$SUDO $APT update
$SUDO $APT install -y --no-install-recommends \
  ca-certificates \
  curl \
  libsndfile1 \
  espeak-ng \
  ffmpeg

python -m pip install --upgrade pip setuptools wheel

# Install CPU-only PyTorch first, so pip does not pull CUDA/NVIDIA wheels.
python -m pip install --no-cache-dir --retries 10 --timeout 120 \
  torch torchaudio \
  --index-url https://download.pytorch.org/whl/cpu

python -m pip install --no-cache-dir --retries 10 --timeout 120 -r requirements.txt
