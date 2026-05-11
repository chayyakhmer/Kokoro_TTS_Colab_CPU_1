import os
import subprocess
import time
from pathlib import Path

PORT = int(os.environ.get("PORT", "7860"))
AUTH_KEY = os.environ.get("TAILSCALE_AUTH_KEY", "").strip()
HOSTNAME = os.environ.get("TAILSCALE_HOSTNAME", "colab-kokoro-tts").strip()
SOCKET = "/tmp/tailscale-colab/tailscaled.sock"
STATE_DIR = "/tmp/tailscale-colab"
OUTPUT_DIR = os.environ.get("OUTPUT_DIR", "/content/Kokoro_TTS_Colab_CPU/outputs")
Path(OUTPUT_DIR).mkdir(parents=True, exist_ok=True)
os.environ["OUTPUT_DIR"] = OUTPUT_DIR

if not AUTH_KEY:
    raise SystemExit("Missing TAILSCALE_AUTH_KEY. Set it in Colab with os.environ['TAILSCALE_AUTH_KEY']='tskey-auth-...' before running.")

def sh(cmd, check=True):
    print("$", cmd)
    return subprocess.run(cmd, shell=True, check=check)

print("Starting Tailscale userspace networking...")
sh("sudo pkill tailscaled || true", check=False)
sh(f"sudo rm -rf {STATE_DIR} && sudo mkdir -p {STATE_DIR}")
sh(f"sudo nohup tailscaled --tun=userspace-networking --socket={SOCKET} --statedir={STATE_DIR} > /tmp/tailscaled.log 2>&1 &")
time.sleep(5)
sh(f"sudo tailscale --socket={SOCKET} up --authkey='{AUTH_KEY}' --hostname='{HOSTNAME}'")

print("Tailscale IP:")
subprocess.run(f"tailscale --socket={SOCKET} ip -4", shell=True, check=False)
print(f"Open from your PC: http://<TAILSCALE_IP>:{PORT}")
print(f"Starting Kokoro TTS on port {PORT}...")
print(f"Output directory: {OUTPUT_DIR}")

import uvicorn
uvicorn.run("app.main:app", host="0.0.0.0", port=PORT, reload=False)
