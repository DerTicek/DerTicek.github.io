import { lightsLink, flick } from './lights.js';
import { WORDMARK } from './marks.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FILM = '../assets/film/';
document.querySelectorAll('[data-wordmark]').forEach(el => el.insertAdjacentHTML('beforeend', WORDMARK));
let seed = 3; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---- the tower: its floors switch on from the street up ------------------------------ */
const floorsEl = document.querySelector('.tower .floors');
const tfls = [];
for (let f = 0; f < 6; f++) {
  const row = document.createElement('div'); row.className = 'tfl';
  for (let k = 0; k < 6; k++) row.appendChild(document.createElement('i'));
  floorsEl.appendChild(row); tfls.push(row);
}
const towerWins = tfls.slice().reverse().flatMap((row, f) => [...row.children].map(i => ({ i, f })));
towerWins.forEach(({ i, f }) => { if (rand() < .68) { i.style.setProperty('--d', (REDUCED ? 0 : .25 + f * .16 + rand() * .22).toFixed(2) + 's'); i.classList.add('on'); } });

/* ---- tokenomics: twenty floors, 5% each ------------------------------------------------ */
const GROUPS = [['tbp', 11], ['liq', 2], ['stk', 2], ['rwd', 5]]; // top to bottom
const bFloors = document.querySelector('.b-floors');
const building = document.querySelector('.building');
const legend = document.querySelector('.tk-legend');
const floors = [];
for (const [g, n] of GROUPS) for (let k = 0; k < n; k++) {
  const row = document.createElement('div'); row.className = 'bf'; row.dataset.g = g;
  for (let w = 0; w < 7; w++) row.appendChild(document.createElement('i'));
  bFloors.appendChild(row); floors.push(row);
}
let lit = false;
function lightBuilding() {
  if (lit) return; lit = true;
  // from the ground up: rewards, staking, liquidity. The unpublished floors stay dark.
  const order = floors.slice().reverse().filter(f => f.dataset.g !== 'tbp');
  order.forEach((row, n) => {
    [...row.children].forEach(i => i.style.setProperty('--d', (REDUCED ? 0 : n * .14 + rand() * .2).toFixed(2) + 's'));
    row.classList.add('lit');
  });
}
new IntersectionObserver(([e]) => { if (e.isIntersecting) lightBuilding(); }, { threshold: .35 }).observe(building);
const focus = (g) => {
  building.classList.toggle('focus', !!g); legend.classList.toggle('focus', !!g);
  floors.forEach(f => f.classList.toggle('hl', f.dataset.g === g));
  legend.querySelectorAll('li').forEach(li => li.classList.toggle('hl', li.dataset.g === g));
};
legend.querySelectorAll('li').forEach(li => { li.addEventListener('pointerenter', () => focus(li.dataset.g)); li.addEventListener('pointerleave', () => focus(null)); });
floors.forEach(f => { f.addEventListener('pointerenter', () => focus(f.dataset.g)); f.addEventListener('pointerleave', () => focus(null)); });

/* ---- utility tabs ------------------------------------------------------------------------- */
const tabs = [...document.querySelectorAll('.u-tabs [role=tab]')];
const vid = document.querySelector('.u-vid');
function select(tab, focusIt) {
  tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
  if (focusIt) tab.focus();
  const id = tab.dataset.v;
  vid.classList.add('swap');
  setTimeout(() => {
    vid.src = FILM + 'loops/' + id + '.mp4'; vid.poster = FILM + 'posters/' + id + '.jpg';
    if (!REDUCED && vidOn) vid.play().catch(() => {});
    vid.classList.remove('swap');
  }, 180);
  flick(document.querySelector('#' + tab.getAttribute('aria-controls') + ' h3'));
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', e => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
  });
});

/* ---- videos: play only in view ------------------------------------------------------------ */
let vidOn = false;
const io = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (v === vid) vidOn = e.isIntersecting;
  if (e.isIntersecting) { if (v.dataset.src && !v.src) v.src = v.dataset.src; if (!REDUCED) v.play().catch(() => {}); } else v.pause();
}), { rootMargin: '100px 0px' });
document.querySelectorAll('main video').forEach(v => io.observe(v));
document.addEventListener('visibilitychange', () => { if (document.hidden) document.querySelectorAll('video').forEach(v => v.pause()); });

/* ---- nav ---------------------------------------------------------------------------------------- */
const nav = document.getElementById('nav');
const menuBtn = nav.querySelector('.nav-menu'), menu = document.getElementById('menu');
menuBtn.addEventListener('click', () => {
  const open = !menu.classList.contains('open');
  menu.classList.toggle('open', open); menu.inert = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.textContent = open ? 'Close' : 'Menu';
});
menu.addEventListener('click', e => { if (e.target.closest('a')) menuBtn.click(); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-lights]'); if (!a) return;
  lightsLink(e, 'index.html?lit=1', 'day'); // back to the app: the lights come on
});
const onScroll = () => nav.classList.toggle('is-solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
