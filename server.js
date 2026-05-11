const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
require('dotenv').config();

const {
  CONFIG,
  DEFAULT_VOICES,
  prepareBookFromFile,
  generateChunks,
  combineMp3,
  getBookPaths,
  readJson,
  readStageLog,
  appendStage
} = require('./lib/engine');

const app = express();
const PORT = process.env.PORT || 4190;
const upload = multer({ dest: path.join(CONFIG.storageDir, 'uploads') });
const jobs = new Map();

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/storage', express.static(path.join(__dirname, CONFIG.storageDir)));

function jobStatus(bookSlug) {
  return jobs.get(bookSlug) || { running: false, message: 'idle' };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, port: PORT, mode: 'web', hf_api: CONFIG.hfTtsApi });
});

app.get('/api/voices', (req, res) => {
  res.json({ voices: DEFAULT_VOICES });
});

app.post('/api/books/upload', upload.single('book'), async (req, res) => {
  try {
    const voice = req.body.voice || 'af_heart';
    const title = req.body.title || undefined;
    const inputPath = req.file?.path;
    if (!inputPath) return res.status(400).json({ error: 'Missing EPUB/TXT upload' });
    const originalName = req.file.originalname || 'book.epub';
    const isTxt = /\.txt$/i.test(originalName);
    const prepared = await prepareBookFromFile({
      bookpath: isTxt ? null : inputPath,
      textpath: isTxt ? inputPath : null,
      title: title || originalName.replace(/\.[^.]+$/, ''),
      voice,
      copyOriginal: false
    });
    await fsp.copyFile(inputPath, path.join(prepared.paths.bookDir, `original${path.extname(originalName) || '.epub'}`)).catch(() => {});
    res.json({
      success: true,
      book: prepared.bookInfo,
      book_slug: prepared.paths.bookSlug,
      total_chunks: prepared.chunks.length,
      storage: prepared.paths.bookDir
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/books/from-text', async (req, res) => {
  try {
    const { text, title = 'Pasted Text', voice = 'af_heart' } = req.body;
    if (!text || text.trim().length < 5) return res.status(400).json({ error: 'Text is empty' });
    const tempDir = path.join(CONFIG.storageDir, 'uploads');
    await fsp.mkdir(tempDir, { recursive: true });
    const tempPath = path.join(tempDir, `pasted_${Date.now()}.txt`);
    await fsp.writeFile(tempPath, text, 'utf8');
    const prepared = await prepareBookFromFile({ textpath: tempPath, title, voice, copyOriginal: true });
    res.json({ success: true, book: prepared.bookInfo, book_slug: prepared.paths.bookSlug, total_chunks: prepared.chunks.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/books/:slug', async (req, res) => {
  try {
    const paths = getBookPaths(req.params.slug);
    const book = await readJson(paths.bookJson, null);
    const manifest = await readJson(paths.chunksJson, null);
    if (!book || !manifest) return res.status(404).json({ error: 'Book not found' });
    const logs = await readStageLog(paths);
    res.json({ book, manifest: { ...manifest, chunks: manifest.chunks.slice(0, 50) }, job: jobStatus(paths.bookSlug), logs: logs.slice(-200) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/books/:slug/generate', async (req, res) => {
  const paths = getBookPaths(req.params.slug);
  const voice = req.body.voice || 'af_heart';
  const force = !!req.body.force;
  if (jobs.get(paths.bookSlug)?.running) return res.status(409).json({ error: 'Job already running' });
  jobs.set(paths.bookSlug, { running: true, stage: 'starting', message: 'Generation started', started_at: new Date().toISOString() });
  res.json({ success: true, book_slug: paths.bookSlug, message: 'Generation started' });

  (async () => {
    try {
      await appendStage(paths, 'start', 'Web generation job started');
      const stats = await generateChunks({
        paths,
        voice,
        force,
        onStage: row => jobs.set(paths.bookSlug, { running: true, stage: row.stage, message: row.message, row })
      });
      let finalPath = null;
      try { finalPath = await combineMp3(paths, voice); } catch (err) { await appendStage(paths, 'combine_error', 'MP3 combine failed. Check ffmpeg installation.', { error: err.message }); }
      jobs.set(paths.bookSlug, { running: false, stage: 'done', message: 'Generation completed', stats, finalPath });
    } catch (err) {
      await appendStage(paths, 'fatal', 'Generation stopped with fatal error', { error: err.message }).catch(() => {});
      jobs.set(paths.bookSlug, { running: false, stage: 'fatal', message: err.message });
    }
  })();
});

app.get('/api/books/:slug/progress', async (req, res) => {
  try {
    const paths = getBookPaths(req.params.slug);
    const manifest = await readJson(paths.chunksJson, { chunks: [] });
    const logs = await readStageLog(paths);
    const total = manifest.chunks.length;
    const done = manifest.chunks.filter(c => c.status === 'done').length;
    const failed = manifest.chunks.filter(c => c.status === 'failed').length;
    const pending = total - done - failed;
    const percent = total ? Math.round((done / total) * 100) : 0;
    res.json({ book_slug: paths.bookSlug, total, done, failed, pending, percent, job: jobStatus(paths.bookSlug), logs: logs.slice(-200) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/books/:slug/download/final', async (req, res) => {
  const paths = getBookPaths(req.params.slug);
  const file = path.join(paths.finalDir, `${paths.bookSlug}.mp3`);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Final MP3 not found yet' });
  res.download(file);
});

app.get('/api/books/:slug/chunks/:file', (req, res) => {
  const paths = getBookPaths(req.params.slug);
  const file = path.join(paths.chunksDir, req.params.file);
  if (!fs.existsSync(file)) return res.status(404).send('not found');
  res.sendFile(path.resolve(file));
});

app.listen(PORT, () => {
  console.log(`[WEB] Node EPUB Audiobook App running at http://localhost:${PORT}`);
  console.log(`[WEB] Hugging Face API: ${CONFIG.hfTtsApi}`);
});
