/*
  Sprig: the rules of the world, with no drawing in here.
  y grows downward. Everything runs in fixed steps so a rewind replays exactly.
*/
(function (root) {
'use strict';

const G = 1300, R = 18, MAXV = 1050, STEP = 1 / 120, THORN = 4;
const FLOOR = 2880, TOPY = -14900, LW = 3400;              // the forest floor, the top of the giant oak, the width

/* ---------- shapes ---------- */

// A limb follows a centre line, tapering from thickness t0 to t1.
function limb(pts, t0, t1) {
  const n = pts.length, len = [0];
  for (let k = 1; k < n; k++) len[k] = len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  const top = [], bot = [];
  for (let k = 0; k < n; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const h = (t0 + (t1 - t0) * len[k] / len[n - 1]) / 2;
    top.push([pts[k][0] + nx * h, pts[k][1] + ny * h]); bot.unshift([pts[k][0] - nx * h, pts[k][1] - ny * h]);
  }
  return top.concat(bot);
}
const br = (x0, y, x1, lift = 18, bend = 0, thick = 28) =>
  limb(Array.from({ length: 8 }, (_, i) => { const k = i / 7; return [x0 + (x1 - x0) * k, y - lift * k * k - bend * Math.sin(Math.PI * k)]; }), thick, 9);
const plank = (x0, x1, y, h = 10, s = 'plank') => ({ s, p: [[x0, y], [x1, y], [x1, y + h], [x0, y + h]] });
function bridgePlanks(x0, y0, x1, y1, sag) {
  const n = Math.max(4, Math.round(Math.abs(x1 - x0) / 30)), out = [];
  for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k + sag * Math.sin(Math.PI * k); out.push(plank(x - 13, x + 13, y, 8)); }
  return out;
}

/* ---------- the level: a forest floor, then six crossings of the forest up to the top of the giant oak ---------- */

function makeLevel() {
  let seed = 20261227;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, jit = a => (rnd() * 2 - 1) * a;
  const lerp = (a, b, t) => a + (b - a) * t;
  const diff = y => Math.max(0, Math.min(1, (FLOOR - 300 - y) / (FLOOR - 300 - TOPY)));   // 0 low down, 1 at the top
  const ground = [], moss = [], shrooms = [], birds = [], decor = [], bridges = [], trunks = [], route = [];
  const tree = (x, w, top, cr, kind) => { const a = [x, w, top, cr, kind], t = { x, w, top, cr, kind, a }; trunks.push(a); return t; };
  const edge = (t, side) => t.x + side * t.w * .42;
  const put = (s, p, tag) => { ground.push({ s, p }); if (tag) route.push(tag); };

  // a branch whose walking surface is at `top` around its middle
  function branch(t, side, top, len, style, thick) {
    const d = diff(top);
    thick = thick || lerp(30, 19, d) * (t.kind === 'pine' ? .85 : 1);
    const x0 = edge(t, side), x1 = x0 + side * len;
    const S = { straight: [10, 0], up: [38, 0], arch: [6, 15], droop: [-20, 6], fork: [10, 0], kink: [8, 0] }[style] || [10, 0];
    const y = top + S[0] / 4 + S[1] + (thick + 9) / 4;
    if (style === 'kink') put('wood', limb([[x0, y], [x0 + side * len * .35, y - 12], [x0 + side * len * .68, y + 5], [x1, y - 12]], thick, 9));
    else put('wood', br(x0, y, x1, S[0], S[1], thick));
    if (style === 'fork') {                                                  // a thinner limb rising off it: a perch above
      const xm = x0 + side * len * .45, ym = y - (thick + 9) / 4;
      put('wood', limb([[xm, ym], [xm + side * len * .2, ym - 38], [xm + side * len * .42, ym - 70]], 15, 7));
    }
    return { x: (x0 + x1) / 2, tip: x1, top };
  }
  function fungus(t, side, top, size) {                                      // a bracket fungus shelf on the trunk
    const x0 = t.x + side * (t.w / 2 - 6);
    put('fungus', [[x0, top + 22], [x0, top], [x0 + side * size * .7, top - 2], [x0 + side * size, top + 5], [x0 + side * size * .82, top + 14], [x0 + side * size * .4, top + 21]]);
    return { x: x0 + side * size * .55, tip: x0 + side * size, top };
  }
  function leafpad(t, side, top, len) {                                      // a big leaf on a stalk
    const x0 = edge(t, side), cxp = x0 + side * len * .6, rx = len * .45, pts = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pts.push([cxp + Math.cos(a) * rx, top + 6 + Math.sin(a) * (Math.sin(a) < 0 ? 6 : 8)]); }
    put('leafpad', pts);
    decor.push(['stalk', x0, top + 18, cxp - side * rx * .8, top + 8]);
    return { x: cxp, tip: cxp + side * rx, top };
  }
  function nest(t, side, top) {
    const x = edge(t, side) + side * 26;
    put('wood', br(edge(t, side) - side * 4, top + 22, x + side * 10, 2, 0, 16));
    put('nest', [[x - 33, top], [x + 33, top], [x + 27, top + 17], [x - 27, top + 17]]);
    return { x, tip: x + side * 33, top };
  }
  function rungs(t, top, n, dy, off) {                                       // steps nailed to the trunk
    let last;
    for (let i = 0; i < n; i++) { const x = t.x + (i % 2 ? off : -off), y = top - i * dy; ground.push(plank(x - 23, x + 23, y, 9, 'rung')); last = { x, tip: x, top: y }; }
    return last;
  }
  function mossWall(t, side, y0, y1) {
    const xe = t.x + side * (t.w / 2 - 2);
    moss.push([[xe, y0], [xe + side * 11, y0 + 10], [xe + side * 11, y1 - 10], [xe, y1]]);
    return { x: xe + side * 20, tip: xe + side * 11, top: y0 + 20 };
  }
  function basket(x, top, ropeTo) {
    put('basket', [[x - 29, top], [x + 29, top], [x + 22, top + 26], [x - 22, top + 26]]);
    decor.push(['rope', x, top, ropeTo]);
    return { x, tip: x, top };
  }
  const crate = (x, top, sz) => put('crate', [[x - sz / 2, top], [x + sz / 2, top], [x + sz / 2, top + sz], [x - sz / 2, top + sz]]);
  function treehouse(t, x0, x1, top) {
    ground.push(plank(x0, x1, top, 16, 'plank'));
    put('wood', br(edge(t, Math.sign(x0 - t.x) || -1), top + 30, x0 + 20, -10, 0, 18));
    decor.push(['house', t.x, top, x0, x1], ['rails', x0, x1, top]);
  }
  const shroom = (x, fromY, ang, pow, r = 26, h = 30) => shrooms.push([x, r, h, fromY, ang, pow]);
  // a mushroom aimed to throw Sprig from (x, top) onto (tx, ttop), at `elev` degrees above the horizon
  function aimShroom(x, top, tx, ttop, elev) {
    const capY = top - 30 - 26 - R, dx = tx - x, dy = (ttop - R) - capY, a = elev * Math.PI / 180, dir = Math.sign(dx);
    const adx = Math.abs(dx);
    for (let e = 45; e < 88; e++) {                       // the lowest angle that gets there without an absurd throw
      const b = e * Math.PI / 180, ca = Math.cos(b), q = adx * Math.tan(b) + dy;
      if (q <= 0) continue;
      const v = Math.sqrt(G * adx * adx / (2 * ca * ca * q));
      const apex = v * v * Math.sin(b) * ca / G;               // reach the top of the arc before the target, so Sprig drops onto it
      if (v < 1500 && apex < adx * .7) return shroom(x, top - 5, dir * (90 - e), v);
    }
    void a; throw Error('mushroom cannot reach ' + x + ',' + top);
  }
  const bird = (path) => birds.push(path);

  // gap, rise, branch length and step height all get harder going up
  const gap = d => lerp(130, 250, d) + jit(20);
  const step = d => lerp(125, 205, d) + jit(12);
  const blen = d => lerp(185, 85, d) + jit(15);
  const pick = (d, list) => list[Math.floor(rnd() * list.length)];

  /* --- the trees --- */
  // the giant oak at the right edge is the climb's backbone; the old pine at the left is the other turning point
  const GIANT = tree(3030, 320, 0, 480, 'oak');
  const PINE = tree(330, 120, 0, 320, 'pine');
  const FIRST = tree(640, 56, 1640, 210, 'birch');

  /* --- the clearing: the floor, then up the first (small) tree --- */
  put('earth', [[-1500, 2884], [200, 2880], [420, 2886], [640, 2880], [900, 2884], [1200, 2878], [1500, 2884], [1800, 2880], [2100, 2886], [2500, 2880], [2900, 2884], [5000, 2880], [5000, 3400], [-1500, 3400]]);
  put('log', limb([[250, 2858], [360, 2855], [470, 2857]], 50, 46));
  put('stump', [[790, 2888], [794, 2806], [858, 2806], [862, 2888]]);
  put('rock', [[1040, 2892], [1050, 2810], [1090, 2774], [1150, 2780], [1180, 2820], [1186, 2892]]);
  put('rock', [[1500, 2892], [1508, 2840], [1540, 2826], [1572, 2842], [1580, 2892]]);
  put('log', limb([[1900, 2878], [2040, 2826], [2180, 2770]], 40, 28));
  put('stump', [[2420, 2888], [2424, 2790], [2500, 2790], [2504, 2888]]);
  shroom(1320, 2800, 18, 1000);                                              // a mushroom pointing up the first tree's way
  shroom(2300, 2800, -24, 1120);
  let H = 2760, at = branch(FIRST, -1, 2730, 150, 'straight');
  const firstSteps = [['r', 'arch'], ['l', 'up'], ['r', 'straight'], ['l', 'fork'], ['r', 'arch'], ['l', 'straight'], ['r', 'up']];
  for (const [sd, st] of firstSteps) { H -= 140 + jit(8); at = branch(FIRST, sd === 'r' ? 1 : -1, H, 160 + jit(15), st); }
  fungus(FIRST, -1, 2600, 60);

  /* --- a crossing at height H through the trees in xs, in direction dir --- */
  function crossing(dir, xs, kinds, conns) {
    let lifted = false;
    xs.forEach((x, i) => {
      if (lifted) H += 150 + jit(30);                                  // after a lift, the next tree is a hop down
      const d = diff(H), kind = kinds[i % kinds.length];
      const w = { oak: 96, pine: 74, birch: 56, beech: 112 }[kind] + jit(8);
      let conn = conns[i] || 'jump', top = H + jit(25), len;
      lifted = conn === 'bird' || conn === 'shroom';
      const reach = conn === 'bird' || conn === 'shroom' ? 380 : 0;       // these lift you higher than a jump can
      const t = tree(x, w, H - reach - 300 - rnd() * 160, { oak: 250, pine: 220, birch: 190, beech: 270 }[kind] + jit(20), kind);
      const entryEdge = edge(t, -dir), span = Math.abs(entryEdge - at.tip);
      if (conn === 'bridge') {
        len = Math.min(110, span * .3);
        const tip = entryEdge - dir * len, bx0 = at.tip - dir * 12, bx1 = tip + dir * 30;
        top = at.top;
        ground.push(...bridgePlanks(bx0, at.top, bx1, top, 22));
        bridges.push([bx0, at.top, bx1, top, 22]);
      } else if (conn === 'bird') {                                     // too high to jump: ride the bird up
        len = Math.min(120, span * .3);
        const tip = entryEdge - dir * len;
        top = at.top - 380;
        bird({ path: 'line', ax: at.tip + dir * 90, ay: at.top - 16, bx: tip - dir * 80, by: top - 10, period: Math.hypot(tip - at.tip, 380) / 90 + 2.6, ph: rnd() });
      } else if (conn === 'shroom') {                                   // too high to jump: the mushroom throws you up
        len = Math.max(70, Math.min(140, span - 380));
        top = at.top - 380;
        const tx = entryEdge - dir * Math.max(len * .55, 40);
        const sx = dir > 0 ? Math.min(at.tip + dir * 70, tx - 200) : Math.max(at.tip + dir * 70, tx + 200);   // far enough back to arc onto it
        aimShroom(sx, at.top, tx, top, 45);
        put('wood', br(at.tip - dir * 10, at.top + 9, sx + dir * 45, 0, 0, 22));   // a branch carrying it out over the gap
      } else if (conn === 'basket') {
        len = Math.max(60, (span - 60) / 2 - gap(d) * .4);
        const bx = at.tip + dir * (span - len) / 2;
        basket(bx, at.top - 70, at.top - 520);
        top = at.top - 150;
      } else len = Math.max(60, span - gap(d));
      len = Math.min(len, 260);
      at = branch(t, -dir, top, len, pick(d, kind === 'pine' ? ['droop', 'straight', 'kink'] : ['straight', 'arch', 'kink', 'fork', 'up']));
      // a foothold above the entry branch, near the trunk, then the way out on the other side
      const mid = rnd();
      if (d > .15 && mid < .14) at = fungus(t, -dir, at.top - step(d) * .85, lerp(64, 44, d));
      else if (d > .1 && mid < .24) at = leafpad(t, -dir, at.top - step(d) * .85, lerp(110, 80, d));
      else if (mid < .32) at = nest(t, -dir, at.top - step(d) * .85);
      const exitTop = at.top - lerp(40, 95, d) + jit(15);
      at = branch(t, dir, exitTop, Math.min(250, blen(d) + 50), pick(d, kind === 'pine' ? ['droop', 'straight'] : ['straight', 'arch', 'up', 'kink']));
      H = at.top;
    });
  }
  /* --- climbing a tall tree, sides strictly alternating so nothing sits right on top of the last foothold --- */
  function climb(t, to, kinds, exitSide) {
    let side = -exitSide, i = 0, sides = 0;
    const maxLen = s => s > 0 ? Math.min(260, LW - 10 - edge(t, 1)) : 260;
    while (i < to || side === exitSide) {
      const d = diff(H), k = kinds[i % kinds.length];
      H -= step(d);
      if (k === 'rungs') { at = rungs(t, H, 3, step(d) * .75, 54); H = at.top; side = -side; sides++; i++; }
      else if (k === 'moss') { at = mossWall(t, side, H - 50, H + 60); }
      else if (k === 'fungus') at = fungus(t, side, H, lerp(72, 46, d));
      else if (k === 'leaf') at = leafpad(t, side, H, lerp(130, 90, d));
      else if (k === 'nest') at = nest(t, side, H);
      else at = branch(t, side, H, Math.min(maxLen(side), blen(d) + 30), k);
      side = -side; i++;
      if (i > 60) break;
    }
    at = branch(t, exitSide, H - step(diff(H)) * .8, 250, 'straight'); H = at.top;
    t.a[2] = Math.min(t.a[2], H - 160);                             // the tree is always taller than its last branch
  }

  let cn = 0; const CL = () => [5, 5, 5, 6, 6, 6, 8][cn++];
  const giantSteps = [['straight', 'rungs', 'fungus', 'arch', 'moss', 'fork', 'straight', 'nest'], ['fungus', 'arch', 'rungs', 'moss', 'nest', 'straight', 'leaf', 'fork'],
    ['moss', 'fungus', 'rungs', 'kink', 'nest', 'fungus', 'arch', 'moss'], ['rungs', 'fungus', 'moss', 'kink', 'fungus', 'rungs', 'moss', 'nest']];
  const pineSteps = [['straight', 'fungus', 'rungs', 'droop', 'moss', 'kink', 'leaf', 'straight'], ['rungs', 'fungus', 'moss', 'kink', 'nest', 'droop', 'leaf', 'fungus'],
    ['fungus', 'moss', 'rungs', 'kink', 'fungus', 'droop', 'moss', 'nest']];
  // 1: right across the forest from the first tree to the giant oak
  crossing(1, [1180, 1720, 2240, 2620], ['oak', 'pine', 'beech', 'birch'], ['jump', 'bridge', 'jump', 'shroom']);
  climb(GIANT, CL(), giantSteps[0], -1);
  // 2: back left to the old pine, past a treehouse
  crossing(-1, [2420, 1880, 1340, 860], ['beech', 'oak', 'birch', 'pine'], ['jump', 'bird', 'basket', 'jump']);
  climb(PINE, CL(), pineSteps[0], 1);
  // 3: right again
  crossing(1, [960, 1520, 2080, 2600], ['birch', 'beech', 'pine', 'oak'], ['jump', 'shroom', 'basket', 'bridge']);
  climb(GIANT, CL(), giantSteps[1], -1);
  // 4: left, smaller footholds
  crossing(-1, [2440, 1900, 1320, 780], ['pine', 'oak', 'beech', 'birch'], ['bird', 'jump', 'shroom', 'basket']);
  climb(PINE, CL(), pineSteps[1], 1);
  // 5: right
  crossing(1, [900, 1460, 2020, 2580], ['oak', 'birch', 'beech', 'pine'], ['bridge', 'bird', 'jump', 'shroom']);
  climb(GIANT, CL(), giantSteps[2], -1);
  // 6: left, the last time across, to the old pine
  crossing(-1, [2420, 1860, 1300, 760], ['beech', 'pine', 'oak', 'birch'], ['shroom', 'basket', 'bird', 'jump']);
  climb(PINE, CL(), pineSteps[2], 1);
  // 7: right, then the final climb up the giant oak
  crossing(1, [940, 1500, 2060, 2600], ['birch', 'oak', 'pine', 'beech'], ['bird', 'jump', 'shroom', 'bird']);
  climb(GIANT, CL(), giantSteps[3], -1);
  // the top: a wide bough in the crown, and the view
  GIANT.a[2] = H + 150;                                           // the crown sits just below: the last jump breaks out above the leaves
  const goalX = at.x - 40;

  // a few trees that are only there to be looked at, filling the gaps
  for (const [x, top, kind] of [[150, 1500, 'birch'], [1460, 2350, 'pine'], [3300, 1900, 'birch'], [2000, -3600, 'beech'], [1250, -6000, 'oak'], [600, -2300, 'birch'], [1700, -5100, 'pine'], [2300, -6300, 'birch'], [700, -6200, 'beech']]) tree(x, 60 + jit(10), top, 180 + jit(30), kind);
  trunks.sort((a, b) => a[1] - b[1] || b[2] - a[2]).reverse();                // thick and tall at the back

  return { w: LW, h: 3000, top: TOPY, ground, trunks, decor, bridges, moss, thorns: [], logs: [], water: [], shrooms, birds,
           start: [160, 2800], dew: [], flowers: [], goal: [goalX, H - 60], entry: -60, route };
}
const LEVEL = makeLevel();

/* ---------- geometry ---------- */

function chaikin(pts, n) {
  for (let k = 0; k < n; k++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      out.push([p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]);
    }
    pts = out;
  }
  return pts;
}
function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
  }
  return c;
}
function body(pts, mat, kind, smooth) {
  pts = chaikin(pts, smooth);
  const b = { pts, mat, kind, segs: [], minx: 1e9, miny: 1e9, maxx: -1e9, maxy: -1e9 };
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-6) continue;
    let nx = (by - ay) / len, ny = -(bx - ax) / len;
    if (inside(pts, (ax + bx) / 2 + nx * .6, (ay + by) / 2 + ny * .6)) { nx = -nx; ny = -ny; }
    b.segs.push({ ax, ay, bx, by, ex: bx - ax, ey: by - ay, l2: len * len, nx, ny,
      minx: Math.min(ax, bx), maxx: Math.max(ax, bx), miny: Math.min(ay, by), maxy: Math.max(ay, by) });
    b.minx = Math.min(b.minx, ax); b.maxx = Math.max(b.maxx, ax); b.miny = Math.min(b.miny, ay); b.maxy = Math.max(b.maxy, ay);
  }
  return b;
}

const SMOOTH = { earth: 2, plank: 0, rung: 0, crate: 0, basket: 0, nest: 1, fungus: 1, leafpad: 0 };
const CELL = 160, cellKey = (cx, cy) => (cx + 2000) * 100000 + (cy + 2000);

function buildWorld() {
  const L = LEVEL, w = { w: L.w, h: L.h, top: Math.min(L.top, L.goal[1] - 500), bodies: [], shrooms: [], logs: [], waters: [], dews: [], flowers: [], birds: [] };
  const add = b => { b.i = w.bodies.length; w.bodies.push(b); return b; };
  L.ground.forEach(g => { add(body(g.p, 'ground', 'static', SMOOTH[g.s] ?? 1)).style = g.s; });
  w.trunks = L.trunks; w.entry = L.entry; w.decor = L.decor || []; w.bridges = L.bridges || [];
  const solid = w.bodies.slice();
  // the first solid surface straight down from (x, y)
  w.ground = (x, y) => {
    let best = L.h;
    for (const b of solid) {
      if (x < b.minx || x > b.maxx || b.maxy < y) continue;
      for (const g of b.segs) {
        if (g.ax === g.bx || (g.ax - x) * (g.bx - x) > 0) continue;
        const yy = g.ay + (x - g.ax) / (g.bx - g.ax) * (g.by - g.ay);
        if (yy >= y && yy < best) best = yy;
      }
    }
    return best;
  };

  // mushrooms grow on the first surface below where they're listed, and throw Sprig the way their cap leans
  L.shrooms.forEach(([x, r, h, from, ang = 0, pow = 1080], i) => {
    const a = ang * Math.PI / 180, m = { i, x, r, h, base: w.ground(x, from), cy: 0, ang: a, pow, dx: Math.sin(a), dy: -Math.cos(a) };
    m.cy = m.base - m.h;
    w.shrooms.push(m);
    add(body([[m.x - 7, m.cy + 4], [m.x + 7, m.cy + 4], [m.x + 8, m.base + 6], [m.x - 8, m.base + 6]], 'ground', 'static', 0)).style = 'stem';
    w.bodies[w.bodies.length - 1].stem = i;
  });
  L.moss.forEach(p => add(body(p, 'moss', 'static', 1)));
  L.thorns.forEach(p => add(body(p, 'thorn', 'static', 1)));
  // birds: a flat back to stand on, flying a fixed path
  L.birds.forEach((p, i) => { const b = add(body([[-36, 0], [36, 0], [29, 12], [-29, 12]], 'ground', 'bird', 1)); Object.assign(b, p, { bird: i }); w.birds.push(b); });
  L.water.forEach(([x, y, ww, hh]) => w.waters.push({ x, y, w: ww, h: hh }));
  w.goal = { x: L.goal[0], y: w.ground(L.goal[0], L.goal[1]) };
  w.start = { x: L.start[0], y: w.ground(L.start[0], L.start[1]) };
  // a grid of which still bodies are near each spot, so collisions only test what's close
  w.grid = new Map(); w.movers = w.bodies.filter(b => b.kind !== 'static');
  const pad = R + THORN + 4;
  for (const b of w.bodies) {
    if (b.kind !== 'static') continue;
    for (let cx = Math.floor((b.minx - pad) / CELL); cx <= Math.floor((b.maxx + pad) / CELL); cx++)
      for (let cy = Math.floor((b.miny - pad) / CELL); cy <= Math.floor((b.maxy + pad) / CELL); cy++) {
        const k = cellKey(cx, cy); if (!w.grid.has(k)) w.grid.set(k, []); w.grid.get(k).push(b);
      }
  }
  return w;
}
const EMPTY = [];
function near(w, x, y) {
  const list = w.grid.get(cellKey(Math.floor(x / CELL), Math.floor(y / CELL))) || EMPTY;
  return w.movers.length ? list.concat(w.movers) : list;
}

/* ---------- state ---------- */

// what a body is made of, for sounds: wood, plank, rung, leafpad, fungus, nest, crate, basket, stump, rock, earth, log, moss, bird
const surface = b => b.kind === 'bird' ? 'bird' : b.mat === 'moss' ? 'moss' : (b.style || b.mat);
function newState(w) {
  const f = w.start;
  return { t: 0, x: f.x + 30, y: f.y - 46, vx: 0, vy: 0, a: 0, w: 0, mode: 'air', cause: '', restT: 0, lowT: 0, on: -1, nx: 0, ny: -1, logs: [] };
}
const snap = s => Object.assign({}, s, { logs: [] });

function birdAt(b, t) {
  const k = t / b.period + b.ph;
  if (b.path === 'loop') { const a = k * Math.PI * 2; return { x: b.cx + Math.cos(a) * b.rx, y: b.cy + Math.sin(a) * b.ry }; }
  const e = (1 - Math.cos(k * Math.PI * 2)) / 2;
  return { x: b.ax + (b.bx - b.ax) * e, y: b.ay + (b.by - b.ay) * e + Math.sin(k * Math.PI * 4) * 4 };
}
const ZERO = { x: 0, y: 0 };
const offset = (w, b, s) => b.kind === 'bird' ? birdAt(b, s.t) : ZERO;
function velocity(w, b, s) {
  if (b.kind !== 'bird') return ZERO;
  const p = birdAt(b, s.t), q = birdAt(b, s.t - .001);
  return { x: (p.x - q.x) * 1000, y: (p.y - q.y) * 1000 };
}

function nearest(g, x, y) {
  let t = ((x - g.ax) * g.ex + (y - g.ay) * g.ey) / g.l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = g.ax + g.ex * t, py = g.ay + g.ey * t;
  return [x - px, y - py];
}

/* ---------- one step ---------- */

function step(w, s, dt, ev, prog) {
  s.t += dt;
  if (s.mode === 'dead' || s.mode === 'won') return;

  if (s.mode === 'rest' || s.mode === 'stuck') {
    const b = w.bodies[s.on];
    if (b && b.kind === 'bird') { const p = birdAt(b, s.t), q = birdAt(b, s.t - dt); s.x += p.x - q.x; s.y += p.y - q.y; }
    if (b && b.kind !== 'static' && !supported(w, s)) { s.mode = 'air'; s.on = -1; s.restT = s.lowT = 0; }
    const target = s.mode === 'stuck' ? Math.atan2(s.nx, -s.ny) : 0;
    s.a = Math.atan2(Math.sin(s.a), Math.cos(s.a));
    let d = target - s.a; d = Math.atan2(Math.sin(d), Math.cos(d));
    s.a += d * Math.min(1, dt * 9);
    if (s.mode !== 'air') return checks(w, s, ev, prog);
  }

  s.vy += G * dt;
  s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt;
  if (s.x < R) { s.x = R; if (s.vx < 0) s.vx *= -.3; }
  if (s.x > w.w - R) { s.x = w.w - R; if (s.vx > 0) s.vx *= -.3; }
  if (collide(w, s, dt, ev)) return;
  checks(w, s, ev, prog);
}

function supported(w, s) {
  for (const b of near(w, s.x, s.y)) {
    if (b.mat === 'thorn') continue;
    const o = offset(w, b, s), x = s.x - o.x, y = s.y - o.y, r = R + 2.5;
    if (x < b.minx - r || x > b.maxx + r || y < b.miny - r || y > b.maxy + r) continue;
    for (const g of b.segs) { const [dx, dy] = nearest(g, x, y); if (dx * dx + dy * dy < r * r) return true; }
  }
  return false;
}

// Returns true when the step ended (death or sticking).
function collide(w, s, dt, ev) {
  let support = null;
  for (let it = 0; it < 3; it++) {
    let hit = false;
    for (const m of w.shrooms) {
      const dx = s.x - m.x, dy = s.y - m.cy, d = Math.hypot(dx, dy);
      if (d < R + m.r && d > 1e-4 && dx * m.dx + dy * m.dy > -4) {
        const nx = dx / d, ny = dy / d;
        s.x = m.x + nx * (R + m.r); s.y = m.cy + ny * (R + m.r);
        if (s.vx * nx + s.vy * ny < 0) {                        // thrown exactly the way the cap leans
          s.vx = m.dx * m.pow; s.vy = m.dy * m.pow; s.w = (m.dx >= 0 ? 1 : -1) * 6;
          ev.push({ type: 'shroom', i: m.i, x: s.x, y: s.y, nx: m.dx, ny: m.dy });
        }
        hit = true;
      }
    }
    for (const b of near(w, s.x, s.y)) {
      const o = offset(w, b, s);
      const r = b.mat === 'thorn' ? R + THORN : R;
      let x = s.x - o.x, y = s.y - o.y;
      if (x < b.minx - r || x > b.maxx + r || y < b.miny - r || y > b.maxy + r) continue;
      for (const g of b.segs) {
        if (x < g.minx - r || x > g.maxx + r || y < g.miny - r || y > g.maxy + r) continue;
        const [dx, dy] = nearest(g, x, y), d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (b.mat === 'thorn') { s.mode = 'dead'; s.cause = 'thorn'; ev.push({ type: 'die', cause: 'thorn' }); return true; }
        const d = Math.sqrt(d2), nx = d > 1e-4 ? dx / d : g.nx, ny = d > 1e-4 ? dy / d : g.ny;
        s.x += nx * (R - d); s.y += ny * (R - d); x = s.x - o.x; y = s.y - o.y;
        if (b.mat === 'moss') {
          Object.assign(s, { mode: 'stuck', on: b.i, nx, ny, vx: 0, vy: 0, w: 0, restT: 0, lowT: 0 });
          ev.push({ type: 'stick', x: s.x, y: s.y, nx, ny, st: surface(b) });
          return true;
        }
        const bv = velocity(w, b, s), rvx = s.vx - bv.x, rvy = s.vy - bv.y, vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -vn, tx = -ny, ty = nx;
          let vt = rvx * tx + rvy * ty;
          const e = imp > 650 ? .1 : 0;
          if (imp > 160) vt *= .35;
          s.vx = bv.x + nx * imp * e + tx * vt; s.vy = bv.y + ny * imp * e + ty * vt;
          if (imp > 260) ev.push({ type: 'bump', x: s.x, y: s.y, nx, ny, imp, st: surface(b) });
        }
        hit = true;
        if (!support || ny < support.ny) support = { b, nx, ny, bv };
      }
    }
    if (!hit) break;
  }
  s.touch = !!support;                                        // for the rolling sound
  if (!support) { s.restT = s.lowT = 0; return false; }
  // rolling along whatever it's touching, and settling down
  const { nx, ny, bv } = support, tx = -ny, ty = nx;
  const rvx = s.vx - bv.x, rvy = s.vy - bv.y, vn = rvx * nx + rvy * ny;
  let vt = rvx * tx + rvy * ty;
  const dec = (ny < -.8 ? 700 : 120) * dt;
  vt = Math.sign(vt) * Math.max(0, Math.abs(vt) - dec);
  s.vx = bv.x + tx * vt + nx * vn; s.vy = bv.y + ty * vt + ny * vn;
  s.w += (vt / R - s.w) * Math.min(1, dt * 25);
  const sp = Math.hypot(rvx, rvy);
  s.restT = ny < -.6 && sp < 70 ? s.restT + dt : 0;
  s.lowT = sp < 45 ? s.lowT + dt : 0;
  if (s.restT > .06 || s.lowT > 1) {
    Object.assign(s, { mode: 'rest', on: support.b.i, vx: 0, vy: 0, w: 0, nx, ny, restT: 0, lowT: 0 });
    ev.push({ type: 'land' });
  }
  return false;
}

function checks(w, s, ev, prog) {
  for (const p of w.waters) if (s.x > p.x && s.x < p.x + p.w && s.y > p.y + 6 && s.y < p.y + p.h + 40) {
    s.mode = 'dead'; s.cause = 'water'; ev.push({ type: 'die', cause: 'water' }); return;
  }
  if (s.y > w.h + 300) { ev.push({ type: 'lost' }); return; }       // fell out of the world: the game quietly puts Sprig back
  if (Math.hypot(s.x - w.goal.x, s.y - (w.goal.y - 40)) < 62) { s.mode = 'won'; ev.push({ type: 'won' }); }
}

function launch(s, vx, vy) {
  s.x += s.nx; s.y += s.ny;
  Object.assign(s, { mode: 'air', vx, vy, w: vx / R * .25, on: -1, restT: 0, lowT: 0 });
}
const canLaunch = s => s.mode === 'rest' || s.mode === 'stuck';

const SIM = { surface, G, R, MAXV, STEP, FLOOR, TOPY, buildWorld, newState, snap, step, launch, canLaunch, birdAt, offset, LEVEL };
root.SIM = SIM;
if (typeof module !== 'undefined') module.exports = SIM;
})(typeof window !== 'undefined' ? window : globalThis);
