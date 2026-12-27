/* The ending of Act 1. Sprig sits on the top bough, seen from behind, and looks out over the valley.
   First the valley as it was: green, alive, golden light. Then, on a cut, the same valley as it is now:
   dead trees, dry hills, mines dug into them, and a factory where the great tree stood.
   Everything is drawn in a 1600 x 900 frame that is scaled to cover the screen. */
(() => {
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => k * k * (3 - 2 * k);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- the land: the same shapes in both worlds ---------- */
const far = x => 455 - (Math.sin(x * .004 + 1) * 46 + Math.sin(x * .011 + 2) * 18 + Math.abs(Math.sin(x * .0022 + .4)) * 70);
const hills1 = x => 520 - (Math.sin(x * .006 + 3) * 22 + Math.sin(x * .017) * 8);
const bigHill = x => 640 - 250 * Math.exp(-(((x - 1160) / 250) ** 2)) - 18 * Math.sin(x * .02);
const hills2 = x => 600 - (Math.sin(x * .005 + .7) * 30 + Math.sin(x * .013 + 1.2) * 12);
const meadow = x => 705 - (Math.sin(x * .004 + 2.2) * 22 + Math.sin(x * .016) * 6);
const nearB = x => 800 - (Math.sin(x * .007 + 4) * 16);
const PEAK = [1160, bigHill(1160)];

// trees scattered down each hillside, made once
const scatter = (fn, n, x0, x1, depth, r0, r1) => {
  const out = [];
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rnd()), d = rnd(); out.push({ x, y: fn(x) + 6 + d * depth, r: lerp(r0, r1, rnd()) * (.8 + d * .4), pine: rnd() < .3, v: rnd(), fall: rnd() < .55, dir: rnd() < .5 ? -1 : 1, fa: .3 + rnd() * .2 }); }
  return out.sort((a, b) => a.y - b.y);
};
const T1 = scatter(hills1, 120, -40, 1640, 60, 5, 8);
const TB = scatter(bigHill, 50, 900, 1420, 160, 7, 11).filter(t => Math.abs(t.x - PEAK[0]) > 50 || t.y > PEAK[1] + 60);
const T2 = scatter(hills2, 90, -40, 1640, 90, 9, 15);
const T3 = scatter(meadow, 40, -40, 1640, 90, 16, 26).filter(t => t.x < 560 || t.x > 1000);
const T4 = [[60, 34], [180, 42], [1290, 40], [1420, 52], [1540, 44], [940, 30], [1080, 36]].map(([x, r], i) => ({ x, y: nearB(x) + 30, r, v: i / 7, fall: i !== 1, dir: i % 2 ? 1 : -1 }));
const FLOWERS = Array.from({ length: 160 }, () => { const x = rnd() * 1600; return { x, y: meadow(x) + 10 + rnd() * 110, c: ['#ffe27a', '#ffffff', '#ff9fb8', '#c9a2ff'][Math.floor(rnd() * 4)] }; });
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({ x: i * 260 + rnd() * 120, y: 90 + rnd() * 170, w: 140 + rnd() * 160 }));
const MINES = [[980, bigHill(980) + 40, 1], [1330, bigHill(1330) + 30, .9], [330, hills2(330) + 26, .8], [610, hills1(610) + 14, .55], [1480, hills2(1480) + 30, .8]];
const TWIG = q => [lerp(1700, 1240, q) , lerp(-30, 70, q) + Math.sin(q * Math.PI) * 60];
const FRONDS = Array.from({ length: 30 }, (_, i) => {
  if (i < 12) return { x: -40 + rnd() * 300, y: 700 + rnd() * 240, a: (rnd() - .5) * 2.4, s: 30 + rnd() * 30 };
  const q = .1 + rnd() * .9, [x, y] = TWIG(q); return { x, y, a: Math.PI + (rnd() - .5) * 1.6, s: 26 + rnd() * 28 * (1 - q * .4), q };
});
let smoke = [], ash = [], dust = [];

// the river, from a notch between the hills down past the bough
const RIVER = [[700, 636], [760, 668], [690, 708], [560, 750], [520, 800], [640, 860], [700, 920]];
const riverPt = (q, side) => {
  q = clamp(q, 0, 1);
  const n = RIVER.length - 1, i = Math.min(n - 1, Math.floor(q * n)), f = q * n - i;
  const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1], w = lerp(2, 80, q * q) * side;
  return [lerp(ax, bx, f) + w, lerp(ay, by, f)];
};

/* ---------- drawing helpers ---------- */
let c;                                               // the canvas context while drawing
const fill = col => { c.fillStyle = col; c.fill(); };
const disc = (x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, TAU); fill(col); };
const ridge = (fn, col, bottom = 900) => { c.beginPath(); c.moveTo(-60, bottom); for (let x = -60; x <= 1660; x += 10) c.lineTo(x, fn(x)); c.lineTo(1660, bottom); c.closePath(); fill(col); };
const ridgePath = fn => { c.beginPath(); c.moveTo(-60, 900); for (let x = -60; x <= 1660; x += 10) c.lineTo(x, fn(x)); c.lineTo(1660, 900); c.closePath(); };
function hill(fn, y0, y1, top, bot, rimA) {
  ridgePath(fn); const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fill();
  if (!rimA) return;
  c.beginPath(); for (let x = -60; x <= 1660; x += 10) x === -60 ? c.moveTo(x, fn(x)) : c.lineTo(x, fn(x));
  const rg = c.createLinearGradient(0, 0, 1600, 0); rg.addColorStop(0, `rgb(255 230 170/${rimA * .15})`); rg.addColorStop(.8, `rgb(255 236 180/${rimA})`); rg.addColorStop(1, `rgb(255 236 180/${rimA * .6})`);
  c.strokeStyle = rg; c.lineWidth = 2.5; c.stroke();
}
const line = (pts, col, w) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
const vgrad = (y0, y1, stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([k, col]) => g.addColorStop(k, col)); return g; };

function greenTree(t, sway, lit, dark) {
  const { x, y, r } = t;
  line([[x, y], [x, y - r * .9]], dark, Math.max(1.5, r * .22));
  if (t.pine) {
    for (let i = 0; i < 3; i++) { const w = r * (.55 + i * .25), yy = y - r * (2.1 - i * .55); c.beginPath(); c.moveTo(x + sway, yy - r * .6); c.lineTo(x + w, yy + r * .35); c.lineTo(x - w, yy + r * .35); fill(dark); }
    c.beginPath(); c.moveTo(x + sway, y - r * 2.7); c.lineTo(x + r * .5, y - r * 1.4); c.lineTo(x + sway * .5, y - r * 1.4); fill(lit);
  } else {
    disc(x + sway, y - r * 1.25, r, dark);
    disc(x + sway - r * .35, y - r * 1.05, r * .7, dark);
    disc(x + sway + r * .35, y - r * 1.5, r * .62, lit);
  }
}
function deadTree(t, col, k = 1) {                  // stumps, fallen trunks and bare snags
  const { x, y, r } = t;
  if (t.fall) {
    const a = t.dir * Math.PI * (t.fa || .48) * k, L = r * 2.4;
    line([[x - r * .25, y], [x + r * .25, y]], col, r * .3);
    line([[x, y], [x + Math.sin(a) * L, y - Math.cos(a) * L]], col, Math.max(1.6, r * .26));
    line([[x + Math.sin(a) * L * .6, y - Math.cos(a) * L * .6], [x + Math.sin(a + t.dir * .6) * L * .85, y - Math.cos(a + t.dir * .6) * L * .85]], col, Math.max(1, r * .12));
  } else {
    line([[x, y], [x, y - r * 2.2]], col, Math.max(1.6, r * .24));
    line([[x, y - r * 1.2], [x - r * .7, y - r * 1.9]], col, Math.max(1, r * .12));
    line([[x, y - r * 1.6], [x + r * .6, y - r * 2.3]], col, Math.max(1, r * .1));
  }
}
function oakLeaf(x, y, s, a, col, vein) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s / 30, s / 30);
  c.beginPath(); c.moveTo(0, 0);
  for (const sg of [1, -1]) { c.moveTo(0, 0); c.bezierCurveTo(9 * sg, -4, 12 * sg, -12, 8 * sg, -16); c.bezierCurveTo(13 * sg, -18, 12 * sg, -26, 7 * sg, -28); c.bezierCurveTo(10 * sg, -32, 6 * sg, -40, 0, -42); }
  fill(col);
  if (vein) line([[0, 0], [0, -40]], vein, 1.4);
  c.restore();
}

/* ---------- Sprig from behind ---------- */
function sprigBack(x, y, look, droop, rim, t) {
  c.save(); c.translate(x, y); c.scale(1.45, 1.45);
  head(look, droop, rim, t);
  // cloak: an oak leaf over the shoulders, stirring in the wind
  const flut = Math.sin(t * 2.1) * 3 * (1 - droop * .7);
  c.beginPath(); c.moveTo(-22, -52);
  c.bezierCurveTo(-46, -30, -40 + flut, -6, -34, 8); c.bezierCurveTo(-24, 4, -20, 14, -10, 12); c.bezierCurveTo(-4, 20, 4, 20, 10, 12);
  c.bezierCurveTo(20, 14, 26, 4, 36 + flut, 8); c.bezierCurveTo(42, -8, 46, -32, 22, -52); c.closePath();
  const g = c.createLinearGradient(-40, 0, 40, 0); g.addColorStop(0, droop > .5 ? '#5d5a2c' : '#3f7a2a'); g.addColorStop(1, droop > .5 ? '#8a7a3a' : '#86c04a');
  fill(g);
  line([[0, -50], [0, 12]], droop > .5 ? 'rgb(200 190 120/.5)' : 'rgb(212 240 154/.7)', 1.6);
  for (const s of [-1, 1]) line([[0, -30], [s * 20, -14]], 'rgb(212 240 154/.35)', 1.2);
  // the hood edge of the cloak, over the back of the neck
  c.beginPath(); c.moveTo(-26, -50); c.quadraticCurveTo(0, -60, 26, -50); c.strokeStyle = droop > .5 ? '#4a4724' : '#2f6420'; c.lineWidth = 5; c.stroke();
  c.restore();
}
function head(look, droop, rim, t) {
  // the back of the acorn: almost all cap
  c.save(); c.translate(0, -66); c.rotate(look);
  disc(0, 10, 28, '#a8743f');
  c.beginPath(); c.ellipse(0, 0, 35, 32, 0, Math.PI, 0); c.lineTo(35, 10); c.quadraticCurveTo(0, 24, -35, 10); c.closePath(); fill('#8d5c35');
  c.save(); c.clip();
  for (let r = 0; r < 6; r++) for (let k = -5; k <= 5; k++) { const sx = k * 8 + (r % 2) * 4, sy = -26 + r * 8; c.beginPath(); c.arc(sx, sy, 5, Math.PI * .1, Math.PI * .9); c.strokeStyle = '#5a371e'; c.lineWidth = 1.4; c.stroke(); }
  c.restore();
  c.beginPath(); c.moveTo(-35, 10); c.quadraticCurveTo(0, 24, 35, 10); c.strokeStyle = '#e3a566'; c.lineWidth = 2.4; c.stroke();
  // stem and the two-leaf sprout (it wilts when the world turns)
  line([[0, -30], [1, -40]], '#5a371e', 4);
  const wilt = droop * 1.1;
  for (const s of [-1, 1]) {
    c.save(); c.translate(1, -40); c.rotate(s * (.9 + wilt) + Math.sin(t * 2.6 + s) * .06 * (1 - droop));
    c.beginPath(); c.ellipse(0, -10, 5, 11, 0, 0, TAU); fill(droop > .5 ? '#8a8a3a' : '#7cc653'); c.restore();
  }
  // the rim of light from the setting sun, on the right side
  c.beginPath(); c.arc(0, 0, 34, -1.3, .1); c.strokeStyle = rim; c.lineWidth = 2.5; c.stroke();
  c.restore();
}

/* ---------- the two worlds ---------- */
function green(t) {
  c.fillStyle = vgrad(0, 560, [[0, '#3e79b4'], [.55, '#9cc8d8'], [.85, '#ffe3a8'], [1, '#ffd08a']]); c.fillRect(-60, -60, 1720, 1020);
  // the sun low on the right, and its glow over everything
  const sg = c.createRadialGradient(1300, 400, 0, 1300, 400, 900);
  sg.addColorStop(0, 'rgb(255 250 220/1)'); sg.addColorStop(.05, 'rgb(255 236 180/.9)'); sg.addColorStop(.3, 'rgb(255 210 140/.25)'); sg.addColorStop(1, 'rgb(255 210 140/0)');
  c.fillStyle = sg; c.fillRect(-60, -60, 1720, 1020);
  for (const k of CLOUDS) { const x = ((k.x + t * 6) % 1900) - 150; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + i * k.w * .2, k.y - Math.sin(i * 1.3) * 10, k.w * .22, k.w * .1, 0, 0, TAU); fill('rgb(255 248 235/.55)'); } }
  // god rays from the low sun
  c.save();
  for (let i = 0; i < 9; i++) { const a = Math.PI * (.62 + i * .07) + Math.sin(t * .2 + i) * .01, w = .018 + (i % 3) * .01; c.beginPath(); c.moveTo(1300, 400); c.lineTo(1300 + Math.cos(a - w) * 1800, 400 + Math.sin(a - w) * 1800); c.lineTo(1300 + Math.cos(a + w) * 1800, 400 + Math.sin(a + w) * 1800); fill(`rgb(255 220 150/${.035 + (i % 2) * .02})`); }
  c.restore();
  hill(far, 330, 520, '#a9c6d2', '#8fb0bf', .5);
  hill(hills1, 470, 600, '#a6cf86', '#6fa35e', .7);
  for (const tr of T1) greenTree(tr, 0, '#a2cf7a', '#5f9a52');
  hill(bigHill, 380, 640, '#8cc46c', '#5a9a4c', 1);
  for (const tr of TB) greenTree(tr, 0, '#a8d67e', '#4c8a44');
  // the great tree on the top of the hill
  const [px, py] = PEAK, sw = Math.sin(t * .8) * 2;
  line([[px, py + 6], [px + 2, py - 60]], '#4a3424', 9);
  for (const [dx, dy, r, col] of [[-30, -70, 34, '#3f7d3a'], [30, -72, 32, '#3f7d3a'], [0, -98, 38, '#4f8f40'], [-12, -110, 24, '#7ab85a'], [22, -96, 20, '#8fca66']]) disc(px + dx + sw, py + dy, r, col);
  hill(hills2, 550, 720, '#6eae56', '#3f7f3c', .8);
  for (const tr of T2) greenTree(tr, Math.sin(t * 1.2 + tr.v * 6) * 1, '#8cc464', '#3d7a3a');
  // a small lake where the river starts, holding the sun, and the river catching the sky
  c.beginPath(); c.ellipse(712, 636, 58, 9, 0, 0, TAU); fill('#3f7f3c');
  c.beginPath(); c.ellipse(712, 635, 54, 7.5, 0, 0, TAU); fill(vgrad(628, 642, [[0, '#9fd3e6'], [1, '#cdeefa']]));
  c.beginPath(); c.ellipse(728, 634, 20, 2, 0, 0, TAU); fill('rgb(255 245 210/.85)');
  river('#cdeefa', '#8fcde6', t);
  hill(meadow, 680, 900, '#5fa346', '#2f6e30', .6);
  c.fillStyle = vgrad(700, 900, [[0, 'rgb(255 230 150/.25)'], [1, 'rgb(255 230 150/0)']]); c.fillRect(-60, 690, 1720, 220);
  river('#cdeefa', '#8fcde6', t, .38);
  for (const f of FLOWERS) disc(f.x, f.y, 2.2, f.c);
  for (const tr of T3) greenTree(tr, Math.sin(t * 1.4 + tr.v * 6) * 2, '#7cba58', '#2f6a32');
  hill(nearB, 780, 900, '#2f6a2e', '#1c4520', .5);
  for (const tr of T4) greenTree(tr, Math.sin(t * 1.1 + tr.v * 6) * 3, '#5d9e48', '#1f4d24');
  // birds far off, and specks of pollen in the light
  for (let i = 0; i < 7; i++) {
    const bx = ((t * 28 + i * 30) % 1900) - 150, by = 230 + Math.sin(i * 2.3) * 30 + Math.sin(t + i) * 6, f = Math.sin(t * 9 + i) * 4;
    line([[bx - 7, by - f], [bx, by], [bx + 7, by - f]], 'rgb(40 60 70/.7)', 1.8);
  }
  for (let i = 0; i < 40; i++) { const x = (i * 211 + t * 12) % 1600, y = 380 + ((i * 97 + t * 8) % 420); c.globalAlpha = .4 + .4 * Math.sin(t * 2 + i); disc(x, y, 1.6, '#fff6c8'); }
  c.globalAlpha = 1;
}

function dead(t, tc) {
  c.fillStyle = vgrad(0, 560, [[0, '#26231f'], [.5, '#4f453a'], [.85, '#8a7255'], [1, '#7a6048']]); c.fillRect(-60, -60, 1720, 1020);
  const sg = c.createRadialGradient(1300, 400, 0, 1300, 400, 600);
  sg.addColorStop(0, 'rgb(230 200 150/.6)'); sg.addColorStop(.04, 'rgb(200 160 110/.35)'); sg.addColorStop(1, 'rgb(160 110 70/0)');
  c.fillStyle = sg; c.fillRect(-60, -60, 1720, 1020);
  // smog banks
  for (let i = 0; i < 6; i++) { const x = ((i * 330 - t * 9) % 1900 + 1900) % 1900 - 150; c.beginPath(); c.ellipse(x, 170 + i * 45, 340, 40, 0, 0, TAU); fill('rgb(60 52 44/.35)'); }
  hill(far, 330, 520, '#77695c', '#5e554c');
  hill(hills1, 470, 600, '#8f7a5e', '#6c5a44');
  // strip-mined terraces cut into the first hills
  c.save(); ridgePath(hills1); c.clip();
  for (let k = 0; k < 6; k++) line([[380, 500 + k * 9], [880, 508 + k * 9]], 'rgb(60 46 34/.5)', 2);
  c.restore();
  for (const tr of T1) if (tr.v > .3) deadTree(tr, '#4c3e30');
  hill(bigHill, 380, 640, '#857058', '#5c4836');
  for (const tr of TB) if (tr.v > .3) deadTree(tr, '#3d3026');
  hill(hills2, 550, 720, '#73604a', '#4a3a2c');
  for (const tr of T2) if (tr.v > .3) deadTree(tr, '#33281f');
  for (const [x, y, s] of MINES) mine(x, y, s, t);
  factory(t);
  pylons();
  river('#3a352c', '#59503e', t);
  hill(meadow, 680, 900, '#5e4a36', '#35281d');
  // cracked dry earth
  c.save(); ridgePath(meadow); c.clip();
  for (let i = 0; i < 70; i++) { const x = (i * 157) % 1600, y = 720 + (i * 61) % 180; line([[x, y], [x + 14, y + 5], [x + 22, y - 3]], 'rgb(40 30 22/.5)', 1.2); }
  c.restore();
  river('#3a352c', '#59503e', t, .38);
  for (const tr of T3) if (tr.v > .3) deadTree(tr, '#2a211a');
  hill(nearB, 780, 900, '#33271c', '#1a130d');
  // the near trees are down, and one more is going down now
  for (const tr of T4) {
    if (tr.x === 1420) { const k = clamp((tc - 1.6) / 1.9, 0, 1); deadTree({ ...tr, fall: true, dir: -1 }, '#1d1611', k * k); if (k >= 1 && !tr.hit) { tr.hit = 1; for (let i = 0; i < 30; i++) dust.push({ x: tr.x - 120 + rnd() * 140, y: tr.y - rnd() * 10, vx: (rnd() - .5) * 60, vy: -rnd() * 40, t: 0, r: 6 + rnd() * 10 }); } }
    else deadTree(tr, '#1d1611');
  }
  for (const d of dust) { const a = 1 - d.t / 2.4; if (a > 0) { c.globalAlpha = a * .5; disc(d.x + d.vx * d.t, d.y + d.vy * d.t, d.r * (1 + d.t), '#5a4a3a'); } }
  c.globalAlpha = 1;
  // smoke drifting from the stacks, ash drifting down
  for (const p of smoke) { c.globalAlpha = Math.max(0, .55 * (1 - p.t / p.life)); disc(p.x, p.y, p.r, p.dark ? '#2a2420' : '#4d443d'); }
  for (const a of ash) { c.globalAlpha = .7; disc(a.x, a.y, a.r, '#b5aa9a'); }
  c.globalAlpha = 1;
}

function river(c1, c2, t, from = 0) {
  c.beginPath();
  for (let q = from; q <= 1.001; q += .02) { const [x, y] = riverPt(q, 1); q === from ? c.moveTo(x, y) : c.lineTo(x, y); }
  for (let q = 1; q >= from - .001; q -= .02) { const [x, y] = riverPt(q, -1); c.lineTo(x, y); }
  c.closePath();
  const g = c.createLinearGradient(0, 540, 0, 900); g.addColorStop(0, c1); g.addColorStop(1, c2); fill(g);
  for (let i = 0; i < 6; i++) { const q = Math.max(from, (i / 6 + t * .03) % 1), [x, y] = riverPt(q, 0); line([[x - 12 * q - 4, y], [x + 12 * q + 4, y]], 'rgb(255 255 255/.25)', 1.4); }
}
function mine(x, y, s, t) {
  // spoil heap, timber-framed mouth, glow inside, rails running out
  c.beginPath(); c.moveTo(x + 30 * s, y + 18 * s); c.quadraticCurveTo(x + 70 * s, y - 30 * s, x + 110 * s, y + 18 * s); fill('#3b3530');
  c.beginPath(); c.moveTo(x - 22 * s, y + 16 * s); c.lineTo(x - 22 * s, y - 10 * s); c.quadraticCurveTo(x, y - 36 * s, x + 22 * s, y - 10 * s); c.lineTo(x + 22 * s, y + 16 * s); c.closePath();
  const g = c.createRadialGradient(x, y + 4 * s, 0, x, y + 4 * s, 26 * s); g.addColorStop(0, `rgb(255 150 60/${.55 + .2 * Math.sin(t * 5 + x)})`); g.addColorStop(.5, 'rgb(90 40 15/.9)'); g.addColorStop(1, '#0e0a08'); fill(g);
  line([[x - 24 * s, y + 16 * s], [x - 24 * s, y - 12 * s], [x, y - 36 * s], [x + 24 * s, y - 12 * s], [x + 24 * s, y + 16 * s]], '#5a4330', 4 * s);
  line([[x - 8 * s, y + 16 * s], [x - 30 * s, y + 50 * s]], '#2a2420', 1.5 * s); line([[x + 8 * s, y + 16 * s], [x - 6 * s, y + 50 * s]], '#2a2420', 1.5 * s);
  disc(x + 26 * s, y - 14 * s, 2.5 * s, `rgb(255 190 90/${.5 + .5 * Math.sin(t * 3 + x)})`);
}
function factory(t) {
  const [px, py] = PEAK, base = py + 20;
  // a conveyor down to the biggest mine
  line([[px - 40, base - 10], [MINES[0][0] + 20, MINES[0][1] - 20]], '#1e1916', 5);
  for (let k = 0; k < 8; k++) { const q = (k / 8 + t * .06) % 1; disc(lerp(px - 40, MINES[0][0] + 20, q), lerp(base - 14, MINES[0][1] - 24, q), 3, '#3a2f27'); }
  // the buildings, saw-tooth roofs
  c.beginPath(); c.moveTo(px - 130, base); c.lineTo(px - 130, base - 50);
  for (let k = 0; k < 5; k++) { c.lineTo(px - 130 + k * 36 + 18, base - 72); c.lineTo(px - 130 + k * 36 + 36, base - 50); }
  c.lineTo(px + 60, base - 50); c.lineTo(px + 60, base - 90); c.lineTo(px + 140, base - 90); c.lineTo(px + 140, base); c.closePath(); fill('#221d1a');
  // chimneys, striped, with red lights
  const stacks = [[px - 70, 170, 14], [px - 20, 210, 16], [px + 100, 150, 12]];
  for (const [sx, h, w] of stacks) {
    c.beginPath(); c.moveTo(sx - w / 2, base - 40); c.lineTo(sx - w / 2 + 2, base - h); c.lineTo(sx + w / 2 - 2, base - h); c.lineTo(sx + w / 2, base - 40); fill('#2a2420');
    for (const k of [.2, .32]) line([[sx - w / 2 + 2, base - h + h * k], [sx + w / 2 - 2, base - h + h * k]], '#6e3a2a', 3);
    disc(sx, base - h - 2, 3, `rgb(255 60 40/${Math.sin(t * 2.4 + sx) > 0 ? .95 : .25})`);
  }
  // sickly lit windows
  for (let k = 0; k < 9; k++) { const wx = px - 120 + k * 20, on = (Math.sin(k * 7.3 + Math.floor(t * .7)) > -.3); c.fillStyle = on ? 'rgb(232 180 74/.85)' : 'rgb(80 60 30/.8)'; c.fillRect(wx, base - 34, 8, 10); }
  for (let k = 0; k < 3; k++) { c.fillStyle = 'rgb(232 180 74/.8)'; c.fillRect(px + 74 + k * 20, base - 70, 9, 14); }
  return stacks.map(([sx, h]) => [sx, base - h - 4]);
}
function pylons() {
  const P = [[-20, 470], [260, 500], [560, 520], [PEAK[0] - 130, PEAK[1] - 10]].map(([x, y]) => [x, y]);
  for (const [x, y] of P) { line([[x - 10, y + 8], [x, y - 60], [x + 10, y + 8]], '#1e1916', 2.5); line([[x - 14, y - 48], [x + 14, y - 48]], '#1e1916', 2); }
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1];
    for (const o of [-12, 12]) { c.beginPath(); c.moveTo(ax + o, ay - 48); c.quadraticCurveTo((ax + bx) / 2 + o, (ay + by) / 2 - 20, bx + o, by - 48); c.strokeStyle = 'rgb(20 16 14/.8)'; c.lineWidth = 1; c.stroke(); }
  }
}

function bough(deadness, t) {
  // the top bough of the giant oak, coming in from the left; leaves framing the corners
  c.beginPath(); c.moveTo(-80, 940); c.lineTo(-80, 790); c.bezierCurveTo(200, 790, 420, 812, 720, 836); c.bezierCurveTo(760, 842, 770, 860, 740, 868); c.bezierCurveTo(500, 880, 220, 890, -80, 940); c.closePath();
  const g = c.createLinearGradient(0, 790, 0, 900); g.addColorStop(0, deadness ? '#4a3a2c' : '#7a5236'); g.addColorStop(1, deadness ? '#1a130e' : '#2e1d12'); fill(g);
  line([[-80, 791], [200, 791], [420, 813], [720, 837]], deadness ? 'rgb(200 170 130/.4)' : 'rgb(255 214 150/.8)', 2.5);
  for (let k = 0; k < 7; k++) line([[k * 100 - 40, 815 + k * 3], [k * 100 + 30, 818 + k * 3]], 'rgb(30 18 10/.5)', 2);
  c.beginPath(); for (let q = 0; q <= 1; q += .05) { const [x, y] = TWIG(q); q ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.strokeStyle = deadness ? '#1c140e' : '#2e1d12'; c.lineWidth = 16; c.lineCap = 'round'; c.stroke(); c.lineWidth = 9; c.stroke();
  for (const f of FRONDS) {
    const wob = deadness ? 0 : Math.sin(t * 1.3 + f.a) * .06;
    oakLeaf(f.x, f.y, f.s, f.a + wob, deadness ? (f.s > 44 ? '#3b2e20' : '#5a4630') : (f.s > 44 ? '#1f4a22' : '#2e6a2c'), deadness ? null : 'rgb(160 220 120/.3)');
  }
}

/* ---------- the timeline ---------- */
const CUT = 14.6, END = 24.5;
function update(dt, t, stacks) {
  if (t < CUT) return;
  if (stacks) for (const [sx, sy] of stacks) if (Math.random() < dt * 9) smoke.push({ x: sx, y: sy, vx: -18 - Math.random() * 14, vy: -26 - Math.random() * 10, r: 6, t: 0, life: 6 + Math.random() * 3, dark: Math.random() < .5 });
  for (const p of smoke) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 7; p.vy *= 1 - dt * .2; }
  smoke = smoke.filter(p => p.t < p.life);
  if (Math.random() < dt * 30) ash.push({ x: Math.random() * 1700 - 50, y: -10, vx: -8 - Math.random() * 10, vy: 22 + Math.random() * 20, r: .8 + Math.random() * 1.5 });
  for (const a of ash) { a.x += (a.vx + Math.sin(a.y * .02) * 10) * dt; a.y += a.vy * dt; }
  ash = ash.filter(a => a.y < 920);
  for (const d of dust) d.t += dt;
  dust = dust.filter(d => d.t < 2.4);
}

let lastT = 0;
function draw(ctx, vw, vh, dpr, t) {
  c = ctx;
  const dt = clamp(t - lastT, 0, .1); lastT = t;
  if (t < .05) { smoke = []; ash = []; dust = []; T4.forEach(x => delete x.hit); }
  const darkNow = t >= CUT, tc = t - CUT;
  // the slow push-in, and a shudder on the cut
  const zoom = darkNow ? 1.08 + tc * .006 : 1 + t * .0045;
  const shake = darkNow && tc < .7 ? (1 - tc / .7) * 9 : 0;
  const k = Math.max(vw / 1600, vh / 900) * zoom;
  c.setTransform(dpr * k, 0, 0, dpr * k, dpr * (vw / 2 - 800 * k + (Math.random() - .5) * shake), dpr * (vh / 2 - 450 * k + (Math.random() - .5) * shake) + dpr * (darkNow ? 0 : (1 - ease(clamp(t / 6, 0, 1))) * 40));
  let stacks = null;
  if (darkNow) { dead(t, tc); stacks = [[PEAK[0] - 70, PEAK[1] + 20 - 174], [PEAK[0] - 20, PEAK[1] + 20 - 214], [PEAK[0] + 100, PEAK[1] + 20 - 154]]; }
  else green(t);
  bough(darkNow ? 1 : 0, t);
  // Sprig looks up and around at first, then lowers its head as the words come
  const look = darkNow ? .05 * Math.sin(tc * 8) * Math.max(0, 1 - tc) : Math.sin(t * .5) * .12 * (t < 8 ? 1 : .3);
  const droop = darkNow ? clamp(tc / 2, 0, 1) : clamp((t - 11) / 3, 0, .3);
  sprigBack(470, 806, look, droop, darkNow ? 'rgb(190 170 140/.4)' : 'rgb(255 214 140/.95)', t);
  update(dt, t, stacks);
  // grading: warm vignette, then cold
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const vg = c.createRadialGradient(vw / 2, vh * .45, Math.min(vw, vh) * .35, vw / 2, vh / 2, Math.max(vw, vh) * .75);
  vg.addColorStop(0, 'rgb(0 0 0/0)'); vg.addColorStop(1, darkNow ? 'rgb(8 6 4/.7)' : 'rgb(60 30 0/.35)');
  c.fillStyle = vg; c.fillRect(0, 0, vw, vh);
  if (!darkNow && t > 11) { c.fillStyle = `rgb(20 16 12/${clamp((t - 11) / 3.6, 0, 1) * .3})`; c.fillRect(0, 0, vw, vh); }   // the light starts to go
  // the cut: a beat of black, then the world as it is
  if (darkNow && tc < .9) { c.fillStyle = `rgb(0 0 0/${tc < .35 ? 1 : 1 - (tc - .35) / .55})`; c.fillRect(0, 0, vw, vh); }
  if (!darkNow && t > CUT - .25) { c.fillStyle = `rgb(0 0 0/${(t - (CUT - .25)) / .25})`; c.fillRect(0, 0, vw, vh); }
  // fade in at the start, fade out at the end
  if (t < 2.2) { c.fillStyle = `rgb(0 0 0/${1 - t / 2.2})`; c.fillRect(0, 0, vw, vh); }
  if (t > END - 2) { c.fillStyle = `rgb(0 0 0/${clamp((t - (END - 2)) / 2, 0, 1)})`; c.fillRect(0, 0, vw, vh); }
}

window.SPRIG_CINE = { draw, CUT, END };
})();
