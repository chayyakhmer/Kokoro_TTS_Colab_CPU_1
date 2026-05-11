import os
from pathlib import Path

PORT = int(os.environ.get("PORT", "7860"))
OUTPUT_DIR = os.environ.get("OUTPUT_DIR", "/content/Kokoro_TTS_Colab_CPU/outputs")
Path(OUTPUT_DIR).mkdir(parents=True, exist_ok=True)
os.environ["OUTPUT_DIR"] = OUTPUT_DIR

print(f"Starting Kokoro TTS on port {PORT}...")
print(f"Output directory: {OUTPUT_DIR}")

try:
    from google.colab import output
    print("Opening Colab app iframe...")
    output.serve_kernel_port_as_iframe(PORT, height=800)
except Exception as exc:
    print(f"Colab iframe not available: {exc}")
    print(f"Open locally: http://127.0.0.1:{PORT}")

import uvicorn
uvicorn.run("app.main:app", host="0.0.0.0", port=PORT, reload=False)
