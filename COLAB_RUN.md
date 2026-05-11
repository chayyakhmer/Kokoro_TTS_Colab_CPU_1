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

## Optional: Run with Tailscale and open from your PC

This lets you keep Kokoro running in Colab and access it from your own PC through your private Tailscale network.

```python
REPO_URL = "https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU.git"

!rm -rf /content/Kokoro_TTS_Colab_CPU
!git clone {REPO_URL} /content/Kokoro_TTS_Colab_CPU
%cd /content/Kokoro_TTS_Colab_CPU

!bash install_colab.sh
!bash install_tailscale_colab.sh
```

Then:

```python
import os
os.environ["TAILSCALE_AUTH_KEY"] = "PASTE_NEW_TAILSCALE_AUTH_KEY_HERE"
os.environ["TAILSCALE_HOSTNAME"] = "colab-kokoro-tts"
os.environ["PORT"] = "7860"

!python run_colab_tailscale.py
```

From your PC, open:

```text
http://TAILSCALE_IP:7860
```

Do not upload your real Tailscale auth key to GitHub.
