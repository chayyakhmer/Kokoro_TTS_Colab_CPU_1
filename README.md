# Node EPUB Audiobook App - Advanced

Local Windows Node.js app that controls EPUB parsing, smart chunking, manifest storage, staged progress, and final MP3 combine. Kokoro TTS generation is lifted to your Hugging Face FastAPI Space.

## Install

```bat
npm install
copy .env.example .env
```

Edit `.env` and set `HF_TOKEN`.

## Web mode

```bat
npm start
```

Open:

```text
http://localhost:4190
```

## CLI mode

```bat
node cli.js --bookpath "D:\Home_server\Books\The Art of Seduction -Greene, Robert .epub" --voice af_heart
```

Text fallback:

```bat
node cli.js --textpath "D:\Books\chapter.txt" --title "My Book" --voice af_heart
```

No final MP3 combine:

```bat
node cli.js --bookpath "D:\Books\book.epub" --voice af_heart --no-combine
```

Force regenerate existing WAV chunks:

```bat
node cli.js --bookpath "D:\Books\book.epub" --voice af_heart --force
```

## Storage design

All chunks are saved by book name:

```text
storage/books/<book_slug>/
├── original.epub
├── book.json
├── chapters.json
├── chunks.json
├── stage-log.jsonl
├── chunks/
│   ├── ch001_chunk0001_af_heart.wav
│   └── ch001_chunk0002_af_heart.wav
└── final/
    └── <book_slug>.mp3
```

If a WAV chunk already exists and hash matches, it is skipped.
