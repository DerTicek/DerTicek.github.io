// VIBEZ · Paper Studio · Rewards (rewards.html, css/rewards.css)
// The film's rose-gold coins carry the page. Every coin is drawn from sprites rendered from the film's own model and
// light (tools/rewards_sprites.py: S19's coin lying flat, four turns of its pin; S20's plinths and rewards; the pin;
// the coin face on), so a stack on the page is built a coin at a time as the film builds its own.
//   00 lead     the points film plays; its coins pile up into towers on the paper round the print, landing on the
//               film's own beats and then in a cascade on the 120 bpm grid; tap the paper to drop one more
//   01 loyalty  a night out (19:30 the door, 20:30 the table, 21:00 friends): each visit's print throws its coins on
//               to one tower that stays beside you (sticky), and takes them back if you scroll back; while you scroll
//               down the tower falls with you, its coins apart in the air, and lands on itself when you stop
//   02 status   five stacks, each taller than the last; the pin (you) climbs them as you scroll
//   03 cashback the film's tag hangs on its twine and turns round as you pass (the film's amounts, then up to 10%)
//   04 spend    the film's three coins land on the paper as plinths and the drink, the meal (under its cloche) and
//               the gift land on them on the spend film's beats; then the cloche lifts
//   05 token    a coin rolls in on its edge and stands
// Everything stops when off screen; reduced motion shows every end state, still.
//
// How the coins stay right (site round three, 6 Dec: "a coin gets stuck on the page with sticky scroll... the ones
// that get thrown onto the pile are especially buggy"):
//   - what the scroll asks for is a pure function of the scroll (01: which visits are past the reading line; 02: which
//     step you are on). The coins only ever move towards it, from wherever they are, and any coin can turn round.
//   - every coin is drawn in a canvas that moves with the thing it lands on (01: the canvas lives inside the sticky
//     tower and covers the screen beside it), never in a fixed overlay, and the canvas is cleared whole every frame
//     it draws, so nothing can be left behind when a pinned section un-pins or the loop stops.
//   - time is simulated: each loop advances by the frame's own dt, clamped (a tab that was away, a long frame, a
//     stalled film: everything carries on from where it was, nothing lands all at once or starts mid-air).
//   - off screen (an anchor jump, a fling past) a section is simply set to where it should be.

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
const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const now = () => performance.now() / 1000;
const isPhone = () => innerWidth <= 760;
let rnd = mulberry(7);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a frame loop that runs only while something moves: kick() asks for a frame; step(dt) returns true to go on. dt is
// the frame's own, clamped to 1/20 s, so nothing jumps after a hidden tab or a long frame: it carries on where it was
function loop(step) {
  let raf = 0, last = 0;
  const tick = (ms) => {
    raf = 0;
    if (document.hidden || document.body.classList.contains('ms-open')) { last = 0; return; }
    const t = ms / 1000, dt = last ? clamp(t - last, 0, 1 / 20) : 1 / 60;
    last = t;
    if (step(dt)) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('vz:menu', kick);
  return kick;
}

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
const TUMBLE = { cell: 256, cols: 8, n: 32, dia: 0.74 * 256, flat: 25 };  // the coin fills 74 % of its cell; frame 25
                                                                    // lies face up, as a coin on a stack does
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
// The coins at rest are drawn into the stack's own small canvas (shadow + coins, blur baked in) whenever their count
// changes. Coins that have just landed are drawn live, each on its own clock, so several can settle at once: each
// meets the stack at an angle, rocks on its rim with a small hop and settles, and the stack under it rattles.
const SETTLE = .66;
class Stack {
  constructor(o) {
    Object.assign(this, { n: 0, blur: 0, seed: 1, alpha: 1 }, o);
    const r = mulberry(this.seed * 97 + 13);
    this.jit = Array.from({ length: 80 }, (_, i) => ({ dx: (r() - .5) * (i ? .05 : 0), row: Math.floor(r() * 4) }));
    this.cache = null; this.cacheKey = '';
    this.live = [];                                                   // { i, a: age (s), dir, amp, dy, hand }
  }
  get s() { return this.cw / SP.meta.coin.dia; }
  get step() { return SP.meta.coin.step * this.s; }
  top(n = this.n) { return this.y - n * this.step; }                // the paper point under coin n's foot
  slotX(i) { return this.x + this.jit[i % 80].dx * this.cw; }
  centre(i) { return this.top(i) - this.step * .5; }                  // where a tumbling coin's middle meets slot i
  // a coin arrives on top. amp: how hard (1 = a throw); dy: how far above its slot it still is (it comes down the
  // rest of the way as it settles); hand: it came in as the tumble sprite, which hands over for a few frames
  land(dir, amp = 1, dy = 0, hand = true) { this.live.push({ i: this.n, a: 0, dir, amp, dy, hand }); this.n += 1; }
  take() { if (this.n <= 0) return; this.n -= 1; this.live = this.live.filter((l) => l.i < this.n); }
  tick(dt) {
    for (const l of this.live) l.a += dt;
    this.live = this.live.filter((l) => l.a < SETTLE && l.i < this.n);
    return this.live.length > 0;
  }
  get busy() { return this.live.length > 0; }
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
  bake(n, shadowN = n) {
    // the stack's coins 0..n-1 and its shadow (cast by shadowN coins: the live ones are part of the stack's
    // silhouette too), in a canvas of their own, re-made only when the counts or the size change
    const cw = this.cw, H = Math.max(n, shadowN) * this.step;
    const pad = 14 + this.blur * 3, sh = H * .78 + cw * .5 + 10 + H * .07 * 2;   // room for the shadow's reach and blur
    const w = pad + cw * .62 + Math.max(cw * .62, sh) + pad, h = H + cw * .9 + pad * 2;
    const key = `${n}|${shadowN}|${cw.toFixed(2)}|${this.blur}`;
    if (this.cacheKey === key) return;
    const cv = this.cache || (this.cache = document.createElement('canvas'));
    const c = canvasFit(cv, w, h);
    c.clearRect(0, 0, w, h);
    const ox = pad + cw * .62, oy = h - pad - cw * .22;
    this.ox = ox; this.oy = oy; this.cw0 = w; this.ch0 = h;
    if (this.blur && 'filter' in c) c.filter = `blur(${this.blur}px)`;
    if (shadowN > 0) this.shadow(c, ox, oy, shadowN);
    for (let i = 0; i < n; i++) this.drawCoin(c, i, ox, oy);
    c.filter = 'none';
    this.cacheKey = key;
  }
  draw(c) {
    if (!SP.coins || !SP.meta) return;
    const live = this.live;
    let lo = this.n;
    for (const l of live) lo = Math.min(lo, l.i);
    this.bake(lo, this.n);
    let rx = 0;                                                       // the stack under a landing coin rattles
    for (const l of live) rx += Math.sin(l.a * 2 * Math.PI * 17) * Math.exp(-l.a / .09) * this.cw * .006 * Math.min(1.2, l.amp);
    if (this.cache) {
      c.globalAlpha = this.alpha;
      c.drawImage(this.cache, this.x - this.ox + rx, this.y - this.oy, this.cw0, this.ch0);
      c.globalAlpha = 1;
    }
    if (lo >= this.n) return;
    if (this.blur && 'filter' in c) c.filter = `blur(${this.blur}px)`;
    c.globalAlpha = this.alpha;
    for (let i = lo; i < this.n; i++) {
      const l = live.find((q) => q.i === i);
      if (!l) { this.drawCoin(c, i, this.x + rx, this.y); continue; }
      // it meets the stack at an angle, rocks on its rim and settles (a damped wobble), with a small hop; any height it
      // still had above its slot it comes down quickly
      const a = l.a, A = l.amp;
      const rot = l.dir * .16 * A * Math.exp(-a / .13) * Math.cos(a * 2 * Math.PI * 6.5);
      const hop = Math.abs(Math.sin(a * 2 * Math.PI * 6.5)) * Math.exp(-a / .07) * this.cw * .045 * A;
      const dy = l.dy * Math.exp(-a / .04);
      this.drawCoin(c, i, this.x + rx, this.y - hop - dy, rot);
      // the tumble's flat frame fades into the stack's own coin over the first frames (two renders of one coin)
      if (l.hand && a < .1 && SP.tumble) {
        c.globalAlpha = this.alpha * (1 - a / .1);
        drawTumble(c, this.slotX(i) + rx, this.centre(i) - hop - dy, this.cw, TUMBLE.flat, 0, this.alpha * (1 - a / .1), true);
        c.globalAlpha = this.alpha;
      }
    }
    c.globalAlpha = 1; c.filter = 'none';
  }
}

// a coin in the air: the hero's tumble (32 frames: one full turn about the coin's width)
function drawTumble(c, x, y, cw, f, blur = 0, alpha = 1, keepFilter = false) {
  if (!SP.tumble || alpha <= 0) return;
  const k = cw / TUMBLE.dia, d = TUMBLE.cell * k, fi = ((Math.round(f) % 32) + 32) % 32;
  if (blur && 'filter' in c && !keepFilter) c.filter = `blur(${blur}px)`;
  const a0 = c.globalAlpha;
  c.globalAlpha = alpha;
  c.drawImage(SP.tumble, (fi % 8) * 256, Math.floor(fi / 8) * 256, 256, 256, x - d / 2, y - d / 2, d, d);
  c.globalAlpha = a0;
  if (!keepFilter) c.filter = 'none';
}

// a throw under gravity between two points that may move while the coin is in the air (the page scrolls, the tower is
// pinned): u is the coin's time in its flight (0..1); the path is a true parabola through a (u = 0) and b (u = 1) with
// its top `lift` px above the higher of the two (x moves evenly, y with constant gravity), so a throw, a drop and a
// throw played backwards are all real arcs
function arc(a, b, lift, u) {
  const apex = Math.min(a.y, b.y) - lift;
  const s1 = Math.sqrt(Math.max(1e-3, a.y - apex)), s2 = Math.sqrt(Math.max(1e-3, b.y - apex));
  const us = s1 / (s1 + s2), K = (s1 + s2) * (s1 + s2);
  return { x: lerp(a.x, b.x, u), y: apex + K * (u - us) * (u - us), K, us };
}

// ================================================================ 00 · the lead
const lead = (() => {
  const el = $('.rw-lead');
  if (!el) return null;
  const back = $('.rw-coins.is-back', el), front = $('.rw-coins.is-front', el);
  const video = $('.rw-lead-video', el), print = $('.rw-lead-film', el);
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
  let W = 0, H = 0, CH = 0, P = null, towers = [], byId = {}, cb, cf, falling = [], visible = true, built = false;
  let queue = [], filmT = 0, glintT = -1, nextGlint = 0, glintTimer = 0;

  function layout() {
    const r = el.getBoundingClientRect(), pr = print.getBoundingClientRect();
    W = r.width; H = r.height;
    const title = $('.rw-h1', el).getBoundingClientRect();
    const stacked = title.bottom <= pr.top;
    P = { x: pr.left - r.left + pr.width / 2, foot: pr.bottom - r.top, w: pr.width, h: pr.height,
      copyRight: stacked ? W : pr.left - r.left - 10, copyBottom: (stacked ? title : $('.rw-lead-copy', el).getBoundingClientRect()).bottom - r.top };
    // the canvases run on a little below the section, so the nearest tower is never cut by its edge as you scroll
    CH = H + Math.round(P.h * .2 + 40);
    cb = canvasFit(back, W, CH); cf = canvasFit(front, W, CH);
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
    dirty = true; kick();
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
      return { ...d, fall, x0: (rnd() - .5) * t.cw * 1.6, spin: 30 + rnd() * 26, started: false };
    });
  }

  function start() {
    if (built) return;
    built = true; filmT = 0;
    queue = schedule();
    kick();
  }

  // a coin begins to fall: from above the paper (the top of the section), towards the top of its tower
  function spawn(id, fall, x0, spin, age = 0) {
    const t = byId[id]; if (!t) return;
    falling.push({ id, age, fall, x0, spin, y0: -t.cw - 30 - rnd() * 90, slot: t.n + falling.filter((f) => f.id === id).length });
  }

  let dirty = true;
  const kick = loop((dt) => {
    if (!visible || !SP.meta || !cb) return false;
    // the film's clock: it runs with the frames (so a hidden tab or a scroll away pauses the cascade where it is) and
    // follows the film itself while the film plays normally
    if (built) {
      filmT += dt;
      if (!video.paused && !video.ended && video.currentTime > 0 && video.currentTime < 2.9 && Math.abs(video.currentTime - filmT) < .2) filmT = video.currentTime;
    }
    let busy = false;
    for (const d of queue) {
      if (d.started) continue;
      busy = true;
      if (filmT < d.tl - d.fall) continue;
      d.started = true;
      // on time it starts at the top; late (a stall), it still starts at the top, never in mid-air
      spawn(d.id, d.fall, d.x0, d.spin, Math.min(filmT - (d.tl - d.fall), 1 / 30));
    }
    // the falling coins: each heads for the slot it will land in (the next free one on its tower, counting the
    // coins that will land there before it), eased so that a slot taken by another coin never makes it jump
    const rank = {};
    falling.sort((a, b) => b.age / b.fall - a.age / a.fall);
    for (const f of falling) {
      const t = byId[f.id]; if (!t) continue;
      const want = t.n + (rank[f.id] = (rank[f.id] ?? -1) + 1);
      f.slot += (want - f.slot) * (1 - Math.exp(-dt / .05));
      f.age += dt;
    }
    falling = falling.filter((f) => {
      const t = byId[f.id];
      if (!t) return false;
      if (f.age < f.fall) return true;
      t.land(rnd() < .5 ? -1 : 1, 1, (f.slot - t.n) * t.step);
      return false;
    });
    for (const t of towers) if (t.tick(dt)) busy = true;
    if (falling.length) busy = true;
    // the window's light glints along the rose gold now and then: a soft band crosses the towers (only their own
    // pixels: source-atop), every 6.5 s once the cascade is over
    if (!RM && built && !busy && glintT < 0 && nextGlint && now() >= nextGlint) glintT = 0;
    if (glintT >= 0) { glintT += dt / 1.7; busy = true; if (glintT >= 1) { glintT = -1; armGlint(6.5); } }
    if (!busy && built && !RM && !nextGlint) armGlint(2.5);
    if (busy || dirty) draw();
    dirty = false;
    return busy || glintT >= 0;
  });
  function armGlint(s) {
    nextGlint = now() + s;
    clearTimeout(glintTimer); glintTimer = setTimeout(kick, s * 1000 + 20);
  }

  function draw() {
    cb.clearRect(0, 0, W, CH); cf.clearRect(0, 0, W, CH);
    for (const t of towers) t.draw(t.layer === 'back' ? cb : cf);
    for (const f of falling) {
      const t = byId[f.id]; if (!t) continue;
      const u = clamp(f.age / f.fall);
      const y = lerp(f.y0, t.centre(f.slot), u * u);                      // gravity: it gathers speed
      const x = t.x + f.x0 * (1 - easeOut(u));
      const fr = TUMBLE.flat - f.spin * f.fall * (1 - u);
      // Clear the headline before fading in coins on its side of the set.
      const clear = Math.max(x - P.copyRight, y - P.copyBottom);
      const alpha = smooth(t.cw * .4, t.cw * .84, clear);
      if (alpha) drawTumble(t.layer === 'back' ? cb : cf, x, y, t.cw, fr, t.blur, alpha);
    }
    if (glintT >= 0 && glintT < 1) {
      const gx = lerp(-W * .25, W * 1.25, easeIO(glintT)), bw = W * .16;
      for (const c of [cb, cf]) {
        c.save(); c.globalCompositeOperation = 'source-atop';
        const g = c.createLinearGradient(gx - bw, 0, gx + bw, H * .35);
        g.addColorStop(0, 'rgba(255, 238, 226, 0)'); g.addColorStop(.5, 'rgba(255, 238, 226, .26)'); g.addColorStop(1, 'rgba(255, 238, 226, 0)');
        c.fillStyle = g; c.fillRect(0, 0, W, CH); c.restore();
      }
    }
  }

  // tap the paper: one more coin on the nearest stack (each grows at most a little past its own height). A click,
  // not a pointerdown: a finger that starts a scroll on the paper drops nothing
  el.addEventListener('click', (e) => {
    if (RM || !built || e.target.closest('a, button, input, .mast')) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left;
    let best = null, bd = 1e9;
    towers.forEach((t) => {
      if (t.id === 'flat') return;
      const coming = falling.filter((f) => f.id === t.id).length;
      if (t.n + coming >= t.target + 8) return;
      const d = Math.abs(t.x - x) + (t.layer === 'front' ? 0 : 30);
      if (d < bd) { bd = d; best = t; }
    });
    if (!best) return;
    spawn(best.id, .55, (rnd() - .5) * best.cw, 34 + rnd() * 20);
    kick();
    if (hint) hint.classList.add('is-done');
  });

  // the film: the points cut plays once (2.92 s), the coins on its clock; it holds its last frame
  let near = true, filmReady = false;
  function playFilm() {
    if (RM) { start(); return; }
    if (!video.src) video.src = cutSrc(ASSETS, 'points');
    const go = () => { video.currentTime = 0; filmReady = true; syncFilm(); };
    if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
    video.addEventListener('playing', () => { if (!built) start(); filmT = video.currentTime; kick(); }, { once: true });
    setTimeout(start, 1600);                                              // the coins go even if the film cannot
  }
  if (RM) video.setAttribute('poster', ASSETS + 'film/posters/points.jpg');

  function syncFilm() {
    visible = near && !document.hidden && !el.closest('[inert]');
    if (!visible) { video.pause(); return; }
    dirty = true; kick();
    // Resume the cascade and film together, leaving a completed shot on its last frame.
    if (filmReady && video.paused && !video.ended) video.play()?.catch(() => {});
  }
  new IntersectionObserver(([e]) => { near = e.isIntersecting; syncFilm(); }).observe(el);
  document.addEventListener('visibilitychange', syncFilm);
  document.addEventListener('vz:menu', syncFilm);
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
// What the scroll asks for: the visits whose print has passed the reading line (a little above the middle of the
// screen) have given their coins to the tower (3, 3 and 6 with friends); the others have them back. That is all the
// state there is. Each coin is thrown out of its visit's print on a real arc and lands on the tower, or hops off the
// top of the tower and is thrown back into the print. A coin in the air always finishes its arc (a thrown coin cannot
// change its mind); if the scroll has changed its mind meanwhile, it lands and is thrown straight back. So every
// throw is a whole, real one, and the tower always ends up with exactly what the scroll says. The tower and the
// throws share one canvas inside the sticky tower, so they are pinned with it and leave with it.
//
// The pile in free fall (fx-rewards, 8 Dec; Adrian: "when im scrolling down make the pile on the left literally fall
// but then when i stop scrolling or scroll up they fall onto each other make it look like free fall"). The tower is
// pinned: while you scroll down it is carried down the page with you, like a lift going down. So it falls as a lift in
// free fall does: the scroll pulls the floor out from under it, and the faster you scroll, the nearer the pile is to
// weightless (w, 0 .. 1). Its coins lift off one another (the stack springs apart, the top coins the most, as far as
// the room above it allows), turn, rock and drift in the air, falling down the page with you. Stop, or scroll up, and
// gravity is back (scrolling up, a little more than back: the lift going up): the coins fall onto each other in real
// free fall, the lowest first, and land with small bounces, tilts and wobbles, and come to rest as the stack.
// Every coin is a body: velocity, constant gravity (scaled by the pile's fall), the air's drag and swirl only while it
// is weightless, collisions with the paper and with the coin under it (restitution, an off-centre knock tilts it),
// friction and its rim's rocking as it settles. Nothing is eased to a place. The coins thrown in from the prints are
// bodies too as they arrive: they land on the pile's top with the speed of their arc. Bounded: the coins stay in
// their column, between the paper and the top of the tower's box (under the copy); a coin at rest is drawn baked.
// ?fxfall=off: the pile never lifts (the landings are still physical).
(() => {
  const sec = $('.rw-earn'); if (!sec) return;
  const cv = $('.rw-tower-c', sec), box = $('.rw-tower', sec), grid = $('.rw-earn-grid', sec), head = $('.rw-earn-head', sec);
  const visits = $$('.rw-visit', sec), prints = visits.map((v) => $('.print', v)), hours = $$('.rw-tower-cap span', sec);
  const M = visits.map((v) => +v.dataset.coins || 1);
  const BASE = 4;
  const FALL = new URLSearchParams(location.search).get('fxfall') || 'on';
  const reached = visits.map(() => false), landed = visits.map(() => 0), cool = visits.map(() => 0);
  let c = null, st = null, CV = null, on = false, G = 3400, flights = [], pileCool = 0, shown = -1, dirty = true;
  // the pile: its coins (bottom first), the paper (Y0) and the column (X0), the room (CEIL, SIDE), the scroll's pull
  let coins = [], Y0 = 0, X0 = 0, CEIL = 0, SIDE = 0, w = 0, up = 0, vs = 0, lastY = null, lastT = 0, T = 0, rattles = [], shade = null;

  const clockOn = (k) => {
    if (k === shown) return;
    shown = k;
    hours.forEach((h, i) => h.classList.toggle('is-on', i < k));
    visits.forEach((visit, i) => visit.classList.toggle('is-collected', i < k));
  };
  const want = (i) => (reached[i] ? M[i] : 0);

  // ---------------------------------------------------------------- the pile's coins
  const E = .28;                                                      // restitution, coin on coin and on the paper
  const TAU = .3;                                                     // the air's drag while weightless (s)
  const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  const hy = (k) => .5 * (st.step * Math.abs(Math.cos(k.p)) + st.cw * .94 * Math.abs(Math.sin(k.p)));   // half its height in the column
  const vtop = (k) => st.cw * (.21 * Math.abs(Math.cos(k.p)) + .5 * Math.abs(Math.sin(k.p)));          // its picture's top above its middle
  const slot = (i) => Y0 - (i + .5) * st.step;                       // a flat coin's middle, i coins up
  const seat = (i) => st.jit[i % 80].dx * st.cw;                      // its place across, as the stack has it
  const coin = (i, o) => Object.assign({ y: slot(i), vy: 0, x: seat(i), vx: 0, r: 0, vr: 0, p: 0, vp: 0, rest: true, hit: 9, hand: 0, ph: rnd() * 6.283 }, o);
  const restPile = (n) => { coins = Array.from({ length: n }, (_, i) => coin(i)); rattles = []; };
  const pileTop = () => (coins.length ? coins[coins.length - 1].y - hy(coins[coins.length - 1]) : Y0);

  function layout() {
    const phone = isPhone();
    const tb = box.getBoundingClientRect(), gr = grid.getBoundingClientRect();
    // where the tower's box sits on the screen while it is pinned (the sticky element's top + the tower's place in it)
    const sticky = getComputedStyle(box).position === 'sticky' ? box : box.closest('.rw-earn-pin') || box;
    const sr = sticky.getBoundingClientRect();
    const pinned = (parseFloat(getComputedStyle(sticky).top) || 0) + (tb.top - sr.top);
    // the canvas: the whole width of the section's grid and the whole screen while pinned (with room above for the
    // tops of the arcs), positioned in the tower's own box so it moves exactly as the tower does
    const padX = 28, padT = 150, padB = 40;
    CV = { l: gr.left - tb.left - padX, t: -pinned - padT, w: Math.ceil(gr.width + padX * 2), h: Math.ceil(innerHeight + padT + padB) };
    cv.style.left = CV.l + 'px'; cv.style.top = CV.t + 'px'; cv.style.visibility = 'visible';
    c = canvasFit(cv, CV.w, CV.h);
    // a coin's width: as the tower's box allows, and small enough that the whole night's tower (4 + 12) stands inside it
    // with room above it to come apart in (fx-rewards: 0.88 of the height it may fill; on phones the width decides)
    const C = SP.meta.coin, full = BASE + M.reduce((a, b) => a + b, 0);
    const cw = Math.min(tb.width * (phone ? .8 : .36), 168, .88 * tb.height / (.64 + full * C.step / C.dia));
    const old = st && { Y0, X0, cw: st.cw };
    st = new Stack({ x: -CV.l + tb.width * (phone ? .5 : .32), y: -CV.t + tb.height - cw * .3, cw, n: BASE + landed.reduce((a, b) => a + b, 0), seed: 31 });
    X0 = st.x; Y0 = st.y;
    // the room: up to the top of the tower's box (desktop: just under the copy above it); across, inside its box
    const ceil = !phone && head ? Math.min(tb.top, head.getBoundingClientRect().bottom + 6) : tb.top + 4;
    CEIL = -CV.t + (ceil - tb.top);
    SIDE = Math.max(2, Math.min(cw * (phone ? .12 : .4), (tb.width - cw) / 2 - 2));
    G = 3400 * clamp(innerHeight / 900, .62, 1.2);                     // gravity, in px/s², scaled with the screen
    // the coins keep where they are and how they move through a resize (the phone's bars come and go mid-scroll)
    if (old && coins.length) {
      const k = cw / old.cw;
      coins.forEach((q) => { q.y = Y0 - (old.Y0 - q.y) * k; q.vy *= k; q.x *= k; q.vx *= k; });
    } else restPile(st.n);
    shade = shadeSprite();
    dirty = true; kick();
  }

  // a coin's soft shadow on the paper (light from the upper left: it falls right and back), drawn once
  function shadeSprite() {
    const s = document.createElement('canvas'), W = 96, H = 34;
    s.width = W; s.height = H;
    const x = s.getContext('2d');
    x.translate(W / 2, H / 2); x.scale(1, H / W);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, W / 2);
    g.addColorStop(0, `rgba(${SH}, .62)`); g.addColorStop(.55, `rgba(${SH}, .36)`); g.addColorStop(1, `rgba(${SH}, 0)`);
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, W / 2, 0, Math.PI * 2); x.fill();
    return s;
  }

  // the reading line, with a little hysteresis so a print resting on the line does not give and take back
  function read() {
    const line = innerHeight * .56;
    prints.forEach((p, i) => {
      const r = p.getBoundingClientRect(), m = r.top + r.height * .5;
      if (m < line - 6) reached[i] = true; else if (m > line + 30) reached[i] = false;
    });
    clockOn(reached.filter(Boolean).length);
  }

  // off screen, or reduced motion: the tower simply has what the scroll says, at rest
  function settle() {
    visits.forEach((_, i) => { landed[i] = want(i); });
    const n = BASE + landed.reduce((a, b) => a + b, 0);
    if (flights.length || coins.length !== n || coins.some((q) => !q.rest) || rattles.length) { dirty = true; restPile(n); }
    flights = []; st.n = n; w = 0; vs = 0; lastY = null;
  }

  // ---------------------------------------------------------------- the scroll pulls the floor away
  // the scroll's speed (page px/s, + down) -> w, how near the pile is to free fall, and up, how much heavier it is
  // while you scroll back up. As w grows, the stack springs apart: each coin is pushed up by what the coins under it
  // had pressed into it (the top ones the most), only as far as the room above the pile allows, and it turns and
  // drifts a little as it goes
  function drive(dt) {
    const y = scrollY, t = performance.now();
    let v = 0;
    if (lastY !== null && t - lastT < 120) { const d = y - lastY; if (Math.abs(d) < innerHeight * .45) v = d / Math.max((t - lastT) / 1000, 1 / 240); }
    lastY = y; lastT = t;
    vs += (v - vs) * (1 - Math.exp(-dt / .06));
    if (Math.abs(vs) < .5) vs = 0;
    if (FALL === 'off') { w = 0; up = 0; return; }
    const V0 = innerHeight * .05, V1 = innerHeight * .75;           // (an ordinary scroll is a whole fall; a crawl, none)
    const tw = smooth(V0, V1, vs), w0 = w;
    w += (tw - w) * (1 - Math.exp(-dt / (tw > w ? .05 : .09)));
    if (tw === 0 && w < 2e-3) w = 0;
    up = .9 * smooth(V0, V1, -vs);
    if (w > w0) apart(w - w0);
  }
  function apart(dw) {
    const n = coins.length; if (!n) return;
    const cw = st.cw, t = coins[n - 1], room = Math.max(0, t.y - vtop(t) - CEIL - cw * .04);   // above the top coin
    const gap = room / n;                                              // the room each coin may have
    for (let i = 0; i < n; i++) {
      const k = coins[i], rank = (i + 1) / n;
      const L = Math.pow(rank, .9) * room * .85 + cw * .05;            // how far it springs up from where it is now
      k.rest = false;
      k.vy -= .35 * dw * L / TAU * (.82 + .36 * rnd());                 // (the jolt; the spreading is spring())
      k.vx += dw * (rnd() - .5) * 2 * SIDE * .5 / TAU;
      k.vr += dw * (rnd() - .5) * 2 * 1.6;
      k.vp += dw * (rnd() - .5) * 2 * clamp(gap / cw * 9, .5, 7);       // a coin with room turns over; a tight one rocks
    }
  }

  // ---------------------------------------------------------------- the bodies
  function physics(dt) {
    const n = coins.length;
    for (const r of rattles) r.a += dt;
    rattles = rattles.filter((r) => r.a < .5);
    if (!n) return rattles.length > 0;
    T += dt;
    const cw = st.cw, g = G * (1 - w) * (1 + up);
    const air = Math.exp(-dt * w / TAU);                               // the air drags only while it falls with the pile
    let moving = false;
    for (let i = 0; i < n; i++) {
      const k = coins[i];
      k.hit += dt;
      if (k.hand > 0) k.hand = Math.max(0, k.hand - dt);
      if (w > 2e-3) k.rest = false;
      if (k.rest) continue;
      moving = true;
      k.vy += g * dt;
      if (w > 0) {                                                     // the air's swirl, while weightless
        const ph = k.ph;
        k.vx += w * SIDE * 3.2 * Math.sin(T * 1.7 + ph) * dt;
        k.vy += w * cw * .5 * Math.sin(T * 1.3 + ph * 2.1) * dt;
        k.vr += w * 2.2 * Math.sin(T * 2.1 + ph * 1.3) * dt;
        k.vp += w * 2.6 * Math.sin(T * 1.1 + ph * .7) * dt;
        k.vy *= air; k.vx *= air; k.vr *= air; k.vp *= air;
      }
      // falling, the air turns it to lie flat (as a falling coin's face catches the air); weightless, a little
      const fall = clamp(Math.abs(k.vy) / 700) * (1 - w);
      k.vp += -Math.sin(k.p) * (2 + 150 * fall) * dt; k.vp *= Math.exp(-dt * 6 * fall);
      if (k.contact) {                                                 // lying on something: its rim rocks and it seats
        k.vr += -1668 * k.r * dt; k.vr *= Math.exp(-dt / .11);
        k.vp += -980 * Math.sin(k.p) * dt; k.vp *= Math.exp(-dt / .08);
        k.vx += (seat(i) - k.x) * 420 * dt; k.vx *= Math.exp(-dt / .05);
      }
      k.y += k.vy * dt; k.x += k.vx * dt; k.r += k.vr * dt; k.p = wrap(k.p + k.vp * dt);
      // a coin lying on another can only lean as far as its rim lets it; in the air it turns freely
      const lean = k.contact ? .14 : .45;
      if (Math.abs(k.r) > lean) { k.r = Math.sign(k.r) * lean; if (k.r * k.vr > 0) k.vr *= -.3; }
      if (Math.abs(k.x) > SIDE) { k.x = Math.sign(k.x) * SIDE; if (k.x * k.vx > 0) k.vx *= -.3; }
    }
    if (!moving) return rattles.length > 0;
    if (w > 0) spring(dt);
    // contacts: the paper, then each coin on the one under it, a few passes (a supported coin does not give way)
    for (let it = 0; it < 3; it++) {
      let sup = true;
      for (let i = 0; i < n; i++) {
        const b = coins[i], a = i ? coins[i - 1] : null;
        const d = (b.y + hy(b)) - (a ? a.y - hy(a) : Y0);            // how far it has gone into what is under it
        if (it === 0) { b.was = b.contact; b.contact = false; }
        if (d <= -.75) { sup = false; continue; }
        b.contact = true;
        const aSup = !a || (sup && a.contact);
        if (d > 0) { if (aSup) b.y -= d; else { b.y -= d / 2; a.y += d / 2; } }
        const av = a && !a.rest ? a.vy : 0, rel = b.vy - av;
        if (rel > 0) {
          // equal coins: they share the knock; only what lies still on the paper (through the coins under it) takes it
          // whole. A coin lying on another meets it again every frame by gravity's dt: only a fresh landing bounces
          const e = !b.was && it === 0 && rel > 140 ? E : 0;
          if (it === 0 && !b.was) knock(b, rel);
          if (aSup && Math.abs(av) < 30) b.vy = av - e * rel;
          else { const j = (1 + e) * rel / 2; b.vy -= j; a.vy += j; }
        }
        sup = aSup && b.contact;
      }
      // the top of the box: the pile's top coin keeps under it
      const t = coins[n - 1], over = CEIL - (t.y - vtop(t));
      if (over > 0) { t.y += over; if (t.vy < 0) t.vy *= -.3; }
    }
    for (const k of coins) k.vy = clamp(k.vy, -G * .6, G * .9);        // (never faster than a long fall: nothing flies off)
    // at rest: a coin lying still on a coin at rest (or on the paper), flat and seated, is the stack's again
    if (w === 0) for (let i = 0; i < n; i++) {
      const k = coins[i];
      if (k.rest) continue;
      if ((i && !coins[i - 1].rest) || !k.contact) break;
      if (Math.abs(k.vy) < 9 && Math.abs(k.y - slot(i)) < .7 && Math.abs(k.r) < .006 && Math.abs(k.vr) < .1
        && Math.abs(k.p) < .006 && Math.abs(k.vp) < .1 && Math.abs(k.x - seat(i)) < .5 && Math.abs(k.vx) < 5 && k.hand === 0) {
        Object.assign(k, { y: slot(i), vy: 0, x: seat(i), vx: 0, r: 0, vr: 0, p: 0, vp: 0, rest: true });
      } else break;
    }
    return true;
  }
  // weightless, the stack springs apart as a pressed stack does when what held it goes: each coin keeps the coin above
  // it off by up to an even share of the room over the pile (w of it; the bottom one lifts off the paper a little), both
  // pushed apart, so the pile opens into the room, and opens again when a coin thrown in lands on it. A push, never a
  // pull: as w falls the gaps close only by gravity, and the coins fall onto each other
  function spring(dt) {
    const n = coins.length, cw = st.cw;
    const share = Math.min(cw * .5, Math.max(0, Y0 - n * st.step - cw * .25 - CEIL) / n);
    for (let i = 0; i < n; i++) {
      const b = coins[i], a = i ? coins[i - 1] : null;
      const L = w * share * (a ? 1 : .3);
      if (L < .5) continue;
      const d = (a ? a.y - hy(a) : Y0) - (b.y + hy(b));
      if (d >= L) continue;
      const f = 120 * (L - Math.max(d, -L)) * dt;
      b.vy -= f; if (a) a.vy += f;
    }
  }
  // a coin that lands hard on another is knocked off true (an off-centre hit): it tilts, turns a little and slides,
  // and the stack under it rattles
  function knock(k, rel) {
    if (rel < 120) return;
    const s = Math.min(1, rel / 900);
    k.vr += (rnd() - .5) * 2 * 3.2 * s;
    k.vp += (rnd() - .5) * 2 * 1.2 * s;
    k.vx += (rnd() - .5) * 2 * Math.min(SIDE * 2, st.cw * .18) * s;
    k.hit = 0;
    if (rel > 60) rattles.push({ a: 0, amp: Math.min(1.2, rel / 700) });
  }

  // ---------------------------------------------------------------- the throws
  // a coin's ends: where it leaves the print (the film's floor, spread across the print by the coin's lane) and where
  // it meets the pile (just above its top coin, wherever that is now: one more for each coin ahead of it), both in the
  // canvas's coordinates, read live (the print scrolls; the tower is pinned). A coin going home leaves from where it
  // was on the pile
  let cr = null, prs = null;
  function ends(f) {
    const p = prs[f.v], m = M[f.v];
    const a = { x: p.left - cr.left + p.width * (.5 + (f.j - (m - 1) / 2) * (m > 3 ? .13 : .21)), y: p.top - cr.top + p.height * .74 };
    if (f.from) return [a, f.from];
    const t = coins[coins.length - 1];
    const b = { x: X0 + (t ? t.x : 0), y: Math.max(pileTop() - (f.k + .5) * st.step - 1, CEIL + st.cw * .25) };   // (never above the room)
    return [a, b];
  }
  function lift(a, b) { return clamp(Math.hypot(b.x - a.x, b.y - a.y) * .24, 46, 210) * (isPhone() ? .8 : 1); }

  function launch(i, j, u, dir, k, from) {
    const f = { v: i, j, u, dir, vel: dir, k, from, spin: 32 + Math.floor(rnd() * 3) * 8, T: 0 };
    // its time in the air follows from gravity and the height of its arc, measured once as it leaves
    cr = cv.getBoundingClientRect(); prs = prints.map((p) => p.getBoundingClientRect());
    const [a, b] = ends(f), K = arc(a, b, lift(a, b), 0).K;
    f.T = clamp(Math.sqrt(2 * K / G), .46, .95) * (.94 + rnd() * .12);
    if (dir < 0) f.vel = -.35;                                          // off the pile: it lifts away, then flies
    flights.push(f);
  }

  function plan(dt) {
    pileCool -= dt;
    const top = coins[coins.length - 1];
    for (let i = 0; i < M.length; i++) {
      cool[i] -= dt;
      const w_ = want(i);
      // the coins this visit has given: on the tower, or on their way to it
      const have = landed[i] + flights.filter((f) => f.v === i && f.dir > 0).length;
      if (have < w_ && cool[i] <= 0) {                                  // a new one out of the print, one at a time
        launch(i, have % M[i], 0, 1, flights.filter((f) => f.dir > 0).length);
        cool[i] = .085;
      } else if (have > w_ && landed[i] > 0 && pileCool <= 0 && coins.length && !(top && top.hit < .16)) {
        // the top coin hops off (once it has settled a moment, if it has only just landed) and is thrown home, from
        // wherever it is
        landed[i]--;
        const q = coins.pop(); st.n = coins.length;
        launch(i, (landed[i] + M[i] - 1) % M[i], 1, -1, 0, { x: X0 + q.x, y: q.y });
        pileCool = .075;
      }
    }
  }

  function fly(dt) {
    // the coins on their way up are ranked by how far they have come: the first to arrive takes the place on top
    const ups = flights.filter((f) => f.dir > 0).sort((a, b) => b.u - a.u);
    ups.forEach((f, r) => { f.k += (r - f.k) * (1 - Math.exp(-dt / .06)); });
    for (const f of flights) {
      f.vel += clamp(f.dir - f.vel, -dt * 7, dt * 7);
      f.u = clamp(f.u + f.vel * dt / f.T, 0, 1);
    }
    let rd = false;
    flights = flights.filter((f) => {
      if (f.dir > 0 && f.u >= 1) {
        // it arrives as a body, with its arc's speed: it lands on the pile's top
        if (!rd) { cr = cv.getBoundingClientRect(); prs = prints.map((p) => p.getBoundingClientRect()); rd = true; }
        const [a, b] = ends(f), A = arc(a, b, lift(a, b), 1), du = f.vel / f.T;
        landed[f.v]++;
        coins.push(coin(coins.length, { y: b.y, x: b.x - X0, vy: 2 * A.K * (1 - A.us) * du, vx: (b.x - a.x) * du * .25, rest: false, hand: .1, vp: (rnd() - .5) * 2, hit: 9 }));
        st.n = coins.length;
        return false;
      }
      return !(f.dir < 0 && f.u <= 0);                                 // home: back inside its print
    });
  }

  // ---------------------------------------------------------------- drawing
  function drawCoin(k, i) {
    const C = SP.meta.coin, s = st.s, cw = st.cw, j = st.jit[i % 80];
    const x = X0 + k.x, y = k.y, ap = Math.abs(k.p);
    // flat, it is the stack's own coin; turned over, the hero's tumble (one full turn about the coin's width), two
    // neighbouring frames blended; between the two, both
    // (the tumble lies under the flat coin while they cross, and fades only once the flat one nearly covers it: two
    // half-transparent coins would show the paper through them)
    const flat = clamp(1 - (ap - .05) / .16), tw = Math.max(clamp((1 - flat) * 4), k.hand / .1);
    if (tw > 0 && SP.tumble) {
      const f = TUMBLE.flat + k.p * 16 / Math.PI, f0 = Math.floor(f), t = f - f0, kk = cw / TUMBLE.dia, d = TUMBLE.cell * kk;
      c.save(); c.translate(x, y); if (k.r) c.rotate(k.r);
      for (const [fi, a] of [[f0, 1], [f0 + 1, t]]) {
        if (a < .03) continue;
        const q = ((fi % 32) + 32) % 32;
        c.globalAlpha = tw * a;
        c.drawImage(SP.tumble, (q % 8) * 256, Math.floor(q / 8) * 256, 256, 256, -d / 2, -d / 2, d, d);
      }
      c.restore();
    }
    if (flat > 0) {
      c.save(); c.globalAlpha = k.hand > 0 ? flat * (1 - k.hand / .1) : flat; c.translate(x, y); if (k.r) c.rotate(k.r);
      c.drawImage(SP.coins, 0, j.row * C.h, C.w, C.h, -C.cx * s, -C.cy * s + st.step * .5, C.w * s, C.h * s);
      c.restore();
    }
  }

  function draw() {
    c.clearRect(0, 0, CV.w, CV.h);                                     // the whole canvas, every frame it draws
    const n = coins.length, cw = st.cw;
    let k = 0, sn = 0;
    while (k < n && coins[k].rest) k++;
    while (sn < n && (coins[sn].rest || coins[sn].contact)) sn++;      // standing on the paper, through the coins under it
    // the shadows of the coins in the air on the paper, under everything: each falls right and back from the column by
    // its height, softer, wider and lighter the higher it is (the coins standing on the paper cast the stack's own)
    if (shade) for (let i = sn; i < n; i++) {
      const q = coins[i], h = Math.max(0, Y0 - (q.y + hy(q))), hh = Math.min(h, cw * 1.4);
      const sz = 1 + hh / cw * .35, a = .5 * Math.exp(-h / (cw * 1.8));
      if (a < .02) continue;
      c.globalAlpha = a;
      c.drawImage(shade, X0 + q.x + hh * .78 - cw * .54 * sz, Y0 - hh * .2 - cw * .18 * sz, cw * 1.08 * sz, cw * .36 * sz);
    }
    c.globalAlpha = 1;
    // the coins at rest from the paper up: the stack, baked with its shadow; it rattles under a hard landing
    let rx = 0;
    for (const r of rattles) rx += Math.sin(r.a * 2 * Math.PI * 17) * Math.exp(-r.a / .09) * cw * .006 * r.amp;
    st.n = n;
    st.bake(k, sn);
    if (st.cache && (k || sn)) c.drawImage(st.cache, st.x - st.ox + rx, st.y - st.oy, st.cw0, st.ch0);
    for (let i = k; i < n; i++) drawCoin(coins[i], i);
    if (!flights.length) return;
    cr = cv.getBoundingClientRect(); prs = prints.map((p) => p.getBoundingClientRect());
    for (const f of flights) {
      const [a, b] = ends(f), u = f.u;
      const p = arc(a, b, lift(a, b), u);
      // out of the film it comes small and grows to the tower's size; it turns over as it flies and lies flat as it
      // lands; it fades in leaving the print (and out going back into it)
      const size = st.cw * lerp(.62, 1, smooth(0, .75, u));
      const fr = TUMBLE.flat - f.spin * (1 - u);
      drawTumble(c, p.x, p.y, size, fr, 0, smooth(0, .1, u));
    }
  }

  const kick = loop((dt) => {
    if (!st || !SP.meta) return false;
    read();
    if (!on || RM) { settle(); if (dirty) { draw(); dirty = false; } return false; }
    drive(dt);
    plan(dt);
    fly(dt);
    const live = physics(dt);
    const busy = flights.length > 0 || live || w > 0 || Math.abs(vs) > 1;
    if (busy || dirty) draw();
    dirty = false;
    // keep running while anything moves (and while the scroll's speed is still being read): the last frame drawn is
    // always a clean one
    return busy;
  });

  if (FALL === 'dbg') window.__pile = () => ({ w, vs, up, n: coins.length, flights: flights.length, Y0, CEIL, step: st.step, cw: st.cw,
    coins: coins.map((q) => [q.y, q.vy, q.p, q.vp, q.r, +q.contact, +q.rest].map((v) => Math.round(v * 100) / 100)) });
  ready.then(() => {
    if (!SP.meta) return;
    layout();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; kick(); }, { threshold: 0 }).observe(sec);
    addEventListener('scroll', kick, { passive: true });
    // the canvas follows the tower's box (fonts, the phone's bars, a resize): re-measured whenever it changes
    let rt = 0;
    const re = () => { clearTimeout(rt); rt = setTimeout(layout, 60); };
    addEventListener('resize', re);
    new ResizeObserver(re).observe(box);
    document.fonts && document.fonts.ready.then(re);
    kick();
  });
})();

// ================================================================ 02 · status: steps of coins, the pin climbs
// The five stacks build left to right, a coin every 40 ms, once first seen. The pin drops on to the first one and climbs
// to the step the scroll asks for, a step at a time, only ever standing on a finished stack; it never changes its
// mind in the air (a new step waits until it has landed).
(() => {
  const sec = $('.rw-status'); if (!sec) return;
  const wrap = $('.rw-steps', sec), cv = $('.rw-steps-c', sec);
  const N = [3, 7, 12, 18, 25];
  let c, W, H, stacks = [], on = false, seen = false, bt = 0, dirty = true;
  let pin = null;                                                     // { k, hop: { from, u, T, drop } | null, land }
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
    if (pin) pin.hop = null;                                          // a resize: it stands where it was going
    dirty = true; kick();
  }
  function prog() {
    const r = wrap.getBoundingClientRect();
    return clamp((innerHeight * .82 - r.top) / (innerHeight * .62));
  }
  const asked = () => clamp(Math.floor(prog() * 5), 0, 4);
  const full = () => { let k = 0; while (k < stacks.length && stacks[k].n >= stacks[k].target) k++; return k; };
  const standAt = (k) => ({ x: stacks[k].x, y: stacks[k].top(stacks[k].n) });
  const pinH = () => stacks[0].cw * 1.25;

  function draw() {
    c.clearRect(0, 0, W, H);
    stacks.forEach((s) => s.draw(c));
    if (!pin || !SP.pin) return;
    const P = SP.meta.pin, B = standAt(pin.k), h = pin.hop;
    let x = B.x, y = B.y, floorY = B.y, up = 0, fr = 0;
    if (h) {
      const A = h.from, lift = h.drop ? 0 : Math.max(34, Math.abs(B.y - A.y) * .35 + 36);
      const p = arc(A, B, lift, h.u);
      x = p.x; y = p.y; floorY = lerp(A.y, B.y, h.u); up = clamp((floorY - y) / (pinH() * 1.6));
      if (!h.drop) fr = B.x > A.x ? 2 : 1;
      if (h.drop) { floorY = B.y; up = clamp((B.y - y) / (H * .5)); }
    }
    // A landing sends a ring across the top coin and a few small foil
    // flecks up either side. Use the same clock as the pin's recoil.
    if (!RM && !h && pin.land < .49) {
      const t = pin.land / .49, size = stacks[0].cw;
      c.save();
      c.globalAlpha = (1 - t) ** 2;
      c.strokeStyle = '#fff0bd'; c.lineWidth = Math.max(1, size * .028);
      c.beginPath(); c.ellipse(x, y, (.21 + t * .61) * size, (.059 + t * .16) * size, 0, 0, Math.PI * 2); c.stroke();
      for (let i=0; i<10; i++) {
        const a = (i+.5) * Math.PI / 10;
        c.save(); c.translate(x + Math.cos(a) * size * (.22 + t*.6), y - size * (Math.sin(a)*t*1.6 - t*t*.55));
        c.rotate(a+t*4); c.fillStyle = i % 2 ? '#faffe7' : '#ffca76';
        c.fillRect(-size*.017, -size*.037, size*.034, size*.074); c.restore();
      }
      c.restore();
    }
    // it lands with a squash and a little recoil
    let sy = 1, sx = 1;
    if (!h && pin.land < .5) { const a = pin.land; sy = 1 - .16 * Math.exp(-a / .07) * Math.cos(a * 30); sx = 1 + (1 - sy) * .6; }
    const ph = pinH(), s = ph / P.h, pw = P.w * s;
    // its contact shadow on the coin's face, fainter and smaller the higher it is
    c.save(); c.fillStyle = `rgba(${SH}, ${.32 * (1 - up * .75)})`; c.filter = 'blur(3px)';
    c.beginPath(); c.ellipse(x + 4, floorY, stacks[0].cw * .22 * (1 - up * .45), stacks[0].cw * .06, 0, 0, Math.PI * 2); c.fill(); c.restore();
    // (dropping in, it comes out of the air rather than out of the canvas's top edge)
    c.save(); c.translate(x, y); c.scale(sx, sy); if (h && h.drop) c.globalAlpha = smooth(0, .4, h.u);
    c.drawImage(SP.pin, fr * P.w, 0, P.w, P.h, -P.px * s, -P.py * s, pw, ph);
    c.restore();
  }

  const kick = loop((dt) => {
    if (!c || !stacks.length) return false;
    let busy = false;
    // the stacks fill, left to right, a coin every 40 ms, once they are first seen (each comes down a little way on to
    // the one below and rocks)
    if (seen && !RM && on) {
      bt += dt;
      const want = Math.floor(bt / .04);
      let k = 0;
      stacks.forEach((s) => {
        const add = clamp(want - k, 0, s.target);
        while (s.n < add) s.land(rnd() < .5 ? -1 : 1, .7, s.cw * .3, false);
        if (s.n < s.target) busy = true;
        k += s.target;
      });
    }
    for (const s of stacks) if (s.tick(dt)) busy = true;
    // the pin: it stands on the highest finished step the scroll has reached
    const done = full(), target = Math.min(asked(), done - 1);
    if (!pin && done >= 1 && (RM || bt > .3)) {
      pin = { k: Math.max(0, target), hop: null, land: 9 };
      if (!RM && on) { const B = standAt(pin.k); pin.hop = { from: { x: B.x, y: Math.max(pinH() * .5, B.y - H * .55) }, u: 0, T: .5, drop: true }; }
    }
    if (pin && target >= 0) {
      if (RM || !on) { pin.k = target; pin.hop = null; pin.land = 9; }
      else if (!pin.hop && pin.land > .14 && target !== pin.k) {
        const from = standAt(pin.k), far = Math.abs(target - pin.k);
        pin.k += Math.sign(target - pin.k);
        pin.hop = { from, u: 0, T: far > 1 ? .38 : .48, drop: false };
      }
    }
    if (pin && pin.hop) {
      pin.hop.u += dt / pin.hop.T; busy = true;
      if (pin.hop.u >= 1) { pin.hop = null; pin.land = 0; }
    } else if (pin) { pin.land += dt; if (pin.land < .5) busy = true; }
    if (pin && target >= 0 && target !== pin.k) busy = true;
    if (busy || dirty) draw();
    dirty = false;
    return busy && on;
  });

  ready.then(() => {
    if (!SP.meta) return;
    layout();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { dirty = true; kick(); } }, { threshold: 0 }).observe(wrap);
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; kick(); } }, { threshold: .35 }).observe(wrap);
    addEventListener('scroll', kick, { passive: true });
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 100); });
  });
})();

// ================================================================ 03 · cashback: the film's tag turns round
(() => {
  const sec = $('.rw-tagsec'); if (!sec) return;
  const tag = $('.rw-tag', sec), card = $('.rw-tag-card', sec), button = $('.rw-tag-control', sec);
  const shadow = document.createElement('span'); shadow.className = 'rw-tag-shadow'; tag.appendChild(shadow);
  let sway = 0, vel = 0, lastY = scrollY, on = false, back = false, manual = false, phase = 0;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const kick = loop((dt) => {
    // Once the tag has crossed the reading line let the turn finish on its
    // own. Ignore small changes of direction while the reader is stationary.
    const r = tag.getBoundingClientRect();
    const middle = r.top + r.height * .58;
    if (middle < innerHeight * .63) back = true;
    else if (middle > innerHeight * .74) back = false;
    const target = Number(back !== manual);
    const still = motion.matches || !on;
    phase = still ? target : phase + clamp(target - phase, -dt/.69, dt/.69);
    // Swap the printed face at the edge, so neither side relies on the
    // browser compositing backface-visibility through the foil and shadow.
    const turn = easeIO(phase) * 180;
    const reverse = turn >= 90;
    if (card.classList.contains('back-up') !== reverse || !button.dataset.side) {
      card.classList.toggle('back-up', reverse);
      button.dataset.side = reverse ? 'back' : 'front';
      const text = $(reverse ? '.is-back' : '.is-front', card).textContent.trim().replace(/\s+/g,' ');
      button.setAttribute('aria-label', text + '. Turn the tag over');
    }
    const dy = scrollY - lastY; lastY = scrollY;
    if (still) vel = sway = 0;
    else { vel += (-dy * .06 - sway) * .08; vel *= .9; sway = clamp(sway + vel, -9, 9); }
    tag.style.transform = `rotate(${sway.toFixed(3)}deg)`;
    card.style.transform = `perspective(1200px) rotateY(${(reverse ? turn-180 : turn).toFixed(2)}deg)`;
    const k = .15 + .85 * Math.abs(Math.cos(turn * Math.PI / 180));
    shadow.style.transform = `translateX(${(sway * 1.6).toFixed(1)}px) scaleX(${k.toFixed(3)})`;
    return on && (phase !== target || Math.abs(vel) > .002 || Math.abs(sway) > .01);
  });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; lastY = scrollY; if (on) kick(); }).observe(sec);
  addEventListener('scroll', () => { if (on) kick(); }, { passive: true });
  button.addEventListener('click', () => { manual = !manual; vel += 1.95; kick(); });
  addEventListener('resize', kick);
  motion.addEventListener('change', kick);
  kick();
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
  // a thing lands: it falls from above the top of the screen (never seen hanging in the air while it waits its turn),
  // gathering speed as a dropped thing does, squashes a hair on contact, recoils and settles; its shadow gathers under
  // it as it comes down and is full as it touches
  const FALL = 760, HIT = .62;
  function land(el, sh, at) {
    const r = el.getBoundingClientRect();
    const h = Math.max(320, r.bottom + 60);                             // its own height above the top of the screen
    const fall = [
      { transform: `translateY(${-h}px)`, opacity: 0 },
      { transform: `translateY(${-h}px)`, opacity: 1, offset: .001, easing: 'cubic-bezier(.11, 0, .5, 0)' },
      { transform: 'translateY(0)', offset: HIT, easing: 'cubic-bezier(.2, .6, .35, 1)' },
      { transform: 'translateY(0) scale(1.03, .96)', offset: .72, easing: 'ease-out' },
      { transform: 'translateY(-3px) scale(.99, 1.01)', offset: .85, easing: 'ease-in-out' },
      { transform: 'none', opacity: 1 }];
    el.animate(fall, { duration: FALL, delay: at * 1000, fill: 'backwards' });
    // (the shadow's dark core is meant to be under the thing: it only comes in over the last of the fall)
    if (sh) sh.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: FALL * HIT * .3, delay: at * 1000 + FALL * HIT * .7, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'backwards' });
  }
  // it touches down on the film's beat (its fall starts that much before)
  const on = (beat) => Math.max(0, beat - HIT * FALL / 1000);
  function run() {
    if (played) return; played = true;
    if (RM) { liftCloche(true); return; }
    // on the spend film's own beats: its coins land at about 0.45, 0.62 and 0.80 s, the coupe 1.0, the meal under
    // its cloche 1.4, the gift 1.8; the page's land with them, then the cloche lifts
    const [d, m, g] = items;
    land($('.rw-plinth', d), shOf(d, 'plinth'), on(.45));
    land($('.rw-plinth', m), shOf(m, 'plinth'), on(.62));
    land($('.rw-plinth', g), shOf(g, 'plinth'), on(.8));
    land($('.rw-thing', d), shOf(d, 'drink'), on(1.0));
    land($('.rw-thing', m), shOf(m, 'meal'), on(1.4));
    land($('.rw-cloche', m), shOf(m, 'cloche'), on(1.4));
    land($('.rw-thing', g), shOf(g, 'gift'), on(1.8));
    items.forEach((it) => it.classList.add('is-on'));
    setTimeout(() => liftCloche(), 2900);
    if (video) {
      if (!video.src) video.src = window.VZ?.films?.enc ? window.VZ.films.enc(video, video.dataset.src) : video.dataset.src;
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
  new IntersectionObserver(([e]) => { if (e.isIntersecting && video && !video.src) { video.preload = 'auto'; video.src = window.VZ?.films?.enc ? window.VZ.films.enc(video, video.dataset.src) : video.dataset.src; } }, { rootMargin: '600px 0px' }).observe(stage);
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
