import os
import uuid
from pathlib import Path
from typing import Optional

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from kokoro import KPipeline

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "/content/Kokoro_TTS_Colab_CPU/outputs"))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

AVAILABLE_VOICES = [
    "af_heart", "af_alloy", "af_aoede", "af_bella", "af_jessica", "af_kore",
    "af_nicole", "af_nova", "af_river", "af_sarah", "af_sky",
    "am_adam", "am_echo", "am_eric", "am_fenrir", "am_liam",
    "am_michael", "am_onyx", "am_puck", "am_santa",
]

app = FastAPI(title="Kokoro TTS Colab CPU App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load once when server starts. lang_code='a' = American English voices.
pipeline = KPipeline(lang_code="a")


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=20000)
    voice: str = Field(default="af_heart")
    filename: Optional[str] = None


@app.get("/")
def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health():
    return {"status": "ok", "engine": "kokoro"}


@app.get("/api/voices")
def voices():
    return {"voices": AVAILABLE_VOICES, "default": "af_heart"}


@app.post("/api/tts")
def generate_tts(payload: TTSRequest):
    text = payload.text.strip()
    voice = payload.voice.strip()

    if not text:
        raise HTTPException(status_code=400, detail="Text is required.")

    if voice not in AVAILABLE_VOICES:
        raise HTTPException(status_code=400, detail=f"Unsupported voice: {voice}")

    safe_name = payload.filename.strip() if payload.filename else f"kokoro_{uuid.uuid4().hex[:10]}"
    safe_name = "".join(c for c in safe_name if c.isalnum() or c in ["-", "_"]).strip() or "kokoro_audio"
    output_path = OUTPUT_DIR / f"{safe_name}.wav"

    try:
        chunks = []
        generator = pipeline(text, voice=voice)

        for _, _, audio in generator:
            audio_array = np.asarray(audio, dtype=np.float32)
            chunks.append(audio_array)

        if not chunks:
            raise HTTPException(status_code=500, detail="No audio was generated.")

        final_audio = np.concatenate(chunks)
        sf.write(str(output_path), final_audio, 24000)

        return {
            "success": True,
            "voice": voice,
            "audio_url": f"/outputs/{output_path.name}",
            "download_url": f"/outputs/{output_path.name}",
            "filename": output_path.name,
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {exc}")


app.mount("/outputs", StaticFiles(directory=str(OUTPUT_DIR)), name="outputs")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
