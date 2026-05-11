# Kokoro TTS Colab CPU Run Guide

This version is for **Google Colab CPU only**. It does not require Docker and does not install CUDA PyTorch wheels.

## 1. Push this folder to GitHub

Example:

```bash
git init
git add .
git commit -m "kokoro tts colab cpu app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/kokoro-tts-colab.git
git push -u origin main
```

## 2. Run in Colab

Open a new Colab notebook and run:

```python
REPO_URL = "https://github.com/YOUR_USERNAME/kokoro-tts-colab.git"

!rm -rf /content/kokoro-tts-colab
!git clone {REPO_URL} /content/kokoro-tts-colab
%cd /content/kokoro-tts-colab
```

Install CPU dependencies:

```python
!bash install_colab.sh
```

Start app:

```python
!python run_colab.py
```

Colab should open the app window for port `7860`.

## 3. Manual start option

If `run_colab.py` does not open the window, run:

```python
import os, subprocess, time
from google.colab import output

os.environ["OUTPUT_DIR"] = "/content/kokoro-tts-colab/outputs"
proc = subprocess.Popen([
    "python", "-m", "uvicorn", "app.main:app",
    "--host", "0.0.0.0", "--port", "7860"
])
time.sleep(5)
output.serve_kernel_port_as_window(7860)
```

Or iframe:

```python
from google.colab import output
output.serve_kernel_port_as_iframe(7860, height=800)
```

## API test

```python
import requests

r = requests.post("http://127.0.0.1:7860/api/tts", json={
    "text": "Hello, this is Kokoro running on Colab CPU.",
    "voice": "af_heart",
    "filename": "test_voice"
})
print(r.json())
```

Generated WAV files are saved in:

```text
/content/kokoro-tts-colab/outputs
```
