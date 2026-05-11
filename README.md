# Kokoro TTS Colab CPU App

FastAPI + simple web UI for Kokoro TTS, prepared for Google Colab CPU.

## Run in Colab

```python
REPO_URL = "https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU.git"

!rm -rf /content/Kokoro_TTS_Colab_CPU
!git clone {REPO_URL} /content/Kokoro_TTS_Colab_CPU
%cd /content/Kokoro_TTS_Colab_CPU

!bash install_colab.sh
!python run_colab.py
```

Open iframe manually if needed:

```python
from google.colab import output
output.serve_kernel_port_as_iframe(7860, height=800)
```

## Run in Colab with Tailscale

Do not save or push your Tailscale auth key to GitHub. Set it only in Colab.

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
os.environ["TAILSCALE_AUTH_KEY"] = "tskey-auth-YOUR_NEW_KEY_HERE"
os.environ["TAILSCALE_HOSTNAME"] = "colab-kokoro-tts"
os.environ["PORT"] = "7860"

!python run_colab_tailscale.py
```

From your PC, open:

```text
http://TAILSCALE_IP:7860
```

## API

POST `/api/tts`

```json
{
  "text": "Hello, this is Kokoro TTS.",
  "voice": "af_heart"
}
```

Returns WAV file URL in `/outputs/...`.
