import os
import subprocess
import sys
import time
from pathlib import Path

PORT = int(os.getenv("PORT", "7860"))
os.environ.setdefault("OUTPUT_DIR", str(Path.cwd() / "outputs"))
Path(os.environ["OUTPUT_DIR"]).mkdir(parents=True, exist_ok=True)

cmd = [
    sys.executable,
    "-m",
    "uvicorn",
    "app.main:app",
    "--host",
    "0.0.0.0",
    "--port",
    str(PORT),
]

print(f"Starting Kokoro TTS on port {PORT}...")
print(f"Output directory: {os.environ['OUTPUT_DIR']}")

process = subprocess.Popen(cmd)
time.sleep(3)

try:
    from google.colab import output
    print("Opening Colab app window...")
    output.serve_kernel_port_as_window(PORT)
    print("If the window does not open, run:")
    print(f"from google.colab import output; output.serve_kernel_port_as_iframe({PORT}, height=800)")
except Exception:
    print(f"Server running at: http://127.0.0.1:{PORT}")
    print("For Colab, run this inside a notebook:")
    print(f"from google.colab import output; output.serve_kernel_port_as_window({PORT})")

process.wait()
