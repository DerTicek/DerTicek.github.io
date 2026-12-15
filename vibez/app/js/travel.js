// VIBEZ · Paper Studio · Travel (travel.html, css/travel.css)
//
// The page is the trip in the film's own order (S07 → S08 → S09): the flight, the stay, the tag on the case, the city.
//
// The lead is one pinned scene. The flight's print (the website's own cut of S08, assets/film/cuts/flight) stands half
// buried in the film's clouds (img/travel/c*.webp: S08's plaster clouds, re-rendered alone from the film's own model and
// light by tools/travel_props.py, each with its shadow on the paper). The clouds land on the paper one by one, back to
// front, then the film plays: the plane flies in and, where it leaves the picture, the page carries it on (the hero's
// own cells of that plane, img/props/plane-cells.webp + js/plane-data.js, mapped on to this print's picture and drawn
// only outside it: inside is the film's plane, outside the page's, never two). Scrolling then does the film's own cut
// to the bed at the page's scale: the clouds roll off to the sides, the flight sinks away, the stay's print rises into
// its place and its film builds the bed (two clouds fly in and become the pillows). The copy changes beat with it.
//
// Then: S07's luggage tag (rendered blank, the words set live) three times on a brass rail, swinging as the page moves
// and when touched; the favourites film; the rewards chapter, where the paper turns rose and the film's coin stacks land
// round the points film. Reduced motion: nothing moves; the flight and the stay cross-fade as the page passes them.

import { SPRITES } from './travel-data.js';
import { cutSrc } from '../assets/film/cuts.js';
import { settled } from './settle.js';
import { picture } from './unpack.js';

const ASSETS = 'assets/';
const IMG = 'img/travel/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const embed = new URLSearchParams(location.search).has('embed');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const SPRING = (() => {               // a damped spring as a CSS easing (landings settle with it)
  if (!CSS.supports?.('animation-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.2, 1.35, .35, 1)';
  const z = 0.42, w = 11, wd = w * Math.sqrt(1 - z * z), pts = [];
  for (let i = 0; i <= 36; i++) { const t = i / 36; pts.push(+(1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t))).toFixed(4)); }
  pts[36] = 1; return `linear(${pts.join(', ')})`;
})();

// ============================================================================================ sprites on the paper
// A sprite and its shadow, one box: the box is the object's; the shadow sits in it by the fractions travel-data.js gives.
// The shadow stays on the paper while the object drops in (it only darkens), so the drop reads as a landing.
function sprite(name, { soft = false, shadow = true, cls = '' } = {}) {
  const d = SPRITES[name];
  const el = document.createElement('span');
  el.className = 'tv-cloud' + (soft ? ' soft' : '') + (cls ? ' ' + cls : '');
  el.style.aspectRatio = `${d.w} / ${d.h}`;
  if (shadow && d.sh && !soft) {
    const s = new Image(); s.className = 's'; s.alt = ''; s.decoding = 'async'; s.src = `${IMG}${name}-sh.webp`;
    Object.assign(s.style, { left: `${d.sh[0] * 100}%`, top: `${d.sh[1] * 100}%`, width: `${d.sh[2] * 100}%`, height: `${d.sh[3] * 100}%` });
    el.appendChild(s);
  }
  const inner = document.createElement('span');
  inner.className = 'in'; Object.assign(inner.style, { position: 'absolute', inset: '0', display: 'block', transformOrigin: '50% 100%' });
  const o = new Image(); o.className = 'o'; o.alt = ''; o.decoding = 'async'; o.src = `${IMG}${name}${soft ? '-soft' : ''}.webp`;
  if (soft && d.softpad) {             // the soft copy is padded (its blur runs past the object's box)
    const [px, py] = d.softpad;
    Object.assign(o.style, { left: `${-px * 100}%`, top: `${-py * 100}%`, width: `${(1 + 2 * px) * 100}%`, height: `${(1 + 2 * py) * 100}%` });
  }
  inner.appendChild(o); el.appendChild(inner);
  return el;
}
// drop a sprite on to the paper: it falls a short way, squashes, settles; its shadow darkens as it meets the paper
function landSprite(el, delay, drop = 46) {
  if (reduced) return;
  const inner = el.querySelector('.in'), sh = el.querySelector('.s');
  inner.animate([{ transform: `translateY(${-drop}px)`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'translateY(0)', opacity: 1 }],
    { duration: 430, delay, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'backwards' });
  inner.animate([{ transform: 'scale(1.045, .93)' }, { transform: 'none' }], { duration: 780, delay: delay + 430, easing: SPRING, fill: 'backwards' });
  sh?.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: 460, delay, easing: 'ease-in', fill: 'backwards' });
}
function landPrint(fig, delay) {
  if (reduced) return;
  // Land the glass and its 3D rim together, including during the spring.
  const pr = fig.querySelector('.plate'), cast = fig.querySelector('.cast'), contact = fig.querySelector('.contact');
  pr.style.transformOrigin = '50% 100%';
  // (11 Dec, the speed pass: from 1 %, not 0, as css/travel.css holds it until now: nothing to see, but its picture is
  // counted from the first paint rather than once the landing shows it, Largest Contentful Paint)
  pr.animate([{ transform: 'translateY(-56px)', opacity: 0.01 }, { opacity: 1, offset: 0.3 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 440, delay, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'backwards' });
  pr.animate([{ transform: 'scale(1.016, .955)' }, { transform: 'none' }], { duration: 760, delay: delay + 440, easing: SPRING, fill: 'backwards' });
  [cast, contact].forEach((s) => s?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 440, delay, easing: 'ease-in', fill: 'backwards' }));
}

// ============================================================================================ 00 · the lead
const lead = $('.tv-lead');
const pin = $('.tv-pin');
const setEl = $('.tv-set');
const flight = $('.tv-flight'), stay = $('.tv-stay');
const vF = $('video', flight), vS = $('video', stay);
const beatA = $('.tv-beat-a'), beatB = $('.tv-beat-b');

// the clouds, in fractions of the print's height H, measured from the print's foot (x: from its centre, y: up from its
// foot, w: width). back: behind the print (further, a little higher); mid: hugging its sides; front: over its foot.
// dir: which way it rolls off when the scene moves on (the film's S08 → S09: they part to the sides).
const CLOUDS = {
  back: [
    { s: 'c5', x: -0.7, y: 0.27, w: 0.6, dir: -1 }, { s: 'c6', x: 0.84, y: 0.3, w: 0.66, dir: 1 },
    { s: 'c7', x: 1.22, y: 0.5, w: 0.34, dir: 1 },
  ],
  mid: [
    { s: 'c2', x: -0.53, y: 0.02, w: 0.6, dir: -1 }, { s: 'c4', x: 0.66, y: 0.04, w: 0.7, dir: 1 },
  ],
  front: [
    { s: 'c3', x: -0.88, y: -0.25, w: 0.56, dir: -1 }, { s: 'c1', x: -0.14, y: -0.29, w: 0.9, dir: -1 },
    { s: 'c0', x: 0.5, y: -0.31, w: 0.8, dir: 1 }, { s: 'c6', x: 1.08, y: -0.22, w: 0.6, dir: 1 },
  ],
};
// the near bank, out of focus (the film's depth of field), along the bottom edge of the screen: vw / svh
const FORE = [{ s: 'c5', l: -10, b: -15, w: 30, dir: -1 }, { s: 'c1', l: 60, b: -17, w: 46, dir: 1 }];
const clouds = [];   // { el, dir, depth }
let order = 0;
for (const [layer, list] of Object.entries(CLOUDS)) {
  const host = $(`.tv-${layer}`);
  const depth = { back: 0.55, mid: 0.85, front: 1.15 }[layer];
  for (const c of list) {
    const el = sprite(c.s);
    Object.assign(el.style, { width: `${(c.w / 3.2) * 100}%`, left: `${((1.6 + c.x - c.w / 2) / 3.2) * 100}%`, bottom: `${c.y * 100}%` });
    host.appendChild(el);
    clouds.push({ el, dir: c.dir, depth, k: order++ });
  }
}
const fore = $('.tv-fore');
for (const c of FORE) {
  const el = sprite(c.s, { soft: true });
  Object.assign(el.style, { width: `${c.w}vw`, left: `${c.l}vw`, bottom: `${c.b}svh` });
  fore.appendChild(el);
  clouds.push({ el, dir: c.dir, depth: 1.8, k: order++, fore: true });
}

// the films: the website's cuts (best encode for this device, from cuts.js)
vF.poster = `${ASSETS}film/site/lead-flight.jpg`;   // (the cut's first frame decoded as browsers do, BT.709: films agent)
vF.src = cutSrc(ASSETS, 'flight');
vS.poster = `${ASSETS}film/site/lead-stay.jpg`;   // (the cut's first frame: the print used to arrive with the finished bed, which vanished as the cut began)
let stayLoaded = false;
const loadStay = () => { if (!stayLoaded) { stayLoaded = true; vS.src = cutSrc(ASSETS, 'stay'); vS.preload = 'auto'; } };

// the intro: the print lands, the clouds pile round it back to front on the beat, the headline's stop lands, the film plays
const h1 = $('.tv-h', beatA);
const stop = $('.stop', h1);
function intro() {
  flight.classList.add('is-in');   // (11 Dec: it waited at 1 % until now, css/travel.css)
  if (reduced) { stop?.classList.remove('is-pending'); stop?.classList.add('is-landed'); return 300; }
  landPrint(flight, 80);
  clouds.filter((c) => !c.fore).forEach((c, i) => landSprite(c.el, 260 + i * 70, 40 + 20 * c.depth));
  clouds.filter((c) => c.fore).forEach((c, i) => {
    c.el.querySelector('.in').animate([{ transform: 'translateY(30%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1300, delay: 200 + i * 120, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
  });
  [...beatA.children].forEach((n, i) => n.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: 120 + i * 90, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
  setTimeout(() => { stop?.classList.remove('is-pending'); stop?.classList.add('is-landed'); }, 900);
  return 1250;
}
let flightPlays = 0;
const held = new Set();
let leadOn = true;
const covered = () => document.hidden || !leadOn || !!lead.closest('[inert]');
function playFlight() {
  if (covered()) { held.add(vF); return; }
  try { vF.currentTime = 0; } catch (e) { /* not loaded yet */ }
  const p = vF.play(); flightPlays++;
  p?.catch(() => {});
}
const startAt = intro();
setTimeout(() => { if (scene.p < 0.2) playFlight(); }, startAt);

// ------------------------------------------------------------------------------------------------ out of the picture
// What the films carry out of their pictures, drawn on the page wherever it is outside them: the flight's plane (the
// hero's cells of S08's plane, js/plane-data.js) and the stay's two clouds and its key (the hero's cells of S09's,
// js/stay-data.js: the flight's clouds coming in from the page to be the pillows; desktops see them come down from
// above the page, phones from the left edge). Both were rendered by the film's camera for these same cuts, one cell per
// 60 fps frame: [x, y, w, h] in the sheet, the cell's top left in the cut's film pixels (1080 x 1920), film px per cell
// px. Map through the film's full rectangle, then draw only outside the visible opening.
// If the data is missing or its shape has changed, the page draws nothing (the films still have their own).
const cv = $('.tv-plane'), cx2 = cv.getContext('2d');
const windowPlate = $('.plate', flight);
const OUT = { flight: null, stay: null };
// (15 Dec) unpacked in a worker and put on the GPU as soon as it is there (one clear pixel of it): the stay's is 2048 x
// 3590, and was unpacked in the frame the bed came in, 95 ms. sheet.pic: the picture, once it can be drawn
const sheetOf = (src, then) => {
  const sheet = { pic: null };
  picture(src).then((pic) => {
    cx2.save(); cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.globalAlpha = 0.004; cx2.drawImage(pic, 0, 0, 1, 1, 0, 0, 1, 1); cx2.restore();
    sheet.pic = pic; drawn = true; then?.();
  }).catch(() => {});
  return sheet;
};
// The tail already crosses the left rim as the jet arrives. Start the
// plane sheet with the film and defer the hotel's sheet until the page settles.
import('./plane-data.js').then((m) => {
  if (m.PLANE?.cells) OUT.flight = { fps: m.PLANE.fps || 60, sets: () => [[m.PLANE.cells, OUT.flight.sheet]], sheet: sheetOf('img/props/plane-cells.webp'), hold: 0.25 };
  // (the cut holds its first frame PLANE_HOLD s before the plane's cells begin: plane.js)
  import('./plane.js').then((pl) => { if (OUT.flight && typeof pl.PLANE_HOLD === 'number') OUT.flight.hold = pl.PLANE_HOLD; }).catch(() => {});
}).catch(() => {});
settled.then(() => import('./stay-data.js')).then((m) => {
  const S = m.STAY;
  if (!S?.desk || !S.sheets) return;
  // Preload only the variant the film uses. A rotation can request the
  // other sheet later without changing the original cut or its resolution.
  const sheets = {};
  const version = () => innerWidth < 760 && S.phone ? 'phone' : 'desk';
  const prepare = () => {
    const v = version();
    if (!sheets[v]) {
      sheets[v] = sheetOf('img/props/' + S.sheets[v], () => { if (scene.stayOn) drawOutside(); });
    }
    return v;
  };
  prepare();
  addEventListener('resize', prepare);
  const order = ['pillow1', 'pillow0', 'keycard'];                       // far to near
  OUT.stay = {
    fps: S.fps || 60,
    sets: () => {
      const v = prepare();
      return order.filter((nm) => S[v][nm]).map((nm) => [S[v][nm], sheets[v]]);
    },
  };
}).catch(() => {});
let dpr = 1, cw = 1, ch = 1;
function sizeCanvas() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(2, devicePixelRatio || 1); cw = r.width; ch = r.height;
  const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  if (cv.width === w && cv.height === h) return;
  cv.width = w; cv.height = h;
  drawOutside();
}
const T = { flight: 0, stay: 0 };          // each film's time, from its own presented frames where the browser says
let drawn = false;
function drawOne(id, video, a, sr) {
  const o = OUT[id];
  if (!o || a <= 0.01) return;
  const vr = video.getBoundingClientRect();
  if (vr.width < 2) return;
  const kx = vr.width / 1080, ky = vr.height / 1920, ox = vr.left - sr.left, oy = vr.top - sr.top;
  const i = Math.floor((T[id] - (o.hold || 0)) * o.fps + 1e-4);   // (before its cells begin, i < 0: nothing is drawn)
  let clipped = false;
  for (const [cells, sheet] of o.sets()) {
    const c = cells[i];
    if (!c || !sheet?.pic) continue;
    if (!clipped) {
      cx2.save(); cx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx2.beginPath(); cx2.rect(-10, -10, cw + 20, ch + 20);
      if (id === 'flight' && windowPlate.classList.contains('has-stage')) {
        // The gasket covers .030 half-widths of the film including its bevel.
        // Overlap by one pixel to keep the fuselage continuous across the rim.
        const inset = vr.width * .015 + 1;
        const inner = [ox + inset, oy + inset, vr.width - 2*inset, vr.height - 2*inset];
        if (cx2.roundRect) cx2.roundRect(...inner, vr.width * .415 - inset);
        else cx2.rect(...inner);
      } else cx2.rect(ox, oy, vr.width, vr.height);
      cx2.clip('evenodd');
      cx2.globalAlpha = a; clipped = true;
    }
    const [sx, sy, sw, sh, X, Y, s] = c;
    cx2.drawImage(sheet.pic, sx, sy, sw, sh, ox + X * kx, oy + Y * ky, sw * s * kx, sh * s * ky);
  }
  if (clipped) {
    // (the audit, 6 Dec) The cells were rendered for the hero, and end where the hero's screen ends. On a phone the
    // left pillow and the key come in from the hero's left screen edge, which on this page is in the middle of the
    // paper, about 85 px left of the print: they appeared there out of nothing, cut by a straight edge. Where the
    // cells' own edge falls on the screen, they come out of the paper's light instead: faded in over the first stretch.
    // (only the stay's on phones, and only its left edge: elsewhere the cells' ends are off the screen, or are the
    // things themselves at rest, like the plane's nose out of its print)
    if (id === 'stay' && innerWidth < 760) {
      const xl = ox + edgesOf(o).x0 * kx;
      if (xl > 2) {
        const w = Math.max(28, (ox - xl) * 0.55), g = cx2.createLinearGradient(xl, 0, xl + w, 0);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        cx2.globalAlpha = 1; cx2.globalCompositeOperation = 'destination-out';
        cx2.fillStyle = g; cx2.fillRect(-10, -10, xl + w + 10, ch + 20);
      }
    }
    cx2.restore(); drawn = true;
  }
}
// how far the cells of a film reach to the left of its picture, in film px (once per version)
function edgesOf(o) {
  const key = innerWidth < 760 ? 'phone' : 'desk';
  o._edges = o._edges || {};
  if (!o._edges[key]) {
    let x0 = 0;
    for (const [cells] of o.sets()) for (const k in cells) { const c = cells[k]; if (c) x0 = Math.min(x0, c[4]); }
    o._edges[key] = { x0 };
  }
  return o._edges[key];
}
function drawOutside() {
  if (drawn) { cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.clearRect(0, 0, cv.width, cv.height); drawn = false; }
  const sr = cv.getBoundingClientRect();
  drawOne('flight', vF, 1 - smooth(scene.p / 0.12), sr);
  drawOne('stay', vS, smooth((scene.p - 0.46) / 0.08), sr);
}
const RVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
for (const [id, v] of [['flight', vF], ['stay', vS]]) {
  if (RVFC) {
    const onFrame = (now, meta) => { T[id] = meta.mediaTime; drawOutside(); v.requestVideoFrameCallback(onFrame); };
    v.requestVideoFrameCallback(onFrame);
  } else {
    let raf = 0;
    const tick = () => { raf = 0; T[id] = v.currentTime; drawOutside(); if (!v.paused) raf = requestAnimationFrame(tick); };
    v.addEventListener('play', () => { if (!raf) raf = requestAnimationFrame(tick); });
  }
  v.addEventListener('ended', () => { T[id] = v.duration; drawOutside(); });
  v.addEventListener('seeked', () => { T[id] = v.currentTime; drawOutside(); });
}

// ------------------------------------------------------------------------------------------------ the scene (scroll)
const scene = { p: 0, stayOn: false, away: false };
function onProgress(p) {
  scene.p = p;
  // the stay's film builds the bed as its print arrives; it is reset when the scene goes back
  if (p > 0.08) loadStay();
  if (p > 0.64 && !scene.stayOn) {
    scene.stayOn = true;
    try { vS.currentTime = 0; } catch (e) {}
    T.stay = 0;
    if (covered()) held.add(vS); else vS.play()?.catch(() => {});
  }
  if (p < 0.3 && scene.stayOn) {
    scene.stayOn = false; held.delete(vS); vS.pause();
    try { vS.currentTime = 0; } catch (e) {}
    T.stay = 0;
  }
  if (p > 0.45) scene.away = true;
  if (p < 0.03 && scene.away) { scene.away = false; if (vF.ended || vF.paused) playFlight(); }
  if (vF.paused || vS.paused) drawOutside();
  beatA.setAttribute('aria-hidden', p > 0.5 ? 'true' : 'false');
  beatB.setAttribute('aria-hidden', p > 0.5 ? 'false' : 'true');
}

function buildScene(gsap, ST) {
  gsap.registerPlugin(ST);
  const W = () => innerWidth;
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  if (reduced) {
    tl.to(beatA, { autoAlpha: 0, duration: 0.22 }, 0.22)
      .to(clouds.map((c) => c.el), { autoAlpha: 0, duration: 0.22 }, 0.22)
      .to(flight, { autoAlpha: 0, duration: 0.22 }, 0.22)
      .fromTo(stay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22, immediateRender: false }, 0.36)
      .fromTo(beatB, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22, immediateRender: false }, 0.36)
      .to({}, { duration: 0.42 }, 0.58);
  } else {
    tl.to('.tv-cue', { autoAlpha: 0, duration: 0.06 }, 0)
      .to(beatA, { autoAlpha: 0, y: -48, duration: 0.3, ease: 'power2.in' }, 0.02);
    // the clouds part: each rolls off its own side, the nearer the faster and the further, turning a little as it goes
    clouds.forEach((c) => {
      // right of the print: off the screen's right edge; left of it: a shorter way (the copy is there), fading as it goes
      const far = () => {
        const r = c.el.getBoundingClientRect();
        return c.dir > 0 ? Math.max(120, innerWidth - r.left + 40) * (0.9 + c.depth * 0.25) : (innerWidth * 0.22 + r.width * 0.3) * (0.8 + c.depth * 0.3);
      };
      const t0 = 0.05 + (1.2 - c.depth) * 0.05, d = 0.5 - c.depth * 0.06;
      tl.to(c.el, { x: () => c.dir * far(), rotation: c.dir * (3 + c.depth * 4), y: c.fore ? 70 : -4 * c.depth, duration: d, ease: 'power2.in' }, t0);
      tl.to(c.el, { autoAlpha: 0, duration: d * 0.45, ease: 'power1.in' }, t0 + d * (c.dir > 0 ? 0.55 : 0.3));
    });
    tl.to(flight, { y: () => setEl.offsetHeight * 0.1, scale: 0.84, autoAlpha: 0, duration: 0.36, ease: 'power2.in' }, 0.14)
      .fromTo(stay, { y: () => innerHeight * 0.7 }, { y: 0, duration: 0.36, ease: 'power3.out', immediateRender: false }, 0.46)
      .fromTo(stay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.04, immediateRender: false }, 0.46)
      .fromTo(beatB, { autoAlpha: 0, y: 48 }, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power3.out' }, 0.58)
      .to({}, { duration: 0.16 }, 0.84);
    gsap.set(stay, { y: () => innerHeight * 0.7 });
  }
  gsap.set(stay, { autoAlpha: 0 });
  gsap.set(beatB, { autoAlpha: 0, visibility: 'hidden' });
  ST.create({
    trigger: lead, pin, start: 'top top', end: () => '+=' + Math.round(innerHeight * 1.25), scrub: reduced ? true : 0.8,
    animation: tl, invalidateOnRefresh: true, anticipatePin: 1,
    onUpdate: (self) => onProgress(self.progress),
  });
  addEventListener('resize', sizeCanvas);
}

// ============================================================================================ 01 · the tags
// Each tag hangs from the rail on its strap: a damped pendulum. The page's scroll speed pushes the tags (they lag and
// swing back as the page stops); a finger or the pointer passing over gives one a push; they land on the rail swinging.
function tags() {
  const els = $$('.tv-tag');
  if (!els.length) return;
  const st = els.map((el, i) => ({ el, a: 0, w: 0, k: 26 + i * 7, c: 2.4 + i * 0.25 }));
  if (reduced) return;
  let on = false, lastY = scrollY, lastT = performance.now(), rid = 0;
  const loop = (t) => {
    rid = 0;
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    const v = (scrollY - lastY) / Math.max(dt, 1e-3); lastY = scrollY;
    let moving = false;
    for (const s of st) {
      const push = clamp(-v * 0.0009, -6, 6);
      s.w += (-s.k * s.a - s.c * s.w) * dt + push * dt * 6;
      s.a += s.w * dt;
      s.a = clamp(s.a, -0.6, 0.6);
      s.el.style.transform = `rotate(${(s.a * 57.2958).toFixed(3)}deg)`;
      if (Math.abs(s.a) > 0.0005 || Math.abs(s.w) > 0.001) moving = true;
    }
    if (moving) rid = requestAnimationFrame(loop);
  };
  const kick = () => { if (!rid) { lastT = performance.now(); lastY = scrollY; rid = requestAnimationFrame(loop); } };
  // A settled rail needs no frames. Keep the last position for the first scroll impulse.
  addEventListener('scroll', () => {
    if (!on || rid) return;
    lastT = performance.now() - 16;
    rid = requestAnimationFrame(loop);
  }, { passive: true });
  new IntersectionObserver(([en]) => { on = en.isIntersecting; if (on) kick(); }, { rootMargin: '10% 0px' }).observe($('.tv-rail'));
  els.forEach((el, i) => {
    let px = null;
    el.addEventListener('pointermove', (e) => { if (px !== null) { st[i].w += clamp((e.clientX - px) * 0.03, -1.2, 1.2); kick(); } px = e.clientX; });
    el.addEventListener('pointerleave', () => { px = null; });
    el.addEventListener('pointerdown', (e) => { st[i].w += (e.offsetX < el.offsetWidth / 2 ? 1 : -1) * 1.6; kick(); });
  });
  // they arrive on the rail: each drops on its strap, then swings
  const rail = $('.tv-rail');
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    els.forEach((el, i) => {
      const inn = $('.tv-tag-in', el);
      inn.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 140, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'backwards' });
      setTimeout(() => { st[i].w += (i % 2 ? -1 : 1) * 1.1; kick(); }, 520 + i * 140);
    });
  }, { rootMargin: '0px 0px -18% 0px' });
  io.observe(rail);
}

// ============================================================================================ 03 · cashback
// The coin stacks (S19's coins in piles, re-rendered by tools/travel_props.py) stand round the points film, on the
// rose paper; they land one by one as the chapter comes in. The paper turns rose with the chapter, back to bone after.
function cashback(gsap, ST) {
  const host = $('.tv-coins');
  // x: centre, as a fraction of the set's width; y: foot, as a fraction of the set's height from the bottom; w: width
  const STACKS = [
    { s: 'coin-s3', x: 0.04, y: 0.08, w: 0.17, cls: 'back' }, { s: 'coin-s1', x: 0.95, y: 0.1, w: 0.2, cls: 'back' },
    { s: 'coin-s0', x: 0.17, y: -0.03, w: 0.23 }, { s: 'coin-s2', x: 0.88, y: -0.04, w: 0.26 },
  ];
  const els = STACKS.map((c) => {
    const el = sprite(c.s, { cls: c.cls || '' });
    Object.assign(el.style, { width: `${c.w * 100}%`, left: `${(c.x - c.w / 2) * 100}%`, bottom: `${c.y * 100}%` });
    host.appendChild(el);
    return el;
  });
  let landed = false;
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting || landed) return;
    landed = true; io.disconnect();
    els.forEach((el, i) => landSprite(el, 200 + i * 250, 80));
  }, { rootMargin: '0px 0px -20% 0px' });
  if (!reduced) { els.forEach((el) => { el.querySelector('.in').style.opacity = '0'; }); io.observe(host); }
  // lift the opacity hold as each lands (the WAAPI fill covers the drop)
  if (!reduced) {
    const io2 = new IntersectionObserver(([en]) => { if (en.isIntersecting) { els.forEach((el) => { el.querySelector('.in').style.opacity = ''; }); io2.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' });
    io2.observe(host);
  }

  // the ground: rose while the chapter fills the middle of the screen
  const ground = $('.ground');
  const cash = $('.tv-cash');
  const setTone = (rose) => {
    document.body.dataset.tone = rose ? 'rose' : '';
    if (ground) ground.style.backgroundColor = rose ? '#C77E69' : '';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', rose ? '#C77E69' : '#ECE6D9');
  };
  if (ST) {
    ST.create({ trigger: cash, start: 'top 55%', end: 'bottom 12%', onToggle: (self) => setTone(self.isActive) });
  } else {
    new IntersectionObserver(([en]) => setTone(en.isIntersecting), { rootMargin: '-45% 0px -45% 0px' }).observe(cash);
  }
}

// ============================================================================================ start
sizeCanvas();
tags();
const gsapReady = (async () => {
  for (let i = 0; i < 40 && !(window.gsap && window.ScrollTrigger); i++) await new Promise((r) => setTimeout(r, 50));
  return window.gsap && window.ScrollTrigger ? [window.gsap, window.ScrollTrigger] : null;
})();
gsapReady.then((g) => {
  if (g) { buildScene(...g); cashback(...g); }
  else { cashback(null, null); }
  addEventListener('load', () => window.ScrollTrigger?.refresh());
});
// only what is on screen plays: the scene's films pause when it leaves the screen (or the tab is hidden) and carry on
// where they were when it comes back, if they had not finished
const hold = (off) => {
  for (const v of [vF, vS]) {
    if (off) { if (!v.paused && !v.ended) { held.add(v); v.pause(); } }
    else if (held.has(v)) { held.delete(v); v.play()?.catch(() => {}); }
  }
};
const syncFilms = () => hold(covered());
new IntersectionObserver(([en]) => { leadOn = en.isIntersecting; syncFilms(); }).observe(pin);
document.addEventListener('visibilitychange', syncFilms);
document.addEventListener('vz:menu', syncFilms);
// test hooks
window.__travel = { scene, playFlight, clouds, T, drawOutside };
