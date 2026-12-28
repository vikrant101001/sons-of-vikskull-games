/* Greggy the Spidey: how the family lives, looks and listens. */
import { Person } from './actors.js';
import { Nav, sight, slide } from './house.js';
import { clamp, near, pick, turn } from './kit.js';

const RANGE = 5.2, HALF = .56, WALK = 1.15, HURRY = 1.75;
// places they go: x, z, facing, seconds, what they might say there
const S = Math.PI, E = S / 2, N = S, WEST = -E;
const DAYS = {
  mom: [[9.6, 1.2, N, 6, 'who ate the good yoghurt'], [13.9, 1.25, N, 7, 'eggs, eggs, eggs'], [18.8, 1.3, E, 6, 'whose sock is this'], [5.3, 7.2, 0, 4, 'greggy!! the BUS!!'], [2.4, 4.6, N, 4, 'feet off the table'], [18.9, 9.8, E, 5, 'where are my earrings'], [10, 12.3, E, 5, '']],
  dad: [[3.5, 3.1, WEST, 9, 'nobody touch the tv'], [13.7, 1.7, E, 5, 'just looking'], [10, 10.4, E, 6, 'occupied!'], [10.4, 7.1, N, 4, 'bills, bills'], [16.3, 11.6, WEST, 5, 'where are my pants'], [6.6, 1.1, N, 5, 'hm. books'], [1.2, 7, WEST, 4, 'is that draft']],
  sis: [[13.6, 10.5, E, 9, 'this wifi is a crime'], [3.5, 2.6, WEST, 6, 'dad this show is ass'], [12.6, 4.6, N, 5, 'is there ANY food'], [9.9, 12, E, 6, 'who used my towel'], [16.9, 3.1, N, 5, 'not my laundry'], [14.2, 7, E, 4, ''], [9.2, 9.4, 0, 4, '']]
};
const START = { mom: 1, dad: 0, sis: 0 };

export class Family {
  constructor(scene, house, on) { this.house = house; this.on = on; this.all = ['mom', 'dad', 'sis'].map(w => new Person(scene, w)); this.show(false); }
  show(v) { for (const p of this.all) p.show(v); }
  start() {
    this.nav = new Nav(this.house.solids);
    for (const p of this.all) { const [x, z, a, t] = DAYS[p.who][START[p.who]]; Object.assign(p, { x, z, a, state: 'stay', at: START[p.who], timer: t * (.6 + Math.random() * .6), heat: 0, speed: 0, shock: 0, path: [], throwing: undefined, said: true }); p.show(true); p.cone.visible = true; }
  }
  send(p, x, z) { p.path = this.nav.path(p.x, p.z, x, z); }
  next(p) { let i; do i = Math.random() * DAYS[p.who].length | 0; while (i === p.at || this.all.some(o => o !== p && Math.hypot((o.goal?.x ?? o.x) - DAYS[p.who][i][0], (o.goal?.z ?? o.z) - DAYS[p.who][i][1]) < .9)); p.at = i; const [x, z] = DAYS[p.who][i]; p.goal = { x, z }; this.send(p, x, z); p.state = 'go'; p.said = false; }
  // everyone close enough comes to see what that was
  hear(x, z, loud) {
    let heard = false;
    for (const p of this.all) { const d = Math.hypot(p.x - x, p.z - z), wall = sight(p.x, p.z, x, z, this.house.solids) < .98 ? 1.25 : 1; if (d * wall < loud && p.state !== 'chase') { heard = true; this.check(p, x, z, .5); } }
    return heard;
  }
  check(p, x, z, pause) { if (p.state !== 'look') this.on.huh(p); p.state = 'look'; p.pause = pause; p.timer = 2.6; p.path = []; p.spot = { x, z }; this.send(p, x, z); if (p.path.length > 1 || Math.hypot(p.x - x, p.z - z) > 1.2) { const e = p.path.at(-1); if (e && Math.hypot(e.x - x, e.z - z) < .6) { const q = p.path.length > 1 ? p.path.at(-2) : p, d = Math.hypot(e.x - q.x, e.z - q.z), s = Math.min(.9, d * .8); e.x -= (e.x - q.x) / (d || 1) * s; e.z -= (e.z - q.z) / (d || 1) * s; } } }
  sees(p, g) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); if (g.hidden || d > RANGE) return 0; const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - p.a), Math.cos(Math.atan2(dx, dz) - p.a))); if (d > .6 && off > HALF) return 0; return sight(p.x, p.z, g.x, g.z, this.house.solids) > .97 ? 1 - d / RANGE * .8 : 0; }
  update(dt, g, live) {
    let danger = 0;
    for (const p of this.all) {
      if (live) {
        const s = this.sees(p, g); p.heat = clamp(p.heat + (s ? dt * (.55 + 2.4 * s * s) : -dt * .32)); danger = Math.max(danger, p.heat);
        if (p.heat >= 1) { this.on.caught(p); return 1; }
        if (s && p.heat > .3) { if (p.state !== 'look' || p.pause <= 0) this.check(p, g.x, g.z, .55); p.spot = { x: g.x, z: g.z }; p.timer = 2.6; }
        this.act(p, dt);
      }
      p.update(dt); if (p.cone.visible) p.drawCone(RANGE, HALF, this.house.solids, p.heat);
    }
    return danger;
  }
  act(p, dt) {
    let want = 0;
    if (p.state === 'look' && p.pause > 0) { p.pause -= dt; p.a = turn(p.a, Math.atan2(p.spot.x - p.x, p.spot.z - p.z), dt * 4.5); }
    else if (p.path.length) {
      const t = p.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), v = p.state === 'look' ? HURRY : WALK, a = Math.atan2(dx, dz), off = Math.abs(Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a)));
      p.a = turn(p.a, a, dt * 4.2); want = off > 1 ? .15 : v; const m = Math.min(d, p.speed * dt); if (d > .001) { p.x += dx / d * m; p.z += dz / d * m; } if (d < .08) p.path.shift();
      for (const o of this.all) if (o !== p) { const ox = p.x - o.x, oz = p.z - o.z, q = Math.hypot(ox, oz); if (q < .55 && q > .001) { p.x += ox / q * dt * .8; p.z += oz / q * dt * .8; } }
      slide(p, .22, this.house.solids);
      // stuck behind someone: think again
      p.still = m < dt * .1 || (p.lx !== undefined && Math.hypot(p.x - p.lx, p.z - p.lz) < dt * .15) ? (p.still || 0) + dt : 0; p.lx = p.x; p.lz = p.z; if (p.still > 1.2) { p.still = 0; if (p.state === 'look') p.path = []; else this.next(p); }
    } else if (p.state === 'look') {
      p.timer -= dt; const a = Math.atan2(p.spot.x - p.x, p.spot.z - p.z); p.a = turn(p.a, a + Math.sin(p.timer * 2.4) * .8, dt * 2.6); if (p.timer <= 0) { this.on.shrug(p); this.next(p); }
    } else {
      const [, , a, t, say] = DAYS[p.who][p.at]; if (p.state === 'go') { p.state = 'stay'; p.timer = t * (.7 + Math.random() * .7); }
      p.a = turn(p.a, a + Math.sin(p.time * .7) * .25, dt * 3); p.timer -= dt; if (!p.said) { p.said = true; if (say && Math.random() < .7) this.on.chat(p, say); } if (p.timer <= 0) this.next(p);
    }
    p.speed = near(p.speed, want, dt * 5);
  }
}
export const SHOUT = { mom: ['AAAAAAAAH', 'WHAT IS THAT'], dad: ['NOT IN MY HOUSE', 'OH HELL NO'], sis: ['EWEWEWEWEW', 'KILL IT KILL IT'] };
export const shout = w => pick(SHOUT[w]);
