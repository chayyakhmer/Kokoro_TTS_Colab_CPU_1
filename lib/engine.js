const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');
const cheerio = require('cheerio');

require('dotenv').config();

const DEFAULT_VOICES = [
  'af_heart','af_alloy','af_aoede','af_bella','af_jessica','af_kore','af_nicole','af_nova','af_river','af_sarah','af_sky',
  'am_adam','am_echo','am_eric','am_fenrir','am_liam','am_michael','am_onyx','am_puck','am_santa'
];

function cfgNum(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? n : fallback;
}

const CONFIG = {
  storageDir: process.env.STORAGE_DIR || 'storage',
  hfTtsApi: process.env.HUGGINGFACE_TTS_API || 'https://kim168-kokoro-tts.hf.space/api/tts',
  hfBaseUrl: process.env.HUGGINGFACE_BASE_URL || 'https://kim168-kokoro-tts.hf.space',
  hfToken: process.env.HF_TOKEN || '',
  targetChars: cfgNum('TARGET_CHARS', 1200),
  minChars: cfgNum('MIN_CHARS', 300),
  maxChars: cfgNum('MAX_CHARS', 1500),
  hardMaxChars: cfgNum('HARD_MAX_CHARS', 2000),
  silenceMs: cfgNum('SILENCE_MS', 500)
};

function slugify(input) {
  return String(input || 'book')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 90) || 'book';
}

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function nowIso() { return new Date().toISOString(); }

async function ensureDir(dir) { await fsp.mkdir(dir, { recursive: true }); }

async function writeJson(file, data) {
  await ensureDir(path.dirname(file));
  await fsp.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

async function readJson(file, fallback = null) {
  try { return JSON.parse(await fsp.readFile(file, 'utf8')); } catch { return fallback; }
}

function stripExt(fileName) { return path.basename(fileName).replace(/\.[^.]+$/, ''); }

function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '—')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map(line => line.trim())
    .filter(line => !/^\d+$/.test(line))
    .join('\n')
    .trim();
}

function splitParagraphs(text) {
  return normalizeText(text)
    .split(/\n\s*\n+/)
    .map(p => p.trim())
    .filter(Boolean);
}

const ABBR = new Set(['Mr.','Mrs.','Ms.','Dr.','Prof.','Sr.','Jr.','St.','vs.','etc.','e.g.','i.e.','U.S.','U.K.']);

function splitSentences(paragraph) {
  const s = paragraph.replace(/\s+/g, ' ').trim();
  if (!s) return [];
  const out = [];
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (!'.?!;:'.includes(ch)) continue;
    const prevWord = s.slice(Math.max(0, i - 10), i + 1).split(/\s/).pop();
    if (ABBR.has(prevWord)) continue;
    let end = i + 1;
    while (end < s.length && /["')\]]/.test(s[end])) end++;
    const next = s[end];
    if (end >= s.length || /\s/.test(next)) {
      const sent = s.slice(start, end).trim();
      if (sent) out.push(sent);
      start = end;
    }
  }
  const rest = s.slice(start).trim();
  if (rest) out.push(rest);
  return out.length ? out : [s];
}

function splitLongSentence(sentence, hardMax = CONFIG.hardMaxChars) {
  if (sentence.length <= hardMax) return [sentence];
  const parts = [];
  let rest = sentence.trim();
  while (rest.length > hardMax) {
    const window = rest.slice(0, hardMax);
    let cut = Math.max(window.lastIndexOf(';'), window.lastIndexOf(':'), window.lastIndexOf(','), window.lastIndexOf('—'));
    if (cut < Math.floor(hardMax * 0.55)) cut = window.lastIndexOf(' ');
    if (cut < 50) cut = hardMax;
    parts.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

function mergeSmallChunks(chunks, minChars = CONFIG.minChars, maxChars = CONFIG.maxChars) {
  const merged = [];
  for (const chunk of chunks) {
    if (!merged.length) { merged.push(chunk); continue; }
    const last = merged[merged.length - 1];
    const candidate = `${last}\n\n${chunk}`.trim();
    if ((last.length < minChars || chunk.length < minChars) && candidate.length <= maxChars) {
      merged[merged.length - 1] = candidate;
    } else {
      merged.push(chunk);
    }
  }
  return merged;
}

function buildSmartChunks(chapters, opts = {}) {
  const maxChars = opts.maxChars || CONFIG.maxChars;
  const hardMaxChars = opts.hardMaxChars || CONFIG.hardMaxChars;
  const all = [];
  for (const chapter of chapters) {
    const chapterChunks = [];
    const paragraphs = splitParagraphs(chapter.text);
    for (const paragraph of paragraphs) {
      const sentences = splitSentences(paragraph);
      let current = '';
      for (const sentence of sentences) {
        const parts = sentence.length > hardMaxChars ? splitLongSentence(sentence, hardMaxChars) : [sentence];
        for (const part of parts) {
          const candidate = (current ? `${current} ${part}` : part).trim();
          if (candidate.length <= maxChars) {
            current = candidate;
          } else {
            if (current) chapterChunks.push(current);
            current = part;
          }
        }
      }
      if (current) chapterChunks.push(current);
    }
    const fixed = mergeSmallChunks(chapterChunks);
    fixed.forEach((text, idx) => {
      all.push({
        chunk_id: `ch${String(chapter.chapter_index).padStart(3, '0')}_chunk${String(idx + 1).padStart(4, '0')}`,
        chapter_index: chapter.chapter_index,
        chapter_title: chapter.chapter_title,
        chunk_index: idx + 1,
        text,
        char_count: text.length,
        status: 'pending'
      });
    });
  }
  return all;
}

function parseOpfMetadata(zip) {
  const container = zip.getEntry('META-INF/container.xml');
  let opfPath = null;
  if (container) {
    const xml = container.getData().toString('utf8');
    const m = xml.match(/full-path=["']([^"']+)["']/i);
    opfPath = m && m[1];
  }
  if (!opfPath) return { title: null, spinePaths: [] };
  const opfEntry = zip.getEntry(opfPath);
  if (!opfEntry) return { title: null, spinePaths: [] };
  const opf = opfEntry.getData().toString('utf8');
  const $ = cheerio.load(opf, { xmlMode: true });
  const title = $('dc\\:title, title').first().text().trim() || null;
  const manifest = {};
  $('manifest item').each((_, el) => {
    const id = $(el).attr('id');
    const href = $(el).attr('href');
    if (id && href) manifest[id] = href;
  });
  const base = path.posix.dirname(opfPath);
  const spinePaths = [];
  $('spine itemref').each((_, el) => {
    const idref = $(el).attr('idref');
    const href = manifest[idref];
    if (href && /\.(xhtml|html|htm)$/i.test(href)) {
      spinePaths.push(path.posix.normalize(path.posix.join(base, href)));
    }
  });
  return { title, spinePaths };
}

async function parseEpub(epubPath) {
  const zip = new AdmZip(epubPath);
  const { title, spinePaths } = parseOpfMetadata(zip);
  const paths = spinePaths.length ? spinePaths : zip.getEntries().map(e => e.entryName).filter(n => /\.(xhtml|html|htm)$/i.test(n));
  const chapters = [];
  let idx = 1;
  for (const p of paths) {
    const entry = zip.getEntry(p);
    if (!entry) continue;
    const html = entry.getData().toString('utf8');
    const $ = cheerio.load(html);
    $('script, style, nav').remove();
    let chapterTitle = $('h1,h2,h3,title').first().text().trim() || `Chapter ${idx}`;
    let text = $('body').text('\n\n') || $.root().text('\n\n');
    text = normalizeText(text);
    if (text.length < 80) continue;
    chapters.push({ chapter_index: idx, chapter_title: chapterTitle, text });
    idx++;
  }
  return { title: title || stripExt(epubPath), chapters };
}

async function parseText(textPath, title) {
  const text = await fsp.readFile(textPath, 'utf8');
  return { title: title || stripExt(textPath), chapters: [{ chapter_index: 1, chapter_title: title || 'Text', text: normalizeText(text) }] };
}

function getBookPaths(bookTitle) {
  const bookSlug = slugify(bookTitle);
  const bookDir = path.join(CONFIG.storageDir, 'books', bookSlug);
  return {
    bookSlug,
    bookDir,
    chunksDir: path.join(bookDir, 'chunks'),
    finalDir: path.join(bookDir, 'final'),
    bookJson: path.join(bookDir, 'book.json'),
    chaptersJson: path.join(bookDir, 'chapters.json'),
    chunksJson: path.join(bookDir, 'chunks.json'),
    stageLog: path.join(bookDir, 'stage-log.jsonl')
  };
}

async function appendStage(paths, stage, message, extra = {}) {
  const row = { ts: nowIso(), stage, message, ...extra };
  await ensureDir(paths.bookDir);
  await fsp.appendFile(paths.stageLog, JSON.stringify(row) + '\n', 'utf8');
  return row;
}

function chunkHash(chunk, voice) {
  return sha256(`${voice}\n${chunk.text}`);
}

function chunkFileName(chunk, voice) {
  return `${chunk.chunk_id}_${voice}.wav`;
}

async function prepareBookFromFile({ bookpath, textpath, title, voice = 'af_heart', copyOriginal = true }) {
  let book;
  let originalPath = bookpath || textpath;
  if (bookpath) book = await parseEpub(bookpath);
  else if (textpath) book = await parseText(textpath, title);
  else throw new Error('Missing --bookpath or --textpath');
  if (title) book.title = title;
  const paths = getBookPaths(book.title || stripExt(originalPath));
  await ensureDir(paths.chunksDir);
  await ensureDir(paths.finalDir);
  if (copyOriginal && originalPath) {
    const ext = path.extname(originalPath) || '.txt';
    await fsp.copyFile(originalPath, path.join(paths.bookDir, `original${ext}`)).catch(() => {});
  }
  const chunks = buildSmartChunks(book.chapters);
  for (const chunk of chunks) {
    chunk.voice = voice;
    chunk.text_hash = chunkHash(chunk, voice);
    chunk.audio_path = path.join('chunks', chunkFileName(chunk, voice)).replace(/\\/g, '/');
  }
  const bookInfo = {
    book_title: book.title,
    book_slug: paths.bookSlug,
    voice,
    created_at: nowIso(),
    total_chapters: book.chapters.length,
    total_chunks: chunks.length,
    storage: paths.bookDir
  };
  await writeJson(paths.bookJson, bookInfo);
  await writeJson(paths.chaptersJson, book.chapters.map(c => ({ chapter_index: c.chapter_index, chapter_title: c.chapter_title, char_count: c.text.length })));
  await writeJson(paths.chunksJson, { ...bookInfo, chunks });
  await appendStage(paths, 'prepare', 'Book prepared and smart chunks written', { total_chunks: chunks.length });
  return { bookInfo, paths, chapters: book.chapters, chunks };
}

async function callHuggingFaceTts(text, voice) {
  const headers = { 'Content-Type': 'application/json' };
  if (CONFIG.hfToken) headers.Authorization = `Bearer ${CONFIG.hfToken}`;
  const res = await fetch(CONFIG.hfTtsApi, { method: 'POST', headers, body: JSON.stringify({ text, voice }) });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) throw new Error(`Hugging Face API HTTP ${res.status}: ${await res.text()}`);
  if (contentType.includes('audio') || contentType.includes('octet-stream')) {
    return Buffer.from(await res.arrayBuffer());
  }
  const json = await res.json();
  if (!json.success && !json.audio_url && !json.download_url && !json.audio_base64) {
    throw new Error(`Unexpected TTS JSON: ${JSON.stringify(json).slice(0, 500)}`);
  }
  if (json.audio_base64) return Buffer.from(json.audio_base64, 'base64');
  const downloadUrl = json.download_url || json.audio_url;
  const wavUrl = new URL(downloadUrl, CONFIG.hfBaseUrl).toString();
  const wavHeaders = {};
  if (CONFIG.hfToken) wavHeaders.Authorization = `Bearer ${CONFIG.hfToken}`;
  const wavRes = await fetch(wavUrl, { headers: wavHeaders });
  if (!wavRes.ok) throw new Error(`WAV download HTTP ${wavRes.status}: ${await wavRes.text()}`);
  return Buffer.from(await wavRes.arrayBuffer());
}

async function generateChunks({ paths, voice = 'af_heart', force = false, onStage = null }) {
  const manifest = await readJson(paths.chunksJson);
  if (!manifest || !manifest.chunks) throw new Error(`Missing chunks manifest: ${paths.chunksJson}`);
  let done = 0, skipped = 0, failed = 0;
  const total = manifest.chunks.length;
  for (let i = 0; i < manifest.chunks.length; i++) {
    const chunk = manifest.chunks[i];
    chunk.voice = voice;
    chunk.text_hash = chunkHash(chunk, voice);
    chunk.audio_path = path.join('chunks', chunkFileName(chunk, voice)).replace(/\\/g, '/');
    const localPath = path.join(paths.bookDir, chunk.audio_path);
    const label = `${i + 1}/${total} ${path.basename(localPath)}`;
    const exists = fs.existsSync(localPath);
    if (exists && !force && chunk.status === 'done' && chunk.text_hash === chunkHash(chunk, voice)) {
      skipped++;
      const row = await appendStage(paths, 'skip', `Existing valid WAV found: ${label}`, { index: i + 1, total });
      if (onStage) onStage(row);
      continue;
    }
    try {
      const row1 = await appendStage(paths, 'generate', `Sending chunk to Hugging Face: ${label}`, { index: i + 1, total });
      if (onStage) onStage(row1);
      const wav = await callHuggingFaceTts(chunk.text, voice);
      await ensureDir(path.dirname(localPath));
      await fsp.writeFile(localPath, wav);
      chunk.status = 'done';
      chunk.audio_path = chunk.audio_path.replace(/\\/g, '/');
      chunk.generated_at = nowIso();
      done++;
      await writeJson(paths.chunksJson, manifest);
      const row2 = await appendStage(paths, 'saved', `Saved WAV chunk: ${path.basename(localPath)}`, { index: i + 1, total, bytes: wav.length });
      if (onStage) onStage(row2);
    } catch (err) {
      failed++;
      chunk.status = 'failed';
      chunk.error = err.message;
      await writeJson(paths.chunksJson, manifest);
      const row = await appendStage(paths, 'error', `Chunk failed: ${label}`, { error: err.message, index: i + 1, total });
      if (onStage) onStage(row);
    }
  }
  return { total, done, skipped, failed };
}

function runProcess(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, shell: false });
    let stderr = '';
    p.stderr.on('data', d => stderr += d.toString());
    p.on('close', code => code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}: ${stderr}`)));
    p.on('error', reject);
  });
}

async function combineMp3(paths, voice = 'af_heart') {
  const manifest = await readJson(paths.chunksJson);
  if (!manifest || !manifest.chunks) throw new Error('Missing chunks.json');
  await ensureDir(paths.finalDir);
  const listPath = path.join(paths.bookDir, 'ffmpeg-list.txt');
  const lines = [];
  for (const chunk of manifest.chunks) {
    const audioPath = path.join(paths.bookDir, chunk.audio_path || path.join('chunks', chunkFileName(chunk, voice)));
    if (fs.existsSync(audioPath)) lines.push(`file '${audioPath.replace(/'/g, "'\\''")}'`);
  }
  if (!lines.length) throw new Error('No WAV chunks found to combine');
  await fsp.writeFile(listPath, lines.join('\n'), 'utf8');
  const out = path.join(paths.finalDir, `${paths.bookSlug}.mp3`);
  await appendStage(paths, 'combine', 'Combining WAV chunks to final MP3', { chunks: lines.length });
  await runProcess('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-codec:a', 'libmp3lame', '-b:a', '128k', out], process.cwd());
  await appendStage(paths, 'final', `Final MP3 ready: ${out}`, { final_path: out });
  return out;
}

async function readStageLog(paths) {
  try {
    const raw = await fsp.readFile(paths.stageLog, 'utf8');
    return raw.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  } catch { return []; }
}

module.exports = {
  CONFIG, DEFAULT_VOICES, slugify, getBookPaths, prepareBookFromFile, generateChunks, combineMp3, readJson, writeJson, readStageLog, appendStage, buildSmartChunks, parseEpub, parseText
};
