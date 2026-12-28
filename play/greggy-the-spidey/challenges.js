/* Greggy the Spidey: doors and windows, up close. Each one is a small 3D scene with its own trick.
   The pointer moves whatever Greggy is holding. Slipping makes noise, and noise brings the family. */
import { T, kit, limb, span, knee, clamp, mix, near, ease } from './kit.js';
import { FUR, FUR2, SOCK } from './actors.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Y = V(0, 1, 0), tmp = V(), dir = V();
const WOOD = '#8a4b3a', WOOD2 = '#7a4032', RED = '#c8372d', RED2 = '#a82c25', CREAM = '#fff6e0', BRASS = '#d9a53a', STEEL = '#9aa5a8';

class Challenge {
  constructor(on) {
    this.on = on; this.scene = new T.Scene(); this.scene.background = new T.Color('#2a1d2c'); this.cam = new T.PerspectiveCamera(36, 1, .1, 60);
    this.scene.add(new T.HemisphereLight('#fff2dc', '#6a5470', 1.5)); const s = new T.DirectionalLight('#fff0d0', 2.6); s.position.set(-3, 4.5, 6); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); s.shadow.bias = -.002; s.shadow.normalBias = .03; this.scene.add(s);
    this.tip = V(0, -1, .5); this.want = V(0, -1, .5); this.vel = V(); this.speed = 0; this.shake = 0; this.done = false; this.opened = 0; this.t = 0; this.bits = [];
    this.arms = [-1, 1].map(i => { const a = { hip: V(i * 1.25, -2.5, 2.3), knee: V(), up: limb(.1, .13, FUR), low: limb(.035, .1, FUR2, SOCK), j: kit().ball(.13, FUR).build({ local: true }), foot: V() }; this.scene.add(a.up, a.low, a.j); return a; });
    this.build(); 
  }
  add(k, parent = this.scene, o) { const g = k.build(o); parent.add(g); return g; }
  group(x = 0, y = 0, z = 0, parent = this.scene) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  // a tool drawn with its tip at 0 and its handle going up +y
  tool(k, lean, grips) { this.held = this.add(k, this.scene, { local: true }); this.lean = lean.normalize(); this.grips = grips; }
  frame(aspect) {
    this.cam.aspect = aspect; const d = 5.4 * Math.max(1, .92 / aspect); this.cam.position.set(this.tip.x * .16 + .12, .1 + this.tip.y * .1, d); this.cam.lookAt(this.tip.x * .05, 0, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  at(p, z) { tmp.set(p.x, p.y, .5).unproject(this.cam).sub(this.cam.position); return V().copy(this.cam.position).addScaledVector(tmp, (z - this.cam.position.z) / tmp.z); }
  slip(loud, msg) { this.shake = 1; this.on.noise(loud); this.hint = msg; this.hintT = 2.2; }
  puff(x, y, z, color, n = 5, v = 1) { for (let i = 0; i < n; i++) { const m = this.add(kit().box(.05, .02, .07, color), this.scene, { local: true }); m.position.set(x, y, z); this.bits.push({ m, v: V((Math.random() - .5) * v, Math.random() * v, Math.random() * v * .8), t: 1.4 }); } }
  update(dt, p) {
    this.t += dt; this.hintT = (this.hintT || 0) - dt; if (this.hintT <= 0) this.hint = this.say();
    const w = this.at(p, this.plane ?? .3); this.want.copy(w); const old = tmp.copy(this.tip).clone();
    if (this.won) { this.opened = Math.min(1, this.opened + dt / 1.1); this.open(ease(this.opened)); this.want.set(.3, -1.9, 1.4); this.tip.lerp(this.want, 1 - Math.exp(-dt * 6)); if (this.opened === 1 && !this.done) { this.done = true; } }
    else { this.want.y = Math.max(this.want.y, -1.75); this.play(dt, p, w); }
    this.speed = mix(this.speed, dt ? old.distanceTo(this.tip) / dt : 0, .25); this.shake = Math.max(0, this.shake - dt * 2.2);
    const q = this.shake * .05, h = this.held; h.position.copy(this.tip); h.position.x += Math.sin(this.t * 60) * q; h.position.y += Math.sin(this.t * 71) * q;
    if (!this.aim) h.quaternion.setFromUnitVectors(Y, dir.copy(this.lean).add(tmp.set(-this.tip.x * .25, -.1 * this.tip.y, 0)).normalize()); 
    h.updateMatrixWorld(true);
    this.arms.forEach((a, i) => { a.foot.set((i ? .05 : -.05), this.grips[i], 0).applyMatrix4(h.matrixWorld); const L = Math.max(1.75, a.hip.distanceTo(a.foot) * .56); knee(a.hip, a.foot, L, L, tmp.set(i ? .9 : -.9, .55, .3).clone(), a.knee); span(a.up, a.hip, a.knee); span(a.low, a.knee, a.foot); a.j.position.copy(a.knee); });
    this.bits = this.bits.filter(b => { b.t -= dt; b.v.y -= dt * 5; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 7; b.m.rotation.z += dt * 5; if (b.t < 0) this.scene.remove(b.m); return b.t > 0; });
  }
  move(dt, k = 16) { this.tip.lerp(this.want, 1 - Math.exp(-dt * k)); }
  win() { this.won = true; this.on.sfx('unlock'); }
  dispose() { this.scene.traverse(o => o.geometry?.dispose()); }

  /* ---- scenery ---- */
  doorway(color, color2, hinge = -1.15, w = 2.3, light = '#f6d98f', behind) {
    this.add(kit().box(3, 6, .3, '#d9c9a6', hinge - 1.62, -3, 0).box(3, 6, .3, '#d9c9a6', hinge + w + 1.62, -3, 0).box(.2, 6, .4, CREAM, hinge - .1, -3, .02).box(.2, 6, .4, CREAM, hinge + w + .1, -3, .02));
    behind ? behind() : this.garden();
    const d = this.group(hinge, 0, 0); this.add(kit().box(w - .04, 6, .14, color, w / 2, -3, 0).box(w * .66, 1.9, .05, color2, w / 2, .55, .07).box(w * .66, 1.7, .05, color2, w / 2, -2.5, .07), d); return this.door = d;
  }
  garden() {
    this.add(kit().box(40, 24, .1, '#a9d6d2', 0, -9, -14).ball(1.1, '#fff0b8', 2.4, 3.2, -13.5, { s: [1, 1, .1] }), this.scene, { cast: false, ink: false });
    this.add(kit().ball(7, '#8fae58', -5, -7.6, -11, { s: [1.4, 1, .3] }).ball(7, '#7f9a4c', 5, -7.9, -9, { s: [1.5, 1, .3] }).box(20, .2, 12, '#7f9a4c', 0, -2.4, -6).ball(.9, '#5b7a3c', -1.7, -1.2, -5).ball(.7, '#6d8c46', -.8, -1.5, -4.6).box(.24, 1.6, .24, '#6b4534', 1.7, -2.2, -6).ball(1, '#5b7a3c', 1.7, .1, -6));
  }
  window() {
    this.garden(); const W = 1.2, k = kit();
    k.box(2.4, 6, .3, '#d9c9a6', -2.5, -3, 0).box(2.4, 6, .3, '#d9c9a6', 2.5, -3, 0).box(2.8, 1.8, .3, '#d9c9a6', 0, 1.5, 0).box(2.8, 1.8, .3, '#d9c9a6', 0, -3.2, 0).box(.16, 2.96, .42, CREAM, -W - .06, -1.45, .02).box(.16, 2.96, .42, CREAM, W + .06, -1.45, .02).box(2.72, .18, .44, CREAM, 0, 1.42, .02).box(2.9, .14, .62, CREAM, 0, -1.5, .14);
    this.add(k);
  }
  sash(w, h, x, y, z) { const g = this.group(x, y, z), k = kit().box(w, .13, .12, CREAM, 0, -h / 2, 0).box(w, .13, .12, CREAM, 0, h / 2 - .13, 0).box(.12, h, .12, CREAM, -w / 2 + .06, -h / 2, 0).box(.12, h, .12, CREAM, w / 2 - .06, -h / 2, 0); this.add(k, g); const p = new T.Mesh(new T.PlaneGeometry(w - .2, h - .2), new T.MeshBasicMaterial({ color: '#d8f4f2', transparent: true, opacity: .32, depthWrite: false })); g.add(p); this.add(kit().box(.05, .75, .004, '#ffffff', -w * .2, -.3, .01, { r: [0, 0, -.6] }).box(.025, .5, .004, '#ffffff', -w * .2 + .16, -.26, .01, { r: [0, 0, -.6] }), g, { ink: false, cast: false }); return g; }
}

/* ---------- 0. Greggy's own door, with a stick ---------- */
class Stick extends Challenge {
  build() {
    this.doorway(WOOD, WOOD2, -1.15, 2.3, '', () => { this.add(kit().box(14, 9, .2, '#c79b5a', 0, -4, -4).box(14, .3, .3, '#33242f', 0, -2.4, -3.85).box(14, .1, 5, '#bd8d52', 0, -2.5, -2).box(1, 1.3, .06, '#a84e42', .2, .1, -3.85).box(.8, 1.1, .07, '#efe4c8', .2, .2, -3.83)); this.scene.add(Object.assign(new T.PointLight('#ffd890', 14, 9), {})); this.scene.children.at(-1).position.set(0, 1.2, -2); });
    this.add(kit().soft(.26, .8, .06, BRASS, 1.96, -.28, .09, { round: .03 }).cyl(.04, .04, .02, '#1c1420', 1.96, -.12, .13, { r: [Math.PI / 2, 0, 0] }).ball(.07, BRASS, 1.96, .3, .16), this.door);
    this.lever = this.group(1.96, .3, .22, this.door); this.add(kit().cyl(.065, .055, .62, BRASS, -.28, -.31, 0, { r: [0, 0, Math.PI / 2] }).ball(.085, BRASS, -.6, 0, 0), this.lever, { local: true });
    this.tool(kit().cyl(.05, .035, 2.9, '#8a5a35', 0, .12, 0, { n: 8 }).cyl(.022, .036, .3, '#8a5a35', -.08, -.26, 0, { r: [0, 0, .55], n: 7 }).cyl(.022, .036, .3, '#8a5a35', .08, -.26, 0, { r: [0, 0, -.55], n: 7 }).cyl(.012, .025, .3, '#8a5a35', .12, 1, 0, { r: [0, 0, -.8], n: 6 }).ball(.05, '#6b4534', 0, .8, .02), V(.18, -.75, 1), [1.25, 1.9]);
    this.l = 0; this.o = 0; this.strain = 0;
  }
  say() { return this.hook ? (this.o > .02 || this.l > .95 ? 'Now pull it open. Slowly, it\'s heavy.' : 'Drag down to push the handle.') : 'Hold the stick on the end of the handle.'; }
  play(dt, p) {
    const end = this.lever.localToWorld(V(-.55, .06, .08));
    if (!p.down) this.hook = this.held0 = false;
    else if (!this.hook && !this.held0 && this.want.distanceTo(V(end.x, end.y, this.want.z)) < .36) { this.hook = true; this.y0 = this.want.y + (this.o > .02 ? .5 + this.o * 1.05 : 0); this.on.sfx('tap'); }
    if (this.hook) {
      const pull = this.y0 - this.want.y; this.l = near(this.l, clamp(pull / .5), dt * 4); if (this.l > .95 && !this.latch) { this.latch = true; this.on.sfx('click'); }
      const goal = this.latch ? clamp((pull - .5) / 1.05) : 0; this.o = near(this.o, Math.max(goal, this.o), dt * .42); const gap = goal - this.o;
      this.strain = clamp(this.strain + dt * (gap > .4 ? 1.9 : -2)); if (gap > .4) this.shake = Math.max(this.shake, this.strain * .8); if (this.o > .03 && goal > this.o && (this.cr = (this.cr || 0) - dt) < 0) { this.cr = .45; this.on.sfx('creak'); }
      this.tip.lerp(end, 1 - Math.exp(-dt * 24));
      if (this.strain >= 1) { this.strain = 0; this.hook = false; this.held0 = true; this.slip(5, 'Too fast. The stick slipped.'); this.on.sfx('clack'); }
      if (this.o > .97) this.win();
    } else { this.move(dt); this.l = near(this.l, 0, dt * 5); this.o = near(this.o, 0, dt * .3); this.strain = 0; if (this.o < .02) this.latch = false; }
    this.lever.rotation.z = this.l * .75; this.door.rotation.y = -this.o * 1.0;
  }
  open(k) { this.door.rotation.y = -1 - k * .55; this.lever.rotation.z = .75 * (1 - k); }
}

/* ---------- 1. A window that's stuck, with a plunger ---------- */
class Plunger extends Challenge {
  build() {
    this.window(); this.sash(2.34, 1.5, 0, .72, -.12); this.low = this.sash(2.34, 1.5, 0, -.7, .06); this.add(kit().box(.4, .07, .08, BRASS, 0, -.7, .1), this.low);
    this.tool(kit().cyl(.05, .05, 2.1, '#c08850', 0, .3, 0), V(.12, -.42, 1), [1.1, 1.7]); this.cup = this.group(0, 0, 0, this.held); this.add(kit().cyl(.09, .27, .3, RED, 0, 0, 0, { n: 18 }).ring(.265, .035, RED2, 0, .02, 0, { r: [Math.PI / 2, 0, 0] }), this.cup, { local: true });
    this.lift = 0; this.seal = 0; this.plane = .2; this.notch = 0;
  }
  say() { return this.stuck ? 'Drag up gently. Let go to rest it on a notch.' : 'Hold the plunger against the lower glass until it sticks.'; }
  play(dt, p) {
    const y = -.7 + this.lift * 1.3, on = Math.abs(this.want.x) < .85 && Math.abs(this.want.y - y) < .5;
    if (!p.down) { this.stuck = false; this.block = false; this.seal = 0; }
    if (p.down && !this.stuck && !this.block && on) { this.seal += dt / .65; this.want.z = .12; if (this.seal >= 1) { this.stuck = true; this.seal = 1; this.y0 = this.want.y; this.l0 = this.lift; this.off = this.want.clone().sub(V(0, y, 0)); this.on.sfx('squelch'); } }
    if (this.stuck) {
      const goal = clamp(this.l0 + (this.want.y - this.y0) / 1.3), gap = Math.max(0, goal - this.lift); this.lift = near(this.lift, Math.max(goal, this.lift), dt * .3); if (gap > .01) this.seal -= dt * (.16 + gap * 1.7); if (gap > .2) this.shake = Math.max(this.shake, gap);
      this.tip.lerp(V(this.off.x, -.7 + this.lift * 1.3 + this.off.y, .12), 1 - Math.exp(-dt * 22));
      const n = Math.floor(this.lift * 5 + .001); if (n > this.notch) { this.notch = n; this.on.sfx('click'); }
      if (this.seal <= 0) { this.stuck = false; this.block = true; this.on.sfx('pop'); this.slip(5.5, 'POP. Pulled too hard.'); this.puff(this.tip.x, this.tip.y, .3, '#8fc6cc', 4); }
      if (this.lift > .97) this.win();
    } else { this.lift = near(this.lift, this.notch / 5, dt * 1.6); this.move(dt); }
    this.low.position.y = -.7 + this.lift * 1.3; const sq = this.stuck ? 1 - this.seal * .35 : 1 - this.seal * .45; this.cup.scale.set(1 + (1 - sq) * .35, sq, 1 + (1 - sq) * .35);
  }
  open(k) { this.low.position.y = .56 + k * .16; }
}

/* ---------- 2. A window painted shut, with a butter knife ---------- */
class Knife extends Challenge {
  build() {
    this.window(); this.pane = this.sash(2.3, 2.7, 0, .02, .06); this.add(kit().box(2.1, .08, .1, CREAM, 0, -.04, 0).box(.08, 2.5, .1, CREAM, 0, -1.25, 0), this.pane);
    this.hw = 1.03; this.hh = 1.2; this.per = 4 * (this.hw + this.hh); this.n = 96; this.cells = [];
    for (let i = 0; i < this.n; i++) { const [x, y, side] = this.point((i + .5) / this.n * this.per), l = this.per / this.n * 1.06, m = this.add(kit().box(side ? .07 : l, side ? l : .07, .035, i % 2 ? RED : '#d8483b', 0, -(side ? l : .07) / 2, 0), this.scene, { local: true, ink: false }); m.position.set(x, y, .15); this.cells.push({ m, cut: false }); }
    this.left = this.n; this.plane = .22;
    this.tool(kit().box(.13, .85, .025, '#dfe6e6', 0, 0, 0).ball(.065, '#dfe6e6', 0, 0, 0, { s: [1, 1, .2] }).cyl(.065, .085, .95, '#5a382b', 0, .85, 0), V(.35, -.5, 1), [1.05, 1.5]);
  }
  point(s) { const { hw, hh } = this; s = (s + this.per) % this.per; if (s < 2 * hw) return [-hw + s, hh, 0]; s -= 2 * hw; if (s < 2 * hh) return [hw, hh - s, 1]; s -= 2 * hh; if (s < 2 * hw) return [hw - s, -hh, 0]; return [-hw, -hh + s - 2 * hw, 1]; }
  // nearest place on the seam, as a distance along it
  along(x, y) { const { hw, hh } = this, cx = clamp(x, -hw, hw), cy = clamp(y, -hh, hh), o = [[Math.hypot(x - cx, y - hh), hw + cx], [Math.hypot(x - hw, y - cy), 2 * hw + hh - cy], [Math.hypot(x - cx, y + hh), 2 * hw + 2 * hh + hw - cx], [Math.hypot(x + hw, y - cy), 4 * hw + 2 * hh + hh + cy]]; return o.sort((a, b) => a[0] - b[0])[0]; }
  say() { return this.left < this.n * .3 ? `Nearly. ${Math.ceil(this.left / this.n * 100)}% of the paint left.` : 'Drag the knife along the red paint, all the way round. Not too fast.'; }
  play(dt, p) {
    const [d, s] = this.along(this.want.x, this.want.y); if (!p.down) { this.block = false; this.s = null; this.fast = 0; }
    if (p.down && !this.block && d < (this.s == null ? .22 : .34)) {
      if (this.s == null) { this.s = s; this.on.sfx('tap'); }
      let ds = s - this.s; if (ds > this.per / 2) ds -= this.per; if (ds < -this.per / 2) ds += this.per;
      this.pace = mix(this.pace || 0, Math.abs(ds) / Math.max(dt, .001), .16); const step = clamp(ds, -dt * 2.2, dt * 2.2);
      for (let q = 0; q <= 4; q++) { const c = this.cells[Math.floor(((this.s + step * q / 4 + this.per) % this.per) / this.per * this.n) % this.n]; if (c && !c.cut) { c.cut = true; c.m.visible = false; this.left--; if (this.left % 3 === 0) { this.puff(c.m.position.x, c.m.position.y, .2, RED, 1, .8); this.on.sfx('scrape'); } } }
      this.s = (this.s + step + this.per) % this.per; const [x, y] = this.point(this.s); this.tip.lerp(V(x, y, .16), 1 - Math.exp(-dt * 30));
      this.fast = clamp((this.fast || 0) + dt * (Math.abs(ds) > .42 ? 5 : -3)); if (Math.abs(ds) > .25) this.shake = Math.max(this.shake, .4);
      if (this.fast >= 1) { this.block = true; this.s = null; this.fast = 0; this.on.sfx('screech'); this.slip(5, 'SKREEE. Slower than that.'); }
      if (this.left <= 2) { for (const c of this.cells) c.m.visible = false; this.win(); }
    } else { this.s = null; this.move(dt); }
  }
  open(k) { this.pane.rotation.x = -k * 1.1; this.pane.position.y = .02 + k * .5; this.pane.position.z = .06 - k * 1.2; }
}

/* ---------- 3. A lock, with a hairpin ---------- */
class Hairpin extends Challenge {
  build() {
    this.doorway(RED, RED2); this.add(kit().soft(1.7, 2.1, .1, BRASS, 1.15, -1.05, .1, { round: .05 }).ring(.72, .05, '#b5832a', 1.15, 0, .2, { n: 32 }), this.door); for (const [x, y] of [[.45, .9], [1.85, .9], [.45, -.9], [1.85, -.9]]) this.add(kit().cyl(.05, .05, .04, '#8a611c', x, y, .2, { r: [Math.PI / 2, 0, 0] }), this.door);
    this.core = this.group(1.15, 0, .2, this.door); this.add(kit().cyl(.62, .62, .1, '#e8bb55', 0, -.05, 0, { r: [Math.PI / 2, 0, 0], n: 32 }).cyl(.15, .15, .03, '#1c1420', 0, .06, .05, { r: [Math.PI / 2, 0, 0] }).box(.13, .42, .03, '#1c1420', 0, -.34, .05), this.core, { local: true });
    this.lamps = [0, 1, 2].map(i => { const g = this.group(1.15 + (i - 1) * .3, .84, .19, this.door), off = this.add(kit().ball(.07, '#5a3a14'), g, { local: true }), lit = this.add(kit().ball(.08, '#a7e05a'), g, { local: true }); lit.visible = false; return { off, lit }; });
    this.tool(kit().cyl(.022, .02, 1.5, '#dfe6e6', -.05, 0, 0).cyl(.022, .02, 1.5, '#dfe6e6', .05, .1, 0).ring(.05, .022, '#dfe6e6', 0, 1.5, 0).ball(.16, '#e85a7a', 0, 1.6, 0), V(0, 0, 1), [1.05, 1.35]);
    this.stage = 0; this.turn = 0; this.angle = 0; this.strain = 0; this.fresh(); this.aim = true;
  }
  fresh() { let s; do s = (Math.random() * 2 - 1) * 1.15; while (Math.abs(s - (this.sweet ?? 9)) < .4 || Math.abs(s - this.angle) < .3); this.sweet = s; }
  say() { return this.stage ? `${3 - this.stage} more. Move the pin, then hold to turn.` : 'Swing the pin left and right. It trembles near the right spot. Hold to turn the lock.'; }
  play(dt, p) {
    const c = V(0, 0, .28), err = Math.abs(this.angle - this.sweet), free = 1 - clamp((err - .12) / .6);
    if (!p.down) { this.angle = near(this.angle, clamp((this.want.x) * 1.0, -1.35, 1.35), dt * 3.2); this.block = false; this.turn = near(this.turn, 0, dt * 3); this.strain = 0; const k = Math.round(this.angle * 7); if (k !== this.k) { this.k = k; this.on.sfx(err < .3 ? 'pin' : 'tick'); } }
    else if (!this.block) {
      const was = this.turn; this.turn = near(this.turn, free, dt * 1.5);
      if (this.turn >= 1) { this.lamps[this.stage].lit.visible = true; this.lamps[this.stage].off.visible = false; this.stage++; this.block = true; this.on.sfx('click'); if (this.stage === 3) return this.win(); this.fresh(); }
      else if (this.turn === was && this.turn >= free - .001) { this.strain += dt / .75; this.shake = Math.max(this.shake, this.strain); if (this.strain >= 1) { this.strain = 0; this.block = true; this.on.sfx('clack'); this.slip(4.5, 'It slipped. Try the pin somewhere else.'); } }
    } else this.turn = near(this.turn, 0, dt * 3);
    this.core.rotation.z = -this.turn * 1.5; const j = !p.down && err < .3 ? Math.sin(this.t * 55) * .035 * (1 - err / .3) : 0;
    this.tip.copy(c); const a = this.angle + j; this.held.quaternion.setFromUnitVectors(Y, dir.set(Math.sin(a) * 1.1, Math.cos(a) * .55 - .3, .85).normalize());
  }
  open(k) { this.door.rotation.y = k * 1.3; this.aim = false; }
}

/* ---------- 4. Three chains, with a coat hanger ---------- */
class Hanger extends Challenge {
  build() {
    this.doorway(RED, RED2); this.chains = [[[-.75, 1.05], [.55, 1.05]], [[-.75, .3], [-.1, .3], [-.1, -.08], [.55, -.08]], [[-.75, -.65], [-.35, -1.05], [.05, -.65], [.5, -1.05]]].map((pts, n) => {
      const k = kit(), x0 = 1.15; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[1] - a[1], b[0] - a[0]), m = [(a[0] + b[0]) / 2 + x0, (a[1] + b[1]) / 2]; k.box(l + .26, .27, .05, BRASS, m[0], m[1] - .135, .1, { r: [0, 0, r] }); k.box(l + .08, .08, .06, '#1c1420', m[0], m[1] - .04, .11, { r: [0, 0, r] }); }
      const e = pts.at(-1); k.cyl(.1, .1, .07, '#1c1420', e[0] + x0, e[1] - .035, .11, { r: [Math.PI / 2, 0, 0] }); this.add(k, this.door, { ink: false }); 
      const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const knob = this.add(kit().cyl(.085, .085, .1, STEEL, 0, -.05, 0, { r: [Math.PI / 2, 0, 0] }).ring(.075, .025, STEEL, 0, 0, .1), this.scene, { local: true }), links = Array.from({ length: 13 }, (_, i) => this.add(kit().ring(.075, .022, STEEL, 0, 0, 0, { s: [1.5, 1, 1], n: 10 }), this.scene, { local: true }));
      this.add(kit().box(.16, .24, .1, BRASS, 1.3, e[1] + .13, .24)); return { pts, len, knob, links, s: 0, end: [1.3, e[1] + .25], free: false, fall: 0 };
    });
    this.plane = .3; this.tool(kit().cyl(.028, .028, 1.5, '#4a4550', 0, .2, 0).ring(.11, .028, '#4a4550', .0, .1, 0).cyl(.028, .028, .9, '#4a4550', -.38, 1.08, 0, { r: [0, 0, -1.15] }).cyl(.028, .028, .9, '#4a4550', .38, 1.08, 0, { r: [0, 0, 1.15] }).cyl(.028, .028, 1.55, '#4a4550', 0, .96, 0, { r: [0, 0, Math.PI / 2] }), V(-.1, -.6, 1), [.9, 1.3]);
  }
  pos(c, s) { let i = 1; while (i < c.len.length - 1 && s > c.len[i]) i++; const t = clamp((s - c.len[i - 1]) / (c.len[i] - c.len[i - 1])); return [mix(c.pts[i - 1][0], c.pts[i][0], t), mix(c.pts[i - 1][1], c.pts[i][1], t)]; }
  say() { return this.hook ? 'Follow the slot, all the way to the round hole.' : 'Hold the hook on a chain\'s knob, then drag it along its slot.'; }
  play(dt, p) {
    if (!p.down) { this.hook = null; this.block = false; }
    if (p.down && !this.hook && !this.block) for (const c of this.chains) { const [x, y] = this.pos(c, c.s); if (!c.free && Math.hypot(this.want.x - x, this.want.y - y) < .24) { this.hook = c; this.on.sfx('tap'); } }
    const c = this.hook;
    if (c) {
      let best = c.s, bd = 9; for (let d = -.22; d <= .22; d += .02) { const s = clamp(c.s + d, 0, c.len.at(-1)), [x, y] = this.pos(c, s), q = Math.hypot(this.want.x - x, this.want.y - y); if (q < bd - .0005) { bd = q; best = s; } }
      const was = c.s; c.s = near(c.s, best, dt * 1.15); const [x, y] = this.pos(c, c.s), off = Math.hypot(this.want.x - x, this.want.y - y); this.tip.lerp(V(x, y, .3), 1 - Math.exp(-dt * 26));
      if (Math.abs(c.s - was) > .002 && (this.r = (this.r || 0) - dt) < 0) { this.r = .13; this.on.sfx('chain'); }
      if (off > .26) this.shake = Math.max(this.shake, .35);
      if (off > .42) { this.hook = null; this.block = true; c.drop = true; this.on.sfx('rattle'); this.slip(5, 'Off the hook. Stay in the slot.'); }
      else if (c.s >= c.len.at(-1) - .015) { c.free = true; this.hook = null; this.block = true; this.on.sfx('click'); if (this.chains.every(q => q.free)) this.win(); }
    } else this.move(dt);
    this.hang(dt);
  }
  hang(dt) {
    for (const c of this.chains) {
      if (c.drop) { c.s = near(c.s, 0, dt * 2.5); if (!c.s) c.drop = false; } c.fall = near(c.fall, c.free ? 1 : 0, dt * 2.4);
      const [x, y] = this.pos(c, c.s), f = ease(c.fall), ax = c.end[0], ay = c.end[1], kx = mix(x, ax - .02, f), ky = mix(y, ay - 1, f), kz = mix(.2, .32, f); c.knob.position.set(kx, ky, kz);
      const sag = Math.max(0, 2.1 - Math.hypot(ax - x, ay - y)) * .17 * (1 - f); let px = kx, py = ky;
      c.links.forEach((l, i) => { const t = (i + .5) / 13, lx = mix(kx, ax, t), ly = mix(ky, ay, t) - Math.sin(t * Math.PI) * sag; l.position.set(lx, ly, .34); l.rotation.set(i % 2 ? 1.2 : 0, 0, Math.atan2(ly - py, lx - px)); l.rotation.order = 'ZYX'; px = lx; py = ly; });
    }
  }
  update(dt, p) { if (this.won) this.hang(dt); super.update(dt, p); }
  open(k) { this.door.rotation.y = k * 1.3; }
}

/* ---------- 5. A swollen door, with butter ---------- */
class Butter extends Challenge {
  build() {
    this.doorway(RED, RED2); this.hinges = [1.05, 0, -1.05].map(y => {
      const k = kit().box(.62, .5, .06, STEEL, .42, y - .25, .1).box(.3, .5, .08, STEEL, -.12, y - .25, .22); for (let i = 0; i < 3; i++) k.cyl(.1, .1, .16, i % 2 ? '#a3552c' : '#8f4724', 0, y - .26 + i * .18, .3); for (const j of [-.14, .14]) k.ball(.03, '#4a4550', .55, y + j, .14); this.add(k, this.door);
      this.rust = this.rust || []; const blobs = Array.from({ length: 9 }, (_, i) => { const m = this.add(kit().ball(.13, '#ffe27a', 0, 0, 0, { s: [1.2, .8, .5] }), this.scene, { local: true, ink: false }); m.position.set(-1.05 + Math.sin(i * 2.4) * .3 + .1, y + Math.cos(i * 1.7) * .22, .3); m.scale.setScalar(.001); return m; }); return { x: -1.05, y, g: 0, blobs };
    });
    this.plane = .42; this.tool(kit(), V(0, -.35, 1), [.35, .5]); this.stick = this.group(0, 0, 0, this.held); this.add(kit().box(.3, .75, .3, '#ffd866', 0, 0, 0).box(.33, .4, .33, '#4d6f8a', 0, .42, 0).box(.335, .08, .335, CREAM, 0, .58, 0), this.stick, { local: true });
  }
  say() { const n = this.hinges.filter(h => h.g < 1).length; return n < 3 ? `${n} dry hinge${n > 1 ? 's' : ''} left.` : 'Rub butter into all three hinges. Hold and scrub. Too fast and they squeal.'; }
  play(dt, p) {
    this.move(dt, 22); if (!p.down) { this.block = false; this.fast = 0; }
    this.want.z = p.down ? .4 : .7; const v = this.speed;
    if (p.down && !this.block) for (const h of this.hinges) if (Math.hypot(this.tip.x - h.x, this.tip.y - h.y) < .5) {
      if (h.g < 1 && v > .15) { h.g = Math.min(1, h.g + Math.min(v, 3.4) * dt * .16); if ((this.r = (this.r || 0) - dt) < 0) { this.r = .16; this.on.sfx('squish'); } if (h.g === 1) this.on.sfx('click'); }
      h.blobs.forEach((b, i) => b.scale.setScalar(Math.max(.001, ease(clamp(h.g * 9 - i)))));
      this.fast = clamp((this.fast || 0) + dt * (v > 3.9 ? 3.5 : -2.5)); if (v > 3.3) this.shake = Math.max(this.shake, .4);
      if (this.fast >= 1) { this.fast = 0; this.block = true; this.on.sfx('screech'); this.slip(4.5, 'EEEEEK. Gently.'); }
    }
    this.stick.scale.y = 1 - this.hinges.reduce((a, h) => a + h.g, 0) * .13; if (this.hinges.every(h => h.g >= 1)) this.win();
  }
  open(k) { this.door.rotation.y = k * 1.3; }
}

export const CHALLENGES = { stick: Stick, plunger: Plunger, knife: Knife, hairpin: Hairpin, hanger: Hanger, butter: Butter };
// what's wrong with an exit, and the thing that solves it
export const FAULTS = {
  plunger: { say: 'jammed. There\'s nothing to grip.', need: 'something that sticks to glass' },
  knife: { say: 'painted shut.', need: 'a thin blade' },
  hairpin: { say: 'locked, and no key.', need: 'something thin and bendy' },
  hanger: { say: 'three chains. Who are they expecting?', need: 'a hook' },
  butter: { say: 'the hinges have seized.', need: 'something greasy' }
};
