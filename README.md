# Kokoro TTS Colab CPU + Tailscale

Colab-ready CPU-only Kokoro TTS app.

Repository target:

```text
https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU_1
```

## Important security note

Do **not** commit or push your Tailscale auth key to GitHub.

Use the key only inside a Colab runtime cell:

```python
import os
os.environ["TAILSCALE_AUTH_KEY"] = "tskey-auth-YOUR_NEW_KEY_HERE"
```

If a key was pasted in logs or pushed to GitHub, revoke it in Tailscale and create a new one.

## Colab run without Tailscale

### Cell 1 — Clone

```python
REPO_URL = "https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU_1.git"

!rm -rf /content/Kokoro_TTS_Colab_CPU_1
!git clone {REPO_URL} /content/Kokoro_TTS_Colab_CPU_1
%cd /content/Kokoro_TTS_Colab_CPU_1
```

### Cell 2 — Install CPU app dependencies

```python
!bash install_colab.sh
```

### Cell 3 — Run app

```python
!python run_colab.py
```

The app runs on port `7860`.

## Colab run with Tailscale

### Cell 1 — Clone

```python
REPO_URL = "https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU_1.git"

!rm -rf /content/Kokoro_TTS_Colab_CPU_1
!git clone {REPO_URL} /content/Kokoro_TTS_Colab_CPU_1
%cd /content/Kokoro_TTS_Colab_CPU_1
```

### Cell 2 — Install CPU app dependencies

```python
!bash install_colab.sh
```

### Cell 3 — Install Tailscale

```python
!bash install_tailscale_colab.sh
!which tailscale
```

Expected:

```text
/usr/bin/tailscale
```

### Cell 4 — Run Tailscale + app

```python
import os

os.environ["TAILSCALE_AUTH_KEY"] = "tskey-auth-YOUR_NEW_KEY_HERE"
os.environ["TAILSCALE_HOSTNAME"] = "colab-kokoro-tts"
os.environ["PORT"] = "7860"

!python run_colab_tailscale.py
```

This final cell stays running because it starts the web server. That is normal.

When Colab prints the Tailscale IP, open from your PC:

```text
http://TAILSCALE_IP:7860
```

## Push fixed files to GitHub

From the unzipped folder:

```bash
git init
git remote add origin https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU_1.git
git branch -M main
git add .
git commit -m "fix colab cpu tailscale runner"
git push -u origin main
```

If your local repo already has Git initialized:

```bash
git add .
git commit -m "fix colab cpu tailscale runner"
git push
```

If Git says remote already exists:

```bash
git remote set-url origin https://github.com/chayyakhmer/Kokoro_TTS_Colab_CPU_1.git
git push -u origin main
```
