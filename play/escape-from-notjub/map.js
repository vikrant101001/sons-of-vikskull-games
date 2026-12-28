/*
  Escape from Notjub: the building. No drawing and no rules in here.
  Metres. x goes right (east), z goes down the screen (south), y is up.
*/
export const W = 48, H = 32, CELL = .25, M = 6;                 // building size, grid cell, margin of ground around it
export const GW = (W + M * 2) / CELL, GH = (H + M * 2) / CELL;
export const cx = x => Math.floor((x + M) / CELL), cz = z => Math.floor((z + M) / CELL);
export const wx = i => (i + .5) * CELL - M, wz = j => (j + .5) * CELL - M;
export const at = (x, z) => cz(z) * GW + cx(x);

const room = (id, name, x, z, w, h, floor, tint, lamps, bright = 1) => ({ id, name, x, z, w, h, floor, tint, lamps, bright });
// lamps: [across, down] count of ceiling lights
export const ROOMS = [
  room('cafe', 'Cafeteria', 0, 0, 13, 10, 'tile', '#8c5f3c', [3, 2]),
  room('kitchen', 'Kitchen', 13, 0, 6, 10, 'tile', '#8fa3a5', [1, 2], .85),
  room('meeting', 'Meeting room', 19, 0, 9, 10, 'carpetB', '#48586b', [2, 2], .8),
  room('director', 'Director', 28, 0, 9, 10, 'wood', '#4d3626', [2, 1], .85),
  room('archive', 'Archive', 37, 0, 11, 10, 'concrete', '#6b6f5e', [3, 1], .7),
  room('corrA', '', 0, 10, 48, 2.5, 'lino', '#5f7378', [9, 1], .75),
  room('office', 'West office', 0, 12.5, 14, 7.5, 'carpet', '#5b6b80', [3, 2], .85),
  room('vc1', '', 14, 12.5, 2.5, 7.5, 'lino', '#5f7378', [1, 1], .7),
  room('server', 'Server room', 16.5, 12.5, 7.5, 7.5, 'lino', '#30404c', [2, 1], .6),
  room('wc', 'Restrooms', 24, 12.5, 8, 7.5, 'tile', '#7fa09b', [2, 1], .75),
  room('vc2', '', 32, 12.5, 2.5, 7.5, 'lino', '#5f7378', [1, 1], .7),
  room('storage', 'Storage', 34.5, 12.5, 6.5, 7.5, 'concrete', '#6b6f5e', [2, 1], .6),
  room('security', 'Security', 41, 12.5, 7, 7.5, 'lino', '#3c4650', [2, 1], .6),
  room('corrB', '', 0, 20, 48, 2.5, 'lino', '#5f7378', [9, 1], .75),
  room('warehouse', 'Loading store', 0, 22.5, 11, 9.5, 'concrete', '#6e6a55', [2, 1], .75),
  room('mail', 'Mail room', 11, 22.5, 6, 9.5, 'lino', '#7a6a50', [1, 2], .7),
  room('lobby', 'Lobby', 17, 22.5, 14, 9.5, 'marble', '#6a5138', [3, 2], .85),
  room('open', 'Open-plan office', 31, 22.5, 17, 9.5, 'carpet', '#5b6b80', [4, 2], .85)
];

// dir 'h': the wall runs left-right. dir 'v': it runs up-down. (x, z) is the middle of the opening.
const D = (x, z, dir, w = 1.5, kind = 'door') => ({ x, z, dir, w, kind });
export const OPENINGS = [
  D(9, 10, 'h'), D(13, 3.5, 'v'), D(16, 10, 'h'), D(21.5, 10, 'h'), D(28, 3.5, 'v'), D(34, 10, 'h'), D(37, 7, 'v'), D(44, 10, 'h'),
  D(5, 12.5, 'h'), D(10, 20, 'h'), D(14, 16, 'v'), D(16.5, 14, 'v'), D(21.5, 20, 'h'), D(26, 12.5, 'h'), D(32, 17, 'v'),
  D(34.5, 14.5, 'v'), D(38, 20, 'h'), D(44.5, 20, 'h', 1.5, 'security'),
  D(5, 22.5, 'h'), D(11, 28, 'v'), D(14, 22.5, 'h'), D(17, 29, 'v'), D(31, 27, 'v'), D(40, 22.5, 'h'),
  D(15.25, 12.5, 'h', 2.5, 'gap'), D(15.25, 20, 'h', 2.5, 'gap'), D(33.25, 12.5, 'h', 2.5, 'gap'), D(33.25, 20, 'h', 2.5, 'gap'), D(24, 22.5, 'h', 5, 'gap'),
  D(24, 32, 'h', 2.5, 'exit'), D(0, 11.25, 'v', 1.5, 'exit'), D(48, 21.25, 'v', 1.5, 'exit'),
  ...[3, 7, 10.5, 23.5, 32.5, 42].map(x => D(x, 0, 'h', 2, 'window')), ...[14, 19.5, 28.5, 35, 39, 43].map(x => D(x, 32, 'h', 2, 'window')),
  D(0, 2, 'v', 1.5, 'window'), D(0, 16, 'v', 2, 'window'), D(0, 27, 'v', 2, 'window'), D(48, 27, 'v', 2, 'window'), D(48, 4, 'v', 2, 'window')
];
const EXIT_NAMES = ['Main entrance', 'West fire exit', 'East fire exit'];

/* furniture: footprint [across, deep] and height: 2 blocks sight, 1 is cover when crouching, 0 is walked over */
const KIND = {
  cafetable: [1.9, 1.9, 1], counter: [0, .7, 1], fridge: [.85, .8, 2], stove: [.9, .7, 1], shelf: [2.4, .5, 2], meeting: [5.4, 2.8, 1],
  cabinet: [1, .5, 1], execdesk: [2.2, 1, 1], sofa: [2.1, .9, 1], lowtable: [1.2, .7, 1], plant: [.6, .6, 1], desk: [1.6, .8, 1], pod: [3.2, 2.6, 1],
  printer: [.8, .65, 1], racks: [3.2, 1, 2], cooler: [1.2, .6, 1], stall: [1.15, 1.6, 2], sinks: [0, .6, 1], crates: [1.4, 1.4, 1], stack: [1.6, 1.6, 2],
  monitors: [4, .9, 1], lockers: [1.8, .5, 2], table: [2, 1, 1], reception: [4, .95, 1], column: [.7, .7, 2], vending: [1, .8, 2], bench: [1.6, .45, 1],
  sideboard: [1.5, .5, 1], debris: [1.4, 1, 0], bag: [.5, .4, 0], fallen: [.8, .8, 0], bin: [.4, .4, 1], rug: [4, 2.6, 0], board: [2.4, .1, 0], boxes: [.9, .7, 1], papers: [1, 1, 0], chair: [.5, .5, 0]
};
const F = (type, x, z, r = 0, w) => { const k = KIND[type]; return { type, x, z, r, w: w || k[0], d: k[1], h: k[2] }; };
export const FURNITURE = [
  // what people dropped when they ran
  F('debris', 24.4, 27.4), F('debris', 28.6, 11.4, 1), F('debris', 9.2, 21.2), F('bag', 25.6, 23.4, 1), F('bag', 12.6, 11.6), F('bag', 41.4, 25), F('bag', 33.2, 16.2, 1), F('fallen', 8.2, 5.1), F('fallen', 42.6, 25.2, 1), F('fallen', 6.4, 14.1), F('fallen', 25.9, 7.2, 1), F('fallen', 22.6, 23.9),
  // cafeteria
  F('cafetable', 2.9, 3), F('cafetable', 6.4, 3), F('cafetable', 9.9, 3), F('cafetable', 2.9, 7.2), F('cafetable', 6.4, 7),
  F('vending', 11.9, 9.4, 2), F('vending', 10.8, 9.4, 2), F('counter', 12.5, 6.6, 3, 2.6), F('sideboard', .45, 5.2, 1), F('plant', 12.4, .6), F('plant', .6, 9.4), F('bin', 7.6, 9.6),
  // kitchen
  F('counter', 18.5, 2.4, 3, 3.6), F('stove', 18.5, 4.8, 3), F('fridge', 18.4, 5.9, 3), F('counter', 15.6, .55, 0, 3.6), F('counter', 16, 4.7, 1, 2.4), F('shelf', 13.45, 7.2, 1),
  // meeting
  F('meeting', 23.5, 4.5), F('cabinet', 19.5, 7.5, 1), F('plant', 27.4, 9.4), F('board', 23.5, 9.8, 2), F('plant', 19.6, .6),
  // director
  F('rug', 32.5, 5.4), F('execdesk', 32.5, 2.9), F('shelf', 29.9, .45), F('shelf', 35.3, .45), F('sofa', 28.7, 7.4, 1), F('lowtable', 30.3, 7.4, 1), F('cabinet', 36.5, 4, 3), F('plant', 36.4, 9.4), F('chair', 31.8, 4.4, 2), F('chair', 33.3, 4.4, 2),
  // archive
  ...[39.7, 41.6, 43.5, 45.4].flatMap(x => [F('shelf', x, 2.4, 1), F('shelf', x, 5, 1)]), F('desk', 47, 8.4, 3), F('boxes', 38, .9), F('boxes', 38, 9.4), F('papers', 42.5, 7.6),
  // corridors
  F('bench', 18.7, 10.45), F('plant', 24, 12), F('bench', 30.8, 10.45), F('plant', 39.6, 12.05), F('bench', 3, 20.45), F('plant', 7.6, 22.05), F('bench', 28.3, 20.45), F('bin', 35.6, 22.1), F('papers', 36, 11.3), F('papers', 12, 21.3), F('papers', 42.5, 21.4),
  // west office
  F('pod', 3.8, 16.2), F('pod', 8.9, 16.2), F('cabinet', .5, 13.6, 1), F('printer', 13.3, 13.2, 3), F('plant', 13.4, 19.4), F('cabinet', 1.2, 19.5, 2), F('cabinet', 2.3, 19.5, 2), F('board', 9.5, 12.7), F('papers', 6.3, 18.6), F('bin', 6.3, 13.1),
  // server room
  F('racks', 20.3, 14.9), F('racks', 20.3, 17.4), F('cooler', 23.5, 16.2, 3), F('cabinet', 17.05, 19.2, 1),
  // restrooms
  F('stall', 24.95, 19.05, 2), F('stall', 26.1, 19.05, 2), F('stall', 27.25, 19.05, 2), F('stall', 28.4, 19.05, 2), F('sinks', 29.6, 13, 0, 3.2), F('bin', 24.6, 13),
  // storage
  F('shelf', 37.4, 13), F('shelf', 40.5, 15.6, 3), F('stack', 37.8, 16.5), F('desk', 35.1, 18, 1), F('boxes', 40.3, 18.6), F('boxes', 39.9, 13.1),
  // security
  F('monitors', 44.5, 13.2), F('lockers', 41.45, 16, 1), F('desk', 47.2, 17, 3), F('cabinet', 47, 19.5, 2), F('bin', 41.6, 18.9),
  // loading store
  F('stack', 7.4, 26.2), F('crates', 1.6, 25), F('crates', 3.4, 25.4), F('shelf', 3.2, 31.45, 2), F('shelf', 6.2, 31.45, 2), F('stack', 2.6, 28.8), F('boxes', 9.6, 23.3), F('crates', 7.3, 29), F('papers', 5, 27.4), F('cabinet', 10.5, 25.4, 3),
  // mail room
  F('shelf', 11.45, 24.8, 1), F('table', 14.2, 26.2), F('boxes', 16.3, 24.6), F('boxes', 16.3, 25.7), F('shelf', 12.6, 31.45, 2), F('bin', 16.5, 31.4),
  F('cabinet', 16.55, 27.4, 3),
  // lobby
  F('reception', 19.9, 26, 1), F('column', 22, 29.6), F('column', 27, 25.2), F('column', 27, 29.6), F('sofa', 30.2, 29.8, 3), F('sofa', 30.2, 24.4, 3), F('lowtable', 28.8, 29.8, 1), F('plant', 17.7, 31.3), F('plant', 30.4, 31.4), F('plant', 17.7, 23.2), F('rug', 24, 30.1), F('board', 17.2, 26, 1),
  // open-plan office
  F('pod', 35, 27.2), F('pod', 40, 27.2), F('pod', 45, 27.2), F('printer', 33, 23.2), F('cabinet', 35, 23.1), F('cabinet', 36.1, 23.1), F('plant', 47.4, 23.2), F('plant', 31.7, 31.4), F('cabinet', 41.2, 31.5, 2), F('board', 45, 22.75), F('papers', 42.5, 29.6), F('bin', 37.4, 30.4)
];
export const PHONES = [
  { x: .5, z: 5.2, y: .82, room: 'cafe', name: 'Cafeteria phone' },
  { x: 33.2, z: 2.9, y: .78, room: 'director', name: 'Director\'s phone' },
  { x: 19.9, z: 27.2, y: .8, room: 'lobby', name: 'Reception phone' }
];
export const MONITORS = { x: 44.5, z: 14.2 };
export const STARTS = [[4.4, 5], [14.7, 6.6], [22, 8], [35, 5.8], [40.6, 8], [6.2, 18.6], [18, 16.2], [30, 16.2], [42.5, 30], [9.4, 30], [15.6, 30]];
export const KILLER_START = [24, 25];

// drawers and doors that can be opened and searched: [across, deep, facing, height, width] on each kind of furniture
const BOXES = {
  cabinet: ['filing cabinet', [.24, .23, 1, .37, .42]], sideboard: ['sideboard', [.37, .22, 1, .45, .6]], counter: ['kitchen drawer', [.3, .28, 1, .55, .5]], desk: ['desk drawer', [.55, .27, 1, .42, .36]],
  pod: ['desk drawer', [1.3, .66, 1, .32, .32], [-.3, -.66, -1, .32, .32]], execdesk: ['desk drawer', [.78, -.42, -1, .42, .42], [-.78, -.42, -1, .42, .42]],
  reception: ['reception drawer', [-.9, -.4, -1, .5, .5], [1.6, -.4, -1, .5, .4]], monitors: ['desk drawer', [0, .4, 1, .55, .6]], lockers: ['locker', [-.22, .23, 1, .5, .4]]
};
export const BOXLIST = FURNITURE.flatMap(f => (BOXES[f.type] || []).slice(1).map(([lx, lz, s, y, w]) => {
  const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][f.r], c = Math.round(Math.cos(a)), n = Math.round(Math.sin(a)), x = f.x + lx * c + lz * n, z = f.z - lx * n + lz * c;
  return { kind: 'box', type: f.type, name: BOXES[f.type][0], x, z, dx: s * n, dz: s * c, y, w, room: ROOMS.find(r => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h).id };
}));

export const roomAt = (x, z) => ROOMS.find(r => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h);

/* ---------- built once: walls and grids ---------- */
const nx = W / CELL, nz = H / CELL;
const HL = new Map(), VL = new Map();                            // wall lines: 1 wall, 2 window, 0 nothing
const lineOf = (m, k, n) => { if (!m.has(k)) m.set(k, new Uint8Array(n)); return m.get(k); };
for (const r of ROOMS) {
  for (const z of [r.z, r.z + r.h]) lineOf(HL, z, nx).fill(1, r.x / CELL, (r.x + r.w) / CELL);
  for (const x of [r.x, r.x + r.w]) lineOf(VL, x, nz).fill(1, r.z / CELL, (r.z + r.h) / CELL);
}
for (const o of OPENINGS) {
  const l = o.dir === 'h' ? HL.get(o.z) : VL.get(o.x), c = o.dir === 'h' ? o.x : o.z;
  l.fill(o.kind === 'window' ? 2 : 0, Math.round((c - o.w / 2) / CELL), Math.round((c + o.w / 2) / CELL));
}
export const WALLS = [];                                         // { dir, k: line position, a, b, win }
for (const [m, dir] of [[HL, 'h'], [VL, 'v']]) for (const [k, l] of m)
  for (let i = 0; i < l.length;) { const t = l[i]; let j = i; while (j < l.length && l[j] === t) j++; if (t) WALLS.push({ dir, k, a: i * CELL, b: j * CELL, win: t === 2 }); i = j; }

export const tall = new Uint8Array(GW * GH), low = new Uint8Array(GW * GH), glass = new Uint8Array(GW * GH);
const solid = new Uint8Array(GW * GH);
const fillRect = (g, x0, z0, x1, z1, v = 1) => {
  for (let j = cz(z0 + .01); j <= cz(z1 - .01); j++) for (let i = cx(x0 + .01); i <= cx(x1 - .01); i++) if (i >= 0 && j >= 0 && i < GW && j < GH) g[j * GW + i] = v;
};
solid.fill(1); fillRect(solid, 0, 0, W, H, 0);
export const wallRect = (w, t = .25) => w.dir === 'h' ? [w.a, w.k - t, w.b, w.k + t] : [w.k - t, w.a, w.k + t, w.b];
for (const w of WALLS) { const r = wallRect(w); fillRect(solid, ...r); fillRect(tall, ...r); if (w.win) fillRect(glass, ...r); }
// corners, so sight can't slip through where two walls meet
for (const a of WALLS) for (const e of [a.a, a.b]) { const [x, z] = a.dir === 'h' ? [e, a.k] : [a.k, e]; if (WALLS.some(b => b.dir !== a.dir && b.k === e && b.a <= a.k && b.b >= a.k)) { fillRect(tall, x - .25, z - .25, x + .25, z + .25); fillRect(solid, x - .25, z - .25, x + .25, z + .25); } }
export const wallsOnly = tall.slice();                           // before the tall furniture goes in
for (const f of FURNITURE) {
  if (!f.h) continue;
  const w = f.r % 2 ? f.d : f.w, d = f.r % 2 ? f.w : f.d, r = [f.x - w / 2, f.z - d / 2, f.x + w / 2, f.z + d / 2];
  fillRect(solid, ...r); fillRect(f.h === 2 ? tall : low, ...r);
}
const cellsOf = (o, t = .25) => { const g = new Uint8Array(GW * GH), out = []; fillRect(g, ...(o.dir === 'h' ? [o.x - o.w / 2, o.z - t, o.x + o.w / 2, o.z + t] : [o.x - t, o.z - o.w / 2, o.x + t, o.z + o.w / 2])); g.forEach((v, i) => v && out.push(i)); return out; };
export const DOORS = OPENINGS.filter(o => ['door', 'security', 'exit'].includes(o.kind)).map((o, i) => ({ ...o, i, cells: cellsOf(o) }));
let en = 0;
for (const d of DOORS) if (d.kind === 'exit') {
  d.name = EXIT_NAMES[en++];
  const [ox, oz] = d.dir === 'h' ? [0, 1] : [d.x === 0 ? -1 : 1, 0];
  d.out = [ox, oz];
  fillRect(solid, ...(d.dir === 'h' ? [d.x - d.w / 2, H, d.x + d.w / 2, H + 3] : [Math.min(d.x, d.x + ox * 3), d.z - d.w / 2, Math.max(d.x, d.x + ox * 3), d.z + d.w / 2]), 0);
}
// walkable for a person's middle: everything solid, grown by one cell
export const walk = new Uint8Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  let b = 0;
  for (let q = -1; q <= 1 && !b; q++) for (let p = -1; p <= 1; p++) { const a = i + p, c = j + q; if (a < 0 || c < 0 || a >= GW || c >= GH || solid[c * GW + a]) { b = 1; break; } }
  walk[j * GW + i] = b ? 0 : 1;
}
