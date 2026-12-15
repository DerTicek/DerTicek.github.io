// VIBEZ · Paper Studio · the site's iPhones: one shared phone, the film's own, in real 3D.
//
// Every phone on the site (not the Pin Ring's, not the footer's end card) is the same object: the film's phone
// (storyboard/tools/v7/devices.py) in modern iPhone proportions. It is built from three layers on the phone's own
// element, which keeps its place and size in the section:
//   .p3d-shell   the phone drawn in CSS (champagne band, black glass): what shows before the 3D is ready, without
//                WebGL, and in reduced data; it matches the 3D's rest pose so the hand-over is invisible
//   .p3d-body    a 2D canvas the shared studio (js/phone3d-gl.js: ONE WebGL context for the whole page) draws the
//                3D body into: the band and its rims with real reflections, the glass, the side buttons
//   .p3d-face    the screen: the page's own media element (img/video, untouched, whatever the films put there) and
//                anything else that lived on the phone (the venue screen's numbered marks), plus the island and the
//                glass's sheen; turned in CSS 3D by exactly the pose the canvas was drawn with, so it stays as
//                crisp as the page and never needs a texture upload
// The pose answers each place gently: a page-wide camera (a phone below the middle of the screen shows its top
// edge, one to the right its left band), a lean toward a fine pointer, and per place:
//   stand     (default) the above
//   reel      the sideways reel of screens: the turn follows the phone across the screen, like a carousel
//   specimen  the labelled venue screen: the phone holds still (its marks and hairlines stay true), the studio's
//             light moves round it instead
//   drop      the four steps on the home page: as a screen drops into place it rocks once on its base
// Off screen nothing runs; the loop parks when every phone has settled; reduced motion: the rest pose, still.
// Hooks: window.__phones (the list), ?nophone3d keeps the CSS phones.
// (fx-exploded, 7 Dec) A page may drive one phone itself: el.__p3d.force = { rx, ry, rz, ex, ey, snap, lens } then
// window.__phone3d.wake() (or .render(el): drawn at once, in the caller's frame); .natural(el) reads its undriven pose. rz is a roll about the phone's own axis (three.js Euler YXZ, as rx and ry); snap: true
// skips the spring (the pose is exactly the one given, this frame); lens: the camera distance in phone heights
// (default 3.1; a large one is near orthographic). Every phone that is not driven this way behaves exactly as before
// (no roll, the same spring, the same lens, the same transform strings).
// (fx-journey, 7 Dec round four) A page may also park a phone: window.__phone3d.park(el) stops drawing it and gives its
// canvas back (its element, screen and marks stay where they are: the page shows another phone in its place); park(el,
// false) lets it go again. A phone nobody parks is drawn exactly as before.
// (fx-exploded, 7 Dec round five) A page may keep a driven phone drawn: window.__phone3d.keep(el) counts it as near
// and never gives its canvas back, even where the observers cannot see it (moved out past a scroller's clip by its
// own transform, as the reel's five are while they are dealt in from the screen's edge); keep(el, false) hands it
// back to the observers. While a phone is driven its CSS shell (under the 3D body) turns with it too, so whatever is
// still showing of it is never left at an old pose. A phone nobody keeps or drives is drawn exactly as before.

import { settled } from './settle.js';
import { PHONE } from './phone-gate.js';

const ASPECT = 0.715 / 1.486;                                   // G.W / G.H in phone3d-gl.js
const REST = { rx: 0.035, ry: 0.1 };                            // a hair from above, the lit left band just showing
const PLACES = [                                                // where the phones are, and how each moves
  { sel: '.ap-info-phone', mode: 'specimen' },
  { sel: '.ap-sc .ap-phone', mode: 'reel' },
  { sel: '.hs-how .stops .screen', mode: 'drop' },
  { sel: '.ap-phone', mode: 'stand' },
  { sel: '[data-phone3d]', mode: null },                       // data-phone3d="stand|reel|specimen|drop"
];

const q = new URLSearchParams(location.search);
const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const phones = [];
let studio = null, studioP = null, raf = 0, last = 0, losses = 0;
// (12 Dec, Adrian on his iPhone: "Screen by screen ... as the iphones appear is a bit laggy at least on phones") the
// reel's arrival redraws five to seven phones every frame, each near a megapixel at 3x, each copied out of the one WebGL
// canvas (a copy takes the whole shared buffer: Safari's dearest step). On phones, a phone drawn again within MOVE_MS of
// its last draw is moving: it is drawn at LO of its size into a buffer that small, and stretched on the copy (the
// screen itself is the page's own image, always sharp: only the band and glass soften, and only in motion). SHARP_MS
// after the last such draw every phone drawn small is drawn again at full size. And a third of those draws turned the
// phone by less than EPS (0.06 degrees, a tenth of a px at its edge): on phones the body waits for EPS of turn (its
// face, in CSS, still takes every frame's pose). Desktops: as before.
const LO = PHONE && !q.has('p3dfull') ? 0.66 : 1, MOVE_MS = 120, HOLD_MS = 300, SHARP_MS = 300, EPS = LO < 1 ? 1e-3 : 1.5e-5;
let motionUntil = 0, sharpT = 0;
const lo = () => LO < 1 && performance.now() < motionUntil;
// the shared buffer fits the phones near the screen (at LO while anything moves)
function fitStudio() {
  if (!studio) return;
  const k = lo() ? LO : 1;
  let W = 0, H = 0;
  for (const p of phones) if (p.near && p.dw) { W = Math.max(W, Math.round(p.dw * k)); H = Math.max(H, Math.round(p.dh * k)); }
  studio.fit(W, H);
}
function sharpen() {
  sharpT = 0;
  if (lo()) { sharpT = setTimeout(sharpen, SHARP_MS); return; }
  fitStudio();
  for (const p of phones) {
    if (!p.drawn?.lo) continue;
    p.drawn = null;
    if (p.vis && p.near && !p.parked) draw(p);
  }
}
let px = null, py = null;                                       // the pointer (fine pointers only), null when away

function mount(el, mode) {
  if (el.__p3d) return;
  const p = { el, mode, vis: false, near: false, live: false, w: 0, h: 0, cw: 0, ch: 0, dw: 0, dh: 0, P: 0,
    x: { rx: REST.rx, ry: REST.ry, rz: 0, ex: 0, ey: 0 }, v: { rx: 0, ry: 0, rz: 0, ex: 0, ey: 0 }, drawn: null, kick: 0 };
  el.__p3d = p;
  el.classList.add('p3d');
  el.dataset.p3d = mode;
  const face = document.createElement('div');
  face.className = 'p3d-face';
  while (el.firstChild) face.appendChild(el.firstChild);        // the screen's own element(s), moved, not copied
  const isl = document.createElement('span'); isl.className = 'p3d-island'; isl.setAttribute('aria-hidden', 'true');
  const glare = document.createElement('span'); glare.className = 'p3d-glare'; glare.setAttribute('aria-hidden', 'true');
  const sheen = document.createElement('i'); glare.append(sheen);
  face.append(isl, glare);
  const mk = (tag, cls) => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
  const cast = mk('span', 'p3d-cast'), contact = mk('span', 'p3d-contact'), shell = mk('span', 'p3d-shell'), cv = mk('canvas', 'p3d-body');
  el.append(cast, contact, shell, cv, face);
  Object.assign(p, { face, sheen, shell, cv, ctx: null });
  measure(p);
  pose(p, true);
  apply(p);
  phones.push(p);
  return p;
}

// sizes: the element's layout box (transforms aside), the canvas's CSS and device size, the CSS perspective
function measure(p, dw, dh) {
  if (p.parked) return;                                         // (a parked phone keeps no canvas)
  const w = p.el.offsetWidth, h = p.el.offsetHeight;
  if (!w || !h) return;
  p.w = w; p.h = h;
  p.cw = p.cv.offsetWidth || w * 1.12; p.ch = p.cv.offsetHeight || h * 1.06;
  const dpr = devicePixelRatio || 1;
  // the canvas's exact device px (ResizeObserver), kept; an emulated pixel density (DevTools' device mode, a
  // screenshot service) reports CSS px there, which would draw the phone at 1x: then use CSS px × dpr (audit)
  if (dw) { const ok = Math.abs(dw - p.cw * dpr) <= dpr + 1; p.devW = ok ? dw : 0; p.devH = ok ? dh : 0; }
  let DW = p.devW || Math.round(p.cw * dpr), DH = p.devH || Math.round(p.ch * dpr);
  const cap = 1.7e6;                                            // device px per phone canvas, at most
  if (DW * DH > cap) { const s = Math.sqrt(cap / (DW * DH)); DW = Math.round(DW * s); DH = Math.round(DH * s); }
  if (DW !== p.dw || DH !== p.dh) { p.dw = p.cv.width = DW; p.dh = p.cv.height = DH; p.drawn = null; }
  p.P = Math.round(h * 3.1);                                    // a long lens: the face barely foreshortens
  p.Pshown = lensP(p);
  p.el.style.setProperty('--p3d-p', `${p.Pshown}px`);
  p.el.style.setProperty('--p3d-w', `${w}px`);
}

// the pose each phone is heading for, from where it is on the screen, the pointer and its place
function target(p) {
  if (p.force) return { rz: 0, ...p.force };
  const t = { rx: REST.rx, ry: REST.ry, rz: 0, ex: 0, ey: 0 };
  if (reducedMQ.matches) return t;
  const r = where(p);
  if (!r.width) return t;
  const vw = innerWidth, vh = innerHeight;
  const dx = clamp((r.left + r.width / 2 - vw / 2) / vw, -0.8, 0.8);
  const dy = clamp((r.top + r.height / 2 - vh / 2) / vh, -0.8, 0.8);
  let lx = 0, ly = 0;                                           // the lean toward the pointer (-1..1 over a phone's reach)
  if (px !== null && fineMQ.matches) {
    const reach = Math.max(420, r.width * 2.4);
    lx = clamp((px - (r.left + r.width / 2)) / reach, -1, 1);
    ly = clamp((py - (r.top + r.height / 2)) / reach, -1, 1);
  }
  if (p.mode === 'specimen') {                                  // holds still; the light comes round it
    t.ex = lx * 0.55 + dx * 0.4;
    t.ey = ly * 0.22 - dy * 0.3;
    return t;
  }
  const k = p.mode === 'reel' ? { x: 0.62, y: 0.14, lx: 0.12, ly: 0.06 } : { x: 0.3, y: 0.24, lx: 0.16, ly: 0.09 };
  t.ry = REST.ry + dx * k.x + lx * k.lx;
  t.rx = REST.rx + dy * k.y + ly * k.ly;
  return t;
}

// where the phone is on the screen. The reel moves sideways under a held section, so it is read every frame; the
// others move only with the page, so their place on the page is kept and the scroll subtracted (no layout reads
// in the middle of other scripts' frames), refreshed every half second and whenever sizes change
function where(p) {
  if (p.mode === 'reel' || !p.box || ++p.boxAge > 30) {
    const r = p.el.getBoundingClientRect();
    p.box = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; p.boxAge = 0;
    return r;
  }
  return { left: p.box.x - scrollX, top: p.box.y - scrollY, width: p.box.w, height: p.box.h };
}

// springs (per axis): a = w^2 (target - x) - 2 z w v
const OM = 2 * Math.PI * 1.15, ZE = 0.86;
function pose(p, snap, dt = 0) {
  const t = target(p);
  if (p.force?.snap) snap = true;                               // a driven phone: exactly the pose it was given
  let moving = false;
  for (const a of ['rx', 'ry', 'rz', 'ex', 'ey']) {
    if (snap) { p.x[a] = t[a]; p.v[a] = 0; continue; }
    const acc = OM * OM * (t[a] - p.x[a]) - 2 * ZE * OM * p.v[a];
    p.v[a] += acc * dt; p.x[a] += p.v[a] * dt;
    if (Math.abs(t[a] - p.x[a]) > 2e-5 || Math.abs(p.v[a]) > 4e-4) moving = true;
    else { p.x[a] = t[a]; p.v[a] = 0; }
  }
  return moving;
}

// the face (CSS 3D) and the glass's sheen follow the pose; the body is drawn with the same numbers
function apply(p) {
  const { rx, ry, rz, ex, ey } = p.x;
  // (a roll only where a page drives one: CSS turns about z the other way round from three.js)
  const tf = `rotateY(${ry.toFixed(5)}rad) rotateX(${(-rx).toFixed(5)}rad)` + (rz ? ` rotateZ(${(-rz).toFixed(5)}rad)` : '');
  const P = lensP(p);
  if (P && P !== p.Pshown) { p.Pshown = P; p.el.style.setProperty('--p3d-p', `${P}px`); }
  p.face.style.transform = tf;
  if (!p.live || p.force) p.shell.style.transform = tf;      // (driven: it may still be showing, it keeps up)
  // the sheen is the key light's reflection: it slides across the glass twice as fast as the glass turns
  const sx = (ry - REST.ry) * 2 + ex, sy = (rx - REST.rx) * 2 - ey;
  p.sheen.style.transform = `translate3d(${(sx * 38).toFixed(2)}%, ${(sy * 30).toFixed(2)}%, 0)`;
}

// the camera distance (px): a long lens (3.1 phone heights), or a driven phone's own
function lensP(p) { return p.force?.lens ? Math.round(p.h * p.force.lens) : p.P; }

function draw(p) {
  if (!studio || studio.lost || p.parked) return;
  if (!p.dw) measure(p);                                        // released far away, or never sized: size it now
  if (!p.dw) return;
  const d = p.drawn, x = p.x, P = lensP(p);
  if (d && d.P === P && Math.abs(d.rx - x.rx) + Math.abs(d.ry - x.ry) + Math.abs(d.rz - x.rz) + Math.abs(d.ex - x.ex) + Math.abs(d.ey - x.ey) < EPS) return;
  if (!p.ctx) p.ctx = p.cv.getContext('2d');
  stats.draws++;
  let s = 1;
  if (LO < 1) {
    const now = performance.now();
    if (p.lastDraw && now - p.lastDraw < MOVE_MS) { const was = lo(); motionUntil = now + HOLD_MS; if (!was) fitStudio(); }
    p.lastDraw = now;
    if (lo()) { s = LO; stats.lo++; clearTimeout(sharpT); sharpT = setTimeout(sharpen, SHARP_MS); }
  }
  studio.draw({ ctx: p.ctx, w: p.dw, h: p.dh, cw: p.cw, ch: p.ch, ew: p.w, P, rx: x.rx, ry: x.ry, rz: x.rz, ex: x.ex, ey: x.ey, s });
  p.drawn = { ...x, P, lo: s < 1 };
  if (!p.live) {
    p.live = true;
    if (p.kept) p.el.classList.add('is-live');                  // (kept: at once)
    else requestAnimationFrame(() => p.el.classList.add('is-live'));
  }
}

const stats = { ticks: 0, draws: 0, lo: 0, ms: 0, max: 0 };
function tick(now) {
  raf = 0;
  const t0 = performance.now();
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
  last = now;
  let busy = false;
  fitStudio();                                                   // the shared buffer fits the phones near the screen
  for (const p of phones) {
    if (!p.vis || p.parked) continue;
    if (p.kick) { p.v.rx += p.kick; p.kick = 0; }
    const m = pose(p, reducedMQ.matches, dt);
    apply(p);
    draw(p);
    busy ||= m;
  }
  const ms = performance.now() - t0;
  stats.ticks++; stats.ms += ms; if (ms > stats.max) stats.max = ms;
  if (busy) wake(); else last = 0;
}
function wake() { if (!raf) raf = requestAnimationFrame(tick); }

// the studio: made once, when the first phone comes near (three.js is fetched then, not with the page)
function needStudio() {
  if (studio || studioP || q.has('nophone3d')) return;
  // (11 Dec, the speed pass) not before the page has settled (js/settle.js): the studio's WebGL context is a GPU start-up
  // (50-900 ms of main thread measured on the page's first task). The CSS phones, in the same pose, stand until then.
  studioP = settled.then(() => import('./phone3d-gl.js')).then(async ({ createStudio }) => {
    let s;
    try {
      s = createStudio({ onLost: lost });
    } catch (e) { console.warn('[phone3d] no WebGL: the CSS phones stay', e); return; }
    // (11 Dec, the speed pass) taken into use once its programs are linked (off the main thread where the browser can);
    // the CSS phones, in the same pose, stand until then
    await s.ready;
    if (s.lost) return;
    studio = s;
    for (const p of phones) if (p.near) { pose(p, true); apply(p); draw(p); }
  }).catch((e) => console.warn('[phone3d]', e));
}
function lost() {                                               // the context went: the CSS phones, then (twice at most) a new one
  if (parking > 0) { parking--; return; }                       // (given back on purpose, below: not a loss)
  for (const p of phones) { p.live = false; p.drawn = null; p.el.classList.remove('is-live'); }
  studio = null;
  if (++losses <= 2) { studioP = null; setTimeout(() => { if (phones.some((p) => p.near)) needStudio(); }, 1500); }
  wake();
}
// a phone far off the screen gives its canvas back (GPU memory on phones); it is drawn again on the way in
function release(p) {
  if (!p.dw) return;
  p.cv.width = p.cv.height = 0; p.dw = p.dh = 0;
  p.live = false; p.drawn = null; p.el.classList.remove('is-live');
}
// (13 Dec, Adrian's iPhone: a fast scroll down the app page ran Safari out of memory: every scene passed stayed alive)
// phones: once no phone is within reach the studio goes too (its context, buffer, light and shapes); the next phone to
// come near makes it again (needStudio). ?glpark=0 keeps it, as before.
let parking = 0;
function parkStudio() {
  if (!PHONE || q.get('glpark') === '0' || !studio || phones.some((p) => p.ioFar || p.kept)) return;
  const s = studio;
  studio = null; studioP = null;
  for (const p of phones) { p.live = false; p.drawn = null; p.el.classList.remove('is-live'); }
  parking++;
  try { s.dispose(); s.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { parking = 0; }
}

function init() {
  const found = new Map();
  for (const pl of PLACES) {
    document.querySelectorAll(pl.sel).forEach((el) => {
      if (!found.has(el)) found.set(el, pl.mode || (['stand', 'reel', 'specimen', 'drop'].includes(el.dataset.phone3d) ? el.dataset.phone3d : 'stand'));
    });
  }
  if (!found.size) return;
  found.forEach((mode, el) => mount(el, mode));

  const near = new IntersectionObserver((es) => es.forEach((e) => {
    const p = e.target.__p3d; p.ioNear = e.isIntersecting; p.near = p.ioNear || !!p.kept; p.box = null;
    if (p.near) { needStudio(); if (studio) { measure(p); pose(p, true); apply(p); draw(p); } }
  }), { rootMargin: '700px 0px 700px 0px' });
  const far = new IntersectionObserver((es) => { es.forEach((e) => { const p = e.target.__p3d; p.ioFar = e.isIntersecting; if (!p.ioFar && !p.kept) release(p); }); parkStudio(); },
    { rootMargin: '2400px 0px 2400px 0px' });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    const p = e.target.__p3d; p.vis = e.isIntersecting;
    if (p.vis) wake();
  }), { rootMargin: '80px 0px 80px 0px' });
  const ro = new ResizeObserver((es) => es.forEach((e) => {
    const p = (e.target.__p3d || e.target.parentElement.__p3d);
    if (!p) return;
    const dp = e.devicePixelContentBoxSize?.[0];
    if (e.target === p.cv && dp) measure(p, dp.inlineSize, dp.blockSize); else measure(p);
    p.drawn = null; p.box = null;
    if (p.near) { apply(p); draw(p); }
    if (p.vis) wake();
  }));
  for (const p of phones) {
    near.observe(p.el); seen.observe(p.el); far.observe(p.el);
    try { ro.observe(p.cv, { box: 'device-pixel-content-box' }); } catch { ro.observe(p.cv); }
    // the home page's steps: when a screen drops into place (its step turns .is-on) it rocks once on its base
    if (p.mode === 'drop') {
      const li = p.el.closest('li');
      if (li) {
        let on = li.classList.contains('is-on');
        new MutationObserver(() => {
          const now = li.classList.contains('is-on');
          if (now && !on && !reducedMQ.matches) { p.kick = -1.6; p.box = null; wake(); }
          on = now;
        }).observe(li, { attributes: true, attributeFilter: ['class'] });
      }
    }
  }

  addEventListener('scroll', wake, { passive: true, capture: true });   // the page, and the reel's own swipe
  addEventListener('resize', () => { for (const p of phones) p.box = null; wake(); }, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { px = e.clientX; py = e.clientY; wake(); } }, { passive: true });
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) { px = py = null; wake(); } }, { passive: true });
  addEventListener('blur', () => { px = py = null; wake(); });
  reducedMQ.addEventListener?.('change', () => { for (const p of phones) { pose(p, true); apply(p); p.drawn = null; draw(p); } });
  window.__phones = phones;
  // test hook: __phone3d.hold(i, {rx, ry, ex, ey}) holds phone i in a pose (null lets it go)
  window.__phone3d = { phones, stats, get studio() { return studio; }, hold(i, f) { const p = phones[i]; p.force = f && { rx: REST.rx, ry: REST.ry, ex: 0, ey: 0, ...f }; wake(); },
    wake() { for (const p of phones) p.box = null; wake(); },
    // (fx-exploded) a driven phone drawn now, inside the caller's own frame: its pose, face and body all this frame
    render(el) { const p = el?.__p3d; if (!p?.force) return; pose(p, true); apply(p); if (p.near) draw(p); },
    // (fx-exploded) the pose a driven phone would have if nobody drove it (read only): let go at exactly it, it does not move
    natural(el) { const p = el?.__p3d; if (!p) return null; const f = p.force; p.force = null; const t = target(p); p.force = f; return t; },
    // (fx-journey) park a phone (not drawn, canvas given back) or let it go again
    park(el, on = true) { const p = el?.__p3d; if (!p) return; p.parked = !!on; if (on) release(p); else { p.box = null; p.drawn = null; wake(); } },
    // (fx-exploded) keep a phone drawn wherever it is (see the top), or hand it back to the observers
    keep(el, on = true) {
      const p = el?.__p3d; if (!p || !!p.kept === !!on) return;
      p.kept = !!on;
      p.el.classList.toggle('p3d-kept', p.kept);                  // (its body comes in at once, no cross-fade from the shell)
      if (on) { p.near = true; needStudio(); if (studio) { measure(p); pose(p, true); apply(p); draw(p); if (p.live) p.el.classList.add('is-live'); } }
      else { p.near = !!p.ioNear; if (p.ioFar === false) release(p); }
      wake();
    } };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
