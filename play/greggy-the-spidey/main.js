/* Greggy the Spidey: the story, the controls, the two cameras and the loop. */
import { T, kit, clamp, mix, ease, near, shuffle, setLine } from './kit.js';
import { buildHouse, slide, sight, SPOTS, GREG_DOOR, W, D } from './house.js';
import { Greggy, ITEMS, props, thing } from './actors.js';
import { Family, shout } from './family.js';
import { CHALLENGES, FAULTS } from './challenges.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const canvas = $('#gl');
let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true }); } catch { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 10%;text-align:center;z-index:9">This game needs WebGL, and this browser has it turned off.</p>'); throw new Error('no WebGL'); }
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setScissorTest(true);

/* ---------- the set ---------- */
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 90); scene.background = new T.Color('#1c1420');
scene.add(new T.HemisphereLight('#ffeccf', '#7d6488', 1.75));
const sun = new T.DirectionalLight('#ffe3ae', 2.7); sun.position.set(-2, 20, 18); sun.target.position.set(10, 0, 7); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 2, far: 44 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .025;
const house = buildHouse(scene), greg = new Greggy(scene);
const family = new Family(scene, house, {
  huh: p => { A.play('huh'); mark(p, '?'); }, shrug: p => { p.mark?.kill(); bubble({ text: 'huh. nothing', cls: 'small', at: head(p), ttl: 1.6 }); },
  chat: (p, text) => bubble({ text, cls: 'small', at: head(p), ttl: 2.4, optional: true }), caught: p => run(() => caught(p))
});
const blanket = kit(); blanket.ball(.8, '#a8352b', 0, 0, 0, { s: [1.02, .52, .8], n: 22, m: 14 }); for (let i = 0; i < 26; i++) { const a = i * 2.39996, y = .2 + .78 * (i / 26), r = Math.sqrt(1 - y * y); blanket.ball(.13, ['#d9a53a', '#e8dcc0', '#4d6f8a'][i % 3], Math.cos(a) * r * .79, y * .395, Math.sin(a) * r * .61, { s: [1, .35, 1], n: 6, m: 4 }); }
const cover = blanket.build({ local: true }); house.room.add(cover);
const stick = thing('stick'); house.room.add(stick);
greg.onstep = v => A.play('step', { run: v > 2.8 });

/* ---------- state ---------- */
let phase = 'menu', paused = false, runId = 0, clock = 0, flat = 0, danger = 0, flying = null, shakeT = 0, flash = 0, started = 0, inHouse = false;
let items = [], bag = new Set(), exits = [], stage = null, split = 0, stick0 = null, runHeld = false, lastRetry = 'intro', noisy = 0, near0 = null;
const keys = new Set(), ptr = { x: 0, y: 0, down: false, id: null };
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('greggy.' + k)); localStorage.setItem('greggy.' + k, JSON.stringify(v)); } catch { return null; } };

/* ---------- time that stops when the game does ---------- */
class Stop extends Error {}
let timers = [];
const after = (sec, step) => { const id = runId; return new Promise((ok, no) => timers.push({ t: 0, sec, step, ok, no, id })); };
const wait = sec => after(sec), tween = (sec, step) => after(sec, step);
function run(fn) { runId++; for (const t of timers) t.no(new Stop()); timers = []; waiting?.no(new Stop()); waiting = null; $('#choice').hidden = $('#card').hidden = true; clearBubbles(); fn().catch(e => { if (!(e instanceof Stop)) throw e; }); }

/* ---------- speech ---------- */
let bubs = [], waiting = null; const pv = V();
const head = p => p === greg ? () => pv.set(greg.x, greg.floor + greg.y + .82, greg.z) : () => pv.set(p.x, 1.95, p.z);
function bubble({ text, cls = '', at, ttl = Infinity, who, optional, far }) {
  const el = document.createElement('div'); el.className = 'bub ' + cls; const letters = [...text]; el.setAttribute('aria-label', text);
  if (who) letters.forEach(c => { const i = document.createElement('i'); i.textContent = c; el.append(i); }); else el.textContent = text;
  $('#bubbles').append(el); const b = { el, at, ttl, n: who ? 0 : letters.length, total: letters.length, who, optional, far, loud: cls.includes('loud'), kill() { el.remove(); bubs = bubs.filter(o => o !== b); } }; b.w = el.offsetWidth; b.h = el.offsetHeight; bubs.push(b); return b;
}
function clearBubbles() { for (const b of [...bubs]) b.kill(); for (const p of family.all) p.mark = null; }
function mark(p, c) { p.mark?.kill(); p.mark = bubble({ text: c, cls: 'mark' + (c === '!' ? ' red' : ''), at: head(p), ttl: 1.1 }); }
function line(who, text, o = {}) {
  const b = bubble({ text, who, cls: (o.think ? 'think ' : '') + (o.loud ? 'loud' : ''), at: o.at || head(who === 'greggy' ? greg : family.all.find(p => p.who === who)), far: o.far });
  return new Promise((ok, no) => { waiting = { b, no: e => { b.kill(); no(e); }, next() { if (b.n < b.total) { b.n = b.total; b.el.querySelectorAll('i').forEach(i => i.style.opacity = 1); return; } if (o.keep) return; b.kill(); waiting = null; A.play('ui'); ok(); } }; if (o.auto) after(o.auto).then(() => { if (waiting?.b === b) { waiting = null; b.kill(); ok(); } }, () => {}); });
}
const say = (text, o) => line('greggy', text, o), think = text => line('greggy', text, { think: true });
function choose(options) {
  const box = $('#choice'); box.replaceChildren(...options.map((t, i) => { const b = document.createElement('button'), n = document.createElement('b'); n.textContent = i + 1; b.append(n, t); b.onclick = () => done(i); return b; })); box.hidden = false; let done;
  return new Promise((ok, no) => { done = i => { box.hidden = true; waiting = null; A.play('ui'); ok(i); }; waiting = { no, pick: i => i < options.length && done(i), next() {} }; });
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); }
const goal = t => { $('#goal').textContent = t || ''; };

/* ---------- the story ---------- */
const BED = { x: 1.12, z: 9.66, a: -.72, floor: .62 };
function setBedroom() {
  inHouse = false; closeStage(true); house.reset(); house.showRest(false); family.show(false); clearItems(); flat = 0; danger = 0; flying?.m.removeFromParent(); flying = null; goal(''); ways(); lift = 0; view = 'side'; push = 0;
  for (const s of house.solids) if (s.mesh) fade(s, 1);
  stick.visible = true; stick.position.set(1.5, 0, 12.7); stick.rotation.y = .3; bag = new Set(); greg.carry(null);
}
function toBed() {
  greg.show(true); greg.crouch = 0; greg.place(BED.x, BED.z, BED.a, BED.floor); greg.shut = 1; greg.mood = 0; greg.crouch = 1; greg.look.set(0, 0, 0);
  cover.visible = true; cover.position.set(1.98, .74, 9.6); cover.rotation.set(0, 0, 0); cover.scale.set(1, 1, 1);
  const spots = [[.75, .7, 10.35], [1.2, .32, 10.5], [1.75, .7, 10.32], [2.7, .72, 10.2], [.62, .74, 9.2], [1.0, .74, 9.02], [2.0, .7, 9.0], [2.75, .72, 9.1]]; const near2 = greg.legs.filter(l => l.s > 0).concat(greg.legs.filter(l => l.s < 0)); near2.forEach((l, i) => { l.pin = V(...spots[i]); l.foot.copy(l.pin); }); greg.update(0);
}
function menu() { run(async () => { setBedroom(); toBed(); phase = 'menu'; push = 1; A.setMusic('off'); show('main'); }); }
function intro() {
  run(async () => {
    lastRetry = 'intro'; setBedroom(); toBed(); phase = 'script'; push = 1; show(null); A.setMusic('off'); $('#card').hidden = false; await wait(2.6); $('#card').hidden = true; await wait(.4);
    A.play('alarm'); await tween(.8, () => { shakeT = .15; }); await wait(.2); await tween(.25, k => greg.shut = 1 - k); await wait(.5); greg.mood = 1;
    await think('oh no. work.'); 
    A.play('blanket'); greg.crouch = 0; tween(.7, k => { cover.position.set(1.98 + k * 1.1, .74 + Math.sin(k * 3.14) * .7 - k * .55, 9.6 + k * .9); cover.scale.set(1 - k * .1, 1 - k * .55, 1); cover.rotation.z = -k * .5; }).catch(() => {});
    greg.legs.forEach((l, i) => { l.pin.y += .75 + (i % 3) * .12; l.pin.lerp(V(BED.x, 1.3, BED.z), .25); }); await wait(.8);
    await tween(1.5, k => { greg.look.set(Math.sin(k * 11) * .6, -.2, 0); greg.legs.forEach((l, i) => l.pin.y += Math.sin(clock * 14 + i) * .012); }); greg.look.set(0, 0, 0); greg.mood = -1; await wait(.35);
    await say('ahh shitt, hate it when this happens'); await hop(3.5, 11.1, .5); push = 0; await wait(.7); await knock();
  });
}
async function hop(x, z, a) { for (const l of greg.legs) l.pin = null; const { x: x0, z: z0, floor: f0, a: a0 } = greg; A.play('spring'); await tween(.5, k => { greg.x = mix(x0, x, k); greg.z = mix(z0, z, k); greg.floor = f0 * (1 - k); greg.y = Math.sin(k * 3.14) * .5; greg.a = mix(a0, a, k); }); greg.y = 0; greg.floor = 0; A.play('clack'); }
const DOORV = () => pv.set(5.3, 1.75, 8.1);
async function face(a) { const a0 = greg.a; await tween(.3, k => greg.a = mix(a0, a, ease(k))); }
async function knock() {
  lastRetry = 'choice'; greg.mood = 1; A.play('knock'); tween(.55, k => { shakeT = .12; house.gregDoor.mesh.rotation.y = -Math.abs(Math.sin(k * 25)) * .012; }).catch(() => {}); await face(2.2); await wait(.6); 
  await line('mom', 'mf go work and get that bag u doofus', { at: DOORV, far: true }); await face(.35);
  const c = await choose(['F off dude, I aint doing shite', 'I turned into a spider', 'yes I am almost ready']);
  if (c === 0) return busted();
  if (c === 1) { greg.mood = -1; await say('I turned into a spider'); await wait(.5); await line('mom', 'stop that stupid ahh joke and get ur assup', { at: DOORV, far: true }); A.play('feet'); await wait(1); }
  else { greg.mood = -1; await say('yes I am almost ready'); await face(2.2); await wait(1.7); A.play('feet'); await wait(1.6); await face(.35); }
  greg.mood = 1; await think('mf, must be that damn 1$ sandwich at the gas store'); await think('I need to get out of this house asap'); room();
}
async function busted() {
  greg.mood = 1; await say('F off dude, I aint doing shite'); await wait(.7); greg.mood = -1;
  const [mom, dad, sis] = family.all, from = { mom: 5.3, dad: 5.3, sis: 5.3 }, to = { mom: [4.75, 9.25], dad: [5.5, 9.75], sis: [6.25, 9.15] }, delay = { mom: 0, dad: .16, sis: .32 };
  house.showRest(true); A.play('door'); shakeT = .4; for (const p of family.all) { Object.assign(p, { x: 5.3, z: 7.2, a: 0, speed: 1.5, shock: 0, throwing: undefined }); p.show(true); p.cone.visible = false; }
  greg.a = 1.9; tween(.16, k => house.openGreg(k * 1.75)).catch(() => {});
  await tween(.95, k => { for (const p of family.all) { const q = ease(clamp((k - delay[p.who]) / .62)); p.x = mix(from[p.who], to[p.who][0], clamp(q * 1.6 - .6)); p.z = mix(7.2, to[p.who][1], q); } });
  for (const p of family.all) { p.speed = 0; p.a = Math.atan2(greg.x - p.x, greg.z - p.z); } await wait(.45);
  for (const p of family.all) p.shock = 1; A.play('scream', { who: 'mom' }); A.play('scream', { who: 'sis' }); shakeT = .6; bubble({ text: 'AAAAAAAAH', cls: 'loud', at: head(mom), ttl: 1.7 }); await wait(.5); bubble({ text: 'WHAT IS THAT', cls: 'loud', at: head(sis), ttl: 1.6 }); await wait(1.4);
  await line('dad', 'NOT IN MY HOUSE', { loud: true, auto: 1.3 }); await hurl(dad); over('Game over', 'Flattened by a laptop. Maybe be nicer to Mom.');
}
// wind up, throw, hit
async function hurl(p) {
  await tween(.3, k => { p.shock = 1 - k; p.throwing = -2.9 * k; }); A.play('whoosh'); p.prop.visible = false;
  const m = props[p.who === 'dad' ? 'laptop' : p.who === 'sis' ? 'phone' : 'slipper']().build({ local: true }); m.scale.setScalar(1.35); scene.add(m); const a = V(p.x, 1.7, p.z), b = V(greg.x, greg.floor + .5, greg.z); flying = { m };
  await tween(.42, k => { p.throwing = mix(-2.9, -.5, clamp(k * 3)); m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * 3.14) * .5; m.rotation.set(k * 13, k * 5, 0); });
  A.play('smash'); shakeT = 1; flash = calm ? .3 : .9; greg.shut = 1; greg.crouch = 0; tween(.45, k => { greg.flip = k; greg.y = Math.sin(k * 3.14) * .6; m.position.set(b.x + k * .55, Math.max(.05, b.y + Math.sin(k * 3.14) * .5 - k * .45), b.z + k * .5); m.rotation.set(k * 6.28, k, 0); }).catch(() => {}); await wait(.6); A.play('lose'); await tween(.8, k => greg.tuck = k); await wait(.7); p.prop.visible = true; p.throwing = undefined;
}
function room() {
  phase = 'room'; lastRetry = 'choice'; greg.mood = 0; A.setMusic('room'); goal('Open the bedroom door.');
}
async function leaveRoom() {
  phase = 'script'; greg.hold = false; greg.mood = 0; goal(''); A.play('door'); house.showRest(true); await tween(.7, k => house.openGreg(ease(k) * 1.75)); await wait(.25); goHouse(true);
}
/* ---------- the house ---------- */
function clearItems() { for (const i of items) i.g.removeFromParent(); items = []; }
function goHouse(lifted) {
  run(async () => {
    lastRetry = 'house'; phase = 'script'; closeStage(true); inHouse = true; danger = 0; flying?.m.removeFromParent(); flying = null; bag = new Set(); greg.carry(null); show(null); view = 'top'; push = 0; clearItems();
    house.reset(); house.openGreg(1.75); house.showRest(true); cover.visible = true; cover.position.set(3.08, .19, 10.5); cover.scale.set(.9, .45, 1); cover.rotation.set(0, 0, 0); stick.visible = false;
    if (!lifted) { greg.show(true); greg.shut = 0; greg.crouch = 0; greg.place(5.3, 9.3, Math.PI); lift = 1; flat = 1; }
    greg.shut = 0; greg.hold = false; greg.look.set(0, 0, 0);
    // which trouble is at which way out, and where the answers are lying
    const doors = shuffle(['hairpin', 'hanger', 'butter']), wins = shuffle(['plunger', 'knife']); exits = house.exits.map(e => ({ ...e, kind: (e.type === 'door' ? doors : wins).pop(), known: false, ch: null }));
    const ROOM = { front: 'hall', back: 'kitchen', living: 'living room', bath: 'bathroom' }; let spots; do spots = shuffle(SPOTS); while (exits.some((e, i) => spots[i].n === ROOM[e.id]));
    items = exits.map((e, i) => { const g = thing(e.kind), s = spots[i]; g.position.set(s.x, s.y, s.z); g.rotation.y = Math.random() * 6; const ring = new T.Mesh(new T.RingGeometry(.3, .36, 28), new T.MeshBasicMaterial({ color: '#fff4d9', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3; g.add(ring); house.rest.add(g); return { id: e.kind, g, ring, ...s }; });
    family.start(); ways(); A.setMusic('sneak'); started = clock;
    if (lifted) await tween(calm ? .1 : 2.6, k => { lift = ease(k); flat = ease(clamp(k * 1.3 - .15)); }); lift = 1; flat = 1;
    phase = 'house'; goal('Get out of the house. Don\'t be seen.'); if (!store('told')) { store('told', true); toast('Tables, beds and benches: crawl under them to hide.'); }
  });
}
function ways() { const l = exits.filter(e => e.known && inHouse), have = [...bag].filter(i => i !== 'stick'); $('#ways').innerHTML = l.map(e => `<li><b>${e.name}</b> ${bag.has(e.kind) ? `<span class="ok">use ${ITEMS[e.kind].name}</span>` : `needs ${FAULTS[e.kind].need}`}</li>`).join('') + (inHouse && have.length ? `<li>Carrying ${have.map(i => ITEMS[i].name).join(', ')}</li>` : ''); }
// one line that doesn't stop the game
function mutter(text) { mutter.b?.kill(); mutter.b = bubble({ text, cls: 'think', at: head(greg), ttl: 1.6 + text.length * .045 }); }
function reachable() {
  const g = greg;
  if (phase === 'room') {
    if (stick.visible && Math.hypot(g.x - stick.position.x, g.z - stick.position.z) < .95) return { text: 'Take the stick', go() { stick.visible = false; bag.add('stick'); greg.carry('stick'); goal('Push the door handle with the stick.'); A.play('take'); mutter('a stick. finally, a career.'); } };
    if (Math.hypot(g.x - GREG_DOOR.x, g.z - 8.5) < .95) return bag.has('stick') ? { text: 'Use the stick on the handle', go() { openStage('stick', null); } } : { text: 'Open the door', go() { A.play('tap'); mutter('no hands. great. need something to push the handle with'); goal('Find something to push the door handle with.'); } };
    return null;
  }
  if (phase !== 'house') return null; let best = null, bd = 9;
  for (const i of items) { const d = Math.hypot(g.x - i.x, g.z - i.z); if (d < 1.25 && d < bd && sight(g.x, g.z, i.x, i.z, house.solids) > .95) { bd = d; best = { text: `Take ${ITEMS[i.id].name}`, go() { bag.add(i.id); greg.carry(i.id); i.g.removeFromParent(); items = items.filter(o => o !== i); A.play('take'); toast(`Got ${ITEMS[i.id].name}.`); ways(); } }; } }
  for (const e of exits) { const d = Math.hypot(g.x - (e.x - e.nx * .45), g.z - (e.z - e.nz * .45)); if (d < .95 && d < bd) { bd = d; const n = e.name.toLowerCase(); best = bag.has(e.kind) ? { text: `Open the ${n} with ${ITEMS[e.kind].name}`, go() { e.known = true; ways(); openStage(e.kind, e); } } : { text: `Try the ${n}`, go() { e.known = true; ways(); A.play('tap'); mutter(FAULTS[e.kind].say); } }; } }
  return best;
}
function use() { if (near0 && !paused && (phase === 'room' || phase === 'house')) near0.go(); }

/* ---------- close-up work ---------- */
function openStage(kind, exit) {
  const ch = exit?.ch || new CHALLENGES[kind]({ sfx: k => A.play(k), noise: r => { if (!exit) { if (!openStage.told) { openStage.told = true; bubble({ text: 'WHAT ARE U DOING IN THERE', cls: 'small', at: DOORV, ttl: 2 }); } return; } ring(greg.x, greg.z, r); family.hear(greg.x, greg.z, r); } });
  if (exit) exit.ch = ch; stage = { ch, exit, kind }; ptr.down = false; ptr.x = .1; ptr.y = -.7; phase = 'stage'; greg.vx = greg.vz = 0; greg.hold = true; document.body.classList.add('working'); $('#step').hidden = false;
  if (exit) { greg.a = Math.atan2(exit.nx, exit.nz); greg.x = exit.x - exit.nx * .62; greg.z = exit.z - exit.nz * .62; }
}
function closeStage(now) { document.body.classList.remove('working'); $('#step').hidden = true; greg.hold = false; if (stage) { if (now || !stage.exit) { stage = null; split = 0; } else stage.closing = true; } if (now) { stage = null; split = 0; } }
function stepAway() { if (phase !== 'stage' || stage.ch.won) return; phase = stage.exit ? 'house' : 'room'; closeStage(); }
function opened() {
  const { exit } = stage; phase = 'script'; if (!exit) { run(async () => { closeStage(true); await leaveRoom(); }); return; }
  run(async () => {
    closeStage(); A.play('door'); A.setMusic('off'); goal(''); exit.solid.off = true; house.exits.find(e => e.id === exit.id).solid.off = true; family.all.forEach(p => { p.cone.visible = false; });
    tween(.5, k => { exit.type === 'door' ? exit.mesh.rotation.y = exit.turn0 + k * 1.7 * (exit.nx ? -1 : 1) : exit.mesh.visible = k < .5; }).catch(() => {}); await wait(.5);
    greg.vx = exit.nx * 2.6; greg.vz = exit.nz * 2.6; await tween(1.5, () => {}); greg.vx = greg.vz = 0; A.play('birds'); await face(Math.atan2(exit.nx, exit.nz) + Math.PI); greg.mood = -1; await wait(.5); await think('freedom'); greg.mood = 1; await wait(.3); await think('...am I still going to work?');
    const secs = Math.round(clock - started), got = new Set(store('ways') || []); got.add(exit.id); store('ways', [...got]); A.play('win');
    $('#endtext').textContent = `Through the ${exit.name.toLowerCase()}, with ${ITEMS[exit.kind].name}, in ${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}. ${got.size < 4 ? 'There are other ways out.' : 'You have found every way out.'}`; $('#endways').replaceChildren(...house.exits.map(e => { const li = document.createElement('li'); li.textContent = e.name; if (got.has(e.id)) li.className = 'got'; return li; })); phase = 'over'; show('end');
  });
}
async function caught(p) {
  phase = 'script'; closeStage(true); A.setMusic('off'); goal(''); danger = 0; greg.vx = greg.vz = 0; for (const q of family.all) { q.speed = 0; q.cone.visible = false; } push = 1; A.play('spotted'); mark(p, '!'); greg.mood = -1; p.a = Math.atan2(greg.x - p.x, greg.z - p.z); await wait(.7);
  p.shock = 1; shakeT = .5; A.play('scream', { who: p.who }); bubble({ text: shout(p.who), cls: 'loud', at: head(p), ttl: 1.5 }); await wait(1.5); await hurl(p); 
  over('Game over', p.who === 'dad' ? 'Dad saw you. Dad had a laptop.' : p.who === 'mom' ? 'Mom saw you. The slipper never misses.' : 'Sis saw you. She threw her phone, so you know it was serious.');
}
function over(title, text) { phase = 'over'; $('#overtitle').textContent = title; $('#overtext').textContent = text; show('over'); }
const rings = []; function ring(x, z, r) { const m = new T.Mesh(new T.RingGeometry(.94, 1, 48), new T.MeshBasicMaterial({ color: '#c8372d', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .06, z); scene.add(m); rings.push({ m, r, t: 0 }); }

/* ---------- sprints and Jiras: add the next ticket here ---------- */
const SPRINTS = [{ name: 'The Escape', jiras: [{ name: 'The House', text: 'Get Greggy out of bed and out of the house.', play: intro }] }];
function ticket(s, j) {
  const sprint = SPRINTS[s], jira = sprint.jiras[j]; for (const p of $$('.ticket')) p.textContent = `Sprint ${s + 1}, Jira ${j + 1}: ${jira.name}`;
  $('#card p').textContent = `Sprint ${s + 1}: ${sprint.name}`; $('#card h2').textContent = `Jira ${j + 1}: ${jira.name}`;
}
function tile(label, name, text, click) {
  const li = document.createElement('li'), b = document.createElement('button');
  for (const [tag, t] of [['small', label], ['b', name], ['span', text]]) if (t) { const e = document.createElement(tag); e.textContent = t; b.append(e); }
  b.onclick = () => { A.start(); A.play('ui'); click(b); }; li.append(b); return li;
}
function picker() {
  $('#jiras').replaceChildren(); $('#nojira').hidden = false;
  $('#sprints').replaceChildren(...SPRINTS.map((s, i) => tile(`Sprint ${i + 1}`, s.name, '', b => {
    for (const o of $$('#sprints button')) o.setAttribute('aria-pressed', o === b); $('#nojira').hidden = true;
    $('#jiras').replaceChildren(...s.jiras.map((j, k) => tile(`Jira ${k + 1}`, j.name, j.text, () => { ticket(i, k); j.play(); })));
  })));
  for (const b of $$('#sprints button')) b.setAttribute('aria-pressed', false); $('#sprints button').classList.add('first'); show('pick');
}

/* ---------- menus and input ---------- */
let shown = null, backTo = 'main', shownAt = 0;
function show(name) { shown = name; shownAt = performance.now(); $('#menu').hidden = !name; $('#menu').classList.toggle('deep', !!name && name !== 'main'); document.body.classList.toggle('in-menu', !!name); for (const s of $$('#menu section')) s.hidden = s.dataset.s !== name; const n = (store('ways') || []).length; $('#best').textContent = n ? `Ways out found: ${n} of 4.` : ''; for (const b of $$('[data-m=sound]')) b.textContent = A.isOn() ? 'Sound: on' : 'Sound: off'; if (name) $(`#menu [data-s="${name}"] .first`)?.focus({ preventScroll: true }); }
function pause(v) { if (phase === 'menu' || phase === 'over') return; paused = v; ptr.down = false; keys.clear(); show(v ? 'pause' : null); }
$('#menu').addEventListener('click', e => {
  const m = e.target.closest('button')?.dataset.m; if (!m) return; if ((shown === 'over' || shown === 'end') && performance.now() - shownAt < 700) return; // still tapping through the talking
  A.start(); A.play('ui');
  if (m === 'pick') picker(); else if (m === 'house') { paused = false; setBedroom(); goHouse(false); } else if (m === 'how') { backTo = shown; show('how'); } else if (m === 'back') show(backTo); else if (m === 'sound') { A.setOn(!A.isOn()); show(shown); } else if (m === 'resume') pause(false); else if (m === 'quit') { paused = false; menu(); }
  else if (m === 'retry') { if (lastRetry === 'house') { setBedroom(); goHouse(false); } else run(async () => { setBedroom(); show(null); phase = 'script'; greg.show(true); greg.shut = 0; greg.crouch = 0; greg.place(3.5, 11.1, .35); cover.position.set(3.08, .19, 10.5); cover.scale.set(.9, .45, 1); cover.rotation.set(0, 0, 0); await wait(.5); await knock(); }); }
});
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (shown === 'how') show(backTo); else if (shown === 'pick') show('main'); else if (paused) pause(false); else pause(true); return; }
  if (shown || e.repeat) return; A.start();
  if (waiting) { const n = +e.key; if (waiting.pick) { if (n) waiting.pick(n - 1); } else if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); waiting.next(); } return; }
  if (MOVE[e.code]) { e.preventDefault(); keys.add(e.code); if (phase === 'stage') stepAway(); } if (e.code.startsWith('Shift')) keys.add('Shift'); if (e.code === 'KeyQ') stepAway(); if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { if (e.target.tagName !== 'BUTTON') e.preventDefault(); use(); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code.startsWith('Shift')) keys.delete('Shift'); });
addEventListener('blur', () => { keys.clear(); ptr.down = false; if (['house', 'stage', 'room'].includes(phase) && !paused) pause(true); });
const rect = { main: { x: 0, y: 0, w: 1, h: 1 }, stage: { x: 0, y: 0, w: 1, h: 1 } };
function aim(e) { const r = rect.stage; ptr.x = clamp((e.clientX - r.x) / r.w * 2 - 1, -1, 1); ptr.y = clamp(1 - (e.clientY - r.y) / r.h * 2, -1, 1); }
canvas.addEventListener('pointerdown', e => {
  A.start(); if (paused) return; if (waiting) { waiting.next(); return; }
  if (phase === 'stage' && e.clientX >= rect.stage.x && e.clientY >= rect.stage.y) { ptr.id = e.pointerId; ptr.down = true; aim(e); canvas.setPointerCapture(e.pointerId); }
  else if (e.pointerType !== 'mouse') { if (phase === 'stage') stepAway(); stick0 = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; }
});
canvas.addEventListener('pointermove', e => { if (stick0?.id === e.pointerId) { stick0.dx = clamp((e.clientX - stick0.x) / 48, -1, 1); stick0.dy = clamp((e.clientY - stick0.y) / 48, -1, 1); } else if (phase === 'stage' && (ptr.id === null || ptr.id === e.pointerId)) aim(e); });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (stick0?.id === e.pointerId) stick0 = null; if (ptr.id === e.pointerId) { ptr.id = null; ptr.down = false; } });
$('#bubbles').addEventListener('click', () => waiting?.next());
$('#step').addEventListener('click', stepAway); $('[data-a=use]').addEventListener('click', use); $('[data-a=run]').addEventListener('click', e => { runHeld = !runHeld; e.target.classList.toggle('on', runHeld); });

/* ---------- the camera: from the front, or from above ---------- */
let rise = 0, view = 'side', lift = 0, push = 0, pushed = 0; const from = V(), look = V(), P = { p: V(), l: V() };
function shoot(dt, aspect) {
  pushed = mix(pushed, push, 1 - Math.exp(-dt * 2.4)); const k = lift, wide = Math.max(1, 1.72 / aspect);
  // bedroom, cut open like a doll's house; pushed in for the bed
  const px = clamp((greg.x - 3.5) * .42, -1, 1) * (1 - pushed), menuAt = phase === 'menu' ? (aspect > 1.1 ? 2.75 : 1.6) : 1.9; from.set(3.5 + px * 1.5, 2.5, 27); rise = mix(rise, $('#choice').hidden ? 0 : 1, 1 - Math.exp(-dt * 5)); look.set(3.5 + px, 1.12 - rise * .66, 10.4); from.y -= rise * .66; let fov = 2 * Math.atan(Math.tan(.136) * wide) * 180 / Math.PI;
  if (pushed > .001 && k < .5) { from.lerp(P.p.set(menuAt + .5, 3.4, 23), pushed); look.lerp(P.l.set(menuAt, 1.02, 9.6), pushed); fov = mix(fov, 2 * Math.atan(Math.tan(.128) * Math.max(1, 1.5 / aspect)) * 180 / Math.PI, pushed); }
  if (aspect < 1) { const d = 34 * Math.tan(fov * Math.PI / 360) * .2 * (1 - k); from.y -= d; look.y -= d; } // on a tall screen the room sits up top, clear of the buttons
  if (k > 0) {
    const tall = Math.max(mix(10.6, 11, split), 7.6 / aspect) * (1 - (phase === 'script' || phase === 'over' ? pushed * .32 : 0)), h = tall / 2 / Math.tan(.24), wideH = tall * aspect, cx = wideH > W + 3 ? W / 2 : clamp(greg.x, wideH / 2 - 2.5, W + 2.5 - wideH / 2), cz = clamp(greg.z, tall / 2 - 2.3, D + 2.3 - tall / 2);
    const gx = phase === 'script' && !house.exits.every(e => !e.solid.off) ? greg.x : cx, gz = gx === cx ? cz : greg.z; T0.set(gx, 0, gz); if (!shoot.at || lift < 1) shoot.at = T0.clone(); shoot.at.lerp(T0, 1 - Math.exp(-dt * 5)); 
    from.lerp(P.p.set(shoot.at.x, h * .965, shoot.at.z + h * .27), k); look.lerp(P.l.copy(shoot.at), k); fov = mix(fov, .48 * 180 / Math.PI, k);
  }
  const s = calm ? 0 : shakeT * .05; cam.position.copy(from); cam.position.x += Math.sin(clock * 61) * s; cam.position.y += Math.sin(clock * 73) * s; cam.fov = fov; cam.aspect = aspect; cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const T0 = V();
function fade(s, o) { s.fade = o; const m = s.mesh.solid.material; m.opacity = Math.min(.999, o); s.mesh.ink.visible = o > .9; }

/* ---------- each frame ---------- */
function control(dt) {
  let x = 0, z = 0; for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } if (stick0) { x += stick0.dx; z += stick0.dy; } const l = Math.hypot(x, z), m = Math.min(1, l), fast = (keys.has('Shift') || runHeld) && l > .1, v = (fast ? 4 : 2.35) * (greg.crouch > .5 ? .72 : 1);
  greg.vx = mix(greg.vx, l > .1 ? x / l * m * v : 0, 1 - Math.exp(-dt * 14)); greg.vz = mix(greg.vz, l > .1 ? z / l * m * v : 0, 1 - Math.exp(-dt * 14));
  greg.x += greg.vx * dt; greg.z += greg.vz * dt; slide(greg, .3, house.solids, true); if (phase === 'room') { greg.z = Math.min(greg.z, 13.3); greg.z = Math.max(greg.z, 8.45); }
  if (fast && phase === 'house' && (noisy -= dt) < 0) { noisy = .7; ring(greg.x, greg.z, 3.2); family.hear(greg.x, greg.z, 3.2); }
}
function frame(dt) {
  clock += dt; for (const t of [...timers]) { if (!timers.includes(t)) continue; t.t += dt; const k = t.sec ? clamp(t.t / t.sec) : 1; t.step?.(k); if (k >= 1) { timers = timers.filter(o => o !== t); t.ok(); } }
  shakeT = Math.max(0, shakeT - dt * 1.6); flash = Math.max(0, flash - dt * 2.4);
  if (phase === 'room' || phase === 'house') control(dt); else if (phase === 'script' && inHouse) { greg.x += greg.vx * dt; greg.z += greg.vz * dt; }
  // crawling under things
  const playing = phase === 'room' || phase === 'house' || phase === 'stage'; let below = null; if (playing) for (const s of house.solids) if (s.under && greg.x > s.x0 + .02 && greg.x < s.x1 - .02 && greg.z > s.z0 - .1 && greg.z < s.z1 + .1) below = s;
  greg.hidden = !!below; if (playing) greg.crouch = near(greg.crouch, below ? 1 : 0, dt * 6); for (const s of house.solids) if (s.mesh && playing) { const o = near(s.fade ?? 1, s === below ? .3 : 1, dt * 5); if (o !== s.fade) fade(s, o); }
  if (phase === 'menu') { const b = Math.sin(clock * 1.7) * .03; cover.scale.set(1 + b * .4, 1 + b, 1 + b * .4); greg.y = b * .3; }
  if (playing) { const p = family.all.map(q => [Math.hypot(q.x - greg.x, q.z - greg.z), q]).sort((a, b) => a[0] - b[0])[0]; if (inHouse && p[0] < 6) { const a = Math.atan2(p[1].x - greg.x, p[1].z - greg.z) - greg.a; greg.look.set(clamp(Math.sin(a), -.6, .6), .1, 0); greg.mood = p[0] < 4 ? -1 : 0; } else greg.look.set(0, 0, 0); }
  greg.update(dt, playing ? house.solids : null);
  if (family.all[0].g.visible) danger = family.update(dt, greg, inHouse && (phase === 'house' || phase === 'stage')) || 0;
  for (const i of items) { i.ring.scale.setScalar(1 + Math.sin(clock * 4) * .12); i.ring.position.y = .02; }
  for (const r of [...rings]) { r.t += dt * 1.7; r.m.scale.setScalar(Math.max(.01, r.r * ease(r.t))); r.m.material.opacity = Math.max(0, .8 * (1 - r.t)); if (r.t > 1) { r.m.removeFromParent(); rings.splice(rings.indexOf(r), 1); } }
  if (stage) {
    split = near(split, stage.exit ? (stage.closing ? 0 : 1) : 1, dt * (calm ? 50 : 3.6)); if (stage.closing && split === 0) stage = null;
    else { stage.ch.frame(rect.stage.w / rect.stage.h); stage.ch.update(dt, stage.closing ? { x: 0, y: -1, down: false } : ptr); if (stage.ch.done && phase === 'stage') opened(); }
  }
  near0 = reachable();
}
function layout() {
  const w = innerWidth, h = innerHeight, tall = h > w * 1.05, k = stage ? ease(split) : 0, m = rect.main, s = rect.stage;
  if (stage && !stage.exit) { Object.assign(m, { x: 0, y: 0, w, h }); Object.assign(s, { x: 0, y: 0, w, h }); }
  else if (tall) { const c = Math.round(h * (1 - k * .5)); Object.assign(m, { x: 0, y: 0, w, h: c }); Object.assign(s, { x: 0, y: c, w, h: Math.max(1, Math.round(h * .5)) }); }
  else { const c = Math.round(w * (1 - k * .5)); Object.assign(m, { x: 0, y: 0, w: c, h }); Object.assign(s, { x: c, y: 0, w: Math.max(1, Math.round(w * .5)), h }); }
  const g = $('#gutter'), on = stage?.exit && k > 0; g.style.display = on ? 'block' : 'none'; g.classList.toggle('flat', tall); if (on) { g.style.left = tall ? '0' : s.x - 8 + 'px'; g.style.top = tall ? s.y - 8 + 'px' : '0'; }
}
function screen(v) { v.project(cam); const m = rect.main; return [m.x + (v.x + 1) / 2 * m.w, m.y + (1 - v.y) / 2 * m.h]; }
let blip = 0;
function paper(dt) {
  const m = rect.main, s = rect.stage, st = document.documentElement.style;
  for (const b of [...bubs]) {
    b.ttl -= dt; if (b.ttl <= 0) { b.kill(); continue; }
    if (b.n < b.total) { const was = b.n | 0; b.n = Math.min(b.total, b.n + dt * 34); for (let i = was; i < (b.n | 0); i++) b.el.children[i].style.opacity = 1; if ((blip -= dt) < 0) { blip = .075; A.play('talk', { who: b.who, far: b.far, loud: b.loud }); } }
    else if (b.who && waiting?.b === b && !b.go) { b.go = true; b.el.insertAdjacentHTML('beforeend', '<span class="go">Space</span>'); }
    const [x, y] = screen(b.at()), hide = (stage && !stage.exit && phase === 'stage') || (b.optional && (x < m.x || x > m.x + m.w || y < m.y || y > m.y + m.h)); b.el.style.visibility = hide ? 'hidden' : ''; const L = clamp(x - b.w / 2, m.x + 10, Math.max(m.x + 10, m.x + m.w - b.w - 10)), top = clamp(y - b.h - 16, m.y + 10, m.y + m.h - b.h - 40); b.el.style.transform = `translate(${Math.round(L)}px,${Math.round(top)}px)`; b.el.style.setProperty('--tail', clamp(x - L, 24, b.w - 24) + 'px');
  }
  const p = near0 && !waiting ? `<b>E</b>${near0.text}` : ''; if (paper.p !== p) $('#prompt').innerHTML = paper.p = p; if (p) { const [x, y] = screen(pv.set(greg.x, 0, greg.z)), half = $('#prompt').offsetWidth / 2 + 10; st.setProperty('--px', clamp(x, m.x + half, m.x + m.w - half) + 'px'); st.setProperty('--py', Math.min(y + (inHouse ? 62 : 46), m.y + m.h - 60) + 'px'); } else st.setProperty('--px', m.x + m.w / 2 + 'px');
  const h = stage && phase === 'stage' && !stage.ch.won ? stage.ch.hint || '' : ''; if (paper.h !== h) $('#hint').textContent = paper.h = h; $('#hint').classList.toggle('bad', !!stage && stage.ch.hintT > 0); st.setProperty('--hx', s.x + s.w / 2 + 'px'); st.setProperty('--hy', s.y + s.h - 22 + 'px'); st.setProperty('--hw', s.w - 40 + 'px');
  $('#flash').style.opacity = flash; document.body.classList.toggle('scene', phase === 'script');
}
function draw(dt) {
  const h = innerHeight, m = rect.main, s = rect.stage, put = r => { gl.setViewport(r.x, h - r.y - r.h, r.w, r.h); gl.setScissor(r.x, h - r.y - r.h, r.w, r.h); setLine(r.w, r.h, clamp(h / 480, 1.1, 2.4)); };
  if (!(stage && !stage.exit && !stage.closing)) { house.flatten(flat); shoot(dt, m.w / m.h); put(m); gl.render(scene, cam); }
  if (stage && split > .001) { put(s); gl.render(stage.ch.scene, stage.ch.cam); }
}
function size() { gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', size); size();
let last = 0;
function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; tickAll(paused ? 0 : dt, dt); requestAnimationFrame(loop); }
function tickAll(dt, real = dt) { if (dt) frame(dt); layout(); draw(dt || .0001); if (dt) paper(dt); A.tick(paused || shown ? 0 : danger); }
ticket(0, 0); menu(); requestAnimationFrame(loop);
// for poking at it from the console
window.greggy = { greg, house, family, exits: () => exits, items: () => items, bag: () => bag, stage: () => stage, phase: () => phase, tickAll, step: frame, openStage, ptr, goHouse: () => { setBedroom(); goHouse(false); }, intro, use, stepAway, rect, near: () => near0?.text, cam };
