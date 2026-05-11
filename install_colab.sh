#!/usr/bin/env bash
set -e

sudo apt-get update
sudo apt-get install -y espeak-ng libsndfile1 ffmpeg

python -m pip install --upgrade pip setuptools wheel
python -m pip install --no-cache-dir --retries 10 --timeout 120 \
  torch \
  torchaudio \
  --index-url https://download.pytorch.org/whl/cpu
python -m pip install --no-cache-dir --retries 10 --timeout 120 -r requirements.txt
