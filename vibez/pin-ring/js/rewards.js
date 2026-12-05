// VIBEZ · Paper Studio · Rewards (rewards.html, css/rewards.css)
// The film's rose-gold coins carry the page. Every coin is drawn from sprites rendered from the film's own model and
// light (tools/rewards_sprites.py: S19's coin lying flat, four turns of its pin; S20's plinths and rewards; the pin;
// the coin face on), so a stack on the page is built a coin at a time as the film builds its own.
//   00 lead     the points film plays; its coins pile up into towers on the paper round the print, landing on the
//               film's own beats and then in a cascade on the 120 bpm grid; tap the paper to drop one more
//   01 loyalty  a night out (19:30 the door, 20:30 the table, 21:00 friends): each visit's print drops its coins on
//               to one tower that stays beside you (sticky), and gives them back if you scroll back
//   02 status   five stacks, each taller than the last; the pin (you) hops up them as you scroll
//   03 cashback the film's tag hangs on its twine and turns round as you pass (the film's amounts, then up to 10%)
//   04 spend    the film's three coins land on the paper as plinths and the drink, the meal (under its cloche) and
//               the gift land on them on the spend film's beats; then the cloche lifts
//   05 token    a coin rolls in on its edge and stands
// Everything stops when off screen; reduced motion shows every end state, still.

import { cutSrc } from '../../assets/film/cuts.js';

const ASSETS = '../assets/';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(2, window.devicePixelRatio || 1);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const now = () => performance.now() / 1000;
const isPhone = () => innerWidth <= 760;
let rnd = mulberry(7);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// (the masthead reads the rose paper under it and takes the shell's warm tone by itself: site.js)

// ---------------------------------------------------------------- sprites
const load = (src) => new Promise((res) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => res(null); i.src = src; });
const META = fetch('img/rewards/sprites.json').then((r) => r.json()).catch(() => null);
const SP = {};
const ready = Promise.all([
  META.then((m) => { SP.meta = m; }),
  load('img/rewards/coins.webp').then((i) => { SP.coins = i; }),
  load('img/coins/coin-0.webp').then((i) => { SP.tumble = i; }),     // the hero's tumble: 32 frames, 8 x 4 cells of 256
  load('img/rewards/pin.webp').then((i) => { SP.pin = i; }),
  load('img/rewards/face.webp').then((i) => { SP.face = i; }),
]);
const TUMBLE = { cell: 256, cols: 8, n: 32, dia: 0.74 * 256 };       // the coin fills 74 % of its cell (coin_sprites.py)
const SH = '74, 30, 18';                                            // the rose room's shadow

function canvasFit(cv, w, h) {
  const W = Math.max(1, Math.round(w * DPR)), H = Math.max(1, Math.round(h * DPR));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  return c;
}

// ---------------------------------------------------------------- a stack of the film's coins
// x, y: the centre of its foot on the paper (css px of its canvas); cw: a coin's width (css px); n: coins.
// The stack is drawn into its own small canvas (shadow + coins, blur baked in) whenever its count changes; the top
// coin is drawn live while it lands (it rocks on its rim and settles, the stack under it rattles).
class Stack {
  constructor(o) {
    Object.assign(this, { n: 0, blur: 0, land: null, seed: 1, alpha: 1 }, o);
    const r = mulberry(this.seed * 97 + 13);
    this.jit = Array.from({ length: 80 }, (_, i) => ({ dx: (r() - .5) * (i ? .05 : 0), row: Math.floor(r() * 4) }));
    this.cache = null; this.cacheN = -1; this.cacheKey = '';
  }
  get s() { return this.cw / SP.meta.coin.dia; }
  get step() { return SP.meta.coin.step * this.s; }
  top(n = this.n) { return this.y - n * this.step; }                // the paper point under the top coin's face
  height(n = this.n) { return n * this.step; }
  drawCoin(c, i, ox, oy, rot = 0) {
    const C = SP.meta.coin, s = this.s, j = this.jit[i % 80];
    const w = C.w * s, h = C.h * s;
    const x = ox + j.dx * this.cw, y = oy - i * this.step;
    if (rot) {
      c.save(); c.translate(x, y); c.rotate(rot);
      c.drawImage(SP.coins, 0, j.row * C.h, C.w, C.h, -C.cx * s, -C.cy * s, w, h);
      c.restore();
    } else c.drawImage(SP.coins, 0, j.row * C.h, C.w, C.h, x - C.cx * s, y - C.cy * s, w, h);
  }
  shadow(c, ox, oy, n) {
    // light from the upper left (the film's window): the stack's shadow falls right and back along the paper, soft,
    // longer the taller it is; a dark contact under its foot
    const cw = this.cw, H = n * this.step + cw * .1;
    c.save();
    c.shadowColor = `rgba(${SH}, ${.46 * this.alpha})`; c.shadowBlur = 6 + H * .07; c.shadowOffsetX = 4000;
    c.fillStyle = '#000';
    c.beginPath();
    const ex = ox + H * .78, ey = oy - H * .2, rx = cw * .5, ry = cw * .15;
    c.ellipse(ox - 4000, oy, rx, ry, 0, Math.PI * .5, Math.PI * 1.5, false);
    c.lineTo(ex - 4000, ey - ry * .8);
    c.ellipse(ex - 4000, ey, rx * .9, ry * .8, 0, Math.PI * 1.5, Math.PI * .5, false);
    c.closePath(); c.fill();
    c.shadowColor = `rgba(${SH}, ${.62 * this.alpha})`; c.shadowBlur = 3;
    c.beginPath(); c.ellipse(ox - 4000 + cw * .03, oy + cw * .015, cw * .5, cw * .13, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  bake(n) {
    // the stack's coins 0..n-1 and its shadow, in a canvas of their own (re-made only when n or size changes)
    const cw = this.cw, H = n * this.step;
    const pad = 14 + this.blur * 3, sh = H * .78 + cw * .5 + 10 + H * .07 * 2;   // room for the shadow's reach and blur
    const w = pad + cw * .62 + Math.max(cw * .62, sh) + pad, h = H + cw * .9 + pad * 2;
    const key = `${n}|${cw.toFixed(2)}|${this.blur}`;
    if (this.cacheKey === key) return;
    const cv = this.cache || (this.cache = document.createElement('canvas'));
    const c = canvasFit(cv, w, h);
    c.clearRect(0, 0, w, h);
    const ox = pad + cw * .62, oy = h - pad - cw * .22;
    this.ox = ox; this.oy = oy; this.cw0 = w; this.ch0 = h;
    if (this.blur && 'filter' in c) c.filter = `blur(${this.blur}px)`;
    if (n > 0) this.shadow(c, ox, oy, n);
    for (let i = 0; i < n; i++) this.drawCoin(c, i, ox, oy);
    c.filter = 'none';
    this.cacheKey = key;
  }
  draw(c, t) {
    if (!SP.coins || !SP.meta) return;
    const L = this.land, live = L && t - L.t < .62;
    if (!live) this.land = null;
    const nStatic = live ? this.n - 1 : this.n;
    this.bake(nStatic);
    let rx = 0;
    if (live) {                                                         // the stack under a landing coin rattles
      const a = t - L.t;
      rx = Math.sin(a * 2 * Math.PI * 17) * Math.exp(-a / .09) * this.cw * .006;
    }
    if (this.cache && nStatic >= 0) {
      c.globalAlpha = this.alpha;
      c.drawImage(this.cache, this.x - this.ox + rx, this.y - this.oy, this.cw0, this.ch0);
      c.globalAlpha = 1;
    }
    if (live) {
      const a = t - L.t;
      // it meets the stack at an angle, rocks on its rim and settles (a damped wobble), with a small hop
      const rot = L.dir * .16 * Math.exp(-a / .13) * Math.cos(a * 2 * Math.PI * 6.5);
      const hop = Math.abs(Math.sin(a * 2 * Math.PI * 6.5)) * Math.exp(-a / .07) * this.cw * .045;
      if (this.blur && 'filter' in c) c.filter = `blur(${this.blur}px)`;
      c.globalAlpha = this.alpha;
      this.drawCoin(c, this.n - 1, this.x, this.y - hop, rot);
      c.globalAlpha = 1; c.filter = 'none';
    }
  }
}

// a coin in the air: the hero's tumble (32 frames), falling under gravity on to a stack's top
function drawTumble(c, x, y, cw, f, blur = 0, alpha = 1) {
  if (!SP.tumble) return;
  const k = cw / TUMBLE.dia, d = TUMBLE.cell * k, fi = ((Math.floor(f) % 32) + 32) % 32;
  if (blur && 'filter' in c) c.filter = `blur(${blur}px)`;
  c.globalAlpha = alpha;
  c.drawImage(SP.tumble, (fi % 8) * 256, Math.floor(fi / 8) * 256, 256, 256, x - d / 2, y - d / 2, d, d);
  c.globalAlpha = 1; c.filter = 'none';
}

// ================================================================ 00 · the lead
const lead = (() => {
  const el = $('.rw-lead');
  if (!el) return null;
  const back = $('.rw-coins.is-back', el), front = $('.rw-coins.is-front', el);
  const video = $('.rw-lead-video', el), print = $('.rw-lead-plate .print', el);
  const hint = $('.rw-hint', el);
  // the towers round the print, in the print's own measures: dx (print widths from its middle), dy (print heights
  // from its foot: up is back), s (a coin's width as a share of the print's width, by nearness), n0 -> n coins
  const DEF = [
    { id: 'b4', dx: 1.42, dy: -.13, s: .17, n0: 3, n: 8, layer: 'back' },
    { id: 'b2', dx: 1.03, dy: -.095, s: .21, n0: 6, n: 15, layer: 'back' },
    { id: 'b5', dx: -1.08, dy: -.105, s: .19, n0: 2, n: 6, layer: 'back', desk: true },
    { id: 'b3', dx: -.68, dy: -.065, s: .24, n0: 7, n: 17, layer: 'back' },
    { id: 'b1', dx: .63, dy: -.05, s: .26, n0: 9, n: 22, layer: 'back' },
    { id: 'flat', dx: -.12, dy: .055, s: .34, n0: 1, n: 1, layer: 'front' },
    { id: 'f1', dx: .5, dy: .03, s: .3, n0: 2, n: 6, layer: 'front', phoneOnly: true },
    { id: 'f2', dx: -.6, dy: .05, s: .38, n0: 5, n: 13, layer: 'front' },
    { id: 'f5', dx: -.98, dy: .02, s: .3, n0: 3, n: 8, layer: 'front', desk: true },
    { id: 'f3', dx: -1.36, dy: .125, s: .56, n0: 2, n: 5, layer: 'front', blur: 3.5 },
  ];
  // the film's coins land at 0.80, 0.96, 1.10 and 1.60 s into the cut (tools/points_web): the page's first four
  // land with them, on the towers nearest the print; then the cascade, on 16ths of the film's 120 bpm
  const FILM_BEATS = [[.80, 'f2'], [.96, 'b1'], [1.10, 'f5'], [1.60, 'b3']];
  let W = 0, H = 0, P = null, towers = [], byId = {}, cb, cf, falling = [], t0 = null, raf = 0, visible = true, built = false;

  function layout() {
    const r = el.getBoundingClientRect(), pr = print.getBoundingClientRect();
    W = r.width; H = r.height;
    cb = canvasFit(back, W, H); cf = canvasFit(front, W, H);
    P = { x: pr.left - r.left + pr.width / 2, foot: pr.bottom - r.top, w: pr.width, h: pr.height };
    const phone = isPhone();
    const keep = towers.length ? Object.fromEntries(towers.map((t) => [t.id, t.n])) : null;
    towers = []; byId = {};
    DEF.forEach((d, i) => {
      if ((d.desk && phone) || (d.phoneOnly && !phone)) return;
      const cw = d.s * P.w * (phone ? 1.05 : 1);
      const x = P.x + d.dx * P.w, y = P.foot + d.dy * P.h;
      if (x - cw * .6 > W || x + cw * .6 < 0) return;
      const st = new Stack({ id: d.id, x, y, cw, n: keep ? keep[d.id] ?? d.n0 : (RM ? d.n : d.n0), target: d.n, layer: d.layer, blur: d.blur || 0, seed: i + 1 });
      towers.push(st); byId[d.id] = st;
    });
    towers.sort((a, b) => a.y - b.y);
    kick();
  }

  function schedule() {
    // every coin still to fall, in film time: the four on the film's beats, then a cascade that thins out
    const q = [];
    const need = {};
    towers.forEach((t) => { need[t.id] = Math.max(0, t.target - t.n); });
    FILM_BEATS.forEach(([tl, id]) => { if (need[id] > 0) { q.push({ id, tl }); need[id]--; } });
    const ids = towers.filter((t) => t.id !== 'flat').map((t) => t.id);
    let tl = 1.875, k = 0;
    const left = () => ids.some((id) => need[id] > 0);
    while (left() && k < 200) {
      const id = ids[(k * 7 + 3) % ids.length]; k++;
      if (need[id] <= 0) continue;
      need[id]--;
      q.push({ id, tl });
      const prog = q.length / 40;
      tl += .125 * (prog < .7 ? 1 : 2) * (rnd() < .3 ? 2 : 1);           // 16ths, then 8ths as it thins out
    }
    return q.map((d) => {
      const t = byId[d.id];
      const fall = .62 + rnd() * .22;
      return { ...d, fall, x0: (rnd() - .5) * t.cw * 1.6, spin: 30 + rnd() * 26, rot: (rnd() - .5) * .5, done: false };
    });
  }

  let queue = [];
  function start() {
    if (built) return;
    built = true;
    queue = schedule();
    t0 = now();
    kick();
  }
  const clock = () => {
    if (!video.paused && !video.ended && video.currentTime > 0 && video.currentTime < 2.9) return video.currentTime;
    return t0 == null ? 0 : now() - t0;
  };

  function drop(id, x0, fallT = .55) {
    const t = byId[id]; if (!t) return;
    falling.push({ id, ts: now(), fall: fallT, x0, spin: 34 + rnd() * 20, f0: 25, y0: -t.cw - 40 - rnd() * 60 });
    kick();
  }

  function frame() {
    raf = 0;
    if (!visible || !SP.meta || !cb) return;
    const tc = clock(), tw = now();
    // spawn the scheduled coins whose fall has begun
    queue.forEach((d) => {
      if (d.started || tc < d.tl - d.fall) return;
      d.started = true;
      const t = byId[d.id]; if (!t) return;
      falling.push({ id: d.id, ts: tw - (tc - (d.tl - d.fall)), fall: d.fall, x0: d.x0, spin: d.spin, f0: 25, y0: -t.cw - 30 - rnd() * 90 });
    });
    cb.clearRect(0, 0, W, H); cf.clearRect(0, 0, W, H);
    let busy = queue.some((d) => !d.started);
    // land the coins that have reached their stacks
    falling = falling.filter((f) => {
      const u = (tw - f.ts) / f.fall;
      if (u < 1) return true;
      const t = byId[f.id];
      if (t) { t.n += 1; t.land = { t: tw, dir: rnd() < .5 ? -1 : 1 }; }
      return false;
    });
    for (const t of towers) {
      const c = t.layer === 'back' ? cb : cf;
      t.draw(c, tw);
      if (t.land) busy = true;
    }
    for (const f of falling) {
      const t = byId[f.id]; if (!t) continue;
      const u = clamp((tw - f.ts) / f.fall);
      const yTop = t.top(t.n) - t.step * .5;
      const y = lerp(f.y0, yTop, u * u);                                  // gravity: it gathers speed
      const x = t.x + f.x0 * (1 - easeOut(u));
      const fr = f.f0 - f.spin * f.fall * (1 - u);
      drawTumble(t.layer === 'back' ? cb : cf, x, y, t.cw, fr, t.blur);
      busy = true;
    }
    // the window's light glints along the rose gold now and then: a soft band crosses the towers (only their own
    // pixels: source-atop), once every 6.5 s after the cascade
    const gl = (tw - glintAt) / 1.7;
    if (!RM && glintAt && gl > 0 && gl < 1) {
      const gx = lerp(-W * .25, W * 1.25, easeIO(gl)), bw = W * .16;
      for (const c of [cb, cf]) {
        c.save(); c.globalCompositeOperation = 'source-atop';
        const g = c.createLinearGradient(gx - bw, 0, gx + bw, H * .35);
        g.addColorStop(0, 'rgba(255, 238, 226, 0)'); g.addColorStop(.5, 'rgba(255, 238, 226, .26)'); g.addColorStop(1, 'rgba(255, 238, 226, 0)');
        c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
      }
      busy = true;
    } else if (glintAt && gl >= 1) { glintAt = 0; setTimeout(() => { glintAt = now(); kick(); }, 6500); busy = true; }
    if (!busy && built && !glintAt && !glintArmed && !RM) { glintArmed = true; setTimeout(() => { glintAt = now(); kick(); }, 2500); }
    if (busy) kick();
  }
  let glintAt = 0, glintArmed = false;
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  // tap the paper: one more coin on the nearest stack (each grows at most a little past its own height)
  el.addEventListener('pointerdown', (e) => {
    if (RM || e.target.closest('a, button, input, .mast')) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left;
    let best = null, bd = 1e9;
    towers.forEach((t) => { if (t.id === 'flat' || t.n >= t.target + 8) return; const d = Math.abs(t.x - x) + (t.layer === 'front' ? 0 : 30); if (d < bd) { bd = d; best = t; } });
    if (!best) return;
    drop(best.id, (rnd() - .5) * best.cw);
    if (hint) hint.classList.add('is-done');
  });

  // the film: the points cut plays once (2.92 s), the coins on its clock; it holds its last frame
  function playFilm() {
    if (RM) { start(); return; }
    if (!video.src) video.src = cutSrc(ASSETS, 'points');
    const go = () => { video.currentTime = 0; const p = video.play(); if (p) p.catch(() => {}); };
    if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
    video.addEventListener('playing', () => { if (!built) { built = true; queue = schedule(); } t0 = now() - video.currentTime; kick(); }, { once: true });
    setTimeout(start, 1600);                                              // the coins go even if the film cannot
  }
  if (RM) video.setAttribute('poster', ASSETS + 'film/posters/points.jpg');

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
    else if (!video.paused) video.pause();
  }, { threshold: 0 }).observe(el);
  ready.then(() => {
    layout();
    const begin = () => setTimeout(playFilm, RM ? 0 : 650);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(begin);
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  setTimeout(() => hint && hint.classList.add('is-done'), 9000);
  return { layout };
})();

// the headline: its lines rise and the stop lands, as the hero's
(() => {
  const h = $('.rw-h1'); if (!h) return;
  const lines = $$('.line > span', h), stop = $('.stop', h);
  if (RM || !window.gsap) { h.classList.add('is-set'); stop && stop.classList.replace('is-pending', 'is-landed'); return; }
  gsap.set(lines, { yPercent: 110 });
  const go = () => {
    gsap.to(lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .12, onComplete: () => h.classList.add('is-set') });
    gsap.from(['.rw-kicker', '.rw-lede', '.rw-chips'], { opacity: 0, y: 14, duration: 1, ease: 'power3.out', stagger: .08, delay: .25 });
    gsap.from('.rw-lead-plate', { y: 34, opacity: 0, duration: 1.1, ease: 'power3.out', delay: .1 });
    setTimeout(() => stop && stop.classList.replace('is-pending', 'is-landed'), 700);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
})();

// ================================================================ 01 · loyalty: a coin for every visit
(() => {
  const sec = $('.rw-earn'); if (!sec) return;
  const cv = $('.rw-tower-c', sec), box = $('.rw-tower', sec);
  const visits = $$('.rw-visit', sec), hours = $$('.rw-tower-cap span', sec);
  const clockOn = (k) => hours.forEach((h, i) => h.classList.toggle('is-on', i < k));
  const BASE = 4;
  let c, st = null, flights = [], raf = 0, reached = 0, fly = null, fc = null;
  const fixed = () => {
    if (fly) return;
    fly = document.createElement('canvas');
    fly.className = 'rw-fly'; fly.setAttribute('aria-hidden', 'true');
    Object.assign(fly.style, { position: 'fixed', inset: '0', zIndex: 30, pointerEvents: 'none' });
    document.body.appendChild(fly);
  };
  function layout() {
    const r = box.getBoundingClientRect();
    c = canvasFit(cv, r.width, r.height);
    const cw = Math.min(r.width * (isPhone() ? .8 : .36), 168);
    const n = st ? st.n : BASE + (RM ? 5 : 0);
    st = new Stack({ x: r.width * (isPhone() ? .5 : .32), y: r.height - cw * .3, cw, n, seed: 31 });
    if (fly) fc = canvasFit(fly, innerWidth, innerHeight);
    draw();
  }
  const total = (k) => BASE + visits.slice(0, k).reduce((a, v) => a + (+v.dataset.coins || 1), 0);
  function draw() {
    raf = 0;
    if (!SP.meta) return;
    const t = now();
    c.clearRect(0, 0, cv.width, cv.height);
    st.draw(c, t);
    let busy = !!st.land;
    if (fc) fc.clearRect(0, 0, innerWidth, innerHeight);
    const br = box.getBoundingClientRect();
    flights = flights.filter((f) => {
      const u = clamp((t - f.ts) / f.dur);
      const to = { x: br.left + st.x, y: br.top + st.top(f.back ? st.n : st.n) - st.step * .5 };
      const A = f.back ? to : f.from, B = f.back ? f.from : to;
      const k = f.back ? easeIO(u) : u * u * (3 - 2 * u);
      const x = lerp(A.x, B.x, k), y = lerp(A.y, B.y, k) - Math.sin(Math.PI * k) * f.arc;
      drawTumble(fc, x, y, st.cw * lerp(f.back ? 1 : .7, f.back ? .7 : 1, k), 25 - f.spin * (1 - u), 0, f.back ? 1 - u * .6 : 1);
      if (u >= 1) {
        if (!f.back) { st.n += 1; st.land = { t, dir: rnd() < .5 ? -1 : 1 }; }
        return false;
      }
      return true;
    });
    if (flights.length || busy) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function update() {
    // how many visits are behind the reading line (a little above the middle of the screen)
    const line = innerHeight * .56;
    let k = 0;
    visits.forEach((v, i) => { const r = $('.print', v).getBoundingClientRect(); if (r.top + r.height * .5 < line) k = i + 1; });
    if (k === reached) return;
    if (RM) { reached = k; st.n = total(k); clockOn(k); draw(); return; }
    fixed(); if (!fc) fc = canvasFit(fly, innerWidth, innerHeight);
    const t = now();
    if (k > reached) {
      for (let i = reached; i < k; i++) {
        const pr = $('.print', visits[i]).getBoundingClientRect();
        const m = +visits[i].dataset.coins || 1;
        for (let j = 0; j < m; j++) flights.push({ ts: t + j * .16, dur: .78, from: { x: pr.left + pr.width * (.5 + (j - (m - 1) / 2) * .22), y: pr.top + pr.height * .78 }, arc: 80 + j * 24, spin: 40 + j * 9, back: false });
      }
    } else {
      for (let i = reached - 1; i >= k; i--) {
        const pr = $('.print', visits[i]).getBoundingClientRect();
        const m = +visits[i].dataset.coins || 1;
        for (let j = 0; j < m; j++) { st.n = Math.max(BASE, st.n - 1); flights.push({ ts: t + j * .08, dur: .6, from: { x: pr.left + pr.width * .5, y: pr.top + pr.height * .78 }, arc: 60, spin: 30, back: true }); }
      }
    }
    flights.forEach((f) => { if (f.ts > t) f.ts = Math.max(f.ts, t); });
    reached = k; clockOn(k);
    kick();
  }
  ready.then(() => {
    layout();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => { layout(); update(); });
    update();
  });
})();

// ================================================================ 02 · status: steps of coins, the pin climbs
(() => {
  const sec = $('.rw-status'); if (!sec) return;
  const wrap = $('.rw-steps', sec), cv = $('.rw-steps-c', sec);
  const N = [3, 7, 12, 18, 25];
  let c, W, H, stacks = [], pin = { k: -1, from: 0, ts: 0 }, raf = 0, built = 0, bt = 0, seen = false;
  function layout() {
    const r = wrap.getBoundingClientRect(); W = r.width; H = r.height;
    c = canvasFit(cv, W, H);
    const phone = isPhone();
    const C = SP.meta.coin;
    const pinH = H * .2;
    const cwH = (H - pinH - 40) / (N[4] * C.step / C.dia + .45);
    const cw = Math.min(W * (phone ? .16 : .1), cwH, 170);
    const xs = phone ? [.13, .32, .5, .68, .87] : [.16, .33, .5, .67, .84];
    const keep = stacks.map((s) => s.n);
    stacks = N.map((n, i) => new Stack({ x: W * xs[i], y: H - cw * .32, cw, n: keep[i] ?? (RM ? n : 0), target: n, seed: 50 + i }));
    draw();
  }
  function prog() {
    const r = wrap.getBoundingClientRect();
    return clamp((innerHeight * .82 - r.top) / (innerHeight * .62));
  }
  function draw() {
    raf = 0; if (!SP.meta) return;
    const t = now();
    c.clearRect(0, 0, W, H);
    let busy = false;
    // the stacks fill, left to right, a coin every 40 ms, once they are first seen
    if (seen && !RM) {
      const want = Math.floor((t - bt) / .04);
      let k = 0;
      stacks.forEach((s) => { const add = clamp(want - k, 0, s.target); if (add > s.n) { s.n = add; s.land = { t, dir: rnd() < .5 ? -1 : 1 }; } if (s.n < s.target) busy = true; k += s.target; });
    }
    stacks.forEach((s) => { s.draw(c, t); if (s.land) busy = true; });
    // the pin: stands on the top of the step you have reached, hops to the next as you scroll
    if (SP.pin && built) {
      const P = SP.meta.pin, k = clamp(Math.floor(prog() * 5), 0, 4);
      if (k !== pin.k) { pin.from = pin.k < 0 ? k : pin.k; pin.k = k; pin.ts = RM ? -9 : t; }
      const u = clamp((t - pin.ts) / .55);
      const A = stacks[pin.from], B = stacks[pin.k];
      const ax = A.x, ay = A.top(A.target), bx = B.x, by = B.top(B.target);
      const e = easeIO(u);
      const apex = Math.max(36, Math.abs(by - ay) * .35 + 40);
      const x = lerp(ax, bx, e), y = lerp(ay, by, e) - Math.sin(Math.PI * u) * apex;
      const ph = B.cw * 1.25, s = ph / P.h, pw = P.w * s;
      let sy = 1, sx = 1;
      const land = (t - pin.ts - .55);
      if (u >= 1 && land < .5) { const a = land; sy = 1 - .16 * Math.exp(-a / .07) * Math.cos(a * 30); sx = 1 + (1 - sy) * .6; }
      const fr = u < 1 ? (bx > ax ? 2 : 1) : 0;
      // its contact shadow on the coin's face
      c.save(); c.fillStyle = `rgba(${SH}, ${.32 * (1 - Math.sin(Math.PI * u) * .7)})`; c.filter = 'blur(3px)';
      c.beginPath(); c.ellipse(x + 4, lerp(ay, by, e), B.cw * .22 * (1 - Math.sin(Math.PI * u) * .4), B.cw * .06, 0, 0, Math.PI * 2); c.fill(); c.restore();
      c.save(); c.translate(x, y); c.scale(sx, sy);
      c.drawImage(SP.pin, fr * P.w, 0, P.w, P.h, -P.px * s, -P.py * s, pw, ph);
      c.restore();
      if (u < 1 || land < .5) busy = true;
    }
    if (busy) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  ready.then(() => {
    if (!SP.meta) return;
    layout();
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; bt = now(); setTimeout(() => { built = 1; kick(); }, RM ? 0 : 1300); kick(); } }, { threshold: .35 }).observe(wrap);
    if (RM) { built = 1; }
    addEventListener('scroll', () => { if (built) kick(); }, { passive: true });
    addEventListener('resize', layout);
  });
})();

// ================================================================ 03 · cashback: the film's tag turns round
(() => {
  const sec = $('.rw-tagsec'); if (!sec) return;
  const tag = $('.rw-tag', sec), card = $('.rw-tag-card', sec);
  const shadow = document.createElement('span'); shadow.className = 'rw-tag-shadow'; tag.appendChild(shadow);
  let sway = 0, vel = 0, lastY = scrollY, raf = 0, on = false;
  function frame() {
    raf = 0;
    const r = sec.getBoundingClientRect();
    const p = clamp((innerHeight - r.top) / (innerHeight + r.height));
    // it turns from the film's face (Cashback £102, +£10) to its back (up to 10%) through the middle of the section
    const turn = RM ? (p > .5 ? 180 : 0) : easeIO(clamp((p - .36) / .26)) * 180;
    // and swings on its twine with the scroll's speed, a damped pendulum
    const dy = scrollY - lastY; lastY = scrollY;
    if (!RM) { vel += (-dy * .06 - sway) * .08; vel *= .9; sway += vel; sway = clamp(sway, -9, 9); }
    tag.style.transform = `rotate(${sway.toFixed(3)}deg)`;
    card.style.transform = `rotateY(${turn.toFixed(2)}deg) rotateX(${(sway * -.4).toFixed(2)}deg)`;
    const k = Math.abs(Math.cos(turn * Math.PI / 180));
    shadow.style.transform = `translate(${(sway * 1.6).toFixed(1)}px, 0) scaleX(${(.15 + .85 * k).toFixed(3)})`;
    if (on && (Math.abs(vel) > .002 || Math.abs(sway) > .01)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) kick(); }, { threshold: 0 }).observe(sec);
  addEventListener('scroll', () => { if (on) kick(); }, { passive: true });
  frame();
})();

// ================================================================ 04 · spend them
(() => {
  const sec = $('.rw-spend'); if (!sec) return;
  const stage = $('.rw-spend-stage', sec), video = $('.rw-spend-video', sec), table = $('.rw-table', sec);
  const items = $$('.rw-item', table);
  const NAMES = [['plinth', 'drink'], ['plinth', 'meal', 'cloche'], ['plinth', 'gift']];
  let M = null, played = false;
  function place() {
    if (!M) return;
    const S = M.spend;
    items.forEach((it, i) => {
      const w = it.getBoundingClientRect().width, k = w / S.plinth_dia;
      const ax = w * .5, ay = w * .62;
      const set = (img, name, sh) => {
        const d = S.sprites[name];
        if (sh) { Object.assign(img.style, { width: d.sw * k * 2 + 'px', left: ax - d.sax * k * 2 + 'px', top: ay - d.say * k * 2 + 'px' }); }
        else Object.assign(img.style, { width: d.w * k + 'px', left: ax - d.ax * k + 'px', top: ay - d.ay * k + 'px' });
      };
      const names = NAMES[i];
      $('.rw-plinth', it) && set($('.rw-plinth', it), 'plinth');
      $('.rw-thing', it) && set($('.rw-thing', it), names[1]);
      $('.rw-cloche', it) && set($('.rw-cloche', it), 'cloche');
      $$('.rw-sh img', it).forEach((im) => set(im, im.dataset.n, true));
    });
  }
  // the shadows under each: the plinth's, the reward's (and the cloche's)
  items.forEach((it, i) => {
    const sh = $('.rw-sh', it);
    NAMES[i].forEach((n) => { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = `img/rewards/${n}-sh.webp`; im.dataset.n = n; im.className = `is-${n}`; sh.appendChild(im); });
  });
  META.then((m) => { M = m; place(); });
  addEventListener('resize', place);

  const shOf = (it, n) => $(`.rw-sh .is-${n}`, it);
  // a thing lands: it falls from above the paper, gathers speed, squashes a hair on contact and settles; its shadow
  // gathers under it as it comes down
  function land(el, sh, at, h = 520) {
    const fall = [{ transform: `translateY(${-h}px)`, opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: .62, easing: 'cubic-bezier(.3,0,.2,1)' },
      { transform: 'translateY(0) scale(1.03, .96)', offset: .74 }, { transform: 'translateY(-3px) scale(.99, 1.01)', offset: .86 }, { transform: 'none', opacity: 1 }];
    el.animate(fall, { duration: 760, delay: at * 1000, easing: 'cubic-bezier(.55,0,.85,.4)', fill: 'backwards' });
    if (sh) sh.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: at * 1000 + 160, easing: 'ease-out', fill: 'backwards' });
  }
  function run() {
    if (played) return; played = true;
    if (RM) { liftCloche(true); return; }
    // on the spend film's own beats: its coins land at about 0.45, 0.62 and 0.80 s, the coupe 1.0, the meal under
    // its cloche 1.4, the gift 1.8; the page's land with them, then the cloche lifts
    const [d, m, g] = items;
    land($('.rw-plinth', d), shOf(d, 'plinth'), .45, 640);
    land($('.rw-plinth', m), shOf(m, 'plinth'), .62, 640);
    land($('.rw-plinth', g), shOf(g, 'plinth'), .8, 640);
    land($('.rw-thing', d), shOf(d, 'drink'), 1.0, 560);
    land($('.rw-thing', m), shOf(m, 'meal'), 1.4, 560);
    land($('.rw-cloche', m), shOf(m, 'cloche'), 1.4, 560);
    land($('.rw-thing', g), shOf(g, 'gift'), 1.8, 560);
    items.forEach((it) => it.classList.add('is-on'));
    setTimeout(() => liftCloche(), 2900);
    if (video) {
      if (!video.src) video.src = video.dataset.src;
      const stopAt = 3.45;
      const go = () => { video.currentTime = 0; video.play().catch(() => {}); };
      if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
      video.addEventListener('playing', () => {
        const stop = () => { video.pause(); if (Math.abs(video.currentTime - stopAt) > .01) video.currentTime = stopAt; };
        const late = () => { if (video.currentTime >= stopAt - .02) stop(); };
        video.addEventListener('timeupdate', late); video.addEventListener('ended', late);
        if (video.requestVideoFrameCallback) { const f = (_, m) => { if (m.mediaTime >= stopAt - .02) stop(); else if (!video.paused) video.requestVideoFrameCallback(f); }; video.requestVideoFrameCallback(f); }
        else { const f = () => { if (video.currentTime >= stopAt - .02) stop(); else if (!video.paused) requestAnimationFrame(f); }; requestAnimationFrame(f); }
      }, { once: true });
    }
  }
  let lifted = false;
  function liftCloche(still) {
    const m = items[1]; if (!m) return;
    const cl = $('.rw-cloche', m), sh = shOf(m, 'cloche');
    lifted = true;
    const to = 'translate(-18%, -46%) rotate(-21deg)';
    if (still) { cl.style.transform = to; sh && (sh.style.opacity = 0); return; }
    cl.animate([{ transform: 'none' }, { transform: 'translate(-2%, -9%) rotate(-3deg)', offset: .25 }, { transform: to }], { duration: 1100, easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'forwards' });
    sh && sh.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(8%, -4%) scale(1.2)' }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
  }
  // hover the meal: the cloche lifts a little higher, and settles back
  const meal = items[1];
  if (meal && !RM) {
    meal.style.pointerEvents = 'auto';
    meal.addEventListener('pointerenter', () => { if (!lifted) return; $('.rw-cloche', meal).animate([{ transform: 'translate(-18%, -46%) rotate(-21deg)' }, { transform: 'translate(-22%, -62%) rotate(-27deg)' }, { transform: 'translate(-18%, -46%) rotate(-21deg)' }], { duration: 900, easing: 'cubic-bezier(.3,.1,.2,1)' }); });
  }
  if (!RM) items.forEach((it) => $$('img', it).forEach((im) => { if (!im.closest('.rw-sh')) im.style.opacity = 0; }));
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      items.forEach((it) => $$('img', it).forEach((im) => { im.style.opacity = ''; }));
      run();
    }
  }, { threshold: .45 }).observe(stage);
  // the film's element: preload as the section comes near
  new IntersectionObserver(([e]) => { if (e.isIntersecting && video && !video.src) { video.preload = 'auto'; video.src = video.dataset.src; } }, { rootMargin: '600px 0px' }).observe(stage);
})();

// ================================================================ 05 · the token: a coin rolls in on its edge
(() => {
  const sec = $('.rw-token'); if (!sec) return;
  const wrap = $('.rw-token-coin', sec), cv = $('.rw-token-c', sec);
  let c, W, H, raf = 0, on = false;
  function layout() { const r = wrap.getBoundingClientRect(); W = r.width; H = r.height; c = canvasFit(cv, W, H); frame(); }
  function frame() {
    raf = 0; if (!c || !SP.face || !SP.meta || !SP.meta.face) return;
    const F = SP.meta.face;
    const r = wrap.getBoundingClientRect();
    const p = RM ? 1 : clamp((innerHeight * .95 - r.top) / (innerHeight * .7));
    const R = Math.min(H * .34, W * .32, 220);
    const floor = H * .86, cx = W * (isPhone() ? .5 : .56);
    const e = easeOut(p);
    const x = lerp(-R * 1.2, cx, e);
    const ang = (x - cx) / R;                                             // rolling, not sliding: it turns its own arc
    const lean = (1 - e) * .06;
    c.clearRect(0, 0, W, H);
    // its shadow: a soft band along the paper, to the right (the window is upper left)
    c.save(); c.fillStyle = `rgba(${SH}, .34)`; c.filter = 'blur(10px)';
    c.beginPath(); c.ellipse(x + R * .8, floor - R * .04, R * 1.05, R * .1, -.06, 0, Math.PI * 2); c.fill();
    c.fillStyle = `rgba(${SH}, .5)`; c.filter = 'blur(3px)';
    c.beginPath(); c.ellipse(x, floor, R * .26, R * .04, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    const s = R / F.r;
    c.save(); c.translate(x, floor - R); c.rotate(lean); c.rotate(ang);
    c.drawImage(SP.face, -F.cx * s, -F.cy * s, F.w * s, F.h * s);
    c.restore();
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) kick(); }, { threshold: 0 }).observe(wrap);
  addEventListener('scroll', () => { if (on) kick(); }, { passive: true });
  ready.then(layout);
  addEventListener('resize', layout);
})();
// (01's prints are the shell's film frames: site.js plays them only while they are on screen)
