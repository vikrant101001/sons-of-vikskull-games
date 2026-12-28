/*
  Escape from Notjub: the camera, the light and everything drawn in 3D. The rules live in sim.js.
*/
import * as T from './lib/three.js';
import { W, H, M, GW, GH, CELL, ROOMS, OPENINGS, FURNITURE, PHONES, at, tall, wallsOnly, glass, roomAt } from './map.js';
import { makeMaterials, buildWorld, doorMesh, drawerModel, phoneModel, carBody, Builder } from './models.js';
import { makePerson, pose, LOOKS, GUNMAN } from './people.js';

const SW = W + M * 2, SH = H + M * 2;                             // the ground the light and sight pictures cover
export const PCOL = ['#c9a558', '#7f97b8', '#aeb4b8', '#cfc6b3', '#9a82a6', '#b67b52', '#b5564a', '#8fa9c0', '#8ca270'];

/* ---------- the light of the ceiling lamps, worked out once ----------
   For each spot on the floor: how much light arrives (with walls in the way) and from where. */
function bakeLight() {
  const K = 6, w = SW * K, h = SH * K, col = new Float32Array(w * h * 4), dir = new Float32Array(w * h * 4);
  const lamps = [];
  for (const r of ROOMS) for (let j = 0; j < r.lamps[1]; j++) for (let i = 0; i < r.lamps[0]; i++) {
    const warm = ['cafe', 'director', 'lobby', 'mail'].includes(r.id), cold = ['server', 'security'].includes(r.id);
    const c = warm ? [1, .76, .5] : cold ? [.5, .74, .95] : r.id === 'wc' || r.id === 'kitchen' ? [.8, 1, .92] : [.94, .97, .88];
    const n = lamps.length, dead = r.lamps[0] * r.lamps[1] > 3 && (i * 5 + j * 3 + ROOMS.indexOf(r)) % 4 === 0, fl = !dead && n % 9 === 4;   // some lamps are out, a few flicker
    if (!dead) lamps.push({ x: r.x + r.w * (i + .5) / r.lamps[0], z: r.z + r.h * (j + .5) / r.lamps[1], p: r.bright * (r.id.startsWith('corr') || r.id.startsWith('vc') ? 11 : 18), c, fl });
  }
  const clear = (ax, az, bx, bz, tall) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .2); for (let i = 1; i < n; i++) if (tall[at(ax + (bx - ax) * i / n, az + (bz - az) * i / n)]) return 0; return 1; };
  const jit = [[.5, .22], [-.5, -.22], [.18, -.5], [-.18, .5]];
  // moonlight: from every window and the glass of the main door, slanting in
  const wins = OPENINGS.filter(o => o.kind === 'window' || o.kind === 'exit').map(o => ({ ...o, n: o.dir === 'h' ? [0, o.z === 0 ? 1 : -1] : [o.x === 0 ? 1 : -1, 0] }));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + .5) / K - M, z = (j + .5) / K - M, q = (j * w + i) * 4, inside = x > 0 && z > 0 && x < W && z < H;
    let dx = 0, dz = 0, dy = 0, fk = 0, tot = 0;
    if (!inside) { const e = Math.hypot(x - Math.max(0, Math.min(W, x)), z - Math.max(0, Math.min(H, z))); col[q] = .10; col[q + 1] = .13; col[q + 2] = .2; col[q + 3] = .32; dir[q] = .5; dir[q + 1] = .5 + .5; dir[q + 2] = .35; if (z > H && Math.abs(x - 24) < 7) { const g = 1.3 * Math.exp(-((x - 24) ** 2) / 9 - e * .5); col[q] += g; col[q + 1] += g * .78; col[q + 2] += g * .5; } continue; }
    const cell = at(x, z), block = tall[cell] ? wallsOnly : tall; if (wallsOnly[cell] && !glass[cell]) { col[q + 3] = -1; continue; }
    for (const l of lamps) {
      const ex = l.x - x, ez = l.z - z, d2 = ex * ex + ez * ez; if (d2 > 64) continue;
      let v = 0; for (const [a, b] of jit) v += clear(x, z, l.x + a, l.z + b, block); if (!v) continue;
      const d = Math.sqrt(d2 + 6.2), e = l.p * v / 4 * 2.5 / (d * d * d) * Math.max(0, 1 - d2 / 64);
      col[q] += e * l.c[0]; col[q + 1] += e * l.c[1]; col[q + 2] += e * l.c[2]; dx += ex / d * e; dz += ez / d * e; dy += 2.5 / d * e; tot += e; if (l.fl) fk += e;
    }
    let m = 0;
    for (const o of wins) { const ex = x - o.x, ez = z - o.z, f = ex * o.n[0] + ez * o.n[1]; if (f < .05 || f > 6) continue; const s = o.dir === 'h' ? ex - f * .35 : ez - f * .35, g = Math.max(0, 1 - Math.max(0, Math.abs(s) - o.w / 2 * .8) / (.12 + f * .16)); if (g > 0 && clear(x, z, o.x + o.n[0] * .3, o.z + o.n[1] * .3, block)) m += g * Math.exp(-f * .38); }
    const l = Math.hypot(dx, dy, dz) || 1; dir[q] = dx / l; dir[q + 1] = dy / l || 1; dir[q + 2] = dz / l; dir[q + 3] = tot ? fk / tot : 0; col[q + 3] = m;
    const r = roomAt(x, z), b = .05 + (r ? r.bright * .07 : 0); col[q] += b; col[q + 1] += b * 1.02; col[q + 2] += b * 1.12;                     // light bounced about the room
    let ao = 1; for (const [a, c] of [[.35, 0], [-.35, 0], [0, .35], [0, -.35]]) if (wallsOnly[at(x + a, z + c)]) ao -= .16; col[q] *= ao; col[q + 1] *= ao; col[q + 2] *= ao;
  }
  { const o = col.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = (j * w + i) * 4; if (o[q + 3] === -1) continue; for (let k = 0; k < 4; k++) { let s = o[q + k] * 2, n = 2; for (const d of [-1, 1, -w, w]) { const p = q + d * 4; if (o[p + 3] !== -1) { s += o[p + k]; n++; } } col[q + k] = s / n; } } }   // soften the shadow edges
  for (let pass = 0; pass < 3; pass++) {                            // carry light a little way into the walls, so their faces aren't black
    const done = [];
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = (j * w + i) * 4; if (col[q + 3] !== -1) continue; let n = 0; const s = [0, 0, 0, 0, 0, 0, 0, 0]; for (const o of [-1, 1, -w, w]) { const p = q + o * 4; if (col[p + 3] === -1) continue; n++; for (let k = 0; k < 4; k++) { s[k] += col[p + k]; s[k + 4] += dir[p + k]; } } if (n) done.push([q, s.map(v => v / n)]); }
    for (const [q, s] of done) for (let k = 0; k < 4; k++) { col[q + k] = s[k]; dir[q + k] = s[k + 4]; }
  }
  // soft dark under furniture: only the floor feels it
  const occ = new Float32Array(w * h); for (const f of FURNITURE) if (f.h) { const a = (f.r % 2 ? f.d : f.w) / 2 - .04, c = (f.r % 2 ? f.w : f.d) / 2 - .04; for (let j = Math.floor((f.z - c + M) * K); j < (f.z + c + M) * K; j++) for (let i = Math.floor((f.x - a + M) * K); i < (f.x + a + M) * K; i++) occ[j * w + i] = f.type === 'pod' || f.type === 'cafetable' || f.type === 'meeting' ? .62 : .9; }
  for (let p = 0; p < 3; p++) { const o = occ.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i; occ[q] = (o[q] * 2 + o[q - 1] + o[q + 1] + o[q - w] + o[q + w]) / 6; } }
  const tex = d => { const a = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) a[i] = T.DataUtils.toHalfFloat(Math.max(-1, Math.min(60, d[i] === -1 && i % 4 === 3 ? 0 : d[i]))); const t = new T.DataTexture(a, w, h, T.RGBAFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const oc = new Uint8Array(w * h * 4); occ.forEach((v, i) => { oc[i * 4] = v * 255; }); const ot = new T.DataTexture(oc, w, h, T.RGBAFormat); ot.magFilter = ot.minFilter = T.LinearFilter; ot.needsUpdate = true;
  return { col: tex(col), dir: tex(dir), occ: ot };
}

function weakGpu() {                                                // built-in graphics: smoothing the edges costs too much there
  const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return /Intel(?!.*Arc)|Mali|Adreno|PowerVR|SwiftShader/i.test(n);
}

export class View {
  constructor(canvas) {
    const weak = weakGpu(), r = this.r = new T.WebGLRenderer({ canvas, antialias: !weak, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor('#05070a');
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(28, 1, .5, 200);
    this.x = 24; this.z = 21; this.h = 34; this.tx = 24; this.tz = 21; this.th = 34; this.shake = 0; this.t = 0; this.q = weak ? Math.max(.7, Math.min(devicePixelRatio || 1, Math.sqrt(1.02e6 / (innerWidth * innerHeight)))) : Math.min(devicePixelRatio || 1, 1.75);    // built-in graphics: about a million pixels, whatever the window this.slow = 0; this.fast = 0;
    const t0 = performance.now(), L = bakeLight(); this.times = { light: performance.now() - t0 | 0 };
    this.visData = new Uint8Array(GW * GH * 4); this.visNow = new Float32Array(GW * GH);
    this.visTex = new T.DataTexture(this.visData, GW, GH, T.RGBAFormat); this.visTex.magFilter = this.visTex.minFilter = T.LinearFilter;
    this.u = { lmCol: { value: L.col }, lmDir: { value: L.dir }, lmOcc: { value: L.occ }, visMap: { value: this.visTex }, uTime: { value: 0 }, uMoon: { value: new T.Vector3(.16, .24, .42) }, uFlick: { value: 1 }, uLamp: { value: 1 }, uFog: { value: 1 }, grime: { value: this.grimeTex() } };
    this.mats = makeMaterials((m, glow) => this.patch(m, glow));
    const hemi = new T.HemisphereLight('#8fa4c0', '#2a2622', .05); this.scene.add(hemi);
    const world = this.world = buildWorld(this.mats);
    for (const p of PHONES) phoneModel(world, p);
    world.at(0, 0, 0); this.static = world.build(this.mats); this.static.traverse(o => { o.matrixAutoUpdate = false; o.frustumCulled = false; }); this.scene.add(this.static);
    this.torch = new T.SpotLight('#fff1d6', 150, 24, .44, .55, 1.7); this.torch.castShadow = true; const s = this.torch.shadow; s.mapSize.set(1024, 1024); s.camera.near = .25; s.camera.far = 24; s.bias = -.0012; s.normalBias = .025; s.radius = 3; s.autoUpdate = false; this.tick = 0;
    this.scene.add(this.torch, this.torch.target);
    this.flash = new T.PointLight('#ffb35c', 0, 11, 1.6); this.u.uFlashAt = { value: this.flash.position }; this.u.uFlash = { value: 0 };    // not a real light: the shader below adds it, which is far cheaper
    this.blobs = this.blobMat();
    this.people = LOOKS.map(l => this.person(l)); this.gun = this.person(GUNMAN); this.gun.fade = 0;
    this.makeBeam(); this.makeItems(); this.makeRings(); this.pools = []; this.tracers = []; this.cars = null;
    this.ray = new T.Vector3();
  }
  grimeTex() {                                                      // years of dirt, and what tonight added
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, n, n); let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) { const x = R() * n, y = R() * n, r = 4 + R() ** 3 * 58, k = R() < .62 ? 0 : 235; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -r || x + dx > n + r || y + dy < -r || y + dy > n + r) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${k},${k},${k},${.05 + (i % 7) * .016})`); q.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
    g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = R() * n, y = R() * n, a = R() * 6.3, l = 5 + R() * 34; g.strokeStyle = `rgba(20,20,20,${.05 + R() * .16})`; g.lineWidth = .5 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + R() * 6, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  patch(m, glow) {                                                  // teaches three's own material about our lamps and what the nine can see
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(modelMatrix) * objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn; uniform sampler2D lmCol, lmDir, lmOcc, visMap, grime; uniform vec3 uMoon; uniform vec3 uFlashAt; uniform float uFlick, uLamp, uTime, uFog, uFlash;
        float seenAt(vec2 p); vec2 onMap(vec2 p) { return (p + ${M.toFixed(1)}) / vec2(${SW.toFixed(1)}, ${SH.toFixed(1)}); }
        float seenAt(vec2 p) { return .25 * (texture2D(visMap, onMap(p + vec2(.17, .06))).r + texture2D(visMap, onMap(p + vec2(-.06, .17))).r + texture2D(visMap, onMap(p + vec2(-.17, -.06))).r + texture2D(visMap, onMap(p + vec2(.06, -.17))).r); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${glow === 'body' ? '' : 'float dirt = texture2D(grime, vWp.xz * .11 + vWp.y * vec2(.23, .31)).r * .6 + texture2D(grime, vWp.zx * .37 + .3).r * .4; float gr = smoothstep(.28, .8, dirt); diffuseColor.rgb *= mix(vec3(.34, .32, .29), vec3(1.), gr); roughnessFactor = clamp(roughnessFactor + (1. - gr) * .22, .1, 1.);'}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 wn = normalize(vWn); vec2 off = wn.xz * .2; vec2 mp = onMap(vWp.xz + off);
        float inside = step(-.1, vWp.x) * step(vWp.x, ${(W + .1).toFixed(1)}) * step(-.1, vWp.z) * step(vWp.z, ${(H + .1).toFixed(1)});
        float vis = mix(1., mix(1., smoothstep(.05, .8, seenAt(vWp.xz + wn.xz * .28)), inside), uFog);
        if (vWp.y > 1.6) vis = max(vis, .35);
        reflectedLight.directDiffuse *= vis; reflectedLight.directSpecular *= vis;
        vec4 lc = texture2D(lmCol, mp), ld = texture2D(lmDir, mp);
        float under = 1. - texture2D(lmOcc, onMap(vWp.xz)).r * (1. - smoothstep(.0, .5, vWp.y));
        IncidentLight lamp; lamp.visible = true;
        lamp.direction = normalize((viewMatrix * vec4(normalize(ld.xyz + vec3(0., .25, 0.)), 0.)).xyz);
        lamp.color = lc.rgb * 1.6 * uLamp * under * mix(1., uFlick, ld.a);
        RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        lamp.direction = normalize((viewMatrix * vec4(-.35, .8, .2, 0.)).xyz); reflectedLight.directDiffuse += max(0., dot(geometryNormal, lamp.direction)) * uMoon * max(0., lc.a) * 3. * under * BRDF_Lambert(material.diffuseColor);
        if (uFlash > .01) { vec3 fd = uFlashAt - vWp; float fl = max(.3, length(fd)), fw = max(0., 1. - pow(fl / 11., 4.)); reflectedLight.directDiffuse += vec3(1., .46, .11) * uFlash * vis * pow(fl, -1.6) * fw * fw * max(0., dot(wn, fd / fl)) * BRDF_Lambert(material.diffuseColor); }
        reflectedLight.indirectDiffuse += lc.rgb * uLamp * under * material.diffuseColor * (.36 + .1 * wn.y);`)
        .replace('#include <opaque_fragment>', `${glow === 'body' ? 'float edge = pow(1. - abs(dot(normalize(vWn), normalize(cameraPosition - vWp))), 3.); outgoingLight += edge * (lc.rgb * .05 * uLamp + vec3(.010, .014, .018)) * vis;' : ''}
        ${glow === 'glow' ? 'outgoingLight += vColor * vColor * 2.6;' : ''}
        float grey = dot(outgoingLight, vec3(.3, .5, .2)); outgoingLight = mix(mix(vec3(grey), outgoingLight, .45) * vec3(.26, .31, .38), outgoingLight, vis);
        float lum = dot(outgoingLight, vec3(.3, .55, .15)); outgoingLight = mix(vec3(lum), outgoingLight, ${glow === 'body' ? '.5' : '.72'})${glow === 'body' ? ' * .82' : ''}; outgoingLight = mix(outgoingLight * vec3(.92, 1., 1.03), outgoingLight * vec3(1.04, 1., .94), smoothstep(.02, .5, lum));     // cold in the shadows, a little warmth in the light
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'notjub' + (glow || ''); return m;
  }
  basic(o) { return new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o }); }
  blobMat() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(.45, 'rgba(0,0,0,.25)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return this.basic({ map: new T.CanvasTexture(c) }); }
  person(l) {
    const p = makePerson(l, this.mats); for (const { r } of p.ribbons) this.scene.add(r.mesh); p.blob = new T.Mesh(new T.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), this.blobs); p.blob.position.y = .025; p.blob.renderOrder = 1; p.g.add(p.blob); this.scene.add(p.g); return p;
  }
  makeBeam() {                                                      // dust lit by the flashlight, cut off by walls
    const n = this.beamN = 34, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array((n + 1) * 2), 1));
    const ix = []; for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.beam = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.u,
      vertexShader: 'attribute float a; varying float vA; varying vec3 p; void main() { vA = a; p = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vA; varying vec3 p; uniform sampler2D visMap; uniform float uFog; void main() { float v = mix(1., smoothstep(.1, .9, texture2D(visMap, (p.xz + ${M.toFixed(1)}) / vec2(${SW.toFixed(1)}, ${SH.toFixed(1)})).r), uFog); gl_FragColor = vec4(vec3(1., .9, .7) * vA * .16 * v, 1.); }` }));
    this.beam.frustumCulled = false; this.beam.renderOrder = 4; this.scene.add(this.beam);
  }
  makeItems() {
    const k = new Builder(); k.add('metal', new T.TorusGeometry(.05, .009, 8, 20), '#e0b040', new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .012, 0)); k.box('metal', .022, .012, .13, .02, .004, .1, '#e0b040').box('metal', .04, .012, .015, .035, .004, .15, '#e0b040').box('metal', .02, .01, .12, -.03, .004, .1, '#c5c9cc').box('plain', .05, .01, .07, -.05, .004, -.07, '#b3271f'); this.keyM = k.build(this.mats); this.keyM.scale.setScalar(1.7); this.scene.add(this.keyM); this.trays = new Map();
  }
  makeRings() {
    const ring = (a, b, c, o) => { const m = new T.Mesh(new T.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), this.basic({ color: c, opacity: o })); m.renderOrder = 2; m.position.y = .03; this.scene.add(m); return m; };
    this.sel = ring(.42, .435, '#e9e4d8', .8); this.sel2 = ring(.3, .42, '#e9e4d8', .07);
  }
  setGame(g) {
    this.game = g; for (const m of this.trays.values()) this.drop(m); this.trays.clear(); if (this.doors) for (const d of this.doors) for (const m of d.m) this.drop(m);
    this.doors = g.doors.map(d => { const m = doorMesh(this.mats, d); m.forEach(o => this.scene.add(o)); return { d, m }; });
    for (const p of this.pools.concat(this.tracers)) { this.drop(p.m); p.m.material.map?.dispose(); } this.pools = []; this.tracers = []; if (this.cars) { this.drop(this.cars); this.cars = null; }
    this.people.forEach((p, i) => { p.dead = 0; p.root.rotation.set(0, 0, 0); p.root.position.set(0, 0, 0); p.g.visible = true; p.g.position.set(g.people[i].x, 0, g.people[i].z); p.g.rotation.y = g.people[i].dir; p.shout = 0; });
    this.visNow.fill(0); this.gun.fade = 0;
  }
  focus(x, z, h) { this.tx = x; this.tz = z; if (h) this.th = h; }
  clampCam() { this.th = Math.max(7, Math.min(74, this.th)); this.tx = Math.max(-1, Math.min(W + 1, this.tx)); this.tz = Math.max(-1, Math.min(H + 6, this.tz)); }
  size() { const w = innerWidth, h = innerHeight; if (w !== this.w || h !== this.hh || this.q !== this.lq) { this.w = w; this.hh = h; this.lq = this.q; this.r.setPixelRatio(this.q); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 44 : 28; this.cam.updateProjectionMatrix(); } }
  toScreen(x, y, z) { const v = this.ray.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.hh, v.z < 1]; }
  toGround(sx, sy, y = 0) { const v = this.ray.set(sx / this.w * 2 - 1, 1 - sy / this.hh * 2, .5).unproject(this.cam).sub(this.cam.position), k = (y - this.cam.position.y) / v.y; return { x: this.cam.position.x + v.x * k, z: this.cam.position.z + v.z * k }; }
  placeCam() { const tilt = .2, c = this.cam; c.position.set(this.x, this.h * Math.cos(tilt), this.z + this.h * Math.sin(tilt)); if (this.shake > 0) { c.position.x += (Math.random() - .5) * this.shake; c.position.z += (Math.random() - .5) * this.shake; } c.up.set(0, 0, -1); c.lookAt(c.position.x, 0, c.position.z - this.h * Math.sin(tilt)); c.updateMatrixWorld(); }

  drop(o) { this.scene.remove(o); o.traverse(m => m.geometry?.dispose()); }
  warm() {                                                         // draws everything once behind the loading screen, so nothing stutters later
    this.size(); this.x = 24; this.z = 16; this.h = 74; this.placeCam(); this.blood(24, 16, true); this.torch.shadow.needsUpdate = true; this.keyM.visible = this.gun.g.visible = true; this.r.render(this.scene, this.cam); const p = this.pools.pop(); this.drop(p.m); p.m.material.map.dispose();
  }
  shot(e) {
    this.flash.position.set(e.x, 1.5, e.z); this.flash.intensity = 55; this.shake = Math.min(.25, 4 / this.h);
    const a = Math.atan2(e.tx - e.x, e.tz - e.z), l = Math.hypot(e.tx - e.x, e.tz - e.z), m = new T.Mesh(new T.PlaneGeometry(.035, l).rotateX(-Math.PI / 2).translate(0, 0, l / 2), this.basic({ color: '#ffdf9a', opacity: .8, blending: T.AdditiveBlending })); m.position.set(e.x, 1.3, e.z); m.rotation.y = a; m.renderOrder = 5; this.scene.add(m); this.tracers.push({ m, t: .09 });
  }
  blood(x, z, big, dir = 0) {
    if (big) { x -= Math.sin(dir) * 1.15; z -= Math.cos(dir) * 1.15; }                       // under the chest: they fall backwards
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a0505';
    for (let i = 0; i < (big ? 26 : 9); i++) { const a = Math.random() * 6.3, d = Math.random() ** 1.5 * (big ? 30 : 34), r = big ? 6 + Math.random() * 15 : 1 + Math.random() * 4; g.beginPath(); g.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, r * (.7 + Math.random() * .3), a, 0, 7); g.fill(); }
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tx, transparent: true, opacity: .85, roughness: .12, depthWrite: false })); this.patch(m.material); m.material.vertexColors = false; m.position.set(x, .022 + Math.random() * .003, z); m.receiveShadow = true; m.scale.setScalar(big ? .2 : .7); this.scene.add(m); this.pools.push({ m, big });
  }
  policeCars() {
    if (this.cars) return; const g = this.cars = new T.Group();
    for (const [x, z, a] of [[20.5, H + 4.6, 1.2], [28, H + 4.9, -1.35], [24.3, H + 7.6, 1.57]]) { const b = new Builder(); carBody(b, '#16202c', true); b.box('plain', 1, .08, .3, 0, 1.25, -.1, '#111').box('glow', .4, .1, .24, -.26, 1.28, -.1, '#ff2a20').box('glow', .4, .1, .24, .26, 1.28, -.1, '#2b62ff'); const m = b.build(this.mats); m.position.set(x, 0, z); m.rotation.y = a; g.add(m); }
    this.scene.add(g);
  }

  update(dt, sel) {
    const g = this.game, k = g.killer; this.t += dt; this.size(); this.clampCam();
    const e = 1 - Math.exp(-dt * 9); this.x += (this.tx - this.x) * e; this.z += (this.tz - this.z) * e; this.h += (this.th - this.h) * e; this.shake = Math.max(0, this.shake - dt * 1.4); this.placeCam();
    // what the nine see, fading softly
    const v = g.vis, n = this.visNow, d = this.visData, f = 1 - Math.exp(-dt * 9); for (let i = 0; i < v.length; i++) { if (n[i] !== v[i]) { n[i] += (v[i] - n[i]) * f; if (Math.abs(n[i] - v[i]) < .01) n[i] = v[i]; } d[i * 4] = n[i] * 255; } this.visTex.needsUpdate = true;
    const u = this.u; u.uTime.value = this.t; u.uFlick.value = Math.sin(this.t * 13) * Math.sin(this.t * 3.1) * Math.sin(this.t * 1.3) > .22 ? .15 : 1; u.uLamp.value += ((g.police !== null ? .72 : 1) - u.uLamp.value) * dt;
    const near = g.police !== null ? Math.max(0, 1 - g.police / 16) : 0; if (near > 0) this.policeCars(); if (g.over?.how === 'police') u.uFog.value = Math.max(0, u.uFog.value - dt); else u.uFog.value = 1;
    const bl = Math.sin(this.t * 9) > 0; u.uMoon.value.set(.16 + (bl ? 1.9 * near : 0), .24, .42 + (bl ? 0 : 2 * near));
    // the nine
    g.people.forEach((p, i) => {
      const o = this.people[i]; o.g.visible = p.state !== 'out' || p.by === 'police'; for (const { r } of o.ribbons) r.mesh.visible = o.g.visible; if (!o.g.visible) return; o.g.position.set(p.x, 0, p.z); o.g.rotation.y = p.dir; o.shout = Math.max(0, (o.shout || 0) - dt);
      pose(o, { v: p.v, crouch: p.crouch, dead: p.state === 'dead', hurt: p.hp < 2, pose: p.act?.type === 'call' ? 'call' : p.act?.type === 'search' ? 'search' : p.act ? 'work' : o.shout > 0 ? 'shout' : null }, dt, this.t); o.blob.scale.setScalar(p.state === 'dead' ? 1.7 : 1);
    });
    // the gunman: only where someone can see him
    const G = this.gun; G.fade += ((g.killerSeen ? 1 : 0) - G.fade) * Math.min(1, dt * 12); G.g.visible = G.fade > .4; for (const { r } of G.ribbons) r.mesh.visible = G.g.visible; G.g.position.set(k.x, 0, k.z); G.g.rotation.y = k.dir; pose(G, { v: k.v, pose: k.aiming || k.state === 'chase' && k.reload <= 0 ? 'aim' : 'gun' }, dt, this.t);
    const sx = Math.sin(k.dir), cz = Math.cos(k.dir), tc = this.torch, arrested = g.over?.how === 'police'; tc.position.set(k.x + sx * .42 + cz * .16, 1.28, k.z + cz * .42 - sx * .16); const sway = k.moving ? Math.sin(this.t * 7) * .03 : 0; tc.target.position.set(k.x + Math.sin(k.dir + sway) * 6, .25, k.z + Math.cos(k.dir + sway) * 6); tc.intensity = arrested ? 0 : 150;
    tc.shadow.needsUpdate = ++this.tick % 2 === 0 && Math.hypot(k.x - this.x, k.z - this.z) < this.h * .6 + 22;      // the costly part: every other frame, and only when it could be seen
    this.updateBeam(k, sway, arrested);
    // doors, things to find, marks
    for (const { d, m } of this.doors) for (const o of m) o.rotation.y = o.userData.base + d.open * 1.45 * o.userData.side * (d.kind === 'exit' ? (d.out[0] < 0 ? 1 : d.out[0] > 0 ? -1 : -1) : 1);
    for (const b of g.boxes) if (b.open > 0) { let m = this.trays.get(b.id); if (!m) { m = drawerModel(b).build(this.mats); m.rotation.y = Math.atan2(b.dx, b.dz); this.trays.set(b.id, m); this.scene.add(m); } const o = b.open * (2 - b.open) * .3 - .17; m.position.set(b.x + b.dx * o, b.y, b.z + b.dz * o); }
    this.keyM.visible = false; for (const it of g.items) { const m = this.keyM; m.visible = it.seen; m.position.set(it.x, it.y + .01, it.z); m.rotation.y = .3; }
    const p = g.people[sel], on = p && p.state === 'in'; this.sel.visible = this.sel2.visible = !!on; if (on) { this.sel.position.x = this.sel2.position.x = p.x; this.sel.position.z = this.sel2.position.z = p.z; const s = 1 + Math.sin(this.t * 4) * .03; this.sel.scale.set(s, 1, s); this.sel.material.color.set(p.hp < 2 ? '#ff6a55' : '#ffffff'); }
    this.flash.intensity *= Math.exp(-dt * 30); for (const t of this.tracers) { t.t -= dt; t.m.material.opacity = Math.max(0, t.t * 8); if (t.t <= 0) { this.scene.remove(t.m); t.m.geometry.dispose(); t.m.material.dispose(); } } this.tracers = this.tracers.filter(t => t.t > 0);
    for (const o of this.pools) if (o.big && o.m.scale.x < 1.15) o.m.scale.addScalar(dt * .12);
    u.uFlash.value = this.flash.intensity; this.r.render(this.scene, this.cam);
  }
  updateBeam(k, sway, off) {
    this.beam.visible = !off; const P = this.beam.geometry.attributes.position, A = this.beam.geometry.attributes.a, n = this.beamN, x0 = k.x + Math.sin(k.dir) * .55, z0 = k.z + Math.cos(k.dir) * .55, sh = this.game.shut;
    for (let i = 0; i <= n; i++) { const q = i / n * 2 - 1, a = k.dir + sway + q * .4, s = Math.sin(a), c = Math.cos(a); let l = .1; for (; l < 11; l += .1) { const e = at(x0 + s * l, z0 + c * l); if (tall[e] || sh[e]) break; } const w = (1 - q * q) ** 1.5; P.setXYZ(i * 2, x0, 1.2, z0); A.setX(i * 2, w); P.setXYZ(i * 2 + 1, x0 + s * l, 1, z0 + c * l); A.setX(i * 2 + 1, w * Math.max(0, 1 - l / 11)); }
    P.needsUpdate = A.needsUpdate = true;
  }
  tune(ms) {                                                        // keeps it smooth on weaker computers by drawing fewer pixels
    if (ms > 26 && ms < 200) { if (++this.slow > 60 && this.q > .7) { this.q = Math.max(.7, this.q - .2); this.slow = 0; } } else { this.slow = Math.max(0, this.slow - 1); }
  }
}
