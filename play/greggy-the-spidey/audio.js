/* Greggy the Spidey: every sound is made here in code. */
let C = null, out, music, noiseBuf, on = localStorage.getItem('greggy.sound') !== 'off', beat = 0, next = 0, mode = 'off', heat = 0;
const now = () => C.currentTime, R = Math.random;
export const isOn = () => on;
export function setOn(v) { on = v; localStorage.setItem('greggy.sound', v ? 'on' : 'off'); if (C) out.gain.setTargetAtTime(v ? .8 : 0, now(), .05); }
export function start() {
  if (C) { C.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  C = new A(); const comp = C.createDynamicsCompressor(); out = C.createGain(); out.gain.value = on ? .8 : 0; out.connect(comp).connect(C.destination); music = C.createGain(); music.gain.value = .5; music.connect(out);
  noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
}
function hiss({ t = 0, a = .002, d = .1, g = .3, f = 1000, f2, q = 1, type = 'bandpass', to = out }) { const s = C.createBufferSource(), b = C.createBiquadFilter(), v = C.createGain(), T = now() + t; s.buffer = noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + d); v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + a); v.gain.exponentialRampToValueAtTime(.0001, T + a + d); s.connect(b).connect(v).connect(to); s.start(T, R() * 1.5); s.stop(T + a + d + .05); }
function tone({ t = 0, f = 440, f2, d = .2, g = .2, type = 'sine', a = .005, to = out, cut }) { const o = C.createOscillator(), v = C.createGain(), T = now() + t; o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d); v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + a); v.gain.exponentialRampToValueAtTime(.0001, T + a + d); if (cut) { const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b).connect(v); } else o.connect(v); v.connect(to); o.start(T); o.stop(T + a + d + .05); }
const VOICE = { greggy: [150, 'triangle', 1500], mom: [290, 'sawtooth', 1100], dad: [105, 'sawtooth', 800], sis: [350, 'square', 1300] };
const S = {
  talk(o) { const [f, type, cut] = VOICE[o.who] || VOICE.greggy; tone({ f: f * (.85 + R() * .4) * (o.loud ? 1.35 : 1), f2: f * (.8 + R() * .3), d: .07, g: o.loud ? .22 : .13, type, cut: o.far ? 420 : cut }); },
  scream(o) { const f = { mom: 720, dad: 330, sis: 880 }[o.who] || 600; tone({ f, f2: f * 1.25, d: .9, g: .2, type: 'sawtooth', a: .05, cut: 2600 }); tone({ f: f * 1.02, f2: f * 1.2, d: .9, g: .12, type: 'square', a: .05, cut: 2000 }); },
  knock() { for (const t of [0, .19, .38]) { hiss({ t, f: 260, d: .07, g: .9, q: 1.2 }); tone({ t, f: 130, f2: 80, d: .1, g: .5 }); } },
  alarm() { for (let i = 0; i < 14; i++) tone({ t: i * .055, f: i % 2 ? 2350 : 1980, d: .05, g: .09, type: 'square', cut: 5000 }); },
  step(o) { hiss({ f: 1900 + R() * 900, d: .025, g: o.run ? .16 : .05, q: 2 }); }, feet() { for (let i = 0; i < 6; i++) hiss({ t: i * .36, f: 210, d: .08, g: .3 - i * .045, q: 1 }); },
  blanket() { hiss({ f: 700, f2: 2200, d: .35, g: .25, a: .08, q: .6 }); }, spring() { tone({ f: 180, f2: 420, d: .22, g: .12, type: 'triangle' }); },
  take() { tone({ f: 392, d: .1, g: .14, type: 'triangle' }); tone({ t: .09, f: 587, d: .2, g: .14, type: 'triangle' }); },
  tap() { hiss({ f: 1500, d: .03, g: .3, q: 3 }); }, tick() { hiss({ f: 3400, d: .015, g: .07, q: 4 }); }, pin() { tone({ f: 2500 + R() * 300, d: .05, g: .06 }); hiss({ f: 4200, d: .02, g: .14, q: 5 }); },
  click() { hiss({ f: 2400, d: .035, g: .5, q: 3 }); tone({ t: .02, f: 620, f2: 380, d: .07, g: .16, type: 'triangle' }); }, clack() { hiss({ f: 900, d: .1, g: .9, q: 1 }); hiss({ t: .1, f: 1500, d: .07, g: .5, q: 2 }); tone({ f: 210, f2: 90, d: .15, g: .4 }); },
  creak() { tone({ f: 95 + R() * 40, f2: 150 + R() * 60, d: .3, g: .07, type: 'sawtooth', cut: 900, a: .05 }); }, squelch() { hiss({ f: 500, f2: 180, d: .18, g: .5, q: 2 }); tone({ f: 260, f2: 90, d: .16, g: .2 }); }, pop() { tone({ f: 160, f2: 760, d: .08, g: .6 }); hiss({ t: .03, f: 1300, d: .07, g: .5 }); },
  scrape() { hiss({ f: 2900 + R() * 700, d: .06, g: .09, q: 2 }); }, screech() { tone({ f: 1500, f2: 2300, d: .38, g: .13, type: 'sawtooth' }); tone({ f: 1533, f2: 2210, d: .38, g: .1, type: 'square' }); }, squish() { hiss({ f: 420 + R() * 300, d: .07, g: .22, q: 2 }); },
  chain() { hiss({ f: 4200 + R() * 2200, d: .04, g: .13, q: 9 }); }, rattle() { for (let i = 0; i < 9; i++) hiss({ t: i * .04, f: 3000 + R() * 3000, d: .05, g: .4, q: 8 }); },
  unlock() { S.click(); [392, 494, 587, 784].forEach((f, i) => tone({ t: .08 + i * .075, f, d: .3, g: .13, type: 'triangle' })); }, door() { hiss({ f: 330, d: .16, g: .8, q: .8 }); tone({ f: 90, f2: 50, d: .25, g: .6 }); },
  huh() { tone({ f: 330, f2: 420, d: .16, g: .12, type: 'triangle' }); }, spotted() { for (const f of [233, 311, 440, 622]) tone({ f, f2: f * .96, d: .8, g: .1, type: 'sawtooth', cut: 2400 }); },
  whoosh() { hiss({ f: 500, f2: 2400, d: .45, g: .4, a: .1, q: 1 }); }, smash() { hiss({ f: 3000, f2: 200, d: .5, g: 1.4, type: 'lowpass', q: .3 }); tone({ f: 150, f2: 40, d: .35, g: 1 }); for (let i = 0; i < 9; i++) hiss({ t: .06 + i * .05, f: 2500 + R() * 4000, d: .05, g: .25, q: 7 }); },
  lose() { [330, 311, 294, 220].forEach((f, i) => tone({ t: .3 + i * .27, f, f2: i === 3 ? 196 : f, d: i === 3 ? 1.1 : .24, g: .16, type: 'sawtooth', cut: 1100 })); }, win() { [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => tone({ t: i * .13, f, d: i === 6 ? 1.2 : .2, g: .15, type: 'triangle' })); },
  ui() { hiss({ f: 1900, d: .03, g: .15, q: 2 }); }, birds() { for (let i = 0; i < 7; i++) tone({ t: i * .3 + R() * .2, f: 2600 + R() * 900, f2: 3200 + R() * 900, d: .08, g: .035 }); }
};
export function play(k, o = {}) { if (C && on) S[k]?.(o); }

// Tiptoe music: plucked bass and a nosy clarinet. It hurries when someone is getting suspicious.
const BASS = [[45, 0, 52, 0, 48, 0, 52, 51], [45, 0, 52, 0, 48, 50, 51, 52], [50, 0, 57, 0, 53, 0, 57, 56], [40, 0, 47, 0, 44, 47, 50, 47]], TUNE = [[69, 0, 0, 72, 0, 71, 69, 0], [0, 0, 68, 69, 0, 0, 0, 0], [74, 0, 0, 77, 0, 76, 74, 0], [71, 0, 68, 0, 64, 0, 0, 0]], hz = n => 440 * 2 ** ((n - 69) / 12);
export function setMusic(m) { mode = m; }
export function tick(danger) {
  if (!C || !on) return; heat = heat + (danger - heat) * .05; music.gain.setTargetAtTime(mode === 'off' ? 0 : mode === 'sneak' ? .5 : .3, now(), .3); if (next < now() - .5) next = now() + .05;
  while (mode !== 'off' && next < now() + .12) {
    const t = next - now(), i = beat % 8, bar = (beat / 8 | 0), b = BASS[bar % 4][i], m = TUNE[bar % 4][i];
    if (b) { tone({ t, f: hz(b), f2: hz(b) * .995, d: .24, g: .42, type: 'triangle', to: music }); hiss({ t, f: 1300, d: .015, g: .1, to: music }); }
    if (mode === 'sneak') { if (i % 2) hiss({ t, f: 6500, d: .02, g: i % 4 === 3 ? .1 : .05, q: 2, to: music }); if (m && (bar / 4 | 0) % 2) tone({ t, f: hz(m), d: .22, g: .1, type: 'square', cut: 900, a: .02, to: music }); if (heat > .25 && !(i % 2)) tone({ t, f: hz(81 + (i % 4 ? 1 : 0)), d: .06, g: .12 * heat, type: 'square', cut: 3000, to: music }); }
    next += (mode === 'sneak' ? .235 : .3) * (1 - heat * .3); beat++;
  }
}
