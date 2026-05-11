require('dotenv').config();
const path = require('path');
const {
  CONFIG,
  prepareBookFromFile,
  generateChunks,
  combineMp3,
  appendStage
} = require('./lib/engine');

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (['force','no-combine','help'].includes(key)) args[key] = true;
      else args[key] = argv[++i];
    }
  }
  return args;
}

function help() {
  console.log(`\nNode EPUB Audiobook CLI\n\nUsage:\n  node cli.js --bookpath "D:\\Books\\book.epub" --voice af_heart\n  node cli.js --textpath "D:\\Books\\chapter.txt" --title "My Book" --voice af_heart\n\nOptions:\n  --bookpath     EPUB path\n  --textpath     TXT path fallback\n  --title        Override book title\n  --voice        Kokoro voice, default af_heart\n  --force        Regenerate existing WAV chunks\n  --no-combine   Skip final MP3 combine\n\n`);
}

(async () => {
  const args = parseArgs(process.argv);
  if (args.help || (!args.bookpath && !args.textpath)) { help(); process.exit(args.help ? 0 : 1); }
  const voice = args.voice || 'af_heart';
  console.log('[START] Node EPUB Audiobook CLI');
  console.log(`[VOICE] ${voice}`);
  console.log(`[API] ${CONFIG.hfTtsApi}`);
  console.log(`[INPUT] ${args.bookpath || args.textpath}`);

  const prepared = await prepareBookFromFile({
    bookpath: args.bookpath,
    textpath: args.textpath,
    title: args.title,
    voice,
    copyOriginal: true
  });

  console.log(`[BOOK] ${prepared.bookInfo.book_title}`);
  console.log(`[BOOK FOLDER] ${prepared.paths.bookDir}`);
  console.log(`[CHUNKS] ${prepared.chunks.length}`);
  await appendStage(prepared.paths, 'cli', 'CLI generation started');

  const stats = await generateChunks({
    paths: prepared.paths,
    voice,
    force: !!args.force,
    onStage: row => {
      const tag = String(row.stage || 'stage').toUpperCase();
      const pos = row.index && row.total ? ` ${row.index}/${row.total}` : '';
      console.log(`[${tag}]${pos} ${row.message}`);
    }
  });

  console.log(`[SUMMARY] Total: ${stats.total} | Generated: ${stats.done} | Skipped: ${stats.skipped} | Failed: ${stats.failed}`);

  if (!args['no-combine']) {
    try {
      const finalPath = await combineMp3(prepared.paths, voice);
      console.log(`[FINAL] ${finalPath}`);
    } catch (err) {
      console.log('[COMBINE ERROR] Final MP3 combine failed. Install ffmpeg and try again.');
      console.log(`[COMBINE ERROR] ${err.message}`);
    }
  }

  console.log('[DONE] CLI completed');
})().catch(err => {
  console.error('[FATAL]', err.message);
  process.exit(1);
});
