let currentSlug = null;
let pollTimer = null;

const $ = (id) => document.getElementById(id);

async function api(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function addLog(logs) {
  const box = $('logBox');
  box.innerHTML = (logs || []).slice(-200).reverse().map(r => `
    <div class="row"><span class="ts">${r.ts || ''}</span> <span class="stage-tag">[${r.stage || 'stage'}]</span> ${r.message || ''}</div>
  `).join('');
}

function setStage(stage) {
  document.querySelectorAll('.stage').forEach(el => {
    el.classList.remove('active');
    const name = el.dataset.stage;
    if (name === stage || (stage === 'skip' && name === 'saved')) el.classList.add('active');
  });
}

function renderChunks(chunks) {
  $('chunkPreview').innerHTML = (chunks || []).slice(0, 50).map(c => `
    <div class="chunk"><strong>${c.chunk_id}</strong> · ${c.char_count} chars · ${c.status}<p>${(c.text || '').replace(/[<>&]/g, s => ({'<':'&lt;','>':'&gt;','&':'&amp;'}[s]))}</p></div>
  `).join('');
}

async function loadVoices() {
  const data = await api('/api/voices');
  $('voiceSelect').innerHTML = data.voices.map(v => `<option value="${v}">${v}</option>`).join('');
}

async function checkHealth() {
  try { const h = await api('/api/health'); $('health').textContent = `Online · ${h.port}`; }
  catch { $('health').textContent = 'Offline'; }
}

function showBook(data) {
  currentSlug = data.book_slug || data.book?.book_slug;
  $('controlPanel').style.display = '';
  $('detailPanel').style.display = '';
  $('bookTitle').textContent = data.book?.book_title || currentSlug;
  $('bookMeta').textContent = `${data.total_chunks || data.book?.total_chunks || 0} chunks · storage/books/${currentSlug}`;
  $('downloadLink').href = `/api/books/${currentSlug}/download/final`;
}

async function refreshProgress() {
  if (!currentSlug) return;
  const p = await api(`/api/books/${currentSlug}/progress`);
  $('progressText').textContent = `${p.percent}%`;
  $('progressCount').textContent = `${p.done} / ${p.total} done · ${p.failed} failed`;
  $('barFill').style.width = `${p.percent}%`;
  addLog(p.logs);
  setStage(p.job?.stage || 'prepare');
  if (!p.job?.running && pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  const detail = await api(`/api/books/${currentSlug}`);
  renderChunks(detail.manifest?.chunks || []);
}

$('uploadForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = await api('/api/books/upload', { method: 'POST', body: fd });
  showBook(data);
  await refreshProgress();
});

$('prepareTextBtn').addEventListener('click', async () => {
  const data = await api('/api/books/from-text', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: $('textTitle').value, text: $('textInput').value, voice: $('voiceSelect').value })
  });
  showBook(data);
  await refreshProgress();
});

async function startGenerate(force=false) {
  if (!currentSlug) return alert('Prepare a book first');
  await api(`/api/books/${currentSlug}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice: $('voiceSelect').value, force }) });
  if (!pollTimer) pollTimer = setInterval(refreshProgress, 2000);
  await refreshProgress();
}

$('generateBtn').addEventListener('click', () => startGenerate(false));
$('forceBtn').addEventListener('click', () => startGenerate(true));

loadVoices();
checkHealth();
