# Kokoro TTS Colab CPU App

A simple FastAPI + HTML frontend app for Kokoro Text-to-Speech.

This version is designed for:

- Google Colab CPU runtime
- GitHub repo workflow
- No Docker required
- No GPU required
- CPU-only PyTorch install from PyTorch CPU wheel index

## Files

```text
app/main.py                  FastAPI backend
app/static/index.html         Web UI
app/static/app.js             Frontend logic
app/static/style.css          UI style
requirements.txt              Python dependencies except torch
install_colab.sh              Colab CPU install script
run_colab.py                  Starts uvicorn and opens Colab app window
Kokoro_TTS_Colab_CPU.ipynb    Ready notebook
COLAB_RUN.md                  Step-by-step guide
```

## Push to GitHub

```bash
git init
git add .
git commit -m "kokoro tts colab cpu app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/kokoro-tts-colab.git
git push -u origin main
```

## Run in Colab

```python
REPO_URL = "https://github.com/YOUR_USERNAME/kokoro-tts-colab.git"

!rm -rf /content/kokoro-tts-colab
!git clone {REPO_URL} /content/kokoro-tts-colab
%cd /content/kokoro-tts-colab
!bash install_colab.sh
!python run_colab.py
```

## API

Health check:

```text
GET /api/health
```

Generate TTS:

```text
POST /api/tts
```

Body:

```json
{
  "text": "Hello, this is Kokoro TTS.",
  "voice": "af_heart",
  "filename": "my_voice"
}
```

Output files are saved in:

```text
outputs/
```
