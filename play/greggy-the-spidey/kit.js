/* Greggy the Spidey: the drawing kit. Everything is built from simple solids, painted per vertex,
   shaded in three flat tones with ink hatching in the shadows, and given an ink outline. */
import * as T from './lib/three.js';
export { T };

export const INK = '#1c1420';
const UP = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3();

// Ink-and-print shading on top of the normal lights and shadows.
export function paint({ local = false, opacity = 1 } = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: opacity < 1, opacity });
  m.customProgramCacheKey = () => 'greggy' + local;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHatch;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvHatch = ${local ? 'transformed * 1.6' : '(modelMatrix * vec4(transformed, 1.)).xyz'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vHatch;
      float hatchLine(vec3 dir, float n) {
        float c = dot(vHatch, dir) * n, w = fwidth(c), d = abs(fract(c) - .5);
        return (1. - smoothstep(.13 - w, .13 + w, d)) * (1. - smoothstep(.25, .6, w));
      }`).replace('#include <opaque_fragment>', `
      vec3 lumW = vec3(.3, .59, .11);
      float lit = dot(outgoingLight, lumW) / max(dot(diffuseColor.rgb, lumW), .004);
      float tone = .36 + .27 * smoothstep(.36, .41, lit) + .37 * smoothstep(.66, .72, lit);
      outgoingLight *= tone / max(lit, .02);
      float ink = hatchLine(vec3(1., .9, .75), 9.) * (1. - smoothstep(.36, .5, lit)) * .34;
      ink = max(ink, hatchLine(vec3(-1., .9, .75), 9.) * (1. - smoothstep(.16, .26, lit)) * .34);
      outgoingLight = mix(outgoingLight, vec3(.012, .006, .016), ink);
      #include <opaque_fragment>`);
  };
  return m;
}
const world = paint(), body = paint({ local: true });

// Outline: the same solid, pushed out a few pixels and drawn inside out.
export const line = { px: { value: new T.Vector3(.002, .003, 0) } };
const outline = new T.ShaderMaterial({
  side: 1, uniforms: line,
  vertexShader: `attribute vec3 smoothN; uniform vec3 px;
    void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * smoothN);
      p.xy += normalize(n.xy + 1e-5) * px.xy * p.w; gl_Position = p; }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(.012, .007, .015, 1.); }'
});
export function setLine(w, h, thick) { line.px.value.set(thick * 2 / w, thick * 2 / h, 0); }

// One normal per corner, so the outline of a box has no gaps.
function smooth(g) {
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map(), keys = [], out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2000)).join(); keys.push(k);
    const s = sums.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sums.set(k, s);
  }
  keys.forEach((k, i) => out.set(sums.get(k), i * 3));
  g.setAttribute('smoothN', new T.BufferAttribute(out, 3));
}

export class Kit {
  parts = [];
  // o: r = turn [x,y,z], s = stretch [x,y,z], q = quaternion
  add(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    const q = o.q || new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0])));
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(...(o.s || [1, 1, 1]))));
    const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); smooth(g); this.parts.push(g); return this;
  }
  // boxes and cylinders sit on y; balls and rings are centred on it
  box(w, h, d, c, x = 0, y = 0, z = 0, o) { return this.add(new T.BoxGeometry(w, h, d), c, x, y + h / 2, z, o); }
  soft(w, h, d, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new T.RoundedBoxGeometry(w, h, d, 2, o.round || Math.min(w, h, d) * .35), c, x, y + h / 2, z, o); }
  cyl(top, bottom, h, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new T.CylinderGeometry(top, bottom, h, o.n || 12), c, x, y + h / 2, z, o); }
  ball(r, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new T.SphereGeometry(r, o.n || 16, o.m || 10), c, x, y, z, o); }
  ring(r, t, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new T.TorusGeometry(r, t, 6, o.n || 16), c, x, y, z, o); }
  flat(w, d, c, x, y, z) { return this.add(new T.PlaneGeometry(w, d), c, x, y, z, { r: [-Math.PI / 2, 0, 0] }); }
  build({ local = false, ink = true, cast = true, own = false } = {}) {
    const g = new T.Group(); if (!this.parts.length) return g;
    const geo = T.mergeGeometries(this.parts), m = new T.Mesh(geo, own ? paint({ local, opacity: .999 }) : local ? body : world);
    m.castShadow = cast; m.receiveShadow = true; g.add(m); g.solid = m;
    if (ink) { g.ink = new T.Mesh(geo, outline); g.add(g.ink); }
    this.parts = []; return g;
  }
}
export const kit = () => new Kit();

// A limb: one unit tall, stretched between two points each frame.
export const limb = (top, bottom, color, tip) => { const k = kit().cyl(top, bottom, 1, color, 0, 0, 0, { n: 8 }); if (tip) k.cyl(top * 1.02, (top + (bottom - top) * .4) * 1.04, .4, tip, 0, .6, 0, { n: 8 }); return k.build({ local: true }); };
export function span(m, a, b) { v1.subVectors(b, a); const l = v1.length() || .001; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, v1.divideScalar(l)); m.scale.set(1, l, 1); }
// Where the knee goes for a two-part leg from hip to foot, bending towards `up`.
export function knee(hip, foot, l1, l2, up, out) {
  v1.subVectors(foot, hip); const d = Math.min(v1.length(), (l1 + l2) * .995), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d || 1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  v1.normalize(); v2.copy(up).addScaledVector(v1, -up.dot(v1)).normalize();
  return out.copy(hip).addScaledVector(v1, a).addScaledVector(v2, h);
}
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const near = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);
export const turn = (a, to, step) => { const d = Math.atan2(Math.sin(to - a), Math.cos(to - a)); return a + clamp(d, -step, step); };
export const pick = a => a[Math.random() * a.length | 0];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
