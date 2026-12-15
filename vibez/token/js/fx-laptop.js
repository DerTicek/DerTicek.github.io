// VIBEZ · Paper Studio · fx-laptop: the footer's laptop opens as the footer comes up, and shuts again on the way back
// (Adrian, 8 Dec: "make the footer laptop open as you scroll down").
//
// The end card's still (img/shell/end-devices-*.webp, .sf-film img) is today's picture and stays the poster: it shows
// until the frames are in, with reduced motion, and wherever AVIF does not decode. Over it a canvas draws the same
// picture from the film's own scene rendered again at 56 lid angles (tools/fx_laptop/: the end card's Blender scene,
// camera, light, passes and border; shut at 0.4 deg, open at R6's approved 109 deg). The scroll picks the frame. As in
// the film (r6.py: "the laptop comes up out of the paper, shut; its lid swings open; the screen lights") the screen is
// dark while the lid swings and lights over the last part of the scroll; the last frame is the still itself.
//
// Frames: img/fx-laptop/lid.json, <tier>/frames.js and <tier>/s<N>.avif (56 frames; 29 on phones). Like a video's key
// and in-between frames, but random access: a keyframe keeps only what differs from the open picture, any other frame
// only what differs from its nearest keyframe, as horizontal bands packed into a few sheets and drawn 1:1 over the
// still (the soft shadow away from any object at a quarter of the resolution; tools/fx_laptop/pack.py). Three tiers,
// by the device pixels the picture takes: 1444, 1156 and 722 px wide (desktop at 2x, phones at 3x and 1280 at 2x, 1x).
// Loaded by js/site.js when the footer is near.
//
// fx-invite (9 Dec, Adrian: "in some subpage/s we have the envelope ... add the same effect as the laptop to that so it
// opens as we scroll down to the footer"): the token footer's invitation (img/shell/end-invite-*.webp) runs on the same
// engine. Its frames are the film's own opening of the envelope (r6.py, S22), rendered again in the still's scene
// (tools/fx_invite/): shut and sealed, the flap swings open (the seal crosses to its open face edge-on, as in the film),
// then the card slides out over the flap to today's picture. The last frame is the still itself. The swinging flap
// rises above the open picture and its long shadow falls up and to the right, so that canvas reaches past the still's
// box (the tier's `top` rows and `right` columns; the still keeps its own box). Touch screens use every other frame
// (the tier marked for: 'touch').

import { unpack } from './unpack.js';

const SUBJECTS = {
  // the laptop: the lid is open at 84% of the way, the screen lights over the rest; the way starts once the shut
  // laptop is wholly in view (the picture's 85% line at the screen's bottom)
  devices: { dir: '../img/fx-laptop/', man: 'lid.json', pLast: 0.84, from: 0.85, to: 0.45 },
  // the invitation: open (the still) at the end of the way; the shut envelope lies in the picture's lower part, so the
  // way starts once that is wholly in view (the picture's 94% line); two moves (the flap, then the card), so a little
  // more way: done once the picture's centre is at 40% of the screen's height
  invite: { dir: '../img/fx-invite/', man: 'env.json', pLast: 1, from: 0.94, to: 0.40 },
};
let CFG, DIR;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(pointer: fine)').matches;
// s: the frame follows the scroll this closely (a touch of smoothing: frames blend anyway, and Lenis already smooths
// the wheel; never enough to trail a fast scroll)
const TAU = fine ? 0.022 : 0.04;
const IDLE = 0.14;      // s without scrolling: the frame settles on the nearest whole frame (no blend at rest)

let film, img, man, T, sheets, cv, g, plate, cache, state = 'idle', raf = 0, near = false, ioNear, ioFar, farT = 0;
let shown = -1, dDisp = 0, dTarget = 0, lastT = 0, movedAt = 0, prevTarget = -1, loadGen = 0;
let lastSY = NaN, lastVH = 0, skip = 0, lastTgt = 0;

export default function mount(el) {
  if (film || !el) return;
  img = el.querySelector('img');
  const m = /end-(devices|invite)/.exec(img?.getAttribute('src') || '');
  if (!m) return;
  CFG = SUBJECTS[m[1]]; DIR = new URL(CFG.dir, import.meta.url);
  film = el;
  if (![...document.styleSheets].some((s) => (s.href || s.ownerNode?.dataset?.href || '').endsWith('css/fx-laptop.css'))) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/fx-laptop.css', import.meta.url).href;
    document.head.appendChild(l);
  }
  // near (two screens away): load and run; far (four screens away) for a while: let the frames go (memory)
  ioNear = new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (near) { clearTimeout(farT); if (state === 'idle' && !RM.matches) load(); }
    syncLoop();
  }, { rootMargin: '200% 0px 200% 0px' });
  ioFar = new IntersectionObserver(([e]) => {
    clearTimeout(farT);
    if (!e.isIntersecting) farT = setTimeout(release, 6000);
  }, { rootMargin: '400% 0px 400% 0px' });
  ioNear.observe(film); ioFar.observe(film);
  document.addEventListener('visibilitychange', syncLoop);
  document.addEventListener('vz:menu', syncLoop);
  addEventListener('scroll', syncLoop, { passive: true });
  const shifted = () => { lastSY = NaN; syncLoop(); };
  const boxes = new ResizeObserver(shifted);
  boxes.observe(film);
  boxes.observe(document.body);
  // A child fading or rising does not move the measured container.
  const moved = e => { if (e.target === film) shifted(); };
  film.addEventListener('transitionend', moved);
  film.addEventListener('animationend', moved);
  RM.addEventListener?.('change', () => { if (RM.matches) release(); else if (near) load(); });
  let rz = 0;
  addEventListener('resize', () => { shifted(); clearTimeout(rz); rz = setTimeout(onResize, 200); });
}

// ------------------------------------------------------------------------------------------------ loading
const want = () => (film.offsetWidth || 1) * Math.min(window.devicePixelRatio || 1, 3);
function pickTier(m) {
  // (a tier may be only for touch screens or only for the rest: `for`)
  const sw = (t) => t.w - (t.right || 0);                 // (the still's own width in the tier)
  const ts = m.tiers.filter((t) => !t.for || t.for === (fine ? 'fine' : 'touch')).sort((a, b) => sw(a) - sw(b)), need = want() * 0.96;
  return ts.find((t) => sw(t) >= need) || ts[ts.length - 1];
}
async function load() {
  const gen = ++loadGen;
  state = 'loading';
  try {
    man = man || await fetch(new URL(CFG.man, DIR)).then((r) => r.json());
    const tier = pickTier(man);
    // (room past the still's box: rows above it and columns to its right, where the envelope's flap and its shadow go)
    const top = tier.top || 0, sh = tier.h - top, sw = tier.w - (tier.right || 0);
    const stillSrc = new URL(img.getAttribute('src').replace(/-1x\.webp/, sw > man.still[0] / 2 ? '-2x.webp' : '-1x.webp'), img.baseURI).href;
    const fr = import(new URL(`${tier.dir}/frames.js`, DIR).href).then((m) => m.default);
    // (the still, resized to the tier off the main thread where the browser can; else drawn and resized below)
    const size = { resizeWidth: sw, resizeHeight: sh, resizeQuality: 'high' };
    const sized = unpack(stillSrc, size).catch(() => {
      const still = new Image(); still.decoding = 'async'; still.src = stillSrc;
      return still.decode().then(() => createImageBitmap(still, size).catch(() => still));
    });
    const bms = await Promise.all([fr, sized, ...tier.sheets.map(async (s) => {
      const r = await fetch(new URL(`${tier.dir}/${s.f}`, DIR), { priority: 'low' });
      if (!r.ok) throw new Error(r.status);
      return createImageBitmap(await r.blob());
    })]);
    if (gen !== loadGen) { bms.slice(1).forEach((b) => b.close?.()); return; }
    T = { ...tier, frames: bms[0] }; sheets = bms.slice(2);
    // (the setup is spread over a few animation frames, so it never costs a dropped frame while the page scrolls)
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    await nextFrame();
    if (gen !== loadGen) { bms[1].close?.(); return; }
    // the canvas: the still's box at this tier, laid over the still (css/fx-laptop.css)
    cv = document.createElement('canvas');
    cv.className = 'fxl-cv'; cv.width = T.w; cv.height = T.h; cv.setAttribute('aria-hidden', 'true');
    if (top || sw < T.w) {      // the canvas reaches past the still's box; the still's own box stays where the img is
      cv.style.top = `${-100 * top / sh}%`; cv.style.height = `${100 * T.h / sh}%`; cv.style.width = `${100 * T.w / sw}%`;
      cv.style.transformOrigin = `${100 * 0.5 * sw / T.w}% ${100 * (top + 0.85 * sh) / T.h}%`;
    }
    g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bms[1], 0, top, sw, sh);
    bms[1].close?.();
    await nextFrame();
    if (gen !== loadGen) return;
    // the region frames draw into, as the still shows it (the plate: the lit, open laptop, past the last lid frame)
    const [rx, ry, rw, rh] = T.region;
    plate = document.createElement('canvas'); plate.width = rw; plate.height = rh;
    plate.getContext('2d').drawImage(cv, rx, ry, rw, rh, 0, 0, rw, rh);
    cache = new Map();
    // every sheet goes to the GPU now, one a frame, off screen, not on the first frame that needs it
    const warm = plate.getContext('2d');
    for (const sh of sheets) {
      await nextFrame();
      if (gen !== loadGen) return;
      warm.drawImage(sh, 0, 0, 1, 1, 0, 0, 1, 1);
    }
    warm.clearRect(0, 0, 1, 1); warm.drawImage(cv, rx, ry, 1, 1, 0, 0, 1, 1);      // (and the plate's pixel back)
    await nextFrame();
    if (gen !== loadGen) return;
    film.appendChild(cv);
    state = 'ready';
    shown = -1; lastT = performance.now(); lastSY = NaN;
    dTarget = dDisp = targetNow();
    syncLoop();
  } catch (err) {
    if (gen === loadGen) { state = 'off'; console.info('fx-laptop: the still stays', err?.message || err); }
  }
}
function release() {
  loadGen++;
  if (state === 'off') return;
  sheets?.forEach((b) => b.close?.());
  sheets = null; cache = null; plate = null; g = null;
  cv?.remove(); cv = null;
  film?.classList.remove('fxl-on');
  state = 'idle'; shown = -1;
  syncLoop();
}
function onResize() {
  if (!man || state !== 'ready') return;
  const t = pickTier(man);
  if (t.w > T.w) { release(); if (near && !RM.matches) load(); }     // a bigger screen: the next tier up
}

// ------------------------------------------------------------------------------------------------ the scroll
// p: 0 until the shut laptop is wholly in view (the picture's 85% line, below the laptop's front edge, at the screen's
// bottom), 1 once the end card has settled (the picture's centre at 45% of the screen's height; the whole end card is
// in view by then at every size). Never less than 30% of the screen's height, and at the page's very bottom p reaches
// 1 whatever the size. (The lines are CFG.from / CFG.to: the invitation's are its own, see SUBJECTS.)
function progress() {
  const r = film.getBoundingClientRect(), vh = innerHeight, h = r.height || 1;
  let start = vh - CFG.from * h, end = CFG.to * vh - 0.5 * h;
  const topAtMax = r.top - (document.documentElement.scrollHeight - vh - scrollY);
  if (end < topAtMax + 2) end = topAtMax + 2;
  if (start - end < 0.3 * vh) start = end + 0.3 * vh;
  return Math.min(1, Math.max(0, (start - r.top) / (start - end)));
}
// The lid's pace follows the scroll along its path on screen (T.pos: each frame's place on it, 0..1; the renders are
// spaced evenly along it), eased in and out a little at its ends. Index 0..L = the lid (L = open, the screen dark);
// L + 1 = the still (the screen lit). The invitation: index 0..n-1 = the frames, n = the still, all on the path (its
// T.pos has the still's place last).
const ease = (x) => x + 0.55 * (x * x * (3 - 2 * x) - x);
function targetNow() {
  const p = progress(), pos = T.pos, L = pos.length - 1, P = CFG.pLast;
  if (P < 1 && p >= P) return (T.n - 1) + (p - P) / (1 - P);
  const q = ease(p / P);
  let k = 0;
  while (k < L - 1 && pos[k + 1] <= q) k++;
  return k + Math.min(1, Math.max(0, (q - pos[k]) / (pos[k + 1] - pos[k])));
}

// ------------------------------------------------------------------------------------------------ drawing
function compose(k) {
  if (k >= T.n) return plate;
  let c = cache.get(k);
  if (c) { cache.delete(k); cache.set(k, c); return c; }
  if (cache.size >= 3) { const [k0, c0] = cache.entries().next().value; cache.delete(k0); c = c0; }
  else { c = document.createElement('canvas'); c.width = plate.width; c.height = plate.height; }
  const x = c.getContext('2d'), [rx, ry] = T.region, fr = T.frames[k];
  x.globalCompositeOperation = 'copy';
  x.drawImage(plate, 0, 0);
  x.globalCompositeOperation = 'source-over';
  // a keyframe is kept against the still; any other frame against its keyframe, so that goes in first
  // (a part with an eighth number is soft shadow kept at 1/L of the resolution: drawn L times bigger)
  for (const parts of fr.r >= 0 ? [T.frames[fr.r].p, fr.p] : [fr.p]) {
    for (const [s, sx, sy, w, h, dx, dy, L = 1] of parts) {
      x.clearRect(dx - rx, dy - ry, w * L, h * L);
      x.drawImage(sheets[s], sx, sy, w, h, dx - rx, dy - ry, w * L, h * L);
    }
  }
  cache.set(k, c);
  return c;
}
function draw(d) {
  const top = T.n;                     // (the index past the last lid frame: the still, the plate)
  d = Math.min(top, Math.max(0, d));
  let k = Math.floor(d), f = d - k;
  if (f < 0.02) f = 0; else if (f > 0.98) { k += 1; f = 0; }
  const key = f ? k + f : k;
  if (key === shown) return;
  shown = key;
  const [rx, ry, rw, rh] = T.region;
  g.clearRect(rx, ry, rw, rh);
  if (!f) { g.drawImage(compose(k), rx, ry); return; }
  // between two frames: a straight blend of the two (premultiplied, so the shadows blend true)
  g.globalAlpha = 1 - f; g.drawImage(compose(k), rx, ry);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = f; g.drawImage(compose(k + 1), rx, ry);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}

function tick(now) {
  raf = 0;
  if (state !== 'ready') return;
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  // (the picture's place is read only when the page has scrolled or resized, and every half second in case it moved)
  const sy = scrollY, vh = innerHeight;
  if (sy !== lastSY || vh !== lastVH || ++skip > 30) { lastTgt = targetNow(); lastSY = sy; lastVH = vh; skip = 0; }
  const t = lastTgt;
  if (Math.abs(t - prevTarget) > 1e-4) { movedAt = now; prevTarget = t; }
  dTarget = (now - movedAt) / 1000 > IDLE ? Math.round(t) : t;
  dDisp += (dTarget - dDisp) * (1 - Math.exp(-dt / TAU));
  if (Math.abs(dTarget - dDisp) < 0.004) dDisp = dTarget;
  if (!film.classList.contains('fxl-on')) {
    // take over from the still only where the swap cannot be seen: before the card has risen into view, off screen,
    // or at the end (where the canvas shows the still itself)
    const r = film.getBoundingClientRect(), off = r.bottom < 0 || r.top > innerHeight;
    if (!film.classList.contains('is-in') || off || t >= T.n - 0.001) { dDisp = t; draw(dDisp); film.classList.add('fxl-on'); }
  } else draw(dDisp);
  // Sleep on the exact whole frame. Scrolling or a reflow wakes the same
  // interpolator; while the entrance is playing we still track its motion.
  if (dDisp !== dTarget || now - movedAt <= IDLE * 1000 || (!film.classList.contains('fxl-on') && film.getAnimations().length)) {
    raf = requestAnimationFrame(tick);
  }
}
function syncLoop() {
  const run = state === 'ready' && near && !document.hidden && !film.closest('[inert]');
  if (run && !raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
  else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
}
