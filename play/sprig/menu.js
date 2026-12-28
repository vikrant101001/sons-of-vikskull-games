/* The Sprig main menu: Play -> act -> mode, Settings, About. Sits over the live forest. */
(() => {
const menu = document.getElementById('menu');
const screens = [...menu.querySelectorAll('.screen')];
const trail = ['main'];
const focusables = el => [...el.querySelectorAll('button:not([disabled]), a[href]')];

function show(name, back) {
  const from = screens.find(s => !s.hidden), to = screens.find(s => s.dataset.screen === name);
  if (!to || from === to) return;
  from.classList.remove('on'); from.hidden = true;
  to.hidden = false; to.classList.toggle('from-left', !!back);
  requestAnimationFrame(() => to.classList.add('on'));
  if (!back) trail.push(name); else trail.pop();
  // the opening screen keeps the big title; the others shrink it
  menu.classList.toggle('deep', name !== 'main');
  (focusables(to)[0] || to).focus({ preventScroll: true });
}
const back = () => { if (trail.length > 1) show(trail[trail.length - 2], true); };

menu.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  window.SPRIG_AUDIO?.sfx('ui');
  if (b.dataset.go) show(b.dataset.go);
  else if (b.hasAttribute('data-back')) back();
  else if (b.dataset.start === 'journey') start();
  else if (b.dataset.set) toggle(b.dataset.set);
});

// arrow keys move between options; Escape goes back
addEventListener('keydown', e => {
  if (menu.hidden) return;
  const cur = screens.find(s => !s.hidden), items = focusables(cur), i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const n = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[n].focus();
  } else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); back(); }
});

/* ---------- settings, kept between visits ---------- */
const SETTINGS = {
  motion: { key: 'sprig.motion', on: 'reduced', off: 'full', def: false },
  tip: { key: 'sprig.tip', on: 'show', off: 'hide', def: true },
  clock: { key: 'sprig.clock', on: 'show', off: 'hide', def: true },
  music: { key: 'sprig.music', on: 'on', off: 'off', def: true },
  voice: { key: 'sprig.voice', on: 'on', off: 'off', def: true },
  sfx: { key: 'sprig.sfx', on: 'on', off: 'off', def: true }
};
const isOn = k => { const s = SETTINGS[k], v = localStorage.getItem(s.key); return v == null ? s.def : v === s.on; };
function apply() {
  for (const k in SETTINGS) {
    const b = menu.querySelector(`[data-set="${k}"]`);
    b.setAttribute('aria-checked', isOn(k));
  }
  document.body.classList.toggle('no-tip', !isOn('tip'));
  document.body.classList.toggle('no-clock', !isOn('clock'));
  document.body.classList.toggle('calm', isOn('motion'));
  const au = window.SPRIG_AUDIO;
  if (au) { au.setMusic(isOn('music')); au.setVoice(isOn('voice')); au.setSfx(isOn('sfx')); }
}
function toggle(k) { const s = SETTINGS[k]; localStorage.setItem(s.key, isOn(k) ? s.off : s.on); apply(); }
apply();

/* ---------- starting the journey ---------- */
function start() {
  menu.classList.add('out');
  document.body.classList.remove('in-menu');
  setTimeout(() => { menu.hidden = true; }, 700);
  window.sprig.startJourney();
}
document.getElementById('to-menu').addEventListener('click', () => location.reload());

menu.querySelector('.screen.on button').focus({ preventScroll: true });
})();
