/*
  Escape from Notjub: surfaces and furniture. All of it is made in code, no picture or model files.
*/
import * as T from './lib/three.js';
import { WALLS, OPENINGS, ROOMS, FURNITURE, W, H, M } from './map.js';

/* ---------- repeating noise for the surfaces ---------- */
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
function noise(x, y, px, py, s) {                                // px, py: how many cells before it repeats
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = ((i % px) + px) % px, b = ((j % py) + py) % py, c = (a + 1) % px, d = (b + 1) % py;
  return (hash(a, b, s) * (1 - u) + hash(c, b, s) * u) * (1 - v) + (hash(a, d, s) * (1 - u) + hash(c, d, s) * u) * v;
}
const slowFbm = (u, v, p, s, o) => { let a = .5, t = 0; for (let i = 0; i < o; i++) { t += a * noise(u * p, v * p, p, p, s + i); p *= 2; a *= .5; } return t / (1 - a * 2 || 1) * .5 + t * .5; };
const TN = 128, tables = new Map();                                // broad noise is worked out once on a small grid, then looked up
function fbm(u, v, p, s, o = 4) {
  if (p > 8) return slowFbm(u, v, p, s, o);
  const key = s * 100 + p * 10 + o; let t = tables.get(key);
  if (!t) { t = new Float32Array(TN * TN); for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) t[j * TN + i] = slowFbm(i / TN, j / TN, p, s, o); tables.set(key, t); }
  const x = u * TN, y = v * TN, i = x | 0, j = y | 0, a = x - i, b = y - j, i0 = i % TN, i1 = (i + 1) % TN, j0 = j % TN * TN, j1 = (j + 1) % TN * TN;
  return (t[j0 + i0] * (1 - a) + t[j0 + i1] * a) * (1 - b) + (t[j1 + i0] * (1 - a) + t[j1 + i1] * a) * b;
}
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const mc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// fn(u, v) gives [colour, height, roughness]; makes the colour, bump and roughness pictures
function surface(n, metres, bump, fn) {
  const h = new Float32Array(n * n), col = new Uint8ClampedArray(n * n * 4), nor = new Uint8ClampedArray(n * n * 4), rou = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, [c, e, r] = fn(x / n, y / n); h[i] = e;
    col[i * 4] = c[0] * 255; col[i * 4 + 1] = c[1] * 255; col[i * 4 + 2] = c[2] * 255; col[i * 4 + 3] = 255; rou[i * 4 + 1] = r * 255; rou[i * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * bump, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * bump, l = Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx / l * .5 + .5) * 255; nor[i * 4 + 1] = (-dy / l * .5 + .5) * 255; nor[i * 4 + 2] = (1 / l * .5 + .5) * 255; nor[i * 4 + 3] = 255;
  }
  const tex = (d, srgb) => { const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tex(col, true), normalMap: tex(nor), roughnessMap: tex(rou), roughness: 1 };
}
const edge = (u, n, w) => { const f = u * n % 1; return clamp(Math.min(f, 1 - f) / n / w); };     // 0 in the gap between tiles, 1 on them
const SURF = {
  wood: () => surface(512, 2.4, 3, (u, v) => {
    const row = Math.floor(v * 16), off = hash(row, 0, 5), k = Math.floor((u + off) * 2) % 2, id = row * 7 + k, g = noise(u * 6 + id * 3, v * 160, 6, 160, 9), f = fbm(u, v, 8, 21), big = noise(u * 24, v * 64 + id, 24, 64, 3);
    const gap = Math.min(edge(v, 16, .0018), clamp(Math.min((u + off) * 2 % 1, 1 - (u + off) * 2 % 1) / 2 / .0014)), t = .28 * hash(id, 3, 1) + .35 * g + .25 * big + .2 * f;
    return [mc([.07, .035, .015], mc([.17, .105, .065], [.31, .205, .13], t), .25 + .75 * gap), gap * .5 + g * .1, .36 + .2 * f + (1 - gap) * .4];
  }),
  carpet: () => surface(512, 2, 2.2, (u, v) => {
    const f = hash(Math.floor(u * 512), Math.floor(v * 512), 2), g = noise(u * 170, v * 170, 170, 170, 4), s = fbm(u, v, 5, 8), q = (Math.floor(u * 4) + Math.floor(v * 4)) % 2, e = Math.min(edge(u, 4, .002), edge(v, 4, .002)), st = noise((q ? u : v) * 120, 1, 120, 2, 6);
    const l = .72 + .3 * f * g + .22 * s + .1 * st + q * .05; return [[.215 * l, .235 * l, .26 * l].map(c => c * (.8 + .2 * e)), f * .4 + g * .5 + st * .3 + e * .2, .97];
  }),
  carpetB: () => surface(512, 2, 2.2, (u, v) => {
    const f = hash(Math.floor(u * 512), Math.floor(v * 512), 12), g = noise(u * 170, v * 170, 170, 170, 14), s = fbm(u, v, 5, 18), d = Math.abs((u * 8 + v * 8) % 1 - .5) < .05 || Math.abs((u * 8 - v * 8 + 8) % 1 - .5) < .05 ? 1 : 0, l = .72 + .35 * f * g + .22 * s + d * .08;
    return [[.125 * l, .14 * l, .165 * l], f * .4 + g * .5, .97];
  }),
  tile: () => surface(512, 2.4, 5, (u, v) => {
    const e = Math.min(edge(u, 6, .0035), edge(v, 6, .0035)), id = hash(Math.floor(u * 6), Math.floor(v * 6), 7), f = fbm(u, v, 7, 31), s = fbm(u, v, 3, 77), l = .92 + id * .08 - f * .1 - clamp(s - .55) * .7;
    return [mc([.25, .24, .22], [.47 * l, .475 * l, .45 * l], e), clamp(e * 1.5) * .6, mix(.85, .2 + .22 * f + clamp(s - .5) * .8, e)];
  }),
  marble: () => surface(1024, 4, 3, (u, v) => {
    const a = Math.floor(u * 4), b = Math.floor(v * 4), id = hash(a, b, 7), e = Math.min(edge(u, 4, .0011), edge(v, 4, .0011)), w = fbm(u, v, 4, 50 + (a * 3 + b) % 4), n1 = fbm(u, v, 6, 90 + (a * 2 + b) % 3), vein = 1 - clamp(Math.abs(n1 - .48 + (w - .5) * .3) * 16), v2 = 1 - clamp(Math.abs(w - .52) * 30);
    const dark = 0, base = [.40, .365, .32].map(c => c * (.9 + .2 * id)), c = mc(base.map(c => c * (.88 + .2 * w + id * .08)), dark ? [.5, .44, .37] : [.36, .31, .26], vein * .5 + v2 * .25);
    return [mc([.07, .065, .06], c, e), e * .4, mix(.8, .24 + w * .12, e)];
  }),
  lino: () => surface(512, 3, 1.5, (u, v) => {
    const f = fbm(u, v, 6, 41), sp = hash(Math.floor(u * 256), Math.floor(v * 256), 3), e = Math.min(edge(u, 5, .0016), edge(v, 5, .0016)), sc = noise(u * 9, v * 130, 9, 130, 8), s = fbm(u, v, 3, 48), l = .8 + .16 * f + (sp > .93 ? .2 : sp < .07 ? -.2 : 0) - (sc > .86 ? .12 : 0) - clamp(s - .56) * .35;
    return [[.42 * l, .445 * l, .43 * l].map(c => c * (.7 + .3 * e)), e * .3 + f * .15, .34 + .16 * f + (1 - e) * .4];
  }),
  concrete: () => surface(768, 5, 2.6, (u, v) => {
    const f = fbm(u, v, 4, 61, 5), g = fbm(u, v, 40, 71, 3), k = fbm(u, v, 5, 95), cr = clamp(Math.abs(k - .5) * 90), crack = cr < 1 && fbm(u, v, 3, 15) > .53 ? 1 - cr : 0, l = .62 + .5 * f + .16 * g - clamp(fbm(u, v, 6, 33) - .56) * 1.6;
    return [mc([.36 * l, .35 * l, .33 * l], [.08, .075, .07], crack * .8), g * .5 + f * .3 - crack * .7, .7 + .25 * g - clamp(fbm(u, v, 3, 88) - .55) * 1.8];
  }),
  plaster: () => surface(512, 2, 1.4, (u, v) => { const f = fbm(u, v, 5, 6), g = noise(u * 130, v * 130, 130, 130, 8), l = .88 + .14 * f + .05 * g; return [[.80 * l, .79 * l, .76 * l], g * .5 + f * .4, .88]; }),
  woodF: () => surface(512, 1.4, 1.6, (u, v) => { const w = fbm(u, v, 3, 5), g = noise(u * 5, (v + w * .06) * 110, 5, 110, 9), r = Math.abs(Math.sin((v * 9 + w * 2.2) * Math.PI)), l = .72 + .3 * g + .18 * r; return [[.92 * l, .9 * l, .86 * l], g * .3, .42 + g * .2]; }),
  fabric: () => surface(256, .5, 3, (u, v) => { const a = Math.abs(Math.sin(u * Math.PI * 64)), b = Math.abs(Math.sin(v * Math.PI * 64)), o = (Math.floor(u * 64) + Math.floor(v * 64)) % 2 ? a : b, f = fbm(u, v, 6, 3), l = .76 + .16 * o + .18 * f; return [[l, l, l], o * .7 + f * .4, .93]; }),
  asphalt: () => surface(512, 4, 1.6, (u, v) => { const g = hash(Math.floor(u * 512), Math.floor(v * 512), 1), n = noise(u * 200, v * 200, 200, 200, 7), f = fbm(u, v, 4, 11), l = .5 + .5 * g * n + .4 * f; return [[.15 * l, .155 * l, .165 * l], n * .7, .42 + .5 * clamp((f - .4) * 3)]; }),
  plain: null
};
export function makeMaterials(patch) {
  const m = {};
  for (const k in SURF) m[k] = patch(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...(SURF[k] ? SURF[k]() : { roughness: .55 }) }));
  m.gloss = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .2 }));
  m.metal = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .45 }));
  m.flesh = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .58 }), 'body');
  m.cloth = patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .9 }), 'body');
  m.glow = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .4 }), 'glow');
  m.glass = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, transparent: true, opacity: .3 }));
  return m;
}

/* ---------- a builder that gathers shapes and joins them, one mesh per material ---------- */
export class Builder {
  constructor() { this.b = {}; this.m = new T.Matrix4(); }
  at(x, y, z, ry = 0) { this.m.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(mat, g, color, local) {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, p = g.attributes.position.array, nn = g.attributes.normal.array, uv = new Float32Array(n * 2), c = new Float32Array(n * 3), k = new T.Color(color), q = g.attributes.tint?.array;
    for (let i = 0; i < n; i++) {                                  // pictures are laid on in real metres
      const ax = Math.abs(nn[i * 3]), ay = Math.abs(nn[i * 3 + 1]), az = Math.abs(nn[i * 3 + 2]), x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      if (ay >= ax && ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = -z; } else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; } else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
      const f = q ? q[i] : 1; c[i * 3] = k.r * f; c[i * 3 + 1] = k.g * f; c[i * 3 + 2] = k.b * f;
    }
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a);
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.morphAttributes = {}; g.clearGroups?.();
    if (local) g.applyMatrix4(local); g.applyMatrix4(this.m);
    (this.b[mat] ||= []).push(g); return this;
  }
  // a box standing on height y; r rounds its edges
  box(mat, w, h, d, x, y, z, color = '#ffffff', r = 0, rot) {
    const g = r ? new T.RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d);
    const l = new T.Matrix4(); if (rot) l.makeRotationFromEuler(new T.Euler(...rot)); l.setPosition(x, y + h / 2, z);
    return this.add(mat, g, color, l);
  }
  cyl(mat, r0, r1, h, x, y, z, color = '#ffffff', rot, seg = 16) {
    const l = new T.Matrix4(); if (rot) l.makeRotationFromEuler(new T.Euler(...rot)); l.setPosition(x, y + h / 2, z);
    return this.add(mat, new T.CylinderGeometry(r0, r1, h, seg), color, l);
  }
  ball(mat, rx, ry, rz, x, y, z, color, rot, seg = 14) {
    const l = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]))), new T.Vector3(1, 1, 1));
    return this.add(mat, new T.SphereGeometry(1, seg, Math.ceil(seg * .7)).scale(rx, ry, rz), color, l);
  }
  build(mats, shadow = true) {
    const g = new T.Group();
    for (const k in this.b) { const m = new T.Mesh(T.mergeGeometries(this.b[k]), mats[k]); m.castShadow = shadow && k !== 'glass'; m.receiveShadow = true; g.add(m); }
    return g;
  }
}

/* ---------- furniture. Each is drawn facing +z (down the screen) around its middle ---------- */
let sd = 77; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, J = a => (R() - .5) * 2 * a;
const OAK = '#7d6650', WALNUT = '#4e382a', WHITE = '#aeada6', STEEL = '#9aa0a5', DARK = '#1d2024', BLACK = '#0c0d0f';
function chair(b, x, z, a, col = '#23272d') {
  const s = Math.sin(a), c = Math.cos(a), P = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c];
  b.box('fabric', .46, .08, .46, x, .43, z, col, .035, [0, a, 0]); const [bx, bz] = P(0, -.23); b.box('fabric', .42, .44, .07, bx, .52, bz, col, .035, [0, a, 0]);
  b.cyl('metal', .025, .025, .36, x, .08, z, '#777c80', null, 8);
  for (let i = 0; i < 5; i++) { const t = a + i * 1.2566; b.box('plain', .05, .035, .26, x + Math.sin(t) * .14, .05, z + Math.cos(t) * .14, BLACK, 0, [0, t, 0]); }
  for (const k of [-.25, .25]) { const [ax, az] = P(k, 0); b.box('plain', .045, .03, .25, ax, .64, az, BLACK, .012, [0, a, 0]); }
}
function screen(b, x, z, a, on = true, y = .74) {
  const s = Math.sin(a), c = Math.cos(a);
  b.box('plain', .22, .02, .16, x, y, z, BLACK, .008, [0, a, 0]).box('plain', .04, .14, .03, x, y, z, BLACK, 0, [0, a, 0]).box('gloss', .54, .33, .03, x + s * .02, y + .12, z + c * .02, '#090a0c', .01, [0, a, 0]);
  if (on) b.box('glow', .5, .29, .004, x + s * .037, y + .14, z + c * .037, ['#2c4654', '#33494c', '#2f3f55'][R() * 3 | 0], 0, [0, a, 0]);
}
function deskTop(b, x, z, a) {                                     // what lies about on a desk, seen from the side someone sits at
  const s = Math.sin(a), c = Math.cos(a), P = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c];
  let [px, pz] = P(J(.12), -.16); screen(b, px, pz, a + J(.15), R() < .55);
  [px, pz] = P(J(.05), .16); b.box('plain', .42, .02, .14, px, .74, pz, '#17191c', .006, [0, a + J(.08), 0]); [px, pz] = P(.32, .17); b.ball('plain', .032, .02, .05, px, .75, pz, '#17191c', [0, a, 0], 8);
  if (R() < .8) { [px, pz] = P(-.52, J(.15)); for (let i = 0; i < 3; i++) b.box('plain', .21, .004, .297, px + J(.03), .74 + i * .005, pz + J(.03), '#8d8a80', 0, [0, a + J(.4), 0]); }
  if (R() < .6) { [px, pz] = P(.58, -.1 + J(.1)); b.cyl('gloss', .04, .035, .09, px, .74, pz, ['#4f2c26', '#9a978e', '#2f3d47'][R() * 3 | 0]).cyl('gloss', .034, .034, .004, px, .822, pz, '#2a160c'); }
  if (R() < .4) { [px, pz] = P(.55, .2); b.box('plain', .15, .035, .21, px, .74, pz, ['#432321', '#26323f', '#2f3a30'][R() * 3 | 0], .004, [0, a + J(.4), 0]); }
}
function leaves(b, x, z, h, n, len, col) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + J(.3), e = .25 + R() * .85, L = len * (.7 + R() * .5), g = new T.SphereGeometry(1, 7, 5).scale(.055 + L * .1, .008, L / 2), l = new T.Matrix4().makeRotationFromEuler(new T.Euler(-e, a, 0, 'YXZ'));
    const r = Math.cos(e) * L / 2; l.setPosition(x + Math.sin(a) * r, h + Math.sin(e) * L / 2 + R() * .12, z + Math.cos(a) * r); b.add('plain', g, new T.Color(col).offsetHSL(J(.02), 0, J(.045)), l);
  }
}
const BOOK = ['#4a2422', '#26323f', '#2f3a2e', '#5a4e34', '#2f2836', '#6b675e', '#1c1f22', '#573522'];
const FURN = {
  cafetable(b) { b.cyl('gloss', .5, .5, .04, 0, .72, 0, '#c9c4ba', null, 28).cyl('metal', .035, .035, .7, 0, .02, 0, STEEL).cyl('metal', .25, .28, .03, 0, 0, 0, STEEL); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785 + J(.25), r = .68 + J(.05); chair(b, Math.sin(a) * r, Math.cos(a) * r, a + Math.PI, '#33271f'); } if (R() < .8) b.box('plain', .36, .02, .26, J(.12), .76, -.2 + J(.05), '#3f3a34', .008, [0, J(1), 0]).cyl('gloss', .1, .07, .02, .05, .775, -.2, WHITE); b.cyl('gloss', .035, .03, .1, .22, .76, .16, '#cfd9dc'); },
  counter(b, f) { b.box('woodF', f.w, .84, .6, 0, 0, -.02, '#7f8c8d', .008).box('gloss', f.w + .03, .045, .68, 0, .84, 0, '#4a4744', .012); for (let x = -f.w / 2 + .3; x < f.w / 2 - .1; x += .6) b.box('metal', .16, .015, .025, x, .7, .295, STEEL); if (f.w > 2.5) { b.box('metal', .62, .012, .42, -.4, .882, 0, '#b9bec2', .004).box('plain', .54, .01, .34, -.4, .888, 0, '#4d5154').cyl('metal', .015, .015, .2, -.4, .89, -.22, STEEL).box('metal', .02, .02, .18, -.4, 1.08, -.13, STEEL); b.box('gloss', .3, .2, .22, .7, .885, -.1, '#22262a', .03); } else b.box('woodF', .5, .03, .32, .3, .885, .02, '#b98d5c', .01, [0, .2, 0]).box('metal', .03, .004, .24, .38, .917, 0, '#d8dcdf', 0, [0, .5, 0]); for (let i = 0; i < 3; i++) b.cyl('gloss', .045, .045, .12 + R() * .08, f.w / 2 - .2 - i * .13, .885, -.18, ['#a8482f', '#d6cfae', '#46603f'][i]); },
  fridge(b) { b.box('metal', .82, 1.5, .74, 0, .03, 0, '#a9afb3', .025).box('plain', .8, .01, .02, 0, 1, .375, BLACK).box('metal', .025, .4, .04, -.33, 1.05, .39, '#d4d8da').box('metal', .025, .5, .04, -.33, .4, .39, '#d4d8da'); },
  stove(b) { b.box('metal', .88, .86, .66, 0, 0, 0, '#8d9296', .01).box('gloss', .84, .02, .6, 0, .86, 0, '#0d0e10', .005); for (const [x, z] of [[-.2, -.14], [.2, -.14], [-.2, .15], [.2, .15]]) b.add('metal', new T.TorusGeometry(.09, .012, 6, 18), '#33363a', new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, .885, z)); b.cyl('metal', .12, .11, .14, -.2, .89, -.14, '#a4a9ad').cyl('plain', .11, .11, .01, -.2, 1.0, -.14, '#6b3a1d'); },
  shelf(b, f) {
    const w = f.w; for (const x of [-w / 2 + .02, w / 2 - .02, 0]) b.box('woodF', .035, 1.55, .46, x, 0, 0, '#80604a'); for (let i = 0; i < 5; i++) b.box('woodF', w, .03, .46, 0, .04 + i * .37, 0, '#80604a'); b.box('woodF', w, 1.5, .02, 0, 0, -.22, '#6b4f3c');
    for (let i = 0; i < 4; i++) for (let x = -w / 2 + .07; x < w / 2 - .1;) { const t = .03 + R() * .04; if (Math.abs(x) > .04 && R() < .85) b.box('plain', t * .92, .22 + R() * .09, .2 + R() * .06, x + t / 2, .07 + i * .37, .03, BOOK[R() * 8 | 0]); x += t; }
    for (let i = 0; i < 3; i++) b.box('woodF', .34 + R() * .2, .13 + R() * .1, .3, -w / 3 + i * w / 3 + J(.08), 1.55, J(.03), '#b08a5e', .006, [0, J(.15), 0]);
  },
  meeting(b) { b.box('woodF', 4.6, .05, 1.35, 0, .7, 0, WALNUT, .02).box('woodF', 3.4, .66, .5, 0, .02, 0, '#4a3324', .01).box('plain', .7, .02, .2, 0, .75, 0, BLACK, .008); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = -1.8 + i * .9; chair(b, x + J(.06), s * (1 + J(.06)), (s > 0 ? Math.PI : 0) + J(.25), '#1e2228'); if (R() < .55) b.box('plain', .21, .008, .297, x + J(.1), .75, s * .4, '#8d8a80', 0, [0, J(.3), 0]); if (R() < .3) b.box('plain', .32, .018, .22, x, .75, s * .38, '#9a9ea3', .006, [0, J(.2), 0]); } b.cyl('gloss', .05, .06, .22, .8, .75, 0, '#bcd0d6').cyl('gloss', .03, .028, .1, .98, .75, .08, '#cfdde0'); chair(b, -2.5, 0, Math.PI / 2, '#1e2228'); chair(b, 2.5, .05, -Math.PI / 2, '#1e2228'); },
  cabinet(b) { b.box('metal', .96, 1.02, .46, 0, 0, 0, '#7d8488', .012); for (let i = 0; i < 3; i++) for (const x of [-.24, .24]) b.box('metal', .45, .31, .012, x, .03 + i * .33, .232, '#8b9296', .004).box('metal', .13, .018, .025, x, .2 + i * .33, .245, '#c9ced1'); if (R() < .7) b.box('plain', .3, .1, .24, J(.2), 1.02, 0, BOOK[R() * 8 | 0], .005, [0, J(.4), 0]); if (R() < .5) { b.cyl('plain', .07, .05, .1, .32, 1.02, .02, '#a65b3c'); leaves(b, .32, .02, 1.1, 9, .2, '#3f6b35'); } },
  execdesk(b) { b.box('woodF', 2.2, .06, 1, 0, .72, 0, '#5a3826', .015).box('woodF', .5, .7, .86, -.78, .02, 0, '#4a2d1e', .01).box('woodF', .5, .7, .86, .78, .02, 0, '#4a2d1e', .01).box('woodF', 1.2, .5, .03, 0, .2, .38, '#4a2d1e').box('plain', .8, .008, .5, 0, .78, -.12, '#1d2a22', .003); screen(b, -.45, .1, Math.PI + .25); b.box('plain', .42, .02, .14, -.35, .785, -.22, BLACK, .005).box('plain', .21, .006, .297, .25, .788, -.1, '#ece9e0', 0, [0, .3, 0]).cyl('metal', .07, .08, .02, .15, .78, .35, '#b08d45').cyl('metal', .01, .01, .3, .15, .8, .35, '#b08d45').cyl('gloss', .05, .11, .1, .15, 1.06, .35, '#1f5a3c'); chair(b, .05, -.68, 0, '#2a1710'); },
  sofa(b, f) { const c = f.x > 28 && f.z < 10 ? '#3b2419' : '#4a5560', k = f.z < 10 ? 'gloss' : 'fabric'; b.box('fabric', 2.1, .28, .88, 0, .08, 0, c, .05).box('fabric', 2.1, .42, .2, 0, .34, -.34, c, .07); for (const s of [-1, 1]) b.box('fabric', .2, .3, .86, s * .95, .33, 0, c, .07).box('fabric', .82, .13, .62, s * .42, .35, .08, c, .05); b.box('fabric', .36, .34, .12, -.6, .48, -.12, '#a77a3d', .06, [-.4, .3, .1]); void k; },
  lowtable(b) { b.box('woodF', 1.2, .04, .68, 0, .38, 0, WALNUT, .012).box('woodF', 1.05, .02, .55, 0, .14, 0, WALNUT); for (const x of [-.52, .52]) for (const z of [-.27, .27]) b.box('metal', .04, .38, .04, x, 0, z, DARK); b.box('plain', .22, .012, .29, -.25, .42, .05, '#7d2f38', .003, [0, .4, 0]).box('plain', .22, .012, .29, -.2, .432, .02, '#375a7a', .003, [0, .1, 0]); },
  plant(b) { b.cyl('plain', .23, .17, .4, 0, 0, 0, '#5b5750', null, 20).cyl('concrete', .2, .2, .01, 0, .385, 0, '#3a2a1e', null, 18); leaves(b, 0, 0, .42, 34, .62, '#34452c'); },
  desk(b) { b.box('woodF', 1.6, .035, .8, 0, .705, 0, OAK, .008).box('metal', .4, .6, .6, .55, .06, -.02, '#83898d', .01); for (const [x, z] of [[-.75, -.35], [-.75, .35]]) b.box('metal', .04, .7, .04, x, 0, z, DARK); deskTop(b, 0, 0, 0); chair(b, J(.1), .72, Math.PI + J(.3)); },
  pod(b) {                                                           // four desks back to back
    b.box('woodF', 3.2, .035, 1.6, 0, .705, 0, OAK, .008).box('fabric', 3.2, .42, .035, 0, .74, 0, '#5f7282', .012).box('fabric', .035, .42, 1.5, 0, .74, 0, '#5f7282', .012);
    for (const x of [-1.55, 0, 1.55]) for (const z of [-.72, .72]) b.box('metal', .045, .7, .045, x, 0, z, DARK);
    for (const x of [-.8, .8]) for (const s of [-1, 1]) { const a = s > 0 ? 0 : Math.PI; deskTop(b, x, s * .4, a); chair(b, x + J(.15), s * (1.05 + J(.08)), a + Math.PI + J(.5), '#262b33'); b.box('metal', .36, .5, .5, x + .5, .04, s * .42, '#7e8589', .01); }
  },
  printer(b) { b.box('plain', .74, .62, .6, 0, 0, 0, '#c4c6c3', .02).box('plain', .72, .3, .56, 0, .62, -.01, '#3a3e42', .03).box('gloss', .5, .012, .4, -.06, .92, 0, '#15171a').box('glow', .12, .008, .08, .26, .925, .18, '#4f9fb0').box('plain', .4, .02, .22, 0, .66, .32, '#e9e7e0'); },
  racks(b) { for (let i = 0; i < 4; i++) { const x = -1.2 + i * .8; b.box('metal', .77, 1.56, .96, x, 0, 0, '#17191c', .012).box('metal', .6, .01, .7, x, 1.56, 0, '#25282c'); for (let k = 0; k < 5; k++) b.box('plain', .6, .004, .05, x, 1.57, -.28 + k * .14, '#0a0b0c'); for (let k = 0; k < 12; k++) for (const s of [-1, 1]) { b.box('metal', .64, .1, .01, x, .1 + k * .12, s * .482, '#2b2f34'); for (let q = 0; q < 3; q++) if (R() < .7) b.box('glow', .022, .022, .008, x - .26 + q * .06, .14 + k * .12, s * .49, R() < .8 ? '#2bd46a' : R() < .5 ? '#ffae2b' : '#3aa0ff'); } } for (let i = 0; i < 3; i++) b.cyl('plain', .02, .02, 3, 0, 1.58 + i * .01, -.36 + i * .06, ['#274d8a', '#a87a22', '#333'][i], [0, 0, Math.PI / 2], 6); },
  cooler(b) { b.box('metal', 1.2, 1.1, .6, 0, 0, 0, '#a5a9a8', .015); for (let i = 0; i < 9; i++) b.box('plain', 1, .02, .02, 0, .2 + i * .08, .3, '#44484a'); b.cyl('plain', .2, .2, .012, -.25, 1.1, 0, '#1b1d1f').cyl('plain', .2, .2, .012, .25, 1.1, 0, '#1b1d1f').box('metal', .92, .006, .02, 0, 1.115, 0, '#777'); },
  stall(b) { for (const x of [-.56, .56]) b.box('plain', .03, 1.45, 1.55, x, .1, 0, '#3f4d4a'); b.box('plain', .25, 1.45, .03, -.42, .1, .76, '#54726f').box('plain', .25, 1.45, .03, .42, .1, .76, '#54726f').box('plain', .6, 1.4, .025, -.02, .12, .72, '#628481', 0, [0, .25, 0]).box('gloss', .4, .36, .17, 0, .4, -.62, '#ecebe6', .03).cyl('gloss', .19, .13, .38, 0, 0, -.32, '#ecebe6', null, 20).cyl('gloss', .135, .135, .01, 0, .38, -.32, '#8fa6ab', null, 18).add('gloss', new T.TorusGeometry(.165, .035, 8, 22), '#f3f2ee', new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .395, -.32)); },
  sinks(b, f) { b.box('gloss', f.w, .05, .56, 0, .8, 0, '#55504c', .012).box('plain', f.w, .2, .04, 0, .6, .24, '#3c3937'); for (let i = 0; i < 4; i++) { const x = -f.w / 2 + .4 + i * .8; b.add('gloss', new T.TorusGeometry(.17, .025, 8, 22), '#f3f2ee', new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, .855, .03)).cyl('gloss', .165, .165, .012, x, .848, .03, '#b9c2c2', null, 20).cyl('metal', .015, .015, .16, x, .85, -.18, '#dfe3e5').box('metal', .025, .02, .14, x, 1, -.12, '#dfe3e5'); } b.box('gloss', f.w - .2, .7, .02, 0, .95, -.27, '#93a7ab'); },
  crates(b) { for (const [x, z, s, y] of [[-.3, -.25, .75, 0], [.4, .3, .62, 0], [-.35, .42, .5, 0], [.38, -.4, .55, 0], [-.25, -.2, .45, .75]]) b.box('woodF', s, s * .9, s, x, y, z, '#b98f60', .01, [0, J(.12), 0]).box('plain', .06, .004, s * .98, x, y + s * .9, z, '#cbb387'); },
  stack(b) { b.box('woodF', 1.5, .12, 1.5, 0, 0, 0, '#8e6f4c'); for (let k = 0; k < 3; k++) for (const x of [-.37, .37]) for (const z of [-.37, .37]) if (k < 2 || R() < .7) { b.box('woodF', .71, .48, .71, x + J(.015), .12 + k * .485, z + J(.015), k % 2 ? '#a8804f' : '#b58c5c', .012); if (k) b.box('plain', .07, .003, .7, x, .6 + k * .485, z, '#d0ba8f'); } },
  monitors(b) { b.box('woodF', 4, .045, .85, 0, .72, 0, '#3b4046', .01).box('metal', 3.8, .7, .05, 0, 0, -.36, '#2a2e33'); for (let i = 0; i < 6; i++) { const x = -1.6 + i * .64; screen(b, x, -.22, J(.06), true, .76); b.box('gloss', .58, .34, .03, x, 1.24, -.34, '#090a0c').box('glow', .54, .3, .004, x, 1.26, -.322, '#58727a'); } for (const x of [-.9, .7]) { b.box('plain', .5, .02, .16, x, .765, .2, BLACK, .006); chair(b, x + J(.1), .78, Math.PI + J(.4), '#1d2126'); } b.box('plain', .3, .05, .22, 1.6, .765, .18, '#33373c', .01); },
  lockers(b) { for (let i = 0; i < 4; i++) b.box('metal', .44, 1.55, .48, -.67 + i * .447, 0, 0, '#4d6270', .012).box('plain', .2, .012, .01, -.67 + i * .447, 1.3, .245, BLACK).box('metal', .025, .12, .02, -.52 + i * .447, .8, .25, STEEL); },
  table(b) { b.box('woodF', 2, .045, 1, 0, .73, 0, OAK, .01); for (const x of [-.92, .92]) for (const z of [-.42, .42]) b.box('metal', .05, .73, .05, x, 0, z, STEEL); for (let i = 0; i < 14; i++) b.box('plain', .23, .006, .12, -.75 + R() * .75, .776 + i * .003, J(.35), ['#8f8b80', '#85795f', '#7c8488'][i % 3], 0, [0, J(1.5), 0]); b.box('woodF', .4, .22, .3, .7, .775, -.25, '#b58c5c', .008, [0, .2, 0]); },
  reception(b) { b.box('woodF', 4, 1.05, .16, 0, 0, .36, '#6b482f', .015).box('marble', 4.06, .05, .34, 0, 1.05, .32, '#ffffff', .012).box('woodF', 4, .04, .68, 0, .74, -.1, OAK, .01); for (const x of [-1.98, 1.98]) b.box('woodF', .05, 1.05, .8, x, 0, 0, '#6b482f'); for (let i = 0; i < 9; i++) b.box('metal', .012, .95, .012, -1.8 + i * .45, .05, .445, '#b08d45'); screen(b, .5, .08, Math.PI, true, .78); screen(b, 1.4, .08, Math.PI, false, .78); chair(b, .55, -.72, .2); b.cyl('plain', .09, .06, .2, 1.75, 1.1, .32, '#d5d1c8'); leaves(b, 1.75, .32, 1.28, 16, .32, '#4b7a40'); },
  column(b) { b.box('plaster', .62, 1.62, .62, 0, 0, 0, '#d8cbb8', .03).box('metal', .7, .1, .7, 0, 0, 0, '#8d7440', .02); },
  vending(b) { const c = R() < .5 ? '#4a1b1a' : '#1f2f40'; b.box('plain', .98, 1.56, .76, 0, 0, 0, c, .02).box('glow', .62, 1, .01, -.12, .45, .383, '#8fa9b5').box('plain', .2, .5, .01, .36, .7, .384, BLACK); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) b.cyl('plain', .035, .035, .13, -.38 + i * .105, .5 + r * .24, .4, BOOK[(r * 3 + i) % 8], null, 8); },
  bench(b) { for (let i = 0; i < 4; i++) b.box('woodF', 1.6, .035, .09, 0, .42, -.15 + i * .1, OAK, .008); for (const x of [-.65, .65]) b.box('metal', .05, .42, .4, x, 0, 0, DARK); },
  sideboard(b) { b.box('woodF', 1.5, .8, .46, 0, 0, 0, WALNUT, .012); for (const x of [-.37, .37]) b.box('woodF', .7, .7, .012, x, .05, .235, '#7a563d', .004); },
  bin(b) { b.cyl('metal', .17, .14, .5, 0, 0, 0, '#5b6166', null, 18).cyl('plain', .155, .155, .01, 0, .47, 0, '#111', null, 16); for (let i = 0; i < 4; i++) b.ball('plain', .05, .04, .05, J(.08), .48, J(.08), '#d8d6cf', [R(), R(), 0], 6); },
  rug(b, f) { const c = f.z < 10 ? '#3b1f1c' : '#20272e'; b.box('fabric', f.w, .018, f.d, 0, 0, 0, '#4c4234', .006).box('fabric', f.w - .24, .02, f.d - .24, 0, .002, 0, c, .006).box('fabric', f.w - .7, .021, f.d - .7, 0, .003, 0, '#4c4234', .006).box('fabric', f.w - .8, .022, f.d - .8, 0, .004, 0, c, .006); },
  board(b) { b.box('plain', 2.3, 1, .03, 0, .5, 0, '#e8ebea', .01).box('metal', 2.4, .04, .06, 0, .48, .02, STEEL); for (let i = 0; i < 6; i++) b.box('plain', .3 + R() * .7, .012, .004, -.6 + R(), .7 + i * .11, .018, ['#234e8c', '#9c2f2f', '#333'][i % 3]); },
  boxes(b) { b.box('woodF', .5, .36, .42, -.18, 0, -.08, '#b58c5c', .01, [0, .15, 0]).box('woodF', .4, .3, .34, .22, 0, .12, '#a57c4c', .01, [0, -.3, 0]).box('woodF', .38, .26, .32, -.16, .36, -.06, '#c09a69', .01, [0, -.2, 0]).box('plain', .05, .003, .32, -.16, .62, -.06, '#d8c69e', 0, [0, -.2, 0]); },
  papers(b) { for (let i = 0; i < 8; i++) b.box('plain', .21, .003, .297, J(.6), .002 + i * .002, J(.6), '#77746a', 0, [0, R() * 6, 0]); },
  chair(b) { chair(b, 0, 0, 0, '#33241b'); },
  debris(b) {                                                        // broken glass, plaster and torn paper
    for (let i = 0; i < 46; i++) { const a = R() * 6.3, d = R() ** 1.4 * .8, s = .006 + R() * .02; b.add('gloss', new T.CylinderGeometry(s, s * (.4 + R()), .006, 3), ['#8fa3a8', '#5f7076', '#b4c0c2'][i % 3], new T.Matrix4().makeRotationY(R() * 6).setPosition(Math.cos(a) * d, .006, Math.sin(a) * d * .7)); }
    for (let i = 0; i < 14; i++) b.box('concrete', .015 + R() * .035, .01 + R() * .02, .015 + R() * .035, J(.6), 0, J(.4), '#b5afa4', .006, [0, R() * 6, 0]);
  },
  bag(b) { b.ball('fabric', .21, .1, .15, 0, .09, 0, '#2a2622', [0, .3, .1]).box('fabric', .03, .02, .4, .1, .01, .16, '#1d1a17', 0, [0, 1, 0]).box('plain', .21, .004, .29, .32, .004, -.1, '#a8a498', 0, [0, .7, 0]).box('gloss', .075, .009, .15, -.3, .003, .14, '#0b0c0e', .003, [0, .5, 0]).cyl('plain', .012, .012, .1, .25, .01, .22, '#5a2a22', [1.57, 0, .6], 6); },
  fallen(b) {                                                        // a chair knocked over
    b.box('fabric', .08, .46, .46, .06, .02, 0, '#1f2226', .03).box('fabric', .46, .4, .07, -.22, .03, -.24, '#1f2226', .03, [0, .1, 0]).cyl('metal', .025, .025, .36, .26, .06, 0, '#5b5f62', [0, 0, Math.PI / 2], 8); for (let i = 0; i < 5; i++) { const t = i * 1.2566 + .3; b.box('plain', .035, .26, .05, .46, .1 + Math.sin(t) * .12, Math.cos(t) * .14, BLACK, 0, [t, 0, 0]); }
  }
};
// an open drawer or locker, with a clutter of things in it
export function drawerModel(o) {
  const b = new Builder(), steel = ['cabinet', 'desk', 'pod', 'lockers', 'monitors'].includes(o.type), m = steel ? 'metal' : 'woodF', c = steel ? '#5d6468' : '#5a4433', w = o.w, h = o.type === 'lockers' ? .3 : .13, d = .36;
  b.box(m, w, h + .03, .014, 0, 0, d / 2, c, .003).box(m, .012, h, d, -w / 2, 0, 0, c).box(m, .012, h, d, w / 2, 0, 0, c).box('plain', w, .008, d, 0, 0, 0, '#0e0f10').box('metal', .11, .016, .024, 0, h * .55, d / 2 + .016, '#8d9294');
  for (let i = 0; i < 5; i++) b.box('plain', w * (.45 + R() * .3), .004, d * .6, J(.03), .02 + i * .008, J(.03), ['#8f8b80', '#a19c8e', '#7a7f80'][i % 3], 0, [0, J(.4), 0]); b.cyl('plain', .006, .006, .13, J(.08), .07, .05, '#3a2622', [1.57, 0, R()], 6).box('gloss', .06, .02, .04, -w * .25, .065, -.05, '#17191b', .004);
  return b;
}
export function phoneModel(b, p) {
  b.at(p.x, p.y, p.z, p.room === 'cafe' ? Math.PI / 2 : p.room === 'director' ? Math.PI : Math.PI / 2);
  b.box('plain', .2, .05, .2, 0, 0, 0, '#1c1b1a', .015).box('plain', .07, .045, .23, -.07, .05, 0, '#262423', .02).box('plain', .09, .01, .11, .04, .05, .02, '#16181a').box('glow', .08, .008, .035, .04, .052, -.065, '#7fd6a0');
}

/* ---------- the building ---------- */
export const WALL_H = 1.62;
export function buildWorld(mats) {
  const b = new Builder(), T2 = .12;
  b.box('asphalt', W + 60, .1, H + 60, W / 2, -.14, H / 2);
  for (const o of OPENINGS) if (o.kind === 'exit') { const v = o.dir === 'v', s = o.x === 0 ? -1 : 1; b.box('concrete', v ? 2.4 : 5, .05, v ? 3 : 2.4, v ? o.x + s * 1.3 : o.x, -.05, v ? o.z : o.z + 1.3, '#b9b6ae', .01); b.box('plain', v ? .8 : 2, .02, v ? 1.3 : .8, v ? o.x - s * .75 : o.x, 0, v ? o.z : o.z - .75, '#1b1c1d', .006); }
  for (const r of ROOMS) b.add(r.floor, new T.PlaneGeometry(r.w, r.h).rotateX(-Math.PI / 2), '#ffffff', new T.Matrix4().makeTranslation(r.x + r.w / 2, 0, r.z + r.h / 2));
  const wall = (mat, w, a, z, h, y, t, off, col, r = 0) => { const L = z - a, c = (a + z) / 2; w.dir === 'h' ? b.box(mat, L, h, t, c, y, w.k + off, col, r) : b.box(mat, t, h, L, w.k + off, y, c, col, r); };
  for (const w of WALLS) {
    const e = w.win ? 0 : T2 - .005, ext = w.dir === 'h' ? (w.k === 0 || w.k === H) : (w.k === 0 || w.k === W);
    if (w.win) { wall('plaster', w, w.a, w.b, .75, 0, T2 * 2, 0, '#c9c6bd'); wall('plain', w, w.a, w.b, .04, .75, .34, 0, '#e4e2dc', .01); wall('glass', w, w.a, w.b, .8, .79, .02, 0, '#7fa6b8'); wall('metal', w, w.a, w.b, .04, WALL_H - .04, .1, 0, '#2c3034'); for (const p of [w.a + .02, (w.a + w.b) / 2, w.b - .02]) wall('metal', w, p - .02, p + .02, .85, .77, .07, 0, '#2c3034'); continue; }
    wall('plaster', w, w.a - e, w.b + e, WALL_H, 0, T2 * 2, 0, ext ? '#cfcabf' : '#ffffff'); wall('plain', w, w.a - e, w.b + e, .015, WALL_H, T2 * 2 + .004, 0, '#25282c');
  }
  for (const r of ROOMS) {                                          // painted lower half and skirting, in each room's own colour
    for (const w of WALLS) {
      if (w.win) continue; const h = w.dir === 'h', lo = Math.max(w.a, h ? r.x : r.z), hi = Math.min(w.b, h ? r.x + r.w : r.z + r.h); if (hi - lo < .05) continue;
      for (const [k, s] of h ? [[r.z, 1], [r.z + r.h, -1]] : [[r.x, 1], [r.x + r.w, -1]]) if (k === w.k) { wall('plaster', w, lo, hi, .95, .1, .012, s * (T2 + .006), r.tint); wall('woodF', w, lo, hi, .1, 0, .022, s * (T2 + .011), '#2e2a27'); wall('woodF', w, lo, hi, .035, 1.05, .024, s * (T2 + .012), '#4a433c'); }
    }
  }
  for (const o of OPENINGS) if (o.kind !== 'window' && o.kind !== 'gap') for (const s of [-1, 1]) {      // door frames
    const c = o.kind === 'exit' ? '#45201d' : o.kind === 'security' ? '#6b572c' : '#3a2f26', p = s * (o.w / 2 - .02); o.dir === 'h' ? b.box('woodF', .09, WALL_H + .03, .3, o.x + p, 0, o.z, c, .01) : b.box('woodF', .3, WALL_H + .03, .09, o.x, 0, o.z + p, c, .01);
  }
  for (const f of FURNITURE) { b.at(f.x, 0, f.z, [0, Math.PI / 2, Math.PI, -Math.PI / 2][f.r]); FURN[f.type](b, f); }
  // a few parked cars and painted lines outside the main door
  b.at(0, 0, 0); for (let i = 0; i < 9; i++) b.box('plain', .1, .004, 4, 4 + i * 2.8 + (i > 4 ? 12 : 0), -.04, H + 6.5, '#b9b8b0');
  for (const [x, c] of [[5.4, '#5d6a74'], [11, '#6d2620'], [35.4 - 2.8, '#c9c7c0'], [38.2, '#22262b']]) { b.at(x, -.04, H + 6.5, x > 20 ? Math.PI : 0); carBody(b, c); }
  b.at(0, 0, 0);
  return b;
}
export function carBody(b, c, police) {
  b.box('gloss', 1.75, .5, 4.2, 0, .3, 0, c, .16).box('gloss', 1.45, .5, 2.1, 0, .75, -.15, police ? '#e8eaec' : c, .2).box('gloss', 1.36, .38, .5, 0, .78, .84, '#0b0e11', .1, [-.6, 0, 0]).box('gloss', 1.34, .36, .4, 0, .78, -1.16, '#0b0e11', .1, [.6, 0, 0]);
  for (const x of [-.8, .8]) for (const z of [-1.3, 1.35]) b.cyl('plain', .33, .33, .22, x, .22, z, '#0b0c0d', [0, 0, Math.PI / 2], 18); for (const x of [-.62, .62]) b.box('gloss', .3, .12, .06, x, .5, 2.08, '#dfe6ea', .02).box('gloss', .3, .12, .06, x, .5, -2.08, '#5c0f0f', .02);
}
export function doorMesh(mats, d) {
  const out = [], n = d.w > 2 ? 2 : 1, w = (d.w - .1) / n;
  for (let i = 0; i < n; i++) {
    const b = new Builder(), s = i ? -1 : 1, c = d.kind === 'exit' ? '#4d201d' : d.kind === 'security' ? '#4d5358' : '#5e4837', m = d.kind === 'door' ? 'woodF' : 'metal';
    b.box(m, w, WALL_H - .03, .055, s * w / 2, .01, 0, c, .008); for (const q of [-1, 1]) { b.box('metal', .13, .025, .05, s * (w - .12), .82, q * .05, '#cfd3d5', .008); if (d.kind === 'exit') b.box('metal', w * .75, .05, .05, s * w / 2, .75, q * .06, '#b8bcbf', .015); if (d.kind === 'security') b.box('plain', .1, .16, .03, s * (w - .15), .95, q * .035, '#17191b', .006).box('glow', .06, .02, .034, s * (w - .15), 1.07, q * .036, '#ff4b3a'); if (d.kind === 'door') b.box('glass', w * .3, .5, .01, s * w / 2, .95, q * .03, '#a7c3cc'); }
    const g = b.build(mats), h = new T.Group(); h.add(g); h.userData = { side: s };
    if (d.dir === 'h') h.position.set(d.x - s * (d.w / 2 - .05), 0, d.z); else { h.position.set(d.x, 0, d.z + s * (d.w / 2 - .05)); h.userData.base = Math.PI / 2; }
    h.userData.base ||= 0; h.rotation.y = h.userData.base; out.push(h);
  }
  return out;
}

export { M };
