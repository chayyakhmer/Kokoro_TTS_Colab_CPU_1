import os
import shutil
import subprocess
import time
from pathlib import Path

PORT = int(os.environ.get("PORT", "7860"))
AUTH_KEY = os.environ.get("TAILSCALE_AUTH_KEY", "").strip()
HOSTNAME = os.environ.get("TAILSCALE_HOSTNAME", "colab-kokoro-tts").strip()
SOCKET = "/tmp/tailscale-colab/tailscaled.sock"
STATEDIR = "/tmp/tailscale-colab"

if not AUTH_KEY:
    raise SystemExit(
        "Missing TAILSCALE_AUTH_KEY. Set it in Colab first, for example:\n"
        "import os\n"
        "os.environ['TAILSCALE_AUTH_KEY'] = 'tskey-auth-...'"
    )


def run(args, check=True, hide_token=False):
    shown = " ".join(args)
    if hide_token:
        shown = shown.replace(AUTH_KEY, "***TAILSCALE_AUTH_KEY***")
    print(f"$ {shown}")
    return subprocess.run(args, check=check)


def sudo_args(*args):
    if shutil.which("sudo"):
        return ["sudo", *args]
    return list(args)


# Auto-install Tailscale if user forgot the install cell.
if shutil.which("tailscale") is None or shutil.which("tailscaled") is None:
    print("Tailscale command not found. Installing Tailscale first...")
    run(["bash", "install_tailscale_colab.sh"])

print("Starting Tailscale userspace networking...")
run(sudo_args("pkill", "tailscaled"), check=False)
run(sudo_args("rm", "-rf", STATEDIR))
run(sudo_args("mkdir", "-p", STATEDIR))

# Start tailscaled in background.
cmd = f"nohup tailscaled --tun=userspace-networking --socket={SOCKET} --statedir={STATEDIR} > /tmp/tailscaled.log 2>&1 &"
run(sudo_args("bash", "-lc", cmd))
time.sleep(5)

run(
    sudo_args(
        "tailscale",
        f"--socket={SOCKET}",
        "up",
        f"--authkey={AUTH_KEY}",
        f"--hostname={HOSTNAME}",
    ),
    hide_token=True,
)

print("Tailscale IP:")
run(["tailscale", f"--socket={SOCKET}", "ip", "-4"], check=False)
print(f"Open from your PC: http://TAILSCALE_IP:{PORT}")

# Start the normal Colab app. This keeps the cell running.
os.environ["PORT"] = str(PORT)
os.environ.setdefault("OUTPUT_DIR", str(Path.cwd() / "outputs"))
import run_colab  # noqa: F401
