import os
import subprocess
import sys
import time
from pathlib import Path

PORT = int(os.getenv("PORT", "7860"))
HOSTNAME = os.getenv("TAILSCALE_HOSTNAME", "colab-kokoro-tts")
AUTH_KEY = os.getenv("TAILSCALE_AUTH_KEY", "").strip()
SOCKET = "/tmp/tailscale-colab/tailscaled.sock"
STATE_DIR = "/tmp/tailscale-colab"

os.environ.setdefault("OUTPUT_DIR", str(Path.cwd() / "outputs"))
Path(os.environ["OUTPUT_DIR"]).mkdir(parents=True, exist_ok=True)


def run(cmd, check=True):
    print("+", " ".join(cmd))
    return subprocess.run(cmd, check=check)


if not AUTH_KEY:
    print("ERROR: TAILSCALE_AUTH_KEY is missing.")
    print("In Colab, set it first:")
    print("import os")
    print("os.environ['TAILSCALE_AUTH_KEY'] = 'tskey-auth-xxxxx'")
    sys.exit(1)

print("Starting tailscaled userspace networking...")
run(["sudo", "pkill", "tailscaled"], check=False)
run(["sudo", "rm", "-rf", STATE_DIR])
run(["sudo", "mkdir", "-p", STATE_DIR])

with open("/tmp/tailscaled.log", "wb") as log:
    subprocess.Popen([
        "sudo", "tailscaled",
        "--tun=userspace-networking",
        f"--socket={SOCKET}",
        f"--statedir={STATE_DIR}",
    ], stdout=log, stderr=log)

time.sleep(5)

run([
    "sudo", "tailscale",
    f"--socket={SOCKET}",
    "up",
    f"--authkey={AUTH_KEY}",
    f"--hostname={HOSTNAME}",
])

print("Tailscale IPv4:")
subprocess.run(["tailscale", f"--socket={SOCKET}", "ip", "-4"], check=False)

print(f"Starting Kokoro TTS on port {PORT}...")
print(f"Output directory: {os.environ['OUTPUT_DIR']}")
server_cmd = [
    sys.executable, "-m", "uvicorn", "app.main:app",
    "--host", "0.0.0.0", "--port", str(PORT),
]
process = subprocess.Popen(server_cmd)
time.sleep(3)

print("Open from your PC using the Tailscale IP above:")
print(f"http://TAILSCALE_IP:{PORT}")
print("Keep this Colab cell running while you use the app.")

process.wait()
