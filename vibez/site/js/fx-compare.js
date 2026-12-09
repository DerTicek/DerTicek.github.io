// VIBEZ · Paper Studio · home · 01 Time / Speed as a before/after (fx-compare, 7 Dec 2026).
//
// The beat's question is the film's night: "Hours of searching, app after app." Its answer is the film's next moment:
// the pin lands and the lights come on. Both are the same room seen by the same camera, and both are films (lead, 7 Dec,
// Adrian: "reuse the video from The app page where he looks at the individual apps and ... the section where he looks
// at the pin and nods to the music when you swipe"): the night is the app page's lead loop (assets/film/site/app-lead:
// he looks up at the plane, the bed and the fork in turn), the light is the film's S05 hold (assets/film/site/
// lights-nod, tools/fx_compare/nod.py: the pin on his table, he nods along with his eyes on it). So a divider between
// them shows only what changed: the dark, the tiles round him, the apps; then the light, the pin, the music.
//
// The divider is not the print's alone: the page splits with it (night paper left of it with the question and the app
// tiles of his evening; the lit room's wall right of it with the answer). The scroll draws it in from the right edge
// (the lamp's side of the room) across the answer's column and the print, and rests it a quarter into the print, where
// the night keeps only the plane and the calendar of the film's own tiles. Before the stage lets go, the light finishes
// the job (lead, 7 Dec: "this section's exit is horrible": the night used to leave as a dark block with a smeared foot
// and the tiles hanging off it): the divider sweeps on to the page's left edge and wipes away the night, its tiles and
// the question with it, so the stage leaves lit, the print showing only the lights on. Whoever takes the handle (the film's pin on a
// plaster disc) owns it from then on: drag it, click or tap-drag the print, or use the arrow keys, Home and End; the
// scroll takes it back only when you scroll up out of the beat's second half. Most phone visitors never touch it, and
// the story reads without them: night, the light comes across, the answer.
//
// Driven by js/home-story.js (its `time` hands over the beat's progress p, its smoothed value and the flow flag; this
// answers the beat's ground colour). Everything that moves is a transform; a frame writes only what changed.
// Reduced motion: the divider rests where the story ends (both pictures in view), the tiles lit and still, the night as
// its poster; the handle still works.

import { scrollTop } from './phone-gate.js';

const sec = document.getElementById('p-time');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const setv = (el, k, v) => { const c = el._sv || (el._sv = {}); if (c[k] !== v) { c[k] = v; el.style.setProperty(k, v); } };
const tf = (el, v) => { if (el._tf !== v) { el._tf = v; el.style.transform = v; } };

const NIGHT = rgb('#001A1F');   // the night shots' wall (the sofa loop's, measured: 0, 25, 31)
const LIT = rgb('#D4CCBB');     // the lights-on frame's wall at the print's top (measured)

// the story's clock (p over the beat's hold on desktops; in the flow, p follows the print up through the screen)
//   IN: the divider comes in at the right edge · AT: it reaches the print's right edge and stands there a moment (the
//   answer's column is lit by then: home-story.js's STATES.time answers at 0.44) · AT -> OUT1: one sweep, across the
//   print and on over the question to the page's left edge (Adrian, 9 Dec: the divider used to come to rest a quarter
//   into the print, REST -> OUT0, before going on: "i understand the other stops but not the last one". It no longer
//   stops there; REST now only times the night paper and the ground's turn, which do not depend on the divider)
//   GRAB: from here the handle can be taken (before it, the divider is the scroll's: the story is still being told)
//   OUT0 -> OUT1: the light's last stretch takes the divider even from the hand (desktops: still pinned, the beat is
//   380vh for it, css/home-story.css; phones: on the raw p, unclamped, as the band goes up to the bar)
const CLOCK = { desk: { IN: 0.222, AT: 0.361, REST: 0.706, GRAB: 0.345, L0: 0.033, LSTEP: 0.028, OUT0: 0.8, OUT1: 0.97 },
  flow: { IN: 0.4, AT: 0.55, REST: 0.86, GRAB: 0.5, L0: 0.1, LSTEP: 0.055, OUT0: 0.96, OUT1: 1.22 } };
const REST_AT = 0.25;           // where the divider rests, across the picture (left of it: the film's plane and calendar)
const HANDLE_Y = 0.5;           // the handle's height on the print

// the tiles of his evening (the film's S01 tiles, rendered under the night rig): where each floats.
//   desk: centre as fractions of the stage (x of its width, y of its height), size as a fraction of its height
//   flow: centre in print units (x of the picture's width from its left, y of its height from its top), size of its width
//   r: tilt; d: depth (pointer drift, bob); order: the order they light in (app after app); soft ones never light
const TILES = {
  plane: { desk: [0.262, 0.255, 0.108], flow: [-0.17, 0.2, 0.3], r: -8, d: 0.8, order: 0 },
  bed: { desk: [0.095, 0.185, 0.088], flow: [1.18, 0.1, 0.27], r: 7, d: 0.6, order: 1 },
  fork: { desk: [0.205, 0.78, 0.1], flow: [-0.2, 0.64, 0.3], r: -5, d: 0.9, order: 2 },
  chat: { desk: [0.655, 0.2, 0.1], flow: [1.2, 0.47, 0.3], r: 6, d: 0.8, order: 3 },
  ticket: { desk: [0.915, 0.73, 0.09], flow: [1.16, 0.84, 0.26], r: -7, d: 0.7, order: 4 },
  coffee: { desk: [0.07, 0.69, 0.078], flow: [-0.12, 0.95, 0.24], r: 9, d: 0.6, order: 5 },
  music: { desk: [0.17, 0.085, 0.056], flow: [-0.3, 0.4, 0.15], r: 4, d: 0.25 },
  cal: { desk: [0.022, 0.93, 0.17], flow: [1.34, 0.28, 0.36], r: -10, d: 1.7 },
};

if (sec && sec.classList.contains('fxc')) {
  const stage = sec.querySelector('.beat-stage');
  const set = sec.querySelector('.beat-set');
  const video = sec.querySelector('.pv-a');
  const lit = sec.querySelector('.fxc-lit'), litIn = lit.firstElementChild, litV = lit.querySelector('video');
  const day = sec.querySelector('.fxc-day'), dayIn = day.firstElementChild;
  const dark = sec.querySelector('.fxc-dark'), darkIn = dark.firstElementChild;
  const tilesBox = sec.querySelector('.fxc-tiles'), tilesIn = tilesBox.firstElementChild;
  const front = sec.querySelector('.fxc-front');
  const line = sec.querySelector('.fxc-line');
  const handle = sec.querySelector('.fxc-handle');
  const pinImg = handle.querySelector('.fxc-pin img');
  const ask = sec.querySelector('.fxc-ask'), ans = sec.querySelector('.fxc-ans');
  const bar = document.querySelector('.story-bar');
  const tiles = [...sec.querySelectorAll('.fxc-tile')].map((el) => ({ el, ...TILES[el.dataset.t], soft: el.classList.contains('is-soft') }));

  // geometry, in viewport x (every layer that moves starts at the viewport's left edge) and the stage's y
  const G = { ok: false, vw: 1, picL: 0, picW: 1, picT: 0, picH: 1, litL: 0, lo: 0, hi: 1, rest: 0, enter: 0, exit: 0, askR: 0, askW: 0, bandT: 0, bandDoc: 0 };
  let flow = false, X = 0, xr = NaN, ux = 0, grabbed = false, dragging = false, easing = false, focused = false;
  let ready = false, helloDone = false, dark_ = null, last = performance.now(), lastX = 0, ang = 0, mx = 0, my = 0, pmx = 0, pmy = 0;
  let pend = null, dragOff = 0, valueNow = -1, askCut = -1;
  const enc = (v, url) => (window.VZ?.films?.enc ? window.VZ.films.enc(v, url) : url);

  function layout(b, isFlow) {
    flow = isFlow;
    const vw = document.documentElement.clientWidth;
    const sr = stage.getBoundingClientRect(), vr = video.getBoundingClientRect(), lr = lit.getBoundingClientRect();
    if (!vr.width) return;
    G.vw = vw; G.picL = vr.left; G.picW = vr.width; G.picT = vr.top - sr.top; G.picH = vr.height; G.litL = lr.left;
    setv(sec, '--fxc-bl', `${(-sr.left).toFixed(1)}px`);
    setv(sec, '--fxc-bw', `${vw}px`);
    if (flow) {
      // the band: the screen's width, from the question's foot to the answer's head (the print's own margins)
      const s = set.getBoundingClientRect(), cs = getComputedStyle(set);
      const mt = parseFloat(cs.marginTop) || 0, mb = parseFloat(cs.marginBottom) || 0;
      G.bandT = s.top - sr.top - mt * 0.82;
      const bandB = s.bottom - sr.top + mb * 0.82;
      G.bandDoc = sr.top + scrollTop() + G.bandT;
      setv(sec, '--fxc-bt', `${G.bandT.toFixed(1)}px`);
      setv(sec, '--fxc-bh', `${(bandB - G.bandT).toFixed(1)}px`);
      setv(sec, '--fxc-lab-b', `${Math.max(8, (bandB - (G.picT + G.picH)) / 2 - 6).toFixed(1)}px`);
      G.lo = 30; G.hi = vw - 30;
    } else {
      G.bandT = 0;
      // the divider never crosses the copy: from the question's column to the answer's
      const qr = ask.getBoundingClientRect(), ar = ans.getBoundingClientRect();
      G.lo = Math.max(qr.right + 16, G.picL - 90); G.hi = Math.min(ar.left - 6, G.picL + G.picW + 90);
      G.askR = qr.right; G.askW = qr.width;
      setv(sec, '--fxc-lab-y', `${Math.max(70, G.picT - 30).toFixed(1)}px`);
    }
    G.rest = G.picL + G.picW * REST_AT;
    G.enter = vw + 40;
    G.exit = -(Math.min(vw * 0.18, 220) + 70);   // (off the left edge with the light's warm wash and the handle)
    setv(sec, '--fxc-hy', `${(G.picT + G.picH * HANDLE_Y).toFixed(1)}px`);
    // the lit paper: the wall's colour down the picture's height, the lamp's warmth where the print's lamp stands
    const top = G.picT - G.bandT;
    setv(sec, '--fxc-g0', `${top.toFixed(0)}px`);
    setv(sec, '--fxc-g1', `${(top + G.picH * 0.86).toFixed(0)}px`);
    setv(sec, '--fxc-lamp-x', `${(G.picL + G.picW * 0.9).toFixed(0)}px`);
    setv(sec, '--fxc-lamp-y', `${(top + G.picH * 0.47).toFixed(0)}px`);
    // the tiles
    const H = sr.height;
    tiles.forEach((t) => {
      const [fx, fy, fs] = flow ? t.flow : t.desk;
      t.s = flow ? fs * G.picW : fs * H;
      t.x = flow ? G.picL + fx * G.picW : fx * vw;
      t.y = flow ? G.picT - G.bandT + fy * G.picH : fy * H;
      t.el.style.width = t.el.style.height = `${t.s.toFixed(1)}px`;
      t.el._tf = null;
    });
    if (!G.ok) { G.ok = true; X = reduced ? G.rest : scrollLineX(b.ps ?? b.p, b.pRaw); }
    xr = NaN; valueNow = -1; askCut = -1;
  }

  // where the scroll puts the divider
  // how far the light has finished the job (0 at rest, 1 once the night is gone off the page's left edge)
  function outE(p, pr) {
    if (reduced) return 0;
    const C = flow ? CLOCK.flow : CLOCK.desk, q = flow ? pr : p;
    return inOut(clamp((q - C.OUT0) / (C.OUT1 - C.OUT0)));
  }
  function scrollLineX(p, pr) {
    if (reduced) return G.rest;
    const C = flow ? CLOCK.flow : CLOCK.desk;
    const R = G.picL + G.picW + (flow ? 2 : 10);
    if (p <= C.IN) return G.enter;
    if (p < C.AT) return lerp(G.enter, R, inOut((p - C.IN) / (C.AT - C.IN)));
    // (one move from the print's edge to the page's: p is the smoothed clamped clock, so past its end the raw clock
    // carries on from where it is, with no jump: phones' sweep ends past 1)
    const q = p + Math.max(0, pr - 1);
    return lerp(R, G.exit, inOut(clamp((q - C.AT) / (C.OUT1 - C.AT))));
  }
  const clampX = (x) => clamp(x, G.lo, G.hi);

  // ---------------------------------------------------------------------------------------------- taking the handle
  function take() { if (!grabbed) { grabbed = true; ux = clampX(X < G.enter - 1 ? X : G.rest); } }
  let capEl = null;
  function startDrag(e, el, off) {
    take(); dragging = true; dragOff = off; capEl = el;
    handle.classList.add('is-drag');
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function moveDrag(e) { if (dragging) ux = clampX(e.clientX - dragOff); }
  // (a touch is captured by the element it began on, the video or the lit frame inside the print; taking the capture
  // for the print makes that element lose it, and its lostpointercapture bubbles up here: only our own ends the drag)
  function endDrag(e) {
    if (e.type === 'lostpointercapture' && e.target !== capEl) return;
    dragging = false; pend = null; capEl = null; handle.classList.remove('is-drag');
  }
  const canTake = (b) => reduced || grabbed || (b && b.pRaw >= (flow ? CLOCK.flow : CLOCK.desk).GRAB);
  let beat = null;

  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !G.ok) return;
    e.preventDefault(); handle.focus({ preventScroll: true });
    startDrag(e, handle, e.clientX - X);
  });
  set.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !G.ok || !canTake(beat)) return;
    if (e.pointerType === 'mouse') { e.preventDefault(); startDrag(e, set, 0); ux = clampX(e.clientX); }
    else pend = { id: e.pointerId, x: e.clientX, y: e.clientY };   // touch: wait to see if the finger goes sideways
  });
  set.addEventListener('pointermove', (e) => {
    if (pend && e.pointerId === pend.id && !dragging) {
      const dx = e.clientX - pend.x, dy = e.clientY - pend.y;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { startDrag(e, set, 0); ux = clampX(e.clientX); }
      else if (Math.abs(dy) > 10) pend = null;
      return;
    }
    moveDrag(e);
  });
  handle.addEventListener('pointermove', moveDrag);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => { handle.addEventListener(t, endDrag); set.addEventListener(t, endDrag); });
  handle.addEventListener('keydown', (e) => {
    if (!G.ok) return;
    const k = e.key, cur = grabbed ? ux : X;
    const step = G.picW * (e.shiftKey ? 0.1 : 0.02);
    let nx = null;
    if (k === 'ArrowLeft' || k === 'ArrowDown') nx = cur - step;
    else if (k === 'ArrowRight' || k === 'ArrowUp') nx = cur + step;
    else if (k === 'PageDown') nx = cur - G.picW * 0.1;
    else if (k === 'PageUp') nx = cur + G.picW * 0.1;
    else if (k === 'Home') nx = G.picL;
    else if (k === 'End') nx = G.picL + G.picW;
    if (nx === null) return;
    e.preventDefault(); take(); ux = clampX(nx);
  });
  handle.addEventListener('focus', () => { focused = true; take(); });
  handle.addEventListener('blur', () => { focused = false; });
  if (fine && !reduced) addEventListener('pointermove', (e) => { pmx = (e.clientX / innerWidth) * 2 - 1; pmy = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const run = (v, on) => {
    if (on) { if (!v.src && v.dataset.src) v.src = enc(v, v.dataset.src); if (v.paused) v.play().catch(() => {}); }
    else if (!v.paused) v.pause();
  };

  // ---------------------------------------------------------------------------------------------- every frame
  function draw(b, p, t, isFlow) {
    beat = b;
    if (isFlow !== flow || !G.ok) layout(b, isFlow);
    if (!G.ok) return;
    const now = performance.now(), dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    const C = flow ? CLOCK.flow : CLOCK.desk, pr = b.pRaw;

    // whose the divider is: the scroll's, until the handle is taken; scrolling back up out of the hand-over returns it
    if (grabbed && !dragging && !focused && !reduced && pr < C.GRAB - 0.06) { grabbed = false; easing = true; }
    const xs = scrollLineX(p, pr);
    const target = grabbed ? lerp(ux, xs, outE(p, pr)) : xs;   // (the light's last sweep takes the divider even from the hand)
    if (dragging) X = lerp(X, target, Math.min(1, dt * 30));
    else if (grabbed || easing) { X = lerp(X, target, Math.min(1, dt * 11)); if (Math.abs(target - X) < 0.25) { X = target; easing = false; } }
    else X = target;

    // the papers, the print's lit frame, the tiles' window, the line and the handle: transforms only
    const dpr = devicePixelRatio || 1, nx = Math.round(X * dpr) / dpr;
    if (nx !== xr) {
      xr = nx;
      const W = G.vw, xc = clamp(xr, 0, W), off = xr >= W ? 2 * W : xr;   // (off the screen: the line and its light wait out of sight)
      tf(day, `translate3d(${xc}px,0,0)`); tf(dayIn, `translate3d(${-xc}px,0,0)`);
      tf(dark, `translate3d(${xc - W}px,0,0)`); tf(darkIn, `translate3d(${W - xc}px,0,0)`);
      tf(tilesBox, `translate3d(${xc - W}px,0,0)`); tf(tilesIn, `translate3d(${W - xc}px,0,0)`);
      const dx = clamp(xr - G.litL, 0, G.picW + 8);
      tf(litIn, `translate3d(${dx}px,0,0)`); tf(litV, `translate3d(${-dx}px,0,0)`);
      tf(front, `translate3d(${off}px,0,0)`); tf(line, `translate3d(${off}px,0,0)`); tf(handle, `translate3d(${off}px,0,0)`);
      // (desktops) the question belongs to the night: the light's last sweep wipes it away at the line
      if (!flow) {
        const cut = Math.round(clamp(G.askR - xr, 0, G.askW + 120));
        if (cut !== askCut) { askCut = cut; ask.style.clipPath = cut > 0 ? `inset(-60px ${cut}px -60px -60px)` : ''; }
      }
      // the slider's value: where the divider stands across the picture (0 at its left edge: all lit; 100: all night)
      const v = Math.round(clamp((xr - G.picL) / G.picW) * 100);
      if (v !== valueNow) {
        valueNow = v;
        handle.setAttribute('aria-valuenow', v);
        handle.setAttribute('aria-valuetext', v <= 0 ? 'The lights on across the whole picture' : v >= 100 ? 'Night across the whole picture' : `Night across ${v}% of the picture, the lights on across ${100 - v}%`);
      }
    }

    // the handle is ready once the divider is over the print (its arrows and the two names show; a ring, once)
    const isReady = reduced || grabbed || (X <= G.picL + G.picW + 12 && pr >= C.GRAB - 0.02);
    if (isReady !== ready) {
      ready = isReady; sec.classList.toggle('fxc-ready', ready);
      if (ready && !helloDone && !reduced) { helloDone = true; sec.classList.add('fxc-hello'); setTimeout(() => sec.classList.remove('fxc-hello'), 3600); }
    }

    // the pin on the handle turns a little as it travels, and settles facing you
    if (!reduced) {
      const vel = (X - lastX) / dt;
      ang = lerp(ang, clamp(vel * 0.05, -60, 60), Math.min(1, dt * 9));
      const f = clamp(Math.round(ang / 30), -2, 2) + 2;
      tf(pinImg, `translate3d(${-f * 26}px,0,0)`);
    }
    lastX = X;

    // the tiles: they float on the night and light up one after another (app after app), each leaving its dot
    mx = lerp(mx, pmx, Math.min(1, dt * 3)); my = lerp(my, pmy, Math.min(1, dt * 3));
    const newest = reduced ? -1 : Math.floor((p - C.L0) / C.LSTEP);
    tiles.forEach((tl, k) => {
      const on = reduced || (!tl.soft && p >= C.L0 + tl.order * C.LSTEP);
      if (!tl.soft && tl.on !== on) { tl.on = on; tl.el.classList.toggle('is-lit', on); }
      const bob = reduced ? 0 : Math.sin(t * (0.9 + tl.d * 0.25) + k * 1.7) * 5 * (0.5 + tl.d * 0.5);
      const ox = reduced || flow ? 0 : mx * 16 * tl.d, oy = reduced || flow ? 0 : my * 10 * tl.d;
      const pop = !tl.soft && tl.order === newest ? 1.07 : 1;
      tf(tl.el, `translate3d(${(tl.x - tl.s / 2 + ox).toFixed(1)}px,${(tl.y - tl.s / 2 + oy + bob).toFixed(1)}px,0) rotate(${tl.r}deg) scale(${pop})`);
    });

    // the tiles come in with the night (the page's ground turns to it as the beat's top comes up: home-story.js's
    // paintGround, the same curve), so they never float on the paper before it
    const vh = innerHeight, topVP = b.top - scrollTop();
    const inE = reduced ? 1 : smooth(clamp((vh * 0.62 - topVP) / (vh * 0.42)));
    const op = inE.toFixed(3);
    if (tilesBox._op !== op) { tilesBox._op = op; tilesBox.style.opacity = op; }
    // as the stage lets go (desktops), the foot of its two papers melts into the page, so the night lifts away softly
    const over = flow ? 0 : scrollTop() - (b.top + b.height - vh);
    const fade = over > 0 ? Math.min(over, vh * 0.42) : 0;
    setv(sec, '--fxc-fade', `${fade.toFixed(0)}px`);
    if ((fade > 0) !== !!sec._out) { sec._out = fade > 0; sec.classList.toggle('is-out', fade > 0); }

    // the night paper is painted only once the page's ground has gone to the lit colour (until then the ground is it)
    // (desktops: only from just before the ground turns, p 0.9, and while the stage lets go; until then the ground is
    // the night, and a full-screen paper less to composite every frame)
    const wantDark = flow ? G.bandDoc - scrollTop() < 140 : reduced || pr > 1 || (pr >= 0 && p > CLOCK.desk.REST);
    if (wantDark !== dark_) { dark_ = wantDark; sec.classList.toggle('is-dark', wantDark); }

    // the story bar's names over the split page (desktops, where the bar has no paper of its own): while the stage is
    // pinned under it the bar is drawn as a difference of near-white, so every letter is ivory over the night and
    // near-ink over the light, cut exactly at the divider (the bar's pin stands on the night side all that time; once the
    // stage lets go, the paper under the bar is the page's lit ground and the bar takes its own ink again)
    const diff = !flow && pr >= 0 && pr <= 1;
    if (bar && diff !== bar._fxc) { bar._fxc = diff; bar.classList.toggle('fxc-diff', diff); }

    // the night film plays while the night holds more than the resting quarter of the picture (where he sits, the only
    // thing in it that moves); at rest, and while the light has the whole picture, it holds its frame. The light's film
    // plays while any of the picture is lit (at rest he sits in the light, nodding)
    if (!reduced) {
      const on = b.visible && !document.hidden && !window.VZ?.fxBeats?.holds(b);   // (fx-beats: the card is over the print)
      run(video, on && X > G.picL + G.picW * (REST_AT + 0.06));
      run(litV, on && X < G.picL + G.picW - 4);
    }
  }

  window.VZ = window.VZ || {};
  window.VZ.fxCompare = {
    layout: (b, isFlow) => layout(b, isFlow),
    draw,
    // a screen and a half before the beat: the night film starts to load
    near(d) {
      if (reduced || d >= innerHeight * 1.6) return;
      for (const v of [video, litV]) if (!v.src && v.dataset.src) { v.preload = 'auto'; v.src = enc(v, v.dataset.src); }
    },
    hide() { if (!video.paused) video.pause(); if (!litV.paused) litV.pause(); },
    // the beat's ground (home-story.js paints the page's .ground with it): the night while the night is the page's;
    // the lit wall once the night is painted by this beat's own paper (desktops: from the end of the hold, so the page
    // the stage lets go of is lit; phones: as the band goes up under the bar)
    colour(b, p, isFlow) {
      if (isFlow) {
        if (!G.ok) return NIGHT;
        const top = G.bandDoc - scrollTop();
        return mixc(NIGHT, LIT, smooth(clamp((64 - top) / 60)));
      }
      // (reduced motion, desktops: the story stands at its end, its night painted from the start)
      if (reduced) return LIT;
      return b.pRaw >= 0 && p > CLOCK.desk.REST + 0.04 ? LIT : NIGHT;
    },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!video.paused) video.pause(); if (!litV.paused) litV.pause(); } });
}
