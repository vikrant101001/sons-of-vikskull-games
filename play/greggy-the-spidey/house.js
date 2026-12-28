/* Greggy the Spidey: the house. Metres; x goes right, z goes down the plan, y is up.
   One 3D set serves both views: cut open from the front for the bedroom, seen from above for the escape. */
import { T, kit, clamp } from './kit.js';

export const W = 20, D = 14, WALL = 2.8;
const TH = .18, CAP = '#33242f';
const C = { greg: '#5d7f72', hall: '#c79b5a', living: '#a84e42', kitchen: '#dfc787', wash: '#8aa3a6', bath: '#9cc3c1', sis: '#b77a99', par: '#8a7fa8', out: '#d9c9a6' };
export const ROOMS = [
  { n: 'hall', x: 0, z: 6, w: 20, d: 2 }, { n: 'Greggy\'s room', x: 0, z: 8, w: 7, d: 6 }, { n: 'living room', x: 0, z: 0, w: 8, d: 6 }, { n: 'kitchen', x: 8, z: 0, w: 7, d: 6 },
  { n: 'laundry', x: 15, z: 0, w: 5, d: 6 }, { n: 'bathroom', x: 7, z: 8, w: 4, d: 6 }, { n: 'sis\'s room', x: 11, z: 8, w: 4, d: 6 }, { n: 'parents\' room', x: 15, z: 8, w: 5, d: 6 }
];
// nx, nz point outside
export const EXITS = [
  { id: 'front', name: 'Front door', type: 'door', x: 0, z: 7, nx: -1, nz: 0, w: 1.2 },
  { id: 'back', name: 'Back door', type: 'door', x: 11.7, z: 0, nx: 0, nz: -1, w: 1.2 },
  { id: 'living', name: 'Living room window', type: 'window', x: 3, z: 0, nx: 0, nz: -1, w: 1.6 },
  { id: 'bath', name: 'Bathroom window', type: 'window', x: 9, z: 14, nx: 0, nz: 1, w: 1.4 }
];
export const GREG_DOOR = { x: 5.3, z: 8, w: 1.1 };
// where things can be lying around: x, z, height, room
export const SPOTS = [
  { x: 9.2, z: .55, y: .95, n: 'kitchen' }, { x: 10.55, z: 12.3, y: .82, n: 'bathroom' }, { x: 14.45, z: 10.4, y: .77, n: 'sis\'s room' },
  { x: 19.45, z: 9.7, y: .9, n: 'parents\' room' }, { x: 19.4, z: 1.6, y: .9, n: 'laundry' }, { x: 6.9, z: 4.6, y: .55, n: 'living room' }, { x: 15.7, z: 7.6, y: .48, n: 'hall' }
];

export function buildHouse(scene) {
  const solids = [];            // { x0, z0, x1, z1, tall, under, mesh } used for walking, hiding and seeing
  const room = new T.Group(), rest = new T.Group(), roomWalls = new T.Group(), restWalls = new T.Group(), south = new T.Group(), lintels = new T.Group();
  room.add(roomWalls, south); rest.add(restWalls, lintels); scene.add(room, rest);

  /* ---------- walls ---------- */
  // horizontal: runs along x at z = at. ca / cb: paint on the north and south (or west and east) face. gaps: [centre, width, 'door' | 'window' | 'arch']
  function wall(k, top, horizontal, at, a, b, ca, cb, gaps = []) {
    const piece = (from, to, y0, y1, kk = k) => {
      const l = to - from, m = (from + to) / 2, q = TH / 4;
      const put = (w, h, off, c, y) => horizontal ? kk.box(l, h, w, c, m, y, at + off) : kk.box(w, h, l, c, at + off, y, m);
      put(TH / 2, y1 - y0, -q, ca, y0); put(TH / 2, y1 - y0, q, cb, y0);
      if (y1 === WALL) put(TH + .02, .05, 0, CAP, y1); 
      if (y0 === 0) put(TH + .05, .13, 0, CAP, 0);
    };
    let c = a;
    for (const [m, w, type] of gaps) {
      piece(c, m - w / 2, 0, WALL); if (type === 'window') piece(m - w / 2, m + w / 2, 0, .85); piece(m - w / 2, m + w / 2, 2.15, WALL, top); block(c, m - w / 2); c = m + w / 2;
      for (const s of [-1, 1]) { const e = m + s * w / 2, y = type === 'window' ? .85 : 0, h = 2.15 - y; horizontal ? k.box(.09, h, TH + .1, '#5a3a2c', e, y, at) : k.box(TH + .1, h, .09, '#5a3a2c', at, y, e); }
    }
    piece(c, b, 0, WALL); block(c, b);
    function block(p, q) { solids.push(horizontal ? { x0: p, x1: q, z0: at - TH / 2, z1: at + TH / 2, tall: true, wall: true } : { x0: at - TH / 2, x1: at + TH / 2, z0: p, z1: q, tall: true, wall: true }); }
  }
  const kr = kit(), kw = kit(), ks = kit(), kl = kit();
  wall(kr, kr, true, 8, 0, 7, C.hall, C.greg, [[GREG_DOOR.x, GREG_DOOR.w, 'door']]);
  wall(kr, kr, false, 0, 8, 14, C.out, C.greg, [[11, 1.8, 'window']]);
  wall(kr, kr, false, 7, 8, 14, C.greg, C.bath);
  wall(ks, ks, true, 14, 0, 7, C.greg, C.out);
  wall(kw, kl, true, 0, 0, 20, C.out, C.living, [[3, 1.6, 'window'], [11.7, 1.2, 'door']]);
  wall(kw, kl, true, 14, 7, 20, C.bath, C.out, [[9, 1.4, 'window']]);
  wall(kw, kl, false, 0, 0, 8, C.out, C.living, [[7, 1.2, 'door']]);
  wall(kw, kl, false, 20, 0, 14, C.wash, C.out);
  wall(kw, kl, true, 6, 0, 20, C.living, C.hall, [[5.4, 2, 'arch'], [13, 1.4, 'door'], [18, 1.3, 'door']]);
  wall(kw, kl, true, 8, 7, 20, C.hall, C.bath, [[9, 1.2, 'door'], [13, 1.2, 'door'], [17.4, 1.2, 'door']]);
  wall(kw, kl, false, 8, 0, 6, C.living, C.kitchen, [[3, 1.7, 'arch']]);
  wall(kw, kl, false, 15, 0, 6, C.kitchen, C.wash, [[4.4, 1.3, 'door']]);
  wall(kw, kl, false, 11, 8, 14, C.bath, C.sis); wall(kw, kl, false, 15, 8, 14, C.sis, C.par);
  solids.push({ x0: 0, x1: 0 + TH / 2, z0: 10.1, z1: 11.9, tall: true, wall: true });      // Greggy's own window doesn't open
  // glass and bars in Greggy's window
  kr.box(.05, 1.3, .06, '#e8dcc0', 0, .85, 11).box(.05, .06, 1.8, '#e8dcc0', 0, 1.5, 11);
  // stripes on Greggy's wallpaper, and the things on his wall
  for (let x = .35; x < 7; x += .46) if (Math.abs(x - GREG_DOOR.x) > .68) kr.box(.09, WALL - .14, .012, '#4f7065', x, .14, 8.095);
  kr.box(.92, 1.12, .05, '#c08a2e', 1.75, 1.3, 8.12).box(.76, .96, .03, '#3c2a35', 1.75, 1.38, 8.14)            // the lady in furs
    .ball(.13, '#e8b48e', 1.75, 1.98, 8.17, { s: [1, 1.2, .3] }).cyl(.15, .17, .13, '#6b3f26', 1.75, 2.05, 8.17, { s: [1, 1, .3] }).box(.02, .03, .02, '#1c1420', 1.7, 1.98, 8.2).box(.02, .03, .02, '#1c1420', 1.8, 1.98, 8.2).box(.05, .014, .02, '#a8352b', 1.75, 1.91, 8.2).ball(.27, '#6b3f26', 1.75, 1.62, 8.17, { s: [1.05, .8, .2] }).cyl(.09, .11, .42, '#8a5a35', 1.86, 1.42, 8.2, { r: [0, 0, 1.1], s: [1, 1, .5] });
  kr.box(.5, .62, .02, '#efe4c8', 3.42, 1.42, 8.11).box(.5, .15, .025, '#a8352b', 3.42, 1.89, 8.112); for (let i = 0; i < 12; i++) kr.box(.06, .05, .01, i === 7 ? '#a8352b' : '#7a6a5c', 3.24 + i % 4 * .12, 1.72 - (i / 4 | 0) * .11, 8.125);
  roomWalls.add(kr.build()); south.add(ks.build()); restWalls.add(kw.build()); lintels.add(kl.build());

  /* ---------- floors and garden ---------- */
  const boards = (k, r, a, b, step = .42) => { k.flat(r.w, r.d, '#3b2730', r.x + r.w / 2, .001, r.z + r.d / 2); let i = 0; for (let z = r.z; z < r.z + r.d - .01; z += step, i++) { const cut = r.x + r.w * (.3 + .37 * (i * .618 % 1)), h = Math.min(step, r.z + r.d - z) - .022; k.flat(cut - r.x - .012, h, i % 3 ? a : b, (r.x + cut) / 2, .004, z + h / 2); k.flat(r.x + r.w - cut - .012, h, i % 2 ? a : b, (cut + r.x + r.w) / 2, .004, z + h / 2); } };
  const tiles = (k, r, a, b, s) => { k.flat(r.w, r.d, '#3b2730', r.x + r.w / 2, .001, r.z + r.d / 2); const nx = Math.round(r.w / s), nz = Math.round(r.d / s); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.flat(r.w / nx - .02, r.d / nz - .02, (i + j) % 2 ? a : b, r.x + (i + .5) * r.w / nx, .004, r.z + (j + .5) * r.d / nz); };
  const fr = kit(), fw = kit(), [hall, greg, living, kitchen, wash, bath, sis, par] = ROOMS;
  boards(fr, greg, '#c08850', '#b57c46'); boards(fw, hall, '#c99a5e', '#bd8d52', .4); boards(fw, living, '#b5774a', '#a96c41'); tiles(fw, kitchen, '#efe0b6', '#bf6a45', .7); tiles(fw, wash, '#b9c2b4', '#8fa09c', .62); tiles(fw, bath, '#dce8df', '#7fb0b2', .5); boards(fw, sis, '#d0a074', '#c39468'); boards(fw, par, '#a9785a', '#9d6d50');
  room.add(fr.build({ ink: false, cast: false })); rest.add(fw.build({ ink: false, cast: false }));
  const gk = kit().flat(90, 90, '#7f9a4c', 10, -.06, 7).flat(9, 1.7, '#d3c096', -4.5, -.04, 7).flat(1.7, 6, '#d3c096', 11.7, -.04, -3);
  for (let i = 0; i < 260; i++) { const a = i * 2.399, r = 11 + (i * 7.3) % 17, x = 10 + Math.cos(a) * r * 1.15, z = 7 + Math.sin(a) * r; if (x < -.4 || x > 20.4 || z < -.4 || z > 14.4) gk.flat(.5, .07, i % 3 ? '#6c8740' : '#93ad58', x, -.03, z); }
  const garden = new T.Group(), sky = new T.Group(); rest.add(garden); room.add(sky); garden.add(gk.build({ ink: false, cast: false }));
  sky.add(kit().box(.1, 5, 14, '#bfe0dc', -4, -1, 11).ball(1.6, '#7f9a4c', -3.4, -.2, 10.2, { s: [.2, 1, 1.6] }).ball(1.3, '#5b7a3c', -3.2, .1, 12.4, { s: [.2, 1, 1] }).build({ ink: false, cast: false }));
  const bush = kit(); for (const [x, z, r] of [[-1.3, 2, .7], [-1.5, 3, .5], [-1.2, 10.6, .6], [-1.3, 12.4, .8], [6, -1.2, .7], [7, -1.4, .5], [15.5, -1.3, .8], [17, -1.2, .55], [21.4, 4, .8], [21.3, 9, .7], [5, 15.3, .7], [12.5, 15.3, .6], [14, 15.4, .8], [18, 15.2, .6]]) bush.ball(r, '#5b7a3c', x, r * .5, z, { n: 9, m: 7 }).ball(r * .6, '#6d8c46', x + r * .5, r * .5, z + r * .3, { n: 8, m: 6 });
  garden.add(bush.build());

  /* ---------- furniture ---------- */
  const f = kit(), fg = kit();
  const block = (x, z, w, d, o = {}) => { const s = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, ...o }; solids.push(s); return s; };
  // things Greggy can crawl beneath: their own mesh, so the top can fade while he is there
  const under = (x, z, w, d, draw, parent = rest) => { const k = kit(); draw(k); const g = k.build({ own: true }); g.position.set(x, 0, z); parent.add(g); return block(x, z, w, d, { under: true, mesh: g }); };
  const legs = (k, w, d, h, c, t = .07) => { for (const i of [-1, 1]) for (const j of [-1, 1]) k.box(t, h, t, c, i * (w / 2 - t), 0, j * (d / 2 - t)); };
  const table = (x, z, w, d, h, c, extra) => under(x, z, w, d, k => { legs(k, w, d, h - .07, '#4a2f28'); k.box(w, .07, d, c, 0, h - .07, 0); extra?.(k, h); });
  const bed = (x, z, w, d, sheet, along, parent, bare) => under(x, z, w, d, k => {
    legs(k, w, d, .36, '#4a2f28', .1); k.box(w, .16, d, '#6b4534', 0, .34, 0).soft(w - .1, .2, d - .1, '#efe6d0', 0, .46, 0, { round: .07 });
    along === 'x' ? k.box(.1, 1.05, d + .06, '#5a382b', -w / 2, .1, 0).box(.1, .62, d + .06, '#5a382b', w / 2, .1, 0).soft(.5, .17, d * .7, '#fff6e0', -w / 2 + .38, .62, 0)
      : k.box(w + .06, .95, .1, '#5a382b', 0, .1, d / 2);
    if (along === 'z') { const n = w > 1.7 ? [-.48, .48] : [0]; for (const i of n) k.soft(.72, .16, .42, '#fff6e0', i, .62, d / 2 - .36); }
    if (!bare) k.soft(w - .02, .15, d * .62, sheet, 0, .58, -d * .15, { round: .06 }).soft(w, .17, .3, '#efe6d0', 0, .59, d * .13, { round: .06 });
  }, parent);
  // Greggy's room
  const gregBed = bed(1.72, 9.62, 2.5, 1.35, '', 'x', room, true);
  fg.box(.5, .56, .46, '#6b4534', 3.42, 0, 8.45).box(.4, .2, .02, '#8a5a40', 3.42, .3, 8.69).ball(.025, '#d9a53a', 3.42, .4, 8.72); block(3.42, 8.45, .5, .46);
  fg.cyl(.11, .11, .09, '#c8372d', 3.4, .62, 8.52, { r: [Math.PI / 2, 0, 0] }).cyl(.09, .09, .02, '#fff6e0', 3.4, .655, 8.575, { r: [Math.PI / 2, 0, 0] }).box(.012, .07, .01, '#1c1420', 3.4, .665, 8.592).box(.05, .012, .01, '#1c1420', 3.38, .66, 8.592).ball(.045, '#d9a53a', 3.33, .8, 8.52).ball(.045, '#d9a53a', 3.47, .8, 8.52);
  under(6.45, 11.1, .85, 1.7, k => { legs(k, .85, 1.7, .72, '#4a2f28'); k.box(.85, .07, 1.7, '#8a5a40', 0, .72, 0); ['#a8352b', '#d9a53a', '#4d6f8a', '#e8dcc0'].forEach((c, i) => k.box(.34, .025, .26, c, -.1 + i * .02, .79 + i * .025, -.4, { r: [0, i * .3, 0] })); k.cyl(.05, .07, .02, '#3d6b52', .2, .79, .45).cyl(.02, .02, .36, '#3d6b52', .2, .8, .45).cyl(.06, .16, .16, '#3d6b52', .14, 1.12, .45, { r: [0, 0, .3] }); }, room);
  fg.box(.42, .05, .42, '#7a4c38', 5.65, .44, 11.2).box(.05, .55, .42, '#7a4c38', 5.45, .46, 11.2); for (const i of [-1, 1]) for (const j of [-1, 1]) fg.box(.05, .44, .05, '#4a2f28', 5.65 + i * .18, 0, 11.2 + j * .18); block(5.65, 11.2, .42, .42, { low: true });
  fg.box(.62, .44, .2, '#8b5e3a', 6.55, 0, 8.4, { r: [0, .15, 0] }).ring(.08, .015, '#4a2f28', 6.55, .45, 8.4).box(.05, .45, .21, '#c79b5a', 6.38, 0, 8.4, { r: [0, .15, 0] }).box(.05, .45, .21, '#c79b5a', 6.72, 0, 8.36, { r: [0, .15, 0] }); block(6.55, 8.4, .62, .3);
  const rugs = kit().flat(2.5, 1.6, '#8c3a34', 3.7, .009, 11.6).flat(2.24, 1.34, '#d9a55a', 3.7, .011, 11.6).flat(2.06, 1.16, '#8c3a34', 3.7, .013, 11.6); room.add(rugs.build({ ink: false, cast: false }));
  // living room
  f.box(.5, .5, 1.8, '#5a382b', .45, 0, 3.1).box(.1, .95, 1.5, '#241b26', .5, .55, 3.1).box(.02, .8, 1.34, '#7fc0c4', .56, .62, 3.1); block(.45, 3.1, .5, 1.8);
  f.soft(.95, .42, 2.3, '#3d6b62', 4.4, .06, 3.1).soft(.32, .85, 2.3, '#35605a', 4.78, .08, 3.1); for (const s of [-1, 1]) f.soft(.95, .6, .28, '#35605a', 4.4, .08, 3.1 + s * 1.05).soft(.55, .16, .9, '#4b7d72', 4.25, .44, 3.1 + s * .47); block(4.45, 3.1, 1, 2.35);
  table(2.5, 3.1, 1.1, 1.7, .46, '#8a5a40', (k, h) => k.box(.26, .03, .36, '#e8dcc0', .1, h, .3, { r: [0, .4, 0] }).cyl(.05, .04, .1, '#c8372d', -.2, h, -.35));
  f.box(1.9, 1.9, .42, '#5a382b', 6.6, 0, .32); ['#a8352b', '#d9a53a', '#4d6f8a', '#5b7a3c', '#e8dcc0'].forEach((c, i) => { for (let r = 0; r < 4; r++) f.box(.27, .3, .05, c, 5.88 + ((i + r * 2) % 5) * .36, .14 + r * .44, .54); }); block(6.6, .32, 1.9, .42, { tall: true });
  f.cyl(.3, .3, .05, '#8a5a40', 6.9, .5, 4.6).cyl(.05, .05, .5, '#4a2f28', 6.9, 0, 4.6).cyl(.2, .22, .04, '#4a2f28', 6.9, 0, 4.6); block(6.9, 4.6, .5, .5);
  f.soft(.95, .4, .9, '#c78a3c', 1.3, .06, 5.2).soft(.95, .8, .28, '#b57a30', 1.3, .08, 5.55).soft(.24, .56, .85, '#b57a30', .88, .08, 5.2).soft(.24, .56, .85, '#b57a30', 1.72, .08, 5.2); block(1.3, 5.25, 1, .9);
  const k2 = kit().flat(3.6, 3, '#d8b878', 2.7, .008, 3.1).flat(3.3, 2.7, '#4c5f7a', 2.7, .01, 3.1).flat(3.0, 2.4, '#d8b878', 2.7, .012, 3.1); 
  // kitchen
  f.box(2.7, .88, .72, '#4d7a78', 9.6, 0, .46).box(2.76, .06, .78, '#f0e6cc', 9.6, .88, .48).box(.6, .03, .42, '#8b9a9a', 10.3, .93, .48).cyl(.02, .02, .25, '#c7cfcf', 10.3, .94, .24); for (let i = 0; i < 4; i++) f.box(.56, .62, .02, '#5d8d8a', 8.62 + i * .65, .14, .83); block(9.6, .46, 2.75, .78);
  f.box(1, .88, .72, '#4d7a78', 13, 0, .46).box(1.02, .06, .78, '#f0e6cc', 13, .88, .48).box(.8, .92, .74, '#e8e2d2', 13.9, 0, .47).box(.6, .4, .02, '#2c222e', 13.9, .25, .85); for (const i of [-1, 1]) for (const j of [-1, 1]) f.cyl(.12, .12, .02, '#2c222e', 13.9 + i * .19, .92, .47 + j * .17); f.cyl(.15, .13, .14, '#c8372d', 13.71, .95, .32); block(13.4, .46, 1.85, .78);
  f.soft(.78, 1.85, .78, '#e9e2cf', 14.5, .02, 1.6, { round: .08 }).box(.02, .03, .8, '#2c222e', 14.1, 1.15, 1.6).box(.04, .3, .04, '#8b9a9a', 14.09, 1.25, 1.32); block(14.5, 1.6, .78, .78, { tall: true });
  table(11.2, 3.35, 2.5, 1.35, .76, '#b57c46', (k, h) => { k.box(2.2, .012, .5, '#c8372d', 0, h, 0).cyl(.2, .12, .11, '#efe6d0', 0, h + .01, 0); for (const [x, c] of [[-.05, '#c8372d'], [.07, '#d9a53a']]) k.ball(.075, c, x, h + .14, 0); for (const x of [-.8, .8]) k.cyl(.15, .12, .02, '#fff6e0', x, h + .01, .3).cyl(.15, .12, .02, '#fff6e0', x, h + .01, -.3); });
  // laundry
  for (const [z, c] of [[.6, '#e8e2d2'], [1.55, '#dcd5c2']]) f.box(.75, .88, .8, c, 19.5, 0, z).cyl(.24, .24, .03, '#4d6f8a', 19.11, .42, z, { r: [0, 0, Math.PI / 2] }); block(19.5, 1.08, .78, 1.8);
  table(17.1, 2.3, 1.9, .65, .8, '#9db3c4', (k, h) => k.box(.26, .1, .13, '#c8372d', .3, h, 0).soft(.6, .04, .5, '#e8dcc0', -.45, h, 0));
  f.box(.42, 1.8, 1.5, '#6b4534', 19.7, 0, 4.6); for (let i = 0; i < 9; i++) f.box(.05, .26, .3, ['#4d6f8a', '#d9a53a', '#e8dcc0'][i % 3], 19.48, .2 + (i / 3 | 0) * .55, 4.15 + i % 3 * .44); block(19.7, 4.6, .42, 1.5, { tall: true });
  f.cyl(.34, .26, .5, '#c79b5a', 15.7, 0, .8).ball(.3, '#b77a99', 15.7, .5, .8, { s: [1, .5, 1] }).ball(.16, '#efe6d0', 15.85, .6, .7); block(15.7, .8, .62, .62);
  // hall
  table(10.4, 6.38, 1.9, .5, .78, '#8a5a40', (k, h) => k.cyl(.07, .1, .24, '#4d6f8a', -.6, h, 0).ball(.13, '#c8372d', -.6, h + .32, 0, { n: 7, m: 5 }).box(.2, .06, .15, '#c8372d', .4, h, 0));
  table(15.4, 7.64, 1.7, .46, .44, '#8a5a40');
  f.cyl(.03, .03, 1.7, '#4a2f28', .55, 0, 6.35).cyl(.2, .22, .05, '#4a2f28', .55, 0, 6.35).soft(.4, .8, .24, '#4c5f7a', .6, .8, 6.4).ball(.14, '#5a382b', .55, 1.75, 6.35, { s: [1, .6, 1] }); block(.55, 6.35, .4, .4);
  f.box(.5, 1.95, .36, '#5a382b', 7.6, 0, 6.3).cyl(.17, .17, .03, '#efe6d0', 7.6, 1.55, 6.49, { r: [Math.PI / 2, 0, 0] }); block(7.6, 6.3, .5, .36, { tall: true });
  k2.flat(1.2, .8, '#7a4a35', .75, .009, 7).flat(1, .6, '#a97a4a', .75, .011, 7).flat(1.2, .7, '#7a4a35', 11.7, .009, .65).flat(1, .5, '#a97a4a', 11.7, .011, .65).flat(9, .9, '#8c3a34', 11.4, .008, 7.05).flat(8.8, .7, '#a84e42', 11.4, .01, 7.05);
  // bathroom
  f.soft(1, .58, 2.3, '#f4efe0', 7.68, 0, 11.7, { round: .16 }).soft(.74, .03, 2, '#8fc6cc', 7.68, .565, 11.7).cyl(.02, .02, .2, '#8b9a9a', 7.68, .58, 10.7); block(7.68, 11.7, 1, 2.3);
  f.soft(.5, .4, .55, '#f4efe0', 10.4, 0, 9.7, { round: .12 }).cyl(.22, .2, .05, '#c08850', 10.38, .4, 9.7).soft(.22, .8, .52, '#f4efe0', 10.74, 0, 9.7); block(10.5, 9.7, .7, .56);
  table(10.5, 12.3, .8, 1.6, .8, '#f0e6cc', (k, h) => k.soft(.46, .06, .6, '#f9f5ea', 0, h, -.35).cyl(.02, .02, .2, '#8b9a9a', .28, h, -.35));
  k2.flat(1.1, .7, '#b77a99', 9, .009, 13.4).flat(.92, .52, '#d7a2ba', 9, .011, 13.4);
  // sis
  bed(12, 12.55, 1.45, 2.5, '#7a5aa0', 'z');
  table(14.45, 10.6, .8, 1.8, .74, '#d9c39a', (k, h) => k.box(.05, .34, .55, '#241b26', .2, h, .35).box(.22, .02, .4, '#241b26', -.12, h, .35));
  f.box(.62, 1.9, 1.3, '#d9c39a', 11.42, 0, 9.55).box(.02, 1.7, .02, '#5a382b', 11.74, .1, 9.55); block(11.42, 9.55, .62, 1.3, { tall: true });
  f.ball(.44, '#d9a53a', 14.3, .24, 13.3, { s: [1, .62, 1] }); block(14.3, 13.3, .8, .8);
  k2.flat(1.7, 1.7, '#4d8a88', 13.2, .009, 10.7).flat(1.45, 1.45, '#e8c890', 13.2, .011, 10.7);
  // parents
  bed(17.8, 12.45, 2, 2.7, '#4c5f7a', 'z');
  f.box(.66, 1.95, 2, '#5a382b', 15.45, 0, 11.6).box(.02, 1.75, .02, '#2c1c1c', 15.79, .1, 11.6); block(15.45, 11.6, .66, 2, { tall: true });
  f.box(.55, .88, 1.4, '#7a4c38', 19.6, 0, 9.7).box(.05, .7, .7, '#9db3c4', 19.82, .9, 9.95); for (let i = 0; i < 3; i++) f.box(.02, .2, 1.2, '#8a5a40', 19.32, .1 + i * .26, 9.7); block(19.6, 9.7, .55, 1.4);
  k2.flat(3, 2, '#8c5a78', 17.6, .008, 11.2).flat(2.7, 1.7, '#c9a2b4', 17.6, .01, 11.2);
  rest.add(f.build(), k2.build({ ink: false, cast: false })); room.add(fg.build());

  /* ---------- doors that open ---------- */
  const leaf = (w, h, c, c2, lever) => (lever ? kit().box(.3, .045, .05, '#d9a53a', w * .8, h * .47 - .02, .13) : kit()).box(w, h, .07, c, w / 2, 0, 0).box(w * .62, h * .34, .1, c2, w / 2, h * .12, 0).box(w * .62, h * .34, .1, c2, w / 2, h * .54, 0).ball(.05, '#d9a53a', w * .88, h * .47, .08).ball(.05, '#d9a53a', w * .88, h * .47, -.08).build();
  const door = new T.Group(); door.add(leaf(GREG_DOOR.w - .06, 2.12, '#8a4b3a', '#7a4032', true)); door.position.set(GREG_DOOR.x - GREG_DOOR.w / 2 + .03, 0, 8); roomWalls.add(door);
  const gregDoor = { mesh: door, solid: { x0: GREG_DOOR.x - .6, x1: GREG_DOOR.x + .6, z0: 7.92, z1: 8.08, tall: true, wall: true } }; solids.push(gregDoor.solid);
  const exits = EXITS.map(e => {
    const g = new T.Group();
    if (e.type === 'door') g.add(leaf(e.w - .06, 2.12, '#c8372d', '#a82c25'));
    else { const w = e.w - .05; g.add(kit().box(w, .08, .09, '#fff6e0', w / 2, .86, 0).box(w, .07, .09, '#fff6e0', w / 2, 1.46, 0).box(w, .08, .09, '#fff6e0', w / 2, 2.05, 0).box(.07, 1.2, .09, '#fff6e0', .04, .88, 0).box(.07, 1.2, .09, '#fff6e0', w - .04, .88, 0).box(w - .1, 1.15, .02, '#9fd3da', w / 2, .9, 0).build()); }
    if (e.nx) { g.rotation.y = -Math.PI / 2; g.position.set(e.x, 0, e.z - e.w / 2 + .03); } else g.position.set(e.x - e.w / 2 + .03, 0, e.z);
    restWalls.add(g);
    const s = e.nx ? { x0: e.x - .09, x1: e.x + .09, z0: e.z - e.w / 2, z1: e.z + e.w / 2 } : { x0: e.x - e.w / 2, x1: e.x + e.w / 2, z0: e.z - .09, z1: e.z + .09 };
    Object.assign(s, { tall: true, wall: true }); solids.push(s); return { ...e, mesh: g, solid: s, turn0: g.rotation.y };
  });

  const h = {
    solids, exits, gregDoor, gregBed, room, rest,
    // 0: full walls, bedroom cut open. 1: low walls for the view from above.
    flatten(k) { const s = 1 - .6 * k; roomWalls.scale.y = restWalls.scale.y = s; lintels.visible = k < .1; garden.visible = k > .12; sky.visible = !garden.visible; south.visible = k > .25; south.scale.y = Math.max(.01, s * clamp((k - .25) / .75)); },
    showRest(v) { rest.visible = v; },
    openGreg(a) { door.rotation.y = -a; gregDoor.solid.off = a > .6; },
    reset() { h.openGreg(0); for (const e of exits) { e.mesh.rotation.y = e.turn0; e.mesh.visible = true; e.solid.off = false; } }
  };
  h.flatten(0); return h;
}

/* ---------- walking, seeing, finding a way ---------- */
// push a circle out of everything solid
export function slide(p, r, solids, spider) {
  for (let n = 0; n < 2; n++) for (const s of solids) {
    if (s.off || (spider && (s.under || s.low))) continue;
    const x = clamp(p.x, s.x0, s.x1), z = clamp(p.z, s.z0, s.z1), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > .0001) { p.x = x + dx / d * r; p.z = z + dz / d * r; }
    else { const o = [p.x - s.x0 + r, s.x1 - p.x + r, p.z - s.z0 + r, s.z1 - p.z + r], m = o.indexOf(Math.min(...o)); if (m === 0) p.x -= o[0]; else if (m === 1) p.x += o[1]; else if (m === 2) p.z -= o[2]; else p.z += o[3]; }
  }
}
// how far a line of sight gets, 0..1
export function sight(x, z, tx, tz, solids) {
  const dx = tx - x || 1e-9, dz = tz - z || 1e-9; let best = 1;
  for (const s of solids) {
    if (s.off || !s.tall) continue;
    const a = (s.x0 - x) / dx, b = (s.x1 - x) / dx, c = (s.z0 - z) / dz, d = (s.z1 - z) / dz, t0 = Math.max(Math.min(a, b), Math.min(c, d)), t1 = Math.min(Math.max(a, b), Math.max(c, d));
    if (t1 >= Math.max(t0, 0) && t0 < best && t0 > 0) best = t0;
  }
  return best;
}
export class Nav {
  constructor(solids) {
    this.s = .25; this.w = W / .25; this.h = D / .25; this.grid = new Uint8Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const x = (i + .5) * .25, z = (j + .5) * .25; for (const s of solids) if (!s.off && Math.hypot(x - clamp(x, s.x0, s.x1), z - clamp(z, s.z0, s.z1)) < .29) { this.grid[j * this.w + i] = 1; break; } }
  }
  cell(x, z) {
    const i0 = clamp(x / .25 | 0, 0, this.w - 1), j0 = clamp(z / .25 | 0, 0, this.h - 1); let best = -1, bd = 1e9;
    for (let r = 0; r < 9 && best < 0; r++) for (let j = Math.max(0, j0 - r); j <= Math.min(this.h - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(this.w - 1, i0 + r); i++) { const k = j * this.w + i, d = Math.hypot(i - i0, j - j0); if (!this.grid[k] && d < bd) { bd = d; best = k; } }
    return best;
  }
  clear(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .1); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / (n || 1), z = a.z + (b.z - a.z) * i / (n || 1); if (this.grid[(z / .25 | 0) * this.w + (x / .25 | 0)]) return false; } return true; }
  path(x, z, tx, tz) {
    const a = this.cell(x, z), b = this.cell(tx, tz), { w, h, grid } = this; if (a < 0 || b < 0) return [];
    const cost = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), open = [[0, a]], bx = b % w, bz = b / w | 0; cost[a] = 0;
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop(); if (c === b) break;
      const cx = c % w, cz = c / w | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = cx + di, j = cz + dj, n = j * w + i; if ((!di && !dj) || i < 0 || j < 0 || i >= w || j >= h || grid[n] || (di && dj && (grid[cz * w + i] || grid[j * w + cx]))) continue;
        const g = cost[c] + (di && dj ? 1.414 : 1); if (g < cost[n]) { cost[n] = g; from[n] = c; open.push([g + Math.hypot(i - bx, j - bz), n]); }
      }
    }
    if (from[b] < 0 && a !== b) return [];
    const pts = []; for (let c = b; c >= 0; c = from[c]) pts.unshift({ x: (c % w + .5) * .25, z: ((c / w | 0) + .5) * .25 });
    const out = []; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !this.clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    return out;
  }
}
