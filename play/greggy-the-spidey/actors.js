/* Greggy the Spidey: Greggy himself, his family, and the things lying about. */
import { T, kit, limb, span, knee, clamp, mix, near, turn } from './kit.js';
import { sight } from './house.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const FUR = '#54365c', FUR2 = '#6d4674', SOCK = '#e0a13c';
const L1 = .5, L2 = .66;

/* ---------- Greggy ---------- */
export class Greggy {
  constructor(scene) {
    this.g = new T.Group(); this.body = new T.Group(); this.g.add(this.body); scene.add(this.g);
    const k = kit();
    k.ball(.33, FUR, 0, .07, -.36, { s: [1, .86, 1.12], n: 20, m: 14 }).ball(.215, FUR2, 0, .02, .1, { s: [1.05, .82, 1] });
    // fur, a mustard zigzag down the back, and the tie he fell asleep in
    const up = V(0, 1, 0);
    for (let i = 0; i < 74; i++) { const y = 1 - (i + .5) / 74 * 1.75, a = i * 2.39996, r = Math.sqrt(1 - y * y), n = V(Math.cos(a) * r, y, Math.sin(a) * r); k.cyl(.002, .034, .12, i % 4 ? FUR : FUR2, n.x * .335, .07 + n.y * .29 - .06, -.36 + n.z * .375, { q: new T.Quaternion().setFromUnitVectors(up, n.clone().add(V(0, 0, -.5)).normalize()), n: 5 }); }
    for (let i = 0; i < 4; i++) { const a = -.45 + i * .5; k.ball(.12 - i * .017, SOCK, 0, .07 + .284 * Math.cos(a), -.36 - .37 * Math.sin(a), { s: [1.25, .3, .55], r: [-a, 0, 0], n: 12, m: 8 }); }
    k.ring(.165, .028, '#c8372d', 0, .03, .0, { r: [.25, 0, 0], s: [1.12, 1, 1] }).box(.075, .07, .06, '#c8372d', 0, -.12, .25).box(.1, .26, .025, '#c8372d', .01, -.34, .28, { r: [-.18, 0, .1] });
    // fangs, and the six small eyes
    for (const s of [-1, 1]) k.cyl(.034, .008, .13, '#2a1a2e', s * .06, -.17, .27, { n: 7 }).ball(.034, '#fff6e0', s * .16, .13, .2).ball(.028, '#fff6e0', s * .12, .185, .12).ball(.022, '#fff6e0', s * .055, .2, .1);
    this.body.add(k.build({ local: true }));
    this.eyes = [-1, 1].map(s => {
      const e = new T.Group(); e.position.set(s * .088, .105, .265); e.rotation.x = -.42;
      e.add(kit().ball(.088, '#fff9ea').build({ local: true }));
      const pupil = kit().ball(.042, '#1c1420', 0, 0, .062).ball(.013, '#ffffff', .014, .018, .1).build({ local: true, ink: false }); e.add(pupil);
      const lid = kit().ball(.094, FUR2, 0, 0, 0, { m: 12 }).build({ local: true, ink: false }); e.add(lid);
      const brow = kit().box(.12, .028, .03, '#1c1420', 0, .1, .05).build({ local: true, ink: false }); e.add(brow);
      this.body.add(e); return { e, pupil, lid, brow, s };
    });
    this.legs = []; const ang = [32, 68, 108, 146];
    for (const s of [-1, 1]) ang.forEach((d, i) => {
      const a = d * Math.PI / 180 * s, up2 = limb(.034, .045, FUR), low = limb(.012, .036, FUR2, SOCK), joint = kit().ball(.046, FUR).build({ local: true });
      scene.add(up2, low, joint);
      this.legs.push({ a, s, i, set: (i + (s > 0 ? 1 : 0)) % 2, up: up2, low, joint, foot: V(), from: V(), to: V(), t: 1, hip: V(), knee: V(), reach: i === 0 || i === 3 ? .82 : .74 });
    });
    this.x = 0; this.z = 0; this.y = 0; this.a = 0; this.vx = 0; this.vz = 0; this.floor = 0; this.crouch = 0; this.flip = 0; this.shut = 0; this.mood = 0; this.time = 0; this.look = V(); this.scale = 1.12; this.g.scale.setScalar(this.scale);
  }
  place(x, z, a, floor = 0) { Object.assign(this, { x, z, a, floor, vx: 0, vz: 0, flip: 0, tuck: 0 }); for (const l of this.legs) { this.home(l, l.foot); l.t = 1; l.pin = null; } this.update(0); }
  home(l, out, solids) {
    const a = this.a + l.a, dx = Math.sin(a), dz = Math.cos(a), sp = l.reach * this.scale * (1 - this.crouch * .1), f = .1; let r = sp;
    if (solids) r = Math.max(.2, sp * Math.min(1, sight(this.x, this.z, this.x + dx * sp, this.z + dz * sp, solids) - .03));
    return out.set(this.x + dx * r + this.vx * f, this.floor, this.z + dz * r + this.vz * f);
  }
  update(dt, solids) {
    this.time += dt; const sp = Math.hypot(this.vx, this.vz), b = this.body, t = this.time;
    if (sp > .2 && !this.hold) this.a = turn(this.a, Math.atan2(this.vx, this.vz), dt * 11);
    this.g.position.set(this.x, this.floor + this.y, this.z); this.g.rotation.y = this.a;
    const h = mix(.42, .25, this.crouch) + Math.sin(t * (sp > .3 ? 17 : 2.2)) * (sp > .3 ? .018 : .012);
    b.position.y = mix(h, .3, this.flip); b.rotation.set(clamp(sp * .025, 0, .1), 0, this.flip * Math.PI + (sp > .3 ? Math.sin(t * 12) * .035 : 0));
    this.g.updateMatrixWorld(true);
    let stepped = [0, 0]; for (const l of this.legs) if (l.t < 1) stepped[l.set]++;
    for (const l of this.legs) {
      l.hip.set(Math.sin(l.a) * .16, -.02, .02 + Math.cos(l.a) * .13).applyMatrix4(b.matrixWorld);
      if (l.pin) l.foot.lerp(l.pin, dt ? 1 - Math.exp(-dt * 14) : 1);
      else if (this.flip > .02) { const c = Math.sin(t * 9 + l.i * 2) * .04 * (1 - (this.tuck || 0)), r = mix(.55, .2, this.tuck || 0); V2.set(Math.sin(this.a - l.a) * r + this.x, this.floor + this.y + mix(.75, .6, this.tuck || 0) + c, Math.cos(this.a - l.a) * r + this.z); l.foot.lerp(V2, dt ? 1 - Math.exp(-dt * 16) : 1); }
      else {
        this.home(l, V2, solids);
        if (l.t >= 1) { const d = Math.hypot(l.foot.x - V2.x, l.foot.z - V2.z); if (d > 1.6) l.foot.copy(V2); else if (d > (sp > .3 ? .2 : .07) && !stepped[1 - l.set]) { l.t = 0; l.from.copy(l.foot); stepped[l.set]++; if (sp > .4 && l.i === 1) this.onstep?.(sp); } }
        if (l.t < 1) { l.t = Math.min(1, l.t + dt / (sp > 2.8 ? .075 : .12)); l.foot.lerpVectors(l.from, V2, l.t); l.foot.y += Math.sin(l.t * Math.PI) * .13; }
      }
      const d = l.foot.distanceTo(l.hip), max = (L1 + L2) * this.scale * .99; if (d > max) l.foot.lerpVectors(l.hip, l.foot, max / d);
      UPV.set(Math.sin(this.a + l.a) * .25, this.flip > .5 ? .5 : 1, Math.cos(this.a + l.a) * .25).normalize();
      knee(l.hip, l.foot, L1 * this.scale, L2 * this.scale, UPV, l.knee);
      if (this.crouch > .01 && !l.pin) l.knee.y = Math.min(l.knee.y, this.floor + mix(1, .4, this.crouch));
      span(l.up, l.hip, l.knee); span(l.low, l.knee, l.foot); l.joint.position.copy(l.knee);
    }
    // blinking, looking, brows
    const blink = this.shut > .98 ? 1 : Math.max(this.shut, (t % 3.7) < .13 ? 1 : 0);
    for (const e of this.eyes) { e.lid.rotation.x = mix(-1.9, 0, blink); e.lid.scale.setScalar(blink > .5 ? 1.02 : .97); e.lid.visible = blink > .02; e.pupil.rotation.set(-this.look.y, this.look.x, 0); e.brow.rotation.z = e.s * -this.mood * .45; e.brow.position.y = this.mood < 0 ? .03 : .0; }
  }
  // the last thing he picked up rides on his back
  carry(id) { this.load?.removeFromParent(); this.load = null; if (id) { this.load = thing(id); this.load.position.set(0, .4, -.34); this.load.rotation.y = id === 'stick' ? .25 : .5; this.body.add(this.load); } }
  show(v) { this.g.visible = v; for (const l of this.legs) l.up.visible = l.low.visible = l.joint.visible = v; }
}
const V2 = V(), UPV = V();

/* ---------- the family ---------- */
const LOOK = {
  mom: { h: 1, skin: '#eab48c', top: '#d97a86', legs: '#d97a86', shoe: '#f2dfd0', name: 'Mom' },
  dad: { h: 1.1, skin: '#dfa27c', top: '#efe6d0', legs: '#4d6f8a', shoe: '#5a382b', name: 'Dad' },
  sis: { h: .92, skin: '#eab48c', top: '#e0a13c', legs: '#3b4668', shoe: '#c8372d', name: 'Sis' }
};
export class Person {
  constructor(scene, who) {
    const L = LOOK[who]; this.who = who; this.name = L.name; this.g = new T.Group(); this.g.scale.setScalar(L.h); scene.add(this.g);
    const j = (p, x, y, z, k) => { const g = new T.Group(); g.position.set(x, y, z); if (k) g.add(k.build({ local: true })); p.add(g); return g; };
    this.hips = j(this.g, 0, 0, 0);
    const t = kit(); 
    if (who === 'mom') t.cyl(.17, .33, .72, L.top, 0, .3, 0, { s: [1, 1, .8] }).cyl(.15, .18, .36, L.top, 0, 1, 0, { s: [1.15, 1, .8] }).ring(.185, .035, '#f2dfd0', 0, 1.02, 0, { r: [Math.PI / 2, 0, 0], s: [1.1, .85, 1] }).box(.05, .3, .03, '#f2dfd0', .05, .72, .19);
    if (who === 'dad') t.ball(.27, L.top, 0, .98, .02, { s: [1, 1.12, .9] }).cyl(.17, .23, .3, L.top, 0, 1.12, 0, { s: [1.2, 1, .8] }).cyl(.25, .26, .2, L.legs, 0, .66, 0, { s: [1, 1, .85] }).box(.05, .16, .02, '#c79b5a', .1, .6, .23);
    if (who === 'sis') t.cyl(.15, .22, .56, L.top, 0, .78, 0, { s: [1.1, 1, .8] }).ring(.15, .05, L.top, 0, 1.33, -.05, { r: [1.3, 0, 0] }).box(.24, .11, .04, '#c98a2c', 0, .86, .16);
    this.torso = j(this.hips, 0, 0, 0, t);
    const h = kit().cyl(.06, .07, .14, L.skin, 0, -.1, 0).ball(.18, L.skin, 0, .16, 0, { s: [1, 1.15, 1] }).ball(.035, L.skin, 0, .13, .19);
    for (const s of [-1, 1]) h.ball(.022, '#1c1420', s * .07, .19, .168).ball(.035, L.skin, s * .18, .15, 0);
    if (who === 'mom') { h.ball(.19, '#7a3f2a', 0, .22, -.035, { s: [1.03, 1, 1] }); for (const [x, z] of [[0, .1], [0, -.05], [0, -.18], [.14, .02], [-.14, .02], [.12, -.13], [-.12, -.13]]) h.cyl(.052, .052, .13, '#8fc6cc', x, .36 - Math.hypot(x, z) * .55, z, { r: [0, 0, Math.PI / 2], n: 8 }); }
    if (who === 'dad') h.ball(.185, '#8b7a6c', 0, .14, -.05, { s: [1.05, .8, .95] }).box(.2, .055, .05, '#5a4a40', 0, .055, .175).box(.07, .02, .02, '#5a4a40', -.07, .24, .17).box(.07, .02, .02, '#5a4a40', .07, .24, .17);
    if (who === 'sis') h.ball(.195, '#2f2333', 0, .2, -.04, { s: [1.05, 1.05, 1] }).cyl(.05, .1, .42, '#2f2333', 0, -.12, -.2, { r: [.3, 0, 0] }).ring(.205, .024, '#c8372d', 0, .2, 0, { s: [1, 1.1, 1] }).ball(.065, '#c8372d', .2, .15, 0, { s: [.6, 1, 1] }).ball(.065, '#c8372d', -.2, .15, 0, { s: [.6, 1, 1] });
    this.head = j(this.torso, 0, 1.42, 0, h);
    this.mouth = j(this.head, 0, .045, .155, kit().ball(.05, '#6b1c22', 0, 0, 0, { s: [1, 1, .5] })); 
    const sl = who === 'dad' ? L.skin : L.top;
    this.arms = [-1, 1].map(s => j(this.torso, s * .235, 1.32, 0, kit().ball(.07, who === 'dad' ? L.top : sl).cyl(.055, .045, .52, sl, 0, -.52, 0, { n: 8 }).ball(.055, L.skin, 0, -.55, 0)));
    this.shins = [-1, 1].map(s => j(this.hips, s * .1, .7, 0, kit().cyl(who === 'sis' ? .085 : .07, .055, .64, who === 'sis' ? L.legs : L.skin, 0, -.64, 0, { n: 8 }).soft(.12, .09, .25, L.shoe, 0, -.7, .05)));
    this.prop = j(this.arms[1], 0, -.58, .1, who === 'dad' ? props.laptop() : who === 'sis' ? props.phone() : props.slipper()); 
    // what they can see, drawn on the floor
    this.rays = 30; const n = this.rays + 2, geo = new T.BufferGeometry(); this.fan = new Float32Array(n * 3); geo.setAttribute('position', new T.BufferAttribute(this.fan, 3));
    const idx = []; for (let i = 0; i < this.rays; i++) idx.push(0, i + 2, i + 1); geo.setIndex(new T.BufferAttribute(new Uint16Array(idx), 1));
    this.cone = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: .4, depthWrite: false, side: T.DoubleSide })); this.cone.frustumCulled = false; this.cone.renderOrder = 2; scene.add(this.cone);
    this.x = 0; this.z = 0; this.a = 0; this.speed = 0; this.phase = 0; this.shock = 0; this.time = Math.random() * 9;
  }
  update(dt) {
    this.time += dt; this.phase += this.speed * dt * 4.6; const w = clamp(this.speed), s = Math.sin(this.phase) * .55 * w, k = this.shock;
    this.g.position.set(this.x, 0, this.z); this.g.rotation.y = this.a;
    this.shins[0].rotation.x = s; this.shins[1].rotation.x = -s; this.hips.position.y = Math.abs(Math.cos(this.phase)) * .03 * w + k * Math.abs(Math.sin(this.time * 14)) * .06;
    const wave = Math.sin(this.time * 22) * .16 * k;
    this.arms[0].rotation.set(mix(-s, -2.7 + wave, k), 0, mix(-.12, -.35, k)); this.arms[1].rotation.set(this.throwing ?? mix(s * .5 - .35, -2.7 - wave, k), 0, mix(.12, .35, k));
    this.head.rotation.x = Math.sin(this.time * 1.3) * .04; this.mouth.scale.setScalar(k > .05 ? 1 + k * .5 : .25);
  }
  drawCone(range, half, solids, heat) {
    const f = this.fan, ox = this.x, oz = this.z; f[0] = ox; f[1] = .035; f[2] = oz;
    for (let i = 0; i <= this.rays; i++) { const a = this.a + (i / this.rays * 2 - 1) * half, dx = Math.sin(a) * range, dz = Math.cos(a) * range, t = sight(ox, oz, ox + dx, oz + dz, solids); f[i * 3 + 3] = ox + dx * t; f[i * 3 + 4] = .035; f[i * 3 + 5] = oz + dz * t; }
    this.cone.geometry.attributes.position.needsUpdate = true; this.cone.material.color.set(heat > .55 ? '#e8402c' : heat > .08 ? '#f59a2e' : '#fff0a8'); this.cone.material.opacity = .5 + heat * .2;
  }
  show(v) { this.g.visible = v; if (!v) this.cone.visible = false; }
}

/* ---------- things ---------- */
export const props = {
  laptop: () => kit().box(.46, .025, .32, '#4a4550', 0, 0, 0).box(.4, .008, .17, '#8b8894', 0, .025, -.03).box(.46, .32, .02, '#4a4550', 0, .02, -.2, { r: [-.35, 0, 0] }).box(.4, .26, .01, '#7fc0c4', 0, .05, -.187, { r: [-.35, 0, 0] }),
  phone: () => kit().box(.09, .02, .18, '#1c1420').box(.075, .01, .15, '#7fc0c4', 0, .018, 0),
  slipper: () => kit().soft(.13, .05, .32, '#f2dfd0').soft(.14, .1, .15, '#d97a86', 0, .02, .07)
};
export const ITEMS = {
  plunger: { name: 'a plunger', draw: k => k.cyl(.025, .025, .5, '#c08850', 0, .13, 0).cyl(.05, .15, .15, '#c8372d', 0, 0, 0) },
  knife: { name: 'a butter knife', draw: k => k.box(.05, .02, .3, '#dfe6e6', 0, 0, .1).box(.055, .035, .2, '#5a382b', 0, 0, -.15) },
  hairpin: { name: 'a hairpin', draw: k => k.box(.02, .02, .34, '#4d6f8a', -.03, 0, 0).box(.02, .02, .34, '#4d6f8a', .03, 0, 0).ring(.03, .012, '#4d6f8a', 0, .01, -.17, { r: [Math.PI / 2, 0, 0] }).ball(.055, '#e85a7a', 0, .03, -.2) },
  hanger: { name: 'a coat hanger', draw: k => k.box(.5, .025, .025, '#4a4550', 0, 0, .1).box(.29, .025, .025, '#4a4550', -.13, 0, .02, { r: [0, .55, 0] }).box(.29, .025, .025, '#4a4550', .13, 0, .02, { r: [0, -.55, 0] }).ring(.055, .013, '#4a4550', 0, .012, -.12, { r: [Math.PI / 2, 0, 0] }) },
  butter: { name: 'a stick of butter', draw: k => k.box(.34, .03, .2, '#4d6f8a', 0, 0, 0).box(.26, .1, .12, '#ffd866', 0, .03, 0) },
  stick: { name: 'a stick', draw: k => k.cyl(.022, .032, .95, '#8a5a35', 0, -.44, 0, { r: [0, 0, Math.PI / 2] }).cyl(.012, .02, .2, '#8a5a35', -.2, -.03, .07, { r: [1.2, 0, .7] }) }
};
export function thing(id) { const g = new T.Group(), k = kit(); ITEMS[id].draw(k); g.add(k.build({ local: true })); g.scale.setScalar(1.35); return g; }
