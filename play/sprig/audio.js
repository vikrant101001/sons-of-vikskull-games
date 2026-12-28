/* Sprig's sound: music made live in the browser, the forest around it, and the narrator's voice.

   The music is a slow, soft piece in D: warm pads, plucked notes, a low bass, glassy bells.
   It is written as it plays, so it can follow the game:
   - the higher Sprig climbs, the more of it joins in (pads, then plucks, then bass, bells, little runs);
   - holding rewind plays the last notes backwards, with reversed swells, under a muffled filter;
   - the ending opens up over the green valley, then cuts to a cold drone and the factory's hum.
   The voice lines are mp3 files made by tools/voice (Kokoro); audio/vo.json lists them.

   Browsers only allow sound after the player clicks or presses a key, so it starts on the first one. */
(() => {
const A = {};
let ctx = null, master, musicBus, duck, rwFilter, verb, verbIn, echo, voiceBus, dark, darkOn = false;
let scene = 'menu', height = 0, rewinding = false, nextT = 0, step = 0, timer = 0;
let musicOn = localStorage.getItem('sprig.music') !== 'off', voiceOn = localStorage.getItem('sprig.voice') !== 'off', sfxOn = localStorage.getItem('sprig.sfx') !== 'off';
let sfxBus;
const played = [];                                       // recent notes, for playing them backwards
const BEAT = 60 / 64, EIGHTH = BEAT / 2;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = Math.random;

// four chords in D, two bars each: D major 9, B minor 9, G major 9, A sus
const CHORDS = [[50, 57, 61, 64, 66], [47, 54, 57, 61, 62], [43, 50, 54, 57, 59], [45, 52, 59, 61, 64]];
const ROOTS = [38, 35, 31, 33];
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81];   // D major pentatonic

/* ---------- setting up ---------- */
function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = .9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ctx.destination);
  // music: everything -> rewind filter -> duck (under the voice) -> music on/off -> master
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 1 : 0;
  duck = ctx.createGain(); rwFilter = ctx.createBiquadFilter(); rwFilter.type = 'lowpass'; rwFilter.frequency.value = 18000;
  const lift = ctx.createGain(); lift.gain.value = 1.9;     // the music's overall level, under the voice
  rwFilter.connect(duck); duck.connect(lift); lift.connect(musicBus); musicBus.connect(master);
  // a soft room: reverb from a made-up decaying noise, and an echo for the plucks
  verb = ctx.createConvolver(); verb.buffer = impulse(3.2); verbIn = ctx.createGain(); verbIn.gain.value = .6;
  verbIn.connect(verb); verb.connect(rwFilter);
  echo = ctx.createDelay(2); echo.delayTime.value = EIGHTH * 3;
  const fb = ctx.createGain(); fb.gain.value = .32; const eo = ctx.createGain(); eo.gain.value = .35;
  echo.connect(fb); fb.connect(echo); echo.connect(eo); eo.connect(rwFilter); eo.connect(verbIn);
  // the narrator: a little warmth in the low end, a soft room, like a memory
  voiceBus = ctx.createGain(); voiceBus.gain.value = 1;
  const warm = ctx.createBiquadFilter(); warm.type = 'lowshelf'; warm.frequency.value = 220; warm.gain.value = 4;
  const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 7000; air.gain.value = -3;
  voiceBus.connect(warm); warm.connect(air); air.connect(master);
  const vroom = ctx.createConvolver(); vroom.buffer = impulse(1.6); const vsend = ctx.createGain(); vsend.gain.value = .16;
  air.connect(vsend); vsend.connect(vroom); vroom.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? .9 : 0; sfxBus.connect(master);
  const sroom = ctx.createGain(); sroom.gain.value = .12; sfxBus.connect(sroom); sroom.connect(verbIn);
  forest();
  nextT = ctx.currentTime + .1;
  timer = setInterval(schedule, 25);
  loadVoice();
}
function impulse(sec) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
  return b;
}
let noiseBuf;
const noise = () => {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
};
const out = (node, dry, wet) => { const g = ctx.createGain(); g.gain.value = dry; node.connect(g); g.connect(rwFilter); if (wet) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verbIn); } };

/* ---------- instruments ---------- */
function pad(notes, t, len, level = .03, bright = 1) {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700 + 900 * bright + height * 500; f.Q.value = .4;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 2.2); g.gain.setValueAtTime(level, t + len - 2.5); g.gain.linearRampToValueAtTime(0, t + len + 1.5);
  for (const m of notes) for (const d of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len + 1.6); }
  f.connect(g); out(g, .8, .5);
}
function pluck(m, t, v = .1, back = false) {
  const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = hz(m); o2.type = 'sine'; o2.frequency.value = hz(m + 12); g2.gain.value = .25;
  o.connect(g); o2.connect(g2); g2.connect(g);
  const len = back ? .55 : 1.9;
  if (back) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + .03); }
  else { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); }
  o.start(t); o2.start(t); o.stop(t + len + .1); o2.stop(t + len + .1);
  const p = ctx.createStereoPanner(); p.pan.value = (rnd() - .5) * .7; g.connect(p);
  out(p, .9, .45); if (!back) p.connect(echo);
}
function bell(m, t, v = .035) {
  for (const [r, k] of [[1, 1], [2.76, .3], [5.4, .1]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(m) * r;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 4.5 / r);
    o.connect(g); out(g, .7, .8); o.start(t); o.stop(t + 4.6);
  }
}
function bass(m, t, len) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(m);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); out(g, 1, .15); o.start(t); o.stop(t + len + .1);
}

/* ---------- the forest: wind, and birds now and then ---------- */
let wind, windF, birdT = 0;
function forest() {
  const n = noise(); windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = .6;
  wind = ctx.createGain(); wind.gain.value = .0;
  n.connect(windF); windF.connect(wind); wind.connect(duck); n.start();
  // the wind breathes slowly
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 140;
  lfo.connect(lg); lg.connect(windF.frequency); lfo.start();
}
function bird(t) {
  const p = ctx.createStereoPanner(); p.pan.value = rnd() * 1.6 - .8; p.connect(duck);
  const base = 2400 + rnd() * 1400, n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const s = t + i * (.13 + rnd() * .05), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * 1.45, s + .05); o.frequency.exponentialRampToValueAtTime(base * .9, s + .1);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.012, s + .015); g.gain.linearRampToValueAtTime(0, s + .1);
    o.connect(g); g.connect(p); o.start(s); o.stop(s + .12);
  }
}

/* ---------- the score, written a little ahead of time ---------- */
let mel = 4;
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  while (nextT < ctx.currentTime + .15) { tick(nextT, step); nextT += rewinding ? EIGHTH * .5 : EIGHTH; step++; }
}
function tick(t, i) {
  const k = scene === 'green' ? 1 : scene === 'menu' ? .18 : height;
  // birds belong to the living forest only
  if (!darkOn && scene !== 'silent' && t > birdT) { birdT = t + 3 + rnd() * 7; if (scene !== 'end') bird(t); }
  if (darkOn) { if (i % 16 === 0) darkPulse(t); return; }
  if (scene === 'silent' || scene === 'end') return;
  if (rewinding) {                                           // the last notes, backwards
    const n = played.pop() ?? SCALE[Math.floor(rnd() * SCALE.length)];
    if (i % 2 === 0) pluck(n, t, .06, true);
    return;
  }
  const bar = Math.floor(i / 8), ch = Math.floor(bar / 2) % 4;
  if (i % 16 === 0) pad(CHORDS[ch], t, BEAT * 8 + .5, scene === 'green' ? .038 : .03, scene === 'green' ? 1.6 : 1);
  if (i % 8 === 0 && k > .25) bass(ROOTS[ch], t, BEAT * 3.5);
  // plucked melody: a gentle random walk on the scale, more often higher up
  if (rnd() < .07 + k * .26 && i % 8 !== 7) {
    mel = Math.max(0, Math.min(SCALE.length - 1, mel + [-2, -1, -1, 1, 1, 2, 0][Math.floor(rnd() * 7)]));
    const n = SCALE[mel]; pluck(n, t, .055 + rnd() * .035);
    played.push(n); if (played.length > 64) played.shift();
  }
  if (k > .55 && i % 8 === 4 && rnd() < .45) bell(SCALE[3 + Math.floor(rnd() * 6)] + 12, t);
  if (k > .8 && i % 32 === 24) for (let j = 0; j < 5; j++) pluck(SCALE[2 + j] + 12, t + j * EIGHTH * .5, .04);
}

/* ---------- the dark valley ---------- */
let hum;
function goDark() {
  if (darkOn) return; darkOn = true;
  const t = ctx.currentTime;
  // the music is gone in an instant; a low thud; then the drone and the factory hum creep in
  rwFilter.frequency.cancelScheduledValues(t); rwFilter.frequency.setValueAtTime(rwFilter.frequency.value, t); rwFilter.frequency.exponentialRampToValueAtTime(120, t + .25);
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(70, t + .05); o.frequency.exponentialRampToValueAtTime(28, t + 1.4);
  g.gain.setValueAtTime(0, t + .05); g.gain.linearRampToValueAtTime(.5, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2);
  o.connect(g); g.connect(master); o.start(t + .05); o.stop(t + 2.3);
  dark = ctx.createGain(); dark.gain.setValueAtTime(0, t); dark.gain.linearRampToValueAtTime(1.8, t + 3.5); dark.connect(musicBus);
  const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 520; df.connect(dark);
  for (const [m, d, lv] of [[26, -9, .05], [26, 8, .05], [38, 0, .03], [33, 13, .02], [39, -4, .012]]) { const x = ctx.createOscillator(), xg = ctx.createGain(); x.type = 'sawtooth'; x.frequency.value = hz(m); x.detune.value = d; xg.gain.value = lv; x.connect(xg); xg.connect(df); x.start(t + .3); }
  hum = ctx.createGain(); hum.gain.value = .018; const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 380; hum.connect(hf); hf.connect(dark);
  for (const r of [1, 2, 3, 5]) { const x = ctx.createOscillator(); x.type = 'square'; x.frequency.value = 50 * r; const xg = ctx.createGain(); xg.gain.value = 1 / r; x.connect(xg); xg.connect(hum); x.start(t + .3); }
  wind.gain.setTargetAtTime(.05, t + .4, 1.5); windF.frequency.setTargetAtTime(260, t + .4, 1);
  // a high, thin whine that never resolves
  const w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = hz(87); wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(.004, t + 6); w.connect(wg); wg.connect(dark); w.start(t + .3);
}
function darkPulse(t) {
  // something metal, far off: struck and ringing out across the dead valley
  const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  f.type = 'bandpass'; f.frequency.value = 700 + rnd() * 1300; f.Q.value = 18; p.pan.value = rnd() - .5;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.14, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
  n.connect(f); f.connect(g); g.connect(p); p.connect(dark); const w = ctx.createGain(); w.gain.value = .6; p.connect(w); w.connect(verbIn);
  n.start(t); n.stop(t + 1.7);
}
function leaveDark() {
  if (!darkOn) return; darkOn = false;
  const t = ctx.currentTime; dark.gain.setTargetAtTime(0, t, .6); const d = dark; setTimeout(() => d.disconnect(), 4000);
  rwFilter.frequency.cancelScheduledValues(t); rwFilter.frequency.setTargetAtTime(18000, t, .5);
  windF.frequency.setTargetAtTime(420, t, 1);
}

/* ---------- the narrator ---------- */
let vo = { lines: {} }, voQ = [], voBusy = false, voNow = null;
const bufs = new Map();
function loadVoice() {
  fetch('audio/vo.json').then(r => r.ok ? r.json() : { lines: {} }).then(j => {
    vo = j;
    // fetch every line in the background so each one is ready when it is needed
    Object.keys(vo.lines).forEach((text, i) => setTimeout(() => buf(text), 300 + i * 120));
  }).catch(() => {});
}
function buf(text) {
  const l = vo.lines[text]; if (!l) return null;
  if (!bufs.has(text)) bufs.set(text, fetch('audio/vo/' + l.file).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => null));
  return bufs.get(text);
}
async function nextVoice() {
  if (voBusy || !voQ.length) return;
  voBusy = true;
  const text = voQ.shift(), b = await buf(text);
  if (!b || !voiceOn) { voBusy = false; nextVoice(); return; }
  const s = ctx.createBufferSource(); s.buffer = b; s.connect(voiceBus); voNow = s;
  const t = ctx.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.45, t, .15);
  s.onended = () => { voNow = null; duck.gain.setTargetAtTime(1, ctx.currentTime, .6); setTimeout(() => { voBusy = false; nextVoice(); }, 250); };
  s.start();
}

/* ---------- sound effects: everything Sprig does ---------- */
const now = () => ctx.currentTime;
function tone(f0, f1, len, v, type = 'sine', at = now(), dest = sfxBus, attack = .005) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len);
  o.connect(g); g.connect(dest); o.start(at); o.stop(at + len + .05); return o;
}
function hiss(len, v, type, f0, f1 = f0, q = 1, at = now(), dest = sfxBus, attack = .004) {
  const n = noise(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, at); if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len);
  n.connect(fl); fl.connect(g); g.connect(dest); n.start(at, rnd() * 2); n.stop(at + len + .05);
}
// every touch is first a soft, round body thud; the surface only colours it a little on top
// [how deep the thud is (Hz), how much knock on top, the knock's pitch, leafy rustle, twiggy crackle]
const MAT = {
  wood: [62, .22, 210, .12, 0], log: [56, .25, 170, .08, 0], stump: [54, .25, 160, 0, 0], plank: [66, .3, 260, 0, 0], rung: [70, .28, 320, 0, 0],
  crate: [60, .35, 220, 0, 0], basket: [68, .15, 340, .08, .3], nest: [72, .05, 400, .2, .45], leafpad: [74, 0, 0, .6, 0], fungus: [50, .1, 140, 0, 0],
  rock: [64, .3, 520, 0, .1], earth: [52, .05, 120, .25, 0], ground: [52, .05, 120, .25, 0], moss: [58, 0, 0, .3, 0], bird: [80, 0, 0, .3, 0]
};
function thud(v, deep = 58, at = now()) {
  // the body: a low, round drop in pitch, like a small soft weight landing
  tone(deep * 2.2, deep, .26, .55 * v, 'sine', at, sfxBus, .004);
  tone(deep * 3.4, deep * 1.4, .12, .18 * v, 'triangle', at, sfxBus, .003);
  // the contact: a muffled puff of air, no sharp edges
  hiss(.07, .18 * v, 'lowpass', 900, 220, .7, at, sfxBus, .002);
}
function impact(st, v) {
  const [deep, knock, kp, rustle, crack] = MAT[st] || MAT.wood, at = now();
  thud(v, deep, at);
  if (knock) tone(kp * 1.3, kp, .09, .14 * v * knock * 3, 'sine', at + .004);
  if (rustle) hiss(.22, .1 * v * rustle * 2, 'bandpass', 3200, 2200, .8, at + .01, sfxBus, .02);
  if (crack) for (let i = 0; i < 3; i++) hiss(.03, .06 * v * crack * 2, 'bandpass', 1800 + rnd() * 1500, 1200, 3, at + .015 + i * .03);
  if (st === 'bird') { bird(at + .08); flap(at + .02, 2); }
}
function flap(at, n = 1) { for (let i = 0; i < n; i++) hiss(.1, .08, 'bandpass', 600, 350, 1.1, at + i * .14, sfxBus, .03); }
const SFX = {
  launch({ pow = .5 }) {
    // let go of the stretch: a rubbery thwip, then the air rushing past
    const at = now();
    hiss(.07, .3, 'bandpass', 2400, 500, 2.2, at, sfxBus, .002);
    tone(240 + pow * 80, 70, .14, .22, 'sine', at, sfxBus, .002);
    hiss(.3 + pow * .3, .05 + pow * .12, 'bandpass', 380, 1500 + pow * 1500, 1, at + .03, sfxBus, .06);
  },
  bump({ imp = 400, st }) { impact(st, Math.min(1, .25 + imp / 1100)); },
  land({ st }) { impact(st, .3); },
  shroom() {                                                                    // boing
    const at = now(), o = tone(170, 560, .45, .3, 'sine', at, sfxBus, .01), v = ctx.createOscillator(), vg = ctx.createGain();
    v.frequency.value = 18; vg.gain.value = 22; v.connect(vg); vg.connect(o.frequency); v.start(at); v.stop(at + .5);
    hiss(.12, .2, 'lowpass', 900, 300, 1, at);                                  // and a soft squish
    tone(340, 1120, .35, .06, 'triangle', at + .03);
  },
  stick() { const at = now(); hiss(.22, .25, 'lowpass', 1400, 300, 3, at, sfxBus, .01); tone(300, 120, .16, .1, 'sine', at); },
  refill() { [0, 4, 7, 12].forEach((s, i) => tone(hz(81 + s), hz(81 + s), .5, .05, 'sine', now() + i * .06)); },
  won() { [0, 4, 7, 11, 14].forEach((s, i) => { tone(hz(74 + s), hz(74 + s), 1.4, .07, 'triangle', now() + i * .09); tone(hz(86 + s), hz(86 + s), 1, .025, 'sine', now() + i * .09); }); },
  lost() { hiss(.4, .2, 'bandpass', 1800, 300, 1.5); tone(600, 200, .3, .06, 'sine'); },
  step() { hiss(.06, .09, 'bandpass', 900 + rnd() * 300, 500, 1.5); tone(110, 80, .06, .06, 'sine'); },
  ui() { tone(880, 990, .07, .035, 'sine'); },
  bonk() { thud(.7, 46); tone(190, 120, .16, .08, 'triangle', now() + .02); }
};
// sounds that last while something goes on: the stretch, rolling, riding a bird
let strG, strF, rollG, rollF, rideT = 0, lastPow = 0, creakAt = 0;
function holds() {
  const n = noise(); strF = ctx.createBiquadFilter(); strF.type = 'bandpass'; strF.Q.value = 6; strF.frequency.value = 300;
  strG = ctx.createGain(); strG.gain.value = 0; n.connect(strF); strF.connect(strG); strG.connect(sfxBus); n.start();
  const m = noise(); rollF = ctx.createBiquadFilter(); rollF.type = 'lowpass'; rollF.frequency.value = 300;
  rollG = ctx.createGain(); rollG.gain.value = 0; m.connect(rollF); rollF.connect(rollG); rollG.connect(sfxBus); m.start(.7);
}
function creak(pow, at = now()) {                       // the band tightening a notch
  const f = 180 + pow * 420;
  for (let i = 0; i < 3; i++) tone(f * (1 + i * .04), f * .92, .035, .035 + pow * .03, 'sawtooth', at + i * .012, sfxBus, .002);
}

/* ---------- what the game calls ---------- */
A.sfx = (name, o = {}) => { if (ctx && sfxOn && SFX[name]) SFX[name](o); };
// aiming: a soft rising tone that tightens with power (0 = not aiming)
A.aim = pow => {
  if (!ctx) return; if (!strG) holds();
  const t = now(), d = Math.abs(pow - lastPow);
  strG.gain.setTargetAtTime(pow > 0 && sfxOn ? Math.min(.14, d * 6) + pow * .012 : 0, t, .03);
  if (pow > 0) strF.frequency.setTargetAtTime(220 + pow * 900, t, .03);
  if (pow > 0 && sfxOn && Math.floor(pow * 8) !== Math.floor(lastPow * 8) && t > creakAt) { creakAt = t + .05; creak(pow, t); }
  lastPow = pow;
};
// rolling along a surface: a rumble that follows the speed (0 = not rolling)
A.roll = speed => {
  if (!ctx) return; if (!strG) holds();
  const k = Math.min(1, speed / 700), t = now();
  rollG.gain.setTargetAtTime(sfxOn ? k * .2 : 0, t, .06); rollF.frequency.setTargetAtTime(160 + k * 420, t, .06);
};
// standing on a bird: its wings beat now and then
A.ride = on => { if (!ctx || !on || !sfxOn) return; const t = now(); if (t > rideT) { rideT = t + .55 + rnd() * .25; flap(t, 2); } };
A.setSfx = on => { sfxOn = on; localStorage.setItem('sprig.sfx', on ? 'on' : 'off'); if (ctx) sfxBus.gain.setTargetAtTime(on ? .9 : 0, now(), .1); if (!on) { A.aim(0); A.roll(0); } };
A.unlock = () => {
  if (!ctx) build();
  if (ctx.state === 'suspended') ctx.resume();
  wind.gain.setTargetAtTime(scene === 'silent' ? 0 : .018, ctx.currentTime, 1.5);
};
A.scene = name => {
  scene = name;
  if (!ctx) return;
  if (name === 'dark') goDark(); else if (darkOn && name !== 'end') leaveDark();
  if (name === 'end' && darkOn) dark.gain.setTargetAtTime(.8, ctx.currentTime, 1.5);
  if (name === 'silent') { musicBus.gain.setTargetAtTime(0, ctx.currentTime, .4); }
  else musicBus.gain.setTargetAtTime(musicOn ? 1 : 0, ctx.currentTime, .4);
};
A.height = k => { height = Math.max(0, Math.min(1, k)); };
A.rewind = on => {
  if (on === rewinding) return; rewinding = on;
  if (!ctx || darkOn) return;
  const t = ctx.currentTime; rwFilter.frequency.cancelScheduledValues(t);
  rwFilter.frequency.setTargetAtTime(on ? 900 : 18000, t, on ? .08 : .3);
  if (on) {                                                  // a reversed swell as time turns
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + .5); f.Q.value = 2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.08, t + .45); g.gain.linearRampToValueAtTime(0, t + .52);
    n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + .6);
  }
};
// queue a line for the narrator; returns how long it lasts (0 if there is no voice for it)
A.say = text => {
  const l = vo.lines[text];
  if (!l || !voiceOn || !ctx) return 0;
  voQ.push(text); nextVoice(); return l.dur;
};
A.dur = text => (voiceOn && vo.lines[text]?.dur) || 0;
A.hush = () => { voQ = []; if (voNow) try { voNow.stop(); } catch {} };
A.setMusic = on => { musicOn = on; localStorage.setItem('sprig.music', on ? 'on' : 'off'); if (ctx && scene !== 'silent') musicBus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .3); };
A.setVoice = on => { voiceOn = on; localStorage.setItem('sprig.voice', on ? 'on' : 'off'); if (!on) A.hush(); };
A.musicOn = () => musicOn;
// for testing: how loud the final mix is right now (rms and peak, 0 to 1)
let meterNode;
A.meter = () => {
  if (!ctx) return null;
  if (!meterNode) { meterNode = ctx.createAnalyser(); meterNode.fftSize = 4096; master.connect(meterNode); }
  const d = new Float32Array(meterNode.fftSize); meterNode.getFloatTimeDomainData(d);
  let s = 0, p = 0; for (const v of d) { s += v * v; p = Math.max(p, Math.abs(v)); }
  return { rms: +Math.sqrt(s / d.length).toFixed(4), peak: +p.toFixed(3), state: ctx.state, voice: !!voNow };
};
A.voiceOn = () => voiceOn;

// start on the first click or key, and stay quiet while the tab is hidden
const first = () => A.unlock();
addEventListener('pointerdown', first, { capture: true });
addEventListener('keydown', first, { capture: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume(); });

window.SPRIG_AUDIO = A;
})();
