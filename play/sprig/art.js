/*
  Sprig: the painted look. Everything here is drawn once into offscreen canvases (watercolour washes,
  paper grain, bark, foliage, distant forest), so the game only has to copy pictures each frame.
*/
(() => {
'use strict';
const TAU = Math.PI * 2;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16} ${n >> 8 & 255} ${n & 255}/${a})`; };
const shade = (hex, k) => {            // k < 0 darker, k > 0 lighter
  const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('');
};

// smooth 1D noise
const noise1 = (() => { const p = Array.from({ length: 256 }, () => rnd() * 2 - 1); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return p[i & 255] * (1 - u) + p[(i + 1) & 255] * u; }; })();
const fbm = (x, o = 4) => { let v = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { v += noise1(x * f + i * 31.7) * a; a *= .5; f *= 2.03; } return v; };

// A watercolour wash: the same shape laid down a few times, each a little different, then a darker wet edge.
function blob(cx, cy, r, wob, n = 28) {
  const off = rnd() * 100, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, d = r * (1 + fbm(off + i * .55, 3) * wob); pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * .86]); }
  return pts;
}
function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }
function wash(g, pts, col, a, passes = 3, jit = 2.5, edge = .5) {
  for (let p = 0; p < passes; p++) {
    const dx = (rnd() - .5) * jit, dy = (rnd() - .5) * jit;
    poly(g, pts.map(([x, y]) => [x + dx + (rnd() - .5) * jit, y + dy + (rnd() - .5) * jit]));
    g.fillStyle = rgba(col, a / passes * 1.6); g.fill();
  }
  if (edge) { poly(g, pts); g.strokeStyle = rgba(shade(col, -.35), a * edge); g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(); }
}
function granulate(g, x0, y0, w, h, col, n, a = .25) {
  g.fillStyle = rgba(col, a);
  for (let i = 0; i < n; i++) { const r = .4 + rnd() * 1.2; g.fillRect(x0 + rnd() * w, y0 + rnd() * h, r, r); }
}
function bloom(g, x, y, r, col, a) {               // a pale back-run where water crept into drying paint
  const rg = g.createRadialGradient(x, y, r * .2, x, y, r); rg.addColorStop(0, rgba(col, a)); rg.addColorStop(.85, rgba(col, a * .6)); rg.addColorStop(1, rgba(col, 0));
  g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

/* ---------- paper: grain, fibres and a ragged vignette, laid over the whole screen ---------- */
function paper(vw, vh) {
  const c = canvas(vw, vh), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, vw, vh);
  const tile = canvas(256, 256), t = tile.getContext('2d');
  t.fillStyle = '#fff'; t.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 200 + rnd() * 55 | 0; t.fillStyle = `rgb(${v} ${v - 4} ${v - 12})`; t.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
  for (let i = 0; i < 40; i++) { t.beginPath(); const x = rnd() * 256, y = rnd() * 256, a = rnd() * TAU; t.moveTo(x, y); t.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9 + 4, x + Math.cos(a) * 18, y + Math.sin(a) * 18); t.strokeStyle = 'rgb(214 206 190/.5)'; t.lineWidth = .7; t.stroke(); }
  g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, vw, vh);
  // big soft unevenness in the paper
  for (let i = 0; i < 14; i++) bloom(g, rnd() * vw, rnd() * vh, 120 + rnd() * 260, '#d9cdb8', .18);
  // a ragged, painted vignette
  const vg = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .38, vw / 2, vh / 2, Math.hypot(vw, vh) * .56);
  vg.addColorStop(0, 'rgb(120 100 90/0)'); vg.addColorStop(1, 'rgb(70 58 60/.85)');
  g.fillStyle = vg; g.fillRect(0, 0, vw, vh);
  return c;
}

/* ---------- the dusk sky, two versions (forest floor / treetops) to fade between ---------- */
function sky(vw, vh, lift) {
  const W = Math.ceil(vw / 2), H = Math.ceil(vh / 2), c = canvas(W, H), g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, lift ? '#141d33' : '#121a2c'); lg.addColorStop(.45, lift ? '#2b3f5c' : '#223650');
  lg.addColorStop(.78, lift ? '#b5775a' : '#3b5a66'); lg.addColorStop(1, lift ? '#e8ac74' : '#4d6d6a');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  // uneven washes: the sky was painted in a few wet passes
  for (let i = 0; i < 18; i++) {
    const y = rnd() * H * .8, col = rnd() < .5 ? '#3a5277' : lift ? '#c98a6a' : '#4b6a7c';
    wash(g, blob(rnd() * W, y, 40 + rnd() * 90, .35), col, .12, 2, 6, .25);
  }
  // long horizontal cloud strokes, lit from below
  for (let i = 0; i < 9; i++) {
    const y = H * (.2 + rnd() * .45), x = rnd() * W, w = 50 + rnd() * 110;
    for (let k = 0; k < 3; k++) wash(g, blob(x + (k - 1) * w * .5, y + (rnd() - .5) * 6, w * (.5 + rnd() * .3), .4, 24).map(([px, py]) => [px, y + (py - y) * .28]), lift ? '#e3a37a' : '#6d8a96', .14, 2, 3, .3);
  }
  // the low sun
  const sx = W * .74, sy = H * (lift ? .4 : .58);
  const sg = g.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * .8);
  sg.addColorStop(0, 'rgb(255 232 180/.95)'); sg.addColorStop(.025, 'rgb(255 205 140/.75)'); sg.addColorStop(.2, 'rgb(240 150 100/.2)'); sg.addColorStop(1, 'rgb(240 150 100/0)');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  // warm light falling from the sun's side
  for (const [x, w, al] of [[.52, .05, .05], [.62, .09, .04], [.8, .04, .06]]) {
    const rg = g.createLinearGradient(0, 0, 0, H); rg.addColorStop(0, `rgb(255 210 150/${al})`); rg.addColorStop(1, 'rgb(255 210 150/0)');
    g.fillStyle = rg; g.beginPath(); g.moveTo(W * x, 0); g.lineTo(W * (x + w), 0); g.lineTo(W * (x + w - .35), H); g.lineTo(W * (x - .35), H); g.fill();
  }
  granulate(g, 0, 0, W, H, '#0e1624', 900, .18);
  return c;
}

/* ---------- distant ranges: tiles that repeat sideways ---------- */
const TILE = 2400;                     // world units per repeat
// mountains: drawn in their own units; heights already in units
function mountains(col, rimCol, amp, sd) {
  const RES = .5, W = TILE * RES, H = amp * 2.6 * RES + 40, c = canvas(W, H), g = c.getContext('2d');
  const per = TAU / TILE;
  const peak = (x, n, o) => 1 - Math.abs(Math.sin(x * per * n / 2 + o));          // sharp ridges, soft valleys
  const ridge = x => H - 20 - RES * amp * (.35 + 1.25 * peak(x, 3, sd) ** 1.6 + .5 * peak(x, 7, sd * 2) ** 2 + .12 * Math.sin(x * per * 29 + sd) + .06 * Math.sin(x * per * 61));
  const pts = [[0, H]]; for (let x = 0; x <= TILE; x += 8) pts.push([x * RES, ridge(x)]); pts.push([W, H]);
  wash(g, pts, col, .95, 3, 1.5, .6);
  // a second, darker wash down the shadowed faces
  for (let x = 0; x < TILE; x += 60 + rnd() * 80) {
    const y = ridge(x), w = 30 + rnd() * 60;
    wash(g, [[x * RES, y + 2], [(x + w) * RES, ridge(x + w) + 4], [(x + w * .6) * RES, H], [(x - w * .2) * RES, H]], shade(col, -.3), .35, 2, 2, 0);
  }
  // warm light caught on the ridges
  g.beginPath(); for (let x = 0; x <= TILE; x += 8) x ? g.lineTo(x * RES, ridge(x) + .5) : g.moveTo(0, ridge(x) + .5);
  g.strokeStyle = rimCol; g.lineWidth = 1.6; g.stroke();
  granulate(g, 0, 0, W, H, shade(col, -.5), 1400, .35);
  return { c, RES, H };
}
// a band of trees: rugged trunks and wet-edged foliage, with mist rising round their feet
function forest(col, trunkCol, mist, k) {
  const RES = .5, top = 820, bot = 3900, W = TILE * RES, H = (bot - top) * RES, c = canvas(W, H), g = c.getContext('2d');
  const Y = y => (y - top) * RES;
  const draw = off => {
    for (let x = -200; x < TILE + 200; x += 70 + rnd() * 120) {
      const base = 1300 + rnd() * 420, r = 70 + rnd() * 60 + k * 25, pine = rnd() < .35, tw = 8 + k * 5 + rnd() * 6;
      const X = (x + off) * RES;
      // a crooked trunk
      g.beginPath(); g.moveTo(X - tw * RES * .5, H);
      for (let y = bot; y > base - r * .4; y -= 40) g.lineTo(X - tw * RES * .5 + fbm(y * .01 + x, 2) * 5 * RES, Y(y));
      for (let y = base - r * .4; y < bot; y += 40) g.lineTo(X + tw * RES * .5 + fbm(y * .01 + x + 5, 2) * 5 * RES, Y(y));
      g.closePath(); g.fillStyle = trunkCol; g.fill();
      if (pine) for (let i = 0; i < 6; i++) {
        const w = r * (.25 + i * .16) * RES, yy = Y(base - r * 1.4 + i * r * .36);
        const pts = []; for (let j = 0; j <= 12; j++) { const t = j / 12; pts.push([X - w + 2 * w * t, yy + r * .3 * RES * (1 - Math.sin(t * Math.PI) * .25) + (j % 2 ? 4 * RES : 0)]); }
        pts.push([X, yy - r * .32 * RES]);
        wash(g, pts, col, .95, 2, 2, .5);
      } else {
        const pts = blob(X, Y(base - r * .35), r * RES * .95, .38, 34);
        wash(g, pts, col, .95, 3, 3, .55);
        for (let j = 0; j < 3; j++) wash(g, blob(X + (rnd() - .3) * r * RES * .7, Y(base - r * .5) - rnd() * r * RES * .4, r * RES * (.3 + rnd() * .25), .4, 18), shade(col, .14), .25, 2, 2, 0);
      }
    }
  };
  draw(0); draw(-TILE); draw(TILE);
  // mist settling round the bottom of the band
  const mg = g.createLinearGradient(0, Y(1500), 0, Y(2600)); mg.addColorStop(0, rgba(mist, 0)); mg.addColorStop(1, rgba(mist, .5 - k * .08));
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = mg; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  granulate(g, 0, 0, W, H, '#05090c', 2200, .3);
  const px = g.getImageData(0, H - 2, W, 1).data; let R = 0, G = 0, B = 0; let n = 0; for (let i = 0; i < px.length; i += 4) { const w = px[i + 3] / 255; R += px[i] * w; G += px[i + 1] * w; B += px[i + 2] * w; n += w; }
  n = n || 1;
  return { c, RES, top, bot, under: `rgb(${R / n | 0} ${G / n | 0} ${B / n | 0})` };
}

/* ---------- bark, as repeating patterns (upright for trunks, sideways for branches) ---------- */
function bark(kind, sideways) {
  const C = { oak: ['#4b3626', '#2e2017', '#6e5238'], pine: ['#563828', '#331f16', '#7a5238'], beech: ['#6a6a63', '#3f3f3b', '#8f8d82'], birch: ['#d9d2c0', '#2b2620', '#f2ecdd'] }[kind] || ['#4b3626', '#2e2017', '#6e5238'];
  const w = 160, h = 320, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = C[0]; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) wash(g, blob(rnd() * w, rnd() * h, 10 + rnd() * 30, .5, 16), rnd() < .5 ? C[1] : C[2], .18, 2, 3, 0);
  if (kind === 'birch') {
    for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rnd() * h, l = 8 + rnd() * 26; g.fillStyle = rgba(C[1], .85); g.beginPath(); g.ellipse(x, y, l, 1.4 + rnd() * 2, 0, 0, TAU); g.fill(); }
  } else {
    // deep fissures running up the bark, broken into plates
    for (let i = 0; i < 11; i++) {
      let x = i * w / 11 + rnd() * 6; g.beginPath(); g.moveTo(x, -10);
      for (let y = -10; y < h + 20; y += 14) { x += (rnd() - .5) * 5; g.lineTo(x, y); if (rnd() < .08) { g.moveTo(x + (rnd() - .5) * 10, y); } }
      g.strokeStyle = rgba(C[1], .85); g.lineWidth = 1.4 + rnd() * 2.2; g.lineCap = 'round'; g.stroke();
    }
    for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 10, y + (rnd() - .5) * 3); g.strokeStyle = rgba(C[1], .6); g.lineWidth = 1; g.stroke(); }
    for (let i = 0; i < 30; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 3, y + 8 + rnd() * 14); g.strokeStyle = rgba(C[2], .45); g.lineWidth = 1.2; g.stroke(); }
  }
  granulate(g, 0, 0, w, h, '#120b07', 700, .35);
  // make it tile cleanly top to bottom
  const t = canvas(w, h), tg = t.getContext('2d');
  tg.drawImage(c, 0, 0); tg.globalAlpha = .5; tg.drawImage(c, 0, -h / 2); tg.drawImage(c, 0, h / 2); tg.globalAlpha = 1;
  if (!sideways) return t;
  const r = canvas(h, w), rg = r.getContext('2d'); rg.translate(h, 0); rg.rotate(Math.PI / 2); rg.drawImage(t, 0, 0);
  return r;
}

/* ---------- foliage: layered wet washes, dark below, catching the low sun above ---------- */
function crown(rad, kind, R = rnd) {
  const size = rad * 2.9 + 60, K = Math.min(1.3, 1000 / size), c = canvas(size * K, size * K), g = c.getContext('2d');
  g.scale(K, K); g.translate(size / 2, size / 2);
  const P = { oak: ['#13261a', '#234a2a', '#3f6e36', '#9db86a'], beech: ['#17291a', '#2c4b26', '#527a34', '#b6c46e'], birch: ['#1b2b18', '#3a5726', '#6d8c3a', '#d2d07a'], pine: ['#0f2018', '#1b3624', '#2f5a3a', '#7da07a'] }[kind] || ['#13261a', '#234a2a', '#3f6e36', '#9db86a'];
  if (kind === 'pine') {
    for (let i = 0; i < 8; i++) {
      const yy = -rad * .95 + i * rad * .27, w = rad * (.22 + i * .12) * (.9 + rnd() * .2);
      const pts = [];
      for (let j = 0; j <= 22; j++) { const t = j / 22, edge = Math.abs(t - .5) * 2; pts.push([-w + 2 * w * t, yy + rad * (.16 + edge * edge * .14) + (j % 2 ? rad * (.05 + rnd() * .05) : 0)]); }
      pts.push([w * .3, yy - rad * .04], [w * .08, yy - rad * .2], [0, yy - rad * .27], [-w * .1, yy - rad * .19], [-w * .32, yy - rad * .03]);
      poly(g, pts); g.fillStyle = P[0]; g.fill();
      wash(g, pts, P[1], .5, 2, 3, .5);
      wash(g, pts.map(([x, y]) => [x * .75 + w * .12, y - rad * .03]), P[2], .45, 2, 3, 0);
      for (let n = 0; n < 34; n++) { const t = n / 34, x = -w + 2 * w * t, y = yy + rad * .22 + (rnd() - .5) * 4; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + (rnd() - .5) * 5, y + 5 + rnd() * 7); g.strokeStyle = rgba(t > .5 ? P[2] : P[0], .9); g.lineWidth = 1.6; g.stroke(); }
    }
    granulate(g, -size / 2, -size / 2, size, size, '#030806', 500, .4);
    return { c, size };
  }
  const clumps = [];
  for (let i = 0; i < 15; i++) { const a = R() * TAU, d = R() ** .6 * rad * .72; clumps.push([Math.cos(a) * d * 1.15, Math.sin(a) * d * .78, rad * (.26 + R() * .2)]); }
  clumps.sort((a, b) => a[1] - b[1]);
  // the dark mass underneath everything
  for (const [x, y, r] of clumps) { const b = blob(x, y + r * .15, r * 1.08, .32, 26); poly(g, b); g.fillStyle = P[0]; g.fill(); wash(g, b, P[0], .6, 2, 4, .5); }
  // each clump: mid green, then the sunlit upper right, then a few bright touches
  for (const [x, y, r] of clumps) {
    wash(g, blob(x + r * .08, y - r * .05, r * .92, .3, 24), P[1], .75, 3, 3, .45);
    wash(g, blob(x + r * .3, y - r * .3, r * .55, .35, 20), P[2], .55, 2, 3, .35);
    if (y < rad * .1) wash(g, blob(x + r * .42, y - r * .45, r * .25, .45, 14), P[3], .35, 2, 2, 0);
    // ragged leaf flicks round the edge, so the outline isn't a clean ball
    for (let k = 0; k < 16; k++) {
      const a = R() * TAU, ex = x + Math.cos(a) * r * 1.05, ey = y + Math.sin(a) * r * .95;
      g.save(); g.translate(ex, ey); g.rotate(a + (R() - .5)); g.fillStyle = rgba(Math.sin(a) < -.2 ? P[2] : P[0], .85);
      g.beginPath(); g.ellipse(0, 0, 7 + R() * 5, 2.6 + R() * 1.4, 0, 0, TAU); g.fill(); g.restore();
    }
  }
  // shadows pooled under the lower clumps
  for (const [x, y, r] of clumps) if (y > 0) wash(g, blob(x - r * .1, y + r * .45, r * .55, .4, 18), '#06100a', .3, 2, 3, 0);
  granulate(g, -size / 2, -size / 2, size, size, '#030806', 900, .35);
  return { c, size };
}

/* ---------- a moss patch, for knots and branch tops ---------- */
function moss() {
  const c = canvas(64, 32), g = c.getContext('2d');
  wash(g, blob(32, 18, 22, .45, 20).map(([x, y]) => [x, Math.min(y, 26)]), '#3d6a2c', .8, 3, 2, .5);
  wash(g, blob(28, 13, 12, .4, 14), '#7aa24a', .5, 2, 2, 0);
  granulate(g, 0, 0, 64, 32, '#1a2c10', 120, .5);
  return c;
}

window.SPRIG_ART = { paper, sky, mountains, forest, bark, crown, moss, TILE, fbm, rgba, shade };
})();
