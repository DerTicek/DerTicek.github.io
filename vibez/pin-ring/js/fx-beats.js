// VIBEZ · Paper Studio · home · fx-beats: ONE card travels the six problems (8 Dec 2026).
//
// Adrian: "in these sections each one has a card with a video: 01 Time / Speed, 02 Clarity, 03 Certainty,
// 04 Connection, 05 Loyalty, 06 Cashback. please make it seem like we're reusing the same card and maybe have it
// reconstructed or something cool into the next ones as you scroll like the first facebook effect add cool transitions".
// The reference (fx-ref/reel.mp4, effect 1): one object stays on the screen while the sections change round it, comes
// apart and is put back together as the next thing. So the six prints are one card: as a beat lets go, its print stays
// on the screen while the page goes on under it, crosses to where the next beat's print stands (the prints alternate
// sides), and on the way its picture is rebuilt into the next film; it settles in the next print's place as that beat's
// stage arrives under it, and the beat's own story plays as before.
//
// The rebuild (?fxbeat=a, the default): a split-flap board. The picture is cut into rows; each row's upper half is a
// flap hinged at the row's middle that falls toward you, its back carrying the next picture's lower half: row after row,
// top to bottom, the way the brass flip clock over the venue's door goes from 19:00 to 19:30 in the film (03 Certainty),
// and the board at a gate. The card lifts off the paper as it goes (its shadow softens and falls behind), banks a little
// into its turn, and lands.
// ?fxbeat=b: the card turns over on the way, like a card from the Pin Ring's deck: its back (js/backs.js, the next
// film's world, the pin foil-stamped in its medallion, the next beat's name and number) faces you mid-flight, and it
// comes face up as the next film.
// ?fxbeat=off: the page as it was. Reduced motion: off.
//
// Desktops (the beats hold, sticky): the card rides in a fixed layer laid inside the ARRIVING beat's set, under that
// set's things (the rope, the tags) and over its print; the leaving beat's stage is drawn over the arriving one
// (css: html.fxb-on), so the leaving beat's things (the postcards, the ticket, the towers) stay in front of the card as
// their page goes up past it. Its path is solved at layout time so it never crosses the copy of either beat (the leaving
// copy goes up, the arriving copy comes up from below; between them the card waits in the gutter, turning to fit it if it
// must). It reaches the next print's place a little before that stage is pinned (S1); from there the real print is shown
// and held on the screen until its stage pins, so its film can start (a story-bar jump lands 76 px short of the pin).
// Phones and tablets in portrait (the beats run in the flow): the card cannot cross the copy, which is the column's whole
// width, so it travels down the stack the way the page does: the next print comes up from the bottom of the screen still
// showing the film you just left, lifted off its paper, and is rebuilt (or turned over) into its own film as it rises to
// the middle, where it lands and its film starts. Scrolling back up plays all of it backwards: everything is a function
// of the scroll.
//
// Films: the card's two pictures are taken off the two prints as the card takes over (the film on show: a video frame,
// or fx-depth's 3D picture of it where the browser can read it back, or the poster), so the card decodes nothing in
// flight; both prints' films are held (home-story.js, fx-compare.js ask holds(b)) until the card has landed.
// fx-depth (js/fx-depth.js, not changed): the print the card lands on had its video taken out of the layout while the
// card flew (display: none), so fx-depth's depth on it is at zero when it is shown again (the card's picture is the plain
// poster: no step), and it eases in as before; the print the card leaves keeps its depth state while hidden.
// fx-cashback: while the card is over the Cashback print, the echo behind the print is drawn from the card (echo()).

import DEPTH from './fx-depth-data.js';
import { paintBack } from './backs.js';
import { scrollTop } from './phone-gate.js';

const Q = new URLSearchParams(location.search);
const MODE = ({ a: 'a', b: 'b', off: 'off' })[(Q.get('fxbeat') || 'a').toLowerCase()] || 'a';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = document.documentElement;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const inOut3 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const DEG = Math.PI / 180;

// the clock of a hand-over (s: 0 as the leaving stage lets go, 1 as the arriving one is pinned)
const S1 = 0.86;            // the card has landed: the real print is shown, held on the screen until its stage pins
const ROWS = { desk: 8, flow: 7 };
const LIFT = { scale: 0.035, y: 14 };
// fx-depth's own numbers (js/fx-depth.js): what its 3D picture is zoomed by when its depth is fully in
const FXD = { AMP: 0.055, BEHIND: 0.12, COVER: 0.45 };
const depthZoom = (id) => {
  const d = DEPTH[id]; if (!d) return 1;
  const pv = Math.max(0.05, d.pivot - FXD.BEHIND);
  return 1 - 2 * FXD.AMP * Math.max(pv, 1 - pv) * FXD.COVER;
};
// each beat's film card id (for the depth zoom) and its back (?fxbeat=b: js/backs.js looks; cashback's is the ticket's
// guilloche, a banknote's security print)
const CARD = { time: null, clarity: 'favourites', certainty: 'venues', connection: 'friends', loyalty: 'points', cashback: 'spend' };
const BACK = { time: 'flight', clarity: 'favourites', certainty: 'venues', connection: 'friends', loyalty: 'points', cashback: 'ticket' };

const stats = { mode: MODE, frames: 0, ms: 0, msMax: 0, takes: 0, phase: '', s: 0, h: -1 };

if (!reduced && MODE !== 'off' && !Q.has('embed') && CSS.supports('transform-style', 'preserve-3d')) start();

function start() {
  R.classList.add('fxb-on', `fxb-${MODE}`);
  const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');
  const fxdPath = () => window.__fxd?.path || '';

  // ------------------------------------------------------------------------------------------------ the beats
  let beats = [], flow = flowQ.matches, vw = innerWidth, vh = innerHeight, laid = false, measureKey = '';
  const beatOf = (b) => {
    if (b._fx) return b._fx;
    const plate = b.set.querySelector('.print-plate');
    const video = b.id === 'time' ? b.set.querySelector('.pv-b') : plate.querySelector('video');
    b._fx = { b, plate, video, id: b.id, card: CARD[b.id], copyEls: copyEls(b), hidden: false, dark: false, shift: '' };
    return b._fx;
  };
  function copyEls(b) {
    const box = b.id === 'time' ? b.el.querySelector('.fxc-ans') : b.el.querySelector('.beat-copy');
    return box ? [...box.querySelectorAll(':scope > .beat-name, :scope > .chat, :scope > .beat-h, :scope > .beat-facts, :scope > .beat-next, :scope > .beat-risk')] : [];
  }
  // where the copy's ink is (the headline's words are wrapped and may be risen or not: their outer spans hold still)
  function inkRect(e) {
    const r = e.getBoundingClientRect();
    if (e.classList.contains('beat-facts')) return r;
    let L = Infinity, Rr = -Infinity;
    const parts = e.classList.contains('chat') ? e.querySelectorAll('.bubble, .peg') : e.querySelectorAll('.w');
    if (parts.length) parts.forEach((p) => { const q = p.getBoundingClientRect(); if (q.width) { L = Math.min(L, q.left); Rr = Math.max(Rr, q.right); } });
    else { const rg = document.createRange(); rg.selectNodeContents(e); const q = rg.getBoundingClientRect(); if (q.width) { L = q.left; Rr = q.right; } }
    if (!(Rr > L)) return r;
    return { left: Math.max(r.left - 60, L), right: Math.min(r.right + 60, Rr), top: r.top, bottom: r.bottom };
  }

  // ------------------------------------------------------------------------------------------------ the card
  // One card, re-made at each layout (its size is the prints'). Desktop: inside a fixed layer (the screen); phones: in a
  // layer laid on the arriving print's set (the page). It is the print's own look (ivory edge, corners, shadows), so
  // at rest it is the print to the pixel.
  const layer = el('div', 'fxb'); layer.setAttribute('aria-hidden', 'true');
  const shade = el('div', 'fxb-shade'); shade.innerHTML = '<span class="cast"></span><span class="contact"></span>';
  const lift = el('div', 'fxb-lift');
  const cardEl = el('div', 'fxb-card');
  const printEl = el('div', 'fxb-print');
  cardEl.append(printEl);
  layer.append(shade, lift, cardEl);
  let C = null;   // the card's parts and geometry

  function buildCard(W, H, look) {
    printEl.innerHTML = '';
    const dpr = Math.min(2, devicePixelRatio || 1);
    const pad = look.pad, iw = W - 2 * pad, ih = H - 2 * pad;
    Object.assign(cardEl.style, { width: `${W}px`, height: `${H}px` });
    Object.assign(shade.style, { width: `${W}px`, height: `${H}px` });
    Object.assign(lift.style, { width: `${W}px`, height: `${H}px`, borderRadius: look.rOut });
    Object.assign(printEl.style, { borderRadius: look.rOut });
    const cv = (w, h, x, y, cls = '') => {
      const c = el('canvas', cls); c.width = Math.max(2, Math.round(w * dpr)); c.height = Math.max(2, Math.round(h * dpr));
      Object.assign(c.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      return c;
    };
    const card = { W, H, pad, iw, ih, dpr, look, kind: MODE, key: '' };
    if (MODE === 'a') {
      const N = flow ? ROWS.flow : ROWS.desk, rh = ih / N;
      card.N = N; card.rh = rh;
      // the two pictures whole (at rest) and the board between them (each row: the next picture above its hinge, the
      // last one below), the flaps over it
      card.picA = cv(iw, ih, pad, pad, 'fxb-pic'); card.picB = cv(iw, ih, pad, pad, 'fxb-pic');
      card.mix = cv(iw, ih, pad, pad, 'fxb-pic');
      [card.picA, card.picB, card.mix].forEach((c) => { c.style.borderRadius = look.rIn; });
      printEl.append(card.mix);
      card.flaps = [];
      for (let i = 0; i < N; i++) {
        const y = pad + i * rh, h2 = rh / 2;
        const low = el('i', 'fxb-low'); Object.assign(low.style, { left: `${pad}px`, top: `${y + h2}px`, width: `${iw}px`, height: `${h2}px` });
        if (i === N - 1) low.style.borderRadius = `0 0 ${look.rIn} ${look.rIn}`;
        const f = el('div', 'fxb-flap'); Object.assign(f.style, { left: `${pad}px`, top: `${y}px`, width: `${iw}px`, height: `${h2}px` });
        const fr = el('div', 'fxb-face'), bk = el('div', 'fxb-face fxb-back');
        const frc = cv(iw, h2, 0, 0), bkc = cv(iw, h2, 0, 0);
        if (i === 0) frc.style.borderRadius = `${look.rIn} ${look.rIn} 0 0`;
        if (i === N - 1) bkc.style.borderRadius = `${look.rIn} ${look.rIn} 0 0`;   // (the back is upside down in the flap: its top is the card's foot)
        const frs = el('i', 'fxb-dim'), bks = el('i', 'fxb-dim');
        fr.append(frc, frs); bk.append(bkc, bks); f.append(fr, bk);
        printEl.append(low, f);
        card.flaps.push({ f, frc, bkc, frs, bks, low, th: -1 });
      }
      card.seams = el('i', 'fxb-seams');
      Object.assign(card.seams.style, { left: `${pad}px`, top: `${pad}px`, width: `${iw}px`, height: `${ih}px`, borderRadius: look.rIn,
        backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${(rh / 2 - 0.6).toFixed(2)}px, rgba(20, 16, 10, .34) ${(rh / 2 - 0.6).toFixed(2)}px ${(rh / 2 + 0.6).toFixed(2)}px, transparent ${(rh / 2 + 0.6).toFixed(2)}px ${rh.toFixed(2)}px)` });
      printEl.append(card.seams, card.picA, card.picB);
    } else {
      // b: a card with two faces; its front shows the last picture until it is face down, then the next
      const front = el('div', 'fxb-side'), back = el('div', 'fxb-side fxb-rear');
      card.picA = cv(iw, ih, pad, pad, 'fxb-pic'); card.picB = cv(iw, ih, pad, pad, 'fxb-pic');
      [card.picA, card.picB].forEach((c) => { c.style.borderRadius = look.rIn; });
      card.frontDim = el('i', 'fxb-dim');
      front.append(card.picA, card.picB, card.frontDim);
      card.art = el('canvas', 'fxb-art'); card.art.width = 468; card.art.height = 832;
      card.backDim = el('i', 'fxb-dim');
      back.append(card.art, card.backDim);
      Object.assign(front.style, { borderRadius: look.rOut }); Object.assign(back.style, { borderRadius: look.rOut });
      printEl.append(front, back);
      card.front = front; card.back = back;
    }
    C = card;
  }

  // ------------------------------------------------------------------------------------------------ the pictures
  // what a print shows now, as something to draw from: fx-depth's 3D picture where it can be read back (Chromium: its
  // canvas is a bitmap renderer; Safari's are WebGL and read back empty), else the video's frame (zoomed as fx-depth
  // zooms it, if its depth is in), else its poster
  const posters = new Map();   // url -> { img, ok, p }
  function poster(url) {
    let p = posters.get(url);
    if (p) return p;
    const img = new Image(); img.decoding = 'async'; img.src = url;
    p = { img, ok: false };
    p.p = (img.decode ? img.decode() : new Promise((r, j) => { img.onload = r; img.onerror = j; })).then(() => { p.ok = true; }).catch(() => {});
    posters.set(url, p);
    return p;
  }
  // (Chromium draws a video's frame into a canvas without the BT.709 -> sRGB transfer its compositor applies on screen:
  // 5-8 levels darker in the mid-tones, measured 8 Dec, headless and headed. A frame taken off a video is put through
  // that transfer, so the card is the picture that was on screen. WebKit's canvas already matches its screen.)
  const CHROMIUM = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));   // (Chrome, Edge, Android; not iOS)
  // (done on the GPU: a small WebGL2 pass, made the first time it is needed; reading the frame back on the CPU cost a
  // 47 ms frame as the card took over)
  let GLX = null;
  function glx() {
    if (GLX !== null) return GLX;
    GLX = false;
    try {
      const c = el('canvas'), gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
      if (!gl) return GLX;
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
out vec2 u; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); u = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D t; in vec2 u; out vec4 o;
vec3 lin(vec3 v) { return mix(v / 4.5, pow((v + 0.099) / 1.099, vec3(1.0 / 0.45)), step(0.081, v)); }
vec3 srgb(vec3 l) { return mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); }
void main() { o = vec4(srgb(lin(texture(t, u).rgb)), 1.0); }`));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return GLX;
      gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      GLX = { c, gl };
    } catch (e) { GLX = false; }
    return GLX;
  }
  // (made while the page is idle, and drawn once, so its pipeline is built before a card needs it)
  if (CHROMIUM) (window.requestIdleCallback || ((f) => setTimeout(f, 800)))(() => {
    const X = glx(); if (!X) return;
    const t = el('canvas'); t.width = t.height = 2; t.getContext('2d').fillRect(0, 0, 2, 2);
    try { X.gl.texImage2D(X.gl.TEXTURE_2D, 0, X.gl.RGBA, X.gl.RGBA, X.gl.UNSIGNED_BYTE, t); X.gl.drawArrays(X.gl.TRIANGLES, 0, 3); const g = el('canvas'); g.width = g.height = 2; g.getContext('2d').drawImage(X.c, 0, 0); } catch (e) { /* */ }
  }, { timeout: 3000 });
  function frameOf(v, zoom) {
    const t0 = performance.now();
    const w = v.videoWidth, h = v.videoHeight;
    const c = el('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const X = CHROMIUM && glx();
    if (X) {
      try {
        const gl = X.gl;
        if (X.c.width !== w || X.c.height !== h) { X.c.width = w; X.c.height = h; }
        gl.viewport(0, 0, w, h);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        g.drawImage(X.c, 0, 0);
        stats.grabMs = performance.now() - t0;
        return { src: c, w, h, zoom };
      } catch (e) { /* (as it is) */ }
    }
    g.drawImage(v, 0, 0, w, h);
    return { src: c, w, h, zoom };
  }
  function picOf(fb, live) {
    const v = fb.video;
    if (!v) return null;
    const fxd = v.parentElement?.querySelector('canvas.fxd');
    const fxdOn = !!(fxd && fxd.style.visibility === 'visible' && fxd.width > 2 && live);
    if (fxdOn && /^shared/.test(fxdPath())) {
      const c = el('canvas'); c.width = fxd.width; c.height = fxd.height;
      try { c.getContext('2d').drawImage(fxd, 0, 0); return { src: c, w: c.width, h: c.height, fit: 'fill', zoom: 1 }; } catch (e) { /* (fall through) */ }
    }
    const fresh = !v.played?.length && v.currentTime < 0.04;
    if (v.readyState >= 2 && v.videoWidth && !fresh) return frameOf(v, fxdOn ? depthZoom(fb.card) : 1);
    const url = v.getAttribute('poster');
    if (!url) return null;
    const p = poster(url);
    if (p.ok) return { src: p.img, w: p.img.naturalWidth, h: p.img.naturalHeight, zoom: 1 };
    return { pending: p.p, src: null };
  }
  // draw part of a picture (fractions fy0..fy1 of its height, the whole width) into a canvas (object-fit: cover)
  function drawPart(ctx, pic, fy0, fy1, flip = false) {
    const c = ctx.canvas, W = c.width, H = c.height;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (!pic || !pic.src) { ctx.fillStyle = '#E6DFD0'; ctx.fillRect(0, 0, W, H); ctx.restore(); return; }
    const boxA = C.iw / C.ih;
    let sx = 0, sy = 0, sw = pic.w, sh = pic.h;
    if (pic.fit !== 'fill') {
      const A = pic.w / pic.h;
      if (A > boxA) { sw = pic.h * boxA; sx = (pic.w - sw) / 2; } else { sh = pic.w / boxA; sy = (pic.h - sh) / 2; }
      const z = pic.zoom || 1;
      if (z !== 1) { sx += sw * (1 - z) / 2; sy += sh * (1 - z) / 2; sw *= z; sh *= z; }
    }
    const y0 = sy + sh * fy0, h0 = sh * (fy1 - fy0);
    if (flip) { ctx.translate(0, H); ctx.scale(1, -1); }
    try { ctx.drawImage(pic.src, sx, y0, sw, h0, 0, 0, W, H); } catch (e) { ctx.fillStyle = '#E6DFD0'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  // the card's two pictures, a (the upper beat's print) and b (the lower's)
  let picA = null, picB = null, faceKey = '';
  function paintFaces() {
    if (!C) return;
    const g = (c) => c.getContext('2d');
    drawPart(g(C.picA), picA, 0, 1);
    drawPart(g(C.picB), picB, 0, 1);
    // (a: the board's rows are copied from the two pictures a few a frame, all at once if the flaps are wanted sooner)
    if (C.kind === 'a') C.todo = C.N;
    else {
      // (b: the next beat's back, painted at idle beforehand: js/backs.js takes tens of ms)
      const bk = curH?.b;
      if (bk && C.artKey !== bk.id) { C.artKey = bk.id; C.art.getContext('2d').drawImage(backArt(bk), 0, 0, C.art.width, C.art.height); }
    }
    echoKey = '';
  }
  function paintRows(n) {
    if (!C || C.kind !== 'a' || !(C.todo > 0)) return;
    const N = C.N, mx = C.mix.getContext('2d'), Wc = C.mix.width, Hc = C.mix.height;
    while (C.todo > 0 && n-- > 0) {
      const i = N - C.todo--;
      const a0 = Math.round((i / N) * Hc), am = Math.round(((i + 0.5) / N) * Hc), a1 = Math.round(((i + 1) / N) * Hc);
      // the board: the next picture above the hinge, the last one below
      mx.clearRect(0, a0, Wc, a1 - a0);
      mx.drawImage(C.picB, 0, a0, Wc, am - a0, 0, a0, Wc, am - a0);
      mx.drawImage(C.picA, 0, am, Wc, a1 - am, 0, am, Wc, a1 - am);
      // the flap: the last picture's upper half on its face, the next one's lower half (upside down) on its back
      const f = C.flaps[i], fw = f.frc.width, fh = f.frc.height;
      const fg = f.frc.getContext('2d'); fg.clearRect(0, 0, fw, fh); fg.drawImage(C.picA, 0, a0, Wc, am - a0, 0, 0, fw, fh);
      const bg = f.bkc.getContext('2d'); bg.save(); bg.clearRect(0, 0, fw, fh); bg.translate(0, fh); bg.scale(1, -1); bg.drawImage(C.picB, 0, am, Wc, a1 - am, 0, 0, fw, fh); bg.restore();
    }
  }
  const backs = new Map();
  function backArt(bk) {
    let c = backs.get(bk.id);
    if (!c) {
      const ix = beats.indexOf(bk);
      c = paintBack(BACK[bk.id] || 'flight', ix, beats.length, bk.el.querySelector('.bn-t')?.textContent || '', (bk.h?.textContent || '').replace(/^VIBEZ:\s*/, '').trim());
      backs.set(bk.id, c);
    }
    return c;
  }
  function prepaintBacks() {
    if (MODE !== 'b') return;
    const todo = beats.slice(1).filter((b) => !backs.has(b.id));
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const step = () => { const b = todo.shift(); if (!b) return; backArt(b); idle(step, { timeout: 2000 }); };
    idle(step, { timeout: 2000 });
  }
  function takeFaces(fa, fb, liveA, liveB) {
    const t0 = performance.now();
    picA = picOf(fa, liveA); picB = picOf(fb, liveB);
    stats.takes++;
    const pend = [picA, picB].filter((p) => p && p.pending);
    const tok = (faceKey = `${fa.id}|${fb.id}|${stats.takes}`);
    paintFaces();
    stats.takeMs = Math.max(stats.takeMs || 0, performance.now() - t0);
    if (pend.length) Promise.all(pend.map((p) => p.pending)).then(() => {
      if (faceKey !== tok) return;
      if (picA?.pending) picA = picOf(fa, false);
      if (picB?.pending) picB = picOf(fb, false);
      paintFaces(); C && (C.th = null); dirty = true; update(true);
    });
  }

  // ------------------------------------------------------------------------------------------------ the card's pose
  // a: the board's rows fall one after another as r goes 0..1. b: the card's turn (deg) is in the pose.
  function setBoard(r, shown) {
    if (C.kind !== 'a') return;
    const N = C.N, span = 0.42, step = (1 - span) / (N - 1);
    const rest = r <= 0 ? 'a' : r >= 1 ? 'b' : 'mix';
    if (rest === 'mix' && C.todo > 0) paintRows(C.N);
    if (C.rest !== rest) {
      C.rest = rest;
      // ('' inherits: hidden with the layer. An explicit 'visible' would show through a hidden layer)
      C.picA.style.visibility = rest === 'a' ? '' : 'hidden';
      C.picB.style.visibility = rest === 'b' ? '' : 'hidden';
      const on = rest === 'mix' ? '' : 'hidden';
      C.mix.style.visibility = on; C.seams.style.visibility = on;
      C.flaps.forEach((f) => { f.f.style.visibility = on; f.low.style.visibility = on; });
    }
    if (rest !== 'mix') return;
    C.seams.style.opacity = (Math.sin(Math.PI * r) ** 0.5).toFixed(3);
    for (let i = 0; i < N; i++) {
      const f = C.flaps[i];
      const k = clamp((r - i * step) / span), th = Math.round(180 * inOut3(k) * 10) / 10;
      if (th === f.th) continue;
      f.th = th;
      // the flap falls toward you about its hinge (the row's middle); 1 px in front of the board
      f.f.style.transform = `translateZ(1px) rotateX(${(-th).toFixed(1)}deg)`;
      const s = Math.sin(th * DEG);
      f.frs.style.opacity = th < 90 ? (0.34 * s).toFixed(3) : '0';
      f.bks.style.opacity = th > 90 ? (0.2 * s).toFixed(3) : '0';
      f.low.style.opacity = th > 90 ? (0.26 * s).toFixed(3) : th > 0 ? (0.1 * s).toFixed(3) : '0';
    }
  }
  function setTurn(deg) {
    if (C.kind !== 'b') return;
    const d = ((deg % 360) + 360) % 360;
    const showB = Math.abs(deg) >= 180;
    if (C.showB !== showB) { C.showB = showB; C.picA.style.visibility = showB ? 'hidden' : ''; C.picB.style.visibility = showB ? '' : 'hidden'; }
    const c = Math.cos(d * DEG);
    C.frontDim.style.opacity = (0.36 * (1 - Math.abs(c))).toFixed(3);
    C.backDim.style.opacity = (0.36 * (1 - Math.abs(c))).toFixed(3);
  }

  // ------------------------------------------------------------------------------------------------ desktop: layout
  // H[k]: the hand-over from beat k to k+1: where each print stands when its stage is pinned (screen px), each beat's
  // copy (relative to its stage), the scroll range, and the path solved to keep clear of the copy
  let H = [];
  function deskLayout() {
    H = [];
    const fx = beats.map(beatOf);
    // (measured where they rest: no shift, no hold)
    fx.forEach((f) => { if (f.shift) { f.plate.style.transform = ''; f.shift = ''; } });
    const geo = fx.map((f) => {
      const st = f.b.stage, sr = st.getBoundingClientRect(), pr = f.b.set.getBoundingClientRect();
      const copy = f.copyEls.map(inkRect).filter((r) => r.right > r.left && r.bottom > r.top)
        .map((r) => ({ l: r.left, r: r.right, t: r.top - sr.top, b: r.bottom - sr.top }));
      const cs = getComputedStyle(f.plate.querySelector('.print') || f.plate);
      const vs = getComputedStyle(f.plate.querySelector('video') || f.plate);
      const sh = getComputedStyle(f.b.set).getPropertyValue('--sh').trim() || '96, 76, 56';
      return { P: { x: pr.left, y: pr.top - sr.top, w: pr.width, h: pr.height }, copy, stageH: st.offsetHeight,
        look: { pad: parseFloat(cs.paddingTop) || 4, rOut: cs.borderTopLeftRadius, rIn: vs.borderTopLeftRadius }, sh: sh.split(',').map(Number) };
    });
    for (let k = 0; k < fx.length - 1; k++) {
      const a = fx[k], b = fx[k + 1], ga = geo[k], gb = geo[k + 1];
      const y0 = a.b.top + a.b.height - ga.stageH, y1 = b.b.top, D = y1 - y0;
      if (!(D > 50)) continue;
      const h = { k, a, b, ga, gb, y0, y1, D, dir: Math.sign(gb.P.x - ga.P.x) || -1 };
      h.path = solve(h);
      H.push(h);
    }
    const g0 = geo[1] || geo[0];
    if (g0) buildCard(g0.P.w, g0.P.h, g0.look);
  }
  // The path, solved once per layout on a grid of the flight (0..S1, NS steps). The leaving beat's copy goes up through
  // one column and the arriving beat's comes up through the other, so for a stretch both columns are beside the card at
  // once and it must pass between them, in the gutter, which is narrower than a print (1440 x 900: 283 px for 334). So:
  //   1. at each step, the gutter between the copy lines level with the card's outline on the screen (20 px clear of
  //      every line);
  //   2. where the gutter is narrower than the card, the card turns side-on just enough to fit it, for as long as it must
  //      (a: it banks, rotateY; b: its turn over passes edge-on there, 270 deg, slowly);
  //   3. its x: an eased curve from one print's place to the other's, clamped into the corridor and smoothed inside it.
  // The bank, the sway and the lift are on the same clock, so the card moves as one thing; scrolling back is the same.
  const NS = 200, M = 20;
  const liftAt = (s) => smooth(clamp(s / 0.13)) * smooth(clamp((S1 - s) / 0.12));
  // the card's outline on the screen at a pose: its corners through the layer's perspective (css/fx-beats.css, 1700 px
  // about the screen's middle). A banked card's near edge stands taller than the card (at 55 deg, 9 % taller), so the
  // corridor is found with this, not with the card's flat size. (The transform is drawDesk's: rotateZ, rotateY, scale.)
  const PERSP = 1700;
  function outline(cx, cy, w, hgt, sc, ry, rz) {
    const ox = vw / 2, oy = vh / 2, cr = Math.cos(ry * DEG), sr = Math.sin(ry * DEG), cz = Math.cos(rz * DEG), sz = Math.sin(rz * DEG);
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (let c = 0; c < 4; c++) {
      const px = (c & 1 ? 0.5 : -0.5) * w * sc, py = (c & 2 ? 0.5 : -0.5) * hgt * sc;
      const x1 = px * cr, z1 = -px * sr, x2 = x1 * cz - py * sz, y2 = x1 * sz + py * cz, k = PERSP / (PERSP - z1);
      const X = ox + (cx + x2 - ox) * k, Y = oy + (cy + y2 - oy) * k;
      if (X < l) l = X; if (X > r) r = X; if (Y < t) t = Y; if (Y > b) b = Y;
    }
    return { l, r, t, b };
  }
  function solve(h) {
    const A = h.ga.P, B = h.gb.P, W = Math.max(A.w, B.w), Hc = Math.max(A.h, B.h);
    const xA = A.x + A.w / 2, xB = B.x + B.w / 2, yA = A.y + A.h / 2, yB = B.y + B.h / 2, dir = h.dir;
    const mid = vw / 2, N1 = NS + 1;
    const S = new Float32Array(N1), Ls = new Float32Array(N1), sc = new Float32Array(N1);
    const sA = 0.05, uOf = (s) => clamp((s - sA) / (S1 - 0.02 - sA));
    for (let i = 0; i <= NS; i++) { S[i] = (i / NS) * S1; Ls[i] = liftAt(S[i]); sc[i] = 1 + LIFT.scale * Ls[i]; }
    const x = new Float32Array(N1), ry = new Float32Array(N1), wf = new Float32Array(N1).fill(1);
    const lo = new Float32Array(N1), hi = new Float32Array(N1), need = new Float32Array(N1);
    const cLo = new Float32Array(N1), cHi = new Float32Array(N1);
    for (let i = 0; i <= NS; i++) x[i] = lerp(xA, xB, smoother(uOf(S[i])));
    // the pose at step i as poseAt() draws it (its height follows its x; its sway eases off as it banks)
    const outlineAt = (i, cx = x[i]) => {
      const g = clamp((cx - xA) / ((xB - xA) || 1)), cy = lerp(yA, yB, g) - LIFT.y * Ls[i];
      const rz = -dir * 2.2 * Math.sin(Math.PI * uOf(S[i])) * (1 - 0.6 * (1 - wf[i]));
      return outline(cx, cy, W, Hc, sc[i], ry[i], rz);
    };
    const lines = [[h.ga.copy, -1], [h.gb.copy, 1]];
    const offOf = (side, s) => (side < 0 ? -s * h.D : (1 - s) * h.D);
    let n0 = -1, n1 = -1, wmin = 1;
    // (solved again with the last pass's pose until it settles: how far it must bank depends on the corridor, and the
    // corridor on how tall its banked outline stands)
    for (let pass = 0; pass < 4; pass++) {
      // 1. at each step, the gutter between the copy lines level with the card's outline (M px clear of every line)
      for (let i = 0; i <= NS; i++) {
        const e = outlineAt(i);
        let l = -1e6, r = 1e6;
        lines.forEach(([cs, side]) => { const off = offOf(side, S[i]); cs.forEach((c) => {
          if (c.b + off + M <= e.t || c.t + off - M >= e.b) return;
          if ((c.l + c.r) / 2 < mid) l = Math.max(l, c.r + M); else r = Math.min(r, c.l - M);
        }); });
        lo[i] = l; hi[i] = r;
      }
      // 2. the narrowing it needs, step by step, and the stretch where it needs any
      n0 = -1; n1 = -1; wmin = 1;
      for (let i = 0; i <= NS; i++) {
        need[i] = lo[i] > -1e5 && hi[i] < 1e5 ? clamp((hi[i] - lo[i]) / (W * sc[i]), 0.02, 1) : 1;
        if (need[i] < 0.999) { if (n0 < 0) n0 = i; n1 = i; wmin = Math.min(wmin, need[i]); }
      }
      const RAMP = Math.round(0.07 * NS / S1);
      const plate = (i) => (n0 < 0 ? 0 : i < n0 ? smooth(clamp(1 - (n0 - i) / RAMP)) : i > n1 ? smooth(clamp(1 - (i - n1) / RAMP)) : 1);
      if (MODE === 'a') {
        const phiN = Math.acos(clamp(wmin * 0.97, 0.05, 1)) / DEG;
        for (let i = 0; i <= NS; i++) {
          const base = 9 * Math.sin(Math.PI * uOf(S[i]));
          const deg = Math.max(base, phiN * plate(i));
          ry[i] = dir * deg; wf[i] = Math.cos(deg * DEG);
        }
      } else {
        // b: the turn, keyed: face up at the start; face down (its back to you, full width) early, while there is room
        // beside it; edge-on (270) through the narrow stretch, slowly; face up (360) a little before it lands
        const d = n0 < 0 ? 0 : 0.92 * Math.asin(clamp(wmin, 0, 1)) / DEG;
        let K;
        if (n0 < 0) K = [[0.05, 0], [0.4, 180], [0.78, 360]];
        else {
          const a0 = S[n0], a1 = S[n1], back = clamp(a0 - 0.2, 0.2, a0 - 0.08), end = Math.min(S1 - 0.04, a1 + 0.2);
          K = [[Math.min(0.05, back - 0.12), 0], [back, 180], [a0, 270 - d], [a1, 270 + d], [end, 360]];
        }
        for (let i = 0; i <= NS; i++) {
          const deg = keyed(K, S[i]);
          ry[i] = dir * deg; wf[i] = Math.max(0.03, Math.abs(Math.cos(deg * DEG)));
        }
      }
      // 3. x: eased, clamped into the corridor, smoothed inside it (the ends fixed: it leaves and lands at rest). The
      // card's two sides are taken from its outline at this bank (the near side reaches further than the far side).
      for (let i = 0; i <= NS; i++) {
        const e = outlineAt(i);
        cLo[i] = lo[i] + (x[i] - e.l) + 3; cHi[i] = hi[i] - (e.r - x[i]) - 3;
        if (cLo[i] > cHi[i]) cLo[i] = cHi[i] = (lo[i] + hi[i]) / 2 + ((x[i] - e.l) - (e.r - x[i])) / 2;   // (no room: the gutter's middle)
      }
      for (let i = 0; i <= NS; i++) x[i] = lerp(xA, xB, smoother(uOf(S[i])));
      const fit = () => { for (let i = 1; i < NS; i++) x[i] = clamp(x[i], cLo[i], cHi[i]); x[0] = xA; x[NS] = xB; };
      fit();
      for (let it = 0; it < 220; it++) {
        for (let i = 1; i < NS; i++) x[i] = (x[i - 1] + 2 * x[i] + x[i + 1]) / 4;
        fit();
      }
      // (never back the way it came, where the corridor allows: b's width changes as it turns, so its corridor may)
      for (let i = 1; i < NS; i++) if ((x[i] - x[i - 1]) * dir < 0) x[i] = clamp(x[i - 1], cLo[i], cHi[i]);
    }
    // the overlap left: the card's outline as drawn against every copy line (px of width, summed over the steps; 0 when
    // the card clears every line)
    let over = 0;
    for (let i = 1; i < NS; i++) {
      const e = outlineAt(i);
      lines.forEach(([cs, side]) => { const off = offOf(side, S[i]); cs.forEach((c) => {
        if (c.b + off <= e.t || c.t + off >= e.b) return;
        const ox = Math.min(e.r, c.r) - Math.max(e.l, c.l); if (ox > 0) over += ox;
      }); });
    }
    return { S, x, ry, wf, sc, sA, over: Math.round(over), turn: Math.round(Math.acos(clamp(wmin, 0, 1)) / DEG), narrow: n0 < 0 ? null : [+S[n0].toFixed(3), +S[n1].toFixed(3)] };
  }
  // a keyed curve (s, value): a monotone cubic through the keys (it never overshoots one), at rest at the first and
  // the last
  function keyed(K, s) {
    const n = K.length;
    if (s <= K[0][0]) return K[0][1];
    if (s >= K[n - 1][0]) return K[n - 1][1];
    const dl = [], m = [];
    for (let i = 0; i < n - 1; i++) dl[i] = (K[i + 1][1] - K[i][1]) / Math.max(1e-6, K[i + 1][0] - K[i][0]);
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) { m[i] = 0; continue; }
      if (dl[i - 1] * dl[i] <= 0) { m[i] = 0; continue; }
      const w1 = 2 * (K[i + 1][0] - K[i][0]) + (K[i][0] - K[i - 1][0]), w2 = (K[i + 1][0] - K[i][0]) + 2 * (K[i][0] - K[i - 1][0]);
      m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]);
    }
    let i = 1; while (s > K[i][0]) i++;
    const [s0, v0] = K[i - 1], [s1, v1] = K[i], h = Math.max(1e-6, s1 - s0), t = (s - s0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * h * m[i - 1] + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * h * m[i];
  }
  function poseAt(h, s) {
    const P = h.path, A = h.ga.P, B = h.gb.P;
    const f = clamp(s / S1) * NS, i = Math.min(NS - 1, Math.floor(f)), t = f - i;
    const cx = lerp(P.x[i], P.x[i + 1], t), ry = lerp(P.ry[i], P.ry[i + 1], t), wf = lerp(P.wf[i], P.wf[i + 1], t);
    const L = liftAt(s), g = clamp((cx - (A.x + A.w / 2)) / ((B.x + B.w / 2) - (A.x + A.w / 2) || 1));
    const cy = lerp(A.y + A.h / 2, B.y + B.h / 2, g) - LIFT.y * L;
    const u = clamp((s - P.sA) / (S1 - 0.02 - P.sA));
    const rz = -h.dir * 2.2 * Math.sin(Math.PI * u) * (1 - 0.6 * (1 - wf));
    return { u, g, L, cx, cy, w: lerp(A.w, B.w, g), h: lerp(A.h, B.h, g), sc: 1 + LIFT.scale * L, ry, rz, wf };
  }

  // ------------------------------------------------------------------------------------------------ desktop: a frame
  let curH = null, phase = '', lastS = 0, prevY = null;
  const setShift = (f, v) => { if (f.shift !== v) { f.shift = v; f.plate.style.transform = v; } };
  // (a print under the card: not drawn; its beat is told: .fxb-moving on the section, and the 'fxbeats:card' event)
  const setHidden = (f, on) => {
    if (f.hidden === on) return;
    f.hidden = on; f.plate.classList.toggle('fxb-gone', on); f.b.el.classList.toggle('fxb-moving', on);
    document.dispatchEvent(new CustomEvent('fxbeats:card', { detail: cardOf(f.id) }));
  };
  // (the print the card will land on: its video out of the layout while it flies, so fx-depth's depth on it starts at 0)
  const setDark = (f, on) => {
    if (f.dark === on || !f.video) return;
    f.dark = on;
    if (f.id === 'time') return;   // (#p-time has no fx-depth: its videos stay laid out)
    f.video.style.display = on ? 'none' : '';
  };
  function host(h) {
    const set = h.b.b.set;
    if (layer.parentElement !== set) {
      layer.className = 'fxb fxb-desk';
      const plate = set.querySelector('.print-plate');
      plate.after(layer);
    }
  }
  function deskFrame(y) {
    // the hand-over this scroll is in (at most one)
    let h = null, s = 0;
    for (const q of H) { const t = (y - q.y0) / q.D; if (t > 0 && t < 1) { h = q; s = t; break; } }
    const was = curH, wasPhase = phase;
    // whatever is not this hand-over's: as the page has it
    for (const q of H) if (q !== h) [q.a, q.b].forEach((f) => { if (!h || (f !== h.a && f !== h.b)) { setHidden(f, false); setDark(f, false); setShift(f, ''); } });
    if (!h) {
      if (curH) { curH = null; phase = ''; layer.style.visibility = 'hidden'; }
      stats.phase = ''; stats.h = -1;
      return;
    }
    curH = h; stats.h = h.k; stats.s = s; stats.phase = s < S1 ? 'fly' : 'landed';
    if (s < S1) {
      phase = 'fly';
      host(h);
      if (was !== h || wasPhase !== 'fly') {
        // the card takes over: from the print it leaves (live: as it is drawn now) and the one it goes to
        const fromA = was === h ? wasPhase !== 'b' : lastS < 0.5 && prevY !== null && prevY <= h.y0 + 2;
        const fromB = was === h ? wasPhase === 'b' : prevY !== null && prevY >= h.y0 + S1 * h.D - 2 && prevY < h.y1 + h.D;
        takeFaces(h.a, h.b, fromA && !fromB, fromB);
        layer.style.visibility = 'visible';
        C.th = null; C.rest = null; C.showB = null;
      }
      setHidden(h.a, true); setHidden(h.b, true);
      setDark(h.a, false); setDark(h.b, true);
      setShift(h.a, ''); setShift(h.b, '');
      drawDesk(h, s);
    } else {
      // landed: the real print, held where the card landed until its stage pins
      phase = 'b';
      layer.style.visibility = 'hidden';
      setHidden(h.a, false); setDark(h.a, false); setShift(h.a, '');
      setHidden(h.b, false); setDark(h.b, false);
      setShift(h.b, `translate3d(0, ${(-(1 - s) * h.D).toFixed(2)}px, 0)`);
    }
    lastS = s;
  }
  let lastPose = '';
  function drawDesk(h, s) {
    const q = poseAt(h, s);
    const x = q.cx - C.W / 2, y = q.cy - C.H / 2;
    const tf = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotateZ(${q.rz.toFixed(3)}deg) rotateY(${q.ry.toFixed(3)}deg) scale(${q.sc.toFixed(4)})`;
    if (tf !== lastPose) { lastPose = tf; cardEl.style.transform = tf; }
    // its shadows: on the paper as it stands (the print's own), lifted behind it as it flies
    const L = q.L;
    shade.style.transform = `translate3d(${x.toFixed(2)}px, ${(y + LIFT.y * L).toFixed(2)}px, 0) scaleX(${q.wf.toFixed(3)})`;
    shade.style.opacity = (1 - smooth(clamp(L * 1.6))).toFixed(3);
    lift.style.transform = `translate3d(${(x + 26 * L).toFixed(2)}px, ${(y + LIFT.y * L + 34 * L).toFixed(2)}px, 0) rotateZ(${q.rz.toFixed(3)}deg) scale(${(q.wf * (1 + 0.03 * L)).toFixed(4)}, ${(1 + 0.03 * L).toFixed(4)})`;
    lift.style.opacity = (0.95 * smooth(clamp(L * 1.3))).toFixed(3);
    // the shadows' colour: from the leaving room's to the arriving one's
    const sh = h.ga.sh.map((v, i) => Math.round(lerp(v, h.gb.sh[i], q.g)));
    const shs = sh.join(', ');
    if (layer._sh !== shs) { layer._sh = shs; layer.style.setProperty('--sh', shs); }
    if (C.kind === 'a') setBoard(clamp((s - 0.1) / (S1 - 0.18 - 0.1)));
    else setTurn(q.ry);
  }

  // ------------------------------------------------------------------------------------------------ phones: the flow
  // per print (02..06): u from its place on the screen: 0 as its top comes up past the screen's foot, 1 as its middle
  // reaches 58% of the screen (it has landed)
  let flowCur = null;
  function flowLayout() {
    const f0 = beats.map(beatOf);
    f0.forEach((f) => { if (f.shift) { f.plate.style.transform = ''; f.shift = ''; } });
    const p = f0[1] || f0[0];
    if (!p) return;
    const pr = p.b.set.getBoundingClientRect();
    const cs = getComputedStyle(p.plate.querySelector('.print') || p.plate);
    const vs = getComputedStyle(p.plate.querySelector('video') || p.plate);
    buildCard(pr.width, pr.height, { pad: parseFloat(cs.paddingTop) || 3, rOut: cs.borderTopLeftRadius, rIn: vs.borderTopLeftRadius });
  }
  function flowFrame(y) {
    const fx = beats.map(beatOf);
    let best = null;
    for (let k = 1; k < fx.length; k++) {
      const f = fx[k], b = f.b, top = b.setTop - y, Hh = b.H;
      const u = (vh - top) / (vh * 0.42 + Hh / 2);
      f.u = u;
      if (u > 0 && u < 1 && (!best || Math.abs(top + Hh / 2 - vh / 2) < Math.abs(best.b.setTop - y + best.b.H / 2 - vh / 2))) best = f;
    }
    fx.forEach((f) => { if (f !== best) { setHidden(f, false); setDark(f, false); } });
    if (!best) {
      if (flowCur) { flowCur = null; layer.style.visibility = 'hidden'; }
      stats.phase = ''; return;
    }
    const k = fx.indexOf(best), prev = fx[k - 1];
    if (flowCur !== best) {
      const wasU = best._lastU ?? -1;
      flowCur = best;
      if (layer.parentElement !== best.b.set) { layer.className = 'fxb fxb-flow'; best.plate.after(layer); }
      curH = { a: prev, b: best };
      takeFaces(prev, best, false, wasU >= 1);
      layer.style.visibility = 'visible';
      C.th = null; C.rest = null; C.showB = null;
      layer.style.setProperty('--sh', getComputedStyle(best.b.set).getPropertyValue('--sh').trim());
    }
    best._lastU = best.u;
    stats.phase = 'flow'; stats.s = best.u; stats.h = k;
    setHidden(best, true); setDark(best, true);
    const u = clamp(best.u), L = 1 - smooth(clamp((u - 0.15) / 0.85));
    const sc = 1 + 0.03 * L, rz = -1.4 * L;
    let ry = 0;
    // (it comes up showing the film you left, long enough to be seen as that card, then is rebuilt or turns over before
    // it lands; the beat's own film starts once it has landed)
    if (C.kind === 'b') ry = 360 * inOut3(clamp((u - 0.3) / 0.62));
    cardEl.style.transform = `translate3d(0, ${(-10 * L).toFixed(2)}px, 0) rotateZ(${rz.toFixed(3)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    const wf = C.kind === 'b' ? Math.max(0.03, Math.abs(Math.cos(ry * DEG))) : 1;
    shade.style.transform = `scaleX(${wf.toFixed(3)})`;
    shade.style.opacity = (1 - smooth(clamp(L * 1.6))).toFixed(3);
    lift.style.transform = `translate3d(${(16 * L).toFixed(2)}px, ${(14 * L).toFixed(2)}px, 0) rotateZ(${rz.toFixed(3)}deg) scale(${wf.toFixed(3)}, 1)`;
    lift.style.opacity = (0.9 * smooth(clamp(L * 1.3))).toFixed(3);
    if (C.kind === 'a') setBoard(clamp((u - 0.32) / 0.6));
    else setTurn(ry);
  }

  // ------------------------------------------------------------------------------------------------ the echo (fx-cashback)
  // while the card stands for a print (the Cashback print, for fx-cashback), what it shows, small: the echo behind the
  // print is drawn from this instead of the print's held video
  const echoC = el('canvas'); echoC.width = 192; echoC.height = 341;
  let echoKey = '';
  function echo(v) {
    if (!curH || !C || (phase !== 'fly' && stats.phase !== 'flow')) return null;
    const f = curH.b?.video === v ? curH.b : curH.a?.video === v ? curH.a : null;
    if (!f || !f.hidden) return null;
    let key;
    if (C.kind === 'a') key = `a${C.rest}|${C.flaps.map((x) => (x.th < 45 ? 0 : x.th < 135 ? 1 : 2)).join('')}|${faceKey}`;
    else key = `b${C.showB ? 1 : 0}|${Math.round(((Math.abs(stats.turn || 0)) % 360) / 90)}|${faceKey}`;
    if (key !== echoKey) {
      echoKey = key;
      const g = echoC.getContext('2d'), W = echoC.width, Hh = echoC.height;
      if (C.kind === 'a') {
        if (C.rest !== 'mix') g.drawImage(C.rest === 'b' ? C.picB : C.picA, 0, 0, W, Hh);
        else C.flaps.forEach((x, i) => {
          const y0 = (i / C.N) * Hh, ym = ((i + 0.5) / C.N) * Hh, y1 = ((i + 1) / C.N) * Hh, sh = C.picA.height / Hh;
          const top = x.th < 45 ? C.picA : C.picB, bot = x.th > 135 ? C.picB : C.picA;
          g.drawImage(top, 0, y0 * sh, C.picA.width, (ym - y0) * sh, 0, y0, W, ym - y0);
          g.drawImage(bot, 0, ym * sh, C.picA.width, (y1 - ym) * sh, 0, ym, W, y1 - ym);
        });
      } else g.drawImage(C.showB ? C.picB : C.picA, 0, 0, W, Hh);
    }
    return { canvas: echoC, key: `fxb:${echoKey}` };
  }

  // ------------------------------------------------------------------------------------------------ the frame
  let dirty = true, lastY = NaN;
  function update(force = false) {
    if (!beats.length) return;
    const y = window.__lenis ? window.__lenis.animatedScroll ?? scrollTop() : scrollTop();
    if (!force && !dirty && y === lastY) return;
    const t0 = performance.now();
    dirty = false;
    if (!laid) layout();
    if (flow) flowFrame(y); else deskFrame(y);
    if (C?.todo > 0) { paintRows(3); if (C.todo > 0) requestAnimationFrame(() => paintRows(C?.todo || 0)); }
    prevY = lastY = y;
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.msMax) stats.msMax = ms;
  }
  function layout() {
    flow = flowQ.matches; vw = innerWidth; vh = innerHeight;
    laid = true;
    // (re-laid: every print as the page has it, then measured)
    beats.forEach((b) => { const f = beatOf(b); setHidden(f, false); setDark(f, false); setShift(f, ''); });
    curH = null; flowCur = null; phase = ''; layer.style.visibility = 'hidden';
    R.classList.toggle('fxb-flowing', flow);
    if (flow) { H = []; flowLayout(); } else deskLayout();
    prepaintBacks();
    dirty = true;
  }
  // the card on screen for a beat (for other effects that follow a beat's print, e.g. an echo behind it):
  //   { beat: 'clarity', state: 'settled' | 'moving', el, video, picture }
  //   settled: the beat's own print is on screen (el: its .print-plate, video: its <video>, picture: null)
  //   moving:  the travelling card stands for it (el: the card, .fxb-card; video: the beat's <video>, held and not drawn;
  //            picture: a small canvas of what the card shows now, kept up to date while it moves)
  function cardOf(id) {
    const b = beats.find((x) => x.id === id); if (!b) return null;
    const f = beatOf(b);
    if (!f.hidden) return { beat: id, state: 'settled', el: f.plate, video: f.video, picture: null };
    return { beat: id, state: 'moving', el: cardEl, video: f.video, picture: echo(f.video)?.canvas || null };
  }
  // the hold on a beat's film (home-story.js, fx-compare.js): its print is under the card, or the card has not landed
  function holds(b) {
    const f = b?._fx; if (!f) return false;
    return f.hidden;
  }

  // ------------------------------------------------------------------------------------------------ wiring
  // the card moves with the scroll in the same frame as the page (Lenis sets the scroll, then this runs; the real
  // print held on the screen after landing would otherwise lag its stage by a frame)
  const hook = () => { const l = window.__lenis; if (l && !l._fxb) { l._fxb = 1; l.on('scroll', () => update()); } };
  hook(); setTimeout(hook, 500); setTimeout(hook, 2000);
  addEventListener('scroll', () => update(), { passive: true });
  flowQ.addEventListener('change', () => { laid = false; dirty = true; });

  const api = {
    mode: MODE, stats,
    // home-story.js: after it measures (its beats: el, set, stage, top, height, setTop, W, H)
    layout(bs) { beats = bs.filter((b) => b.set && b.stage); laid = false; dirty = true; update(true); },
    // home-story.js: every frame (also for layout changes it saw)
    frame(bs) { if (bs && bs !== beats && !beats.length) { beats = bs; laid = false; } update(); },
    holds, echo, card: cardOf,
    get H() { return H; }, get C() { return C; },
  };
  window.VZ = window.VZ || {};
  window.VZ.fxBeats = api;
  window.__fxb = api;
  // (home-story.js may have measured before this module ran: it asks again on its next frame)
  window.VZ.homeStoryRemeasure?.();
}
