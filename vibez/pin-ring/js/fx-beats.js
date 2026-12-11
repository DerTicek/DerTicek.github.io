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
// The change (9 Dec, round four; Adrian: "I don't like the transitions of how the videos change"): ?fxbeat=ink, the
// default: no flaps, no strips. The next film soaks into the print as it flies, like a wash spreading on paper, from the
// side the card is heading to (phones: from the top, as it rises), with a soft, ragged front (setMix). ?fxbeat=fade: a
// plain cross-dissolve. The two below are still here for comparison:
// ?fxbeat=a (was the default; also ?fxbeat=flap): a split-flap board. The picture is cut into rows; each row's upper half is a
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
// their page goes up past it, and both beats' copy is drawn over it. It crosses in one move, eased in and out, lifting
// off the paper, banking into the move and tucking back a little at its fastest, where it passes behind the copy
// (round two, 8 Dec: "one fluid smooth motion"; the first version waited in the gutter between the two columns). It
// stands as the next print from a little before that stage is pinned; then the real print is shown, held on the screen
// until its stage pins, so its film can start (a story-bar jump lands 76 px short of the pin).
// Phones and tablets in portrait (the beats run in the flow): the card cannot cross the copy, which is the column's whole
// width, so it travels down the stack the way the page does: the next print comes up from the bottom of the screen still
// showing the film you just left, lifted off its paper, and is rebuilt (or turned over) into its own film as it rises to
// the middle, where it lands and its film starts.
// The card's clock (round two: "the transition is not seamless... 1 frame apart"): it follows the scroll, but moves at
// most a small step each drawn frame, so a long frame or a fling cannot make it skip the end of a flight; it catches up
// over the next frames, and lands only when its own clock gets there. Its first and last stretch are the print at rest,
// so the switch between card and print is not seen. Scrolling back up plays all of it backwards.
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
import { settled } from './settle.js';

const Q = new URLSearchParams(location.search);
// (9 Dec, Adrian: "I don't like the transitions of how the videos change": the default is now 'ink', the next film
// soaks into the print like a wash on paper; 'fade' a plain cross-dissolve; a (the split-flap) and b (the turn) kept)
const MODE = ({ ink: 'ink', fade: 'fade', a: 'a', flap: 'a', b: 'b', flip: 'b', off: 'off' })[(Q.get('fxbeat') || 'ink').toLowerCase()] || 'ink';
const MIXED = MODE === 'ink' || MODE === 'fade';   // (one flat card: the two pictures mixed on it, no flaps, no turn)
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
const log = (k, v) => { const a = (stats[k] = stats[k] || []); a.push(v); if (a.length > 12) a.shift(); };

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
    b._fx = { b, plate, video, id: b.id, card: CARD[b.id], hidden: false, dark: false, shift: '' };
    return b._fx;
  };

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
    // (made again only if its size or look changed: a page re-measured as it loads keeps its card, faces and all)
    const key = `${W.toFixed(2)}|${H.toFixed(2)}|${look.pad}|${look.rOut}|${look.rIn}|${flow}`;
    if (C && C.key === key) return;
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
    const card = { W, H, pad, iw, ih, dpr, look, kind: MODE, key };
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
    } else if (MIXED) {
      // ink / fade: the two pictures whole, and (ink) the mix of them while the next one soaks in
      card.picA = cv(iw, ih, pad, pad, 'fxb-pic'); card.picB = cv(iw, ih, pad, pad, 'fxb-pic');
      const list = [card.picA, card.picB];
      if (MODE === 'ink') { card.mix = cv(iw, ih, pad, pad, 'fxb-pic'); list.unshift(card.mix); }
      list.forEach((c) => { c.style.borderRadius = look.rIn; });
      printEl.append(...list);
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
  // (Chromium draws a video's frame into a canvas without the transfer its compositor applies on screen: 5-8 levels
  // darker in the mid-tones, measured 8 Dec, headless and headed. A frame taken off a video is put through that
  // transfer, so the card is the picture that was on screen. WebKit's canvas already matches its screen.
  // Round three: the transfer is a plain gamma of 1.961 into sRGB (Apple's BT.709), not BT.709's curve with its linear
  // foot: fitted over the whole range, tagged film (lights-nod) and untagged (app-lead) alike, 1-2 levels off against
  // 3-13 with the curve, which lifted the darks by 10-16 levels; print 01's night window jumped as the card took off.)
  const CHROMIUM = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));   // (Chrome, Edge, Android; not iOS)
  // (done on the GPU: a small WebGL2 pass, made the first time it is needed; reading the frame back on the CPU cost a
  // 47 ms frame as the card took over)
  // (11 Dec, the speed pass) made in two halves: glxStart() makes the context and starts the link, which runs off the
  // main thread where the browser can (KHR_parallel_shader_compile); glxEnd() asks for the result once it is done.
  // glx() is as before: what a card needs at once is finished there and then (the same wait the old code had).
  let GLX = null, GLXP = null;
  function glxStart() {
    if (GLX !== null || GLXP) return;
    try {
      const c = el('canvas'), gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, premultipliedAlpha: false, failIfMajorPerformanceCaveat: true });
      if (!gl) { GLX = false; return; }
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
out vec2 u; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); u = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D t; in vec2 u; out vec4 o;
vec3 srgb(vec3 l) { return mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); }
uniform float g;
void main() { vec3 c = texture(t, u).rgb; o = vec4(g > 1.0 ? srgb(pow(c, vec3(g))) : c, 1.0); }`));
      gl.linkProgram(pr);
      GLXP = { c, gl, pr, ext: gl.getExtension('KHR_parallel_shader_compile') };
    } catch (e) { GLX = false; GLXP = null; }
  }
  function glxEnd() {
    const P = GLXP; GLXP = null;
    if (!P) return;
    const { c, gl, pr } = P;
    GLX = false;
    try {
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      GLX = { c, gl, g: gl.getUniformLocation(pr, 'g') };
    } catch (e) { GLX = false; }
  }
  function glx() {
    if (GLX !== null) return GLX;
    glxStart();
    if (GLXP) glxEnd();
    return GLX === null ? false : GLX;
  }
  // (made while the page is idle, and drawn once, so its pipeline is built before a card needs it; 11 Dec: once the
  // page has settled, js/settle.js, and its link waited for off the main thread)
  const idleGL = (f, timeout) => (window.requestIdleCallback || ((g) => setTimeout(g, 300)))(f, { timeout });
  settled.then(() => idleGL(() => {
    glxStart();
    const done = () => {
      if (GLX !== null) return warm();
      if (!GLXP) return;
      if (GLXP.ext && !GLXP.gl.getProgramParameter(GLXP.pr, GLXP.ext.COMPLETION_STATUS_KHR)) return setTimeout(done, 16);
      idleGL(() => { if (GLXP) glxEnd(); warm(); }, 1000);
    };
    done();
  }, 3000));
  const warm = () => {
    const X = GLX; if (!X) return;
    const t = el('canvas'); t.width = t.height = 2; t.getContext('2d').fillRect(0, 0, 2, 2);
    try { X.gl.texImage2D(X.gl.TEXTURE_2D, 0, X.gl.RGBA, X.gl.RGBA, X.gl.UNSIGNED_BYTE, t); X.gl.drawArrays(X.gl.TRIANGLES, 0, 3); const g = el('canvas'); g.width = g.height = 2; g.getContext('2d').drawImage(X.c, 0, 0); } catch (e) { /* */ }
  };
  // (drawn into the card at once, from where it is: no copy is made, so a take-over allocates nothing. A full-size copy a
  // grab, 8 MB each, was dropped at once and cost a garbage collection mid-flight, 50 ms with the CPU slowed 4x)
  // (round three: in the tone of what the print shows. The film itself is shown lighter than any canvas has it; fx-depth's
  // picture and the posters are canvas and image, so they are as a canvas has them: 7-10 levels darker in the mid-tones.
  // So the pass is for the film on show, not for fx-depth's picture or a poster. An act that is to start on the card is
  // the film from the start: its poster is drawn in the film's tone, so the card does not lighten as the act starts)
  // (g 1.961: into the film's tone; g 1: as WebGL has it, plain, as fx-depth's picture is. Chromium's 2D canvas has a
  // film plain, WebKit's has it in the film's tone, and its WebGL plain: measured 8-9 levels apart in the mid-tones)
  function toned(src, w, h, g = 1.961) {
    const X = glx();
    if (!X) return null;
    try {
      const gl = X.gl;
      gl.uniform1f(X.g, g);
      if (X.c.width !== w || X.c.height !== h) { X.c.width = w; X.c.height = h; }
      gl.viewport(0, 0, w, h);
      // (WebKit refuses some posters straight from the image ('bad image data'): through a canvas. A refused upload
      // would leave the last picture in the texture, so where one can be refused it is checked: not Chromium's films)
      let s = src;
      if (!CHROMIUM && src.tagName === 'IMG') {
        s = X.s || (X.s = el('canvas'));
        if (s.width !== w || s.height !== h) { s.width = w; s.height = h; }
        s.getContext('2d').drawImage(src, 0, 0, w, h);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
      if ((!CHROMIUM || src.tagName === 'IMG') && gl.getError()) return null;
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return X.c;
    } catch (e) { return null; }   // (as it is)
  }
  function frameOf(v, zoom, film = true) {
    const t0 = performance.now();
    const w = v.videoWidth, h = v.videoHeight;
    const c = CHROMIUM ? (film ? toned(v, w, h) : null) : (film ? null : toned(v, w, h, 1));
    if (c) stats.grabMs = performance.now() - t0;
    return { src: c || v, w, h, zoom, how: 'frame' };
  }
  function picOf(fb, live) {
    const v = fb.video;
    if (!v) return null;
    const fxd = v.parentElement?.querySelector('canvas.fxd');
    const fxdOn = !!(fxd && fxd.style.visibility === 'visible' && fxd.width > 2 && live);
    if (fxdOn && /^shared/.test(fxdPath())) return { src: fxd, w: fxd.width, h: fxd.height, fit: 'fill', zoom: 1, how: 'fxd' };
    // (the film's tone, but for the print it leaves while that shows fx-depth's picture. The print it lands on shows the
    // film itself first: fx-depth's picture comes in frames later. A poster is as it is: since 9 Dec the posters are made
    // in the film's tone (tools/site_cuts/tone_posters.py), so an act that starts on the card no longer needs the pass)
    const film = !fxdOn;
    const fresh = !v.played?.length && v.currentTime < 0.04;
    if (v.readyState >= 2 && v.videoWidth && !fresh) return frameOf(v, fxdOn ? depthZoom(fb.card) : 1, film);
    const url = v.getAttribute('poster');
    if (!url) return null;
    const p = poster(url);
    if (p.ok) {
      const w = p.img.naturalWidth, h = p.img.naturalHeight;
      return { src: p.img, w, h, zoom: 1, how: 'poster' };
    }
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
    ctx.imageSmoothingQuality = 'high';   // (the film is shown scaled with a good filter; the card's copy must match it)
    try { ctx.drawImage(pic.src, sx, y0, sw, h0, 0, 0, W, H); } catch (e) { ctx.fillStyle = '#E6DFD0'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  // the card's two pictures, a (the upper beat's print) and b (the lower's). The face the card shows as it takes over
  // is painted at once; the other face, the board's rows (a) or the back (b) a frame or two later, two at a time, so the
  // take-over frame stays light. Whatever needs them sooner (the board starting, the card turning, the echo) paints the
  // rest at once.
  let faceKey = '';
  function paintRow(i) {
    const N = C.N, mx = C.mix.getContext('2d'), Wc = C.mix.width, Hc = C.mix.height;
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
  function paintLater(n) {
    if (!C?.later) return;
    while (C.later.length && n-- > 0) C.later.shift()();
    C.todo = C.later.length;
  }
  let draining = false;
  function drain() {
    if (draining) return;
    draining = true;
    requestAnimationFrame(function f() { paintLater(2); if (C?.todo > 0) requestAnimationFrame(f); else draining = false; });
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
    if (!C) return;
    const t0 = performance.now();
    stats.takes++;
    const tok = (faceKey = `${fa.id}|${fb.id}|${stats.takes}`);
    const face = (side) => {
      if (faceKey !== tok || !C) return;
      const t1 = performance.now();
      const p = side === 'a' ? picOf(fa, liveA) : picOf(fb, liveB);
      const t2 = performance.now();
      drawPart((side === 'a' ? C.picA : C.picB).getContext('2d'), p, 0, 1);
      C.mixKey = '';
      // (tests: the last faces, [side, from what, ms to get it, ms to paint it])
      log('faces', [side, p?.how || '', +(t2 - t1).toFixed(1), +(performance.now() - t2).toFixed(1)]);
      echoKey = '';
      // (a poster still loading: drawn again when it is in, and the board with it)
      if (p?.pending) p.pending.then(() => { if (faceKey !== tok || !C) return; face(side); rows(); C.th = null; dirty = true; update(true); });
    };
    const rows = () => {
      if (C.kind === 'a') for (let i = 0; i < C.N; i++) C.later.push(() => { if (faceKey === tok) paintRow(i); });
      C.todo = C.later.length; drain();
    };
    C.first = liveB ? 'b' : 'a';
    C.later = [];
    face(C.first);
    C.later.push(() => face(C.first === 'a' ? 'b' : 'a'));
    // (b: the arriving beat's back, painted at idle beforehand: js/backs.js takes tens of ms)
    if (C.kind === 'b') C.later.push(() => { if (C.artKey !== fb.id) { C.artKey = fb.id; C.art.getContext('2d').drawImage(backArt(fb.b), 0, 0, C.art.width, C.art.height); } });
    rows();
    stats.takeMs = Math.max(stats.takeMs || 0, performance.now() - t0);
  }

  // ------------------------------------------------------------------------------------------------ the card's pose
  // a: the board's rows fall one after another as r goes 0..1. b: the card's turn (deg) is in the pose.
  function setBoard(r, shown) {
    if (C.kind !== 'a') return;
    const N = C.N, span = 0.42, step = (1 - span) / (N - 1);
    const rest = r <= 0 ? 'a' : r >= 1 ? 'b' : 'mix';
    if (C.todo > 0 && rest !== C.first) paintLater(99);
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
    if (C.todo > 0 && d > 20 && d < 340) paintLater(99);
    if (C.showB !== showB) { C.showB = showB; C.picA.style.visibility = showB ? 'hidden' : ''; C.picB.style.visibility = showB ? '' : 'hidden'; }
    const c = Math.cos(d * DEG);
    C.frontDim.style.opacity = (0.36 * (1 - Math.abs(c))).toFixed(3);
    C.backDim.style.opacity = (0.36 * (1 - Math.abs(c))).toFixed(3);
  }
  // ink / fade: r 0..1, the last picture to the next. fade: the next one over the last, its opacity eased. ink: the next
  // one soaks into the print from where the card is heading (desktops: the side it crosses to; phones: the top, as it
  // rises), its front ragged like a wash on paper: a field of heights (a bloom bent by noise), and whatever lies under
  // the wash's level shows the next picture, with a soft edge. The field is small (90 across) and drawn up smooth, so
  // the edge stays soft; a frame costs a 15k-sample loop and three canvas draws, and nothing is allocated.
  const INK = { F: +Q.get('inkf') || 0.045, MW: 90 };   // (F: the wash's edge, in card heights; ?inkf= to try others)
  function inkField(aspect, cx, cy, seed) {
    const mw = INK.MW, mh = Math.max(8, Math.round(mw / aspect));
    const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const fbm = (x, y) => { let s = 0, amp = 0.5, f = 1; for (let o = 0; o < 5; o++) { s += amp * vn(x * f + o * 17.3, y * f - o * 9.1); f *= 2.03; amp *= 0.5; } return s / 0.96875 - 0.5; };
    const hf = new Float32Array(mw * mh);
    let lo = Infinity, hi = -Infinity;
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      // (in the card's height as the unit, so the bloom is round on the card, whatever its shape)
      const px = ((x + 0.5) / mw) * aspect, py = (y + 0.5) / mh;
      const wx = 0.16 * fbm(px * 2.2, py * 2.2), wy = 0.16 * fbm(px * 2.2 + 31.7, py * 2.2 + 4.2);
      const h = Math.hypot(px + wx - cx * aspect, py + wy - cy) + 0.11 * fbm(px * 5.5 + 7.7, py * 5.5);
      hf[y * mw + x] = h; if (h < lo) lo = h; if (h > hi) hi = h;
    }
    const small = el('canvas'); small.width = mw; small.height = mh;
    const sctx = small.getContext('2d');
    return { mw, mh, hf, lo, hi, small, sctx, img: sctx.createImageData(mw, mh) };
  }
  function inkOf(dir) {
    // (made once per card and side: desktops cross left or right, phones rise)
    const k = flow ? 'up' : dir > 0 ? 'r' : 'l';
    C.inks = C.inks || {};
    if (!C.inks[k]) C.inks[k] = flow ? inkField(C.iw / C.ih, 0.5, 0.18, 7) : inkField(C.iw / C.ih, dir > 0 ? 0.82 : 0.18, 0.4, dir > 0 ? 3 : 5);
    return C.inks[k];
  }
  function setMix(r, dir) {
    if (!MIXED) return;
    const rest = r <= 0 ? 'a' : r >= 1 ? 'b' : 'mix';
    if (C.todo > 0 && rest !== C.first) paintLater(99);
    const fade = C.kind === 'fade';
    if (C.rest !== rest) {
      C.rest = rest;
      // ('' inherits: hidden with the layer)
      C.picA.style.visibility = rest === 'a' || (fade && rest === 'mix') ? '' : 'hidden';
      C.picB.style.visibility = rest === 'b' || (fade && rest === 'mix') ? '' : 'hidden';
      if (C.mix) C.mix.style.visibility = rest === 'mix' ? '' : 'hidden';
      if (rest !== 'mix') C.picB.style.opacity = '';
    }
    C.r = r; C.dir = dir;
    if (rest !== 'mix') return;
    if (fade) { C.picB.style.opacity = smooth(r).toFixed(3); return; }
    const M = inkOf(dir), key = `${r.toFixed(4)}|${dir}|${faceKey}|${C.liveN || 0}`;
    if (key === C.mixKey) return;
    C.mixKey = key;
    // the wash's level: from under the lowest point to over the highest (eased, so it starts and settles gently)
    const t = lerp(M.lo - 1e-3, M.hi + INK.F, smooth(r)), F = INK.F, hf = M.hf, d = M.img.data;
    for (let i = 0, n = hf.length; i < n; i++) { const a = (t - hf[i]) / F; d[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : (a * a * (3 - 2 * a)) * 255; }
    M.sctx.putImageData(M.img, 0, 0);
    const mx = C.mix.getContext('2d'), W = C.mix.width, Hc = C.mix.height;
    // (the mix canvas itself: the next picture cut by the wash, then the last one put under it)
    mx.save();
    mx.globalCompositeOperation = 'copy'; mx.drawImage(C.picB, 0, 0);
    mx.globalCompositeOperation = 'destination-in'; mx.imageSmoothingEnabled = true; mx.imageSmoothingQuality = 'high';
    mx.drawImage(M.small, 0, 0, W, Hc);
    mx.globalCompositeOperation = 'destination-over'; mx.drawImage(C.picA, 0, 0);
    mx.restore();
  }

  // ------------------------------------------------------------------------------------------------ desktop: layout
  // H[i]: the hand-over from one beat to the next: where each print stands when its stage is pinned (screen px), the
  // scroll range. PG[j]: beat j's stage: the scroll range it is pinned in, and how far it may be off its pinned place
  // with its print still held inside it (the stage clips what is outside it)
  let H = [], PG = [], fxAll = [];
  function deskLayout() {
    H = [];
    const fx = fxAll;
    // (the sets and stages are measured, which a print's hold does not move: nothing is written before the reads, so
    // measuring costs no extra layout of the page)
    PG = fx.map((f) => {
      const st = f.b.stage, sr = st.getBoundingClientRect(), pr = f.b.set.getBoundingClientRect();
      const cs = getComputedStyle(f.plate.querySelector('.print') || f.plate);
      const vs = getComputedStyle(f.plate.querySelector('video') || f.plate);
      const sh = getComputedStyle(f.b.set).getPropertyValue('--sh').trim() || '96, 76, 56';
      const stageH = st.offsetHeight, P = { x: pr.left, y: pr.top - sr.top, w: pr.width, h: pr.height };
      return { P, stageH, look: { pad: parseFloat(cs.paddingTop) || 4, rOut: cs.borderTopLeftRadius, rIn: vs.borderTopLeftRadius },
        sh: sh.split(',').map(Number), pin0: f.b.top, pin1: f.b.top + f.b.height - stageH, m0: P.y, m1: stageH - P.y - P.h };
    });
    for (let k = 0; k < fx.length - 1; k++) {
      const a = fx[k], b = fx[k + 1], ga = PG[k], gb = PG[k + 1];
      const y0 = ga.pin1, y1 = gb.pin0, D = y1 - y0;
      if (!(D > 50)) continue;
      H.push({ i: H.length, k, a, b, ga, gb, y0, y1, D, dir: Math.sign(gb.P.x - ga.P.x) || -1,
        reach: clamp(Math.abs((gb.P.x + gb.P.w / 2) - (ga.P.x + ga.P.w / 2)) / 600) });
    }
    const g0 = PG[1] || PG[0];
    if (g0) buildCard(g0.P.w, g0.P.h, g0.look);
  }
  // the story's clock at a scroll: i + s in hand-over i (s 0..1), the whole number i while a beat's stage is pinned
  function storyAt(y) {
    for (let i = 0; i < H.length; i++) { const q = H[i]; if (y <= q.y0) return i; if (y < q.y1) return i + (y - q.y0) / q.D; }
    return H.length;
  }

  // ------------------------------------------------------------------------------------------------ desktop: the flight
  // One move across, s SA..SE: eased in and out (smootherstep: one hump of speed, no stop on the way). It lifts off the
  // paper as it starts and is set down as it ends; with its speed it banks into the move, sways a little and tucks back
  // a little (smaller), so at its fastest, where it passes behind the copy (the copy stays on top), it is furthest from
  // the page. From SE to S1 it stands where the next print stands, exactly as that print, so the switch to the print is
  // never seen, however fast the card's clock goes; from 0 to SA it is the print it leaves, the same way (a card's clock
  // moves at most STEP_MAX a frame, less than either rest).
  const SA = 0.1, SE = S1 - 0.1;
  const BANK = 24, SWAY = 2.2, TUCK = 0.08;
  function poseAt(h, s) {
    const A = h.ga.P, B = h.gb.P, u = clamp((s - SA) / (SE - SA)), e = smoother(u);
    const v = 16 * u * u * (1 - u) * (1 - u);                             // its speed, 0..1..0
    const L = smooth(clamp(u / 0.2)) * smooth(clamp((1 - u) / 0.2));     // off the paper
    const ry = MODE === 'b' ? h.dir * 360 * inOut3(clamp((u - 0.05) / 0.85)) : h.dir * BANK * h.reach * v;
    return { u, e, L,
      cx: lerp(A.x + A.w / 2, B.x + B.w / 2, e), cy: lerp(A.y + A.h / 2, B.y + B.h / 2, e) - LIFT.y * L,
      sc: (1 + LIFT.scale * L) * (1 - TUCK * h.reach * v), ry, rz: -h.dir * SWAY * h.reach * v,
      wf: Math.max(0.03, Math.abs(Math.cos(ry * DEG))) };
  }

  // ------------------------------------------------------------------------------------------------ the card's clock
  // The card has its own clock. It follows the scroll's, but at most RATE a second (faster when it is far behind: a
  // fifth of the gap a frame) and never more than STEP_MAX at once, however long a frame was or however often it asks:
  // a long frame, a fling or a trackpad's burst never makes it skip part of a flight. It catches up over the next
  // frames (rAF drives it while it lags), and it lands, the real print is shown, only once its own clock has got there.
  // (round three: it steps only in its own animation frame, once a frame, never when the scroll event or Lenis asks:
  // then every step it takes is drawn. Asked twice in one frame, by a jump's scroll event and again by the animation
  // frame, it had skipped the rest at the start of a flight: the card's first frame was already lifted off the print)
  const RATE = 3.2, STEP_MAX = 0.1;
  let fT = -1, ticking = false;
  function follow(cur, to) {
    if (!ticking) return cur;
    const now = performance.now(), dt = fT < 0 ? 1 : Math.min(1, (now - fT) / 1000), gap = Math.abs(to - cur);
    fT = now;
    const can = Math.min(STEP_MAX, Math.max(RATE, 12 * gap) * dt);
    return clamp(to, cur - can, cur + can);
  }
  let chasing = false;
  function chase() { if (chasing) return; chasing = true; requestAnimationFrame(() => { chasing = false; ticking = true; try { update(true); } finally { ticking = false; } }); }

  // ------------------------------------------------------------------------------------------------ desktop: a frame
  let curH = null, phase = '', Gc = null, onPrint = null, live = '', wake = null;
  const setShift = (f, v) => { if (f.shift !== v) { f.shift = v; f.plate.style.transform = v; } };
  // (a print under the card: not drawn; its beat is told: .fxb-moving on the section, and the 'fxbeats:card' event)
  const setHidden = (f, on) => {
    if (f.hidden === on) return;
    f.hidden = on; f.plate.classList.toggle('fxb-gone', on); f.b.el.classList.toggle('fxb-moving', on);
    document.dispatchEvent(new CustomEvent('fxbeats:card', { detail: cardOf(f.id) }));
  };
  // (a print the card did not take off from: its video out of the layout while the card stands for it, so fx-depth's
  // depth on it is at 0 when it is shown again, as the card's picture of it is. The one it took off from keeps its depth,
  // as the card's picture of it has.)
  const setDark = (f, on) => {
    if (f.dark === on || !f.video) return;
    f.dark = on;
    if (f.id === 'time') return;   // (#p-time has no fx-depth: its videos stay laid out)
    f.video.style.display = on ? 'none' : '';
  };
  // The act of the print the card is settling onto plays while the card settles, and the card shows it live, so it
  // lands as a moving picture into the same moving picture. (Round three, 8 Dec: "the second to last frame has the
  // video distorted and then the last frame snaps it into place". Every act begins mid-motion: the pin falling, the
  // board swinging, the coins flying in. The card carried a still of that first frame, smeared, and the act ran at full
  // speed from it the moment the print took over.) A rest loop, and the print the card took off from, keep their held
  // frame: fx-depth draws those with depth, which a card cannot, and a calm loop resumes without a step.
  const LIVE_B = 0.85, LIVE_A = 0.1;   // (u: the card is still, or all but, over that print; its board is whole)
  const actOf = (f) => { const v = f?.video; return !!(v && f.id !== 'time' && v.dataset.phase === 'act' && !v.ended); };
  let liveF = null, liveRaf = 0;
  function setLive(f, on, side) {
    if (!!f.live === on && (!on || f.liveSide === side)) return;
    // (one print live at a time, on its own side: a fling can carry the card into the next crossing while the print it
    // was settling on is still live, now as the other side)
    if (on && liveF && liveF !== f) setLive(liveF, false);
    f.live = on;
    if (on) {
      liveF = f; f.liveSide = side; f.liveT = -1; f.liveSrc = ''; f.liveDrawn = false; f.liveSince = performance.now();
      setDark(f, false);
      if (f.video.paused) f.video.play().catch(() => {});
      if (!liveRaf) liveRaf = requestAnimationFrame(liveTick);
    } else {
      if (liveF === f) liveF = null;
      // (the card goes on with the frame it shows: its board is made again from it)
      if (C?.kind === 'a' && C.later) { for (let i = 0; i < C.N; i++) C.later.push(() => paintRow(i)); C.todo = C.later.length; drain(); }
      if (C) C.mixKey = '';
    }
  }
  function liveTick() {
    liveRaf = 0;
    const f = liveF; if (!f || !f.live || !C) return;
    const v = f.video;
    if (v.readyState >= 2 && v.videoWidth && !v.seeking && (v.played?.length || v.currentTime >= 0.04) && (v.currentTime !== f.liveT || v.currentSrc !== f.liveSrc)) {
      f.liveT = v.currentTime; f.liveSrc = v.currentSrc;
      // (once its act has run out under a card that waits: its rest loop, as the print would show it. Under the card on a
      // phone: what the print shows, fx-depth's picture as it comes in; desktop: the film, out of the layout meanwhile)
      const p = f.hidden ? frameOf(v, 1) : picOf(f, true);
      if (p?.src) drawPart((f.liveSide === 'a' ? C.picA : C.picB).getContext('2d'), p, 0, 1);
      C.liveN = (C.liveN || 0) + 1; echoKey = '';
      if (!v.paused && !f.liveDrawn) { f.liveDrawn = true; dirty = true; update(true); }
    } else if (!f.liveDrawn && performance.now() - f.liveSince > 700) { f.liveDrawn = true; dirty = true; update(true); }   // (it will not play: land as before)
    liveRaf = requestAnimationFrame(liveTick);
  }
  function host(h) {
    const set = h.b.b.set;
    if (layer.parentElement !== set) {
      layer.className = 'fxb fxb-desk';
      const plate = set.querySelector('.print-plate');
      plate.after(layer);
    }
  }
  function deskFrame(y) {
    if (!H.length) return;
    const G = storyAt(y);
    // (only a jump the page did not scroll through, a load or a resize, puts it there at once: a fling or a long frame
    // can move the page two beats in a frame, and the card still goes through them)
    Gc = Gc === null || Math.abs(G - Gc) > 2.5 ? G : follow(Gc, G);
    if (Gc !== G) chase();
    const i = Math.min(H.length - 1, Math.floor(Gc)), s = Gc - i, h = H[i];
    const flying = s > 0 && s < S1;
    // not flying: the print the card's clock is on (its stage pinned, or not yet, or no longer: then it is held where
    // its stage pins, if it can be held inside its stage; if not, the card stands for it there, at rest)
    const R = flying ? null : s >= S1 ? h.b : h.a;
    let hold = '', card = flying;
    // (the card's clock caught up and on a whole beat: the print is simply where the page has it, pinned or not, as
    // before the first hand-over and after the last)
    const settled = Gc === G && (s === 0 || s >= 1);
    if (R && !settled) {
      // (from where the page really is: Lenis's own scroll is a fraction of a pixel off it, and a print held by that is
      // drawn a pixel off its place for the frame before the card takes over)
      const g = PG[R.j], yr = scrollTop(), off = yr < g.pin0 ? g.pin0 - yr : yr > g.pin1 ? g.pin1 - yr : 0;
      if (off <= g.m0 + 0.5 && -off <= g.m1 + 0.5) hold = Math.abs(off) > 0.01 ? `translate3d(0, ${(-off).toFixed(2)}px, 0)` : '';
      else card = true;
      // (a print whose act has just been started on the card: the card stays until it shows the film playing)
      if (R.live && !R.liveDrawn) { card = true; chase(); }
    }
    // (a print whose film was out of the layout is laid out a frame before it is shown, under the card at rest: shown at
    // once, its film had no frame to paint yet, and the print came up blank for a frame (once in ten warm landings))
    if (!card && R && R.dark && phase === 'fly') { setDark(R, false); wake = R; card = true; chase(); }
    for (const f of fxAll) if (f !== h.a && f !== h.b) { setLive(f, false); setHidden(f, false); setDark(f, false); setShift(f, ''); }
    stats.G = G; stats.Gc = Gc; stats.h = i; stats.s = s;
    if (card) {
      host(h);
      if (curH !== h || phase !== 'fly') {
        // the card takes over: from the print it leaves (live: as it is drawn now) and the print it goes to
        live = onPrint === h.a ? 'a' : onPrint === h.b ? 'b' : '';
        takeFaces(h.a, h.b, live === 'a', live === 'b');
        layer.style.visibility = 'visible';
        C.th = null; C.rest = null; C.showB = null;
      }
      curH = h; phase = 'fly'; onPrint = null; stats.phase = flying ? 'fly' : 'rest';
      setHidden(h.a, true); setHidden(h.b, true);
      // (the print it is settling onto, if its act is to play: live on the card)
      const u = flying ? clamp((s - SA) / (SE - SA)) : s >= S1 ? 1 : 0;
      // (once on, it stays on while the card is there, also when a short act (0.7 s, 1.3 s) runs out under it: its film is
      // then out of the layout, so fx-depth does not build its depth on a print no one sees, and the card shows the film)
      setLive(h.b, live !== 'b' && u >= LIVE_B && (h.b.live || actOf(h.b)), 'b');
      setLive(h.a, live !== 'a' && u <= LIVE_A && (h.a.live || actOf(h.a)), 'a');
      if (flying) wake = null;
      setDark(h.a, h.a !== wake && live !== 'a' && (!h.a.live || !actOf(h.a))); setDark(h.b, h.b !== wake && live !== 'b' && (!h.b.live || !actOf(h.b)));
      setShift(h.a, ''); setShift(h.b, '');
      drawDesk(h, flying ? s : s >= S1 ? SE : 0);
    } else {
      // on a print: the real print (held where its stage pins while its stage is not there)
      if (phase === 'fly') layer.style.visibility = 'hidden';
      curH = h; phase = 'on'; onPrint = R; stats.phase = 'on'; wake = null;
      const O = R === h.a ? h.b : h.a;
      setLive(O, false); setLive(R, false);
      setHidden(O, false); setDark(O, false); setShift(O, '');
      setHidden(R, false); setDark(R, false); setShift(R, hold);
    }
  }
  let lastPose = '';
  function drawDesk(h, s) {
    const q = poseAt(h, s);
    // (at rest it stands on whole device pixels, as the print is drawn: a fraction of a pixel softens the picture)
    const dp = devicePixelRatio || 1, snap = (v) => (q.u < 1e-6 || q.u > 1 - 1e-6 ? Math.round(v * dp) / dp : v);
    const x = snap(q.cx - C.W / 2), y = snap(q.cy - C.H / 2);
    const tf = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotateZ(${q.rz.toFixed(3)}deg) rotateY(${q.ry.toFixed(3)}deg) scale(${q.sc.toFixed(4)})`;
    if (tf !== lastPose) { lastPose = tf; cardEl.style.transform = tf; }
    // its shadows: on the paper as it stands (the print's own), lifted behind it as it flies
    const L = q.L;
    shade.style.transform = `translate3d(${x.toFixed(2)}px, ${(y + LIFT.y * L).toFixed(2)}px, 0) scaleX(${q.wf.toFixed(3)})`;
    shade.style.opacity = (1 - smooth(clamp(L * 1.6))).toFixed(3);
    lift.style.transform = `translate3d(${(x + 26 * L).toFixed(2)}px, ${(y + LIFT.y * L + 34 * L).toFixed(2)}px, 0) rotateZ(${q.rz.toFixed(3)}deg) scale(${(q.wf * q.sc * (1 + 0.03 * L)).toFixed(4)}, ${(q.sc * (1 + 0.03 * L)).toFixed(4)})`;
    lift.style.opacity = (0.95 * smooth(clamp(L * 1.3))).toFixed(3);
    // the shadows' colour: from the leaving room's to the arriving one's
    const shs = h.ga.sh.map((v, i) => Math.round(lerp(v, h.gb.sh[i], q.e))).join(', ');
    if (layer._sh !== shs) { layer._sh = shs; layer.style.setProperty('--sh', shs); }
    if (C.kind === 'a') setBoard(clamp((q.u - 0.1) / 0.7));
    else if (MIXED) setMix(clamp((q.u - 0.08) / 0.78), h.dir);
    else setTurn(q.ry);
  }

  // ------------------------------------------------------------------------------------------------ phones: the flow
  // per print (02..06): u from its place on the screen: 0 as its top comes up past the screen's foot, 1 as its middle
  // reaches 58% of the screen (it has landed)
  let flowCur = null, uc = 0;
  function flowLayout() {
    const f0 = fxAll;
    f0.forEach((f) => { f.sh = getComputedStyle(f.b.set).getPropertyValue('--sh').trim(); });
    const p = f0[1] || f0[0];
    if (!p) return;
    const pr = p.b.set.getBoundingClientRect();
    const cs = getComputedStyle(p.plate.querySelector('.print') || p.plate);
    const vs = getComputedStyle(p.plate.querySelector('video') || p.plate);
    buildCard(pr.width, pr.height, { pad: parseFloat(cs.paddingTop) || 3, rOut: cs.borderTopLeftRadius, rIn: vs.borderTopLeftRadius });
  }
  function flowFrame(y) {
    const fx = fxAll;
    let best = null;
    for (let k = 1; k < fx.length; k++) {
      const f = fx[k], b = f.b, top = b.setTop - y, Hh = b.H;
      f.u = (vh - top) / (vh * 0.42 + Hh / 2);
      if (f.u > 0 && f.u < 1 && (!best || Math.abs(top + Hh / 2 - vh / 2) < Math.abs(best.b.setTop - y + best.b.H / 2 - vh / 2))) best = f;
    }
    // (the card stays on its print until its own clock is through, whatever the scroll did meanwhile; but if the next
    // print comes up meanwhile, the card goes to it at once, so it is never seen as itself first: the print the card
    // leaves is above the screen by then, or nearly)
    if (flowCur && uc > 0 && uc < 1 && Math.abs(flowCur.u - uc) < 1.5 && (!best || best === flowCur)) best = flowCur;
    else if (flowCur && best && best !== flowCur && uc > 0 && uc < 1) {
      log('drops', [+uc.toFixed(3), Math.round(flowCur.b.setTop - y + flowCur.b.H)]);   // (tests: its clock, px of it still on screen)
    }
    fx.forEach((f) => { if (f !== best) { setLive(f, false); setHidden(f, false); setDark(f, false); } });
    const done = () => fx.forEach((f) => { f._lastU = f.u; });
    if (!best) {
      if (flowCur) { flowCur = null; layer.style.visibility = 'hidden'; }
      stats.phase = ''; done(); return;
    }
    const k = fx.indexOf(best), prev = fx[k - 1];
    if (flowCur !== best) {
      const wasU = best._lastU ?? -1;
      flowCur = best;
      if (layer.parentElement !== best.b.set) { layer.className = 'fxb fxb-flow'; best.plate.after(layer); }
      curH = { a: prev, b: best };
      // (from below: from the start of its clock; from where it had landed: from the end, live)
      live = wasU >= 1 ? 'b' : '';
      uc = wasU >= 1 ? 1 : wasU <= 0 ? 0 : clamp(best.u); fT = -1;
      takeFaces(prev, best, false, live === 'b');
      layer.style.visibility = 'visible';
      C.th = null; C.rest = null; C.showB = null;
      layer.style.setProperty('--sh', best.sh || '96, 76, 56');
    }
    const to = clamp(best.u);
    uc = follow(uc, to);
    if (uc !== to) chase();
    done();
    stats.phase = 'flow'; stats.s = uc; stats.u = best.u; stats.h = k;
    if (uc >= 1 && best.live && !best.liveDrawn) { uc = 1 - 1e-6; chase(); }   // (its act just started on the card: not yet)
    // (landed, or gone below, only where the scroll is too: the clock steps in its own frame, so just after the card
    // takes over from a landed print it is still at 1 for a frame, the card at rest on the print)
    if ((uc >= 1 && to >= 1) || (uc <= 0 && to <= 0)) {
      // (laid out a frame before it is shown, under the card at rest, as on desktops)
      if (uc >= 1 && best.dark) { setDark(best, false); chase(); return; }
      // landed (or gone below the screen): the print itself
      layer.style.visibility = 'hidden'; flowCur = null;
      setLive(best, false); setHidden(best, false); setDark(best, false);
      stats.phase = uc >= 1 ? 'on' : '';
      return;
    }
    layer.style.visibility = 'visible';
    setLive(best, live !== 'b' && uc >= LIVE_B && (best.live || actOf(best)), 'b');
    // (a print whose act plays on the card stays shown under it: from 0.85 the card stands exactly on it, and WebKit on
    // phones pauses a muted film it cannot see, which froze the card mid-act. The print's own shadows show, not the card's)
    setHidden(best, !best.live);
    setDark(best, live !== 'b' && !best.live);
    // (it comes up showing the film you left, long enough to be seen as that card, then is rebuilt or turns over; from
    // 0.85 it stands as the print itself, and lands at 1, where the beat's own film starts)
    const u = uc, L = 1 - smooth(clamp((u - 0.15) / 0.7));
    const sc = 1 + 0.03 * L, rz = -1.4 * L;
    const ry = C.kind === 'b' ? 360 * inOut3(clamp((u - 0.28) / 0.54)) : 0;
    cardEl.style.transform = `translate3d(0, ${(-10 * L).toFixed(2)}px, 0) rotateZ(${rz.toFixed(3)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    const wf = C.kind === 'b' ? Math.max(0.03, Math.abs(Math.cos(ry * DEG))) : 1;
    shade.style.transform = `scaleX(${wf.toFixed(3)})`;
    shade.style.opacity = best.live ? '0' : (1 - smooth(clamp(L * 1.6))).toFixed(3);
    lift.style.transform = `translate3d(${(16 * L).toFixed(2)}px, ${(14 * L).toFixed(2)}px, 0) rotateZ(${rz.toFixed(3)}deg) scale(${wf.toFixed(3)}, 1)`;
    lift.style.opacity = (0.9 * smooth(clamp(L * 1.3))).toFixed(3);
    if (C.kind === 'a') setBoard(clamp((u - 0.3) / 0.52));
    else if (MIXED) setMix(clamp((u - 0.22) / 0.6), 0);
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
    if (C.kind === 'a') key = `a${C.rest}|${C.flaps.map((x) => (x.th < 45 ? 0 : x.th < 135 ? 1 : 2)).join('')}|${faceKey}|${C.liveN || 0}`;
    else if (MIXED) key = `m${C.rest}|${Math.round((C.r || 0) * 24)}|${faceKey}|${C.liveN || 0}`;
    else key = `b${C.showB ? 1 : 0}|${Math.round(((Math.abs(stats.turn || 0)) % 360) / 90)}|${faceKey}|${C.liveN || 0}`;
    if (C.todo > 0) paintLater(99);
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
      } else if (MIXED) {
        if (C.rest !== 'mix') g.drawImage(C.rest === 'b' ? C.picB : C.picA, 0, 0, W, Hh);
        else if (C.mix) g.drawImage(C.mix, 0, 0, W, Hh);
        else { g.drawImage(C.picA, 0, 0, W, Hh); g.save(); g.globalAlpha = smooth(C.r || 0); g.drawImage(C.picB, 0, 0, W, Hh); g.restore(); }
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
    lastY = y;
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.msMax) stats.msMax = ms;
    // (tests: set window.__fxbTrace = [] to have every update recorded: time, scroll, the scroll's clock, the card's)
    if (window.__fxbTrace) window.__fxbTrace.push([+t0.toFixed(1), Math.round(y), +(flow ? stats.u ?? 0 : stats.G ?? 0).toFixed(4), +(flow ? uc : Gc ?? 0).toFixed(4), stats.phase, stats.h, +ms.toFixed(2)]);
  }
  function layout() {
    const t0 = performance.now();
    const wasFlow = flow, nH = H.length, card0 = C;
    flow = flowQ.matches; vw = innerWidth; vh = window.VZ?.vh || innerHeight;   // (home-story.js: on phones the large viewport's height, steady while Safari's bars move)
    laid = true;
    fxAll = beats.map(beatOf); fxAll.forEach((f, j) => { f.j = j; });
    R.classList.toggle('fxb-flowing', flow);
    if (flow) { H = []; flowLayout(); } else deskLayout();
    if (flow !== wasFlow || C !== card0 || (!flow && H.length !== nH)) {
      // (a new card, or a new order of things: from the page as it is)
      fxAll.forEach((f) => { setLive(f, false); setHidden(f, false); setDark(f, false); setShift(f, ''); });
      curH = null; flowCur = null; phase = ''; layer.style.visibility = 'hidden';
      Gc = null; onPrint = null; live = ''; uc = 0; fT = -1;
    } else if (curH && !flow) {
      // (re-measured as the page loads: the same card in the same hand-over, on the same clock)
      curH = H.find((h) => h.k === curH.k) || null;
    }
    prepaintBacks();
    dirty = true;
    stats.layoutMs = Math.max(stats.layoutMs || 0, +(performance.now() - t0).toFixed(1)); stats.layouts = (stats.layouts || 0) + 1;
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
    return f.hidden && !f.live;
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
