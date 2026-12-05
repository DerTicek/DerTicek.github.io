// VIBEZ · Paper Studio · For venues (business.html, css/business.css)
//   00 lead     the venues film plays (the door; its split-flap clock turns to 19:30, the rope swings across the
//               carpet, then opens). On the page, timed to it: at 19:30 the red carpet rolls out of the print's foot
//               towards you across the paper, the brass posts of the film's rope line (rendered from its own model:
//               tools/rewards_sprites.py --part post) spring up along it as the roll passes, the teal ropes drop in
//               between them, and when the film's rope opens the page's front rope swings open like a gate.
//               The floor is a simple pinhole camera behind the page: a point at depth scale s (1 at the print's
//               foot) lies at y = horizon + (foot - horizon) s, and its x converges on a vanishing point a little
//               right of the print, so the carpet runs out towards you and to the left, to the headline's side.
//               Tap the print to see it again.
//   01 side     each benefit's print turns round as you read (scroll); its back is the venue's side. Tap to turn.
//               The offers' tags fall out of the page into a row; the film's Reserved card lands.
//   03 contact  the Reserved card, for your venue, tilts to the pointer and catches the window's light.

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
  // (the cut runs on through the door into its warm light; the page holds it at 2.98 s: the doors open, the warm room
  // behind them, the rope off)
  const T = { flips: [[.12, '19:10'], [.36, '19:20'], [.6, '19:30']], carpet: .62, roll: 1.15, open: 2.58, hold: 2.98 };
  let c, W, H, F = null, t0 = null, raf = 0, visible = true, pattern = null, posts = [];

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
    const r = el.getBoundingClientRect(), pr = print.getBoundingClientRect();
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
    draw();
  }

  // a point on the paper: X across (print-plane px from the carpet's middle), s its depth scale -> screen
  const P = (X, s) => ({ x: F.vx + (F.cx + X - F.vx) * s, y: F.horizon + (F.foot - F.horizon) * s });
  // the depth scale at film time t of the roll's front edge
  const zOf = (s) => 1 - 1 / s;                                         // a depth that grows evenly as you come forward
  const sOfZ = (z) => 1 / (1 - z);
  const clock = () => {
    if (RM) return 99;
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

  function draw() {
    raf = 0; if (!F || !c) return;
    const t = clock();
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
    let busy = u < 1;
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
    if (busy && visible) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(draw); };

  // the page's clock reads the film's: 19:00 -> 19:30, then the doors open
  let shown = '';
  function setClock(s) {
    if (!clockT || s === shown) return;
    const old = shown; shown = s;
    clockT.innerHTML = s.split('').map((ch, i) => `<i class="${ch === ':' ? 'c' : ''}${old && old[i] !== ch && ch !== ':' ? ' flip' : ''}">${ch}</i>`).join('');
  }
  function clockLoop() {
    const t = clock();
    let s = '19:00';
    T.flips.forEach(([tf, v]) => { if (t >= tf) s = v; });
    setClock(s);
    if (clockL) { const open = t >= T.open; clockL.textContent = open ? 'Doors open' : t >= T.flips[2][0] ? 'Reserved' : 'Tonight'; clockL.classList.toggle('is-open', open); }
    if (t < T.open + .2 && visible) requestAnimationFrame(clockLoop);
  }

  function play() {
    t0 = now();
    if (RM) { setClock('19:30'); if (clockL) { clockL.textContent = 'Doors open'; clockL.classList.add('is-open'); } kick(); return; }
    if (!video.src) video.src = cutSrc(ASSETS, 'venues');
    const go = () => { video.currentTime = 0; video.play().catch(() => {}); };
    if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
    video.addEventListener('playing', () => {
      t0 = now() - video.currentTime;
      holdAt(video, T.hold);
    }, { once: true });
    kick(); clockLoop();
  }
  if (RM) video.setAttribute('poster', ASSETS + 'film/posters/venues.jpg');
  // tap the print: the film again, and the carpet with it
  $('.bz-lead-plate', el).addEventListener('click', () => { if (RM) return; video.pause(); t0 = now(); shown = ''; play(); });
  $('.bz-lead-plate', el).style.cursor = 'pointer';

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); else if (!video.paused) video.pause(); }, { threshold: 0 }).observe(el);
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
    gsap.from('.bz-lead-plate', { y: 30, opacity: 0, duration: 1.1, ease: 'power3.out', delay: .05 });
    setTimeout(() => stop && stop.classList.replace('is-pending', 'is-landed'), 700);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
})();

// ================================================================ 01 · the prints turn round
(() => {
  const rows = $$('.bz-row');
  if (!rows.length) return;
  const st = rows.map((row) => {
    const card = $('.bz-card', row), inner = $('.bz-card-in', card), cast = $('.bz-card-cast', card), video = $('video', card);
    return { row, card, inner, cast, video, flip: 0, flipA: 0, flipFrom: 0, flipT: -9, angle: -1, on: false };
  });
  st.forEach((s) => {
    const toggle = () => { s.flipFrom = s.flipA; s.flip = 1 - s.flip; s.flipT = now(); s.card.setAttribute('aria-pressed', String(!!s.flip)); kick(); };
    s.card.addEventListener('click', toggle);
    s.card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  let raf = 0;
  function frame() {
    raf = 0;
    let busy = false;
    const vh = innerHeight;
    st.forEach((s) => {
      const r = s.inner.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) { s.on = false; if (s.video && !s.video.paused) s.video.pause(); return; }
      s.on = true;
      const mid = r.top + r.height / 2;
      // it turns as its middle crosses from 68 % to 34 % of the screen
      const q = RM ? (mid < vh * .5 ? 1 : 0) : easeIO(clamp((vh * .68 - mid) / (vh * .34)));
      const ft = clamp((now() - s.flipT) / .8);
      s.flipA = lerp(s.flipFrom, s.flip, RM ? 1 : easeIO(ft));
      if (ft < 1) busy = true;
      const a = (q + s.flipA) * 180;
      const lift = Math.sin((a % 180) / 180 * Math.PI);
      if (Math.abs(a - s.angle) > .05) {
        s.angle = a;
        s.inner.style.transform = `translateY(${(-lift * 14).toFixed(1)}px) rotateY(${a.toFixed(2)}deg)`;
        const k = Math.abs(Math.cos(a * Math.PI / 180));
        s.cast.style.transform = `skewX(-46deg) scaleY(${(.9 - lift * .2).toFixed(3)}) scaleX(${(.2 + .8 * k).toFixed(3)})`;
        s.cast.style.opacity = (1 - lift * .4).toFixed(3);
        s.row.style.setProperty('--turn', ((a % 360) > 90 && (a % 360) < 270 ? 1 : 0));
      }
      // its film plays only while its face is towards you
      const front = (a % 360) < 90 || (a % 360) > 270;
      if (s.video) {
        if (front && !RM) { if (!s.video.src) s.video.src = s.video.dataset.src; if (s.video.paused) s.video.play().catch(() => {}); }
        else if (!s.video.paused) s.video.pause();
      }
    });
    if (busy) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  frame();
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
      const spin = [-38, 26, 52][i % 3];
      t.animate([
        { transform: `translateY(-340px) rotate(${spin}deg)`, opacity: 0 },
        { transform: `translateY(-200px) rotate(${spin * .6}deg)`, opacity: 1, offset: .25 },
        { transform: rest, offset: .7, easing: 'cubic-bezier(.3,0,.2,1)' },
        { transform: `${rest} translateY(-5px) rotate(${i % 2 ? 2 : -2}deg)`, offset: .84 },
        { transform: rest },
      ], { duration: 1100, delay: 120 + i * 170, easing: 'cubic-bezier(.45,0,.8,.5)', fill: 'backwards' });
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

// ================================================================ 03 · the Reserved card for your venue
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
