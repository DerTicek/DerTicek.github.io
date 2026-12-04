import { initLightsRing } from './ring.js';
import { lights, setTheme, theme, flick, lightsLink } from './lights.js';
import { WORDMARK, PIN } from './marks.js';
await window.VZLoader?.idle;   // the loading screen's paper comes in first: the page's heavy start (WebGL, shaders) waits for a still moment (assets/loader/)

const gsap = window.gsap;
const root = document.documentElement;
const Q = new URLSearchParams(location.search);
const EMBED = Q.has('embed');
const FREEZE = parseFloat(Q.get('freeze')); // presenter/poster aid: freeze the wave n s after impact
const HOLD = Q.has('hold');                 // keep the first film open
const LIT = Q.has('lit');                   // arrived from a lit page: skip the night
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FILM = '../assets/film/';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (s) => new Promise(r => setTimeout(r, s * 1000));
const tween = (o, v) => new Promise(r => gsap.to(o, { ...v, onComplete: r }));
const now = () => performance.now() / 1000;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

document.querySelectorAll('[data-wordmark]').forEach(el => el.insertAdjacentHTML('beforeend', WORDMARK));
document.querySelectorAll('[data-pin]').forEach(el => { el.innerHTML = PIN; });
if (EMBED) root.classList.add('is-embed');
window.VIBEZ = { lights, lightsLink }; // the signature transition, callable from anywhere: VIBEZ.lights('day', { x, y })

/* =====================================================================
   01 · THE RING OF WINDOWS (ring.js): night, the pin lands, the light spreads, the films
   ===================================================================== */
const hero = document.querySelector('.hero');
const copyNight = hero.querySelector('.copy-night');
const copyDay = hero.querySelector('.copy-day');
const switchBtn = document.querySelector('.switch');
const navH = () => (innerWidth <= 980 ? 62 : 72);

// the two headlines share one top, so the night line and the day line swap in place under the light
function layoutCopy() {
  const w = hero.clientWidth, h = hero.clientHeight, mob = w < 760;
  const gut = clamp(w * .035, 20, 64);
  const copyW = mob ? w - 2 * gut : Math.round(clamp(w * .4, 420, 640));
  hero.style.setProperty('--copy-w', copyW + 'px');
  hero.style.setProperty('--h1', (mob ? clamp(w * .13, 42, 60) : clamp(copyW / 4.7, 50, 118)) + 'px');
  const dayH = copyDay.querySelector('.copy-in').offsetHeight, nightH = copyNight.querySelector('.copy-in').offsetHeight;
  const top = mob ? navH() + 22 : Math.round(navH() + Math.max(24, (h - navH() - 96 - dayH) / 2));
  hero.style.setProperty('--copy-top', top + 'px');
  hero.style.setProperty('--stage-top', (mob ? top + Math.max(dayH, nightH) + 6 : navH()) + 'px');   // phone: the ring stands under the copy
}
layoutCopy();
addEventListener('resize', layoutCopy);
document.fonts.ready.then(layoutCopy);

function switchTo(day) {
  copyDay.inert = !day;
  switchBtn.setAttribute('aria-pressed', String(day));
  switchBtn.querySelector('.tip').textContent = day ? 'Lights on' : 'Night';
}
let ring = null;
const S = { get mode() { return ring ? ring.mode : 'day'; }, get busy() { return ring ? ring.busy : false; } };
switchTo(false);
try {
  ring = initLightsRing({
    hero, canvas: hero.querySelector('.ring-gl'), stage: hero.querySelector('.ring-stage'),
    caption: hero.querySelector('.hero-caption'), label: hero.querySelector('.hero-label'), index: hero.querySelector('.ring-index'),
    reduced: REDUCED, lit: LIT, freeze: FREEZE, hold: HOLD,
    onDay(pt) { switchTo(true); setTimeout(() => { root.classList.remove('pre-pin'); if (inHeroZone()) setTheme('day'); }, pt ? 140 : 0); },
    onNight() { switchTo(false); root.classList.add('pre-pin'); setTimeout(() => { if (inHeroZone()) setTheme('night'); }, 380); },
  });
} catch (err) {
  console.warn('ring unavailable', err);
  hero.style.setProperty('--wr', '99999px'); hero.classList.add('is-lit'); switchTo(true);
  setTimeout(() => { root.classList.remove('pre-pin'); setTheme('day'); }, 0);
}
// the night's words switch on like tubes; from a lit page (or with reduced motion) they are simply there
if (REDUCED || LIT || !ring) copyNight.querySelectorAll('.pre-flick').forEach(el => el.classList.remove('pre-flick'));
else (window.VZLoader ? window.VZLoader.go : Promise.resolve()).then(() => { const [w1, w2] = copyNight.querySelectorAll('.h1 span'); flick(w1, .35); flick(w2, .6); flick(copyNight.querySelector('.hero-sub'), 1.05); });
// the loading screen (assets/loader/) opens onto the front window and the hero comes forward through it
window.VZLoader?.set({ focus: () => ring?.focus(), lift: hero, ready: ring?.ready });

switchBtn.addEventListener('click', async () => {
  if (!ring || ring.busy) return;
  if (scrollY > 20) {
    scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    await new Promise(r => { const t0 = now(); const k = () => (scrollY < 4 || now() - t0 > 1.8) ? r() : requestAnimationFrame(k); k(); });
    await wait(.15);
  }
  if (ring.mode === 'day') ring.nightAgain(); else ring.lightUp();
});

/* =====================================================================
   THE PAGE'S LIGHT: which zone is on screen decides night or day
   ===================================================================== */
const story = document.querySelector('.story');
const storyWin = story.querySelector('.story-win');
const lastWin = document.querySelector('.download .win.last');
const centre = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .45 }; };
let storyLit = false;
const tablePoint = () => { const r = storyWin.querySelector('.glass').getBoundingClientRect(); return { x: r.left + r.width * .6, y: r.top + r.height * .79 }; };
const zones = [
  { el: hero, theme: () => S.mode },
  { el: story, theme: () => storyLit ? 'day' : 'night', origin: () => storyLit ? tablePoint() : centre(storyWin) },
  { el: document.querySelector('.doors'), theme: () => 'day' },
  { el: document.querySelector('.cities'), theme: () => 'day' },
  { el: document.querySelector('.venues'), theme: () => 'day' },
  { el: document.querySelector('.download'), theme: () => 'night', origin: () => centre(lastWin) },
  { el: document.querySelector('.foot'), theme: () => 'night', origin: () => centre(lastWin) },
];
let lastZone = zones[0], themeBusy = false;
function zoneNow() {
  const probe = innerHeight * .5;
  return zones.find(z => { const r = z.el.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; }) || zones[0];
}
function inHeroZone() { return zoneNow() === zones[0]; }
function themeTick() {
  const z = zoneNow();
  if (z === zones[0] && S.busy) { lastZone = z; return; }
  const want = z.theme();
  if (want !== theme() && !themeBusy) {
    const src = (z.origin ? z : lastZone.origin ? lastZone : null);
    const o = src ? src.origin() : { x: innerWidth / 2, y: innerHeight / 2 };
    themeBusy = true;
    lights(want, { x: o.x, y: o.y, band: innerWidth < 700 ? 70 : 100 }).then(() => { themeBusy = false; requestAnimationFrame(themeTick); });
  }
  lastZone = z;
}

/* =====================================================================
   02 · THE PROBLEM, THEN THE ANSWER
   ===================================================================== */
const beats = [...story.querySelectorAll('.beat')];
const svs = [...story.querySelectorAll('.sv')];
const chat = story.querySelector('.chat');
const steps = [...story.querySelectorAll('.steps li')];
let beat = -1, storyNear = false;
function loadVideo(v) { if (v.dataset.src && !v.src) { v.src = v.dataset.src; v.preload = 'auto'; } }
function setBeat(b) {
  const prev = beat; beat = b;
  beats.forEach((el, i) => el.classList.toggle('on', i === b));
  steps.forEach((el, i) => el.classList.toggle('on', i === b));
  if (!REDUCED) flick(beats[b].querySelector('.h2'));
  svs.forEach((v, i) => { v.classList.toggle('on', i === b); if (i !== b) v.pause(); });
  chat.classList.toggle('on', b === 0);
  const v = svs[b]; loadVideo(v);
  if (b === 2) {
    if (prev !== 2) { try { v.currentTime = 0; } catch (e) {} }
    if (!REDUCED) v.play().catch(() => {});
    const watch = () => {
      if (beat !== 2) return;
      if ((v.currentTime >= .92 || REDUCED || v.ended) && !storyLit) { storyLit = true; themeTick(); return; }
      requestAnimationFrame(watch);
    };
    watch();
  } else {
    if (!REDUCED) v.play().catch(() => {});
    if (storyLit) { storyLit = false; themeTick(); }
  }
}
function storyTick() {
  const r = story.getBoundingClientRect();
  const near = r.top < innerHeight * 1.5 && r.bottom > -innerHeight * .5;
  if (near && !storyNear) svs.forEach(loadVideo);
  storyNear = near;
  const inView = r.top < innerHeight && r.bottom > 0;
  if (!inView) { if (beat !== -1) { svs.forEach(v => v.pause()); beat = -1; chat.classList.remove('on'); } return; }
  const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
  const b = p < .3 ? 0 : p < .6 ? 1 : 2;
  if (b !== beat) setBeat(b);
}

/* =====================================================================
   VIDEOS: load near, play in view, pause out of view
   ===================================================================== */
const io = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { loadVideo(v); if (!REDUCED) v.play().catch(() => {}); } else v.pause();
}), { rootMargin: '120px 0px' });
document.querySelectorAll('main video[data-src]:not(.sv)').forEach(v => io.observe(v));

/* =====================================================================
   04 · CITIES: drawn skylines, switched on one at a time
   ===================================================================== */
function skyline(city) {
  const r = rng(city.length * 97);
  const out = [], wins = [];
  const P = (d, cls = 'bd') => out.push(`<path class="${cls}" d="${d}"/>`);
  const R = (x, y, w, h, cls = 'bd') => out.push(`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);
  const grid = (x, y, w, h, gx = 7, gy = 10, ww = 3, wh = 5, p = .62) => {
    for (let yy = y + 6; yy + wh < y + h - 4; yy += gy) for (let xx = x + 4; xx + ww < x + w - 2; xx += gx) if (r() < p) wins.push([xx, yy, ww, wh]);
  };
  for (let i = 0; i < 26; i++) out.push(`<circle class="st" cx="${(r() * 300).toFixed(1)}" cy="${(r() * 170).toFixed(1)}" r="${(r() * .7 + .35).toFixed(2)}"/>`);
  out.push(`<rect class="glow" x="0" y="150" width="300" height="230" fill="url(#g-${city})"/>`);
  if (city === 'london') {
    R(0, 262, 44, 118, 'bd2'); R(150, 236, 30, 144, 'bd2'); R(252, 228, 48, 152, 'bd2'); R(118, 268, 40, 112, 'bd2');
    let d = 'M0 380V300'; for (let x = 0; x < 72; x += 12) d += `L${x + 6} 290L${x + 12} 300`; P(d + 'V380Z'); grid(0, 300, 72, 80, 6, 10, 3, 5, .7);
    R(8, 284, 3, 8); R(32, 284, 3, 8); R(56, 284, 3, 8);
    R(80, 150, 22, 230); R(77, 126, 28, 28); R(80, 106, 22, 20); P('M79 106L91 60L103 106Z'); R(90.2, 44, 1.6, 18);
    out.push('<circle class="clock" cx="91" cy="140" r="8.5"/>'); grid(80, 156, 22, 224, 7, 12, 2.5, 6, .55);
    R(102, 292, 64, 88); for (const x of [104, 118, 132, 146, 160]) P(`M${x} 292V280L${x + 2.5} 272L${x + 5} 280V292Z`); grid(102, 292, 64, 88, 7, 11, 3, 6, .65);
    P('M176 380L194 96L199 62L203 88L206 70L208 98L228 380Z'); for (let y = 110; y < 372; y += 11) { const hw = (y - 70) * .085; for (let x = 202 - hw + 3; x < 202 + hw - 4; x += 6) if (r() < .6) wins.push([x, y, 2.6, 5]); }
    R(238, 270, 54, 110); P('M243 270A22 26 0 0 1 287 270Z'); R(262, 232, 6, 14); R(240, 262, 50, 8, 'bd2'); grid(238, 276, 54, 104, 8, 12, 3, 6, .6);
  } else if (city === 'dubai') {
    R(8, 232, 34, 148, 'bd2'); R(92, 262, 28, 118, 'bd2'); R(214, 214, 28, 166, 'bd2'); R(268, 252, 32, 128, 'bd2');
    P('M38 380V160L57 132V380Z'); grid(38, 160, 19, 220, 6, 9, 3, 5, .6);
    P('M62 380V184L76 166V380Z'); grid(62, 184, 14, 196, 6, 9, 3, 5, .6);
    R(122, 300, 56, 80); R(128, 242, 42, 58); R(134, 186, 31, 56); R(139, 134, 22, 52); R(143, 92, 14, 42); R(146, 58, 8, 34); P('M148.6 58L150 6L151.4 58Z');
    grid(122, 300, 56, 80, 7, 9, 3, 5, .7); grid(128, 242, 42, 58, 7, 9, 3, 5, .7); grid(134, 186, 31, 56, 6, 9, 3, 5, .7); grid(139, 134, 22, 52, 6, 9, 3, 5, .7); grid(143, 92, 14, 42, 6, 9, 2.6, 5, .6);
    R(184, 250, 30, 130); grid(184, 250, 30, 130, 7, 10, 3, 5, .6);
    P('M244 380V148C262 178 280 250 286 380Z'); R(239, 132, 3, 248); for (let y = 170; y < 372; y += 12) { const x1 = 246, x2 = 244 + (y - 148) * .17 + 10; for (let x = x1 + 3; x < x2 - 2; x += 6) if (r() < .55) wins.push([x, y, 2.6, 5]); }
  } else {
    let d = 'M0 380V330'; for (let x = 0; x < 300; x += 18) { const hh = 318 + r() * 24; d += `L${x} ${hh.toFixed(0)}L${x + 9} ${(hh - 8).toFixed(0)}L${x + 18} ${hh.toFixed(0)}`; } P(d + 'V380Z', 'bd2');
    R(70, 300, 162, 80); R(104, 284, 94, 16); P('M106 286A45 40 0 0 1 196 286Z'); R(150, 236, 2.4, 12); P('M74 300A27 20 0 0 1 112 300Z'); P('M190 300A27 20 0 0 1 228 300Z');
    for (const x of [50, 246]) { R(x, 150, 6, 230); P(`M${x - 1} 150L${x + 3} 116L${x + 7} 150Z`); R(x - 2, 200, 10, 3); R(x - 2, 244, 10, 3); }
    for (const x of [82, 214]) { R(x, 214, 5, 90); P(`M${x - 1} 214L${x + 2.5} 188L${x + 6} 214Z`); R(x - 1.5, 246, 8, 2.5); }
    for (let x = 78; x < 228; x += 11) { if (r() < .75) wins.push([x, 318, 4, 9]); if (r() < .6) wins.push([x, 344, 4, 9]); }
    for (let x = 110; x < 196; x += 9) if (r() < .7) wins.push([x, 289, 3, 6]);
    R(262, 212, 26, 168); P('M259 212L275 166L291 212Z'); R(258, 224, 34, 4); for (let y = 236; y < 372; y += 14) for (const x of [266, 273, 280]) if (r() < .6) wins.push([x, y, 3, 6]);
    R(0, 312, 40, 68); P('M-2 312L20 296L42 312Z'); grid(0, 312, 40, 68, 8, 12, 3, 6, .6);
  }
  const ws = wins.map(([x, y, w, h]) => `<rect class="w" x="${x.toFixed(1)}" y="${y}" width="${w}" height="${h}" style="--d:${(r() * .7).toFixed(2)}s"/>`).join('');
  return `<defs><radialGradient id="g-${city}" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#F2C46D" stop-opacity=".22"/><stop offset="1" stop-color="#F2C46D" stop-opacity="0"/></radialGradient></defs>${out.join('')}${ws}`;
}
const cityEls = [...document.querySelectorAll('.city')];
cityEls.forEach(el => { const svg = el.querySelector('.sky'); if (svg) svg.innerHTML = skyline(el.dataset.city); });
const lightCity = (el) => cityEls.forEach(c => c.classList.toggle('lit', c === el && !c.classList.contains('soon')));
cityEls.forEach(el => { el.addEventListener('pointerenter', () => lightCity(el)); el.addEventListener('focus', () => lightCity(el)); });
const touch = matchMedia('(hover: none)').matches;
const cityIO = new IntersectionObserver(es => es.forEach(e => {
  if (touch) { if (e.isIntersecting && e.intersectionRatio > .7) lightCity(e.target); }
  else if (e.isIntersecting && !cityEls.some(c => c.classList.contains('lit'))) setTimeout(() => lightCity(cityEls[0]), 350);
}), { threshold: [.35, .75] });
cityEls.forEach(el => cityIO.observe(el));

/* =====================================================================
   06 · THE CITY GOES TO SLEEP
   ===================================================================== */
const street = document.querySelector('.street');
const sws = ['.w1', '.w4', '.w2', '.w3'].map(s => street.querySelector(s));
let sleepT = [];
new IntersectionObserver(([e]) => {
  sleepT.forEach(clearTimeout); sleepT = [];
  if (e.isIntersecting) sws.forEach((el, i) => sleepT.push(setTimeout(() => el.classList.add('off'), 500 + i * 420)));
  else if (e.boundingClientRect.top > 0) sws.forEach(el => el.classList.remove('off'));
}, { threshold: .45 }).observe(document.querySelector('.download'));

// arches: a true half-circle top whatever the window's width
const arches = [...document.querySelectorAll('.shape-arch')];
const archRO = new ResizeObserver(es => es.forEach(e => e.target.style.setProperty('--aw', (e.target.offsetWidth / 2).toFixed(1) + 'px')));
arches.forEach(a => archRO.observe(a));

/* =====================================================================
   NAV, MENU, LINKS
   ===================================================================== */
const nav = document.getElementById('nav');
const menuBtn = nav.querySelector('.nav-menu'), menu = document.getElementById('menu');
menuBtn.addEventListener('click', () => {
  const open = !menu.classList.contains('open');
  menu.classList.toggle('open', open); menu.inert = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.textContent = open ? 'Close' : 'Menu';
  nav.style.color = open ? '#F2ECE0' : '';
});
menu.addEventListener('click', e => { if (e.target.closest('a')) menuBtn.click(); });
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-lights]'); if (!a) return;
  lightsLink(e, a.href, 'night'); // the token site lives after hours
});

let ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    nav.classList.toggle('is-solid', scrollY > hero.offsetHeight - 80);
    ring?.setFold(clamp(scrollY / hero.offsetHeight, 0, 1));
    storyTick(); themeTick();
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();
