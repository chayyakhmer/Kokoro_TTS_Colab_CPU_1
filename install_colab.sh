#!/usr/bin/env bash
set -e

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y --no-install-recommends espeak-ng libsndfile1 ffmpeg curl ca-certificates

python -m pip install --upgrade pip setuptools wheel

# CPU-only PyTorch. In Colab this may already be installed; this keeps CUDA wheels out.
python -m pip install --no-cache-dir --retries 10 --timeout 120 \
  torch torchaudio \
  --index-url https://download.pytorch.org/whl/cpu

python -m pip install --no-cache-dir --retries 10 --timeout 120 -r requirements.txt

mkdir -p outputs
