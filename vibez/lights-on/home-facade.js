import { createFacade } from './facade.js';
import { lights, setTheme, theme, flick, lightsLink } from './lights.js';
import { WORDMARK, PIN } from './marks.js';
import { onSideScroll } from '../assets/js/hwheel.js';
import { CUTS, cutSrc, atlasSrc, prefetchCut } from '../assets/film/cuts.js';   // each film's cut: its action, no morphs (tools/make_cuts.py)
import { openPlayer } from '../assets/js/player.js';   // tap the open window: the launch film, big, with sound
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

// The eight films of the atlas (tile order) with their live headlines from the film.
const CLIPS = [
  { id: 'flight', title: 'Book your flight', door: 'Travel', frames: 90, cx: .5, cy: .44 },
  { id: 'stay', title: 'And your stay', door: 'Travel', frames: 75, cx: .5, cy: .5 },
  { id: 'table', title: 'Book a table', door: 'Book', frames: 90, cx: .53, cy: .5 },
  { id: 'venues', title: 'Reserve the best venues in real time', door: 'Book', frames: 105, cx: .56, cy: .52 },
  { id: 'favourites', title: 'Find new favourites', door: 'Discover', frames: 165, cx: .44, cy: .64 },
  { id: 'friends', title: 'See who’s out', door: 'Go out together', frames: 120, cx: .5, cy: .62 },
  { id: 'ticket', title: 'Your phone is your ticket', door: 'Book', frames: 135, cx: .47, cy: .6 },
  { id: 'points', title: 'Earn points and cashback', door: 'Earn', frames: 90, cx: .56, cy: .7, light: true },
];
CLIPS.forEach(c => { c.in = 0; c.out = CUTS[c.id]; });   // a cut plays from 0 to its end, which is its rest pose
const ORDER = [2, 3, 4, 5, 6, 7, 0, 1]; // table first: the film's pin lands on the table

/* =====================================================================
   01 · THE FAÇADE
   ===================================================================== */
const hero = document.querySelector('.hero');
const canvas = hero.querySelector('.facade');
const pinEl = hero.querySelector('.pin');
const card = hero.querySelector('.card');
const cardVid = card.querySelector('.card-video');
const cardPoster = card.querySelector('.card-poster');
const cardTitle = card.querySelector('.card-title');
const cardFoot = card.querySelector('.card-foot');
const hitsEl = hero.querySelector('.hits');
const copyNight = hero.querySelector('.copy-night');
const copyDay = hero.querySelector('.copy-day');
const switchBtn = document.querySelector('.switch');

const F = createFacade(canvas);
const atlas = document.createElement('video');
Object.assign(atlas, { muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
atlas.setAttribute('muted', ''); atlas.setAttribute('playsinline', '');
atlas.src = atlasSrc('../assets/');
if (F) {
  const img = new Image(); img.onload = () => F.setSource(img); img.src = FILM + 'atlas.jpg';
  if ('requestVideoFrameCallback' in atlas) { const cb = () => { F.newFrame = true; atlas.requestVideoFrameCallback(cb); }; atlas.requestVideoFrameCallback(cb); }
} else {
  hero.querySelector('.facade-still').hidden = false; canvas.hidden = true;
}

const S = {
  mode: 'night', busy: true, visible: true, L: null, cells: [], landing: null,
  pin: { x: 0, y: -300, sx: 1, sy: 1, rot: 0, s: 1, vis: 0, cell: -1, sill: 0, onCard: 0, w: 40, h: 59 },
  wave: { x: 0, y: 0, r: -400, soft: 170, glow: 0, flash: 0 },
  fx: { dim: 0, mx: 0, my: 0, tmx: 0, tmy: 0 },
  card: { open: false, cell: -1, p: 0, from: null, to: null },
};
let runTok = 0;
window.__lights = S;   // for checks: mode, pin, card
const rand = rng(11);

function layout() {
  const w = hero.clientWidth, h = hero.clientHeight, mob = w < 700;
  const gut = clamp(w * .035, 20, 64);
  const navH = w <= 980 ? 62 : 72;
  const cols = w >= 1100 ? 7 : w >= 700 ? 5 : 3;
  const pitch = (w - 2 * gut) / (cols - .42);
  const ww = Math.round(pitch * .58), wh = Math.round(ww * 1.62);
  const floor = Math.round(wh + Math.max(44, ww * .48));
  const wrX = (pitch - ww) / 2, wrY = Math.round((floor - wh) * .4);
  let top = Math.round(clamp(h * .11, 78, 122));
  const copyTop = mob ? navH + 26 : top + 34 + wrY - 4;
  const copyW = mob ? w - 2 * gut : Math.round(2 * pitch + ww);
  hero.style.setProperty('--copy-top', copyTop + 'px');
  hero.style.setProperty('--copy-w', copyW + 'px');
  hero.style.setProperty('--h1', (mob ? clamp(w * .145, 44, 62) : clamp(copyW / 4.6, 50, 122)) + 'px');
  const hr = hero.getBoundingClientRect();
  const b1 = copyDay.querySelector('.copy-in').getBoundingClientRect(), b2 = copyNight.querySelector('.copy-in').getBoundingClientRect();
  const copyBottom = Math.max(b1.bottom, b2.bottom) - hr.top;
  if (mob) top = Math.round(copyBottom + 30);
  const gy = top + 34, gx = gut - wrX;
  const rows = Math.max(1, Math.min(Math.ceil((h - gy) / floor), Math.floor(F ? F.maxCells / cols : 6)));
  const L = S.L = { w, h, mob, gut, navH, cols, rows, pitch, floor, ww, wh, wrX, wrY, gx, gy, top, copyTop, copyW, copyBottom };
  const copyRect = { x: gut - 10, y: copyTop - 30, w: copyW + 20, h: copyBottom - copyTop + 50 };

  // cells: tiles, crops, the night pattern
  const r = rng(5), cells = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = gx + col * pitch + wrX, y = gy + row * floor + wrY;
    const rect = { x, y, w: ww, h: wh };
    const blind = !mob && x < copyRect.x + copyRect.w && x + ww > copyRect.x && y < copyRect.y + copyRect.h && y + wh > copyRect.y;
    const visible = !blind && y + wh <= h - 6 && x >= -1 && x + ww <= w + 1;
    cells.push({ i: cells.length, col, row, rect, blind, visible, light: 0, flk: null, tile: 0, cx: .5, cy: .5, zoom: 1.12, seed: r(), hover: 0, hoverT: 0, empty: 0, nightLit: false });
  }
  const used = new Array(8).fill(0);
  for (const c of cells) {
    const nb = [[-1, 0], [-2, 0], [-1, -1], [0, -1], [1, -1]]
      .map(([dx, dy]) => (c.col + dx >= 0 && c.col + dx < cols && c.row + dy >= 0) ? cells[(c.row + dy) * cols + c.col + dx] : null).filter(Boolean);
    const bad = new Set(nb.map(n => n.tile));
    let best = 0, bs = 1e9;
    for (let t = 0; t < 8; t++) { if (bad.has(t)) continue; const s = used[t] + r() * .9; if (s < bs) { bs = s; best = t; } }
    c.tile = best; if (c.visible) used[best]++;
  }
  // the landing window: first open window right of the headline, top floor (phone: the middle one)
  const vis = cells.filter(c => c.visible);
  let land = mob ? cells.find(c => c.row === 0 && c.col === 1) : vis.find(c => c.row === 0);
  if (!land) land = vis[0] || cells[0];
  const swap = vis.find(c => c.tile === 2 && c !== land && Math.abs(c.col - land.col) <= 1 && Math.abs(c.row - land.row) <= 1);
  if (swap) swap.tile = land.tile;
  land.tile = 2;
  // make sure every film lives in at least one visible window
  for (let t = 0; t < 8; t++) if (!vis.some(c => c.tile === t)) { const spare = vis.filter(c => c !== land && vis.filter(d => d.tile === c.tile).length > 1); if (spare.length) spare[Math.floor(r() * spare.length)].tile = t; }
  for (const c of cells) {
    const k = CLIPS[c.tile];
    c.zoom = 1.06 + r() * .3; c.cx = clamp(k.cx + (r() - .5) * .14, .2, .8); c.cy = clamp(k.cy + (r() - .5) * .1, .25, .8);
    c.nightLit = c !== land && r() < .58;
    c.light = S.mode === 'day' ? 1 : 0;
  }
  S.cells = cells; S.landing = land;

  if (F) {
    F.resize(w, h, Math.min(devicePixelRatio || 1, 2));
    F.grid = [gx, gy, pitch, floor]; F.gridN = [cols, rows]; F.win = [wrX, wrY, ww, wh];
    F.radius = Math.round(ww * .2); F.frame = Math.max(4, Math.round(ww * .048)); F.arch = 1;
    F.building = [-2, top, w + 2, h + 10];
    const bl = cells.filter(c => c.blind);
    F.panel = bl.length ? [Math.min(...bl.map(c => c.rect.x)) - 20, Math.min(...bl.map(c => c.rect.y)) - 20,
      Math.max(...bl.map(c => c.rect.x + ww)) + 20, Math.max(...bl.map(c => c.rect.y + wh)) + 26] : [0, 0, 0, 0];
    F.cells = cells;
  }
  S.wave.soft = mob ? 70 : 90;

  // the pin and the open window
  S.pin.w = Math.round(clamp(ww * .36, 26, 50)); S.pin.h = S.pin.w * 242.229 / 164.413;
  pinEl.style.setProperty('--pin-w', S.pin.w + 'px');
  const ch = mob ? Math.min(h - navH - 120, (w - 64) * 16 / 9) : Math.min(h - navH - 92, 700);
  const cw = ch * 9 / 16;
  const right = mob ? w / 2 : (gut + copyW + w) / 2 + 10;
  S.card.to = { x: right - cw / 2, y: navH + (h - navH - ch) / 2 - 4, w: cw, h: ch };
  card.style.setProperty('--ct', Math.round(cw * .088) + 'px');

  // keyboard + pointer targets over the windows
  hitsEl.innerHTML = '';
  for (const c of cells) {
    if (!c.visible) continue;
    const b = document.createElement('button');
    b.className = 'hit'; b.type = 'button'; b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', 'Open the film: ' + CLIPS[c.tile].title);
    if (EMBED) b.tabIndex = -1;
    Object.assign(b.style, { left: c.rect.x + 'px', top: c.rect.y + 'px', width: ww + 'px', height: wh + 'px' });
    b.addEventListener('pointerenter', () => hoverCell(c, true));
    b.addEventListener('pointerleave', () => hoverCell(c, false));
    b.addEventListener('focus', () => hoverCell(c, true));
    b.addEventListener('blur', () => hoverCell(c, false));
    b.addEventListener('click', () => userOpen(c));
    hitsEl.appendChild(b);
  }
}

const restPos = (c) => ({ x: c.rect.x + c.rect.w / 2 - S.pin.w / 2, y: c.rect.y + c.rect.h + 3 - S.pin.h });

// ---- window lights: real flicker, not a fade -------------------------------------
const ON = [[0, 0], [.03, .72], [.065, .05], [.11, .88], [.15, .18], [.2, 1.02], [.27, .58], [.33, 1.1], [.52, 1]];
const OFF = [[0, 1], [.05, .25], [.09, .86], [.14, .04], [.21, .4], [.27, 0]];
function flickCell(c, on, delay = 0) {
  const j = .75 + rand() * .5;
  c.flk = { t0: now() + delay, seq: (on ? ON : OFF).map(([t, v]) => [t * j, v]) };
}
function evalFlick(c, t) {
  const f = c.flk; if (!f) return;
  const dt = t - f.t0; if (dt < 0) return;
  const s = f.seq, end = s[s.length - 1];
  if (dt >= end[0]) { c.light = end[1]; c.flk = null; return; }
  for (let k = s.length - 1; k >= 0; k--) if (dt >= s[k][0]) { c.light = s[k][1]; break; }
}
function hoverCell(c, on) {
  c.hoverT = on ? 1 : 0;
  if (on && S.mode === 'night' && c.light < .5 && !c.flk) flickCell(c, true);
}

// ---- the pin ------------------------------------------------------------------------------
function applyPin() {
  const P = S.pin;
  pinEl.style.opacity = P.vis;
  pinEl.style.transform = `translate3d(${P.x.toFixed(2)}px,${P.y.toFixed(2)}px,0) rotate(${P.rot.toFixed(2)}deg) scale(${(P.s * P.sx).toFixed(3)},${(P.s * P.sy).toFixed(3)})`;
}
function dropPin(c) {
  const P = S.pin, to = restPos(c);
  Object.assign(P, { cell: c.i, x: to.x, y: -P.h - 60, vis: 1, sill: 0, sx: .9, sy: 1.16, rot: 0, s: 1 });
  return new Promise(res => {
    const tl = gsap.timeline({ onComplete: res });
    tl.to(P, { y: to.y, duration: .62, ease: 'power2.in' });
    tl.to(P, { sill: 1, duration: .25, ease: 'power1.in' }, .4);
    tl.add(() => lightsOnFrom(c), .62);
    tl.to(P, { sx: 1.24, sy: .72, duration: .07, ease: 'power2.out' }, .62);
    tl.to(P, { sx: 1, sy: 1, duration: .8, ease: 'elastic.out(1, .36)' }, .69);
  });
}
function hop(c) {
  const P = S.pin, from = { x: P.x, y: P.y }, to = restPos(c);
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const dur = clamp(.4 + dist / 2200, .44, .7);
  const apex = Math.min(from.y, to.y) - clamp(46 + dist * .26, 60, 210);
  const cy = 2 * apex - (from.y + to.y) / 2, dir = Math.sign(to.x - from.x) || 1;
  const o = { t: 0 };
  if (P.tl) P.tl.kill();
  return new Promise(res => {
    const tl = P.tl = gsap.timeline();
    tl.to(P, { sx: 1.14, sy: .82, duration: .12, ease: 'power2.out' });
    tl.add(() => { P.cell = c.i; c.hoverT = 1; });
    tl.to(P, { sill: 0, duration: .12 }, '<');
    tl.to(o, { t: 1, duration: dur, ease: 'none', onUpdate() {
      const t = o.t, u = 1 - t;
      P.x = lerp(from.x, to.x, t); P.y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
      P.rot = dir * 10 * Math.sin(Math.PI * t) * (1 - t * .6);
      P.sy = 1 + .12 * Math.sin(Math.PI * t); P.sx = 1 - .07 * Math.sin(Math.PI * t);
    } });
    tl.to(P, { sill: 1, duration: .12 }, `-=${.12}`);
    tl.add(() => { P.rot = 0; res(); });           // landed: the window can open now, the squash plays on
    tl.to(P, { sx: 1.2, sy: .76, duration: .07, ease: 'power2.out' });
    tl.to(P, { sx: 1, sy: 1, duration: .62, ease: 'elastic.out(1, .4)' });
  });
}

// ---- lights on / off --------------------------------------------------------------------
function lightsOnFrom(c) {
  const W = S.wave, L = S.L;
  W.x = c.rect.x + c.rect.w / 2; W.y = c.rect.y + c.rect.h + 2;
  const far = Math.max(Math.hypot(W.x, W.y), Math.hypot(L.w - W.x, W.y), Math.hypot(W.x, L.h - W.y), Math.hypot(L.w - W.x, L.h - W.y));
  c.flk = null; c.light = 1.4; gsap.to(c, { light: 1, duration: 1.1, ease: 'power2.out' });
  W.r = 0; W.glow = 1; W.flash = 1;
  gsap.killTweensOf(W);
  gsap.to(W, { r: far + W.soft + 30, duration: REDUCED ? .01 : .95, ease: 'power2.out' });
  gsap.to(W, { glow: 0, duration: 1.05, ease: 'power1.in' });
  gsap.to(W, { flash: 0, duration: .55, ease: 'power2.out' });
  if (!isNaN(FREEZE)) setTimeout(() => gsap.globalTimeline.pause(), FREEZE * 1000);
  S.mode = 'day';
  copyDay.inert = false;
  switchBtn.setAttribute('aria-pressed', 'true'); switchBtn.querySelector('.tip').textContent = 'Lights on';
  setTimeout(() => { root.classList.remove('pre-pin'); if (inHeroZone()) setTheme('day'); }, 140);
}
async function nightAgain() {
  S.busy = true; stopCarousel(); if (S.pin.tl) S.pin.tl.kill(); await closeCard(true);
  const P = S.pin, c = S.cells[P.cell] || S.landing, W = S.wave;
  // the next night is already waiting under the light
  for (const d of S.cells) { d.flk = null; d.nightLit = d !== c && rand() < .58; d.light = d.nightLit ? 1 : 0; }
  c.light = 1.25;
  W.x = c.rect.x + c.rect.w / 2; W.y = c.rect.y + c.rect.h + 2;
  root.classList.add('pre-pin');
  setTimeout(() => { if (inHeroZone()) setTheme('night'); }, 380);
  gsap.killTweensOf(W);
  gsap.to(W, { glow: .7, duration: .5, ease: 'power1.out', yoyo: true, repeat: 1 });
  await tween(W, { r: -W.soft, duration: REDUCED ? .01 : 1.05, ease: 'power3.inOut' });
  S.mode = 'night'; copyDay.inert = true;
  switchBtn.setAttribute('aria-pressed', 'false'); switchBtn.querySelector('.tip').textContent = 'Night';
  // the pin lifts off and the room goes dark
  await tween(P, { sx: 1.16, sy: .8, duration: .12, ease: 'power2.out' });
  gsap.to(P, { sill: 0, duration: .15 });
  flickCell(c, false, .1);
  await tween(P, { y: -P.h - 80, sx: .9, sy: 1.15, duration: .55, ease: 'power2.in' });
  P.vis = 0; S.busy = false;
  await wait(1.5);
  if (S.mode === 'night' && !S.busy) {
    const dark = S.cells.filter(d => d.visible && d.light < .5 && d !== c);
    dropAndLight(dark[Math.floor(rand() * dark.length)] || S.landing);
  }
}
async function dropAndLight(c) {
  if (S.busy && S.mode === 'day') return;
  S.busy = true; stopCarousel();
  await dropPin(c);
  S.busy = false;
  if (S.mode === 'day' && S.pin.cell === c.i) runCarousel(c);
}

// ---- the carousel: the pin directs the films ----------------------------------------------
function stopCarousel() { runTok++; }
function nearestWithTile(tile, from) {
  const pool = S.cells.filter(c => c.visible && c.tile === tile);
  if (!pool.length) return null;
  return pool.sort((a, b) => Math.hypot(a.rect.x - from.rect.x, a.rect.y - from.rect.y) - Math.hypot(b.rect.x - from.rect.x, b.rect.y - from.rect.y))[0];
}
async function runCarousel(start) {
  const tok = ++runTok;
  let c = start, k = ORDER.indexOf(start.tile);
  while (tok === runTok) {
    if (S.pin.cell !== c.i || S.pin.sill < .5) { await hop(c); if (tok !== runTok) return; await wait(.04); }
    if (tok !== runTok) return;
    await openCard(c, tok);
    if (tok !== runTok) return;
    await wait(.4);
    for (let n = 0; n < 8; n++) { k = (k + 1) % 8; const nx = nearestWithTile(ORDER[k], c); if (nx) { c = nx; break; } }
  }
}
function applyCard() {
  const st = S.card, p = st.p, a = st.from, b = st.to, c = S.cells[st.cell];
  const x = lerp(a.x, b.x, p), y = lerp(a.y, b.y, p), w = lerp(a.w, b.w, p), h = lerp(a.h, b.h, p);
  const fw = lerp(F ? F.frame : 7, 9, p), rb = lerp(F ? F.radius : 20, 28, p);
  const rt = lerp(c && c.row === 0 && F ? a.w / 2 : (F ? F.radius : 20), 28, p);
  Object.assign(card.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', padding: fw + 'px',
    borderRadius: `${rt}px ${rt}px ${rb}px ${rb}px`, transform: `perspective(1600px) rotateX(${((1 - p) * 9).toFixed(2)}deg)` });
  const gt = Math.max(4, rt - fw), gb = Math.max(4, rb - fw);
  card.firstElementChild.style.borderRadius = `${gt}px ${gt}px ${gb}px ${gb}px`;
  card.querySelector('.card-sill').style.opacity = clamp(p * 3, 0, 1);
  // the pin rides on the window's sill
  const P = S.pin;
  if (c && P.onCard) {
    const r0 = restPos(c);
    const s = lerp(1, S.L.mob ? 1.12 : 1.2, p);
    P.s = s; P.x = lerp(r0.x, x + w / 2 - P.w / 2, p); P.y = lerp(r0.y, y + h + 3 - P.h, p);
  }
}
async function openCard(c, tok) {
  const clip = CLIPS[c.tile], st = S.card;
  st.cell = c.i; st.open = true; st.from = { ...c.rect }; st.p = 0;
  card.classList.toggle('ink-light', !!clip.light);
  cardTitle.innerHTML = `${clip.title}<i class="dot"></i>`;
  card.querySelector('.card-n').textContent = String(ORDER.indexOf(c.tile) + 1).padStart(2, '0') + ' / 08';
  card.querySelector('.card-door').textContent = clip.door;
  cardPoster.src = FILM + 'posters/' + clip.id + '.jpg';
  cardVid.style.opacity = 0;
  cardVid.src = cutSrc('../assets/', clip.id);   // the best encode for this device
  cardVid.currentTime = 0;
  const shown = () => { cardVid.style.opacity = 1; };
  cardVid.addEventListener('playing', shown, { once: true });
  cardVid.play().catch(() => {});
  prefetchCut('../assets/', CLIPS[ORDER[(ORDER.indexOf(c.tile) + 1) % 8]].id);   // the next window's film, so it starts at once
  card.setAttribute('aria-hidden', 'false'); card.setAttribute('aria-label', clip.title);
  c.hoverT = 1;
  S.pin.onCard = 1; S.pin.sill = 0;
  applyCard(); card.style.visibility = 'visible';
  gsap.to(S.fx, { dim: 1, duration: .8, ease: 'power2.inOut' });
  gsap.to(c, { empty: 1, duration: .3, delay: .04 });
  gsap.to(st, { p: 1, duration: REDUCED ? .01 : .9, ease: 'expo.out', onUpdate: applyCard });
  await wait(REDUCED ? .02 : .42);
  if (tok !== runTok) return;
  card.classList.add('is-open');
  flick(cardTitle, 0); flick(cardFoot, .25);
  await playUntil(clip, tok);
  if (tok !== runTok) return;
  await closeCard();
}
function playUntil(clip, tok) {
  // play the cut; it stops on its rest pose (the picture its window shows) and the card holds it a beat (the card's
  // slow push-in keeps it alive), at least 2.6 s in all
  return new Promise(res => {
    const dur = clip.out - clip.in, t0 = showNow(), min = Math.max(dur + .55, 2.6), max = dur + 2.5;
    const chk = () => {
      if (tok !== runTok) return res(false);
      const done = cardVid.currentTime >= clip.out || cardVid.ended;
      if (done && !cardVid.paused) cardVid.pause();
      if (!HOLD && !held && ((done && showNow() - t0 >= min) || showNow() - t0 > max)) return res(true);
      setTimeout(chk, 40);
    };
    chk();
  });
}
async function closeCard(fast = false) {
  const st = S.card;
  if (!st.open) return;
  st.open = false;
  const c = S.cells[st.cell];
  card.classList.remove('is-open');
  gsap.to([cardTitle, cardFoot], { opacity: 0, duration: .15, overwrite: true, onComplete() { cardTitle.classList.remove('is-flick'); cardFoot.classList.remove('is-flick'); cardTitle.style.opacity = ''; cardFoot.style.opacity = ''; } });
  gsap.to(S.fx, { dim: 0, duration: fast ? .35 : .7, ease: 'power2.inOut', delay: fast ? 0 : .1 });
  gsap.killTweensOf(st);
  st.closing = tween(st, { p: 0, duration: REDUCED ? .01 : fast ? .38 : .72, ease: 'power3.inOut', onUpdate: applyCard });
  await st.closing; st.closing = null;
  if (c) { gsap.to(c, { empty: 0, duration: .3 }); c.hoverT = 0; }
  S.pin.onCard = 0; S.pin.s = 1; S.pin.sill = 1;
  card.style.visibility = 'hidden'; card.setAttribute('aria-hidden', 'true');
  cardVid.pause();
}
// ---- the player: tap the open window and its picture grows into the launch film, from this shot's line ----------
// While it is open the show holds still: gsap's timeline stops (every move of the pin and the card is a tween), the
// cut pauses, and the cut's hold runs on a clock that stops with it
let held = false, heldAt = 0, heldFor = 0;
const showNow = () => now() - heldFor - (held ? now() - heldAt : 0);
let cutWasPlaying = false;
function hold(on) {
  if (on === held) return;
  held = on;
  if (on) { heldAt = now(); gsap.globalTimeline.pause(); cutWasPlaying = !cardVid.paused; cardVid.pause(); atlas.pause(); }
  else { heldFor += now() - heldAt; gsap.globalTimeline.resume(); if (cutWasPlaying) cardVid.play().catch(() => {}); if (S.visible && !REDUCED) atlas.play().catch(() => {}); }
}
const glass = card.querySelector('.card-glass');
glass.style.cursor = 'zoom-in';
glass.addEventListener('click', () => {
  const st = S.card;
  if (!st.open || st.p < 0.8 || held) return;
  const clip = CLIPS[S.cells[st.cell].tile];
  const cover = cardVid.readyState >= 2 && cardVid.style.opacity !== '0' ? cardVid : cardPoster.complete && cardPoster.naturalWidth ? cardPoster : null;
  openPlayer({
    id: clip.id, title: clip.title, cover,
    from: () => { const r = glass.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(glass).borderBottomLeftRadius) || 20 }; },
    onOpen: () => hold(true), onClose: () => hold(false),
  });
});
async function userOpen(c) {
  if (S.busy) return;
  if (S.mode === 'night') { dropAndLight(c); return; }
  if (S.card.open && S.card.cell === c.i) return;
  stopCarousel();
  await closeCard(true);
  if (S.card.closing) await S.card.closing;
  runCarousel(c);
}
/* sideways scroll (trackpad swipe, shift + wheel): one swipe is one film. Fingers left: the next film in the film's
   order, right: the one before. The open window closes, the pin hops to the nearest window showing that film, and it
   opens as the pin lands. A swipe during a switch is queued (the latest wins), so nothing ever runs over itself. */
let switching = false, queued = 0;
const until = (ok, max) => new Promise(r => { const t0 = now(); const k = () => (ok() || now() - t0 > max) ? r() : setTimeout(k, 30); k(); });
async function sideStep(dir) {
  if (S.mode !== 'day' || S.busy || !S.L) return;
  if (switching) { queued = dir; return; }
  switching = true;
  const from = S.cells[S.card.open ? S.card.cell : S.pin.cell] || S.landing;
  let k = ORDER.indexOf(from.tile), to = null;
  for (let n = 0; n < 8 && !to; n++) { k = (k + dir + 8) % 8; to = nearestWithTile(ORDER[k], from); }
  stopCarousel();
  await closeCard(true);
  if (S.card.closing) await S.card.closing;
  if (to && S.mode === 'day') { runCarousel(to); await until(() => S.card.open || S.mode !== 'day', 2.5); }
  switching = false;
  if (queued) { const d = queued; queued = 0; sideStep(d); }
}
let sideAcc = null;
onSideScroll(hero, {
  split: true,
  start() { sideAcc = { dx: 0, done: false }; },
  move(dx, { notch }) {
    const s = sideAcc; if (!s || s.done) return;
    if (notch) { s.done = true; sideStep(dx > 0 ? 1 : -1); return; }
    s.dx += dx;
    if (Math.abs(s.dx) > 36) { s.done = true; sideStep(s.dx > 0 ? 1 : -1); }
  },
  end() { sideAcc = null; },
});
card.querySelector('.card-close').addEventListener('click', async () => {
  const c = S.cells[S.card.cell]; stopCarousel(); await closeCard();
  await wait(1.2); if (S.mode === 'day' && !S.card.open && c) {
    let k = ORDER.indexOf(c.tile); k = (k + 1) % 8; const nx = nearestWithTile(ORDER[k], c); if (nx) runCarousel(nx);
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && S.card.open) card.querySelector('.card-close').click(); });

// ---- render loop --------------------------------------------------------------------------
let lastLife = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  if (!S.visible || document.hidden || !S.L) return;
  const t = ms / 1000;
  for (const c of S.cells) { evalFlick(c, t); c.hover += (c.hoverT - c.hover) * .12; }
  // night life: someone switches a light, somewhere
  if (S.mode === 'night' && !S.busy && t - lastLife > 1.4) {
    lastLife = t + rand() * 1.4;
    const pool = S.cells.filter(c => !c.blind && c !== S.landing && !c.flk && c.hoverT === 0);
    const c = pool[Math.floor(rand() * pool.length)]; if (c) flickCell(c, c.light < .5);
  }
  const fx = S.fx; fx.mx += (fx.tmx - fx.mx) * .045; fx.my += (fx.tmy - fx.my) * .045;
  const W = S.wave;
  hero.style.setProperty('--wx', W.x.toFixed(1) + 'px'); hero.style.setProperty('--wy', W.y.toFixed(1) + 'px');
  hero.style.setProperty('--wr', W.r.toFixed(1) + 'px'); hero.style.setProperty('--ws', W.soft + 'px');
  applyPin();
  if (F) {
    const P = S.pin;
    F.wave = [W.x, W.y, W.r, W.soft]; F.waveGlow = W.glow; F.flash = W.flash; F.dim = fx.dim; F.mouse = [fx.mx, fx.my];
    F.pin = [P.x + P.w / 2, P.y + P.h + 1, P.sill * P.vis * (1 - P.onCard), P.w];
    if (!atlas.paused || !('requestVideoFrameCallback' in atlas)) F.newFrame = true;   // every frame while it plays (Chrome under-reports frames of off-page videos: assets/js/filmtex.js)
    F.render(t, atlas);
  }
}
hero.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const r = hero.getBoundingClientRect();
  S.fx.tmx = ((e.clientX - r.left) / r.width) * 2 - 1; S.fx.tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
});
new IntersectionObserver(([e]) => {
  S.visible = e.isIntersecting;
  if (S.visible && !REDUCED) atlas.play().catch(() => {}); else atlas.pause();
  if (!S.visible && S.card.open) { stopCarousel(); closeCard(true); }
  else if (S.visible && S.mode === 'day' && !S.busy && !S.card.open && S.pin.cell >= 0) { const c = S.cells[S.pin.cell]; if (c) setTimeout(() => { if (!S.card.open && S.visible) runCarousel(c); }, 600); }
}, { threshold: .2 }).observe(hero);
document.addEventListener('visibilitychange', () => { if (document.hidden) atlas.pause(); else if (S.visible && !REDUCED) atlas.play().catch(() => {}); });

// ---- first night, then the pin -----------------------------------------------------------------
let looping = false;
const loop = () => { if (!looping) { looping = true; requestAnimationFrame(frame); } };
async function intro() {
  layout();
  loop();
  if (REDUCED || !F) {
    // a calm, still version: the lights are on, the pin rests on the table window
    const c = S.landing; S.mode = 'day'; S.cells.forEach(d => { d.light = 1; });
    Object.assign(S.pin, { cell: c.i, ...restPos(c), vis: 1, sill: 1 });
    S.wave.r = 99999; root.classList.remove('pre-pin'); setTheme('day'); copyDay.inert = false;
    switchBtn.setAttribute('aria-pressed', 'true');
    copyNight.querySelectorAll('.pre-flick').forEach(el => el.classList.remove('pre-flick'));
    S.busy = false;
    return;
  }
  await gate;   // the loading screen (assets/loader/): the night starts as its window opens onto the landing window
  if (LIT) {
    // the lights are already on: the pin still drops in and starts the films
    S.mode = 'day'; S.cells.forEach(d => { d.light = 1; }); S.wave.r = 99999;
    root.classList.remove('pre-pin'); setTheme('day'); copyDay.inert = false; switchBtn.setAttribute('aria-pressed', 'true');
    copyNight.querySelectorAll('.pre-flick').forEach(el => el.classList.remove('pre-flick'));
    await wait(.5);
    const c = S.landing, P = S.pin, to = restPos(c);
    Object.assign(P, { cell: c.i, x: to.x, y: -P.h - 60, vis: 1, sill: 0, sx: .9, sy: 1.16 });
    const tl = gsap.timeline();
    tl.to(P, { y: to.y, duration: .62, ease: 'power2.in' }).to(P, { sill: 1, duration: .2 }, .45)
      .to(P, { sx: 1.24, sy: .72, duration: .07, ease: 'power2.out' }, .62).to(P, { sx: 1, sy: 1, duration: .8, ease: 'elastic.out(1, .36)' }, .69);
    S.busy = false;
    await wait(.95);
    if (!S.card.open) runCarousel(c);
    return;
  }
  copyDay.inert = true;
  const lit = S.cells.filter(c => c.nightLit && !c.blind);
  const ox = S.L.w * .62, oy = S.L.h * .5;
  lit.sort((a, b) => (Math.hypot(a.rect.x - ox, a.rect.y - oy) + rand() * 420) - (Math.hypot(b.rect.x - ox, b.rect.y - oy) + rand() * 420));
  lit.forEach((c, k) => flickCell(c, true, .15 + k * (1.25 / lit.length) + rand() * .1));
  const [w1, w2] = copyNight.querySelectorAll('.h1 span'), sub = copyNight.querySelector('.hero-sub');
  flick(w1, .35); flick(w2, .6); flick(sub, 1.05);
  await wait(1.85);
  S.busy = false;
  if (S.mode === 'night') { S.busy = true; await dropPin(S.landing); S.busy = false; }
  if (S.mode === 'day' && !S.card.open && S.pin.cell === S.landing.i) runCarousel(S.landing);
}
let started = false;
const start = () => { if (started) return; started = true; intro(); };
const gate = window.VZLoader ? window.VZLoader.go : Promise.resolve();
const booted = Promise.all([document.fonts.ready, new Promise(r => { atlas.addEventListener('canplay', r, { once: true }); setTimeout(r, 1600); })]);
booted.then(start);
// the loader's dot lands on the window the pin will land on, and the façade comes forward through it. Behind the
// loader the façade draws at once (its first render compiles its shaders, a long task) and only then tells the loader,
// which brings its paper in once the page runs smoothly
const register = () => window.VZLoader?.set({
  focus: () => { const c = S.landing, hr = hero.getBoundingClientRect(); return c && { x: hr.left + c.rect.x + c.rect.w / 2, y: hr.top + c.rect.y + c.rect.h / 2 }; },
  lift: hero, ready: booted,
});
if (window.VZLoader?.active) { layout(); loop(); requestAnimationFrame(() => requestAnimationFrame(register)); } else register();
atlas.play().catch(() => {});
if (!REDUCED) prefetchCut('../assets/', CLIPS[ORDER[0]].id);   // the first window's film

let rz;
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    if (!started) return;
    const w = hero.clientWidth; if (S.L && Math.abs(w - S.L.w) < 2 && Math.abs(hero.clientHeight - S.L.h) < 120) return;
    stopCarousel(); closeCard(true);
    const day = S.mode === 'day';
    layout();
    S.cells.forEach(c => { c.light = day ? 1 : (c.nightLit ? 1 : 0); });
    const c = S.landing;
    if (S.pin.vis) Object.assign(S.pin, { cell: c.i, ...restPos(c), sill: 1, s: 1, onCard: 0 });
    if (day) { S.wave.r = 99999; setTimeout(() => runCarousel(c), 800); }
  }, 250);
});

switchBtn.addEventListener('click', async () => {
  if (S.busy) return;
  if (scrollY > 20) {
    scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    await new Promise(r => { const t0 = now(); const k = () => (scrollY < 4 || now() - t0 > 1.8) ? r() : requestAnimationFrame(k); k(); });
    await wait(.15);
  }
  if (S.mode === 'day') nightAgain();
  else { const dark = S.cells.filter(d => d.visible && d.light < .5); dropAndLight(dark.includes(S.landing) ? S.landing : dark[0] || S.landing); }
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
    storyTick(); themeTick();
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();
