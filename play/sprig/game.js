/*
  Sprig: drawing, input, the rewind. The rules live in sim.js.
*/
(() => {
'use strict';

const { R, MAXV, STEP } = SIM;
const $ = id => document.getElementById(id);
const cv = $('c'), cx0 = cv.getContext('2d');
let cx = cx0;                                   // swapped to a tile's context while painting the still forest
const calmMQ = matchMedia('(prefers-reduced-motion: reduce)');
const calm = { get matches() { return calmMQ.matches || localStorage.getItem('sprig.motion') === 'reduced'; } };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => {                       // two #rrggbb colours
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const c = s => Math.round(lerp(p >> s & 255, q >> s & 255, t));
  return `rgb(${c(16)} ${c(8)} ${c(0)})`;
};
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const world = SIM.buildWorld();
const MAX_SAND = 5, RECHARGE = .5, HISTORY = 12 / STEP;   // rewind refills by itself: empty to full in 10 s

/* ---------- colours ---------- */

const C = {
  rock: '#1b4632', rim: '#24583e', edge: '#11301f', grass: '#3f8f3f', grass2: '#7cc653', blade: '#93d65e',
  body: '#ffae6b', shade: '#ef8550', light: '#ffd3a2', belly: '#fff0d6', cheek: '#ff6f6f', eye: '#2a1a1f',
  sprout: '#7cc653', sprout2: '#4f9e45', moss: '#a8d94a', moss2: '#7fb236', thorn: '#3d1d38', tip: '#ff6f9f',
  cap: '#36b6d9', cap2: '#1f7f99', stem: '#f3e7cf', wood: '#8a5a32', wood2: '#6b4224', ring: '#d9a36a',
  petal: '#ffb3cb', bud: '#ff7fa8', gold: '#ffc93c', dew: '#c8f5ff', sand: '#ffcf6e'
};

/* ---------- decorations, made once ---------- */

const trunkXs = world.trunks.map(t => t[0]);
for (const b of world.bodies) {
  b.blades = []; b.specks = []; b.blooms = []; b.tufts = []; b.cracks = [];
  if (b.mat !== 'ground' || b.kind !== 'static' || b.style === 'stem') continue;
  for (const g of b.segs) {
    const len = Math.sqrt(g.l2), ux = g.ex / len, uy = g.ey / len;
    if (g.ny > -.45) continue;
    for (let d = 0; d < len; d += b.style === 'earth' ? 4 : 8) {
      const x = g.ax + ux * d, y = g.ay + uy * d;
      if (b.style === 'earth') {
        if (x < -700 || x > 3700) continue;
        if (rnd() < .85) b.blades.push([x, y, g.nx, g.ny, 5 + rnd() * 11, (rnd() - .5) * .7, rnd() < .5]);
        if (rnd() < .012) b.blooms.push([x + g.nx * 4, y + g.ny * 4, rnd() < .6 ? '#fff6e0' : '#ffd84a']);
        if (rnd() < .008) b.tufts.push(['fern', x, y + 2, 26 + rnd() * 26]);
        if (rnd() < .05) b.specks.push([x + (rnd() - .5) * 6, y + 4 + rnd() * 8, 2 + rnd() * 2.5, rnd() < .5]);
      } else if (b.style !== 'plank' && rnd() < .3) b.tufts.push(['moss', x, y + 1, 2.5 + rnd() * 3.5]);
    }
  }
  const w = b.maxx - b.minx, h = b.maxy - b.miny;
  if (b.style === 'log' || b.style === 'plank') b.grain = 'x';
  else if (b.style === 'wood' && w > h * 2.5) {                  // leaves at the tip of each branch
    const tx = trunkXs.reduce((a, c) => Math.abs(c - (b.minx + b.maxx) / 2) < Math.abs(a - (b.minx + b.maxx) / 2) ? c : a);
    const tip = Math.abs(b.minx - tx) > Math.abs(b.maxx - tx) ? b.minx : b.maxx, dir = tip === b.minx ? -1 : 1;
    b.leaves = Array.from({ length: 26 }, () => [tip + dir * rnd() * 30 - dir * 10, b.miny + 4 + (rnd() - .45) * 40, 6 + rnd() * 5, rnd() * TAU, rnd()]);
    b.grain = 'x';
  } else if (b.style === 'wood') b.grain = 'y';
  if (b.style === 'rock') for (let i = 0; i < 8; i++) {
    let x = lerp(b.minx + 10, b.maxx - 10, rnd()), y = lerp(b.miny + 30, b.maxy - 40, rnd());
    const c = [[x, y]];
    for (let k = 0; k < 3; k++) { x += (rnd() - .5) * 18; y += 8 + rnd() * 16; c.push([x, y]); }
    b.cracks.push(c);
  }
}
function inPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
  }
  return c;
}
const thornSpikes = world.bodies.filter(b => b.mat === 'thorn').map(b => {
  const out = [];
  for (const g of b.segs) {
    const len = Math.sqrt(g.l2);
    for (let d = 3; d < len; d += 8) out.push([g.ax + g.ex * d / len, g.ay + g.ey * d / len, g.nx, g.ny, 7 + rnd() * 5]);
  }
  return out;
});
// distant trees in three hazy layers, and hills beyond them
const layers = [[.16, '#2c4a5a', '#284354'], [.28, '#213d48', '#1d3640'], [.42, '#18303a', '#152a32'], [.6, '#10232a', '#0d1e24']].map(([f, c1, c2], k) => {
  const trees = [];
  for (let x = -1400; x < 3600; x += 120 + rnd() * 140) trees.push({ x, y: 1250 + rnd() * 500, r: 70 + rnd() * 60 + k * 25, pine: rnd() < .35, tw: 8 + k * 6 + rnd() * 6 });
  return { f, c1, c2, trees };
});
function makeCrown(rad, kind) { return SPRIG_ART.crown(rad, kind || 'oak'); }
const ART = SPRIG_ART;
const BARKV = {}, BARKH = {};
for (const k of ['oak', 'pine', 'beech', 'birch']) { BARKV[k] = cx.createPattern(ART.bark(k), 'repeat'); BARKH[k] = cx.createPattern(ART.bark(k, true), 'repeat'); }
const MOSS = ART.moss();
const RANGES = [ART.mountains('#26364c', 'rgb(255 190 140/.5)', 170, 1), ART.mountains('#1b2a3a', 'rgb(255 190 140/.32)', 120, 2)];
const BANDS = [[.16, '#33505e', '#2b4552', '#6d8a94'], [.28, '#244250', '#1f3844', '#557280'], [.42, '#18323c', '#142a32', '#3d5864'], [.6, '#0f232a', '#0b1b21', '#2a414a']]
  .map(([f, c1, c2, m], k) => ({ f, ...ART.forest(c1, c2, m, k) }));
let PAPER = null, SKY0 = null, SKY1 = null, BG = null;
// a trunk's crooked outline: it wanders, bulges and flares into roots
const trunkEdge = (i, x, w, top, y, side) => {
  const hw = w / 2, t = Math.min(1, Math.max(0, (y - top) / 1400));
  let e = hw * (.78 + .22 * t) * (1 + ART.fbm(y * .006 + i * 17 + side * 3, 3) * .22) + ART.fbm(y * .0015 + i * 5, 2) * w * .35;
  const root = Math.max(0, (y - 2780) / 120); e += hw * 1.3 * root * root;
  return x + side * e;
};
const knots = world.trunks.map(([x, w, top], i) => { const out = []; for (let y = top + 300; y < 2800; y += 520 + (i * 37 + y) % 400) out.push([((y * 7 + i * 13) % 100) / 100 - .5, y, 3 + Math.min(w, 120) * .03, (y + i) % 3 === 0]); return out; });
const crowns = world.trunks.map(tr => makeCrown(tr[3], tr[4]));
// small clumps of leaves growing off trunks, so tall trunks aren't bare poles
const sprigs = Array.from({ length: 5 }, () => makeCrown(70 + rnd() * 30));
const tufts = world.trunks.map(([x, w, top]) => { const out = []; for (let y = top + 380; y < 2600; y += 300 + rnd() * 260) out.push([x + (rnd() < .5 ? -1 : 1) * (w / 2 + 30 + rnd() * 30), y, Math.floor(rnd() * 5)]); return out; });
const BARK = { oak: ['#5e4430', '#47331f', '#271a11'], pine: ['#6a4632', '#4a2e20', '#2a1a12'], beech: ['#7c7a72', '#5c5a52', '#33322e'], birch: ['#e8e2d4', '#c9c2b2', '#7d776b'] };
const flies = Array.from({ length: 34 }, () => ({ x: rnd(), y: rnd(), p: rnd() * TAU, s: .5 + rnd() }));
const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 520 - 600 + rnd() * 200, y: 200 + rnd() * 500, r: 50 + rnd() * 50 }));
const motes = Array.from({ length: 46 }, () => ({ x: rnd(), y: rnd(), r: 1 + rnd() * 2.2, s: .3 + rnd() * .7, p: rnd() * TAU }));

/* ---------- state ---------- */

const prog = { dew: [], cp: 0 };
let s = SIM.newState(world, 0), history = [], sand = MAX_SAND;
let phase = 'menu', rewinding = false, rwAcc = 0, ghost = [], ghostFade = 0, clock = 0, timing = false, deadT = 0;
let time = 0, acc = 0;
const opened = new Set([0]);                 // flowers in bloom
const shroomSq = world.shrooms.map(() => 0);
let parts = [];

// how Sprig looks right now; none of this changes the rules
const look = { blink: 0, nextBlink: 2, dbl: false, lx: 0, ly: 0, idleT: 0, idle: [0, 0], sp: 0, spv: 0, sq: 0, sqv: 0, sqA: 0,
               feet: 0, airT: 0, landT: 0, neck: null, hurt: 0, happy: 0, pvx: 0, pvy: 0, sink: 0, face: 1, cape: [], trail: [], trailT: 0, still: 0, sproutW: null, curled: false, spinA: 0 };

/* ---------- camera ---------- */

let vw = 0, vh = 0, dpr = 1, sc = 1, camX = 500, camY = 3300;
let maxDpr = 2, slowT = 0;
// if this machine can't keep up, draw at a lower resolution rather than stutter
function quality(dt) {
  if (phase !== 'play' || dpr <= 1) return;
  slowT = dt > 1 / 40 ? slowT + dt : Math.max(0, slowT - dt * .5);
  if (slowT > 1.5) { maxDpr = Math.max(1, dpr - .5); slowT = 0; resize(); }
}
function resize() {
  vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, maxDpr);
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  sc = Math.min(vh / 620, vw / 400);
  PAPER = ART.paper(vw, vh); SKY0 = ART.sky(vw, vh, 0); SKY1 = ART.sky(vw, vh, 1);
}
const toScreen = (x, y) => [(x - camX) * sc + vw / 2, (y - camY) * sc + vh / 2];
const worldT = () => cx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (vw / 2 - camX * sc), dpr * (vh / 2 - camY * sc));
const screenT = () => cx.setTransform(dpr, 0, 0, dpr, 0, 0);
function follow(k) {
  const hw = vw / 2 / sc, hh = vh / 2 / sc;
  let tx = s.x, ty = s.y - hh * .18;
  if (phase === 'menu') { tx = s.x - hw * .42; ty = s.y - hh * .28 + Math.sin(time * .2) * 26; }
  if (aim.on) { tx += aim.dx * aim.pow * 140; ty += aim.dy * aim.pow * 140; }
  tx = world.w < hw * 2 ? world.w / 2 : clamp(tx, hw - 120, world.w - hw + 160);
  ty = clamp(ty, world.top + hh, 2990 - hh);
  camX = lerp(camX, tx, k); camY = lerp(camY, ty, k);
}

/* ---------- aiming ---------- */

const aim = { on: false, dx: 0, dy: -1, pow: 0 };
const drag = { down: false, active: false, sx: 0, sy: 0, x: 0, y: 0, id: null };
const kb = { ang: -Math.PI * .38, pow: .6, used: false, l: false, r: false, u: false, d: false };
let rwHeld = false, lastKey = false;

function updateAim(dt) {
  aim.on = false;
  if (!SIM.canLaunch(s) || rewinding || phase !== 'play') return;
  if (drag.down && !drag.active) { drag.active = true; drag.sx = drag.x; drag.sy = drag.y; }
  if (drag.active) {
    const px = drag.sx - drag.x, py = drag.sy - drag.y, len = Math.hypot(px, py), full = clamp(Math.min(vw, vh) * .3, 110, 210);
    if (len > 12) { aim.on = true; aim.dx = px / len; aim.dy = py / len; aim.pow = Math.min(1, len / full); }
    return;
  }
  if (lastKey && kb.used) {
    kb.ang += ((kb.r ? 1 : 0) - (kb.l ? 1 : 0)) * dt * 1.9;
    kb.pow = clamp(kb.pow + ((kb.u ? 1 : 0) - (kb.d ? 1 : 0)) * dt * .7, .15, 1);
    aim.on = true; aim.dx = Math.cos(kb.ang); aim.dy = Math.sin(kb.ang); aim.pow = kb.pow;
  }
}
function fling() {
  if (!aim.on) return;
  const p = Math.max(.12, aim.pow);
  SIM.launch(s, aim.dx * p * MAXV, aim.dy * p * MAXV);
  record(true);
  timing = true; drag.active = false; aim.on = false;
  look.sq = -.22; look.sqA = Math.atan2(aim.dy, aim.dx);
  AU.sfx('launch', { pow: p });
  rings.push({ x: s.x, y: s.y + R - 1, t: 0, life: .45, r: 14 + p * 34, c: powColor(p) });
  dust(s.x, s.y + R, 4 + p * 8);
  $('tip').classList.add('flung');
}

/* ---------- history and rewind ---------- */

function record(force) {
  const b = world.bodies[s.on];
  if (!force && s.mode !== 'air' && !(b && b.kind !== 'static') && history.length && history[history.length - 1].mode === s.mode) return;
  history.push(SIM.snap(s));
  if (history.length > HISTORY) history.shift();
}
function rewind(dt) {
  const can = rwHeld && history.length && sand > .001 && s.mode !== 'won' && phase === 'play';
  if (!can) {
    if (rewinding) { rewinding = false; ghostFade = 1; acc = 0; }
    return false;
  }
  if (!rewinding) { rewinding = true; ghost = []; drag.active = false; }
  rwAcc += dt * 1.6 / STEP;
  while (rwAcc >= 1 && history.length && sand > 0) {
    rwAcc -= 1;
    ghost.push([s.x, s.y]);
    s = SIM.snap(history.pop());
    sand = Math.max(0, sand - STEP);
  }
  if (ghost.length > 600) ghost.splice(0, ghost.length - 600);
  $('dead').hidden = true;
  return true;
}
function respawn() {
  s = SIM.newState(world, prog.cp); history = []; sand = MAX_SAND; rewinding = false;
  $('dead').hidden = true; look.sink = 0; look.hurt = 0;
}

/* ---------- the loop ---------- */

function tick(dt) {
  time += dt;
  storyTick(dt); enterTick(dt); cineTick(dt); loreTick(dt);
  if (phase === 'play' || phase === 'enter') AU.height((SIM.FLOOR - s.y) / (SIM.FLOOR - world.goal.y));
  AU.rewind(rewinding && phase === 'play');
  AU.aim(aim.on && phase === 'play' ? aim.pow : 0);
  AU.roll(phase === 'play' && !rewinding && s.mode === 'air' && s.touch ? Math.hypot(s.vx, s.vy) : 0);
  AU.ride(phase === 'play' && s.mode === 'rest' && world.bodies[s.on]?.kind === 'bird');
  updateAim(dt);
  if (!rewind(dt)) {
    if (phase === 'play') {
      const was = sand; sand = Math.min(MAX_SAND, sand + dt * RECHARGE);
      if (was < MAX_SAND && sand >= MAX_SAND && look.sproutW) AU.sfx('refill');
      if (was < MAX_SAND && sand >= MAX_SAND && look.sproutW) burst(look.sproutW[0], look.sproutW[1], 8, ['#c4f08a', '#fff6c8', '#8be05a'], 70, -20);
    }
    acc += dt;
    while (acc >= STEP) { acc -= STEP; simStep(); }
  }
  if (timing && s.mode !== 'won' && phase === 'play') clock += dt;
  if (s.mode === 'dead') {
    deadT += dt;
    if (deadT > .55 && $('dead').hidden && !rewinding) showDead();
  } else { deadT = 0; if (!$('dead').hidden) $('dead').hidden = true; }
  ghostFade = Math.max(0, ghostFade - dt * 1.6);
  for (let i = 0; i < shroomSq.length; i++) shroomSq[i] *= Math.exp(-dt * 7);
  animate(dt);
  for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter(p => p.t < p.life);
  for (const q of rings) q.t += dt;
  rings = rings.filter(q => q.t < q.life);
  follow(calm.matches ? 1 : 1 - Math.exp(-dt * 5));
  hud();
}

let prevS = null;
function simStep() {
  const ev = [], was = s.mode;
  prevS = { x: s.x, y: s.y };
  SIM.step(world, s, STEP, ev, prog);
  if (s.mode !== 'dead' && s.mode !== 'won' && phase === 'play') record(s.mode !== was);
  for (const e of ev) react(e);
}

function react(e) {
  const k = e.type;
  if (k === 'bump' || k === 'stick' || k === 'shroom' || k === 'lost' || k === 'won') AU.sfx(k, e);
  if (k === 'bump' && e.imp > 760) AU.sfx('bonk');
  if (k === 'land') AU.sfx('land', { st: SIM.surface(world.bodies[s.on] || {}) });
  if (k === 'bump') {
    look.sq = Math.min(.34, e.imp / 1700); look.sqA = Math.atan2(e.ny, e.nx); look.sqv = 0;
    if (e.imp > 520) look.hurt = .45;
    burst(e.x - e.nx * R, e.y - e.ny * R, Math.min(10, e.imp / 70 | 0), [C.blade, C.grass2, '#c9e88a'], 160, 500);
  } else if (k === 'lost') respawn();
  else if (k === 'land') { look.sq = .12; look.sqA = -Math.PI / 2; dust(s.x, s.y + R, 6); }
  else if (k === 'stick') { look.sq = .28; look.sqA = Math.atan2(e.ny, e.nx); burst(e.x - e.nx * R, e.y - e.ny * R, 7, [C.moss, C.moss2], 90, 200); }
  else if (k === 'shroom') { shroomSq[e.i] = 1; look.sq = .3; look.sqA = Math.atan2(e.ny, e.nx); burst(e.x, e.y + 10, 8, ['#e8fbff', C.cap], 180, 300); }
  else if (k === 'dew') { sand = Math.min(MAX_SAND, sand + 1.5); look.happy = 1; burst(e.x, e.y, 14, [C.dew, '#fff', C.sand], 170, 0); }
  else if (k === 'flower') { opened.add(e.i); sand = MAX_SAND; look.happy = 1.4; const f = world.flowers[e.i]; burst(f.x, f.y - 30, 18, [C.petal, '#fff', C.gold], 150, 60); }
  else if (k === 'die') {
    look.hurt = 99;
    if (e.cause === 'water') burst(s.x, s.y, 16, ['#bff3ff', '#7fd6e8', '#fff'], 240, 700);
    else burst(s.x, s.y, 16, [C.body, C.light, C.petal], 220, 500);
  } else if (k === 'won') { look.happy = 99; burst(s.x, s.y, 40, [C.gold, C.petal, '#fff', C.blade], 320, 200); setTimeout(win, 900); }
}
function dust(x, y, n) {                                  // soft puffs that drift up and out
  if (calm.matches) n = Math.min(n, 3);
  for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; parts.push({ x: x + d * (4 + rnd() * 6), y: y - 1, vx: d * (30 + rnd() * 60), vy: -10 - rnd() * 25, g: -12, t: 0, life: .45 + rnd() * .35, r: 1.8 + rnd() * 2.4, c: 'rgb(214 196 160/.55)' }); }
}
function burst(x, y, n, cols, sp, g) {
  if (calm.matches) n = Math.min(n, 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, v = sp * (.35 + rnd() * .65);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .3, g, t: 0, life: .5 + rnd() * .5, r: 2 + rnd() * 3, c: cols[i % cols.length] });
  }
}

/* ---------- Sprig's face and body, moment to moment ---------- */

function animate(dt) {
  const L = look;
  // blinking, sometimes twice
  L.nextBlink -= dt;
  if (L.nextBlink <= 0) { L.blink = .13; L.nextBlink = L.dbl ? .18 : 1.8 + rnd() * 3.4; L.dbl = !L.dbl && rnd() < .25; }
  L.blink = Math.max(0, L.blink - dt);
  // where the eyes point, in world terms
  let tx = 0, ty = 0;
  const sp = Math.hypot(s.vx, s.vy);
  if (aim.on) { tx = aim.dx; ty = aim.dy; }
  else if (rewinding) { tx = -.2; ty = -1; }
  else if (s.mode === 'air' && sp > 60) { tx = s.vx / sp; ty = s.vy / sp; }
  else {
    L.idleT -= dt;
    if (L.idleT <= 0) {
      L.idleT = 1.5 + rnd() * 2.5;
      L.idle = rnd() < .3 ? norm(world.goal.x - s.x, world.goal.y - s.y) : [(rnd() - .5) * 1.6, (rnd() - .6) * .8];
    }
    [tx, ty] = L.idle;
  }
  const va = Math.atan2(Math.sin(L.spinA), Math.cos(L.spinA)) * pose.tuck, ca = Math.cos(-va), sa = Math.sin(-va);
  const lx = tx * ca - ty * sa, ly = tx * sa + ty * ca;
  L.lx = lerp(L.lx, lx, Math.min(1, dt * 12)); L.ly = lerp(L.ly, ly, Math.min(1, dt * 12));
  // squash and stretch
  if (aim.on) { L.sqA = Math.atan2(aim.dy, aim.dx); L.sq = lerp(L.sq, -aim.pow * .2, Math.min(1, dt * 14)); L.sqv = 0; }
  else { L.sqv += (-L.sq * 320 - L.sqv * 13) * dt; L.sq += L.sqv * dt; }
  // sprout on a spring, pushed around by speed changes
  const ax = (s.vx - L.pvx) / Math.max(dt, 1e-3);
  L.pvx = s.vx; L.pvy = s.vy;
  const droop = s.mode === 'dead' ? 1.3 : 0;
  L.spv += (-(L.sp - droop) * 140 - L.spv * 7 - clamp(ax, -6000, 6000) * .004) * dt;
  L.sp += L.spv * dt;
  L.feet = lerp(L.feet, SIM.canLaunch(s) ? 1 : 0, Math.min(1, dt * 14));
  // time in the air, time since landing
  if (s.mode === 'air') { L.airT += dt; L.landT = 0; } else { if (L.airT > .05) L.landT = .001; L.airT = 0; if (L.landT > 0) L.landT += dt; }
  // a hard sideways fling makes Sprig curl into a seed; it uncurls as the spin dies down (no flicker in between)
  if (s.mode !== 'air') L.curled = false; else if (L.airT > .07) L.curled = true;
  if (s.mode === 'air') L.spinA += (Math.abs(s.w) > 2.5 ? s.w : s.vx / (R * 1.4)) * dt; else { L.spinA = Math.atan2(Math.sin(L.spinA), Math.cos(L.spinA)); L.spinA = lerp(L.spinA, 0, Math.min(1, dt * 14)); }
  // ease the body toward this moment's pose
  const goalPose = targetPose(), k = Math.min(1, dt * (s.mode === "air" ? 14 : 18));
  for (const key in goalPose) pose[key] = lerp(pose[key], goalPose[key], k);
  L.hurt = Math.max(0, L.hurt - dt); L.happy = Math.max(0, L.happy - dt);
  if (s.mode === 'dead' && s.cause === 'water') L.sink = Math.min(30, L.sink + dt * 26);
  // which way Sprig faces
  const want = aim.on ? Math.sign(aim.dx) : Math.abs(s.vx) > 30 ? Math.sign(s.vx) : L.face;
  if (want) L.face = want;
  // how long Sprig has been standing about (it sits down, then dozes off)
  if (phase === 'menu') L.still = 9;
  else if (s.mode === 'rest' && !aim.on && !rewinding && phase === 'play' && L.happy <= 0 && !drag.down) L.still += dt; else L.still = 0;
  // the leaf cloak: a short chain hanging from the back of the neck, moved by its own momentum
  const anc = L.neck || [s.x - L.face * 2.6, s.y - 1], N = 6, SEG = 3.9;
  if (L.cape.length !== N || Math.hypot(L.cape[0].x - anc[0], L.cape[0].y - anc[1]) > 80)
    L.cape = Array.from({ length: N }, (_, i) => ({ x: anc[0] - L.face * i, y: anc[1] + i * SEG, px: anc[0] - L.face * i, py: anc[1] + i * SEG }));
  const h = Math.min(dt, 1 / 30), c0 = L.cape[0];
  c0.x = c0.px = anc[0]; c0.y = c0.py = anc[1];
  for (let i = 1; i < N; i++) {
    const p = L.cape[i], vx = (p.x - p.px) * .9, vy = (p.y - p.py) * .9;
    const breeze = calm.matches ? 0 : Math.sin(time * 2.3 + i * .8) * 160;
    p.px = p.x; p.py = p.y;
    p.x += vx + (breeze - L.face * 330) * h * h; p.y += vy + 900 * h * h;
  }
  for (let it = 0; it < 3; it++) for (let i = 1; i < N; i++) {
    const p = L.cape[i], q = L.cape[i - 1], dx = p.x - q.x, dy = p.y - q.y, l = Math.hypot(dx, dy) || 1;
    p.x = q.x + dx / l * SEG; p.y = q.y + dy / l * SEG;
    if (s.mode !== 'air' && p.y > s.y + R - 1.5) p.y = s.y + R - 1.5;   // rests on the ground, doesn't sink into it
  }
  // afterimages behind Sprig whenever it moves: walking, hopping, rolling, flying, riding, rewinding.
  // The faster it goes, the more of them, the longer they last and the brighter they are.
  const mv = L.mx == null ? 0 : Math.hypot(s.x - L.mx, s.y - L.my) / Math.max(dt, 1e-3);
  L.mx = s.x; L.my = s.y;
  L.trailT -= dt;
  if (mv > 55 && mv < 6000 && phase !== 'menu' && !calm.matches && L.trailT <= 0) {
    const k = Math.min(1, mv / 900);
    L.trailT = .07 - k * .03;
    L.trail.push({ x: s.x, y: s.y, a: Math.atan2(Math.sin(L.spinA), Math.cos(L.spinA)) * pose.tuck, f: L.face, T: pose.tuck, t: 0,
      life: .16 + k * .2, al: .14 + k * .16, k, c: rewinding ? '#ffd166' : k > .6 ? '#ffc27a' : '#ffe6bd' });
  }
  for (const q of L.trail) q.t += dt;
  L.trail = L.trail.filter(q => q.t < q.life);
  // winding up: specks of light gather in, coloured by how hard you pull
  if (aim.on && !calm.matches && rnd() < dt * (8 + aim.pow * 40)) {
    const a = rnd() * TAU, r = 34 + rnd() * 14, life = .3 + rnd() * .15;
    parts.push({ x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, vx: -Math.cos(a) * r / life, vy: -Math.sin(a) * r / life, g: 0, t: 0, life, r: 1.2 + rnd() * 1.4, c: powColor(aim.pow) });
  }
}
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/* ---------- painting ---------- */

/* The still forest (trunks, crowns, branches, ground, props) is painted once into tiles and reused.
   Redrawing it every frame was too much for laptop graphics chips. */
const TS = 512, tiles = new Map();
let tileScale = 0, tileBudget = 0;
function paintTile(tx, ty) {
  const k = tileScale, px = Math.ceil(TS * k), c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), keep = cx;
  cx = g; VIEW = [tx * TS - 2, ty * TS - 2, tx * TS + TS + 2, ty * TS + TS + 2];
  g.setTransform(k, 0, 0, k, -tx * TS * k, -ty * TS * k);
  try { staticWorld(); } finally { cx = keep; VIEW = null; }
  return c;
}
function staticWorld() {
  world.trunks.forEach(trunk);
  decor(true);
  for (const w of world.waters) water(w, true);
  world.bodies.filter(b => b.mat === 'ground' && b.kind === 'static' && b.style !== 'stem').forEach(ground);
  thicket();
  decor(false);
}
function drawStatic() {
  const k = sc * Math.min(dpr, 1.5);
  if (k !== tileScale) { tiles.clear(); tileScale = k; }
  const hw = vw / 2 / sc, hh = vh / 2 / sc;
  const x0 = Math.floor((camX - hw) / TS), x1 = Math.floor((camX + hw) / TS), y0 = Math.floor((camY - hh) / TS), y1 = Math.floor((camY + hh) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const key = tx + ',' + ty;
    let c = tiles.get(key);
    if (!c) { c = paintTile(tx, ty); tiles.set(key, c); }
    c.used = time;
    cx.drawImage(c, tx * TS, ty * TS, TS + .5 / sc, TS + .5 / sc);
  }
  // paint one tile ahead per frame, in the direction of travel, so new ground is ready before it's seen
  tileBudget = 1;
  const ax = Math.floor((camX + Math.sign(s.vx) * (hw + TS * .5)) / TS), ay = Math.floor((camY + Math.sign(s.vy || -1) * (hh + TS * .5)) / TS);
  for (const [tx, ty] of [[ax, ay], [x0 - 1, ay], [x1 + 1, ay], [ax, y0 - 1], [ax, y1 + 1]]) {
    if (tileBudget <= 0) break;
    const key = tx + ',' + ty; if (tiles.has(key)) continue;
    tiles.set(key, paintTile(tx, ty)); tiles.get(key).used = time; tileBudget--;
  }
  if (tiles.size > 48) {                      // forget the tiles furthest in the past
    const old = [...tiles].sort((a, b) => a[1].used - b[1].used).slice(0, tiles.size - 40);
    for (const [key] of old) tiles.delete(key);
  }
}
function paperOver() {                                   // everything sits on watercolour paper
  cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = .9; cx.drawImage(PAPER, 0, 0, vw, vh);
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
}
function paint() {
  if (phase === 'cine' && cineT >= 0) { SPRIG_CINE.draw(cx, vw, vh, dpr, cineT); return; }
  if (phase === 'end' && afterCine) { SPRIG_CINE.draw(cx, vw, vh, dpr, SPRIG_CINE.CUT + 6 + (time % 60) * .001); cx.fillStyle = 'rgb(0 0 0/.5)'; cx.fillRect(0, 0, vw, vh); return; }
  window.camYreal = camY;
  screenT();
  // the soft background is painted at half size and scaled up: it's watercolour, nobody can tell, and it's far cheaper
  const bw = Math.ceil(vw / 2), bh = Math.ceil(vh / 2);
  if (!BG || BG.width !== bw || BG.height !== bh) { BG = document.createElement('canvas'); BG.width = bw; BG.height = bh; }
  const keep = cx; cx = BG.getContext('2d'); cx.setTransform(.5, 0, 0, .5, 0, 0);
  try { backdrop(); } finally { cx = keep; }
  cx.drawImage(BG, 0, 0, vw, vh);
  worldT();
  drawStatic();
  world.shrooms.forEach(shroom);
  world.logs.forEach(log);
  birds();
  world.bodies.filter(b => b.mat === 'moss').forEach(moss);
  world.bodies.filter(b => b.mat === 'thorn').forEach((b, i) => thorns(b, thornSpikes[i]));
  world.flowers.forEach(flower);
  goal();
  world.dews.forEach((d, i) => { if (!prog.dew[i]) dew(d); });
  drawRings();
  trail();
  sprig();
  for (const w of world.waters) water(w, false);
  for (const q of parts) { cx.globalAlpha = 1 - q.t / q.life; disc(q.x, q.y, q.r, q.c); }
  cx.globalAlpha = 1;
  screenT();
  paperOver();
  if (rewinding) sepia();
  if (phase === 'cine') { cx.fillStyle = `rgb(0 0 0/${clamp(1 + cineT / 1.2, 0, 1)})`; cx.fillRect(0, 0, vw, vh); }
}

const disc = (x, y, r, c) => { cx.fillStyle = c; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill(); };
const oval = (x, y, rx, ry, c, rot = 0) => { cx.fillStyle = c; cx.beginPath(); cx.ellipse(x, y, rx, ry, rot, 0, TAU); cx.fill(); };
const path = pts => { cx.beginPath(); pts.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.closePath(); };
const stroke = (c, w) => { cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.stroke(); };
let VIEW = null;                                 // the box being painted, when it isn't the screen
const visible = (x0, y0, x1, y1) => {
  if (VIEW) return x1 > VIEW[0] && x0 < VIEW[2] && y1 > VIEW[1] && y0 < VIEW[3];
  const hw = vw / 2 / sc + 60, hh = vh / 2 / sc + 60;
  return x1 > camX - hw && x0 < camX + hw && y1 > camY - hh && y0 < camY + hh;
};

function backdrop() {
  // the background moves as if the climb were shorter, so the forest and hills stay in view most of the way up
  const camY = 2900 - (2900 - window.camYreal) * 2600 / (2900 - world.top);
  const lift = clamp((2900 - camY) / 2600, 0, 1);          // 0 on the forest floor, 1 at the top
  // the painted dusk sky, warming as you climb
  cx.drawImage(SKY0, 0, 0, vw, vh);
  if (lift > .01) { cx.globalAlpha = lift; cx.drawImage(SKY1, 0, 0, vw, vh); cx.globalAlpha = 1; }
  // a few early stars
  for (let i = 0; i < 30; i++) { const x = (i * 197.3) % vw, y = (i * 83.7) % (vh * .4); cx.globalAlpha = (.2 + .2 * Math.sin(time * 1.5 + i)) * (1 - lift * .6); disc(x, y, i % 5 ? .8 : 1.3, '#dfe9ff'); }
  cx.globalAlpha = 1;
  // far mountain ranges, then bands of forest, each a repeating painting slid past at its own pace
  const tileRow = (img, x0, y, w, h) => { for (let x = ((x0 % w) + w) % w - w; x < vw; x += w) cx.drawImage(img, x, y, w + 1, h); };
  RANGES.forEach((M, i) => {
    const f = [.06, .1][i], base = [1150, 1400][i];
    const y0 = vh / 2 + (base - camY) * sc * f, k = sc * .6;          // heights shrink like before
    const w = ART.TILE * sc, h = M.H / M.RES * k;
    tileRow(M.c, -camX * f * 3 * sc, y0 - h + 20 / M.RES * k, w, h);
    const yb = y0 + 20 / M.RES * k; if (yb < vh) { cx.fillStyle = i ? '#1b2a3a' : '#26364c'; cx.fillRect(0, yb - 1, vw, vh - yb + 1); }
  });
  for (const B of BANDS) {
    const k = sc * B.f, w = ART.TILE * k * 1.4, y = vh / 2 + (B.top - camY) * k, h = (B.bot - B.top) * k;
    if (y > vh) continue;
    tileRow(B.c, vw / 2 - camX * k * 1.4, y, w, h);
    if (y + h < vh) { cx.fillStyle = B.under; cx.fillRect(0, y + h - 1, vw, vh - y - h + 1); }
  }
  // a small flock, far off
  const bt = (time % 40) / 14;
  if (bt < 1 && !calm.matches) for (let i = 0; i < 5; i++) {
    const x = -40 + bt * (vw + 80) + i * 18 - (i % 2) * 10, y = vh * .22 + i * 7 + Math.sin(time * 3 + i) * 3, f = Math.sin(time * 12 + i) * 3;
    cx.beginPath(); cx.moveTo(x - 6, y - f); cx.lineTo(x, y); cx.lineTo(x + 6, y - f); stroke('#0f1a26', 1.6);
  }
  // fireflies and drifting seeds
  for (const m of flies) {
    const x = ((m.x * vw + Math.sin(time * .5 * m.s + m.p) * 40 - camX * .5) % vw + vw) % vw;
    const y = ((m.y * vh + Math.cos(time * .4 * m.s + m.p) * 30 - camY * .45) % vh + vh) % vh;
    const glow = .35 + .65 * Math.max(0, Math.sin(time * 1.7 * m.s + m.p));
    cx.globalAlpha = glow * .25; disc(x, y, 6, '#ffd98a'); cx.globalAlpha = glow; disc(x, y, 1.6, '#fff0b8');
  }
  cx.globalAlpha = 1;
}

function trunk([x, w, top, , kind], i) {
  const bot = 2900, cr = crowns[i];
  if (!visible(x - cr.size / 2 - w, top - cr.size / 2, x + cr.size / 2 + w, bot)) return;
const hh = vh / 2 / sc + 60, y0 = Math.max(top, VIEW ? VIEW[1] - 30 : camY - hh), y1 = Math.min(bot + 6, VIEW ? VIEW[3] + 30 : camY + hh);
  if (y1 > y0) {
    // the crooked outline of the visible stretch
    const st = 22, L = [], Rr = [];
    for (let y = y0; ; y = Math.min(y1, y + st)) { L.push([trunkEdge(i, x, w, top, y, -1), y]); Rr.push([trunkEdge(i, x, w, top, y, 1), y]); if (y >= y1) break; }
    const outline = () => { cx.beginPath(); L.forEach(([px, py], k) => k ? cx.lineTo(px, py) : cx.moveTo(px, py)); for (let k = Rr.length - 1; k >= 0; k--) cx.lineTo(Rr[k][0], Rr[k][1]); cx.closePath(); };
    outline();
    const pat = BARKV[kind] || BARKV.oak, ps = clamp(w / 150, .45, 1.5);
    pat.setTransform(new DOMMatrix().translate(x - 80 * ps, i * 97).scale(ps));
    cx.fillStyle = pat; cx.fill();
    // round it: shadow on the side away from the low sun, a warm rim on the side toward it
    const g = cx.createLinearGradient(x - w * .6, 0, x + w * .6, 0);
    g.addColorStop(0, 'rgb(4 6 10/.72)'); g.addColorStop(.45, 'rgb(4 6 10/.18)'); g.addColorStop(.8, 'rgb(255 170 110/.04)'); g.addColorStop(1, 'rgb(255 190 130/.2)');
    cx.fillStyle = g; cx.fill();
    // the deeper the forest, the darker the bark
    cx.beginPath(); L.forEach(([px, py], k) => k ? cx.lineTo(px, py) : cx.moveTo(px, py)); stroke('rgb(8 6 6/.75)', 2.5);
    cx.beginPath(); Rr.forEach(([px, py], k) => k ? cx.lineTo(px - 1, py) : cx.moveTo(px - 1, py)); stroke('rgb(255 196 140/.32)', 1.6);
    // knots and burls, with moss gathered on their upper side
    for (const [o, ky, kr, mossy] of knots[i]) if (ky > y0 - 20 && ky < y1 + 20) {
      const kx = x + o * w * .7;
      oval(kx, ky, kr * 1.1, kr * 1.6, 'rgb(14 9 6/.7)'); cx.beginPath(); cx.ellipse(kx, ky, kr * 1.8, kr * 2.4, 0, 0, TAU); stroke('rgb(14 9 6/.3)', 1.2);
      oval(kx + kr * .4, ky - kr * .6, kr * .5, kr * .8, 'rgb(255 200 150/.12)');
      if (mossy) cx.drawImage(MOSS, kx - kr * 3, ky - kr * 3.6, kr * 6, kr * 3);
    }
  }
  for (const [tx, ty, k] of tufts[i]) if (ty > top + 100 && visible(tx - 120, ty - 120, tx + 120, ty + 120)) {
    const sp = sprigs[k]; cx.beginPath(); cx.moveTo(x, ty + 30); cx.quadraticCurveTo((x + tx) / 2, ty + 20, tx, ty); stroke('#2a1c13', 7);
    cx.drawImage(sp.c, tx - sp.size / 2, ty - sp.size / 2, sp.size, sp.size);
  }
  cx.drawImage(cr.c, x - cr.size / 2, top - cr.size * .42, cr.size, cr.size);
}

const TOP = { plank: '#c49164', rung: '#c49164', wood: '#8a603c', log: '#8a603c', fungus: '#f3d9a8', leafpad: '#8fd06a', nest: '#9c7a50', crate: '#d0a06a', basket: '#d9b06e' };
function ground(b) {
  if (!visible(b.minx - 40, b.miny - 40, b.maxx + 40, b.maxy + 20)) return;
  const st = b.style;
  path(b.pts);
  if (st !== 'earth') { stroke('rgb(6 8 4/.6)', 8); path(b.pts); }       // a dark halo, so platforms stand off the leaves behind
  if (st === 'earth') {
    const g = cx.createLinearGradient(0, 2870, 0, 3060); g.addColorStop(0, '#3a291b'); g.addColorStop(1, '#170f09');
    cx.fillStyle = g; cx.fill();
    // a worn path coming in from the left
    cx.save(); cx.clip();
    const pg = cx.createLinearGradient(-400, 0, 380, 0); pg.addColorStop(0, 'rgb(170 130 85/.85)'); pg.addColorStop(1, 'rgb(170 130 85/0)');
    cx.fillStyle = pg; cx.fillRect(-1500, 2876, 1880, 16);
    for (const [x, y, r, a] of b.specks) if (visible(x, y, x, y)) disc(x, y, r, a ? '#6b5038' : '#2e2016');
    cx.restore();
  } else if (st === 'rock') {
    const g = cx.createLinearGradient(b.minx, 0, b.maxx, 0); g.addColorStop(0, '#858b77'); g.addColorStop(1, '#4b5145');
    cx.fillStyle = g; cx.fill();
    cx.save(); cx.clip();
    for (const c of b.cracks) { cx.beginPath(); c.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); stroke('#4a5044', 1.6); }
    for (let y = b.miny; y < b.maxy; y += 46) { cx.beginPath(); cx.moveTo(b.minx, y + 10); cx.lineTo(b.maxx, y); stroke('rgb(60 66 56/.4)', 1.4); }
    cx.restore();
    path(b.pts); stroke('#3d4238', 2);
  } else if (st === 'fungus') {
    const g = cx.createLinearGradient(0, b.miny, 0, b.maxy); g.addColorStop(0, '#e9c48a'); g.addColorStop(.4, '#c98a4c'); g.addColorStop(1, '#7a4a28');
    cx.fillStyle = g; cx.fill();
    cx.save(); cx.clip(); for (let x = b.minx; x < b.maxx; x += 5) { cx.beginPath(); cx.moveTo(x, b.maxy); cx.lineTo(x + 3, b.miny + 12); stroke('rgb(90 50 25/.35)', 1); }
    for (const k of [.35, .6]) { cx.beginPath(); cx.ellipse((b.minx + b.maxx) / 2, b.miny + 2, (b.maxx - b.minx) * k, 6 * k + 2, 0, 0, Math.PI); stroke('rgb(255 235 190/.5)', 1.4); }
    cx.restore(); path(b.pts); stroke('#5e3518', 2);
  } else if (st === 'leafpad') {
    cx.fillStyle = '#4f9a3a'; cx.fill(); path(b.pts); stroke('#2a5a20', 2);
    const mx = (b.minx + b.maxx) / 2, my = (b.miny + b.maxy) / 2;
    cx.beginPath(); cx.moveTo(b.minx + 6, my); cx.lineTo(b.maxx - 6, my); stroke('#a7e07a', 1.6);
    for (let x = b.minx + 18; x < b.maxx - 12; x += 16) { cx.beginPath(); cx.moveTo(x, my); cx.lineTo(x + 9, b.miny + 3); cx.moveTo(x, my); cx.lineTo(x + 9, b.maxy - 3); stroke('rgb(167 224 122/.6)', 1); }
    void mx;
  } else if (st === 'nest') {
    cx.fillStyle = '#5a3e25'; cx.fill();
    cx.save(); cx.clip(); for (let k = 0; k < 22; k++) { const x = b.minx + (k * 37 % 66); cx.beginPath(); cx.moveTo(x - 8, b.miny + (k % 4) * 5); cx.lineTo(x + 14, b.miny + (k % 4) * 5 + 5); stroke(k % 2 ? '#8a6a44' : '#6b4a2e', 1.8); } cx.restore();
    const mx = (b.minx + b.maxx) / 2;
    for (const [ex, c] of [[-14, '#a9d6dc'], [14, '#b3dde2']]) oval(mx + ex, b.miny - 3, 4.5, 5.5, c);
  } else if (st === 'crate' || st === 'basket') {
    cx.fillStyle = st === 'crate' ? '#a77447' : '#b58a4e'; cx.fill();
    cx.save(); cx.clip();
    if (st === 'crate') { cx.beginPath(); cx.moveTo(b.minx, b.miny); cx.lineTo(b.maxx, b.maxy); cx.moveTo(b.maxx, b.miny); cx.lineTo(b.minx, b.maxy); stroke('#7a5333', 5); }
    else for (let y = b.miny + 4; y < b.maxy; y += 6) { cx.beginPath(); cx.moveTo(b.minx, y); cx.lineTo(b.maxx, y); stroke('#7d5a30', 1.6); }
    cx.restore(); path(b.pts); stroke('#4e3220', 2.5);
  } else if (st === 'stump') {
    cx.fillStyle = '#4a3221'; cx.fill();
    cx.save(); cx.clip(); for (let x = b.minx + 6; x < b.maxx; x += 8) { cx.beginPath(); cx.moveTo(x, b.miny); cx.lineTo(x, b.maxy); stroke('rgb(30 20 12/.5)', 2); } cx.restore();
    const mx = (b.minx + b.maxx) / 2; oval(mx, b.miny + 2, (b.maxx - b.minx) / 2, 7, '#c79a62'); for (const k of [.7, .45, .2]) { cx.beginPath(); cx.ellipse(mx, b.miny + 2, (b.maxx - b.minx) / 2 * k, 7 * k, 0, 0, TAU); stroke('#9a6c3e', 1.2); }
  } else {
    const pl = st === 'plank' || st === 'rung';
    if (pl) { cx.fillStyle = '#9c6e45'; cx.fill(); }
    else { const pat = BARKH.oak; pat.setTransform(new DOMMatrix().translate(0, b.miny).scale(.55)); cx.fillStyle = pat; cx.fill(); }
    cx.save(); cx.clip();
    if (!pl) { const ug = cx.createLinearGradient(0, b.miny, 0, b.maxy); ug.addColorStop(0, 'rgb(255 200 140/.12)'); ug.addColorStop(.45, 'rgb(5 6 8/0)'); ug.addColorStop(1, 'rgb(5 6 8/.7)'); cx.fillStyle = ug; cx.fillRect(b.minx, b.miny, b.maxx - b.minx, b.maxy - b.miny); }
    stroke(pl ? '#7a5333' : 'rgb(20 13 8/.8)', pl ? 4 : 5);
    if (!pl) {} else if (b.grain === 'x') for (let y = b.miny + 4; y < b.maxy; y += 5) { cx.beginPath(); cx.moveTo(b.minx, y); for (let x = b.minx; x < b.maxx; x += 30) cx.lineTo(x, y + Math.sin(x * .05 + y) * 1.4); stroke('rgb(40 26 16/.45)', 1.2); }
    else for (let x = b.minx + 6; x < b.maxx; x += 7) { cx.beginPath(); cx.moveTo(x, b.miny); cx.lineTo(x + Math.sin(x) * 3, b.maxy); stroke('rgb(40 26 16/.45)', 1.4); }
    cx.restore();
    path(b.pts); stroke(pl ? '#4e3220' : '#24170e', 2);
    if (pl) for (const x of [b.minx + 6, b.maxx - 6]) disc(x, (b.miny + b.maxy) / 2, 1.6, '#2b1d12');
  }
  // the lit top: grass on earth, moss on rock, pale bark on wood
  for (const g of b.segs) if (g.ny < -.45 && visible(g.minx, g.miny, g.maxx, g.maxy)) {
    const k = st === 'earth' ? -6 : st === 'rock' ? -3.5 : -1.75;
    cx.beginPath(); cx.moveTo(g.ax + g.nx * k, g.ay + g.ny * k); cx.lineTo(g.bx + g.nx * k, g.by + g.ny * k);
    if (st === 'earth') stroke('#2d5a24', 12); else if (st === 'rock') stroke('#4c7a2c', 7); else stroke(TOP[st] || '#a8794c', 3.5);
  }
  // everything you can stand on gets a bright warm edge of light, so it reads as solid
  if (st !== 'earth') for (const g of b.segs) if (g.ny < -.6 && visible(g.minx, g.miny, g.maxx, g.maxy)) {
    cx.beginPath(); cx.moveTo(g.ax, g.ay - 1); cx.lineTo(g.bx, g.by - 1); stroke('rgb(255 214 140/.22)', 7);
    cx.beginPath(); cx.moveTo(g.ax, g.ay - .5); cx.lineTo(g.bx, g.by - .5); stroke('rgb(255 236 190/.95)', 2.2);
  }
  if (st === 'earth' || st === 'rock') for (const g of b.segs) if (g.ny < -.45 && visible(g.minx, g.miny, g.maxx, g.maxy)) {
    cx.beginPath(); cx.moveTo(g.ax - g.nx * 1.5, g.ay - g.ny * 1.5); cx.lineTo(g.bx - g.nx * 1.5, g.by - g.ny * 1.5); stroke(st === 'earth' ? '#4f8434' : '#6b9a40', 3);
  }
  for (const [x, y, nx, ny, h, lean, light] of b.blades) {
    if (!visible(x, y, x, y)) continue;
    const sw = calm.matches ? 0 : Math.sin(time * 2 + x * .05) * 1.6, tx = -ny, ty = nx;
    cx.fillStyle = light ? '#5f9441' : '#3f7330';
    cx.beginPath(); cx.moveTo(x - tx * 2.2, y - ty * 2.2); cx.lineTo(x + nx * h + tx * (lean * h + sw), y + ny * h + ty * (lean * h + sw)); cx.lineTo(x + tx * 2.2, y + ty * 2.2); cx.fill();
  }
  for (const [kind, x, y, n] of b.tufts) {
    if (!visible(x - 40, y - 60, x + 40, y)) continue;
    if (kind === 'moss') { disc(x, y, n, '#4f7a2f'); disc(x - n * .3, y - n * .3, n * .5, '#6f9a45'); continue; }
    const sw = calm.matches ? 0 : Math.sin(time * 1.5 + x) * .05;
    for (let i = -3; i <= 3; i++) {                          // a fern
      const a = -Math.PI / 2 + i * .32 + sw, ex = x + Math.cos(a) * n, ey = y + Math.sin(a) * n * .8;
      cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + Math.cos(a) * n * .6, y + Math.sin(a) * n * .9, ex, ey); stroke('#2f5e27', 2);
      for (let k = .3; k < 1; k += .14) { const px = lerp(x, ex, k), py = lerp(y, ey, k) - 1; oval(px, py, 4 * (1.1 - k), 1.6, k > .6 ? '#4f8434' : '#386b2d', a + 1.2); }
    }
  }
  for (const [x, y, c] of b.blooms) if (visible(x, y, x, y)) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; disc(x + Math.cos(a) * 3, y - 4 + Math.sin(a) * 3, 2.4, c); }
    disc(x, y - 4, 1.8, c === '#ffd84a' ? '#e0663a' : '#ffd84a');
  }
  if (b.leaves) for (const [x, y, rr, a, tone] of b.leaves) {
    const sw = calm.matches ? 0 : Math.sin(time * 1.8 + a) * .12;
    oval(x, y, rr, rr * .5, tone > .75 ? '#5a9442' : tone > .4 ? '#3f7432' : tone > .15 ? '#2d5a27' : '#20441e', a + sw);
  }
}

function decor(back) {
  for (const d of world.decor) {
    const [kind, x, y] = d;
    if (kind === 'rope') { const top = d[3]; if (back && visible(x - 40, top, x + 40, y)) { for (const o of [-24, 24]) { cx.beginPath(); cx.moveTo(x + o * .2, top); cx.lineTo(x + o, y + 2); stroke('#c8b48a', 2); } } continue; }
    if (kind === 'stalk') { if (back && visible(Math.min(x, d[3]) - 20, y - 20, Math.max(x, d[3]) + 20, y + 20)) { cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo((x + d[3]) / 2, y + 10, d[3], d[4]); stroke('#3f7a2a', 5); } continue; }
    if (kind === 'house') { const [, tx, fy, x0, x1] = d; if (back && visible(x0, fy - 160, x1, fy)) {
      cx.fillStyle = '#6b4a2e'; cx.fillRect(x0 + 30, fy - 110, x1 - x0 - 60, 110);
      for (let px = x0 + 30; px < x1 - 30; px += 18) { cx.beginPath(); cx.moveTo(px, fy - 110); cx.lineTo(px, fy); stroke('#553a24', 1.5); }
      cx.beginPath(); cx.moveTo(x0 + 10, fy - 104); cx.lineTo((x0 + x1) / 2, fy - 170); cx.lineTo(x1 - 10, fy - 104); cx.closePath(); cx.fillStyle = '#4a2e1d'; cx.fill();
      cx.fillStyle = '#1c130c'; cx.fillRect((x0 + x1) / 2 - 18, fy - 70, 36, 70); cx.fillStyle = 'rgb(255 210 140/.55)'; cx.fillRect(x0 + 50, fy - 90, 26, 22); void tx;
    } continue; }
    if (kind === 'rails') { if (!back && visible(x, d[3] - 30, d[2], d[3])) { const x1 = d[2], fy = d[3];
      for (let px = x + 6; px <= x1 - 4; px += 55) { cx.fillStyle = '#7a5333'; cx.fillRect(px - 3, fy - 26, 6, 26); }
      cx.beginPath(); cx.moveTo(x + 4, fy - 24); cx.lineTo(x1 - 4, fy - 24); stroke('#8a6040', 5); } continue; }
    if (!visible(x - 200, y - 80, x + 200, y + 260)) continue;
    if (back && kind === 'swing') {                         // a swing from the oak
      const len = d[3], a = calm.matches ? 0 : Math.sin(time * 1.3) * .08, sx = x + Math.sin(a) * len, sy = y + Math.cos(a) * len;
      for (const o of [-20, 20]) { cx.beginPath(); cx.moveTo(x + o, y); cx.lineTo(sx + o, sy); stroke('#c8b48a', 2); }
      cx.save(); cx.translate(sx, sy); cx.rotate(a); cx.fillStyle = '#8a5d38'; cx.fillRect(-26, -3, 52, 8); cx.restore();
    } else if (!back && kind === 'nest') {
      oval(x, y - 6, 24, 9, '#5a3e25');
      for (let k = 0; k < 7; k++) { cx.beginPath(); cx.moveTo(x - 24 + k * 6, y - 12); cx.lineTo(x - 16 + k * 6, y - 2); stroke('#7a5a3a', 1.6); }
      for (const [ex, c] of [[-8, '#a9d6dc'], [1, '#9ccbd2'], [9, '#b3dde2']]) oval(x + ex, y - 13, 5, 6.5, c);
      oval(x, y - 8, 22, 5, '#6b4a2e');
    } else if (back && kind === 'birdhouse') {
      cx.fillStyle = '#9c5a37'; cx.fillRect(x - 16, y - 22, 32, 32);
      cx.beginPath(); cx.moveTo(x - 22, y - 20); cx.lineTo(x, y - 40); cx.lineTo(x + 22, y - 20); cx.closePath(); cx.fillStyle = '#5a2e1d'; cx.fill();
      disc(x, y - 7, 6, '#1a110b'); cx.fillStyle = '#5a2e1d'; cx.fillRect(x - 2, y + 2, 4, 9);
    } else if (!back && kind === 'rails') {                 // the treehouse railing, low enough to jump over
      const x1 = d[2], fy = d[3];
      for (let px = x + 6; px <= x1 - 4; px += 55) { cx.fillStyle = '#7a5333'; cx.fillRect(px - 3, fy - 26, 6, 26); }
      cx.beginPath(); cx.moveTo(x + 4, fy - 24); cx.lineTo(x1 - 4, fy - 24); stroke('#8a6040', 5);
    } else if (back && kind === 'twig') {
      const dir = d[3];
      cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + dir * 14, y - 22, x + dir * 30, y - 44); stroke('#3c291a', 4);
      for (let k = 0; k < 7; k++) oval(x + dir * (22 + Math.sin(k * 2) * 10), y - 40 - Math.cos(k * 1.7) * 10, 6, 3, k % 2 ? '#3f7432' : '#2d5a27', k);
    }
  }
  if (back) return;
  for (const [x0, y0, x1, y1, sag] of world.bridges) {     // rope rails and the posts at each end
    for (const p of [[x0, y0], [x1, y1]]) { cx.fillStyle = '#5a3e25'; cx.fillRect(p[0] - 4, p[1] - 44, 8, 50); }
    cx.beginPath();
    for (let k = 0; k <= 20; k++) { const q = k / 20; cx.lineTo(x0 + (x1 - x0) * q, y0 - 40 + (y1 - y0) * q + sag * .8 * Math.sin(Math.PI * q)); }
    stroke('#c8b48a', 2.4);
    for (let k = 1; k < 12; k++) { const q = k / 12, x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q; cx.beginPath(); cx.moveTo(x, y - 40 + sag * .8 * Math.sin(Math.PI * q)); cx.lineTo(x, y - 4 + sag * Math.sin(Math.PI * q)); stroke('rgb(200 180 138/.7)', 1.2); }
  }
}

function thicket() {                                          // the end of the clearing on the right
  if (!visible(3200, 2300, 3800, 2900)) return;
  const bush = [[3260, 2860, 90, '#1f421d'], [3370, 2830, 120, '#26502a'], [3240, 2780, 70, '#2d5a27'], [3480, 2800, 140, '#1f421d'], [3340, 2720, 80, '#3a6e2e'], [3430, 2650, 90, '#2c5826'], [3600, 2760, 120, '#24491f']];
  for (const [x, y, rr, c] of bush) disc(x, y, rr, c);
  for (const [x, y, rr, c] of bush) disc(x - rr * .25, y - rr * .3, rr * .45, 'rgb(120 180 90/.14)');
}

function moss(b) {
  if (!visible(b.minx, b.miny, b.maxx, b.maxy)) return;
  path(b.pts); cx.fillStyle = C.moss; cx.fill();
  for (const g of b.segs) {
    const len = Math.sqrt(g.l2);
    for (let d = 0; d < len; d += 6) disc(g.ax + g.ex * d / len, g.ay + g.ey * d / len, 4 + Math.sin(d * 1.7 + g.ax) * 1.5, C.moss);
  }
  cx.save(); path(b.pts); cx.clip();
  for (let y = b.miny; y < b.maxy; y += 7) for (let x = b.minx + (y % 14 ? 0 : 3); x < b.maxx; x += 7) disc(x, y, 1.4, C.moss2);
  cx.restore();
  // little beads of stickiness
  for (let i = 0; i < 6; i++) {
    const g = b.segs[(i * 7) % b.segs.length], tw = .5 + .5 * Math.sin(time * 3 + i * 2);
    disc(g.ax + g.nx * 3, g.ay + g.ny * 3, 1.6 + tw, `rgb(240 255 200/${.5 + tw * .4})`);
  }
}

function thorns(b, spikes) {
  if (!visible(b.minx - 20, b.miny - 20, b.maxx + 20, b.maxy + 20)) return;
  for (const [x, y, nx, ny, l] of spikes) {
    const tx = -ny * 3.6, ty = nx * 3.6;
    cx.fillStyle = C.thorn; cx.beginPath(); cx.moveTo(x - tx, y - ty); cx.lineTo(x + nx * l, y + ny * l); cx.lineTo(x + tx, y + ty); cx.fill();
    disc(x + nx * (l - 1.5), y + ny * (l - 1.5), 1.6, C.tip);
  }
  path(b.pts); cx.fillStyle = C.thorn; cx.fill(); stroke('#2a1126', 2);
  for (const g of b.segs.filter((_, i) => i % 3 === 0)) oval((g.ax + g.bx) / 2 - g.nx * 3, (g.ay + g.by) / 2 - g.ny * 3, 4, 2, '#6a2d55', Math.atan2(g.ey, g.ex));
}

function shroom(m, i) {
  if (!visible(m.x - 60, m.cy - 60, m.x + 60, m.base)) return;
  const q = shroomSq[i], squash = 1 - q * .3 * Math.cos(time * 30 * (1 - q * .2));
  cx.beginPath(); cx.moveTo(m.x - 8, m.base); cx.quadraticCurveTo(m.x - 12, (m.cy + m.base) / 2, m.x - 7, m.cy); cx.lineTo(m.x + 7, m.cy);
  cx.quadraticCurveTo(m.x + 4, (m.cy + m.base) / 2, m.x + 9, m.base); cx.fillStyle = C.stem; cx.fill();
  cx.save(); cx.translate(m.x, m.cy); cx.rotate(m.ang); cx.scale(1 + (1 - squash) * .5, squash);
  oval(0, 2, m.r, 7, C.cap2);
  cx.beginPath(); cx.ellipse(0, 0, m.r, m.r * .9, 0, Math.PI, 0); cx.closePath(); cx.fillStyle = C.cap; cx.fill();
  cx.save(); cx.clip(); oval(-m.r * .3, -m.r * .45, m.r * .55, m.r * .25, 'rgb(255 255 255/.25)', -.3); cx.restore();
  for (const [a, b, r] of [[-.45, -.45, .16], [.5, -.25, .14]]) disc(a * m.r, b * m.r, r * m.r, '#effbff');
  const bob = calm.matches ? 0 : Math.sin(time * 4 + i) * 2;           // a bold arrow: this way up
  for (const k of [0, 1]) { const y = -m.r * .3 - k * 9 - bob; cx.beginPath(); cx.moveTo(-7, y + 5); cx.lineTo(0, y - 2); cx.lineTo(7, y + 5); stroke(k ? 'rgb(255 255 255/.6)' : '#fff', 3.2); }
  cx.restore();
  const d = Math.hypot(s.x - m.x, s.y - m.cy);
  if (d < 700 && phase === 'play') {                         // where it will throw you
    let x = m.x + m.dx * (m.r + R), y = m.cy + m.dy * (m.r + R), vx = m.dx * m.pow, vy = m.dy * m.pow;
    const fade = clamp((700 - d) / 250, 0, 1);
    for (let k = 0; k < 30; k++) { for (let j = 0; j < 4; j++) { x += vx / 120; y += vy / 120; vy += SIM.G / 120; } if (k < 1) continue; cx.globalAlpha = fade * (.9 - k * .022); disc(x, y, 4.6, 'rgb(40 20 10/.55)'); disc(x, y, 3.2, '#bfeaff'); }
    cx.globalAlpha = 1;
  }
}

function birds() {
  // great dark birds of the deep wood: smoky shapes you can ride, an ember for an eye
  for (const b of world.birds) {
    const p = SIM.birdAt(b, s.t), q = SIM.birdAt(b, s.t - .05), dir = p.x >= q.x ? 1 : -1;
    if (!visible(p.x - 110, p.y - 90, p.x + 110, p.y + 70)) continue;
    const ph = time * 5.5 + b.bird * 2, flap = calm.matches ? .3 : Math.sin(ph), ride = s.on === b.i && s.mode === 'rest';
    cx.save(); cx.setLineDash([3, 9]); cx.beginPath(); cx.moveTo(b.ax, b.ay + 6); cx.lineTo(b.bx, b.by + 6); stroke('rgb(255 240 210/.12)', 2); cx.restore();
    cx.save(); cx.translate(p.x, p.y + 6); cx.scale(dir, 1);
    // a smudge of shadow around it
    const hg = cx.createRadialGradient(0, 0, 10, 0, 0, 95); hg.addColorStop(0, 'rgb(4 6 10/.35)'); hg.addColorStop(1, 'rgb(4 6 10/0)');
    cx.fillStyle = hg; cx.beginPath(); cx.arc(0, 0, 95, 0, TAU); cx.fill();
    // wisps of smoke trailing off behind
    if (!calm.matches) for (let i = 0; i < 4; i++) {
      const tt = (time * .9 + i / 4) % 1, wx = -40 - tt * 70, wy = 2 + Math.sin(ph * .5 + i * 2) * 6 + tt * 10;
      cx.globalAlpha = .28 * (1 - tt); oval(wx, wy, 14 + tt * 16, 5 + tt * 5, '#0a0d14', .2); cx.globalAlpha = 1;
    }
    const wing = (up, far) => {                              // a ragged wing, with fingered primaries
      const lift = up * 34, col = far ? '#0b0f17' : '#141a25';
      cx.beginPath(); cx.moveTo(-10, -2);
      cx.quadraticCurveTo(-24, -lift * .7 - 10, -44, -lift - 6);
      for (let f = 0; f < 5; f++) { const fx = -44 - f * 7 + f * f * .4, fy = -lift - 6 + f * (7 + up * 2); cx.lineTo(fx - 10, fy - 3); cx.lineTo(fx - 2, fy + 4); }
      cx.quadraticCurveTo(-26, -lift * .2 + 6, -4, 8); cx.closePath();
      cx.fillStyle = col; cx.fill(); stroke('rgb(120 140 170/.18)', 1);
    };
    wing(flap * .9, true);
    // body: a sleek dark teardrop, the back flat enough to stand on
    cx.beginPath(); cx.moveTo(-40, 0); cx.quadraticCurveTo(-20, -10, 22, -8); cx.quadraticCurveTo(44, -8, 46, 0); cx.quadraticCurveTo(40, 10, 10, 11); cx.quadraticCurveTo(-24, 10, -40, 0); cx.closePath();
    cx.fillStyle = '#121722'; cx.fill();
    // tail: long, split feathers
    cx.beginPath(); cx.moveTo(-36, -2); cx.lineTo(-66, -10); cx.lineTo(-58, -1); cx.lineTo(-70, 4); cx.lineTo(-56, 6); cx.lineTo(-64, 12); cx.lineTo(-34, 5); cx.closePath(); cx.fillStyle = '#0c1018'; cx.fill();
    // head and hooked beak
    disc(40, -6, 9.5, '#121722');
    cx.beginPath(); cx.moveTo(47, -9); cx.quadraticCurveTo(60, -8, 62, -2); cx.quadraticCurveTo(55, -4, 47, -2); cx.closePath(); cx.fillStyle = '#2a2a2e'; cx.fill();
    // an ember of an eye
    disc(43, -8, 3.2, 'rgb(255 150 60/.25)'); disc(43, -8, 1.6, '#ffb35a');
    // feather sheen along the back, and the warm edge that says you can land here
    cx.beginPath(); cx.moveTo(-30, -6.5); cx.quadraticCurveTo(0, -11, 30, -9); stroke(ride ? 'rgb(255 222 160/.85)' : 'rgb(255 222 160/.6)', 1.8);
    for (let k = -24; k < 20; k += 8) { cx.beginPath(); cx.moveTo(k, -4); cx.quadraticCurveTo(k + 4, 0, k + 2, 5); stroke('rgb(120 140 170/.14)', 1); }
    wing(-flap * .9 + .25, false);
    cx.restore();
  }
}
function log(b, i) {
  const l = s.logs[i];
  if (l.s === 3) {                                         // a sprout where the log will grow back
    const k = 1 - l.tm / 5;
    cx.globalAlpha = .45; cx.setLineDash([5, 6]); cx.strokeStyle = C.wood; cx.lineWidth = 2; cx.strokeRect(b.x, b.y, 100, 22); cx.setLineDash([]); cx.globalAlpha = 1;
    oval(b.x + 50, b.y + 11, 4 + k * 40, 3 + k * 7, C.wood);
    return;
  }
  const shake = l.s === 1 && !calm.matches ? Math.sin(time * 70) * 1.6 * (1.2 - l.tm) : 0;
  cx.save(); cx.translate(b.x + 50 + shake, b.y + 11 + l.dy); cx.rotate(l.s === 2 ? l.dy * .001 : 0);
  cx.beginPath(); cx.roundRect(-50, -11, 100, 22, 11); cx.fillStyle = C.wood; cx.fill();
  cx.beginPath(); cx.roundRect(-50, 3, 100, 8, [0, 0, 11, 11]); cx.fillStyle = C.wood2; cx.fill();
  for (const x of [-26, 4, 30]) { cx.beginPath(); cx.moveTo(x, -8); cx.lineTo(x + 10, -8); stroke('#a5703f', 2); }
  oval(44, 0, 7, 10, C.ring); oval(44, 0, 4, 6, '#b47c45'); disc(44, 0, 1.6, C.ring);
  for (const x of [-38, -20, 12]) { oval(x, -11, 7, 3.5, C.grass2); }
  cx.restore();
}

function leaf() {
  if (!world.leaf) return;
  const p = SIM.leafAt(world, s.t), L = world.leaf, hw = L.w / 2;
  if (!visible(p.x - hw, p.y - 20, p.x + hw, p.y + 20)) return;
  cx.save(); cx.translate(p.x, p.y);
  oval(0, 2, hw + 6, 7, '#2f7a3a'); oval(0, 0, hw + 4, 6, '#5fae4a'); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(hw * .3, -6); cx.lineTo(hw * .5, 0); cx.fillStyle = '#1d6f7a'; cx.fill(); cx.restore(); return;
  cx.beginPath(); cx.moveTo(-hw - 6, 0); cx.quadraticCurveTo(0, -24, hw + 8, 0); cx.quadraticCurveTo(0, 8, -hw - 6, 0); cx.fillStyle = '#6cbf4f'; cx.fill();
  cx.beginPath(); cx.moveTo(-hw - 2, 0); cx.lineTo(hw + 4, 0); stroke('#a7e07a', 2);
  for (let x = -hw + 20; x < hw; x += 22) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x + 12, -9); stroke('#a7e07a', 1.5); }
  cx.beginPath(); cx.moveTo(-hw - 6, 0); cx.quadraticCurveTo(-hw - 16, 4, -hw - 20, 12); stroke('#3d8a3a', 3);
  cx.restore();
}

function flower(f, i) {
  if (!visible(f.x - 40, f.y - 80, f.x + 40, f.y)) return;
  const open = opened.has(i), sw = calm.matches ? 0 : Math.sin(time * 1.6 + i) * 2.5, hx = f.x + sw, hy = f.y - 44;
  cx.beginPath(); cx.moveTo(f.x, f.y); cx.quadraticCurveTo(f.x - 4, f.y - 22, hx, hy); stroke(C.sprout2, 3.5);
  oval(f.x - 8, f.y - 14, 8, 3.5, C.sprout, -.5); oval(f.x + 8, f.y - 22, 8, 3.5, C.sprout, .5);
  if (open) {
    if (i === prog.cp) { cx.globalAlpha = .35 + .15 * Math.sin(time * 3); disc(hx, hy, 24, '#fff3c4'); cx.globalAlpha = 1; }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + time * .2; oval(hx + Math.cos(a) * 9, hy + Math.sin(a) * 9, 8, 5, C.petal, a); }
    disc(hx, hy, 6, C.gold); disc(hx - 1.5, hy - 1.5, 2, '#fff4c0');
  } else {
    cx.beginPath(); cx.moveTo(hx, hy - 15); cx.quadraticCurveTo(hx + 10, hy - 4, hx, hy + 4); cx.quadraticCurveTo(hx - 10, hy - 4, hx, hy - 15); cx.fillStyle = C.bud; cx.fill();
    oval(hx, hy + 3, 7, 3, C.sprout2);
  }
}

function goal() {
  const g = world.goal, x = g.x, y = g.y - 40;
  if (!visible(x - 160, y - 160, x + 160, y + 60)) return;
  cx.save(); cx.translate(x, y);
  const rg = cx.createRadialGradient(0, 0, 0, 0, 0, 150);
  rg.addColorStop(0, 'rgb(255 236 150/.7)'); rg.addColorStop(1, 'rgb(255 236 150/0)');
  cx.fillStyle = rg; cx.fillRect(-150, -150, 300, 300);
  cx.rotate(calm.matches ? 0 : time * .15);
  for (let k = 0; k < 12; k++) { cx.rotate(TAU / 12); cx.beginPath(); cx.moveTo(-5, 34); cx.lineTo(0, 90 + (k % 2) * 30); cx.lineTo(5, 34); cx.fillStyle = 'rgb(255 240 180/.5)'; cx.fill(); }
  cx.restore();
  cx.beginPath(); cx.moveTo(x, g.y); cx.quadraticCurveTo(x + 8, g.y - 20, x, y + 6); stroke(C.sprout2, 5);
  const won = s.mode === 'won';
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + time * .1, r = won ? 22 : 13; oval(x + Math.cos(a) * r, y + Math.sin(a) * r, won ? 16 : 12, won ? 8 : 6, k % 2 ? '#ffd84a' : C.gold, a); }
  disc(x, y, 12, '#e0663a'); disc(x, y, 7, '#c4502b');
}

function dew(d) {
  if (!visible(d.x - 20, d.y - 20, d.x + 20, d.y + 20)) return;
  const y = d.y + (calm.matches ? 0 : Math.sin(time * 2.2 + d.x) * 4);
  cx.globalAlpha = .3; disc(d.x, y, 16, '#e8fdff'); cx.globalAlpha = 1;
  cx.beginPath(); cx.moveTo(d.x, y - 13); cx.quadraticCurveTo(d.x + 9, y - 1, d.x + 7, y + 4); cx.arc(d.x, y + 3, 7.2, .1, Math.PI - .1); cx.quadraticCurveTo(d.x - 9, y - 1, d.x, y - 13);
  cx.fillStyle = C.dew; cx.fill(); stroke('#6fd0e6', 1.5);
  oval(d.x - 2.5, y + 1, 1.8, 3, '#fff', .3);
}

function water(w, under) {
  if (!visible(w.x, w.y - 10, w.x + w.w, w.y + w.h)) return;
  const wave = x => w.y + Math.sin(x * .06 + time * 2.4) * 2;
  cx.beginPath(); cx.moveTo(w.x, w.y + w.h);
  for (let x = w.x; x <= w.x + w.w; x += 6) cx.lineTo(x, wave(x));
  cx.lineTo(w.x + w.w, w.y + w.h); cx.closePath();
  if (under) { cx.fillStyle = '#1d6f7a'; cx.fill(); return; }
  cx.fillStyle = 'rgb(58 170 190/.62)'; cx.fill();
  cx.beginPath(); for (let x = w.x; x <= w.x + w.w; x += 6) x === w.x ? cx.moveTo(x, wave(x)) : cx.lineTo(x, wave(x));
  stroke('#bff3ff', 2.5);
  for (let i = 0; i < 4; i++) { const x = w.x + ((i * 71 + time * 18) % w.w); cx.beginPath(); cx.moveTo(x, w.y + 9 + i * 4); cx.lineTo(x + 12, w.y + 9 + i * 4); stroke('rgb(220 250 255/.5)', 2); }
}

// Aim colour by pull strength: green (gentle) -> dark yellow -> red (full power).
const POW_COLS = [[110, 214, 90], [232, 178, 30], [232, 62, 46]];
function powColor(p, a = 1) {
  const t = Math.min(1, Math.max(0, p)) * 2, i = Math.min(1, t | 0), f = t - i;
  const [r0, g0, b0] = POW_COLS[i], [r1, g1, b1] = POW_COLS[i + 1];
  return `rgb(${r0 + (r1 - r0) * f | 0} ${g0 + (g1 - g0) * f | 0} ${b0 + (b1 - b0) * f | 0}/${a})`;
}

function trail() {
  if (aim.on) {                                            // a short peek at the arc, not the whole thing
    const p = Math.max(.12, aim.pow), vx = aim.dx * p * MAXV, vy = aim.dy * p * MAXV;
    for (let i = 1; i <= 16; i++) {
      const t = i * .05;
      cx.globalAlpha = 1 - i / 18;
      const x = s.x + vx * t, y = s.y + vy * t + .5 * SIM.G * t * t, rr = 4.4 - i * .18;
      disc(x, y, rr + 1.4, 'rgb(16 36 26/.55)');                // dark rim keeps the dots readable on leaves
      disc(x, y, rr, powColor(aim.pow));
    }
    cx.globalAlpha = 1;
    // the pull: a faint band behind Sprig
    cx.beginPath(); cx.moveTo(s.x, s.y); cx.lineTo(s.x - aim.dx * (26 + p * 50), s.y - aim.dy * (26 + p * 50));
    cx.setLineDash([2, 7]); stroke(powColor(aim.pow, .75), 3); cx.setLineDash([]);
  }
  if (rewinding || ghostFade > 0) {                         // where you were, fading
    const a = rewinding ? 1 : ghostFade;
    for (let i = 0; i < ghost.length; i += 4) { cx.globalAlpha = a * (.15 + .5 * i / ghost.length); disc(ghost[i][0], ghost[i][1], 3.5, C.sand); }
    cx.globalAlpha = 1;
  }
}

/* ---------- Sprig: an acorn who wants to see the view ----------
   An acorn for a head (cap, face, sprout), an oak leaf for a cloak, small shadow-dark limbs.
   Flung, Sprig curls up into a seed; landed, it unfurls. The sprout shows how much rewind is left.
   Angles: 0 points straight down, positive swings forward (toward where Sprig faces). */

const NUT = '#f2d6a2', NUT2 = '#cf9d62', CAP = '#8d5c35', CAP2 = '#5a371e', CAPRIM = '#e3a566',
      INK = '#1d1512', INK2 = '#33251e', RIM = '#ffc98a', LEAF = '#86c04a', LEAF2 = '#3f7a2a', VEIN = '#d4f09a', BERRY = '#e8503a';
const THIGH = 4.4, SHIN = 4.4, UPPER = 4.4, FORE = 4, TORSO = 8, HIP = 9.4;
const LIGHT = Math.atan2(-.8, .6);                       // the low sun: up and to the right
const base = () => ({ hy: 0, tl: .03, hd: 0, a1: .3, e1: .3, a2: -.2, e2: .3, h1: .06, k1: 0, h2: -.06, k2: 0, tuck: 0, cap: 0, capY: 0, sit: 0 });
const pose = base();
const legFoot = (h, k) => THIGH * Math.cos(h) + SHIN * Math.cos(h + k);
let rings = [];                                          // launch rings on the ground

function targetPose() {
  const p = base(), L = look, sp = Math.hypot(s.vx, s.vy);
  const walking = phase === 'enter' && s.x < 190;
  if (L.curled) {
    Object.assign(p, { tuck: 1, tl: .2, h1: 2.2, k1: -2.6, h2: 2, k2: -2.5, a1: 1.9, e1: 1.2, a2: 1.6, e2: 1.3 });                         // curled into a seed
  } else if (s.mode === 'air' && L.airT < .14) {
    Object.assign(p, { tl: .1, a1: 2.9, e1: -.1, a2: 2.6, e2: -.1, h1: -.1, h2: .12, k2: -.1, capY: -1.5 });                              // springing off
  } else if (s.mode === 'air' && s.vy < 0) {
    Object.assign(p, { tl: .22, hd: -.1, a1: -1.2, e1: .3, a2: -1.5, e2: .4, h1: 1.4, k1: -1.9, h2: .1, k2: -.5, capY: -1 });             // rising: knee up, arms swept back
  } else if (s.mode === 'air') {
    const f = calm.matches ? 0 : Math.sin(time * 20) * .4;
    Object.assign(p, { tl: -.08, hd: .1, a1: 2.2 + f, e1: -.3, a2: 1.9 - f, e2: -.3, h1: .5, k1: -.8, h2: -.25, k2: -.4, capY: -2.2, cap: -.12 });   // falling, flapping
  } else if (walking) {
    const w = time * 12, bob = Math.abs(Math.sin(w)) * 1.4;
    Object.assign(p, { tl: .12, h1: .6 * Math.sin(w), k1: -Math.max(0, -Math.cos(w)) * 1.1, h2: -.6 * Math.sin(w), k2: -Math.max(0, Math.cos(w)) * 1.1,
      a1: -.7 * Math.sin(w), e1: .4, a2: .7 * Math.sin(w), e2: .4, hy: -bob, hd: Math.sin(w * 2) * .04, capY: -bob * .4 });
  } else if (aim.on) {
    const c = aim.pow, shake = c > .85 && !calm.matches ? Math.sin(time * 60) * .035 * c : 0;                                           // crouch and wind up
    Object.assign(p, { tl: .3 + .3 * c + shake, hd: -.25 * c, h1: 1.2 * c, k1: -2.2 * c, h2: 1 * c, k2: -2 * c, a1: -1.5 * c - .2, e1: .6, a2: -1.2 * c - .3, e2: .7, cap: .1 * c, capY: 1.4 * c });
  } else if (L.landT > 0 && L.landT < .22) {
    const c = .7 * (1 - L.landT / .22);
    Object.assign(p, { tl: .3 * c, h1: 1.2 * c, k1: -2.2 * c, h2: 1 * c, k2: -2 * c, a1: 1 * c, e1: .4, a2: .7 * c, e2: .4, capY: 2 * c });
  } else if (L.happy > 0 || s.mode === 'won') {
    const h = calm.matches ? 0 : Math.sin(time * 9) * .25;
    Object.assign(p, { tl: -.06, hd: -.18, a1: 2.8 + h, e1: -.25, a2: 2.6 - h, e2: -.25, capY: -1.5 + h * 3 });                           // arms up
  } else if (L.still > 6) {
    const b = calm.matches ? 0 : Math.sin(time * 1.6);                                                                                   // sits and looks up at the tree
    Object.assign(p, { sit: 1, hy: 6.4, tl: -.12 + b * .02, hd: -.3, h1: 1.5, k1: .15, h2: 1.35, k2: .25, a1: .5, e1: .9, a2: .25, e2: .9, capY: b * .3 });
  } else {
    const b = calm.matches ? 0 : Math.sin(time * 2.1);                                                                                   // breathing
    Object.assign(p, { tl: .03 + b * .02, hd: L.idle[0] * .14, a1: .3 + b * .04, e1: .3, a2: -.2 - b * .04, e2: .3, capY: b * .3 });
  }
  // on the ground, keep the feet planted: the hips drop as the knees bend
  if (s.mode !== 'air' && !walking && !p.sit) p.hy = Math.max(0, THIGH + SHIN - Math.max(legFoot(p.h1, p.k1), legFoot(p.h2, p.k2)));
  return p;
}

function moodNow() {
  const L = look;
  if (s.mode === 'dead' || L.hurt > 0) return 'ouch';
  if (Math.abs(s.w) > 13 && s.mode === 'air') return 'dizzy';
  if (pose.tuck > .6) return 'squeeze';
  if (L.happy > 0 || s.mode === 'won') return 'happy';
  if (aim.on) return 'aim';
  if (rewinding || s.mode === 'air' && Math.hypot(s.vx, s.vy) > 420) return 'wow';
  if (L.still > 16) return 'sleepy';
  return 'calm';
}

// Fill a shape with a shaded side away from the sun and a warm rim on the side facing it.
// lt is the sun's direction in the current drawing frame.
function shaded(build, cxp, cyp, r, fill, shade, rim, lt, sd = 2.2, rw = 1.5) {
  const lx = Math.cos(lt), ly = Math.sin(lt);
  cx.save(); build(); cx.clip();
  build(); cx.fillStyle = shade; cx.fill();
  cx.save(); cx.translate(lx * sd, ly * sd); build(); cx.fillStyle = fill; cx.fill(); cx.restore();
  if (rim) {
    const g = cx.createLinearGradient(cxp, cyp, cxp + lx * r, cyp + ly * r);
    g.addColorStop(0, rim + '00'); g.addColorStop(.55, rim + '00'); g.addColorStop(1, rim + 'ee');
    build(); cx.strokeStyle = g; cx.lineWidth = rw * 2; cx.stroke();
  }
  cx.restore();
}

// the top of whatever is straight below a point (for the shadow)
function groundBelow(x, y) {
  let best = Infinity;
  for (const b of world.bodies) {
    if (b.kind !== 'static' || x < b.minx || x > b.maxx || b.maxy < y) continue;
    for (const g of b.segs) {
      if (g.ax === g.bx || (g.ax - x) * (g.bx - x) > 0) continue;
      const yy = g.ay + (x - g.ax) / (g.bx - g.ax) * (g.by - g.ay);
      if (yy >= y - 2 && yy < best) best = yy;
    }
  }
  return best;
}

function shadow() {
  const gy = groundBelow(s.x, s.y);
  if (!isFinite(gy)) return;
  const h = Math.max(0, gy - (s.y + R));
  if (h > 420) return;
  const f = 1 - h / 420, rx = (6 + 11 * f) * (1 + pose.sit * .3), a = .5 * f * f;
  oval(s.x, gy + 1, rx, rx * .3, `rgb(6 12 8/${a.toFixed(3)})`);
  if (h < 6) oval(s.x, gy + .6, 8 + pose.sit * 3, 2, 'rgb(4 8 6/.35)');
}

function afterimages() {
  const T = look.trail;
  // a soft streak through the fast part of the path
  for (let i = 1; i < T.length; i++) {
    const p = T[i - 1], q = T[i]; if (q.k < .45 || Math.hypot(q.x - p.x, q.y - p.y) > 90) continue;
    cx.globalAlpha = .16 * q.k * (1 - q.t / q.life);
    cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(q.x, q.y); stroke(q.c, 9 + 12 * q.k);
  }
  for (const q of T) {
    cx.save(); cx.translate(q.x, q.y); cx.rotate(q.a); cx.scale(q.f, 1);
    cx.globalAlpha = q.al * Math.pow(1 - q.t / q.life, 1.4); cx.fillStyle = q.c;
    cx.beginPath(); cx.arc(lerp(0, 1, q.T), lerp(-8, -2, q.T), lerp(11, 9, q.T), 0, TAU); cx.fill();
    cx.beginPath(); cx.ellipse(0, lerp(9, 3, q.T), lerp(6, 14, q.T), lerp(8, 14, q.T), 0, 0, TAU); cx.fill();
    cx.restore();
  }
  cx.globalAlpha = 1;
}

function clockRing() {                                   // while rewinding: a little clock running backwards
  const r = 31, a0 = -time * 4, e = sand / MAX_SAND;
  cx.save(); cx.translate(s.x, s.y - 2); cx.globalAlpha = .75;
  for (let i = 0; i < 12; i++) {
    const a = a0 + i * TAU / 12, l = i % 3 ? 2.5 : 5;
    cx.beginPath(); cx.moveTo(Math.cos(a) * r, Math.sin(a) * r); cx.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l)); stroke('#ffd166', 1.6);
  }
  cx.beginPath(); cx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 - TAU * e, true); stroke('rgb(255 209 102/.85)', 2);
  cx.restore(); cx.globalAlpha = 1;
}

function drawRings() {
  for (const q of rings) {
    const k = q.t / q.life, rr = q.r * Math.sqrt(k);
    cx.globalAlpha = (1 - k) * .8;
    cx.beginPath(); cx.ellipse(q.x, q.y, rr, rr * .32, 0, 0, TAU); stroke(q.c, 2.2 * (1 - k) + .5);
  }
  cx.globalAlpha = 1;
}

// a smooth line through points (continues the current path)
function through(pts, start) {
  if (start) cx.moveTo(pts[0][0], pts[0][1]); else cx.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) cx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  const l = pts[pts.length - 1]; cx.lineTo(l[0], l[1]);
}

function cape() {                                        // the oak-leaf cloak, streaming behind
  const pts = look.cape, n = pts.length, T = pose.tuck;
  if (n < 3 || T > .97) return;
  const left = [], right = [], mid = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const t = i / (n - 1);
    const w = (Math.sin(Math.PI * Math.pow(t, .7)) * 5.6 + 1.2 * (1 - t)) * (1 + .17 * Math.sin(t * Math.PI * 6.5)) * (1 - T);   // lobed like an oak leaf
    left.push([pts[i].x - ty * w, pts[i].y + tx * w]); right.push([pts[i].x + ty * w, pts[i].y - tx * w]); mid.push([pts[i].x, pts[i].y]);
  }
  const tip = pts[n - 1], pre = pts[n - 2], ta = Math.atan2(tip.y - pre.y, tip.x - pre.x), end = [tip.x + Math.cos(ta) * 4.5, tip.y + Math.sin(ta) * 4.5];
  cx.beginPath(); through(left, true); cx.lineTo(end[0], end[1]); through(right.slice().reverse()); cx.closePath();
  cx.fillStyle = LEAF2; cx.fill(); stroke('rgb(14 30 10/.75)', .9);
  cx.beginPath(); through(left, true); cx.lineTo(end[0], end[1]); through(mid.slice().reverse()); cx.closePath();
  cx.fillStyle = LEAF; cx.fill();
  cx.beginPath(); through(mid.concat([end]), true); stroke(VEIN, .9);
  for (let i = 1; i < n - 1; i++) {                       // side veins
    const [mx, my] = mid[i], [lx, ly] = left[i], [rx, ry] = right[i];
    cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(lerp(mx, lx, .7), lerp(my, ly, .7)); cx.moveTo(mx, my); cx.lineTo(lerp(mx, rx, .7), lerp(my, ry, .7));
    stroke('rgb(181 226 124/.45)', .6);
  }
}

function leafBall(T, lt) {                               // curled up: the cloak wrapped round like a seed case
  const r = 14.5 * Math.sqrt(T);
  cx.save(); cx.translate(0, 3);
  shaded(() => { cx.beginPath(); cx.arc(0, 0, r, 0, TAU); }, 0, 0, r, LEAF, LEAF2, '#c4ec8e', lt, 2.8, 1.4);
  cx.globalAlpha = T * .7;
  cx.beginPath(); cx.arc(-2, -1, r * .72, .3, 2.7); stroke(VEIN, .8);
  cx.beginPath(); cx.arc(2, 2, r * .45, 3.6, 5.7); stroke(VEIN, .8);
  cx.restore(); cx.globalAlpha = 1;
}

function torso(hip, tl, T, lt, skew, flare) {               // the oak-leaf poncho
  cx.save(); cx.translate(hip[0], hip[1]); cx.rotate(tl);
  const z = 1 - T * .5; cx.scale(z, z);
  const hw = 7.2 + flare * 1.6, hy = 2.4 - flare * .8, top = -TORSO - .6;
  const body = () => {
    cx.beginPath(); cx.moveTo(-3.2, top);
    cx.quadraticCurveTo(-5.4, -3.6, -hw + skew, hy);
    const xs = [-hw, -hw / 3, hw / 3, hw];                            // three lobes along the hem
    for (let i = 0; i < 3; i++) { const a = xs[i] + skew, b = xs[i + 1] + skew; cx.quadraticCurveTo((a + b) / 2, hy + 3.6, b, hy - (i < 2 ? .7 : 0)); }
    cx.quadraticCurveTo(5.8, -3.6, 3.2, top);
    cx.closePath();
  };
  shaded(body, 0, -3, 9, LEAF, LEAF2, '#e2f8a8', lt - tl, 2, 1.2);
  body(); stroke('rgb(14 30 10/.9)', 1.05);
  cx.beginPath(); cx.moveTo(0, top + 1); cx.quadraticCurveTo(skew * .3, -2, skew * .6, hy + 2.2); stroke(VEIN, .9);
  cx.beginPath();
  for (const [y, d] of [[-5, 1], [-1.5, 1], [-5, -1], [-1.5, -1]]) { cx.moveTo(skew * .2, y); cx.quadraticCurveTo(d * 2.5 + skew * .3, y + .6, d * 4.6 + skew * .5, y + 2.6); }
  stroke('rgb(212 240 154/.5)', .6);
  disc(.9, top + 1.6, 1.85, BERRY); disc(.4, top + 1, .6, '#ffd8c8');     // a berry pins it at the neck
  cx.restore();
}

function sprig() {
  const L = look, dead = s.mode === 'dead', F = L.face, P = pose, T = P.tuck;
  if (dead && s.cause === 'fall') return;
  shadow();
  // a soft dark halo, so Sprig never gets lost in the leaves
  const hg = cx.createRadialGradient(s.x, s.y - 4, 6, s.x, s.y - 4, 36);
  hg.addColorStop(0, 'rgb(8 16 10/.34)'); hg.addColorStop(1, 'rgb(8 16 10/0)');
  cx.fillStyle = hg; cx.beginPath(); cx.arc(s.x, s.y - 4, 36, 0, TAU); cx.fill();
  if (rewinding) clockRing();
  afterimages();
  cape();

  const spin = Math.atan2(Math.sin(look.spinA), Math.cos(look.spinA)) * T;
  const ox = s.x, oy = s.y + L.sink - 1, ca = Math.cos(spin), sa = Math.sin(spin);
  const toW = (x, y) => { x *= F; return [ox + x * ca - y * sa, oy + x * sa + y * ca]; };
  cx.save();
  cx.translate(ox, oy);
  cx.rotate(L.sqA); cx.scale(1 - L.sq * .6, 1 + L.sq * .4); cx.rotate(-L.sqA);
  cx.rotate(spin);
  cx.scale(F, 1);
  const lt = F > 0 ? LIGHT - spin : Math.PI - (LIGHT - spin);          // the sun, in Sprig's own frame
  const k = 1 - T * .85;                                                 // limbs pull in as Sprig curls up
  const hip = [0, HIP + P.hy - T * 6], up = [Math.sin(P.tl), -Math.cos(P.tl)];
  const tz = TORSO * (1 - T * .5), nk = [hip[0] + up[0] * tz, hip[1] + up[1] * tz];
  L.neck = toW(nk[0] - 2.6, nk[1] - .6);                                // the cloak hangs from the back of the neck

  const leg = (h, kn, back) => {
    const hx = hip[0] + (back ? -1.6 : 1.6) * (1 - T), hy = hip[1];
    const kx = hx + Math.sin(h) * THIGH * k, ky = hy + Math.cos(h) * THIGH * k, fx = kx + Math.sin(h + kn) * SHIN * k, fy = ky + Math.cos(h + kn) * SHIN * k;
    cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(kx, ky); cx.lineTo(fx, fy); stroke(back ? INK : INK2, 3.3);
    oval(fx + 1.3 * k, fy + .5, 1.2 + 1.5 * k, 1.7, back ? INK : INK2, -(h + kn) * .5);
  };
  const arm = (a, e, back) => {
    const sx = nk[0] - up[0] * 2.4 + (back ? -1.2 : 1.5), sy = nk[1] - up[1] * 2.4;
    const ex = sx + Math.sin(a) * UPPER * k, ey = sy + Math.cos(a) * UPPER * k, hx = ex + Math.sin(a + e) * FORE * k, hy = ey + Math.cos(a + e) * FORE * k;
    cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.lineTo(hx, hy); stroke(back ? INK : INK2, 2.7);
    disc(hx, hy, 1 + .95 * k, back ? INK : INK2);
  };
  if (T > .02) leafBall(T, lt);
  arm(P.a2, P.e2, true);
  leg(P.h2, P.k2, true);
  const fwd = s.vx * F, flare = clamp(Math.hypot(s.vx, s.vy) / 700, 0, 1);
  torso(hip, P.tl, T, lt, clamp(-fwd / 260, -2.6, 2.6) + (calm.matches ? 0 : Math.sin(time * 2.6) * .35), flare);
  leg(P.h1, P.k1, false);
  const ha = (P.tl + P.hd) * (1 - T);
  const hc = [lerp(nk[0] + up[0] * 9 + Math.sin(ha), 1, T), lerp(nk[1] + up[1] * 9, -2, T)];
  L.sproutW = toW(hc[0] + Math.sin(ha) * 17, hc[1] - Math.cos(ha) * 17);
  cx.save(); cx.translate(hc[0], hc[1]); cx.rotate(ha);
  head(dead, lt - ha);
  cx.restore();
  arm(P.a1, P.e1, false);
  cx.restore();

  if (moodNow() === 'sleepy' && !calm.matches) {                         // dozing off
    cx.font = '700 9px "Hanken Grotesk", system-ui, sans-serif';
    for (let i = 0; i < 3; i++) {
      const ph = (time * .45 + i / 3) % 1;
      cx.fillStyle = `rgb(255 246 224/${(Math.sin(ph * Math.PI) * .8).toFixed(2)})`;
      cx.fillText('z', s.x + F * (8 + ph * 10) + Math.sin(ph * 6) * 2, s.y - 28 - ph * 22);
    }
  }
}

function head(dead, lt) {
  const L = look, P = pose;
  const nut = () => { cx.beginPath(); cx.moveTo(-10.4, -3); cx.bezierCurveTo(-10.8, 6, -4.6, 11, .8, 12.4); cx.bezierCurveTo(6, 11, 11, 6, 10.6, -3); cx.quadraticCurveTo(10, -11, 0, -11); cx.quadraticCurveTo(-10, -11, -10.4, -3); cx.closePath(); };
  shaded(nut, 0, 1, 12, NUT, NUT2, RIM, lt, 2.6, 1.4);
  nut(); stroke('rgb(52 28 12/.5)', .8);
  cx.save(); nut(); cx.clip(); oval(.4, -1.4, 12, 3.4, 'rgb(110 58 20/.28)'); cx.restore();    // the cap's shadow on the face
  face(dead);
  // the cap, tipped by mood
  const wob = L.hurt > 0 && !calm.matches ? Math.sin(time * 34) * Math.min(1, L.hurt * 2) * .3 : 0;
  cx.save(); cx.translate(0, P.capY); cx.rotate(P.cap + wob);
  const cap = () => {
    cx.beginPath(); cx.ellipse(0, -2.4, 12.8, 11.4, 0, Math.PI, TAU);
    for (let i = 0; i < 8; i++) { const x = 12.8 - i * 3.2; cx.quadraticCurveTo(x - 1.6, .9, x - 3.2, -2.4); }
    cx.closePath();
  };
  shaded(cap, 0, -7, 13, CAP, CAP2, '#f0b574', lt - P.cap, 2.8, 1.3);
  cap(); stroke('rgb(40 20 8/.55)', .8);
  cx.save(); cap(); cx.clip();                                                    // woven scales, and a lighter rim
  cx.beginPath();
  for (let d = -28; d <= 28; d += 3.4) { cx.moveTo(d - 8, -15); cx.lineTo(d + 8, 1); cx.moveTo(d + 8, -15); cx.lineTo(d - 8, 1); }
  stroke('rgb(40 20 8/.42)', .75);
  cx.fillStyle = 'rgb(227 165 102/.5)'; cx.fillRect(-14, -4.6, 28, 6);
  cx.restore();
  // stem and sprout: the leaves show how much rewind is left
  cx.beginPath(); cx.moveTo(0, -13.4); cx.quadraticCurveTo(.9, -15.4, .2, -16.8); stroke(CAP2, 2.4);
  const e = clamp(sand / MAX_SAND, 0, 1), glow = rewinding;
  cx.save(); cx.translate(.2, -16.4);
  cx.rotate(L.sp * .7 + (calm.matches ? 0 : Math.sin(time * 1.7) * .06) + (1 - e) * .35);
  const stalk = -6.5 * (.7 + .3 * e);
  cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(1.4, stalk / 2, .2, stalk); stroke(glow ? '#e8b84a' : mix('#8a6a32', '#4f9e45', e), 1.7);
  if (glow) { cx.shadowColor = '#ffd166'; cx.shadowBlur = 12; }
  cx.translate(.2, stalk);
  const ls = .55 + .45 * e, droop = (1 - e) * .95;
  sproutLeaf(-1, ls, .25 - droop, glow ? '#ffd166' : mix('#b0843a', '#7fd352', e));
  sproutLeaf(1, ls * .9, -.25 + droop, glow ? '#ffe9a8' : mix('#9c7434', '#a8e66e', e));
  cx.restore();
  cx.restore();
}

function sproutLeaf(dir, z, rot, col) {
  cx.save(); cx.rotate(rot); cx.scale(z, z);
  cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(dir * 5, -6.8, dir * 10.5, -2.6); cx.quadraticCurveTo(dir * 5, 2.2, 0, 0); cx.fillStyle = col; cx.fill();
  cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(dir * 5, -2.4, dir * 9, -2.5); stroke('rgb(255 255 255/.28)', .6);
  cx.restore();
}

function face(dead) {
  const L = look, lx = clamp(L.lx * L.face, -1, 1), ly = clamp(L.ly, -1, 1), mood = moodNow();
  oval(8.3, 5.9, 2.1, 1.25, `rgb(255 118 104/${mood === 'happy' ? .7 : .42})`);           // cheeks
  oval(-2.3, 5.9, 1.5, 1.1, 'rgb(255 118 104/.28)');
  const line = (pts, w = 1.5) => { cx.beginPath(); pts.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); stroke(INK, w); };
  [[.3, .86, -1], [6.9, 1, 1]].forEach(([ex0, z, side]) => {                // side: -1 the far eye, 1 the near one
    const ex = ex0 + lx * 1.2, ey = 2.6 + ly * 1;
    if (mood === 'ouch') line(side < 0 ? [[ex - 1.8, ey - 1.8], [ex + 1.4, ey], [ex - 1.8, ey + 1.8]] : [[ex + 1.8, ey - 1.8], [ex - 1.4, ey], [ex + 1.8, ey + 1.8]]);
    else if (mood === 'happy') { cx.beginPath(); cx.arc(ex, ey + 1.3, 2 * z, Math.PI * 1.15, Math.PI * 1.85); stroke(INK, 1.6); }
    else if (mood === 'squeeze') { cx.beginPath(); cx.moveTo(ex - 2 * z, ey - .4); cx.quadraticCurveTo(ex, ey + 1.4, ex + 2 * z, ey - .4); stroke(INK, 1.5); }
    else if (mood === 'dizzy') { cx.beginPath(); for (let i = 0; i < 11; i++) { const a = i * .9 + time * 14 * side, r = i * .22 * z; cx.lineTo(ex + Math.cos(a) * r, ey + Math.sin(a) * r); } stroke(INK, 1.1); }
    else {
      const open = L.blink > 0 ? 0 : mood === 'sleepy' ? .38 : mood === 'wow' ? 1.12 : 1;
      if (open < .15) { cx.beginPath(); cx.moveTo(ex - 2 * z, ey + .4); cx.quadraticCurveTo(ex, ey + 1.6, ex + 2 * z, ey + .4); stroke(INK, 1.4); return; }
      const rx = (mood === 'wow' ? 2.6 : 2.3) * z, ry = 3.35 * z * open;
      oval(ex, ey + (1 - open) * 1.6, rx, ry, INK);
      disc(ex + .8 * z, ey - 1.3 * z * open + (1 - open) * 1.6, .95 * z, '#fff');
      if (open > .5) disc(ex - .55 * z, ey + 1 * z, .36 * z, 'rgb(255 255 255/.6)');
      if (mood === 'aim') {                                                // determined: lids slant down toward the nose
        const deep = .2 + aim.pow * .55, lo = ey - ry + ry * 2 * deep;
        cx.beginPath(); cx.moveTo(ex - rx - .6, ey - ry - 1); cx.lineTo(ex + rx + .6, ey - ry - 1);
        if (side < 0) { cx.lineTo(ex + rx + .6, lo + .8); cx.lineTo(ex - rx - .6, lo - 1.2); } else { cx.lineTo(ex + rx + .6, lo - 1.2); cx.lineTo(ex - rx - .6, lo + .8); }
        cx.closePath(); cx.fillStyle = NUT; cx.fill();
        line(side < 0 ? [[ex - rx - .4, lo - 1.2], [ex + rx + .4, lo + .8]] : [[ex - rx - .4, lo + .8], [ex + rx + .4, lo - 1.2]], 1.1);
      }
    }
  });
  const mx = 4 + lx * .8, my = 8.5 + ly * .4;
  cx.beginPath();
  if (mood === 'happy') { cx.moveTo(mx - 2.3, my - .9); cx.quadraticCurveTo(mx, my + 3.6, mx + 2.3, my - .9); cx.closePath(); cx.fillStyle = '#6e2a24'; cx.fill(); }
  else if (mood === 'wow' || mood === 'dizzy') { cx.ellipse(mx, my + .3, 1.2, 1.6, 0, 0, TAU); cx.fillStyle = '#6e2a24'; cx.fill(); }
  else if (mood === 'sleepy') { const o = .6 + Math.sin(time * 1.6) * .3; cx.ellipse(mx, my + .3, .9, o, 0, 0, TAU); cx.fillStyle = '#6e2a24'; cx.fill(); }
  else if (mood === 'ouch') line([[mx - 2.2, my + .6], [mx - 1.1, my - .3], [mx, my + .6], [mx + 1.1, my - .3], [mx + 2.2, my + .6]], 1.1);
  else if (mood === 'aim' && aim.pow > .75) { cx.roundRect(mx - 2.1, my - 1, 4.2, 2.1, 1); cx.fillStyle = '#6e2a24'; cx.fill(); cx.beginPath(); cx.moveTo(mx - 1.8, my); cx.lineTo(mx + 1.8, my); stroke('#fff4e0', .7); }
  else if (mood === 'aim' || mood === 'squeeze') line([[mx - 1.5, my], [mx + 1.5, my]], 1.2);
  else { cx.moveTo(mx - 1.5, my - .4); cx.quadraticCurveTo(mx, my + 1.2, mx + 1.5, my - .4); stroke(INK, 1.2); }
}

function sepia() {
  cx.fillStyle = 'rgb(255 205 120/.2)'; cx.fillRect(0, 0, vw, vh);
  const g = cx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .3, vw / 2, vh / 2, Math.max(vw, vh) * .75);
  g.addColorStop(0, 'rgb(90 50 10/0)'); g.addColorStop(1, 'rgb(90 50 10/.45)');
  cx.fillStyle = g; cx.fillRect(0, 0, vw, vh);
  if (calm.matches) return;
  cx.fillStyle = 'rgb(255 240 200/.25)';
  for (let i = 0; i < 7; i++) { const y = ((i * 137 + time * 900) % (vh + 40)) - 20; cx.fillRect(0, y, vw, 2); }
}

/* ---------- the page around the game ---------- */

let shownSand = -1, shownClock = '';
function hud() {
  const q = Math.round(sand * 20) / 20;
  if (q !== shownSand) {
    shownSand = q;
    $('sand').querySelectorAll('span').forEach((el, i) => el.style.setProperty('--f', clamp(sand - i, 0, 1).toFixed(2)));
    $('sand').classList.toggle('low', sand < 1);
    $('sand').setAttribute('aria-label', `Rewind left: ${sand.toFixed(1)} seconds`);
  }
  const t = `${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`;
  if (t !== shownClock) $('clock').textContent = shownClock = t;
}
function showDead() {
  const words = { thorn: 'Ouch, thorns.', water: 'Splash.', fall: 'Too far down.' }[s.cause] || 'Oops.';
  const can = history.length && sand > .001;
  $('dead-text').textContent = can ? `${words} ${matchMedia('(pointer: coarse)').matches ? 'Hold Rewind' : 'Hold R'} to undo it.` : `${words} No rewind left.`;
  $('respawn').hidden = !!can;
  $('dead').hidden = false;
}
function start() {}                                         // kept so older calls are harmless
let storyT = 0;
const AU = window.SPRIG_AUDIO;
let beats = [];
// the opening: the title, then the three lines; with the narrator on, each line waits for the one before to be spoken
function makeBeats() {
  const texts = [...document.querySelectorAll('#story .line')].map(e => e.textContent.trim()), at = [2.9, 5.3, 8.2];
  const b = [[0, () => $('act').classList.add('show')], [1.9, () => $('act').classList.add('up')]];
  let free = 0;
  texts.forEach((txt, i) => { const t = Math.max(at[i] ?? free, free + .4); b.push([t, () => { line(i); AU.say(txt); }]); free = t + Math.max(1.6, AU.dur(txt)); });
  b.push([Math.max(11, free + 1.4), () => endStory()]);
  return b;
}
const line = i => document.querySelectorAll('#story .line')[i].classList.add('show');
function storyTick(dt) {
  if (phase !== 'story') return;
  const was = storyT; storyT += dt;
  for (const [at, fn] of beats) if (was <= at && storyT > at) fn();
}
function endStory() {
  if (phase !== 'story') return;
  if (storyT < beats[beats.length - 1][0] - .1) AU.hush();      // skipped: stop the narrator mid-opening
  phase = 'enter'; $('story').classList.add('out');
  setTimeout(() => { $('story').hidden = true; }, 1500);
}
let stepT = 0;
function enterTick(dt) {                                   // Sprig walks in from the left
  if (phase !== 'enter') return;
  s.x = Math.min(190, s.x + dt * 95);
  stepT -= dt; if (stepT <= 0) { stepT = .34; AU.sfx('step'); }
  look.face = 1;
  if (s.x >= 190) { phase = 'play'; $('tip').classList.add('show'); }
}
/* the ending: Sprig looks out over the valley, and we see what was taken */
let cineT = 0, afterCine = false;
const subs = () => document.querySelectorAll('#cine .sub');
const cineBeats = [[3, 0, 1], [6.6, 0, 0], [7.4, 1, 1], [10.2, 1, 0], [10.9, 2, 1], [16.4, 2, 0], [17.6, 3, 1], [21, 3, 0], [21.8, 4, 1], [26, 4, 0]];

/* the story while you climb: each beat plays once, when Sprig first stands at its height */
const LORE = window.SPRIG_LORE || [];
let loreNext = 0, loreQ = [], loreT = 0, loreOn = false, giftSaid = false, giftReady = false;
function loreReset() { loreNext = 0; loreQ = []; loreT = 0; loreOn = false; giftSaid = giftReady = false; $('lore').classList.remove('show'); }
function loreTick(dt) {
  if (phase === 'play' && s.mode === 'rest' && !rewinding) {
    const h = SIM.FLOOR - s.y;
    let n = loreNext; while (n < LORE.length && h >= LORE[n].at) n++;
    // a big skip (the test shortcut) plays only the newest beat; the ones passed over are dropped
    if (n > loreNext) { loreQ.push(...LORE[n - 1].lines); if (LORE.slice(loreNext, n).some(b => b.gift)) giftReady = true; loreNext = n; }
  }
  if (rewinding && giftReady && !giftSaid && window.SPRIG_GIFT_LINE) { giftSaid = true; loreQ.unshift(window.SPRIG_GIFT_LINE); }
  if (phase !== 'play') return;
  loreT -= dt;
  if (loreT > 0) return;
  if (loreOn) { $('lore').classList.remove('show'); loreOn = false; loreT = .8; return; }
  if (loreQ.length) { const l = loreQ.shift(); $('lore').textContent = l; $('lore').classList.add('show'); loreOn = true; loreT = Math.max(2 + l.length * .055, AU.say(l) + .9); }
}
function win() {
  loreQ = []; loreOn = false; $('lore').classList.remove('show'); AU.hush(); AU.scene('green');
  phase = 'cine'; cineT = -1.2;
  document.body.classList.add('cine');
  $('cine').hidden = false; subs().forEach(el => el.classList.remove('show'));
}
function cineTick(dt) {
  if (phase !== 'cine') return;
  const was = cineT; cineT += dt;
  for (const [at, i, on] of cineBeats) if (was <= at && cineT > at) {
    subs().forEach((el, k) => { if (k === i) el.classList.toggle('show', !!on); else if (on) el.classList.remove('show'); });
    if (on) AU.say(subs()[i].textContent.trim());
  }
  if (was < SPRIG_CINE.CUT && cineT >= SPRIG_CINE.CUT) AU.scene('dark');
  if (cineT >= SPRIG_CINE.END) endCine();
}
function endCine() {
  if (phase !== 'cine') return;
  $('cine').hidden = true; document.body.classList.remove('cine');
  afterCine = true; AU.hush(); AU.scene('end'); showEnd();
}
function showEnd() {
  phase = 'end';
  $('end-time').textContent = `You climbed it in ${shownClock}.`;
  $('end').hidden = false; $('again').focus();
}
function again() {
  afterCine = false; loreReset(); AU.scene('climb'); prog.dew = []; prog.cp = 0; opened.clear(); opened.add(0);
  respawn(); clock = 0; timing = false; phase = 'play'; $('end').hidden = true; s.x = 190;
}

/* ---------- input ---------- */

cv.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  if (phase === 'story') { endStory(); return; }
  if (phase === 'cine') return;
  cv.setPointerCapture(e.pointerId);
  Object.assign(drag, { down: true, active: false, x: e.clientX, y: e.clientY, id: e.pointerId });
  lastKey = false; document.body.classList.remove('keyboard');
});
cv.addEventListener('pointermove', e => { if (e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; } });
const up = e => {
  if (e.pointerId !== drag.id) return;
  if (drag.active && aim.on && e.type === 'pointerup') fling();
  drag.down = drag.active = false; drag.id = null;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());

let typed = '';
function toTop() {
  // the highest platform below the top bough (the last rung), one jump from the finish
  const below = world.bodies.filter(b => b.kind === 'static' && b.mat === 'ground' && b.miny > world.goal.y + 150 && b.miny < world.goal.y + 600).sort((a, b) => a.miny - b.miny)[0];
  Object.assign(s, { mode: 'air', x: (below.minx + below.maxx) / 2, y: below.miny - 40, vx: 0, vy: 0 });
  history = []; sand = MAX_SAND; follow(1);
}
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target.closest && e.target.closest('button,a');
  if (phase === 'menu') return;
  // test cheat: typing "viktotop" drops Sprig onto the last branch, just short of the top
  if (e.key.length === 1) { typed = (typed + e.key.toLowerCase()).slice(-8); if (typed === 'viktotop' && phase === 'play') { typed = ''; toTop(); return; } }
  if (phase === 'story') { e.preventDefault(); endStory(); return; }
  if (phase === 'cine') { e.preventDefault(); if (cineT > 1) endCine(); return; }
  if (KEYS[e.code]) {
    e.preventDefault(); kb[KEYS[e.code]] = true; kb.used = true; lastKey = true; document.body.classList.add('keyboard'); drag.active = false;
    if (phase === 'intro') start();
  } else if (e.code === 'Space' && !onButton) {
    e.preventDefault(); lastKey = true; document.body.classList.add('keyboard');
    if (phase === 'intro') start();
    if (!kb.used) kb.used = true; else if (!e.repeat) fling();
  } else if (e.code === 'KeyR' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { rwHeld = true; start(); }
  else if (e.code === 'Enter' && !onButton && s.mode === 'dead' && !$('respawn').hidden) respawn();
  else if (e.code === 'Escape') drag.active = false;
  else if (e.code === 'KeyM') { AU.setMusic(!AU.musicOn()); const b = document.querySelector('[data-set="music"]'); if (b) b.setAttribute('aria-checked', AU.musicOn()); }
});
addEventListener('keyup', e => {
  if (KEYS[e.code]) kb[KEYS[e.code]] = false;
  if (e.code === 'KeyR' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') rwHeld = false;
});
const letGo = () => { rwHeld = false; kb.l = kb.r = kb.u = kb.d = false; drag.down = drag.active = false; $('rw').classList.remove('on'); };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

const rw = $('rw');
rw.addEventListener('pointerdown', e => { e.preventDefault(); rw.setPointerCapture(e.pointerId); rw.classList.add('on'); rwHeld = true; start(); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) rw.addEventListener(ev, () => { rw.classList.remove('on'); rwHeld = false; });
rw.addEventListener('contextmenu', e => e.preventDefault());
$('story').addEventListener('pointerdown', endStory);
$('cine').addEventListener('pointerdown', () => { if (cineT > 1) endCine(); });
$('back').addEventListener('click', () => location.reload());     // back to the Sprig menu, not off the site
$('respawn').addEventListener('click', respawn);
$('again').addEventListener('click', again);

/* ---------- go ---------- */

resize();
addEventListener('resize', resize);
let last = performance.now();
s.x = 600; s.y = 2780;                                    // on the menu, Sprig sits in the clearing
for (let i = 0; i < 240; i++) simStep();
follow(1);
function startJourney() {                                 // from the menu: the story, then Sprig walks in from the left
  s = SIM.newState(world, 0); history = []; sand = MAX_SAND; loreReset();
  for (let i = 0; i < 240; i++) simStep();
  s.x = world.entry; look.still = 0;
  phase = 'story'; storyT = 0; $('story').hidden = false; beats = makeBeats(); AU.scene('climb');
  follow(1);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  tick(dt);
  quality(dt);
  // the physics runs in fixed steps; draw Sprig where it is between them, so motion is smooth at any refresh rate
  const k = acc / STEP, rx = s.x, ry = s.y;
  const lerpOk = prevS && !rewinding && phase !== 'cine' && Math.hypot(s.x - prevS.x, s.y - prevS.y) < 40;
  if (lerpOk) { s.x = lerp(prevS.x, rx, k); s.y = lerp(prevS.y, ry, k); }
  paint();
  s.x = rx; s.y = ry;
}
requestAnimationFrame(frame);

window.sprig = { get s() { return s; }, set s(v) { s = v; }, world, prog, get sand() { return sand; }, get history() { return history; }, fling, aim, look, toScreen, startJourney, get phase() { return phase; }, get loreNext() { return loreNext; }, get cineT() { return cineT; }, set cineT(v) { cineT = v; }, win };
})();
