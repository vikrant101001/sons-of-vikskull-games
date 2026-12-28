/* Makes the narrator's voice for Sprig, on this computer, for free.

   npm run voice                    voice every line that has no audio yet (or whose words changed)
   npm run voice -- --all           redo every line
   npm run voice -- --exaggeration=0.7 --cfg=0.3     more emotion / slower, more deliberate
   npm run voice -- --engine=kokoro --voice=am_michael   the older, simpler voice model

   Chatterbox (the default) speaks in the voice of tools/voice/my-voice.wav, a 10 to 15 second recording.
   Make one with the recorder: open http://localhost:5173/tools/voice/record.html while `npm run dev` runs.
   Without a recording it uses Chatterbox's own voice.

   Lines come from the game itself: the opening (index.html #story), the climb (lore.js),
   and the ending (index.html #cine). Each line becomes play/sprig/audio/vo/<id>.mp3, and
   play/sprig/audio/vo.json tells the game which file goes with which line and how long it is. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Mp3Encoder } from '@breezystack/lamejs';

const here = import.meta.dirname;
const game = resolve(here, '../../play/sprig');
const outDir = join(game, 'audio/vo');
const work = join(here, '.work');
const manifestFile = join(game, 'audio/vo.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const old = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
const keep = (k, def) => args[k] ?? (old.engine === (args.engine || old.engine || 'chatterbox') ? old[k] : undefined) ?? def;

const engine = args.engine || 'chatterbox';
const ref = join(here, 'my-voice.wav');
const settings = engine === 'chatterbox'
  ? { engine, exaggeration: Number(keep('exaggeration', 0.55)), cfg: Number(keep('cfg', 0.3)),
      ref: existsSync(ref) ? createHash('sha1').update(readFileSync(ref)).digest('hex').slice(0, 10) : 'builtin' }
  : { engine, voice: keep('voice', 'am_michael'), speed: Number(keep('speed', 0.92)) };

/* ---------- the lines, read from the game ---------- */
const html = readFileSync(join(game, 'index.html'), 'utf8');
const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, '').trim();
const block = id => (html.match(new RegExp(`<div id="${id}"[\\s\\S]*?</div>`)) || [''])[0];
const story = [...block('story').matchAll(/<p class="line">([\s\S]*?)<\/p>/g)].map(m => decode(m[1]));
const ending = [...block('cine').matchAll(/<p class="sub">([\s\S]*?)<\/p>/g)].map(m => decode(m[1]));
const win = {};
runInNewContext(readFileSync(join(game, 'lore.js'), 'utf8'), { window: win });
const climb = (win.SPRIG_LORE || []).flatMap(b => b.lines);
if (win.SPRIG_GIFT_LINE) climb.push(win.SPRIG_GIFT_LINE);
const lines = [...new Set([...story, ...climb, ...ending])];

/* ---------- audio helpers ---------- */
function mp3(samples, rate) {
  const enc = new Mp3Encoder(1, rate, 64), pcm = new Int16Array(samples.length), parts = [];
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 32767;
  for (let i = 0; i < pcm.length; i += 1152) { const b = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (b.length) parts.push(Buffer.from(b)); }
  const end = enc.flush(); if (end.length) parts.push(Buffer.from(end));
  return Buffer.concat(parts);
}
function tidy(a, rate) {                     // trim the quiet at both ends (keeping a breath) and even out the level
  let s = 0, e = a.length - 1;
  while (s < e && Math.abs(a[s]) < .01) s++;
  while (e > s && Math.abs(a[e]) < .01) e--;
  a = a.slice(Math.max(0, s - rate * .05), Math.min(a.length, e + rate * .2));
  let peak = 0; for (const v of a) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < a.length; i++) a[i] *= .89 / peak;
  return a;
}
function readWav(file) {
  const b = readFileSync(file); let o = 12, rate = 24000;
  while (o < b.length) {
    const id = b.toString('ascii', o, o + 4), size = b.readUInt32LE(o + 4);
    if (id === 'fmt ') rate = b.readUInt32LE(o + 12);
    if (id === 'data') { const n = size / 2, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = b.readInt16LE(o + 8 + i * 2) / 32768; return { audio: a, rate }; }
    o += 8 + size;
  }
  throw new Error('no audio in ' + file);
}

/* ---------- what needs doing ---------- */
mkdirSync(outDir, { recursive: true }); mkdirSync(work, { recursive: true });
const manifest = { ...settings, lines: {} };
const pending = [];
for (const text of lines) {
  const id = createHash('sha1').update(JSON.stringify([settings, text])).digest('hex').slice(0, 12);
  const file = `${id}.mp3`, prev = old.lines?.[text];
  if (!args.all && prev?.file === file && existsSync(join(outDir, file))) manifest.lines[text] = prev;
  else pending.push({ text, file });
}
const save = () => {
  const ordered = { ...manifest, lines: {} };
  for (const t of lines) if (manifest.lines[t]) ordered.lines[t] = manifest.lines[t];
  // until every line is redone, keep the old audio for the lines not reached yet, so the game still has a voice
  for (const t of lines) if (!ordered.lines[t] && old.lines?.[t] && existsSync(join(outDir, old.lines[t].file))) ordered.lines[t] = old.lines[t];
  writeFileSync(manifestFile, JSON.stringify(ordered, null, 1));
};
const store = (job, audio, rate) => {
  const a = tidy(audio, rate);
  writeFileSync(join(outDir, job.file), mp3(a, rate));
  manifest.lines[job.text] = { file: job.file, dur: +(a.length / rate).toFixed(2) };
  save();
};
console.log(`${pending.length} of ${lines.length} lines to voice with ${engine}` + (engine === 'chatterbox' ? (settings.ref === 'builtin' ? ' (no my-voice.wav: using its own voice)' : ' in the voice of my-voice.wav') : '') + '.');

if (engine === 'chatterbox' && pending.length) {
  const py = join(here, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  if (!existsSync(py)) { console.error('Chatterbox is not installed yet: see the README (Sprig\'s sound).'); process.exit(1); }
  const jobs = pending.map((p, i) => ({ text: p.text, out: join(work, `${i}.wav`) }));
  writeFileSync(join(work, 'jobs.json'), JSON.stringify({ voice: settings.ref === 'builtin' ? null : ref, exaggeration: settings.exaggeration, cfg: settings.cfg, jobs }));
  const child = spawn(py, [join(here, 'chatterbox_worker.py'), join(work, 'jobs.json')], { stdio: ['ignore', 'pipe', 'inherit'] });
  let n = 0;
  createInterface({ input: child.stdout }).on('line', l => {
    const m = l.match(/^DONE (\d+) (\S+) (.*)$/);
    if (!m) { console.log(l); return; }
    const job = pending[+m[1]], { audio, rate } = readWav(jobs[+m[1]].out);
    store(job, audio, rate);
    console.log(`${++n}/${pending.length} (${m[2]}) ${job.text}`);
  });
  const code = await new Promise(r => child.on('close', r));
  if (code) { console.error('Chatterbox stopped early; run again to carry on where it left off.'); process.exit(code); }
} else if (pending.length) {
  const { KokoroTTS } = await import('kokoro-js');
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  for (const job of pending) { const a = await tts.generate(job.text, { voice: settings.voice, speed: settings.speed }); store(job, a.audio, a.sampling_rate); console.log(job.text); }
}

// all done: drop audio for lines that are gone or were redone
save();
const used = new Set(Object.values(JSON.parse(readFileSync(manifestFile, 'utf8')).lines).map(l => l.file));
for (const f of readdirSync(outDir)) if (!used.has(f)) rmSync(join(outDir, f));
rmSync(work, { recursive: true, force: true });
console.log('Done.');
