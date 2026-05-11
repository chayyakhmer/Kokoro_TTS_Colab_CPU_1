import requests

url = "http://127.0.0.1:7860/api/tts"
payload = {
    "text": "Hello from Kokoro TTS running on CPU.",
    "voice": "af_heart",
    "filename": "test_voice",
}

response = requests.post(url, json=payload, timeout=300)
print(response.status_code)
print(response.text[:1000])
