// VIBEZ · Paper Studio · For venues & events (business.html, css/business.css)
//   00 lead     the venues film plays (the door; its split-flap clock turns to 19:30, the rope swings across the
//               carpet, then opens). On the page, timed to it: at 19:30 the red carpet rolls out of the print's foot
//               towards you across the paper, the brass posts of the film's rope line (rendered from its own model:
//               tools/rewards_sprites.py --part post) spring up along it as the roll passes, the teal ropes drop in
//               between them, and when the film's rope opens the page's front rope swings open like a gate.
//               The floor is a simple pinhole camera behind the page: a point at depth scale s (1 at the print's
//               foot) lies at y = horizon + (foot - horizon) s, and its x converges on a vanishing point a little
//               right of the print, so the carpet runs out towards you and to the left, to the headline's side.
//               Then the camera goes in through the doors and the film turns all warm (it plays to its last frame
//               now, lead 7 Dec); the same warm spreads out of the print across the page (.bz-warm), on from where the
//               film's doorway stops. Tap the print to see it again.
//   01 side     each benefit's print turns round as you read (scroll); its back is the venue's side. Tap to turn.
//               The backs are the Pin Ring's own (js/backs.js, the hero's deck: the film's world as a deep ground,
//               its pattern, the double frame, the medallion with the foil pin, the wordmark), painted here at the
//               screen's full density; the foil catches the window's light as a print turns to you.
//               The offers' tags fall out of the page into a row; the film's Reserved card lands.
//   02 who      the kinds of place: going-out's accordion, seven strips here (css/fx-accordion.css .fxa-7).
//   03 events   one roll of tickets for the guest's trip round the event (15 Dec, from the organisers page this page
//               now takes in: the owner wanted For venues widened, not a page of its own).
//   04 contact  the Reserved card, for your venue or event, tilts to the pointer and catches the window's light.

import { cutSrc } from '../assets/film/cuts.js';
import { paintBack, paintBackFx, BACK_W } from './backs.js';     // the Pin Ring prints' backs (the hero's; not changed here)

const ASSETS = 'assets/';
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

const load = (src) => new Promise((res) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => res(null); i.src = src; });

// stop a film on a frame: per decoded frame where the browser tells us (requestVideoFrameCallback), else per paint;
// a late stop is put back on the frame
function holdAt(v, t) {
  const stop = () => { v.pause(); if (Math.abs(v.currentTime - t) > .01) v.currentTime = t; };
  // and where neither runs (a page in the background, some WebKits): the time updates, or its end, put it back
  const late = () => { if (v.currentTime >= t - .02) { stop(); v.removeEventListener('timeupdate', late); v.removeEventListener('ended', late); } };
  v.addEventListener('timeupdate', late); v.addEventListener('ended', late);
  if (v.requestVideoFrameCallback) {
    const f = (_, m) => { if (m.mediaTime >= t - .02) stop(); else if (!v.paused) v.requestVideoFrameCallback(f); };
    v.requestVideoFrameCallback(f);
  } else {
    const f = () => { if (v.currentTime >= t - .02) stop(); else if (!v.paused) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
}

function canvasFit(cv, w, h) {
  const W = Math.max(1, Math.round(w * DPR)), H = Math.max(1, Math.round(h * DPR));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  return c;
}

// ================================================================ 00 · the lead
(() => {
  const el = $('.bz-lead'); if (!el) return;
  const cv = $('.bz-set', el), video = $('.bz-lead-video', el), print = $('.bz-lead-plate .print', el);
  const clockT = $('.bz-clock-t', el), clockL = $('.bz-clock-l', el);
  const SP = {};
  const ready = Promise.all([
    fetch('img/business/sprites.json').then((r) => r.json()).then((m) => { SP.meta = m.post; }).catch(() => {}),
    load('img/business/post.webp').then((i) => { SP.post = i; }),
    load('img/business/post-sh.webp').then((i) => { SP.sh = i; }),
  ]);
  // the film's beats (the venues cut, 60 fps): its clock flips to 19:10, 19:20, 19:30; the rope opens; the page
  // follows (carpet at 19:30, posts as it passes, ropes after them, the front rope with the film's)
  // (the cut runs on through the door into its warm light, and the page now plays it to its last frame, 3.19 s: Adrian,
  // 7 Dec, "make the video go further to the part where the door fully opens and our POV goes through and nothing is
  // visible except BG". It held at 2.98 s, the doors open, before.)
  // warm: the film's doorway fills the picture from 3.06 s (half of it warm at 3.08) and all of it at 3.15 (measured on
  // tools/venues_web/out/cut); the page's warm grows out from behind the print over that, reaches the print's corners
  // at 3.15 and goes on across the page, slowing, for 0.9 s more
  const T = { flips: [[.12, '19:10'], [.36, '19:20'], [.6, '19:30']], carpet: .62, roll: 1.15, open: 2.58, hold: 3.19,
    warm0: 3.05, warm1: 3.15, warmOn: .9 };
  const warm = $('.bz-warm', el), warmDot = warm && warm.firstElementChild;
  let c, W, H, F = null, t0 = null, raf = 0, visible = true, pattern = null, posts = [];
  let nearLead = true, pausedAt = null, pendingPlay = false, resumeFilm = false;
  let WM = null, warmK = 0, warmFade = 0;   // the warm's geometry (layout) and its scale now

  // the carpet's weave: a small speckled tile in the film's clay, laid over its colour
  function weave() {
    const t = document.createElement('canvas'); t.width = t.height = 96;
    const g = t.getContext('2d');
    for (let i = 0; i < 1400; i++) {
      const v = Math.random();
      g.fillStyle = v < .5 ? `rgba(120, 52, 34, ${.06 + Math.random() * .08})` : `rgba(255, 220, 200, ${.04 + Math.random() * .07})`;
      g.fillRect(Math.random() * 96, Math.random() * 96, 1 + Math.random(), 1 + Math.random());
    }
    return t;
  }

  function layout() {
    // Read the stationary figure. The plate slides up 30px on entry and
    // sampling it during that move leaves a gap at the top of the carpet.
    const r = el.getBoundingClientRect(), pr = print.closest('figure').getBoundingClientRect();
    W = r.width; H = r.height;
    c = canvasFit(cv, W, H);
    if (!pattern) pattern = c.createPattern(weave(), 'repeat');
    const phone = W < 900 && H > W;
    const cx = pr.left - r.left + pr.width / 2, foot = pr.bottom - r.top + 2;
    const pw = pr.width, ph = pr.height;
    const horizon = foot - ph * (phone ? .5 : .56);
    const yEnd = phone ? Math.min(H - 20, foot + pw * .62) : Math.min(H - 22, foot + (H - foot) * .9);
    const sMax = (yEnd - horizon) / (foot - horizon);
    F = { cx, foot, pw, ph, horizon, vx: cx + pw * (phone ? .12 : .42), hw: pw * (phone ? .2 : .18), sMax, phone };
    // three pairs of posts along the carpet's edges; the front pair carries the rope that opens
    const ss = phone ? [1.12, sMax * .98] : [1.09, lerp(1, sMax, .48), sMax * .97];
    posts = [];
    ss.forEach((s, i) => { posts.push({ s, side: -1, i }, { s, side: 1, i }); });
    // the warm: from the film's doorway (the camera aims a little below the print's middle), out to the section's
    // farthest corner; at the print's corners when the film is all warm
    if (warm) {
      const ox = pr.left - r.left + pr.width / 2, oy = pr.top - r.top + pr.height * .56;
      const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - ox, y - oy)));
      const R = far / .84 + 20;                                   // (the dot is solid to 84 % of its radius)
      const rc = Math.max(...[[pr.left, pr.top], [pr.right, pr.top], [pr.left, pr.bottom], [pr.right, pr.bottom]]
        .map(([x, y]) => Math.hypot(x - r.left - ox, y - r.top - oy))) / .84;
      WM = { R, r0: pr.width * .3 / R, r1: rc / R };
      warm.style.setProperty('--wx', `${ox.toFixed(1)}px`); warm.style.setProperty('--wy', `${oy.toFixed(1)}px`);
      warm.style.setProperty('--wd', `${(R * 2).toFixed(0)}px`);
      warmK = -1;
    }
    cancelAnimationFrame(raf);
    draw();
  }

  // a point on the paper: X across (print-plane px from the carpet's middle), s its depth scale -> screen
  const P = (X, s) => ({ x: F.vx + (F.cx + X - F.vx) * s, y: F.horizon + (F.foot - F.horizon) * s });
  // the depth scale at film time t of the roll's front edge
  const zOf = (s) => 1 - 1 / s;                                         // a depth that grows evenly as you come forward
  const sOfZ = (z) => 1 / (1 - z);
  const clock = () => {
    if (RM) return 99;
    if (pausedAt !== null) return pausedAt;
    if (!video.paused && !video.ended && video.currentTime > 0 && video.currentTime < T.hold) return video.currentTime;
    return t0 == null ? 0 : now() - t0;
  };

  function postPose(p, t) {
    // a post springs up when the roll has passed it: from nothing, over the top a little, settling
    const reach = sOfZ(zOf(F.sMax) * easeOut(clamp((t - T.carpet) / T.roll)));
    if (reach < p.s) return 0;
    const tPass = T.carpet + T.roll * (1 - Math.cbrt(1 - zOf(p.s) / zOf(F.sMax))) + (p.side > 0 ? .06 : 0);
    const a = t - tPass;
    if (a <= 0) return 0;
    if (a > 1) return 1;
    return 1 + Math.exp(-a / .11) * -Math.cos(a * 22);                   // a damped spring from 0
  }

  function drawPost(p, k, t) {
    const M = SP.meta; if (!M || !SP.post) return null;
    const X = p.side * (F.hw + F.pw * .07);
    const g = P(X, p.s);
    const hPx = F.pw * (F.phone ? .3 : .34) * p.s;                        // its height on the page at that depth
    const sc = hPx / M.h * (M.h / (M.height_m * M.px_per_m));             // sprite px -> page px
    const sx = sc, sy = sc * k;
    if (k <= 0.001) return { g, top: g.y, rope: g, sc };
    // its shadow on the paper (the window is upper left): grows with it
    if (SP.sh) {
      c.globalAlpha = clamp(k); c.drawImage(SP.sh, g.x - M.sgx * 2 * sx, g.y - M.sgy * 2 * sy, M.sw * 2 * sx, M.shh * 2 * sy); c.globalAlpha = 1;
    }
    c.drawImage(SP.post, g.x - M.gx * sx, g.y - M.gy * sy, M.w * sx, M.h * sy);
    return { g, rope: { x: g.x, y: g.y - (M.gy - M.rope_y) * sy }, sc };
  }

  function rope(a, b, sag, w, alpha = 1) {
    // the film's teal velvet rope: a catenary-like curve, a dark body and a soft highlight along its top
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const cxp = mx, cyp = my + sag * 2;
    c.save(); c.globalAlpha = alpha; c.lineCap = 'round';
    c.strokeStyle = 'rgba(40, 32, 22, .16)'; c.lineWidth = w * 1.1;                 // its shadow, a little lower
    c.beginPath(); c.moveTo(a.x + w * .8, a.y + w * 2.4); c.quadraticCurveTo(cxp + w, cyp + w * 3.2, b.x + w * .8, b.y + w * 2.4); c.stroke();
    c.strokeStyle = '#0B5E63'; c.lineWidth = w;
    c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(cxp, cyp, b.x, b.y); c.stroke();
    c.strokeStyle = 'rgba(120, 200, 200, .38)'; c.lineWidth = w * .34;
    c.beginPath(); c.moveTo(a.x, a.y - w * .22); c.quadraticCurveTo(cxp, cyp - w * .22, b.x, b.y - w * .22); c.stroke();
    // brass clasps
    c.fillStyle = '#C9A467';
    [a, b].forEach((q) => { c.beginPath(); c.arc(q.x, q.y, w * .62, 0, Math.PI * 2); c.fill(); });
    c.restore();
  }

  // the warm's scale at film time t (0: none): out from behind the print while the film's doorway fills it, then on
  // across the page, slowing (its speed carries on from the first part's)
  const warmAt = (t) => {
    if (RM || !WM || t < T.warm0) return 0;
    if (t < T.warm1) { const u = (t - T.warm0) / (T.warm1 - T.warm0); return lerp(WM.r0, WM.r1, u * u); }
    return lerp(WM.r1, 1, easeOut(clamp((t - T.warm1) / T.warmOn)));
  };
  function drawWarm(t) {
    if (!warmDot) return false;
    const k = warmAt(t);
    if (k > 0) {
      if (warmFade) { clearTimeout(warmFade); warmFade = 0; warm.classList.remove('is-off'); }
      if (k !== warmK) { warmK = k; warmDot.style.transform = `scale(${k.toFixed(4)})`; }
    } else if (warmK > 0 && !warmFade) {
      // the film again (a tap): the warm fades away where it is, then waits, out of sight, for the doors
      warm.classList.add('is-off');
      warmFade = setTimeout(() => { warmFade = 0; if (warmAt(clock()) > 0) return; warmK = 0; warmDot.style.transform = 'scale(0)'; warm.classList.remove('is-off'); }, 520);
    } else if (warmK < 0) { warmK = 0; warmDot.style.transform = 'scale(0)'; }
    return t < T.warm1 + T.warmOn + .05;
  }

  function draw() {
    raf = 0; if (!F || !c) return;
    const t = clock();
    if (t0 !== null) updateClock(t);
    const warming = drawWarm(t);
    c.clearRect(0, 0, W, H);
    const u = clamp((t - T.carpet) / T.roll), e = easeOut(u);
    const zEnd = zOf(F.sMax), zn = zEnd * e, sn = sOfZ(zn);
    // ---- the carpet, from the print's foot to the roll
    if (u > 0) {
      const a = P(-F.hw, 1), b = P(F.hw, 1), bn = P(F.hw, sn), an = P(-F.hw, sn);
      // its shadow on the paper along the right edge (a raised pile)
      c.save();
      c.fillStyle = 'rgba(96, 76, 56, .16)'; c.filter = 'blur(3px)';
      c.beginPath(); c.moveTo(b.x + 1, b.y); c.lineTo(bn.x + 4, bn.y); c.lineTo(bn.x, bn.y + 3); c.lineTo(b.x, b.y + 1); c.closePath(); c.fill();
      c.restore();
      const gr = c.createLinearGradient(a.x, a.y, bn.x, bn.y);
      gr.addColorStop(0, '#C47B66'); gr.addColorStop(.5, '#C9806A'); gr.addColorStop(1, '#B9705B');
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(bn.x, bn.y); c.lineTo(an.x, an.y); c.closePath();
      c.fillStyle = gr; c.fill();
      if (pattern) { c.save(); c.clip(); c.globalAlpha = .9; c.fillStyle = pattern; c.fillRect(0, 0, W, H); c.restore(); }
      // the window's light across it, from the upper left
      const lg = c.createLinearGradient(an.x, an.y, b.x, b.y);
      lg.addColorStop(0, 'rgba(255, 236, 222, .16)'); lg.addColorStop(.6, 'rgba(255, 236, 222, 0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(bn.x, bn.y); c.lineTo(an.x, an.y); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(140, 66, 46, .38)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(an.x, an.y); c.moveTo(b.x, b.y); c.lineTo(bn.x, bn.y); c.stroke();
      // the hem along its front edge, once it lies flat
      c.strokeStyle = 'rgba(120, 56, 40, .5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(an.x, an.y); c.lineTo(bn.x, bn.y); c.stroke();
      // the roll: what is left of the carpet, lying across its front edge, thinner as it unrolls, gone at the end
      const rr = F.pw * .07 * Math.sqrt(1 - e) * sn;
      if (rr > .6) {
        const L = P(-F.hw * 1.02, sn), R = P(F.hw * 1.02, sn);
        const ang = Math.atan2(R.y - L.y, R.x - L.x);
        c.save(); c.translate(L.x, L.y); c.rotate(ang);
        const len = Math.hypot(R.x - L.x, R.y - L.y);
        c.fillStyle = 'rgba(96, 60, 40, .22)'; c.filter = 'blur(4px)';
        c.beginPath(); c.ellipse(len / 2 + rr * .5, rr * .9, len / 2, rr * .55, 0, 0, Math.PI * 2); c.fill(); c.filter = 'none';
        const cg = c.createLinearGradient(0, -rr * 1.6, 0, rr * .4);
        cg.addColorStop(0, '#D99580'); cg.addColorStop(.45, '#BE7560'); cg.addColorStop(1, '#94503F');
        c.fillStyle = cg;
        c.beginPath(); c.roundRect(0, -rr * 1.6, len, rr * 2, rr); c.fill();
        c.fillStyle = 'rgba(255, 230, 215, .35)'; c.fillRect(rr * .4, -rr * 1.25, len - rr * .8, Math.max(1, rr * .18));
        c.restore();
      }
    }
    // ---- the rope line: posts far to near, the ropes along each edge, then the front rope
    let busy = u < 1 || warming;
    const placed = {};
    const groups = [...new Set(posts.map((p) => p.i))];
    groups.forEach((gi) => {
      const pair = posts.filter((p) => p.i === gi);
      pair.forEach((p) => {
        const k = postPose(p, t);
        if (k < 1 && k >= 0 && t > T.carpet) busy = true;
        // the rope from the post behind along the same edge, dropping in once both stand
        const prev = placed[`${gi - 1}${p.side}`];
        const here = drawPost(p, k, t);
        placed[`${gi}${p.side}`] = { ...here, k, s: p.s, tUp: t };
        if (prev && prev.k > .9 && k > .9 && here) {
          const span = Math.hypot(here.rope.x - prev.rope.x, here.rope.y - prev.rope.y);
          const age = t - Math.max(T.carpet + T.roll * .55, 0) - gi * .12;
          const drop = clamp(age / .5);
          const sag = (F.pw * .1 * (prev.s + p.s) / 2) * (1 - Math.exp(-Math.max(0, age) / .12) * Math.cos(Math.max(0, age) * 13));
          if (drop > 0) rope(prev.rope, here.rope, sag * drop, Math.max(2.4, F.pw * .014 * p.s), clamp(drop * 3));
          if (age < 1.2) busy = true;
          void span;
        }
      });
    });
    // the front rope, across the carpet: hooked between the front pair; it opens with the film's, swinging round its
    // left post like a gate towards you, its free end coming down to the paper
    const gl = groups[groups.length - 1];
    const L = placed[`${gl}-1`], R = placed[`${gl}1`];
    if (L && R && L.k > .9 && R.k > .9) {
      const tHook = T.carpet + T.roll + .1;
      const hk = clamp((t - tHook) / .45);
      const ow = clamp((t - T.open) / 1.25);
      const w = Math.max(2.6, F.pw * .015 * L.s);
      if (ow <= 0) {
        const sag = F.pw * .12 * L.s * (hk < 1 ? easeOut(hk) : 1 + Math.exp(-(t - tHook - .45) / .2) * .06 * Math.sin((t - tHook) * 12));
        if (hk > 0) rope(L.rope, R.rope, sag, w, clamp(hk * 3));
        if (hk < 1 || t < T.open + 1.4) busy = true;
      } else {
        // the free end's path on the paper: round the left post, from the right post out to its left, coming a little
        // towards you on the way (a gate swinging open), and down to the paper
        const sp = F.hw * 2 + F.pw * .14;
        const ang = easeIO(ow) * Math.PI * .86;
        const Xf = -F.hw - F.pw * .07 + Math.cos(ang) * sp, zf = zOf(L.s) + Math.sin(ang) * .045;
        const sf = sOfZ(Math.min(zf, .9));
        const gp = P(Xf, sf);
        const lift = lerp(L.g.y - L.rope.y, (L.g.y - L.rope.y) * .12, easeOut(ow)) * (sf / L.s);
        const end = { x: gp.x, y: gp.y - lift };
        const sag = F.pw * .12 * L.s * (1 - .6 * ow) + Math.sin(ow * Math.PI) * F.pw * .03;
        rope(L.rope, end, sag, w);
        if (ow < 1) busy = true;
      }
    }
    if (busy && visible && t0 !== null) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(draw); };

  // the page's clock reads the film's: 19:00 -> 19:30, then the doors open
  let shown = '';
  function setClock(s) {
    if (!clockT || s === shown) return;
    const old = shown; shown = s;
    clockT.innerHTML = s.split('').map((ch, i) => `<i class="${ch === ':' ? 'c' : ''}${old && old[i] !== ch && ch !== ':' ? ' flip' : ''}">${ch}</i>`).join('');
  }
  function updateClock(t) {
    let s = '19:00';
    T.flips.forEach(([tf, v]) => { if (t >= tf) s = v; });
    setClock(s);
    if (clockL) {
      const open = t >= T.open;
      const label = open ? 'Doors open' : t >= T.flips[2][0] ? 'Reserved' : 'Tonight';
      if (clockL.textContent !== label) clockL.textContent = label;
      clockL.classList.toggle('is-open', open);
    }
  }

  function play() {
    if (!visible) { pendingPlay = true; return; }
    pendingPlay = false;
    t0 = now();
    if (RM) { setClock('19:30'); if (clockL) { clockL.textContent = 'Doors open'; clockL.classList.add('is-open'); } kick(); return; }
    if (!video.src) video.src = cutSrc(ASSETS, 'venues');
    const go = () => {
      video.currentTime = 0;
      if (visible) video.play().catch(() => {});
      else resumeFilm = true;
    };
    if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
    video.addEventListener('playing', () => {
      t0 = now() - video.currentTime;
      holdAt(video, T.hold);
    }, { once: true });
    kick();
  }
  if (RM) video.setAttribute('poster', ASSETS + 'film/posters/venues.jpg');
  // tap the print: the film again, and the carpet with it
  $('.bz-lead-plate', el).addEventListener('click', () => { if (RM) return; video.pause(); t0 = now(); shown = ''; play(); });
  $('.bz-lead-plate', el).style.cursor = 'pointer';

  // The door, carpet and clock all follow the same time when the scene comes back.
  function syncLead() {
    const on = nearLead && !document.hidden && !el.closest('[inert]');
    if (on === visible) return;
    visible = on;
    if (!on) {
      if (t0 !== null) pausedAt = clock();
      if (!video.paused && !video.ended) { resumeFilm = true; video.pause(); }
      cancelAnimationFrame(raf); raf = 0;
      return;
    }
    if (pausedAt !== null) { t0 = now() - pausedAt; pausedAt = null; }
    if (pendingPlay) play();
    else if (resumeFilm) { resumeFilm = false; video.play().catch(() => {}); }
    kick();
  }
  new IntersectionObserver(([e]) => { nearLead = e.isIntersecting; syncLead(); }).observe(el);
  document.addEventListener('visibilitychange', syncLead);
  document.addEventListener('vz:menu', syncLead);
  ready.then(() => {
    layout();
    setClock('19:00');
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(play, RM ? 0 : 700));
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
})();

// the headline: its lines rise and the stop lands
(() => {
  const h = $('.bz-h1'); if (!h) return;
  const lines = $$('.line > span', h), stop = $('.stop', h);
  if (RM || !window.gsap) { h.classList.add('is-set'); stop && stop.classList.replace('is-pending', 'is-landed'); return; }
  gsap.set(lines, { yPercent: 110 });
  const go = () => {
    gsap.to(lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .12, onComplete: () => h.classList.add('is-set') });
    gsap.from(['.bz-kicker', '.bz-lede', '.bz-act'], { opacity: 0, y: 14, duration: 1, ease: 'power3.out', stagger: .08, delay: .25 });
    gsap.from('.bz-lead-plate', { y: 30, opacity: 0.01, duration: 1.1, ease: 'power3.out', delay: .05 });   // (11 Dec, the speed pass: from 1 %: its film's poster is counted from the first paint)
    setTimeout(() => stop && stop.classList.replace('is-pending', 'is-landed'), 700);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
})();

// ================================================================ 01 · the prints turn round
// Every print here is one of the guest's films; its back is yours, the venue's side, printed as the Pin Ring's prints
// are (the same deck). Each benefit takes the back of the film's world that says it best:
const BACKS = [
  { id: 'venues', title: 'Enhanced marketing', line: 'Events, discounts and unique experiences.' },        // your door
  { id: 'favourites', title: 'More visibility', line: 'Your venue, shared by the people who love it.' },   // on the map
  { id: 'points', title: 'Loyal guests', line: 'Repeat visits, rewarded with points.' },                   // the coins
  { id: 'friends', title: 'Community', line: 'Guests meet, share and plan their nights.' },               // the city
  { id: 'table', title: 'Real-time booking', line: 'Found and booked in one app.' },                       // the lace
];

// backs.js paints at its own size (BACK_W x BACK_H, the hero's texture). A card here can be larger on the screen than
// that, so it is painted k times larger: while it paints, the canvases it makes are k times larger underneath and
// their drawing is scaled to match (their sizes, transforms, canvas-to-canvas copies and shadows), so the same art
// comes out at the screen's full density.
function paintAt(k, fn) {
  if (k <= 1.01) return fn();
  const CW = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  const CH = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height');
  const big = new WeakSet();
  const grow = (cv) => {
    let w = 300, h = 150;
    Object.defineProperty(cv, 'width', { configurable: true, get: () => w, set: (v) => { w = v; CW.set.call(cv, Math.round(v * k)); } });
    Object.defineProperty(cv, 'height', { configurable: true, get: () => h, set: (v) => { h = v; CH.set.call(cv, Math.round(v * k)); } });
    const get = cv.getContext.bind(cv);
    cv.getContext = (type, o) => {
      const g = get(type, o);
      if (!g || g.__k) return g;
      g.__k = k;
      const st = g.setTransform.bind(g), di = g.drawImage.bind(g);
      g.setTransform = (a, b, c, d, e, f) => st(a * k, b * k, c * k, d * k, e * k, f * k);
      g.drawImage = (img, ...r) => (r.length === 2 && big.has(img) ? di(img, r[0], r[1], img.width, img.height) : di(img, ...r));
      ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY'].forEach((p) => {
        const D = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, p);
        Object.defineProperty(g, p, { configurable: true, get: () => D.get.call(g) / k, set: (v) => D.set.call(g, v * k) });
      });
      st(k, 0, 0, k, 0, 0);
      return g;
    };
    big.add(cv);
    return cv;
  };
  const make = Document.prototype.createElement;
  document.createElement = function (tag, o) { const el = make.call(this, tag, o); return String(tag).toLowerCase() === 'canvas' ? grow(el) : el; };
  try { return fn(); } finally { delete document.createElement; }
}

(() => {
  const rows = $$('.bz-row');
  if (!rows.length) return;
  const st = rows.map((row, i) => {
    const card = $('.bz-card', row), inner = $('.bz-card-in', card), cast = $('.bz-card-cast', card), video = $('video', card);
    return { i, row, card, inner, cast, video, back: $('.bz-face.is-back', card), foil: null, backUp: false, flip: 0, flipA: 0, flipV: 0, angle: -1, on: false };
  });

  // ---- the backs: painted once each, a card or so before it comes into view, one a frame
  const FONTS = ['500 50px "Red Hat Display"', '500 23px "Red Hat Mono"'];
  const fontsReady = document.fonts ? Promise.all(FONTS.map((f) => document.fonts.load(f))).then(() => document.fonts.ready).catch(() => {}) : Promise.resolve();
  let foilURL = null, foilK = 0;
  const scaleFor = (s) => {
    const w = s.inner.getBoundingClientRect().width || 300;
    return clamp(Math.ceil(w * (window.devicePixelRatio || 1) / BACK_W * 4) / 4, 1, 2.25);
  };
  // the foil's mask, the same for every back (backs.js's foil map: r pearl, g mint): white where the foil is
  function foilMask(k) {
    if (foilURL && foilK >= k) return Promise.resolve(foilURL);
    const fx = paintAt(k, paintBackFx);
    const c = document.createElement('canvas'); c.width = fx.width * k; c.height = fx.height * k;
    const g = c.getContext('2d');
    g.drawImage(fx, 0, 0);
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let p = 0; p < d.length; p += 4) { const a = Math.max(d[p], d[p + 1]); d[p] = d[p + 1] = d[p + 2] = 255; d[p + 3] = a; }
    g.putImageData(im, 0, 0);
    return new Promise((res) => c.toBlob((b) => { if (b) { foilURL = URL.createObjectURL(b); foilK = k; } res(foilURL); }, 'image/png'));
  }
  const queue = [];
  let busyPaint = false;
  function paintNext() {
    if (busyPaint || !queue.length) return;
    busyPaint = true;
    const s = queue.shift();
    requestAnimationFrame(() => fontsReady.then(() => {
      try {
        const B = BACKS[s.i % BACKS.length], k = scaleFor(s);
        const art = paintAt(k, () => paintBack(B.id, s.i, rows.length, B.title, B.line));
        const box = document.createElement('div'); box.className = 'bz-art'; box.setAttribute('aria-hidden', 'true');
        art.className = 'bz-art-c';
        const foil = document.createElement('i'); foil.className = 'bz-foil';
        box.append(art, foil);
        s.back.appendChild(box);
        s.back.classList.add('has-art');
        s.foil = foil;
        foilMask(k).then((u) => { if (u) foil.style.setProperty('--foil', `url(${u})`); });
        s.angle = -1; kick();
      } catch (e) { /* the page's own back stays */ }
      busyPaint = false;
      setTimeout(paintNext, 30);
    }));
  }
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    near.unobserve(e.target);
    const s = st.find((q) => q.card === e.target);
    if (s && !queue.includes(s)) { queue.push(s); paintNext(); }
  }), { rootMargin: '120% 0px' });
  st.forEach((s) => near.observe(s.card));

  // ---- turning: the scroll turns each print as you read; a tap (or Enter) turns it by hand, with a little spring as
  // it comes to rest face on
  st.forEach((s) => {
    const toggle = () => { s.flip = 1 - s.flip; s.card.setAttribute('aria-pressed', String(!!s.flip)); kick(); };
    s.card.addEventListener('click', toggle);
    s.card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  let raf = 0, last = 0;
  function frame(ms) {
    raf = 0;
    if (document.hidden || document.body.classList.contains('ms-open')) {
      for (const s of st) if (s.video && !s.video.paused) s.video.pause();
      last = 0;
      return;
    }
    const dt = last ? clamp((ms - last) / 1000, 0, 1 / 20) : 1 / 60;
    last = ms;
    let busy = false;
    const vh = innerHeight;
    // Read the stationary footprints together, before changing any transforms.
    const rects = st.map(s => s.card.getBoundingClientRect());
    st.forEach((s, i) => {
      const r = rects[i];
      if (r.bottom < -200 || r.top > vh + 200) { s.on = false; if (s.video && !s.video.paused) s.video.pause(); return; }
      const mid = r.top + r.height / 2;
      if (mid < vh * .61) s.backUp = true;
      else if (mid > vh * .69) s.backUp = false;
      const target = Number(s.backUp) + s.flip;
      if (RM || (!s.on && r.bottom < 0)) { s.flipA = target; s.flipV = 0; }
      else {
        const w = 10, z = .72;
        s.flipV += (-(s.flipA - target) * w * w - 2 * z * w * s.flipV) * dt;
        s.flipA += s.flipV * dt;
        if (Math.abs(s.flipA - target) < 1e-4 && Math.abs(s.flipV) < 1e-3) { s.flipA = target; s.flipV = 0; } else busy = true;
      }
      s.on = true;
      const a = s.flipA * 180;
      const lift = Math.abs(Math.sin(a * Math.PI / 180));
      if (Math.abs(a - s.angle) > .05) {
        s.angle = a;
        s.inner.style.transform = `translateY(${(-lift * 14).toFixed(1)}px) rotateY(${a.toFixed(2)}deg)`;
        const k = Math.abs(Math.cos(a * Math.PI / 180));
        s.cast.style.transform = `skewX(-46deg) scaleY(${(.9 - lift * .2).toFixed(3)}) scaleX(${(.2 + .8 * k).toFixed(3)})`;
        s.cast.style.opacity = (1 - lift * .4).toFixed(3);
        const m = ((a % 360) + 360) % 360;
        const turned = m > 90 && m < 270;
        s.row.style.setProperty('--turn', turned ? 1 : 0);
        if (turned !== s.turned) { s.turned = turned; s.card.classList.toggle('is-turned', turned); }   // (css: the face away is hidden)
        // the window's light runs across the back's foil (the pin, its rules, the wordmark) as it turns to face you:
        // in from the right as it comes off the edge, gone as it lies square
        if (s.foil) {
          const face = clamp(1 - Math.abs(m - 180) / 90);           // 0 edge on, 1 square to you
          s.foil.style.setProperty('--sx', `${(lerp(-40, 140, face)).toFixed(2)}%`);
          s.foil.style.opacity = (Math.sin(face * Math.PI) * .95 + .05).toFixed(3);
        }
      }
      // its film plays only while its face is towards you
      const m = ((a % 360) + 360) % 360, front = m < 90 || m > 270;
      if (s.video) {
        const v = s.video;
        if (front && !RM && !v.src) {
          v.preload = 'auto';
          v.src = window.VZ?.films?.enc ? window.VZ.films.enc(v, v.dataset.src) : v.dataset.src;
        }
        if (front && !RM && r.bottom > 0 && r.top < vh) {
          if (v.paused) v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      }
    });
    if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('vz:menu', kick);
  kick();
})();

// the offers' tags fall out of the page into their row; the film's Reserved card lands on the paper
(() => {
  const once = (el, fn, th = .5) => { if (!el) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold: th }); io.observe(el); };
  const tags = $$('.bz-tag');
  if (!RM) tags.forEach((t) => { t.style.opacity = 0; });
  once($('.bz-offers'), () => {
    tags.forEach((t, i) => {
      const rest = getComputedStyle(t).transform;
      t.style.opacity = '';
      if (RM) return;
      // (6 Dec: they used to drop 340 px straight down through the heading and its text.) Now they are dealt out
      // of the print along their own row, under the copy: from behind the print's edge, skidding, up on their strings
      const spin = [-38, 26, 52][i % 3];
      const card = t.closest('.bz-row')?.querySelector('.bz-card')?.getBoundingClientRect(), tr = t.getBoundingClientRect();
      const left = card && card.left + card.width / 2 < tr.left;
      const dx = card ? (left ? card.right - 30 - tr.right : card.left + 30 - tr.left) : -260;
      t.animate([
        { transform: `translate(${dx.toFixed(0)}px, 26px) rotate(${spin}deg) scale(.82)`, opacity: 0 },
        { opacity: 1, offset: .16 },
        { transform: `translate(${(dx * .32).toFixed(0)}px, -10px) rotate(${spin * .35}deg) scale(.97)`, offset: .5 },
        { transform: rest, offset: .74, easing: 'cubic-bezier(.3,0,.2,1)' },
        { transform: `${rest} translateY(-4px) rotate(${i % 2 ? 2 : -2}deg)`, offset: .87 },
        { transform: rest },
      ], { duration: 1050, delay: 120 + i * 150, easing: 'cubic-bezier(.33,0,.6,.6)', fill: 'backwards' });
    });
  }, .6);
  const resv = $('.bz-resv');
  if (resv && !RM) resv.style.opacity = 0;
  once(resv, () => {
    resv.style.opacity = '';
    if (RM) return;
    const rest = getComputedStyle(resv).transform;
    resv.animate([{ transform: `translateY(-120px) ${rest} rotate(-8deg)`, opacity: 0 }, { opacity: 1, offset: .3 },
      { transform: rest, offset: .72, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: `${rest} translateY(-3px)`, offset: .86 }, { transform: rest }],
    { duration: 900, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'backwards' });
  }, .8);
})();

// ================================================================ 03 · for events: the roll of tickets
// (15 Dec: from the organisers page, now part of this one; the owner: For venues, "a wider version". Its first fix that
// day, "a bit laggy", stays: see css/business.css.) One roll of tickets runs down the page ahead of the reader: the strip
// is laid out in full and uncovered to where the roll is; the roll gets thinner as it pays out and its perforations
// turn with it. It never rolls back up past a ticket you have read: what is out stays out. A ticket is punched (the pin)
// once it stands clear of the roll. While it runs only transforms change: window, strip, ride. On touch the page
// scrolls on a thread of its own, a frame ahead of any script: there the three run on a ViewTimeline, so the roll keeps
// its place on the screen (?bzsda=off: by the script there too). Reduced motion: the strip lies open, all punched.
(() => {
  const roll = $('.bz-roll'); if (!roll) return;
  const phone = matchMedia('(max-width: 760px)');
  // one scroll listener, one frame; nowhere near the screen, it is not asked
  let queued = 0, draw = () => {};
  const queue = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; draw(); }); };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  const near = (el, set) => new IntersectionObserver((ens) => { set(ens[ens.length - 1].isIntersecting); queue(); }, { rootMargin: '60% 0px' }).observe(el);
  const win = $('.bz-win', roll), strip = $('.bz-strip', win), ride = $('.bz-ride', roll), reel = $('.bz-reel', ride);
  const under = $('.bz-under', reel), marks = $$('.bz-drum i', reel), tickets = $$('.bz-tk', strip);
  if (RM) tickets.forEach((t) => t.classList.add('is-punched'));
  else {
    let out = 0, H = 0, reads = [], big = 56, core = 17, line = .82, isNear = false, next = 0, yNow = -1, rNow = -1;
    const move = (y) => `translate3d(0, ${y}px, 0)`;
    // where window, strip and ride are with `o` px of the strip out (on the page the strip itself never moves)
    const at = (o) => [[win, o - H], [strip, H - o], [ride, o]];
    const lay = () => {   // (whole pixels of the screen: the type on the strip stays as sharp as type that never moved)
      const d = devicePixelRatio || 1, y = Math.round(out * d) / d;
      if (y !== yNow) { yNow = y; at(y).forEach(([el, v]) => { el.style.transform = move(v); }); }
    };

    // touch: the same three on the scroll itself. held: how much was out when the reader last turned back; it waits there
    const TIED = !matchMedia('(pointer: fine)').matches && typeof window.ViewTimeline === 'function' && !/[?&](?:bzsda|orsda)=off/.test(location.search);
    let anims = null, held = 0, off = 0;
    const untie = () => { anims?.forEach((a) => a.cancel()); anims = null; };
    const hold = (o) => {
      held = o;
      const end = at(H);
      at(o).forEach(([, y], i) => anims[i].effect.setKeyframes([{ offset: 0, transform: move(y) }, { offset: H ? clamp(o / H) : 0, transform: move(y) }, { offset: 1, transform: move(end[i][1]) }]));
    };
    const tie = () => {
      untie();
      if (!TIED || off > 2) return;
      try {
        const timeline = new window.ViewTimeline({ subject: roll, axis: 'block', inset: ['auto', CSS.percent(100 - line * 100)] });
        anims = [win, strip, ride].map((el) => el.animate({ transform: ['none', 'none'] }, { timeline, fill: 'both', easing: 'linear', rangeStart: 'entry-crossing 0%', rangeEnd: 'entry-crossing 100%' }));
        hold(out);
      } catch (e) { untie(); off = 9; }
    };

    draw = () => {
      if (!isNear || !H) return;
      let want = clamp(innerHeight * line - roll.getBoundingClientRect().top, 0, H);
      if (anims) {   // (how far the timeline says it is. Not where the page says it is, three times over: the script takes it)
        const p = anims[2].effect.getComputedTiming().progress;
        if (typeof p === 'number' && Math.abs(p * H - want) < innerHeight * .12) { off = 0; want = p * H; }
        else if (++off > 2) untie();
      }
      const back = want < out - 1;
      if (want > out) out = want;
      if (anims) { if (back && held !== out) hold(out); } else lay();
      turn();
    };
    let turned = -1;
    function turn() {
      if (out === turned) return;
      turned = out;
      // what is left on the roll is wound round its core: the area left is in proportion to the length left
      const r = Math.sqrt(core * core + (big * big - core * core) * (1 - out / H)), rq = Math.round(r * 4) / 4;
      if (rq !== rNow) {
        rNow = rq;
        reel.style.height = `${rq * 2}px`;
        under.style.transform = `translate3d(0, ${(rq * 1.04).toFixed(2)}px, 0) scaleY(${((rq * 2 + 18) / (big * 2 + 18)).toFixed(4)})`;
      }
      // it lies on the strip it is paying out; over the last of it, it rolls off the end and comes to rest below
      reel.style.transform = move((-r * (1.25 - 1.35 * clamp(1 - (H - out) / 110))).toFixed(2));
      // the turns: each mark rides round the drum and shows on the near half only
      marks.forEach((m, i) => {
        const a = (out / r + i * 2.0944) % 6.2832, s = Math.sin(a);
        m.style.opacity = s > 0 ? s.toFixed(2) : 0;
        if (s > 0) m.style.transform = `translateY(${(r - r * Math.cos(a)).toFixed(1)}px)`;
      });
      while (next < tickets.length && out > reads[next]) tickets[next++].classList.add('is-punched');
    }

    const set = () => {
      const had = H ? out / H : 0;
      H = strip.offsetHeight; reads = tickets.map((t) => t.offsetTop + t.offsetHeight * .7);
      line = phone.matches ? .86 : .82; big = phone.matches ? 34 : 56; core = phone.matches ? 13 : 17;
      out = had * H; yNow = rNow = turned = -1;
      tie(); if (!anims) lay();
      turn(); queue();
    };
    roll.classList.add('is-rolling');
    set();
    new ResizeObserver(() => { if (strip.offsetHeight !== H) set(); }).observe(strip);
    near(roll, (on) => { isNear = on; });
  }
})();

// ================================================================ 04 · the Reserved card for your venue or event
(() => {
  const sec = $('.bz-contact'), tent = $('.bz-tent-in'); if (!sec || !tent || RM) return;
  const card = $('.bz-tent-card', tent);
  sec.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = tent.getBoundingClientRect();
    const x = clamp((e.clientX - (r.left + r.width / 2)) / innerWidth * 2, -1, 1), y = clamp((e.clientY - (r.top + r.height / 2)) / innerHeight * 2, -1, 1);
    tent.style.setProperty('--ry', `${(-10 + x * 14).toFixed(2)}deg`);
    tent.style.setProperty('--rx', `${(14 - y * 10).toFixed(2)}deg`);
    card.style.setProperty('--gx', `${(-10 + x * 30).toFixed(1)}%`);
  });
  sec.addEventListener('pointerleave', () => { tent.style.removeProperty('--ry'); tent.style.removeProperty('--rx'); card.style.removeProperty('--gx'); });
  // on touch: the scroll tips it a little, as if you walked past the table
  let raf = 0;
  addEventListener('scroll', () => {
    if (raf || matchMedia('(hover: hover)').matches) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = sec.getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight + r.height));
      tent.style.setProperty('--ry', `${(-18 + p * 26).toFixed(2)}deg`);
      card.style.setProperty('--gx', `${(-30 + p * 50).toFixed(1)}%`);
    });
  }, { passive: true });
})();
