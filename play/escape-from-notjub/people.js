/*
  Escape from Notjub: the nine and the gunman. Tall, thin, wrapped in heavy cloth.
  Each is recognisable from the outline alone. Cloth hangs in folds, sways, and trails behind when they run.
*/
import * as T from './lib/three.js';
import { Builder } from './models.js';

const TAU = Math.PI * 2;
/* a body part made of rings [height, half width, half depth, forward shift], bottom to top.
   folds: how many, how deep (deepest at the bottom). arc: leave it open at the front, like a coat. rag: torn hem */
function loft(rings, { seg = 22, folds = 0, deep = 0, phase = 0, arc = 0, rag = 0, dirt = 0 } = {}) {
  const p = [], ix = [], tint = [], n = rings.length, w = arc ? seg + 1 : seg;
  rings.forEach(([y, a, c, f = 0], j) => {
    const low = 1 - j / (n - 1);
    for (let i = 0; i < w; i++) {
      const t = arc ? arc / 2 + i / seg * (TAU - arc) : i / seg * TAU, q = folds ? Math.sin(t * folds + phase + low * .9) * .65 + Math.sin(t * (folds * 2 - 1) + phase * 2.3) * .35 : 0, k = 1 + q * deep * low;
      const torn = rag && j === 0 ? rag * (.5 + .5 * Math.sin(t * 13 + phase) * Math.sin(t * 5.3)) : 0;
      p.push(Math.sin(t) * a * k, y + torn, Math.cos(t) * c * k + f); tint.push((.8 + q * .34 * (.35 + low)) * (1 - dirt * low * .5));
    }
  });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * w + i, b = j * w + (arc ? i + 1 : (i + 1) % seg); ix.push(a, b, a + w, b, b + w, a + w); }
  if (!arc) for (const [j, up] of [[0, 0], [n - 1, 1]]) { const c = p.length / 3; p.push(0, rings[j][0], rings[j][3] || 0); tint.push(.7); for (let i = 0; i < seg; i++) { const a = j * w + i, b = j * w + (i + 1) % seg; up ? ix.push(a, b, c) : ix.push(b, a, c); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('tint', new T.BufferAttribute(new Float32Array(tint), 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* a strip of cloth or hair that hangs from the body and is dragged through the air */
class Ribbon {
  constructor(mat, { n = 7, len = .7, w = .06, tip = .03, color = '#fff', stiff = 0 }) {
    this.n = n; this.seg = len / n; this.w = w; this.tip = tip; this.stiff = stiff; this.p = null; this.k = Math.random() * 9;
    const g = this.g = new T.BufferGeometry(), c = new T.Color(color), v = (n + 1) * 2, col = new Float32Array(v * 3), uv = new Float32Array(v * 2), ix = [];
    for (let i = 0; i <= n; i++) for (const s of [0, 1]) { const q = i * 2 + s, sh = (s ? 1 : .72) * (1 - i / n * .25); col.set([c.r * sh, c.g * sh, c.b * sh], q * 3); uv.set([s * .2, i * .1], q * 2); }
    for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(v * 3), 3)); const nr = new Float32Array(v * 3); for (let i = 0; i < v; i++) nr[i * 3 + 1] = 1; g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ix);
    this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  step(a, back, dt, t, floor = .04) {                               // a: where it is tied. back: the way it leans
    if (!this.p || Math.hypot(this.p[0].x - a.x, this.p[0].z - a.z) > 1.5) this.p = Array.from({ length: this.n + 1 }, (_, i) => ({ x: a.x + back.x * i * this.seg * .4, y: a.y - i * this.seg * .9, z: a.z + back.z * i * this.seg * .4, ox: a.x, oy: a.y, oz: a.z, f: 1 }));
    const P = this.p, h = Math.min(dt, .033); P[0].x = a.x; P[0].y = a.y; P[0].z = a.z;
    for (let i = 1; i <= this.n; i++) {
      const q = P[i]; if (q.f) { q.ox = q.x; q.oy = q.y; q.oz = q.z; q.f = 0; } const vx = (q.x - q.ox) * .9, vy = (q.y - q.oy) * .9, vz = (q.z - q.oz) * .9; q.ox = q.x; q.oy = q.y; q.oz = q.z;
      const wv = Math.sin(t * 2.3 + i * .8 + this.k) * .5; q.x += vx + (back.x * this.stiff + wv * back.z) * h * h * 9; q.y += vy - 15 * h * h; q.z += vz + (back.z * this.stiff - wv * back.x) * h * h * 9; if (q.y < floor) q.y = floor;
    }
    for (let r = 0; r < 6; r++) for (let i = 1; i <= this.n; i++) { const o = P[i - 1], q = P[i], dx = q.x - o.x, dy = q.y - o.y, dz = q.z - o.z, d = Math.hypot(dx, dy, dz) || 1e-6, e = (d - this.seg) / d; const m = i === 1 ? 1 : .5; q.x -= dx * e * m; q.y -= dy * e * m; q.z -= dz * e * m; if (i > 1) { o.x += dx * e * .5; o.y += dy * e * .5; o.z += dz * e * .5; } }
    const A = this.g.attributes.position;
    for (let i = 0; i <= this.n; i++) { const o = P[Math.max(0, i - 1)], q = P[Math.min(this.n, i + 1)], c = P[i]; let sx = -(q.z - o.z), sz = q.x - o.x; const l = Math.hypot(sx, sz); if (l > .02) { sx /= l; sz /= l; } else { sx = back.z; sz = -back.x; } const w = (this.w + (this.tip - this.w) * i / this.n) / 2; A.setXYZ(i * 2, c.x - sx * w, c.y, c.z - sz * w); A.setXYZ(i * 2 + 1, c.x + sx * w, c.y + .008, c.z + sz * w); }
    A.needsUpdate = true;
  }
}

// tall: height. wide: shoulders. stoop: how bent. coat: how far below the hips it falls
export const LOOKS = [
  { name: 'Asha', skin: '#7a5038', hair: '#0e0a09', top: '#7d6231', under: '#3a2c1e', legs: '#1f1f23', shoe: '#17110d', tall: .97, wide: .92, coat: .34, folds: 9, shawl: '#8f713a', braid: 1 },
  { name: 'Marcus', skin: '#4b3022', hair: '#0a0808', top: '#25303d', under: '#181d25', legs: '#14181e', shoe: '#0a0a0b', tall: 1.09, wide: 1.2, coat: .5, folds: 7, collar: 1, peaked: '#161c25', belt: 1 },
  { name: 'Yuki', skin: '#c79f82', hair: '#0c0b0f', top: '#8b9299', under: '#2c2f36', legs: '#23262e', shoe: '#6f6d69', tall: .9, wide: .95, coat: .44, folds: 11, hoodUp: 1 },
  { name: 'Diego', skin: '#94664a', hair: '#120d0b', top: '#a89f8d', under: '#6a6357', legs: '#24262a', shoe: '#121214', tall: 1, wide: 1.1, coat: 0, bareArms: 1, apron: '#5b564c', bandana: '#6b2420' },
  { name: 'Helen', skin: '#cda48a', hair: '#a7a39b', top: '#2f2433', under: '#8b8378', legs: '#17131a', shoe: '#0d0a0e', tall: 1.03, wide: .88, coat: .66, folds: 8, collar: 1, bun: 1 },
  { name: 'Omar', skin: '#8a5e42', hair: '#0f0c0a', top: '#6a3f26', under: '#33302b', legs: '#33332d', shoe: '#3a2a1c', tall: 1.04, wide: 1.08, coat: .12, folds: 6, beard: 1, harness: 1, beanie: '#25272a' },
  { name: 'Priya', skin: '#69432f', hair: '#100b0a', top: '#20403f', under: '#16201f', legs: '#15191c', shoe: '#5e5a54', tall: .98, wide: .88, coat: 0, scarf: '#842a22', cropped: 1 },
  { name: 'Tom', skin: '#cfa589', hair: '#4a2c1c', top: '#434e59', under: '#8a8374', legs: '#3f382e', shoe: '#241a13', tall: 1.07, wide: .86, coat: .22, folds: 7, stoop: .16, messy: 1, satchel: 1 },
  { name: 'Grace', skin: '#3e271c', hair: '#0c0908', top: '#45553a', under: '#23291f', legs: '#1d241d', shoe: '#6d6a62', tall: .95, wide: 1, coat: .52, folds: 12, wrap: '#9a7b45' }
];
export const GUNMAN = { skin: '#d8cfba', hair: '#060607', top: '#1b1d21', under: '#0c0d0f', legs: '#121316', shoe: '#070708', tall: 1.14, wide: 1.16, coat: .74, folds: 9, killer: 1, rag: .1, hoodUp: 1 };

export function makePerson(L, mats) {
  const g = new T.Group(), root = new T.Group(); g.add(root); root.scale.set(L.tall, L.tall, L.tall);
  const part = (parent, x, y, z, fn) => { const b = new Builder(); fn(b); const o = b.build(mats); o.position.set(x, y, z); parent.add(o); return o; };
  const W = L.wide, hips = new T.Group(); hips.position.y = .93; root.add(hips); const ribbons = [], tie = (parent, x, y, z, o) => { const h = new T.Group(); h.position.set(x, y, z); parent.add(h); const r = new Ribbon(mats.cloth, o); ribbons.push({ r, h }); return r; };
  part(hips, 0, 0, 0, b => b.add('cloth', loft([[-.12, .115, .092], [-.04, .148 * W, .112], [.06, .138 * W, .104], [.12, .13 * W, .098]]), L.legs));
  const skirt = new T.Group(); skirt.position.y = .06; hips.add(skirt);
  if (L.coat) part(skirt, 0, 0, 0, b => b.add('cloth', loft([[-L.coat, .17 * W + L.coat * .11, .145 + L.coat * .12], [-L.coat * .66, .168 * W + L.coat * .07, .14 + L.coat * .08], [-L.coat * .3, .16 * W + .01, .13], [.02, .148 * W, .113], [.08, .14 * W, .108]], { seg: 46, folds: L.folds, deep: .085, phase: L.folds, arc: L.wrap ? 0 : .55, rag: L.rag || .012, dirt: .7 }), L.top));
  const torso = part(hips, 0, .1, 0, b => {
    const S = { seg: 34, folds: 7, deep: .06, phase: L.folds || 3 };
    b.add('cloth', loft([[-.03, .14 * W, .108], [.08, .137 * W, .108, .003], [.2, .155 * W, .118, .008], [.31, .176 * W, .125, .008], [.39, .187 * W, .117, 0], [.445, .165 * W, .1, -.008], [.485, .105 * W, .08, -.012], [.515, .062, .062, -.012]], S), L.top);
    b.add('flesh', loft([[.44, .056, .056, -.012], [.53, .046, .05, -.006], [.6, .045, .05, .006]], { seg: 14 }), L.killer ? '#0a0a0b' : L.skin);
    b.add('cloth', loft([[.1, .022, .012, .108], [.3, .038, .014, .122], [.46, .046, .02, .075]], { seg: 10 }), L.under);                 // the shirt showing at the front
    if (L.collar || L.killer) b.add('cloth', loft([[.43, .12, .1, -.012], [.5, .105, .098, -.02], [.575, .118, .115, -.03]], { seg: 28, arc: 1.5 }), new T.Color(L.top).multiplyScalar(1.25));
    if (L.shawl) b.add('cloth', loft([[.1, .235, .185, -.02], [.24, .225, .17, -.01], [.38, .2, .14, 0], [.47, .115, .1, 0], [.525, .075, .08, 0]], { seg: 48, folds: 8, deep: .1, phase: 1, rag: .05 }), L.shawl);
    if (L.scarf) { b.add('cloth', loft([[.43, .105, .1, .004], [.475, .118, .115, .008], [.53, .1, .1, .006], [.565, .075, .08, 0]], { seg: 30, folds: 5, deep: .16 }), L.scarf); }
    if (L.belt || L.harness) b.add('gloss', loft([[-.005, .149 * W, .117], [.04, .149 * W, .117]], { seg: 24 }), '#0c0a09');
    if (L.harness) { for (const s of [-1, 1]) b.box('plain', .034, .36, .012, s * .075, .06, .122, '#191715', .004); for (const [x, y] of [[-.1, -.02], [.105, -.02], [.0, -.03]]) b.box('plain', .065, .1, .05, x, y - .06, .12, '#211d19', .01); }
    if (L.apron) b.add('cloth', loft([[-.42, .15, .03, .11], [-.2, .148, .03, .115], [.02, .12, .025, .1], [.27, .09, .02, .118]], { seg: 22, folds: 4, deep: .18, dirt: .9 }), L.apron);
    if (L.satchel) b.box('gloss', .1, .22, .27, -.19, -.16, -.02, '#33241a', .03).box('gloss', .035, .62, .012, .0, .0, .124, '#33241a', .004, [0, 0, .62]);
    if (L.killer) b.box('plain', .3, .26, .05, 0, .1, .118, '#14161a', .02);
  });
  const head = part(torso, 0, .6, .01, b => {
    if (L.killer) {                                                  // a bone-pale mask with nothing behind the eyes
      b.add('flesh', loft([[-.05, .022, .02, .085], [-.02, .045, .045, .062], [.05, .064, .07, .04], [.12, .07, .076, .034], [.18, .062, .066, .028], [.215, .03, .035, .022]], { seg: 24 }), L.skin);
      for (const s of [-1, 1]) b.ball('gloss', .019, .027, .012, s * .031, .108, .1, '#020202', [0, s * .3, s * .25], 10); b.box('gloss', .003, .07, .004, .012, .125, .108, '#1a1512', 0, [0, 0, .3]);
      return;
    }
    b.add('flesh', loft([[-.045, .018, .02, .062], [-.03, .036, .04, .044], [.0, .053, .064, .024], [.045, .062, .078, .01], [.09, .066, .085, .003], [.14, .068, .09, 0], [.19, .058, .077, -.004], [.225, .034, .046, -.006]], { seg: 24 }), L.skin);
    b.add('flesh', loft([[.045, .012, .018, .085], [.07, .009, .013, .086], [.115, .006, .008, .08]], { seg: 8 }), L.skin);
    for (const s of [-1, 1]) b.ball('flesh', .016, .011, .01, s * .028, .103, .077, new T.Color(L.skin).multiplyScalar(.22), null, 8).ball('flesh', .009, .02, .014, s * .066, .085, 0, L.skin, null, 7);     // the eyes are only shadow
    const hair = (r, o = {}, c = L.hair) => b.add('cloth', loft(r, { seg: 34, folds: 13, deep: .07, ...o }), c);
    if (L.beard) hair([[-.075, .02, .024, .058], [-.05, .043, .05, .042], [-.01, .06, .073, .022], [.03, .066, .08, .008], [.06, .067, .06, -.012]]);
    if (L.hoodUp || L.beanie || L.peaked || L.bandana || L.wrap) hair([[.03, .064, .06, -.03], [.1, .07, .08, -.016], [.16, .068, .085, -.012]]);
    if (L.beanie) hair([[.125, .076, .097, -.004], [.17, .079, .098, -.008], [.215, .069, .087, -.014], [.25, .042, .055, -.02], [.262, .01, .014, -.022]], { folds: 17, deep: .05 }, L.beanie);
    if (L.bandana) hair([[.12, .074, .095, -.003], [.18, .072, .092, -.006], [.225, .05, .066, -.01], [.243, .01, .015, -.012]], { folds: 6, deep: .1 }, L.bandana);
    if (L.peaked) { hair([[.135, .076, .097, -.002], [.18, .077, .098, -.004]], { folds: 0 }, '#0b0d11'); hair([[.178, .078, .1, -.004], [.215, .11, .13, -.008], [.235, .106, .125, -.012], [.247, .05, .06, -.014]], { folds: 5, deep: .06 }, L.peaked); b.ball('gloss', .066, .008, .05, 0, .138, .1, '#070809', [.3, 0, 0], 14).box('metal', .026, .03, .006, 0, .19, .12, '#8b8468', .003); }
    if (L.wrap) { hair([[.085, .076, .09, -.018], [.14, .086, .108, -.02], [.21, .092, .115, -.034], [.27, .075, .095, -.05], [.305, .035, .045, -.056]], { folds: 5, deep: .14 }, L.wrap); b.add('cloth', new T.TorusGeometry(.038, .021, 7, 16), L.wrap, new T.Matrix4().makeRotationX(1.2).setPosition(.02, .285, .012)); }
    if (L.braid) { hair([[.055, .07, .07, -.032], [.12, .076, .095, -.018], [.19, .068, .088, -.012], [.235, .036, .05, -.012], [.246, .008, .01, -.012]], { folds: 15 }); }
    if (L.bun) { hair([[.05, .069, .068, -.03], [.13, .075, .097, -.012], [.2, .064, .084, -.01], [.238, .032, .045, -.012], [.246, .008, .01, -.012]], { folds: 19, deep: .05 }); hair([[.13, .025, .025, -.118], [.165, .045, .04, -.12], [.2, .04, .036, -.12], [.222, .014, .013, -.12]], { seg: 18, folds: 5, deep: .15 }); }
    if (L.cropped) hair([[.045, .068, .066, -.03], [.1, .076, .088, -.02], [.17, .077, .1, -.014], [.225, .055, .074, -.012], [.25, .014, .02, -.012]], { folds: 8, deep: .12 });
    if (L.messy) { hair([[.05, .067, .064, -.03], [.11, .078, .088, -.02], [.17, .083, .106, -.012], [.225, .066, .088, -.004], [.258, .03, .045, .004], [.266, .008, .012, .004]], { folds: 23, deep: .11, phase: 2 }); for (let k = 0; k < 9; k++) b.ball('cloth', .011, .009, .04, -.045 + k * .011, .2 + (k * 5 % 4) * .008, .068 + (k * 3 % 5) * .006, new T.Color(L.hair).multiplyScalar(.7 + (k % 3) * .2), [.5, -.6 + k * .13, 0], 6); }
  });
  if (L.hoodUp) part(head, 0, 0, 0, b => b.add('cloth', loft([[-.1, .135, .12, -.03], [-.03, .108, .115, -.022], [.06, .098, .118, -.012], [.15, .098, .122, -.012], [.215, .08, .1, -.026], [.255, .045, .055, -.05], [.275, .012, .02, -.075]], { seg: 40, folds: 5, deep: .07, arc: 1.15 }), new T.Color(L.top).multiplyScalar(L.killer ? 1 : .92)));
  const arm = s => {
    const sh = new T.Group(); sh.position.set(s * .163 * W, .4, 0); torso.add(sh); const up = L.top, S = { seg: 18, folds: 5, deep: .1, phase: s };
    part(sh, 0, 0, 0, b => b.add('cloth', loft([[-.3, .037, .04], [-.2, .042, .046], [-.08, .049, .055], [0, .05, .06], [.045, .034, .044]], S), up));
    const el = new T.Group(); el.position.y = -.29; sh.add(el);
    part(el, 0, 0, 0, b => {
      const bare = L.bareArms; b.add(bare ? 'flesh' : 'cloth', loft(bare ? [[-.25, .022, .025], [-.12, .031, .034], [0, .036, .038], [.03, .03, .03]] : [[-.25, .038, .043], [-.22, .036, .04], [-.1, .038, .042], [0, .041, .045], [.03, .034, .036]], S), bare ? L.skin : up);
      if (bare) b.add('cloth', loft([[-.045, .044, .047], [-.01, .047, .05], [.03, .04, .043]], S), new T.Color(up).multiplyScalar(.85));
      const c = L.killer ? '#050506' : L.skin; b.add('flesh', loft([[-.355, .008, .016, .006], [-.32, .012, .026, .006], [-.28, .013, .03, .004], [-.24, .018, .022]], { seg: 10 }), c).ball('flesh', .009, .028, .009, -s * .012, -.29, .03, c, [-.5, 0, 0], 7);
    });
    return { sh, el };
  };
  const leg = s => {
    const hp = new T.Group(); hp.position.set(s * .072 * W, -.05, 0); hips.add(hp); const S = { seg: 18, folds: 4, deep: .09, phase: s * 2 };
    part(hp, 0, 0, 0, b => b.add('cloth', loft([[-.43, .048, .053], [-.22, .06, .068], [-.04, .073, .083], [.03, .05, .06]], S), L.legs));
    const kn = new T.Group(); kn.position.y = -.43; hp.add(kn);
    part(kn, 0, 0, 0, b => { b.add('cloth', loft([[-.4, .046, .055], [-.2, .046, .052, -.006], [0, .05, .055], [.03, .035, .04]], S), L.legs); b.add('gloss', loft([[-.45, .037, .115, .045], [-.425, .04, .118, .045], [-.39, .036, .085, .022], [-.33, .036, .045, 0]], { seg: 18 }), L.shoe); });
    return { hp, kn };
  };
  const P = { g, root, hips, torso, head, skirt, L: arm(1), R: arm(-1), ll: leg(1), rl: leg(-1), phase: Math.random() * 6, dead: 0, cr: 0, look: L, ribbons, sx: 0, sz: 0, px: null };
  if (L.braid) tie(head, 0, .09, -.1, { len: .58, w: .055, tip: .02, color: '#17100e', stiff: .3, n: 8 });
  if (L.scarf) { tie(torso, .05, .5, -.09, { len: .66, w: .1, tip: .08, color: L.scarf, stiff: .35, n: 8 }); tie(torso, -.03, .5, -.095, { len: .48, w: .085, tip: .06, color: '#6e211b', stiff: .3, n: 6 }); }
  if (L.wrap) tie(head, 0, .16, -.12, { len: .4, w: .07, tip: .04, color: L.wrap, stiff: .4, n: 6 });
  if (L.bandana) for (const s of [-1, 1]) tie(head, s * .015, .15, -.095, { len: .2, w: .035, tip: .015, color: L.bandana, stiff: .8, n: 4 });
  if (L.killer) for (const s of [-1, 0, 1]) tie(hips, s * .1, -.12, -.15, { len: .8 + (s ? 0 : .12), w: .17, tip: .06, color: '#14161a', stiff: .35, n: 7 });
  if (L.killer) {
    part(P.R.el, 0, -.31, .02, b => b.box('metal', .026, .19, .034, 0, -.15, .02, '#17191c', .006).box('metal', .024, .045, .1, 0, -.02, -.01, '#0f1012', .008, [.2, 0, 0]));
    part(P.L.el, 0, -.31, .02, b => { b.cyl('metal', .018, .016, .17, 0, -.14, .01, '#1b1d20', null, 12).cyl('metal', .028, .019, .05, 0, -.18, .01, '#1b1d20', null, 14); b.cyl('glow', .025, .025, .006, 0, -.186, .01, '#ffffff', null, 14); });
  } else { P.phone = part(P.R.el, 0, -.3, .02, b => b.box('plain', .042, .2, .04, 0, -.09, .02, '#1b1a19', .016)); P.phone.visible = false; }
  return P;
}
const to = (o, x, k, z = 0, y = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; o.rotation.y += (y - o.rotation.y) * k; };
const tmp = new T.Vector3();
// s: { v speed, crouch, dead, hurt, pose: 'call'|'work'|'search'|'aim'|'gun'|'shout' }
export function pose(P, s, dt, t) {
  const k = 1 - Math.exp(-dt * 13), sl = 1 - Math.exp(-dt * 7), st0 = P.look.stoop || 0;
  if (s.dead) {
    P.dead = Math.min(1, P.dead + dt * 2.2); const e = P.dead * P.dead * (3 - 2 * P.dead);
    P.root.rotation.x = -e * 1.5; P.root.position.y = e * .12; P.hips.position.y = .93; to(P.torso, 0, k); to(P.head, .1, k, .35, .6); to(P.skirt, 0, k);
    to(P.L.sh, -.3, k, 1.25); to(P.L.el, -.7, k); to(P.R.sh, .1, k, -.6); to(P.R.el, -.4, k); to(P.ll.hp, -.25, k, .2); to(P.ll.kn, .7, k); to(P.rl.hp, .02, k, -.12); to(P.rl.kn, .1, k);
  } else {
    const c = P.cr += ((s.crouch ? 1 : 0) - P.cr) * sl, v = s.v, run = Math.min(1, Math.max(0, (v - 2.3) / 1.6)), mv = Math.min(1, v / 1.2);
    P.phase += dt * v * (2.95 - run * .85) * (1 + c * .5); const q = Math.sin(P.phase), qc = Math.cos(P.phase), st = (.4 + run * .4) * mv * (1 - c * .3), low = s.pose === 'search' ? .12 : 0;
    P.hips.position.y += (.93 - Math.max(c * .36, low) - run * .03 + Math.abs(qc) * .025 * mv - P.hips.position.y) * Math.min(1, dt * 14); P.hips.rotation.y = q * .11 * mv; P.root.rotation.x = 0; const cc = Math.max(c, low * 2.4);
    to(P.ll.hp, -q * st - cc * 1.15, k); to(P.ll.kn, Math.max(0, qc) * (.7 + run * .75) * mv + .05 + cc * 1.75, k); to(P.rl.hp, q * st - cc * 1.15, k); to(P.rl.kn, Math.max(0, -qc) * (.7 + run * .75) * mv + .05 + cc * 1.75, k);
    P.sx += (run * .2 + mv * .05 + Math.abs(q) * .06 * mv - c * .5 - P.sx) * sl; P.skirt.rotation.x = P.sx + Math.sin(t * 1.3 + P.phase) * .012; P.skirt.rotation.z = -q * .05 * mv;     // the coat drags behind
    const br = Math.sin(t * 1.5 + P.phase) * .014; to(P.torso, .05 + st0 + run * .24 + c * .55 + (s.hurt ? .2 : 0) + (s.pose === 'search' ? .42 : 0) + br, k, s.hurt ? .12 : 0, -q * .14 * mv); to(P.head, -st0 * .3 - c * .4 - run * .15, k, 0, mv < .1 && !s.pose ? Math.sin(t * .5 + P.phase * 3) * .4 : 0);
    const sw = (.36 + run * .5) * mv;
    if (s.pose === 'aim') { to(P.R.sh, -1.5, k, .26); to(P.R.el, -.08, k); to(P.L.sh, -1.42, k, -.36); to(P.L.el, -.3, k); }
    else if (s.pose === 'gun') { to(P.R.sh, q * sw * .4 - .3, k, -.06); to(P.R.el, -.35, k); to(P.L.sh, -.75, k, -.05); to(P.L.el, -.8, k); }
    else {
      to(P.L.sh, q * sw + (s.hurt ? -.5 : 0) - c * .3, k, .09); to(P.L.el, -.22 - run * 1.2 - (s.hurt ? 1.35 : 0) - c * .5, k); to(P.R.sh, -q * sw - c * .3, k, -.09); to(P.R.el, -.22 - run * 1.2 - c * .5, k);
      if (s.pose === 'call') { to(P.R.sh, -.65, k, -.5); to(P.R.el, -2.35, k); } else if (s.pose === 'work' || s.pose === 'search') { to(P.R.sh, -1 + Math.sin(t * 7) * .16, k); to(P.R.el, -.4 + Math.cos(t * 5) * .15, k); to(P.L.sh, -1 + Math.cos(t * 6) * .16, k); to(P.L.el, -.4 + Math.sin(t * 6.3) * .15, k); } else if (s.pose === 'shout') { to(P.R.sh, -1.5, k, .1); to(P.R.el, -2, k); to(P.L.sh, -1.5, k, -.1); to(P.L.el, -2, k); }
    }
    if (P.phone) P.phone.visible = s.pose === 'call';
  }
  if (P.ribbons.length && dt > 0) { P.g.updateMatrixWorld(); const a = P.g.rotation.y, back = { x: -Math.sin(a), z: -Math.cos(a) }; for (const { r, h } of P.ribbons) { h.getWorldPosition(tmp); r.step(tmp, back, dt, t); } }
}
