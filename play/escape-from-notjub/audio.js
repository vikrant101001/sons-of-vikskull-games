/* Escape from Notjub: every sound is made here in code. */
let C = null, out, amb, noiseBuf, on = localStorage.getItem('notjub.sound') !== 'off', heart = 0, droneG, siren, ears = { x: 24, z: 16, h: 30 };
const now = () => C.currentTime;
export const isOn = () => on;
export function setOn(v) { on = v; localStorage.setItem('notjub.sound', v ? 'on' : 'off'); if (C) out.gain.setTargetAtTime(v ? .8 : 0, now(), .05); }
export function start() {
  if (C) { C.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  C = new A(); const comp = C.createDynamicsCompressor(); out = C.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(C.destination);
  noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  amb = C.createGain(); amb.gain.value = .5; amb.connect(out);
  const hum = C.createBufferSource(); hum.buffer = noiseBuf; hum.loop = true; const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; const hg = C.createGain(); hg.gain.value = .16; hum.connect(f).connect(hg).connect(amb); hum.start();
  droneG = C.createGain(); droneG.gain.value = 0; droneG.connect(amb); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(droneG);
  for (const [q, g] of [[41.2, .5], [43.7, .35], [61.9, .2], [82.7, .12]]) { const o = C.createOscillator(), v = C.createGain(); o.type = 'sawtooth'; o.frequency.value = q; v.gain.value = g; o.connect(v).connect(lp); o.start(); }
}
export const listen = (x, z, h) => { ears = { x, z, h }; };
const place = (x, z, reach = 26) => {                             // quieter and to the side when it is far from the middle of the screen
  const g = C.createGain(), p = C.createStereoPanner ? C.createStereoPanner() : C.createGain(), d = Math.hypot(x - ears.x, z - ears.z); g.gain.value = Math.max(0, 1 - d / reach) ** 1.5; if (p.pan) p.pan.value = Math.max(-.8, Math.min(.8, (x - ears.x) / 16)); g.connect(p).connect(out); return g;
};
function hiss(to, { t = 0, a = .002, d = .1, g = .3, f = 1000, q = 1, type = 'bandpass', f2 }) {
  const s = C.createBufferSource(), b = C.createBiquadFilter(), v = C.createGain(), T = now() + t; s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + d); b.Q.value = q; v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + a); v.gain.exponentialRampToValueAtTime(.0001, T + a + d); s.connect(b).connect(v).connect(to); s.start(T, Math.random() * 1.5); s.stop(T + a + d + .05);
}
function tone(to, { t = 0, f = 440, f2, d = .2, g = .2, type = 'sine', a = .005 }) {
  const o = C.createOscillator(), v = C.createGain(), T = now() + t; o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d); v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + a); v.gain.exponentialRampToValueAtTime(.0001, T + d); o.connect(v).connect(to); o.start(T); o.stop(T + d + .05);
}
function voice(to, f0, n, gap, g, up = 1) {                        // a blurred voice: words you can't make out
  for (let i = 0; i < n; i++) { const o = C.createOscillator(), a = C.createBiquadFilter(), b = C.createBiquadFilter(), v = C.createGain(), T = now() + i * gap, d = gap * .85, f = f0 * (.9 + Math.random() * .25) * up; o.type = 'sawtooth'; o.frequency.setValueAtTime(f, T); o.frequency.linearRampToValueAtTime(f * (up > 1 ? .8 : .94), T + d); a.type = b.type = 'bandpass'; a.frequency.value = 450 + Math.random() * 450; b.frequency.value = 1100 + Math.random() * 900; a.Q.value = 4; b.Q.value = 6; v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + .03); v.gain.linearRampToValueAtTime(0, T + d); o.connect(a).connect(v); o.connect(b).connect(v); v.connect(to); o.start(T); o.stop(T + d + .05); }
}
const S = {
  step(x, z, o) { const p = place(x, z, 20); hiss(p, { f: 320 + Math.random() * 160, d: .05, g: o.run ? .3 : .1, q: .8 }); },
  kstep(x, z, o) { const p = place(x, z, 24); tone(p, { f: 92, f2: 48, d: .12, g: o.run ? .5 : .34 }); hiss(p, { f: 700, d: .06, g: .16, q: .7 }); },
  shot(x, z) { const p = place(x, z, 70); hiss(p, { f: 5200, f2: 180, d: .42, g: 1.5, type: 'lowpass', q: .3 }); tone(p, { f: 170, f2: 38, d: .3, g: 1.1 }); hiss(p, { t: .07, f: 900, f2: 120, d: 1.3, g: .3, type: 'lowpass', q: .3 }); },
  reload(x, z) { const p = place(x, z, 22); for (const t of [0, .5, 1.5, 1.7]) hiss(p, { t, f: 2600, d: .04, g: .35, q: 3 }); },
  shout(x, z, o) { const p = place(x, z, 50); voice(p, o.f ? 330 : 200, 2, .3, .7, 1.5); },
  call(x, z, o) { const p = place(x, z, 40); voice(p, o.f ? 215 : 125, 6, .15, .3); },
  hurt(x, z, o) { const p = place(x, z, 40); voice(p, o.f ? 420 : 230, 1, .35, .8, 1.4); hiss(p, { f: 400, d: .1, g: .5 }); },
  dead(x, z, o) { const p = place(x, z, 40); voice(p, o.f ? 300 : 170, 1, .5, .6, 1.2); tone(p, { t: .45, f: 90, f2: 40, d: .25, g: .7 }); },
  door(x, z, o) { const p = place(x, z, 20); hiss(p, { f: o.open ? 500 : 260, d: o.open ? .12 : .08, g: .22, q: 1.5 }); if (!o.open) tone(p, { t: .03, f: 120, f2: 70, d: .1, g: .2 }); },
  chain(x, z) { const p = place(x, z, 34); for (let i = 0; i < 6; i++) hiss(p, { t: i * .06 + Math.random() * .03, f: 3200 + Math.random() * 2600, d: .06, g: .22, q: 9 }); },
  unlock(x, z) { const p = place(x, z, 80); hiss(p, { f: 2200, d: .08, g: .8, q: 3 }); tone(p, { t: .1, f: 110, f2: 55, d: .5, g: .8 }); tone(out, { t: .3, f: 73, f2: 69, d: 2.6, g: .22, a: .2 }); },
  drawer(x, z) { const p = place(x, z, 24); hiss(p, { f: 380, f2: 900, d: .34, g: .3, q: 1.2, a: .06 }); hiss(p, { t: .36, f: 240, d: .06, g: .35, q: 1 }); for (let i = 0; i < 9; i++) hiss(p, { t: .6 + i * .2 + Math.random() * .1, f: 1800 + Math.random() * 2400, d: .09, g: .08, q: .7, a: .02 }); },
  paper() { hiss(out, { f: 3400, d: .22, g: .14, q: .6, a: .04 }); hiss(out, { t: .25, f: 2600, d: .3, g: .1, q: .6, a: .05 }); },
  far() { for (const t of [.5, .95, 2.1]) { hiss(out, { t, f: 700, f2: 90, d: .9, g: .5, type: 'lowpass', q: .3 }); tone(out, { t, f: 80, f2: 36, d: .4, g: .5 }); } },
  map() { S.paper(); tone(out, { t: .3, f: 110, d: 3, g: .14, a: .4 }); tone(out, { t: .3, f: 164.8, d: 3, g: .07, a: .6 }); },
  key() { for (let i = 0; i < 6; i++) tone(out, { t: i * .06, f: 2100 + Math.random() * 1900, d: .22, g: .04 }); tone(out, { t: .3, f: 98, d: 3, g: .14, a: .4 }); },
  spotted() { for (const f of [311, 330, 466]) tone(out, { f, f2: f * .97, d: .9, g: .09, type: 'sawtooth', a: .01 }); },
  police() { tone(out, { f: 146.8, d: 3.5, g: .1, a: .5 }); tone(out, { f: 155.6, d: 3.5, g: .07, a: .8 }); tone(out, { t: .5, f: 55, f2: 41, d: 3, g: .5 }); },
  out() { hiss(out, { f: 500, f2: 200, d: .5, g: .16, q: .6, a: .08 }); tone(out, { f: 130.8, d: 1.8, g: .08, a: .2 }); },
  tick() { tone(out, { f: 880, d: .06, g: .08 }); }, ui() { hiss(out, { f: 1800, d: .03, g: .1, q: 2 }); }, order() { tone(out, { f: 520, f2: 600, d: .06, g: .05 }); },
  win() { for (const [i, f] of [98, 146.8, 196, 220].entries()) tone(out, { t: i * .9, f, d: 6, g: .1, a: .9 }); }, lose() { for (const [i, f] of [196, 185, 147, 98].entries()) tone(out, { t: i * .4, f, d: 2.6, g: .12, type: 'triangle', a: .05 }); }
};
export function play(k, x = 0, z = 0, o = {}) { if (C && on) S[k](x, z, o); }
// fear: 0..1 how near he is. police: seconds until they arrive, or null
export function mood(dt, fear, police, quiet) {
  if (!C) return; droneG.gain.setTargetAtTime(quiet ? .1 : .1 + fear * .4 + (police !== null ? .15 : 0), now(), .4);
  if (fear > .25 && !quiet && on && (heart -= dt) <= 0) { heart = 1.05 - fear * .5; tone(out, { f: 62, f2: 40, d: .14, g: .5 * fear }); tone(out, { t: .16, f: 55, f2: 36, d: .16, g: .36 * fear }); }
  const near = police !== null && !quiet ? Math.max(0, 1 - police / 22) : 0;
  if (near > 0 && !siren) { const o = C.createOscillator(), l = C.createOscillator(), lg = C.createGain(), g = C.createGain(), f = C.createBiquadFilter(); o.type = 'square'; o.frequency.value = 750; l.type = 'triangle'; l.frequency.value = .35; lg.gain.value = 270; l.connect(lg).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o.connect(f).connect(g).connect(out); o.start(); l.start(); siren = { o, l, g }; }
  if (siren) { siren.g.gain.setTargetAtTime(near * .06, now(), .3); if (!near) { const s = siren; siren = null; s.g.gain.setTargetAtTime(0, now(), .5); s.o.stop(now() + 3); s.l.stop(now() + 3); } }
}
