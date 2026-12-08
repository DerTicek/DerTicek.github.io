// VIBEZ · Paper Studio · home · 06 Cashback: the film's things, out of focus behind its print (fx-cashback, 7 Dec 2026).
//
// Adrian: "create an effect where it seems like the objects currently on the video are behind the card but blurred and
// bigger/zoomed in". So the print is the camera's plane of focus, and the film's world goes on behind it: the coins,
// the drink, the cloche and the present that are in frame at this moment stand behind the card, bigger and out of
// focus, the way a long lens renders what is further away. It is the film itself, live: every frame the print shows is
// copied (small) into a canvas behind it, so the coins roll in behind the card as they roll in on it, and the rest loop
// breathes behind it as it breathes on it.
//
// How it looks: the copy is the whole frame, zoomed about the things' middle (so the drink comes out past the print's
// left side, the present past its right, the cloche above it), through a lens (a disc of taps: out of focus the way a
// camera is, not a glow), and toned so the film's backdrop lands on the page's own rose, under the paper's own grain:
// the paper still reads as paper, and the copy fades into it on every side (a soft mask, never a rectangle). It is
// further away than anything in the film, so it moves less than the print: with the pointer (desktop: toward the eye,
// like fx-depth's far room), with the scroll (phones: it lags the print as the page goes up), and it pushes in slowly
// while the beat holds. It comes in as a focus pull while the stage arrives (the action plays inside it) and goes out of
// focus and away as the stage lets go (desktop), so nothing ever slides off the page as a block. Its tone is set for the
// rose paper: wherever the page's ground is not rose (the next section's bone coming up), it is not drawn.
//
// Variants (?fxcb=a|b|c, a is the default; ?fxcb=off for none):
//   a  soft focus      the things three times their size, evenly out of focus
//   b  depth of field  the same, but sharper near the print and softer further out (the plane drawn twice: the sharper
//                      copy masked close round the print over the softer one)
//   c  close-up        the things four and a half times their size: the cloche looms over the print, colour and light
//
// Cost: the video is never decoded twice. Each frame it presents (requestVideoFrameCallback) is drawn once into a
// 192x341 canvas, and from it through each plane's lens into that plane's small canvas (19 taps; 9 on touch screens);
// the zoom, the last softening, the tone and the mask are the compositor's. Only while the echo is on screen and seen:
// off screen, a hidden tab, or a ground that is not rose, no work at all. Reduced motion: the rest's poster, still (no
// focus pull, push-in or parallax).
//
// Hooks: ?fxcbhud puts the counters on the page; window.__fxcb has them (tests). fx-depth's 3D layer on this print is
// untouched (it reads the same video; the echo sits under the whole plate).

import { scrollTop } from './phone-gate.js';

const Q = new URLSearchParams(location.search);
const MODE = (Q.get('fxcb') || 'a').toLowerCase();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');   // home-story.js's flow (phones, tablets in portrait)

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);

// The planes, in print units (W: the print's width, H: its height).
//   z     how much bigger the film's things are than on the print (the frame zoomed about AX, AY)
//   res   the plane's canvas width (its height is 16:9 of it)
//   d     the lens: how far out of focus, as a fraction of W (desktop 1440x900: W is 334 px, a 0.045 is 15 px)
//   ext   how far past the print it reaches before it has faded into the paper: [left, right, up and down] (W, W, H)
//   par   how far it moves with the eye and the scroll (1: the farthest)
//   a     its strength
const VARIANTS = {
  a: { planes: [{ z: 3, res: 176, d: 0.045, ext: [0.95, 0.75, 0.34], par: 1, a: 1 }], push: 0.06 },
  // (b: one plane, drawn twice: the sharper copy only near the print, the softer one further out)
  b: { planes: [
    { z: 3, res: 160, d: 0.11, ext: [1.05, 0.8, 0.38], par: 1, a: 1 },
    { z: 3, res: 192, d: 0.014, ext: [0.34, 0.3, 0.1], par: 1, a: 1 },
  ], push: 0.06 },
  c: { planes: [{ z: 4.6, res: 160, d: 0.065, ext: [1.15, 0.8, 0.36], par: 1, a: 1 }], push: 0.08 },
};
// the film's things, measured on its frames (spend-act, spend-rest): their middle, as a fraction of the picture
const AX = 0.5, AY = 0.6;
// the film's backdrop (#DA8C75 in its middle, measured) toned down to the page's rose (#C77E69): brightness(.912)
const TONE = 'brightness(.912) saturate(1.04)';
const ROOM = [0xC7, 0x7E, 0x69];

const stats = { mode: MODE, draws: 0, frames: 0, ms: 0, msMax: 0, drawMs: 0, on: false, alpha: 0 };
window.__fxcb = stats;

const start = () => {
  const V = VARIANTS[MODE];
  const b = document.getElementById('p-cashback');
  const set = b?.querySelector('.beat-set'), plate = set?.querySelector('.print-plate');
  const v = plate?.querySelector('video');
  if (!V || !v) return;
  const ground = document.querySelector('.ground');

  // ------------------------------------------------------------------------------------------------ the layer
  // .fxcb (the page's width, clipped: nothing reaches past the screen's sides) > .fxcb-m (a plane's mask, around the
  // print) > canvas (the plane: the frame, zoomed and out of focus)
  const box = document.createElement('div');
  box.className = `fxcb fxcb-${MODE}`; box.setAttribute('aria-hidden', 'true');
  const planes = V.planes.map((q) => {
    const m = document.createElement('div'); m.className = 'fxcb-m';
    const c = document.createElement('canvas'); c.className = 'fxcb-c'; c.width = q.res; c.height = Math.round(q.res * 16 / 9);
    m.append(c); box.append(m);
    const ctx = c.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // the lens: a disc of taps (the middle, a ring at half the radius, a ring at the radius), r in this canvas's pixels
    const r = q.d * q.res / q.z, taps = [[0, 0]];
    // (a touch screen: the outer ring only, 9 taps instead of 19; the print is small there, the difference is not seen)
    if (r > 0.3 && hover) {
      for (let k = 0; k < 6; k++) taps.push([0.5 * r * Math.cos(k * Math.PI / 3 + 0.5), 0.5 * r * Math.sin(k * Math.PI / 3 + 0.5)]);
      for (let k = 0; k < 12; k++) taps.push([r * Math.cos(k * Math.PI / 6), r * Math.sin(k * Math.PI / 6)]);
    } else if (r > 0.3) for (let k = 0; k < 8; k++) taps.push([0.8 * r * Math.cos(k * Math.PI / 4 + 0.4), 0.8 * r * Math.sin(k * Math.PI / 4 + 0.4)]);
    return { ...q, m, c, ctx, taps };
  });
  set.prepend(box);
  // (the source: the video's frame at 192 x 341, smoothed on the way down, so a moving highlight does not sparkle)
  const mid = document.createElement('canvas'); mid.width = 192; mid.height = 341;
  const midx = mid.getContext('2d', { alpha: false });
  midx.imageSmoothingEnabled = true; midx.imageSmoothingQuality = 'high';

  // ------------------------------------------------------------------------------------------------ layout
  let W = 1, H = 1, vw = innerWidth, vh = innerHeight, flow = flowQ.matches, top0 = 0, bh = 1, dirty = true;
  const layout = () => {
    dirty = false;
    flow = flowQ.matches; vw = innerWidth; vh = innerHeight;
    const r = set.getBoundingClientRect(), sb = b.getBoundingClientRect();
    W = r.width || 1; H = r.height || 1;
    top0 = sb.top + scrollY; bh = sb.height;
    const cw = document.documentElement.clientWidth;
    // the clip: the page's width, a print's height above and below
    Object.assign(box.style, { left: `${-r.left}px`, width: `${cw}px`, top: `${-H}px`, height: `${H * 3}px` });
    const copy = b.querySelector('.beat-copy, .beat-h');
    const cr = copy && !flow ? copy.getBoundingClientRect() : null;
    planes.forEach((p) => {
      let [el, er, ey] = p.ext, ed = ey;
      // phones: even, both ways to the screen's sides; below the print, only a little (its headline follows it closely)
      if (flow) { el = er = Math.min(el, er, (cw - W) / 2 / W + 0.15); ed = Math.min(ey, 0.12); }
      else if (cr && cr.left > r.right) er = Math.min(er, (cr.left - r.right) / W + 0.3);   // (desktop: toward the answer's column, not under it)
      // the mask's box, in the clip's coordinates
      const L = r.left - el * W, T = H - ey * H, MW = W * (1 + el + er), MH = H * (1 + ey + ed);
      Object.assign(p.m.style, { left: `${L}px`, top: `${T}px`, width: `${MW}px`, height: `${MH}px` });
      p.m.style.setProperty('--fl', `${(100 * el * W / MW).toFixed(2)}%`);
      p.m.style.setProperty('--fr', `${(100 * er * W / MW).toFixed(2)}%`);
      p.m.style.setProperty('--ft', `${(100 * ey * H / MH).toFixed(2)}%`);
      p.m.style.setProperty('--fb', `${(100 * ed * H / MH).toFixed(2)}%`);
      // the plane: the frame z times the print's size, the things' middle where it is on the print
      const pw = W * p.z, ph = H * p.z;
      p.x0 = el * W + AX * W - AX * pw; p.y0 = ey * H + AY * H - AY * ph;
      Object.assign(p.c.style, { width: `${pw}px`, height: `${ph}px`, transformOrigin: `${AX * 100}% ${AY * 100}%` });
    });
  };

  // ------------------------------------------------------------------------------------------------ the copy
  // a new frame of the video, or (no frame yet: a film not started, being swapped, reduced motion) its poster
  let poster = null, posterUrl = '', drawn = '';
  const copyFrom = (src, key) => {
    const t0 = performance.now();
    try {
      midx.drawImage(src, 0, 0, mid.width, mid.height);
      // each plane: the frame through its lens (a running average of the taps: each drawn at 1/(n+1) over the last)
      for (const p of planes) {
        const x = p.ctx, w = p.c.width, h = p.c.height;
        p.taps.forEach(([dx, dy], n) => { x.globalAlpha = 1 / (n + 1); x.drawImage(mid, dx, dy, w, h); });
        x.globalAlpha = 1;
      }
    } catch (e) { return false; }
    drawn = key; stats.draws++; stats.drawMs += performance.now() - t0;
    return true;
  };
  const posterNow = () => {
    const p = v.getAttribute('poster') || '';
    if (!p) return;
    if (p !== posterUrl) {
      posterUrl = p;
      const im = new Image(); im.src = p;
      (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
        .then(() => { if (posterUrl === p) { poster = im; drawn = ''; kick(); } }).catch(() => {});
      return;
    }
    if (poster && drawn !== `p:${p}`) copyFrom(poster, `p:${p}`);
  };
  // frames: each one the video presents, while the echo is on (requestVideoFrameCallback; else at most every frame
  // the page draws, when its time has moved)
  let rvfc = 0, lastT = -1, hasFrame = false;
  const onFrame = () => {
    rvfc = 0;
    if (!live()) return;
    if (copyFrom(v, 'v')) hasFrame = true;
    watch();
  };
  const watch = () => {
    if (rvfc || reduced || !live() || v.paused) return;
    if (v.requestVideoFrameCallback) rvfc = v.requestVideoFrameCallback(onFrame);
  };
  ['play', 'playing', 'seeked', 'loadeddata'].forEach((t) => v.addEventListener(t, () => { watch(); kick(); }));
  // (a new file: until it shows its first frame the element shows its poster, so the copy does too)
  v.addEventListener('emptied', () => { hasFrame = false; drawn = ''; kick(); });

  // ------------------------------------------------------------------------------------------------ the eye
  let px = 0, py = 0, pIn = false, ex = 0, ey = 0;
  if (hover && !reduced) {
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX; py = e.clientY; pIn = true; kick(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pIn = false; kick(); });
  }

  // ------------------------------------------------------------------------------------------------ the frame
  let near = false, raf = 0, tPrev = 0, arrive = 0, alpha = 0;
  let gKey = '', paper = 1;
  const live = () => near && !document.hidden && alpha > 0.002;
  const kick = () => { if (!raf && near && !document.hidden) raf = requestAnimationFrame(frame); };
  // how rose the page's ground is now (home-story.js paints it: the next section's bone takes over as it comes up)
  const paperNow = () => {
    const s = ground ? ground.style.backgroundColor : '';
    if (s === gKey) return paper;
    gKey = s;
    const m = s.match(/(\d+(?:\.\d+)?)/g);
    if (!m || m.length < 3) return (paper = 1);
    const d = Math.max(...ROOM.map((c, i) => Math.abs(c - +m[i]))) / 255;
    return (paper = 1 - smooth(clamp(d / 0.07)));
  };
  function frame(now) {
    raf = 0;
    const t0 = performance.now();
    const dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 1 / 60); tPrev = now;
    if (dirty) layout();
    const y = scrollTop();
    let busy = false;
    // where the beat is: arriving (the stage comes up into the screen), holding (p), leaving (it scrolls up)
    let target, blurK = 1, pushK = 0, oy = 0;
    const r = set.getBoundingClientRect();
    if (flow) {
      // phones: the print comes up through the screen; the echo is there as it comes in (and it lags the print)
      const cy = r.top + H / 2;
      target = smooth(clamp((vh * 1.05 - r.top) / (vh * 0.45))) * smooth(clamp((r.bottom + H * 0.25) / (vh * 0.4)));
      oy = -(cy - vh / 2) * 0.16;
      pushK = clamp((vh - cy) / (vh + H));
    } else {
      const top = top0 - y, over = y - (top0 + bh - vh);
      const inn = smooth(clamp((vh * 0.85 - top) / (vh * 0.7)));   // (from the stage's top at 85 % of the screen to 15 %: the action plays inside it)
      const out = smooth(clamp(over / (vh * 0.32)));
      target = inn * (1 - out);
      blurK = 1 + 0.9 * (1 - inn) + 0.8 * out;
      pushK = clamp((y - top0) / Math.max(1, bh - vh));
    }
    target *= paperNow();
    if (reduced) { blurK = 1; pushK = 0.5; oy = 0; }   // (reduced motion: no focus pull, push-in or parallax; it still fades in and out with its stage)
    // (eased: a focus pull, not a switch)
    arrive += (target - arrive) * (reduced ? 1 : Math.min(1, dt * 6));
    if (Math.abs(target - arrive) < 0.002) arrive = target; else busy = true;
    alpha = arrive;
    // the eye (desktop pointer): toward it, as the far room moves in fx-depth
    let tx = 0, ty = 0;
    if (hover && pIn && !reduced) {
      const cx = r.left + W / 2, cy = r.top + H / 2;
      tx = clamp((px - cx) / (vw * 0.5), -1, 1); ty = clamp((py - cy) / (vh * 0.5), -1, 1);
    }
    const ek = Math.min(1, dt * 2.4);
    ex += (tx - ex) * ek; ey += (ty - ey) * ek;
    if (Math.abs(tx - ex) + Math.abs(ty - ey) > 0.001) busy = true;
    // write: per plane, only what changed
    planes.forEach((p) => {
      const a = alpha * p.a;
      const op = a.toFixed(3);
      if (p.m._op !== op) { p.m._op = op; p.m.style.opacity = op; p.m.style.visibility = a > 0.002 ? 'visible' : 'hidden'; }
      if (a <= 0.002) return;
      const k = 1 + V.push * (pushK - 0.5) * 2 * (p.par > 0.5 ? 1 : 0.5);
      const dx = p.par * ex * 0.06 * W, dy = p.par * (ey * 0.035 * H + oy);
      const tf = `translate3d(${(p.x0 + dx).toFixed(1)}px, ${(p.y0 + dy).toFixed(1)}px, 0) scale(${k.toFixed(4)})`;
      if (p.c._tf !== tf) { p.c._tf = tf; p.c.style.transform = tf; }
      const fl = `blur(${(0.8 * (W * p.z / p.c.width) * blurK).toFixed(1)}px) ${TONE}`;
      if (p.c._fl !== fl) { p.c._fl = fl; p.c.style.filter = fl; }
    });
    // the picture: the video's frames come by themselves (watch); with none on show, its poster
    // (fx-beats, 8 Dec: while the travelling card stands for this print, the echo is drawn from the card)
    const fxb = alpha > 0.002 && window.VZ?.fxBeats?.echo?.(v);
    if (fxb) { if (drawn !== fxb.key) copyFrom(fxb.canvas, fxb.key); }
    else if (alpha > 0.002) {
      if (!reduced && !v.paused) watch();
      if (!hasFrame || reduced || v.readyState < 2) posterNow();
      else if (v.paused && (drawn !== 'v' || v.currentTime !== lastT)) { lastT = v.currentTime; if (!copyFrom(v, 'v')) posterNow(); }
    }
    stats.on = alpha > 0.002; stats.alpha = alpha;
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.msMax) stats.msMax = ms;
    if (busy) kick();   // (otherwise the next scroll, pointer move or video frame asks again)
  }

  // ------------------------------------------------------------------------------------------------ when
  new IntersectionObserver((ens) => {
    near = ens[0].isIntersecting;
    if (near) { dirty = true; kick(); watch(); }
  }, { rootMargin: '20% 0px' }).observe(b);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tPrev = 0; kick(); watch(); } });
  addEventListener('scroll', () => kick(), { passive: true });
  addEventListener('resize', () => { dirty = true; kick(); });
  flowQ.addEventListener('change', () => { dirty = true; kick(); });
  new ResizeObserver(() => { dirty = true; kick(); }).observe(set);
  // (the page settles: the hero, fonts and late images move the beat; its top is read again now and then)
  setInterval(() => { if (near) { dirty = true; kick(); } }, 1500);
  if (Q.has('fxcbhud')) hud();
};

// ?fxcbhud: the counters on the page (a phone has no console)
function hud() {
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.72);color:#fff;border-radius:6px;pointer-events:none';
  document.body.appendChild(el);
  const pf = { n: 0 }; const f = () => { pf.n++; requestAnimationFrame(f); }; requestAnimationFrame(f);
  let last = { ...stats }, n0 = 0, t0 = performance.now();
  setInterval(() => {
    const t = performance.now(), s = stats, fr = s.frames - last.frames || 1, d = s.draws - last.draws || 1;
    el.textContent = `fx-cashback ${s.mode}  ${s.on ? 'on' : 'off'} ${s.alpha.toFixed(2)}\npage fps ${(1000 * (pf.n - n0) / (t - t0)).toFixed(0)}  copies/s ${(1000 * (s.draws - last.draws) / (t - t0)).toFixed(0)}\njs/frame ${((s.ms - last.ms) / fr).toFixed(2)} ms  copy ${((s.drawMs - last.drawMs) / d).toFixed(2)} ms`;
    last = { ...s }; n0 = pf.n; t0 = t;
  }, 1000);
}

if (MODE !== 'off') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
