const voiceSelect = document.getElementById("voiceSelect");
const filenameInput = document.getElementById("filenameInput");
const textInput = document.getElementById("textInput");
const generateBtn = document.getElementById("generateBtn");
const clearBtn = document.getElementById("clearBtn");
const statusBox = document.getElementById("status");
const resultBox = document.getElementById("result");
const audioPlayer = document.getElementById("audioPlayer");
const downloadLink = document.getElementById("downloadLink");

function setStatus(message) {
  statusBox.textContent = message;
}

async function loadVoices() {
  try {
    const response = await fetch("/api/voices");
    const data = await response.json();

    voiceSelect.innerHTML = "";
    data.voices.forEach((voice) => {
      const option = document.createElement("option");
      option.value = voice;
      option.textContent = voice;
      if (voice === data.default) option.selected = true;
      voiceSelect.appendChild(option);
    });
  } catch (error) {
    setStatus("Failed to load voices.");
  }
}

async function generateVoice() {
  const text = textInput.value.trim();
  const voice = voiceSelect.value;
  const filename = filenameInput.value.trim() || "kokoro_voice";

  if (!text) {
    setStatus("Please enter text first.");
    return;
  }

  generateBtn.disabled = true;
  resultBox.classList.add("hidden");
  setStatus("Generating voice...");

  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, voice, filename }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Generation failed.");
    }

    const cacheBustUrl = `${data.audio_url}?t=${Date.now()}`;
    audioPlayer.src = cacheBustUrl;
    downloadLink.href = data.download_url;
    downloadLink.download = data.filename;

    resultBox.classList.remove("hidden");
    setStatus(`Done. Voice: ${data.voice}. File: ${data.filename}`);
  } catch (error) {
    setStatus(`Error: ${error.message}`);
  } finally {
    generateBtn.disabled = false;
  }
}

clearBtn.addEventListener("click", () => {
  textInput.value = "";
  resultBox.classList.add("hidden");
  setStatus("Ready.");
});

generateBtn.addEventListener("click", generateVoice);

loadVoices();
