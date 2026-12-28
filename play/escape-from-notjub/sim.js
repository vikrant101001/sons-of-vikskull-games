/*
  Escape from Notjub: the rules. No drawing, no sound: things that happen go into `events`.
*/
import { W, H, GW, GH, CELL, cx, cz, wx, wz, at, ROOMS, DOORS, PHONES, BOXLIST, MONITORS, STARTS, KILLER_START, tall, low, walk, roomAt } from './map.js';

export const STEP = 1 / 60, CALL_TIME = 20, POLICE_TIME = 120, UNLOCK_TIME = 5, SEARCH_TIME = 2.6;
export const PEOPLE = [
  { name: 'Asha', job: 'Accountant', trait: 'Light feet', note: 'Running makes half the noise', noise: .5 },
  { name: 'Marcus', job: 'Night guard', trait: 'Tough', note: 'Wounds don\'t slow him down', tough: 1 },
  { name: 'Yuki', job: 'Intern', trait: 'Sprinter', note: 'Runs faster than anyone', run: 1.12 },
  { name: 'Diego', job: 'Cook', trait: 'Loud voice', note: 'His shout carries much further', shout: 1.5 },
  { name: 'Helen', job: 'Director', trait: 'Clear speaker', note: 'Phone calls take her less time', call: 1.4 },
  { name: 'Omar', job: 'Engineer', trait: 'Good hands', note: 'Searches and unlocks twice as fast', hands: 2 },
  { name: 'Priya', job: 'Analyst', trait: 'Runner', note: 'Runs for much longer', stamina: 1.7 },
  { name: 'Tom', job: 'Mail clerk', trait: 'Low profile', note: 'Moves faster crouched', sneak: 1.5 },
  { name: 'Grace', job: 'Cleaner', trait: 'Hard to spot', note: 'Takes longer to be noticed', hide: 1.6 }
];
const RUN = 4.1, WALK = 2.1, CROUCH = 1.15;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-k, Math.min(k, d)); };
export const angDiff = (a, b) => { let d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
// a direction is the angle a where the way forward is (sin a, cos a)

export class Game {
  constructor(seed = Date.now() % 1e9 + 1) {
    this.seed = seed % 2147483646 + 1; for (let i = 0; i < 8; i++) this.rnd();
    this.walk = walk.slice(); this.shut = new Uint8Array(GW * GH);      // shut: cells of closed doors (they block sight)
    this.doors = DOORS.map(d => ({ ...d, open: 0, want: false, hold: 0, locked: d.kind !== 'door', progress: 0 }));
    for (const d of this.doors) { d.pass = d.cells.filter(c => this.walk[c]); if (d.locked) this.setWalk(d, 0); this.setShut(d, 1); }
    this.exits = this.doors.filter(d => d.kind === 'exit');
    this.phones = PHONES.map(p => ({ ...p }));
    this.time = 0; this.events = []; this.over = null;
    this.hasMap = false; this.keySeen = false; this.keyTaken = false; this.callT = 0; this.caller = null; this.police = null;
    this.fillBoxes(); const mapSpot = this.boxes.find(b => b.has === 'map');
    this.items = [];                                                 // things lying on the floor
    const starts = this.shuffle(STARTS.filter(([x, z]) => roomAt(x, z).id !== mapSpot.room))   // nobody starts beside the map;
    this.people = PEOPLE.map((p, i) => ({
      id: i, ...p, ...this.free(...starts[i]), dir: this.rnd() * 6.28, hp: 2, state: 'in', path: [], order: null, running: false, crouch: false, moving: false, v: 0,
      sta: 1, winded: false, act: null, key: false, stepT: 0, shoutT: 0, seen: 0, boost: 0, input: null, vx: 0, vz: 0
    }));
    this.killer = {
      ...this.free(...KILLER_START), dir: 0, state: 'wait', t: 7, path: [], target: null, last: null, lastT: 0, aim: 0, cool: 0, ammo: 7, reload: 0, v: 0, moving: false, stepT: 0,
      commit: 0, look: 0, search: 0, repath: 0, rage: false, senseT: 0, visited: {}, aiming: false, stuck: 0
    };
    this.vis = new Uint8Array(GW * GH); this.visT = 0; this.killerSeen = false; this.watched = false; this.lastSeen = null;
    this.updateVis();
  }
  fillBoxes() {
    const b = this.boxes = BOXLIST.map((o, i) => ({ ...o, id: i, open: 0, done: false, progress: 0, has: null })), rest = this.shuffle(b.filter(o => o.room !== 'security')), room = o => ROOMS.find(r => r.id === o.room).name;
    const where = this.pick([...new Set(rest.map(o => o.room))]), plan = rest.find(o => o.room === where); rest.splice(rest.indexOf(plan), 1); plan.has = 'map'; this.pick(b.filter(o => o.room === 'security')).has = 'key';
    const notes = rest.filter(o => o.room !== plan.room).slice(0, 4); for (const o of notes) { o.has = 'note'; o.text = this.pick([`A maintenance log. "Floor plan put back in the ${room(plan)}."`, `A sticky note: "Fire drill plan is in the ${room(plan)}."`, `A memo. The building plan was last signed out to the ${room(plan)}.`]); }
    for (const o of rest.filter(o => !o.has).slice(0, 4)) o.has = 'bandage';
  }
  rnd() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  setWalk(d, v) { for (const c of d.pass) this.walk[c] = v; }
  setShut(d, v) { for (const c of d.cells) this.shut[c] = v; }
  get inside() { return this.people.filter(p => p.state === 'in'); }
  get saved() { return this.people.filter(p => p.state === 'out').length; }

  /* ---------- finding the way ---------- */
  free(x, z) {                                                      // the nearest place a person can stand
    const ci = cx(x), cj = cz(z);
    if (this.walk[cj * GW + ci]) return { x, z };
    let best = null, bd = 1e9;
    for (let r = 1; r < 16 && !best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= GW || b >= GH || !this.walk[b * GW + a]) continue;
      const d = Math.hypot(wx(a) - x, wz(b) - z); if (d < bd) { bd = d; best = { x: wx(a), z: wz(b) }; }
    }
    return best || { x, z };
  }
  canWalk(x0, z0, x1, z1) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .1);
    for (let i = 0; i <= n; i++) if (!this.walk[at(x0 + (x1 - x0) * i / (n || 1), z0 + (z1 - z0) * i / (n || 1))]) return false;
    return true;
  }
  findPath(from, to) {                                               // A*; if the goal can't be reached, goes as near as possible
    const goal = this.free(to.x, to.z), s0 = this.free(from.x, from.z), S = at(s0.x, s0.z), T = at(goal.x, goal.z), gi = T % GW, gj = T / GW | 0;
    if (!this._g) { this._g = new Float32Array(GW * GH); this._p = new Int32Array(GW * GH); this._m = new Uint32Array(GW * GH); this._c = new Uint32Array(GW * GH); this._n = 0; }
    const g = this._g, par = this._p, mark = this._m, done = this._c, n = ++this._n;
    const h = c => { const a = Math.abs(c % GW - gi), b = Math.abs((c / GW | 0) - gj); return Math.max(a, b) + .414 * Math.min(a, b); };
    const hk = [], hc = [];
    const push = (k, c) => { let i = hk.length; hk.push(k); hc.push(c); while (i) { const p = i - 1 >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hc[i] = hc[p]; i = p; } hk[i] = k; hc[i] = c; };
    const pop = () => { const c = hc[0], k = hk.pop(), e = hc.pop(), l = hk.length; if (l) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= l) break; if (j + 1 < l && hk[j + 1] < hk[j]) j++; if (hk[j] >= k) break; hk[i] = hk[j]; hc[i] = hc[j]; i = j; } hk[i] = k; hc[i] = e; } return c; };
    g[S] = 0; par[S] = -1; mark[S] = n; push(h(S), S);
    let best = S, bh = h(S);
    while (hk.length) {
      const c = pop(); if (done[c] === n) continue; done[c] = n;
      const hc0 = h(c); if (hc0 < bh) { bh = hc0; best = c; }
      if (c === T) break;
      const i = c % GW, j = c / GW | 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
        if (!p && !q) continue;
        const a = i + p, b = j + q, e = b * GW + a;
        if (a < 0 || b < 0 || a >= GW || b >= GH || !this.walk[e] || done[e] === n) continue;
        if (p && q && (!this.walk[j * GW + a] || !this.walk[b * GW + i])) continue;
        const ng = g[c] + (p && q ? 1.414 : 1);
        if (mark[e] !== n || ng < g[e]) { mark[e] = n; g[e] = ng; par[e] = c; push(ng + h(e), e); }
      }
    }
    const cells = []; for (let c = best; c !== -1; c = par[c]) cells.push({ x: wx(c % GW), z: wz(c / GW | 0) });
    cells.reverse(); if (best === T) cells[cells.length - 1] = goal;
    const out = []; let cur = { x: from.x, z: from.z }, i = 0;       // pull the string tight
    while (i < cells.length) {
      let j = i;
      while (j + 1 < cells.length && this.canWalk(cur.x, cur.z, cells[j + 1].x, cells[j + 1].z)) j++;
      cur = cells[j]; out.push(cur); i = j + 1;
    }
    return out;
  }
  sees(ax, az, bx, bz, crouched) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .12);
    for (let i = 1; i < n; i++) { const c = at(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (tall[c] || this.shut[c] || (crouched && low[c])) return false; }
    return true;
  }

  /* ---------- orders from the player ---------- */
  moveTo(id, x, z, run = false, then = null) {
    const p = this.people[id]; if (p.state !== 'in' || this.over) return false;
    p.act = null; p.order = then; p.path = this.findPath(p, { x, z }); p.running = run;
    if (run) p.crouch = false;
    return true;
  }
  goUse(id, thing, run) {                                           // walk to a phone or a door, then use it
    const p = this.people[id];
    if (thing.kind === 'box' && thing.done) return this.moveTo(id, thing.x + thing.dx * .7, thing.z + thing.dz * .7, run);
    if (thing.kind === 'exit' && !thing.locked) return this.moveTo(id, thing.x + thing.out[0] * 1.6, thing.z + thing.out[1] * 1.6, run);
    const s = thing.kind === 'exit' ? { x: thing.x - thing.out[0] * .8, z: thing.z - thing.out[1] * .8 } : thing.kind === 'box' ? { x: thing.x + thing.dx * .7, z: thing.z + thing.dz * .7 } : thing;
    if (this.reach(p, thing)) { p.path = []; return this.use(id, thing); }
    return this.moveTo(id, s.x, s.z, run, thing);
  }
  reach(p, t) {
    const d = dist(p, t); if (t.kind === 'exit') return d < 1.4; if (roomAt(p.x, p.z)?.id !== t.room) return false;
    return t.kind === 'box' ? d < 1.3 && (p.x - t.x) * t.dx + (p.z - t.z) * t.dz > .15 && Math.abs((p.x - t.x) * t.dz) + Math.abs((p.z - t.z) * t.dx) < .85 : d < 1.4;
  }
  usable(p) {
    let best = null, bd = 9;                                          // phones matter more than drawers once there's an address to give
    for (const t of [...this.phones, ...this.exits.filter(e => e.locked), ...this.boxes.filter(b => !b.done)]) { if (t.room && !t.kind && this.police !== null || !this.reach(p, t)) continue; const d = dist(p, t) + (t.kind ? 0 : this.hasMap ? -3 : 3); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  use(id, thing) {
    const p = this.people[id]; if (p.state !== 'in' || this.over) return false;
    thing = thing || this.usable(p); if (!thing) return false;
    if (thing.kind === 'exit') {
      if (!thing.locked) return this.goUse(id, thing);
      if (!p.key) { const k = this.people.find(q => q.key && q.state === 'in'); this.emit('say', { p, text: !this.hasMap ? 'Locked. Is this even a way out?' : k ? `Locked. ${k.name} has the key.` : 'It\'s locked. We need the key.' }); return false; }
      p.act = { type: 'unlock', door: thing };
    } else if (thing.kind === 'box') {
      if (thing.done || !this.reach(p, thing) || this.people.some(q => q !== p && q.act?.box === thing)) return false;
      const c = p.crouch; p.act = { type: 'search', box: thing }; p.path = []; p.order = null; p.dir = Math.atan2(thing.x - p.x, thing.z - p.z); p.crouch = c; this.emit('drawer', { x: thing.x, z: thing.z }); this.noise(p.x, p.z, 3.5, 'drawer', p); return true;
    } else {
      if (this.police !== null) { this.emit('say', { p, text: 'They\'re already on the way.' }); return false; }
      if (!this.hasMap) { this.emit('say', { p, text: 'They need the address... it\'ll be on the building map.' }); return false; }
      if (this.caller && this.caller !== p) { this.emit('say', { p, text: `${this.caller.name} is already on the line.` }); return false; }
      p.act = { type: 'call', phone: thing }; this.emit('callstart', { p });
    }
    p.path = []; p.order = null; p.crouch = false; p.dir = Math.atan2(thing.x - p.x, thing.z - p.z);
    return true;
  }
  shout(id) {
    const p = this.people[id]; if (p.state !== 'in' || p.shoutT > 0 || this.over) return false;
    p.shoutT = 6; p.crouch = false; this.noise(p.x, p.z, 24 * (p.shout || 1), 'shout', p); this.emit('shout', { p });
    return true;
  }
  stop(id) { const p = this.people[id]; p.path = []; p.order = null; p.act = null; }
  setCrouch(id, v) { const p = this.people[id]; if (p.state !== 'in' || p.act) return; p.crouch = v; if (v) p.running = false; }

  /* ---------- sound ---------- */
  noise(x, z, r, kind, src) {
    this.emit('noise', { x, z, r, kind });
    const k = this.killer, d = Math.hypot(k.x - x, k.z - z);
    if (d > r || k.state === 'wait' && kind !== 'phone' && kind !== 'shout') return;
    if (k.target && k.state === 'chase') return;
    if (k.commit > 0 && kind !== 'shout') return;                     // busy with a shout: this is what makes a distraction work
    if (k.state === 'hunt' && k.goal && Math.hypot(k.goal.x - x, k.goal.z - z) < 1.5) { k.goal = { x, z }; return; }
    k.state = 'hunt'; k.goal = { x, z }; k.path = this.findPath(k, k.goal); k.search = k.rage ? 3 : 2; k.commit = kind === 'shout' ? (k.rage ? 5 : 12) : 0;
    this.emit('alert', { kind });
  }

  /* ---------- time passes ---------- */
  step(dt = STEP) {
    if (this.over) return;
    this.time += dt;
    for (const p of this.people) if (p.state === 'in') this.person(p, dt);
    this.stepDoors(dt);
    this.stepKiller(dt);
    if (this.callT > 0 && !this.caller && this.police === null) this.callT = Math.max(0, this.callT - dt * .4);
    if (this.police !== null) { const b = this.police; this.police -= dt; for (const m of [60, 30, 10]) if (b > m && this.police <= m) this.emit('policeclock', { left: m }); }
    if ((this.visT -= dt) <= 0) { this.visT = .1; this.updateVis(); }
    if (this.police !== null && this.police <= 0) { for (const p of this.inside) { p.state = 'out'; p.by = 'police'; } this.finish('police'); }
    else if (!this.inside.length) this.finish(this.saved ? 'escape' : 'dead');
  }
  finish(how) { if (this.over) return; this.caller = null; this.over = { how, saved: this.saved, time: this.time }; this.emit('over', this.over); }

  person(p, dt) {
    p.shoutT = Math.max(0, p.shoutT - dt); p.boost = Math.max(0, p.boost - dt);
    let mx = 0, mz = 0, run = p.running, slow = 1;
    const inp = p.input;
    if (inp && (inp.x || inp.z)) {
      const l = Math.hypot(inp.x, inp.z); mx = inp.x / l; mz = inp.z / l; run = inp.run; p.path = []; p.order = null; p.act = null; if (run) p.crouch = false; p.running = false;
    } else if (p.path.length) {
      let t = p.path[0], d = Math.hypot(t.x - p.x, t.z - p.z);
      while (d < .1 && p.path.length) { p.path.shift(); t = p.path[0]; if (!t) break; d = Math.hypot(t.x - p.x, t.z - p.z); }
      if (t) { mx = (t.x - p.x) / d; mz = (t.z - p.z) / d; slow = d; }
    }
    if (!p.path.length && p.order && !(inp && (inp.x || inp.z))) { const o = p.order; p.order = null; if (dist(p, o) < 1.7) this.use(p.id, o); }
    p.moving = !!(mx || mz);
    if (p.winded && p.sta > .3) p.winded = false;
    const sprint = p.moving && run && !p.crouch && !p.winded;
    if (sprint) { p.sta -= dt / (6.5 * (p.stamina || 1)); if (p.sta <= 0) { p.sta = 0; p.winded = true; this.emit('winded', { p }); } } else p.sta = Math.min(1, p.sta + dt / (p.moving ? 14 : 8));
    let v = p.crouch ? CROUCH * (p.sneak || 1) : sprint ? RUN * (p.run || 1) : WALK;
    if (p.hp < 2 && !p.tough && p.boost <= 0) v *= .78;
    if (p.boost > 0) v = Math.max(v, p.moving ? RUN : 0);
    p.sprinting = sprint; p.v = p.moving ? v : 0; p.vx = mx * p.v; p.vz = mz * p.v;
    if (p.moving) {
      p.dir = turn(p.dir, Math.atan2(mx, mz), dt * 12);
      const s = p.path.length ? Math.min(v * dt, slow) : v * dt;
      this.slide(p, mx * s, mz * s);
      if ((p.stepT -= dt * v) <= 0) { p.stepT = sprint ? 1.5 : 1.1; this.emit('step', { p, run: sprint }); if (sprint) this.noise(p.x, p.z, 7.5 * (p.noise || 1), 'run', p); }
    } else for (const q of this.people) if (q !== p && q.state === 'in' && !q.moving && !p.act) {   // don't stand inside each other
      const d = dist(p, q); if (d < .5) { const a = d > .01 ? Math.atan2(p.x - q.x, p.z - q.z) : p.id; this.slide(p, Math.sin(a) * dt * .6, Math.cos(a) * dt * .6); }
    }
    // things on the way
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; if (dist(p, it) > .8 || !this.sees(p.x, p.z, it.x, it.z)) continue;
      this.items.splice(i, 1);
      p.key = true; this.keyTaken = true; this.emit('key', { p });
    }
    if (p.band && p.hp < 2 && !p.inView && !p.moving && (p.healT = (p.healT || 0) + dt) > 3) { p.band = false; p.healT = 0; p.hp = 2; this.emit('heal', { p }); } else if (p.moving) p.healT = 0;
    // working on something
    if (this.caller === p && p.act?.type !== 'call') { this.caller = null; this.emit('callstop', { p }); }
    if (p.act?.type === 'call') {
      if (this.police !== null) p.act = null;
      else {
        this.caller = p; const b = Math.floor(this.callT / 1.6); this.callT += dt * (p.call || 1);
        if (Math.floor(this.callT / 1.6) !== b) this.noise(p.x, p.z, 60, 'phone', p);
        if (this.callT >= CALL_TIME) { this.police = POLICE_TIME; p.act = null; this.caller = null; this.killer.rage = true; this.killer.senseT = 12; this.emit('police', { p }); }
      }
    } else if (p.act?.type === 'search') {
      const b = p.act.box; b.progress += dt * (p.hands || 1); b.open = Math.min(1, b.open + dt * 1.6);
      if (b.progress >= SEARCH_TIME) { b.done = true; p.act = null; this.found(p, b); }
    } else if (p.act?.type === 'unlock') {
      const d = p.act.door, b = Math.floor(d.progress / 1.2);
      if (!d.locked) p.act = null;
      else {
        d.progress += dt * (p.hands || 1);
        if (Math.floor(d.progress / 1.2) !== b) this.noise(p.x, p.z, 11, 'chain', p);
        if (d.progress >= UNLOCK_TIME) { d.locked = false; d.want = true; this.setWalk(d, 1); this.setShut(d, 0); p.act = null; this.noise(d.x, d.z, 22, 'door', p); this.emit('unlock', { p, door: d }); }
      }
    }
    if (p.x < -.5 || p.x > W + .5 || p.z > H + .5) { p.state = 'out'; p.by = 'door'; p.key = false; p.path = []; this.emit('out', { p }); }
  }
  found(p, b) {
    const has = b.has; b.has = null;
    if (has === 'map') { this.hasMap = true; for (const d of this.doors) if (d.kind === 'security') { d.locked = false; this.setWalk(d, 1); } this.emit('map', { p }); }
    else if (has === 'key') { p.key = true; this.keyTaken = true; this.emit('key', { p }); }
    else if (has === 'bandage') { p.band = true; this.emit('found', { p, text: p.hp < 2 ? 'A bandage.' : 'A bandage. I\'ll keep it.' }); }
    else if (has === 'note') { this.clue = b.text; this.emit('note', { p, text: b.text }); }
    else this.emit('found', { p, text: this.pick(['Nothing.', 'Empty.', 'Just papers.', 'Not here.', 'Old receipts.', 'Batteries. All dead.']) });
  }
  slide(o, dx, dz) {
    if (this.walk[at(o.x + dx, o.z + dz)]) { o.x += dx; o.z += dz; return true; }
    if (dx && this.walk[at(o.x + dx, o.z)]) { o.x += dx; return true; }
    if (dz && this.walk[at(o.x, o.z + dz)]) { o.z += dz; return true; }
    if (!this.walk[at(o.x, o.z)]) { const f = this.free(o.x, o.z); o.x = f.x; o.z = f.z; }
    return false;
  }
  stepDoors(dt) {
    const who = this.people.filter(p => p.state === 'in').concat(this.killer);
    for (const d of this.doors) {
      if (d.locked) continue;
      if (d.kind !== 'exit') {
        const near = who.some(p => dist(p, d) < 1.25 && (p.moving || dist(p, d) < .7));
        if (near) { if (!d.want) this.emit('door', { x: d.x, z: d.z, open: true }); d.want = true; d.hold = .9; } else if ((d.hold -= dt) <= 0 && d.want) { d.want = false; this.emit('door', { x: d.x, z: d.z, open: false }); }
      }
      const o = d.open; d.open = Math.max(0, Math.min(1, d.open + (d.want ? 4.5 : -3) * dt));
      if ((o < .4) !== (d.open < .4)) this.setShut(d, d.open < .4 ? 1 : 0);
    }
  }

  /* ---------- the gunman ---------- */
  stepKiller(dt) {
    const k = this.killer, rage = k.rage;
    k.cool = Math.max(0, k.cool - dt); k.commit = Math.max(0, k.commit - dt); k.moving = false; k.v = 0; k.aiming = false;
    if (k.reload > 0 && (k.reload -= dt) <= 0) { k.ammo = 7; }
    // who can he see?
    const range = rage ? 19 : 16, half = rage ? 1.1 : 1.02;
    let seen = null, sd = 1e9;
    for (const p of this.people) {
      if (p.state !== 'in') continue;
      const d = dist(k, p), a = Math.atan2(p.x - k.x, p.z - k.z);
      const can = d < range && (d < 1.3 || angDiff(a, k.dir) < half) && this.sees(k.x, k.z, p.x, p.z, p.crouch && d > 1.1);
      if (can) p.seen = Math.min(1.2, p.seen + dt * (rage ? 1.2 : 1) * (p.crouch ? .7 : 1) / ((p.hide || 1) * (.12 + d / 20))); else p.seen = Math.max(0, p.seen - dt * .5);
      p.inView = can;
      if (can && p.seen >= 1 && (d - (p === k.target ? 2.5 : 0)) < sd) { sd = d - (p === k.target ? 2.5 : 0); seen = p; }
    }
    if (seen) {
      if (k.state !== 'chase' || k.target !== seen) { if (k.state !== 'chase') this.emit('spotted', { p: seen }); k.aim = 0; k.repath = 0; }
      k.state = 'chase'; k.target = seen; k.commit = 0; k.last = { x: seen.x, z: seen.z, vx: seen.vx, vz: seen.vz }; k.lastT = 0;
    }
    if (k.state === 'wait') { if ((k.t -= dt) <= 0) this.patrol(); return; }

    if (k.state === 'chase') {
      const t = k.target;
      if (!t || t.state !== 'in') { k.target = null; this.searchNear({ x: k.x, z: k.z }, 1); return; }
      if (t.inView) {
        const d = dist(k, t), a = Math.atan2(t.x - k.x, t.z - k.z);
        k.dir = turn(k.dir, a, dt * 7);
        if (k.reload <= 0 && k.cool <= 0 && d < 15) {
          k.aiming = true; k.aim += dt;
          if (k.aim > (rage ? .78 : .85) * (.75 + d / 20) && angDiff(k.dir, a) < .15) this.fire(t, d);
        }
        if (d > 3.2) this.killerGo(t, (rage ? 4 : 3.5) * (k.aiming ? (rage ? .6 : .4) : k.reload > 0 ? .7 : 1), dt, true);
        return;
      }
      // out of sight: he keeps following for a moment, then guesses where they went
      k.lastT += dt; k.aim = Math.max(0, k.aim - dt * 2);
      if (k.lastT < (rage ? 1.3 : .6)) k.last = { x: t.x, z: t.z, vx: t.vx, vz: t.vz };
      if (this.killerGo(k.last, rage ? 4 : 3.5, dt) || k.lastT > 9) {
        const g = { x: k.last.x + k.last.vx * (rage ? 1.4 : .7), z: k.last.z + k.last.vz * (rage ? 1.4 : .7) };
        k.target = null; this.searchNear(g, rage ? 4 : 3); this.emit('lost');
      }
      return;
    }
    if (rage && (k.senseT -= dt) <= 0) {                             // after the call he starts working out where people hide
      k.senseT = 16 + this.rnd() * 6; const l = this.inside;
      if (l.length && k.commit <= 0) { const p = l.reduce((a, b) => dist(a, k) < dist(b, k) ? a : b), q = this.rnd() < .7 ? p : this.pick(l); k.state = 'hunt'; k.search = 2; k.goal = { x: q.x + (this.rnd() - .5) * 13, z: q.z + (this.rnd() - .5) * 13 }; k.goal = this.free(Math.max(1, Math.min(W - 1, k.goal.x)), Math.max(1, Math.min(H - 1, k.goal.z))); k.path = []; }
    }
    if (k.state === 'look') {
      k.look += dt; k.dir += Math.sin(k.look * 2.1) * dt * 2.3 * (rage ? 1.4 : 1);
      if (k.look > (rage ? 1.3 : 2.4)) { if (k.search-- > 0) this.searchNear(k.goal || k, k.search, true); else this.patrol(); }
      return;
    }
    const v = k.state === 'hunt' ? (rage ? 3.8 : 3.1) : (rage ? 2.6 : 1.65);
    if (this.killerGo(k.goal, v, dt)) { const r = roomAt(k.x, k.z); if (r) k.visited[r.id] = this.time; k.state = 'look'; k.look = 0; k.commit = 0; }
  }
  killerGo(goal, v, dt, face) {
    const k = this.killer; 
    if ((k.repath -= dt) <= 0 || !k.path.length || k.pg !== goal) {
      if (!k.pg || k.pg !== goal || k.repath <= 0) { const g = this.free(goal.x, goal.z); k.path = this.findPath(k, g); k.pg = goal; k.repath = .5; }
    }
    let step = v * dt; const x0 = k.x, z0 = k.z; let hx = 0, hz = 0;
    while (step > 0 && k.path.length) {
      const t = k.path[0], d = Math.hypot(t.x - k.x, t.z - k.z);
      if (d <= step) { k.x = t.x; k.z = t.z; k.path.shift(); step -= d; if (d > .001) { hx = t.x - x0; hz = t.z - z0; } } else { hx = t.x - k.x; hz = t.z - k.z; k.x += hx / d * step; k.z += hz / d * step; step = 0; }
    }
    k.moving = Math.hypot(k.x - x0, k.z - z0) > v * dt * .2; k.v = k.moving ? v : 0;
    if (k.moving) { if (!face) k.dir = turn(k.dir, Math.atan2(hx, hz) + Math.sin(this.time * 1.7) * .35, dt * 6); if ((k.stepT -= v * dt) <= 0) { k.stepT = 1.25; this.emit('kstep', { x: k.x, z: k.z, run: v > 2.5 }); } }
    return !k.path.length;
  }
  patrol() {
    const k = this.killer, l = ROOMS.filter(r => r.name && (r.id !== 'security' || this.hasMap));
    let r;
    const here = this.inside;
    if (k.rage && here.length && this.rnd() < .4) r = roomAt(...(p => [p.x, p.z])(this.pick(here)));
    const open = this.exits.find(e => !e.locked);
    if (!r && open && this.rnd() < .22) { k.goal = this.free(open.x - open.out[0] * 2, open.z - open.out[1] * 2); k.state = 'patrol'; k.path = []; k.search = 0; return; }
    if (!r) r = l.map(q => ({ q, s: Math.hypot(q.x + q.w / 2 - k.x, q.z + q.h / 2 - k.z) * .6 - Math.min(60, this.time - (k.visited[q.id] ?? -40)) * .5 + this.rnd() * 14 })).sort((a, b) => a.s - b.s)[0].q;
    k.state = 'patrol'; k.goal = this.free(r.x + r.w * (.25 + this.rnd() * .5), r.z + Math.max(.3, .25 + this.rnd() * .5) * r.h); k.path = []; k.search = this.rnd() < .4 ? 1 : 0;
  }
  searchNear(c, n, wide) {
    const k = this.killer, r = wide ? 5.5 : 2.5;
    k.state = 'hunt'; k.search = n; k.path = [];
    const x = Math.max(1, Math.min(W - 1, c.x + (this.rnd() - .5) * r * 2)), z = Math.max(1, Math.min(H - 1, c.z + (this.rnd() - .5) * r * 2));
    k.goal = this.free(x, z);
  }
  fire(t, d) {
    const k = this.killer; k.aim = 0; k.cool = k.rage ? .8 : .85; k.ammo--;
    if (k.ammo <= 0) { k.reload = k.rage ? 2.4 : 2.8; this.emit('reload'); }
    let c = (d < 3 ? .95 : Math.max(.3, 1 - d * .05)) * (k.rage ? .78 : 1); if (t.sprinting || t.boost > 0) c *= .62; else if (t.moving) c *= .8; if (t.crouch) c *= .85;
    const hit = this.rnd() < c, a = Math.atan2(t.x - k.x, t.z - k.z) + (hit ? 0 : (this.rnd() < .5 ? -1 : 1) * (.05 + this.rnd() * .08));
    let l = d; if (!hit) while (l < 24 && !tall[at(k.x + Math.sin(a) * l, k.z + Math.cos(a) * l)]) l += .2;
    this.emit('shot', { x: k.x, z: k.z, tx: k.x + Math.sin(a) * l, tz: k.z + Math.cos(a) * l, hit });
    if (!hit) return;
    t.hp--;
    if (t.hp > 0) { t.boost = 2.2; t.act = null; t.crouch = false; t.sta = Math.max(t.sta, .5); this.emit('hurt', { p: t }); return; }
    t.state = 'dead'; t.path = []; t.act = null; t.order = null; t.moving = false; t.v = 0; if (this.caller === t) this.caller = null;
    if (t.key) { t.key = false; this.items.push({ type: 'key', x: t.x, z: t.z, y: .04, dropped: true, seen: true }); }
    this.emit('dead', { p: t }); k.target = null;
  }

  /* ---------- what the nine can see ---------- */
  updateVis() {
    const v = this.vis; v.fill(0); this.watched = false;
    const R = 15, N = 240, k = this.killer; let ks = false;
    for (const p of this.people) {
      if (p.state !== 'in') continue;
      for (let a = 0; a < N; a++) {
        const s = Math.sin(a / N * 6.28319) * .24, c = Math.cos(a / N * 6.28319) * .24; let x = p.x, z = p.z;
        for (let r = 0; r < R; r += .24) { const i = at(x, z); if (i < 0 || i >= v.length) break; v[i] = 1; if (tall[i] || this.shut[i]) break; x += s; z += c; }
      }
      const d = dist(p, k); if (d < 20 && this.sees(p.x, p.z, k.x, k.z)) ks = true;
      if (this.hasMap && dist(p, MONITORS) < 1.7 && p.z > 12.5 && p.z < 20 && p.x > 41) this.watched = true;
    }
    this.killerSeen = ks || this.watched;
    if (this.killerSeen) this.lastSeen = { x: k.x, z: k.z, t: this.time };
    for (const it of this.items) if (!it.seen && v[at(it.x, it.z)] && this.people.some(p => p.state === 'in' && dist(p, it) < 7 && this.sees(p.x, p.z, it.x, it.z))) { it.seen = true; this.emit('sight', { item: it }); }
  }
}
