/* Escape from Notjub: input, the panels on screen, and the loop. Rules: sim.js. Drawing: view.js. */
import { Game, PEOPLE, STEP, CALL_TIME, UNLOCK_TIME, SEARCH_TIME } from './sim.js';
import { W, H, ROOMS, WALLS, PHONES, FURNITURE, MONITORS, at } from './map.js';
import * as A from './audio.js';
import { paintFaces } from './faces.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const over = $('#over'), ox = over.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let view, PCOL, faces = [], g, mode = 'menu', sel = 0, acc = 0, last = 0, clock = 0;
let rings = [], steps = [], says = [], runMode = false, toastT = 0, quietT = 0, hudT = 0, endT = 0, hint = 0;
const best = () => { try { return JSON.parse(localStorage.getItem('notjub.best')) || {}; } catch { return {}; } };
const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');

/* ---------- menu ---------- */
function show(name) { $('#menu').classList.toggle('deep', !!name && name !== 'main'); $('#menu').hidden = !name; for (const s of $$('#menu section')) s.hidden = s.dataset.s !== name; if (name) $(`#menu [data-s="${name}"] .first`)?.focus({ preventScroll: true }); }
function labels() { const b = best().normal; $('#best').textContent = b === undefined ? '' : b === 9 ? 'You once brought all nine home.' : `The most you have brought home: ${b} of 9.`; $$('[data-m=sound]').forEach(o => o.textContent = A.isOn() ? 'Sound on' : 'Sound off'); }
$('#menu').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; A.start(); A.play('ui');
  const m = b.dataset.m; if (m === 'play') begin(); else if (m === 'how' || m === 'main') show(m); else if (m === 'sound') { A.setOn(!A.isOn()); labels(); } else if (m === 'resume') pause(false); else if (m === 'quit') toMenu();
});
function toMenu() { mode = 'menu'; document.body.classList.add('in-menu'); $('#big').hidden = true; newGame(); view.focus(17, 16, 30); labels(); show('main'); }
function newGame() { g = new Game(); view.setGame(g); rings = []; steps = []; says = []; acc = 0; endT = 0; quietT = 0; hint = 0; keys.clear(); }
function begin() {
  newGame(); mode = 'play'; runMode = false; document.body.classList.remove('in-menu'); show(null); $('#big').hidden = true; select(0, true); view.th = innerWidth < 700 ? 17 : 19;
  $('#toast').classList.remove('show'); toastT = 0; roster(); hud(); toast('Shots in the lobby. Then nothing. Someone has to find a way out.', '', 7); A.play('far'); document.activeElement?.blur();
}
function pause(v) { if (v && mode === 'play') { mode = 'pause'; keys.clear(); drag = null; touches.clear(); labels(); show('pause'); } else if (!v && mode === 'pause') { mode = 'play'; show(null); last = performance.now(); document.activeElement?.blur(); } }
addEventListener('blur', () => { keys.clear(); if (!window.__test) pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));

/* ---------- choosing and moving people ---------- */
const keys = new Set();
const me = () => g.people[sel], alive = p => p && p.state === 'in';
function select(i, look) { if (!alive(g.people[i])) return; if (me() && i !== sel) me().input = null; sel = i; if (look) view.focus(g.people[i].x, g.people[i].z); hud(); }
function next(d = 1) { for (let k = 1; k <= 9; k++) { const i = (sel + d * k + 90) % 9; if (alive(g.people[i])) return select(i, true); } }
function act(a) {
  const p = me(); if (mode !== 'play' || !alive(p)) return;
  if (a === 'shout') { if (!g.shout(sel)) 0; } else if (a === 'crouch') g.setCrouch(sel, !p.crouch); else if (a === 'stop') g.stop(sel);
  else if (a === 'run') { runMode = !runMode; if (p.path.length) { p.running = runMode; if (runMode) p.crouch = false; } } else if (a === 'pause') return pause(true); else if (a === 'use') { if (p.act) g.stop(sel); else if (!g.use(sel) && !g.usable(p)) toast('Nothing here to open or use.', '', 1.5); }
  hud();
}
$('#acts').onclick = e => { const b = e.target.closest('button'); if (b) { act(b.dataset.a); b.blur(); } };
$('#roster').onclick = e => { const b = e.target.closest('button'); if (b && mode === 'play') { select(+b.dataset.i, true); b.blur(); } };
$('#mini').onclick = () => bigMap(true); $('#big').onclick = () => bigMap(false);
function bigMap(v) { if (v && !g.hasMap) return toast('Nobody has found the building plan yet.', '', 2); $('#big').hidden = !v; if (v) drawMap($('#big canvas'), true); }

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'pause' && e.code === 'Escape') return pause(false); if (mode !== 'play') return;
  const c = e.code; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
  if (e.repeat) return; keys.add(c); const n = /^(?:Digit|Numpad)([1-9])$/.exec(c);
  if (n) select(n[1] - 1, true); else if (c === 'Tab') next(e.shiftKey ? -1 : 1); else if (c === 'KeyF') act('shout'); else if (c === 'KeyC') act('crouch'); else if (c === 'KeyX') act('stop'); else if (c === 'KeyE') act('use'); else if (c === 'KeyM') bigMap($('#big').hidden); else if (c === 'Space') view.focus(me().x, me().z); else if (c === 'Escape') $('#big').hidden ? pause(true) : bigMap(false);
});
addEventListener('keyup', e => keys.delete(e.code));

const gl = $('#gl'), touches = new Map(); let drag = null, pinch = 0, lastTap = { t: 0, x: 0, y: 0 };
gl.addEventListener('contextmenu', e => e.preventDefault());
gl.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'play') zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * .0016), e.clientX, e.clientY); }, { passive: false });
function zoom(k, x, y) {                                            // towards the pointer
  const a = view.toGround(x, y), h0 = view.th; view.th = Math.max(7, Math.min(74, view.th * k)); const f = 1 - view.th / h0; view.tx += (a.x - view.x) * f; view.tz += (a.z - view.z) * f;
}
gl.addEventListener('pointerdown', e => { if (mode !== 'play') return; try { gl.setPointerCapture(e.pointerId); } catch {} touches.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; drag = touches.size === 1 ? { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false } : null; });
gl.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && d) zoom(pinch / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
  if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (e.pointerType === 'touch' ? 12 : 6)) drag.moved = true;
  if (drag.moved) { const a = view.toGround(drag.x, drag.y), b = view.toGround(e.clientX, e.clientY); view.tx += a.x - b.x; view.tz += a.z - b.z; view.x += a.x - b.x; view.z += a.z - b.z; view.clampCam(); view.placeCam(); } drag.x = e.clientX; drag.y = e.clientY;
});
const lift = e => { const d = drag; touches.delete(e.pointerId); pinch = 0; drag = null; if (d && !d.moved && d.b === 0 && e.type === 'pointerup' && mode === 'play') tap(e.clientX, e.clientY, e.shiftKey, e.pointerType === 'touch'); };
gl.addEventListener('pointerup', lift); gl.addEventListener('pointercancel', lift);
function tap(x, y, shift, touch) {
  const t = performance.now(), twice = t - lastTap.t < 340 && Math.hypot(x - lastTap.x, y - lastTap.y) < 24, near = (wx, wy, wz) => { const s = view.toScreen(wx, wy, wz); return Math.hypot(s[0] - x, s[1] - y); };
  lastTap = { t: twice ? 0 : t, x, y, sel: twice ? null : sel };
  let hit = -1, hd = touch ? 34 : Math.max(18, 420 / view.h); g.people.forEach((p, i) => { if (!alive(p)) return; const d = near(p.x, .9, p.z); if (d < hd) { hd = d; hit = i; } });
  if (hit >= 0 && hit !== sel) { lastTap.t = 0; select(hit); A.play('ui'); return; }
  const p = me(); if (!alive(p)) return; const run = shift || runMode || twice;
  let use = null, ud = touch ? 36 : 28; for (const q of g.phones) { const d = near(q.x, .8, q.z); if (d < ud) { ud = d; use = q; } } for (const q of g.exits) { const d = Math.min(near(q.x, 0, q.z), near(q.x + q.out[0], 0, q.z + q.out[1])); if (d < ud + 10) { ud = d; use = q; } }
  if (!use) for (const q of g.boxes) if (!q.done) { const d = near(q.x, q.y, q.z); if (d < Math.max(16, 420 / view.h)) { const e = d + 0; if (e < ud) { ud = e; use = q; } } }
  A.play('order'); if (use) { rings.push({ x: use.x, z: use.z, r: .9, t: 0, c: '220,214,200', life: .5 }); return g.goUse(sel, use, run); }
  const a = view.toGround(x, y); if (a.x < -1 || a.z < -1 || a.x > W + 1 || a.z > H + 1) return;
  g.moveTo(sel, a.x, a.z, run); const q = p.path.at(-1); if (q) rings.push({ x: q.x, z: q.z, r: .5, t: 0, c: '220,214,200', life: .45 });
}

/* ---------- what just happened ---------- */
function toast(t, c = '', s = 3.2) { const o = $('#toast'); o.textContent = t; o.className = 'show ' + c; toastT = s; }
function react(e) {
  const p = e.p, f = p && [0, 2, 4, 6, 8].includes(p.id), here = (k, o) => A.play(k, p.x, p.z, { f, ...o });
  switch (e.type) {
    case 'noise': rings.push({ x: e.x, z: e.z, r: Math.min(e.r, 26), t: 0, c: '200,200,190', life: e.kind === 'run' ? .6 : 1.3, a: e.kind === 'run' || e.kind === 'drawer' ? .14 : .32 }); if (e.kind === 'phone') { const c = g.caller; if (c) A.play('call', e.x, e.z, { f: [0, 2, 4, 6, 8].includes(c.id) }); } if (e.kind === 'chain') A.play('chain', e.x, e.z); break;
    case 'step': here('step', { run: e.run }); break;
    case 'kstep': { const d = Math.min(...g.inside.map(q => Math.hypot(q.x - e.x, q.z - e.z))); A.play('kstep', e.x, e.z, { run: e.run }); if (!g.killerSeen && d < (e.run ? 17 : 11)) steps.push({ x: e.x + (Math.random() - .5) * 1.2, z: e.z + (Math.random() - .5) * 1.2, t: 0 }); break; }
    case 'shot': view.shot(e); A.play('shot', e.x, e.z); break;
    case 'reload': A.play('reload', g.killer.x, g.killer.z); if (g.killerSeen) toast('He is reloading. Go.', '', 2); break;
    case 'shout': here('shout'); view.people[p.id].shout = 1; says.push({ p, text: 'Over here!', t: 1.8 }); break;
    case 'say': says = says.filter(s => s.p !== p); says.push({ p, text: e.text, t: 3 }); break;
    case 'winded': says.push({ p, text: 'I can\'t... breathe', t: 1.6 }); break;
    case 'spotted': A.play('spotted'); toast(`He has seen ${p.name}.`, 'bad', 2.2); break;
    case 'hurt': here('hurt'); view.blood(p.x, p.z); toast(`${p.name} has been shot. They won't survive another.`, 'bad'); break;
    case 'dead': here('dead'); view.blood(p.x, p.z, true, p.dir); toast(`${p.name} is dead.` + (g.items.some(i => i.type === 'key' && i.dropped) ? ' The key fell beside the body.' : ''), 'bad', 4); if (p.id === sel) setTimeout(() => mode === 'play' && !alive(me()) && next(), 900); break;
    case 'door': A.play('door', e.x, e.z, { open: e.open }); break;
    case 'sight': break;
    case 'drawer': A.play('drawer', e.x, e.z); break;
    case 'found': says.push({ p, text: e.text, t: 2 }); break;
    case 'note': A.play('paper'); toast(e.text, '', 7); break;
    case 'heal': says.push({ p, text: 'It\'ll hold.', t: 2 }); toast(`${p.name} has dressed the wound.`, '', 2.5); break;
    case 'map': A.play('map'); toast(`${p.name} found the building plan. Every exit is chained. The key is in Security.`, '', 7); break;
    case 'key': A.play('key'); toast(`${p.name} has the key.`, '', 4); break;
    case 'callstart': toast(`${p.name} is on the phone. He can hear every word.`, '', 4); break;
    case 'callstop': if (g.police === null) toast('The line is dead.', 'bad'); break;
    case 'police': A.play('police'); toast('Police are on the way. He heard it too. Two minutes.', 'bad', 6); break;
    case 'policeclock': A.play('tick'); toast(e.left === 60 ? 'One minute.' : `${e.left} seconds.`, '', 2.5); break;
    case 'unlock': A.play('unlock', e.door.x, e.door.z); toast(`${e.door.name} is open. Get them out.`, '', 5); break;
    case 'out': A.play('out'); toast(`${p.name} is out.`, '', 2); if (p.id === sel) next(); break;
    case 'over': endT = 2.6; A.play(e.saved ? 'win' : 'lose'); break;
  }
}
function finish() {
  const n = g.saved, o = g.over; mode = 'end'; document.body.classList.add('in-menu'); $('#big').hidden = true; const b = best(); if (!(b.normal >= n)) { b.normal = n; localStorage.setItem('notjub.best', JSON.stringify(b)); }
  $('#endtitle').textContent = n === 9 ? 'All nine came home' : n > 1 ? `${n} of nine came home` : n ? 'One came home' : 'No one came home';
  const m = Math.floor(o.time / 60), s = Math.floor(o.time % 60);
  $('#endtext').textContent = (o.how === 'police' ? 'The police came through the front doors.' : n ? 'They are standing in the car park, in the cold, counting each other.' : 'By the time anyone came, the building was quiet.') + ` It lasted ${m ? `${m} min ` : ''}${s} s.`;
  $('#endlist').innerHTML = g.people.map((p, i) => `<figure class="${p.state}"><img src="${faces[i]}" alt=""><figcaption>${p.name}<span>${p.state === 'dead' ? 'Killed' : p.by === 'police' ? 'Rescued' : 'Escaped'}</span></figcaption></figure>`).join(''); show('end');
}

/* ---------- panels ---------- */
function roster() { $('#roster').innerHTML = PEOPLE.map((p, i) => `<button data-i="${i}" title="${p.name}, ${p.job.toLowerCase()}. ${esc(p.note)}."><figure><img src="${faces[i]}" alt=""></figure><b>${i + 1} ${p.name}</b><small></small></button>`).join(''); }
const setT = (o, t) => { if (o.textContent !== t) o.textContent = t; };
let goalsHtml = '', promptText = '';
function hud() {
  const p = me(); $$('#roster button').forEach((b, i) => { const q = g.people[i], d = q.inView && q.seen > .3; b.className = [i === sel && alive(q) && 'sel', q.state !== 'in' && q.state, alive(q) && q.hp < 2 && 'hurt', alive(q) && d && 'danger'].filter(Boolean).join(' '); setT(b.querySelector('small'), q.state === 'dead' ? 'Dead' : q.state === 'out' ? 'Out' : d ? 'Seen' : q.act?.type === 'call' ? 'On the phone' : q.act?.type === 'search' ? 'Searching' : q.act ? 'Unlocking' : q.hp < 2 ? 'Wounded' : q.key ? 'Has the key' : q.path.length ? 'Moving' : q.crouch ? 'Crouched' : ''); b.style.setProperty('--sta', q.state === 'in' ? q.sta.toFixed(2) : 0); });
  $('#acts [data-a=run]').classList.toggle('on', runMode); $('#acts [data-a=crouch]').classList.toggle('on', !!p?.crouch);
  const u = alive(p) && !p.act && !p.moving && g.usable(p), t = !alive(p) ? '' : p.act ? (p.act.type === 'call' ? 'Hang up' : 'Stop') : !u ? '' : u.kind === 'box' ? `Search the ${u.name}` : u.kind === 'exit' ? (p.key ? 'Unlock the exit' : 'Try the door') : 'Call the police'; if (t !== promptText) { promptText = t; $('#prompt').innerHTML = t && `<b>E</b>${t}`; }
  const open = g.exits.find(e => !e.locked), key = g.people.find(q => q.key && q.state === 'in'), dead = g.people.filter(q => q.state === 'dead').length;
  const goal = !g.hasMap ? 'Search the building for a floor plan.' : open ? `${open.name} is open. Get them out.` : key ? `${key.name} has the key. Unlock an exit.` : g.keyTaken ? 'The key is on the floor. Pick it up.' : 'Search the security room for the key.';
  const L = []; if (hint && !g.hasMap) L.push(hint); if (g.hasMap && g.police === null) L.push(g.callT > 0 ? `Call to the police: ${Math.round(g.callT / CALL_TIME * 100)}%` : 'Or reach a phone and call the police.'); if (g.police !== null) L.push('Or stay alive until the police arrive.'); if (g.saved || dead) L.push([g.saved && `${g.saved} out`, dead && `${dead} dead`].filter(Boolean).join(', '));
  const h = goal + L.join(); if (h !== goalsHtml) { goalsHtml = h; $('#goal').textContent = goal; $('#goals ul').innerHTML = L.map(x => `<li>${esc(x)}</li>`).join(''); }
  $('#clock').hidden = g.police === null; if (g.police !== null) { const s = Math.max(0, Math.ceil(g.police)); setT($('#clock b'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }
  $('#mini').hidden = !g.hasMap; if (g.hasMap) drawMap($('#mini canvas'), false); if (!$('#big').hidden) drawMap($('#big canvas'), true);
}
function drawMap(c, big) {
  const x = c.getContext('2d'), k = Math.min((c.width - 24) / W, (c.height - 24) / H), px = v => v * k + (c.width - W * k) / 2, pz = v => v * k + (c.height - H * k) / 2, f = big ? 1 : .62; x.clearRect(0, 0, c.width, c.height); if (!g.hasMap) return;
  if (big) { x.fillStyle = '#b3aa94'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = .1; for (let i = 0; i < 60; i++) { const sx = i * 397 % c.width, sy = i * 211 % c.height, sr = 40 + i * 53 % 190, q = x.createRadialGradient(sx, sy, 0, sx, sy, sr), t = i % 2 ? '91,74,46' : '233,224,202'; q.addColorStop(0, `rgba(${t},1)`); q.addColorStop(1, `rgba(${t},0)`); x.globalAlpha = .2; x.fillStyle = q; x.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); } x.globalAlpha = .28; x.fillStyle = '#4c4231'; for (const q of [.333, .666]) x.fillRect(c.width * q, 0, 2, c.height); x.fillRect(0, c.height / 2, c.width, 2); x.globalAlpha = 1; } else { x.fillStyle = 'rgba(8,9,9,.6)'; x.fillRect(px(0), pz(0), W * k, H * k); }
  const ink = big ? '#2a261f' : '#a9a598'; for (const r of ROOMS) if (r.id === 'security') { x.fillStyle = big ? 'rgba(110,30,20,.18)' : 'rgba(190,170,120,.22)'; x.fillRect(px(r.x), pz(r.z), r.w * k, r.h * k); }
  if (big) { x.fillStyle = '#2a261f24'; for (const q of FURNITURE) if (q.h) { const w = q.r % 2 ? q.d : q.w, d = q.r % 2 ? q.w : q.d; x.fillRect(px(q.x - w / 2), pz(q.z - d / 2), w * k, d * k); } }
  x.strokeStyle = ink; x.lineWidth = big ? 3 : 2; for (const w of WALLS) { x.globalAlpha = w.win ? .4 : 1; x.beginPath(); w.dir === 'h' ? (x.moveTo(px(w.a), pz(w.k)), x.lineTo(px(w.b), pz(w.k))) : (x.moveTo(px(w.k), pz(w.a)), x.lineTo(px(w.k), pz(w.b))); x.stroke(); } x.globalAlpha = 1; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (big) { x.fillStyle = ink; x.font = '600 20px Cond, sans-serif'; for (const r of ROOMS) if (r.name) x.fillText(r.name, px(r.x + r.w / 2), pz(r.z + r.h * .72)); }
  for (const e of g.exits) { x.fillStyle = e.locked ? '#a5372a' : big ? '#2f5a3c' : '#9cc4a4'; const w = e.dir === 'h' ? e.w * k : 9 * f + 3, h = e.dir === 'h' ? 9 * f + 3 : e.w * k; x.fillRect(px(e.x) - w / 2, pz(e.z) - h / 2, w, h); if (big) { x.font = '600 18px Cond, sans-serif'; x.fillText(e.locked ? 'Exit, chained' : 'Exit, open', Math.max(68, Math.min(c.width - 68, px(e.x))), pz(e.z) + (e.dir === 'h' ? -16 : 38)); } }
  const mark = (q, t, col) => { x.fillStyle = col; x.beginPath(); x.arc(px(q.x), pz(q.z), 14 * f, 0, 7); x.fill(); x.fillStyle = big ? '#d8cfb9' : '#0c0d0d'; x.font = `600 ${20 * f}px Cond, sans-serif`; x.fillText(t, px(q.x), pz(q.z) + 1); }; for (const q of PHONES) mark(q, 'P', ink); if (!g.keyTaken) mark({ x: 44.5, z: 17 }, 'K', ink); if (big) mark(MONITORS, 'M', ink);
  g.people.forEach((p, i) => { if (p.state !== 'in') return; x.fillStyle = PCOL[i]; x.beginPath(); x.arc(px(p.x), pz(p.z), (i === sel ? 9 : 7) * (big ? 1.2 : .9), 0, 7); x.fill(); if (i === sel) { x.strokeStyle = big ? '#1a1712' : '#fff'; x.lineWidth = 2.5; x.stroke(); } });
  if (g.killerSeen) { const q = g.killer; x.fillStyle = '#a81f12'; x.save(); x.translate(px(q.x), pz(q.z)); x.rotate(-q.dir); x.beginPath(); x.moveTo(0, 16 * (big ? 1.2 : 1)); x.lineTo(-11, -9); x.lineTo(11, -9); x.fill(); x.restore(); }
}

/* ---------- marks over the picture ---------- */
let od = 0, ow = 0, oh = 0;
function overlay(dt) {
  const d = Math.min(devicePixelRatio || 1, 2); if (d !== od || innerWidth !== ow || innerHeight !== oh) { od = d; ow = innerWidth; oh = innerHeight; over.width = ow * d; over.height = oh * d; } ox.setTransform(d, 0, 0, d, 0, 0); ox.clearRect(0, 0, ow, oh); if (mode === 'menu') return;
  const S = (x, y, z) => view.toScreen(x, y, z), ell = (x, z, r) => { ox.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, s = S(x + Math.sin(a) * r, .05, z + Math.cos(a) * r); i ? ox.lineTo(s[0], s[1]) : ox.moveTo(s[0], s[1]); } };
  const text = (t, x, y, c = '#dcd8ce', s = 14, w = 500) => { ox.font = `${w} ${s}px Hanken, sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.lineWidth = 3; ox.lineJoin = 'round'; ox.strokeStyle = 'rgba(3,4,5,.6)'; ox.strokeText(t, x, y); ox.fillStyle = c; ox.fillText(t, x, y); };
  for (const r of rings) { r.t += dt; const k = r.t / r.life; if (k >= 1) continue; ell(r.x, r.z, r.r * (1 - (1 - k) ** 2)); ox.strokeStyle = `rgba(${r.c},${(1 - k) * (r.a || .9)})`; ox.lineWidth = 1.2; ox.stroke(); } rings = rings.filter(r => r.t < r.life);
  for (const s of steps) { s.t += dt; const k = s.t / 1.8; if (k >= 1) continue; const q = S(s.x, .1, s.z); ox.strokeStyle = `rgba(190,50,36,${(1 - k) * .9})`; ox.lineWidth = 1.5; for (const m of [6, 12]) { ox.beginPath(); ox.arc(q[0], q[1], m + k * 9, 0, 7); ox.stroke(); } } steps = steps.filter(s => s.t < 1.8);
  const zoomed = view.h < 46;
  g.people.forEach((p, i) => {
    if (p.state !== 'in') return; const s = S(p.x, 1.9, p.z), y = s[1] - 13;
    if (p.path.length && i === sel) { ox.beginPath(); let a = S(p.x, .05, p.z); ox.moveTo(a[0], a[1]); for (const q of p.path) { a = S(q.x, .05, q.z); ox.lineTo(a[0], a[1]); } ox.setLineDash([2, 7]); ox.strokeStyle = 'rgba(220,216,206,.4)'; ox.lineWidth = 1.5; ox.stroke(); ox.setLineDash([]); ox.beginPath(); ox.arc(a[0], a[1], 2.5, 0, 7); ox.fillStyle = 'rgba(220,216,206,.7)'; ox.fill(); }
    if (i === sel) text(p.name, s[0], y); else if (zoomed) text(`${i + 1} ${p.name}`, s[0], y, 'rgba(190,188,178,.75)', 12); else text(i + 1, s[0], s[1], '#cfcbbf', 13);
    const pr = p.act?.type === 'call' ? g.callT / CALL_TIME : p.act?.type === 'unlock' ? p.act.door.progress / UNLOCK_TIME : p.act?.type === 'search' ? p.act.box.progress / SEARCH_TIME : 0; if (pr) { ox.fillStyle = 'rgba(0,0,0,.6)'; ox.fillRect(s[0] - 21, y - 17, 42, 4); ox.fillStyle = '#dcd8ce'; ox.fillRect(s[0] - 20, y - 16, 40 * pr, 2); }
    if (p.inView && p.seen > .1) { ox.fillStyle = `rgba(184,57,44,${.5 + Math.min(1, p.seen) * .5})`; ox.fillRect(s[0] - 14 * Math.min(1, p.seen), y - 24, 28 * Math.min(1, p.seen), 2.5); }
  });
  for (const s of says) { s.t -= dt; if (s.t > 0 && s.p.state === 'in') { const q = S(s.p.x, 1.9, s.p.z); text(s.text, Math.max(110, Math.min(ow - 110, q[0])), q[1] - 34, '#dcd8ce', 15); } } says = says.filter(s => s.t > 0);
  if (g.hasMap) {
    const chip = (x, y, z, t, c = '#dcd8ce') => { const s = S(x, y, z); if (s[0] < -60 || s[0] > ow + 60 || s[1] < -30 || s[1] > oh + 30) return; ox.strokeStyle = 'rgba(220,216,206,.5)'; ox.lineWidth = 1; ox.beginPath(); ox.moveTo(s[0], s[1] - 4); ox.lineTo(s[0], s[1] - 20); ox.stroke(); text(t, s[0], s[1] - 29, c, 13); };
    for (const e of g.exits) chip(e.x, 1.4, e.z, e.locked ? 'Exit, chained' : 'Exit, open', e.locked ? '#d08477' : '#a9cbb0'); if (g.police === null) for (const q of g.phones) chip(q.x, .9, q.z, 'Phone');
 if (view.h < 60) for (const r of ROOMS) if (r.name) { const s = S(r.x + r.w / 2, 0, r.z + r.h * .62); ox.globalAlpha = .32; text(r.name, s[0], s[1], '#dcd8ce', 13); ox.globalAlpha = 1; }
  }
  for (const it of g.items) { const s = S(it.x, it.y, it.z); text('Key', s[0], s[1] - 18, '#e8dfc6', 14); }
  const m = me(); if (mode === 'play' && alive(m) && !m.act) for (const b of g.boxes) if (!b.done) { const d = Math.hypot(b.x - m.x, b.z - m.z); if (d < 4 && g.vis[at(b.x + b.dx * .5, b.z + b.dz * .5)]) { const s = S(b.x + b.dx * .1, b.y + .3, b.z + b.dz * .1); ox.beginPath(); ox.arc(s[0], s[1], 2.6, 0, 7); ox.fillStyle = `rgba(232,226,208,${.85 * (1 - d / 4.6)})`; ox.fill(); } }      // unopened drawers nearby
  if (g.killerSeen) { const s = S(g.killer.x, 2, g.killer.z); if (g.killer.reload > 0) text('Reloading', s[0], s[1] - 14, '#d08477', 13); if (view.h > 40) { ox.beginPath(); ox.arc(s[0], s[1], 6, 0, 7); ox.fillStyle = '#b8392c'; ox.fill(); } }
  else if (g.lastSeen && g.time - g.lastSeen.t < 8) { const s = S(g.lastSeen.x, .1, g.lastSeen.z), a = 1 - (g.time - g.lastSeen.t) / 8; ox.globalAlpha = a; text('last seen', s[0], s[1] + 15, '#b9756a', 12); ox.beginPath(); ox.arc(s[0], s[1], 5, 0, 7); ox.strokeStyle = '#b8392c'; ox.lineWidth = 1.5; ox.stroke(); ox.globalAlpha = 1; }
}

/* ---------- the loop ---------- */
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last; last = t; const dt = Math.min(.1, Math.max(0, ms / 1000)); clock += dt; if (mode === 'pause') return;
  if (mode === 'play') {
    const p = me(), k = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0); if (alive(p)) { const x = k('KeyD', 'KeyA'), z = k('KeyS', 'KeyW'); p.input = x || z ? { x, z, run: runMode || keys.has('ShiftLeft') || keys.has('ShiftRight') } : null; if (p.input) view.focus(p.x, p.z); }
    const s = dt * view.h * .7; view.tx += k('ArrowRight', 'ArrowLeft') * s; view.tz += k('ArrowDown', 'ArrowUp') * s;
    acc += dt; while (acc >= STEP) { acc -= STEP; g.step(); for (const e of g.events) react(e); g.events.length = 0; }
    if (!g.hasMap && !hint && g.time > 150) { const b = g.boxes.find(b => b.has === 'map'); hint = `Someone thinks it was kept in the ${ROOMS.find(r => r.id === b.room).name}.`; toast(hint, '', 6); }
    if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('show'); if ((hudT -= dt) <= 0) { hudT = .1; hud(); }
    if (g.over && (endT -= dt) <= 0) finish();
    view.tune(ms);
  } else if (!calm) { view.tx = 24 + Math.sin(clock * .05) * 12; view.tz = 16 + Math.cos(clock * .067) * 7; view.th = mode === 'end' ? 40 : 27; }
  const near = mode === 'play' && !g.over && g.inside.length ? Math.min(...g.inside.map(p => Math.hypot(p.x - g.killer.x, p.z - g.killer.z))) : 99, fear = Math.max(0, Math.min(1, 1.15 - near / 13)); $('#shade').style.setProperty('--fear', (mode === 'play' && g.killerSeen ? fear * .6 : fear * .25).toFixed(2));
  A.listen(view.x, view.z, view.h); A.mood(dt, fear, mode === 'play' ? g.police : null, mode !== 'play'); view.update(dt, mode === 'play' ? sel : -1); overlay(dt);
}
async function boot() {
  await new Promise(r => setTimeout(r, 30));
  try { const m = await import('./view.js'); PCOL = m.PCOL; const t0 = performance.now(); view = new m.View(gl); const t1 = performance.now(); faces = paintFaces(); view.times.build = t1 - t0 | 0; view.times.faces = performance.now() - t1 | 0; } catch (e) { console.error(e); $('#load p').textContent = 'This game needs WebGL 2, and it could not start here. Try an up-to-date Chrome, Edge or Firefox with graphics acceleration turned on.'; return; }
  const n = document.createElement('canvas'); n.width = n.height = 160; const q = n.getContext('2d'), d = q.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); $('#grain').style.backgroundImage = `url(${n.toDataURL()})`;
  toMenu(); view.warm(); view.x = view.tx; view.z = view.tz; view.h = view.th; view.size(); window.notjub = { get g() { return g; }, view, begin, select, get mode() { return mode; }, tap }; document.fonts?.load('600 16px Cond'); document.fonts?.load('500 14px Hanken');
  last = performance.now(); requestAnimationFrame(t => { last = t; frame(t); $('#load').classList.add('gone'); });
}
boot();
