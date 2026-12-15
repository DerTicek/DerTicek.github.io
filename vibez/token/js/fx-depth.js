// VIBEZ · Paper Studio · fx-depth (7 Dec 2026): the film prints open into the film's room.
//
// Every film print of the site (a film card from assets/film/site/: its poster, its action's first frame, the frame a
// finished action stands on, and its rest loop) moves in 3D: as the eye moves, the things nearer the lens than the
// subject slide one way and the room behind the other, by as much as the film's own camera would see if it stepped
// aside. The depth is not guessed: it is the film's (tools/fx_depth renders the camera's depth of the very frames each
// card shows from the film's own Blender scenes; pack.py makes img/fx-depth/<id>-act|rest|loop.webp and
// js/fx-depth-data.js). A rest loop is those frames on an eased clock; the depth follows the same clock, frame by frame.
//
// How it looks: a calm print. The turn point sits a little behind the subject (it stands slightly proud of its print),
// the nearest paper moves about 2 % of the print's width at most. Desktop: the pointer over a print turns it fully;
// anywhere else on the page, two fifths as much. Touch screens: no permission prompts. The print's place on the screen as
// you scroll tilts it up and down (a window you walk past) and it drifts slowly side to side; where the browser already
// sends the phone's tilt (Android, or an iPhone whose page was already given motion access), the tilt drives it instead
// of the drift. While a card plays its action (things fly, morph), the depth eases out and the print is the plain video;
// it comes back on the frame the action ends on. Reduced motion: this module is never loaded (site.js).
//
// How it is drawn. The video stays on the page, untouched; a canvas is laid exactly over it (same box, corners, fit,
// opacity, transform). If anything here fails, or WebGL2 is missing, the page is as it was. Two ways, by engine
// (measured 7 Dec, NOTES-fx-depth.md):
//   shared   Chromium, Firefox: ONE WebGL2 context on an OffscreenCanvas draws each print on screen in turn and hands
//            the picture to that print's own canvas (transferToImageBitmap -> 'bitmaprenderer': no copy, 0.01 ms).
//   direct   WebKit (Safari, and every browser on iPhone and iPad): a hand-over of any kind stalls WebKit's compositor
//            (a page at 60 fps fell to 13), while a WebGL canvas that is itself on the page costs nothing extra. So a
//            small pool of WebGL canvases (2 on a phone, 4 on a desktop) is laid over the prints on screen, moving
//            from print to print as they come and go.
// A print is drawn only when something changed (its eye, its amplitude, a new video frame); on a touch screen at most
// at the film's own 30 fps. The shader steps from the nearest depth to the farthest along the eye's offset and takes
// the first surface it meets (a light parallax occlusion search, then two secant steps), so near things cover what is
// behind them and edges never stretch. Depth maps are decoded in a worker (js/fx-depth-worker.js) and uploaded a band
// of rows a frame.
//
// Hooks: site.js imports this module once (not for reduced motion or ?embed). ?fxd=off turns it off; ?fxd=depth and
// ?fxd=edges show the depth maps (tests); ?fxd=<number> scales the amplitude; ?fxd=shared / ?fxd=direct pick the way;
// ?fxd=stills keeps the depth to posters and held frames (a playing loop is the plain film); ?fxdhud puts the counters on the page; ?fxdgo=<n> scrolls to the n-th print (tests). A print inside
// [data-fx-depth="off"] is left alone, as are the Pin Ring hero and the sections other agents are rebuilding (OFF).

import DATA from './fx-depth-data.js';
import { settled, compile } from './settle.js';
import { unpack } from './unpack.js';

const Q = new URLSearchParams(location.search);
const MODE = Q.get('fxd') || '';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const UA = navigator.userAgent;
// WebKit: every touch browser on Apple's systems (the same test as edge-tint.js) and Safari on the Mac
const WEBKIT = CSS.supports('-webkit-touch-callout', 'none') || (/Macintosh/.test(UA) && /Safari\//.test(UA) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(UA));
const DIRECT = MODE === 'direct' || (WEBKIT && MODE !== 'shared');
// (8 Dec, lead, from fx-beats round three: the browser shows a film lighter than WebGL has its frames: Chrome on macOS
// with a plain 1.961 gamma into sRGB, WebKit too for frames uploaded through WebGL. So the print darkened 5-12 levels
// in the mid-tones 50-130 ms after every landing of the travelling card, and whenever the depth came back after an
// act. A film's frame is drawn in the film's tone (FILM_G); a poster is an image, shown as it is, so it stays plain.
// The same rule as fx-beats' card (Chromium and WebKit; not Firefox), so card and print agree. ?fxdtone=0 turns it off.)
const CHROMIUM = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
const FILM_G = Q.get('fxdtone') === '0' ? 1 : (CHROMIUM || WEBKIT) ? 1.961 : 1;
const STILLS = MODE === 'stills';
const IMG = new URL('../img/fx-depth/', import.meta.url).href;
const OFF = '.hero, #p-time, #problems, .ap-screens, .go-lead, #kinds, .tk-lead, .tk-read, [data-fx-depth="off"]';   // #kinds (lead, 7 Dec): going-out's accordion clips its prints; the direct (Safari) canvases would not be clipped
// a film card's file: .../film/site/[hd/]<id>-act|rest[.av1|.hevc].mp4|jpg
const CARD = /\/film\/site\/(?:hd\/)?([a-z]+(?:-[a-z]+)*?)-(act|rest)(?:\.av1|\.hevc)?\.(?:mp4|jpg)(?:[?#]|$)/;
// (fx-rewards, 8 Dec) a page's own film, one that plays a cut of its own once and holds its last frame (rewards' lead:
// the Pin Ring's points cut), names its depth card with data-fxd="<id>": its poster is the cut's first frame (<id>-act),
// the cut plays as an action (no depth) and the frame it ends on is <id>-rest
const ownCard = (v) => (v.dataset.fxd && DATA[v.dataset.fxd] ? v.dataset.fxd : null);
const LOOP = 90;                       // frames in every rest loop (tools/site_cuts/site_cuts.py LOOP), 30 fps
// The eye's full offset moves a point by (d - turn) * AMP of the picture's width (d: its disparity, 0 far .. 1 near over
// the card). The film's long lenses flatten its rooms (a suitcase 12 m away is half a metre deep), and the paper behind
// is plain: so the amplitude is that of the whole room, and the turn point sits BEHIND the subject's depth, so the
// subject itself stands a little proud of its print (it moves gently against the eye; the paper behind, with it).
const AMP = 0.055 * (+MODE > 0 ? +MODE : 1);   // (lead, 7 Dec, Adrian: "slightly more visible": was 0.042)
const BEHIND = 0.12;
const COVER = 0.45;                    // how much of the edge's travel the overscan hides (the rest clamps on plain paper)
const DPR_MAX = 2;
const ACTIVE = DIRECT ? (hover ? 4 : 2) : (hover ? 8 : 2);   // prints drawn at once (direct: the pool's size)
const TW = 360, TH = 640, BAND = 640;  // a depth tile; rows of a map uploaded per frame
const BYTES_MAX = (hover ? 96 : 32) * 1048576;   // decoded depth kept in memory (direct: to lay on another canvas)

const stats = { path: DIRECT ? 'direct' : 'shared', draws: 0, uploads: 0, frames: 0, ms: 0, msMax: 0, active: 0, prints: 0, contexts: 0, handMs: 0, colMs: 0 };
window.__fxd = stats;

const VS = `#version 300 es
out vec2 vUv;
void main() {
  // one triangle over the viewport; vUv: (0, 0) at the top left of the picture
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uCol, uDep;
uniform vec4 uTileA, uTileB;   // the two depth maps (atlas uv: offset, size) and their blend
uniform float uMix, uPivot, uZoom, uShow, uGam;   // uGam: the film's tone (1: plain)
uniform vec2 uV;               // image uv a point moves per unit of (depth - pivot)
uniform vec4 uFit;             // canvas uv -> image uv (object-fit): offset, scale
uniform int uSteps;
in vec2 vUv;
out vec4 o;
vec3 srgb(vec3 l) { return mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); }
float D(vec2 p) {
  p = clamp(p, vec2(0.0), vec2(1.0));
  return mix(texture(uDep, uTileA.xy + p * uTileA.zw).r, texture(uDep, uTileB.xy + p * uTileB.zw).r, uMix);
}
void main() {
  vec2 p = uFit.xy + vUv * uFit.zw;
  p = 0.5 + (p - 0.5) * uZoom;
  vec2 gx = dFdx(p), gy = dFdy(p);    // (the picture is sampled with the undisplaced footprint: no blurred seams)
  vec2 s = p;
  if (dot(uV, uV) > 1e-10) {
    // march from the nearest depth (1) to the farthest (0): the first surface the eye's ray meets
    float h0 = 1.0;
    vec2 s0 = p - (h0 - uPivot) * uV;
    float f0 = D(s0) - h0;
    s = s0;
    if (f0 < 0.0) {
      for (int i = 1; i <= 24; i++) {
        if (i > uSteps) break;
        float h = 1.0 - float(i) / float(uSteps);
        vec2 si = p - (h - uPivot) * uV;
        float fi = D(si) - h;
        if (fi >= 0.0) {
          float t = f0 / (f0 - fi);                       // secant between the last miss and the hit
          float hm = mix(h0, h, t);
          vec2 sm = p - (hm - uPivot) * uV;
          float fm = D(sm) - hm;                          // and once more inside the bracket
          if (fm < 0.0) { h0 = hm; f0 = fm; } else { h = hm; fi = fm; }
          t = f0 / (f0 - fi);
          s = p - (mix(h0, h, t) - uPivot) * uV;
          break;
        }
        h0 = h; f0 = fi; s = si;
      }
    }
  }
  s = clamp(s, vec2(0.0), vec2(1.0));
  vec3 c = textureGrad(uCol, s, gx, gy).rgb;
  if (uGam > 1.0) c = srgb(pow(c, vec3(uGam)));
  if (uShow > 1.5) { float e = fwidth(D(s)); c = mix(c, vec3(0.9, 0.05, 0.05), smoothstep(0.02, 0.06, e)); }   // ?fxd=edges
  else if (uShow > 0.5) c = vec3(D(s));                                                                          // ?fxd=depth
  o = vec4(c, 1.0);
}`;
// (11 Dec, the speed pass) failIfMajorPerformanceCaveat: where WebGL would be drawn in software (no GPU: SwiftShader on a
// server or a VM, a blocked GPU) there is no context and the prints stay flat, as without WebGL; on a GPU nothing changes
const GLO = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: true };

const start = () => {
  if (Q.has('fxdhud') && MODE === 'off') offHud();
  if (reduced || MODE === 'off') return;
  // (11 Dec, the speed pass) asked of the browser: a throwaway context was a GPU start-up on the page's first task
  if (!window.WebGL2RenderingContext) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet'; link.href = new URL('../css/fx-depth.css', import.meta.url).href;
  document.head.appendChild(link);

  let raf = 0, tPrev = 0, dead = false;
  const kick = () => {
    if (!raf && !dead && !document.hidden && !document.body.classList.contains('ms-open')) raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('vz:menu', kick);

  // -------------------------------------------------------------------------------------------- the depth's bytes
  // decoded once (in the worker), one byte a pixel, kept while there is room (direct: a canvas that moves to another
  // print lays them in its own context again)
  const bytes = new Map();   // url -> { w, h, px, at } | { pending } | { failed }
  let worker = null, wid = 0, held = 0;
  const waiting = new Map();
  function startWorker() {
    if (!window.OffscreenCanvas || !window.createImageBitmap) return;
    try {
      worker = new Worker(new URL('./fx-depth-worker.js', import.meta.url));
      worker.onmessage = (e) => { const b = waiting.get(e.data.id); waiting.delete(e.data.id); if (b) got(b, e.data); };
      worker.onerror = () => { worker = null; };
    } catch (e) { worker = null; }
  }
  const got = (b, d) => {
    b.pending = false;
    if (d.error || !d.px) { b.failed = true; return; }
    b.w = d.w; b.h = d.h; b.px = d.px; b.at = performance.now(); held += b.px.length;
    // (over the budget: the longest unused go; they are fetched and decoded again if a print needs them)
    if (held > BYTES_MAX) [...bytes.entries()].filter(([, x]) => x.px && x !== b).sort((x, y) => x[1].at - y[1].at)
      .forEach(([u, x]) => { if (held > BYTES_MAX) { held -= x.px.length; x.px = null; bytes.delete(u); } });
    kick();
  };
  const need = (url) => {
    let b = bytes.get(url);
    if (b) { b.at = performance.now(); return b; }
    b = { pending: true }; bytes.set(url, b);
    if (worker) { const id = ++wid; waiting.set(id, b); worker.postMessage({ id, url }); return b; }
    // (no worker: decoded here, once)
    const im = new Image(); im.src = url;
    (im.decode ? im.decode() : new Promise((r, j) => { im.onload = r; im.onerror = j; })).then(() => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, px = new Uint8Array(c.width * c.height);
      for (let i = 0, j = 0; i < px.length; i++, j += 4) px[i] = d[j];
      got(b, { w: c.width, h: c.height, px });
    }).catch(() => { b.pending = false; b.failed = true; });
    return b;
  };
  const stillUrl = (id, kind) => `${IMG}${id}-${kind}.webp`;
  const loopUrl = (id) => `${IMG}${id}-loop.webp`;

  // -------------------------------------------------------------------------------------------- a context
  const contexts = [];
  const tex = (X, mip) => {
    const gl = X.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  // (11 Dec, the speed pass) lazy: the shared context (Chromium, Firefox) links its program off the main thread and is
  // set up once that is done (X.ready); until then nothing is drawn and the prints are their plain videos. The direct
  // pool (WebKit) is made as before, all at once.
  const makeCtx = (canvas, lazy = false) => {
    const gl = canvas.getContext('webgl2', GLO);
    if (!gl) return null;
    if (lazy) {
      const X = { gl, canvas, U: {}, maps: new Map(), filling: new Set(), col: new Map(), lost: false, P: null, ready: false, failed: false };
      contexts.push(X); stats.contexts = contexts.length;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); X.lost = true; prints.forEach(hide); kick(); });
      compile(gl, VS, FS).then((prog) => { if (!X.lost) setUp(X, prog); kick(); },
        (e) => { console.warn('[fx-depth] off:', e.message); X.failed = true; kick(); });
      return X;
    }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    try {
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn('[fx-depth] off:', e.message); return null; }
    const X = { gl, canvas, U: {}, maps: new Map(), filling: new Set(), col: new Map(), lost: false, P: null, ready: false };
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); X.lost = true;
      prints.forEach((P) => { if (P.X === X) { hide(P); P.X = null; P.dep = null; } });
      X.P = null;
      if (canvas.isConnected) canvas.remove();
    });
    contexts.push(X); stats.contexts = contexts.length;
    setUp(X, prog);
    return X;
  };
  const setUp = (X, prog) => {
    const gl = X.gl, canvas = X.canvas;
    gl.useProgram(prog);
    const U = X.U;
    ['uCol', 'uDep', 'uTileA', 'uTileB', 'uMix', 'uPivot', 'uZoom', 'uShow', 'uGam', 'uV', 'uFit', 'uSteps'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.uCol, 0); gl.uniform1i(U.uDep, 1);
    gl.uniform1f(U.uShow, MODE === 'depth' ? 1 : MODE === 'edges' ? 2 : 0);
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // a first draw, so the shader's pipeline is built before a print needs it
    const t1 = tex(X, false), t2 = tex(X, false), px = new Uint8Array(4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, px.subarray(0, 1));
    gl.uniform4f(U.uTileA, 0, 0, 1, 1); gl.uniform4f(U.uTileB, 0, 0, 1, 1); gl.uniform4f(U.uFit, 0, 0, 1, 1);
    gl.uniform2f(U.uV, 0.01, 0); gl.uniform1i(U.uSteps, 4); gl.uniform1f(U.uZoom, 1);
    gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (canvas.transferToImageBitmap) canvas.transferToImageBitmap().close?.();
    gl.deleteTexture(t1); gl.deleteTexture(t2);
    X.ready = true;
  };
  // a depth map in context X: ready, or null (its bytes are on their way, or going up a band a frame)
  const mapIn = (X, url) => {
    let m = X.maps.get(url);
    if (m && m.ready) { m.used = performance.now(); return m; }
    const b = need(url);
    if (!m) { m = { ready: false, t: null, row: 0 }; X.maps.set(url, m); }
    m.used = performance.now();
    if (!m.t && b.px) {
      const gl = X.gl;
      m.t = tex(X, false); m.w = b.w; m.h = b.h; m.b = b; m.row = 0;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, b.w, b.h);
      X.filling.add(m);
    }
    return null;
  };
  const fill = (X) => {
    for (const m of X.filling) {
      const gl = X.gl, rows = Math.min(BAND, m.h - m.row);
      if (!m.b.px) { gl.deleteTexture(m.t); m.t = null; X.filling.delete(m); return true; }   // (its bytes went: again)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m.t);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.row, m.w, rows, gl.RED, gl.UNSIGNED_BYTE, m.b.px.subarray(m.row * m.w, (m.row + rows) * m.w));
      stats.uploads++;
      m.row += rows;
      if (m.row >= m.h) { m.ready = true; m.b = null; X.filling.delete(m); }
      return true;
    }
    return false;
  };
  // maps no print near the screen has used for a while are let go (the GPU's memory)
  const sweep = (X, now) => {
    for (const [url, m] of X.maps) if (now - m.used > (DIRECT ? 2000 : 8000)) {
      if (m.t) X.gl.deleteTexture(m.t);
      m.t = null; m.ready = false;          // (a print still holding it as its last depth draws nothing with it)
      X.filling.delete(m); X.maps.delete(url);
    }
  };
  // the picture (a video frame or a poster) into this print's colour texture in context X; false: not this frame
  const putColour = (X, P, src, check) => {
    const gl = X.gl, t0 = performance.now();
    let c = X.col.get(P);
    // (direct: a canvas moving to another print keeps its last print's texture, filled anew)
    if (!c) { c = { t: X.spare || tex(X, true), key: '' }; X.spare = null; X.col.set(P, c); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t);
    if (check) while (gl.getError()) { /* (clear) */ }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    c.film = src.tagName === 'VIDEO';   // (a film's frame is drawn in the film's tone, a poster plain)
    // (the first upload of a new picture is checked: asking the GPU on every frame would stall it)
    if (check && gl.getError()) return false;
    gl.generateMipmap(gl.TEXTURE_2D);
    stats.colMs += performance.now() - t0; stats.uploads++;
    return true;
  };

  // the shared context, or the direct pool's first two canvases (made while the page settles)
  // (11 Dec, the speed pass) The shared context is no longer made as the module starts (a GPU start-up and a shader
  // link in the page's first seconds: 40-400 ms of main thread measured, more on a slow phone). It is made once the
  // page has settled (js/settle.js) and a print is near the screen, or on its own a moment after that, so it is warm
  // before the first print is scrolled to. Until then the prints are their plain films, as they are without WebGL.
  let shared = null, HANDOVER = false, gate = false, sharedFailed = false;
  const OFFSCREEN = !DIRECT && !!window.OffscreenCanvas && MODE !== 'copy';
  if (!DIRECT) {
    HANDOVER = OFFSCREEN && typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function';
    stats.path = HANDOVER ? 'shared' : 'shared-copy';
  }
  const makeShared = () => {
    if (shared || sharedFailed) return shared;
    let glc = null;
    try {
      if (OFFSCREEN) glc = new OffscreenCanvas(2, 2);
      else { glc = document.createElement('canvas'); glc.width = glc.height = 2; }
      shared = makeCtx(glc, true);
    } catch (e) { shared = null; }
    if (!shared) { sharedFailed = true; return null; }
    prints.forEach((P) => { P.X = shared; });
    return shared;
  };
  if (!DIRECT) settled.then(() => {
    gate = true; kick();
    // warm: made in a quiet moment even with no print near yet, so the first one scrolled to does not wait for it
    setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(() => { if (!dead && prints.size && makeShared()) kick(); }, { timeout: 4000 }), 2500);
  });
  const newCanvas = () => { const c = document.createElement('canvas'); c.className = 'fxd'; c.setAttribute('aria-hidden', 'true'); return c; };
  const pool = () => contexts.filter((X) => !X.lost && X !== shared);
  if (DIRECT) (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => { while (pool().length < Math.min(2, ACTIVE, prints.size)) if (!makeCtx(newCanvas())) break; });

  // -------------------------------------------------------------------------------------------- the prints
  const prints = new Map();   // video -> print
  const io = new IntersectionObserver((ens) => ens.forEach((en) => {
    const P = prints.get(en.target); if (!P) return;
    P.near = en.isIntersecting;
    if (P.near) { need(loopUrl(P.id)); need(stillUrl(P.id, 'rest')); if (P.card.act) need(stillUrl(P.id, 'act')); }
    kick();
  }), { rootMargin: '25% 0px' });
  const ro = new ResizeObserver((ens) => ens.forEach((en) => { const P = prints.get(en.target); if (P) { P.boxDirty = true; kick(); } }));

  const cardOf = (v) => {
    if (ownCard(v)) return ownCard(v);
    for (const u of [v.dataset.src, v.currentSrc, v.getAttribute('src'), v.getAttribute('poster')]) {
      const m = u && CARD.exec(u);
      if (m && DATA[m[1]]) return m[1];
    }
    return null;
  };
  const add = (v) => {
    if (!(v instanceof HTMLVideoElement) || prints.has(v) || v.dataset.scrub !== undefined || v.closest(OFF)) return;
    const id = cardOf(v); if (!id) return;
    const P = { v, id, card: DATA[id], own: !!ownCard(v), near: false, shown: false, boxDirty: true, X: null, c: null, ctx: null,
      amp: 0, ex: 0, ey: 0, phase: Math.random() * 6.28, mediaTime: -1, rvfc: 0, lastDraw: '', lastDrawT: 0 };
    if (!DIRECT) {
      P.c = newCanvas();
      v.after(P.c);
      P.ctx = (HANDOVER && P.c.getContext('bitmaprenderer')) || P.c.getContext('2d', { alpha: false });
      if (!P.ctx) { P.c.remove(); return; }
      P.X = shared;   // (null until the shared context is made: makeShared() hands it to every print)
    }
    if (!prints.size) startWorker();
    prints.set(v, P);
    v.__fxd = P;                                       // (fx-echo reads the eye, phone drift included)
    stats.prints = prints.size;
    io.observe(v); ro.observe(v);
    ['play', 'playing', 'pause', 'seeked', 'ended', 'emptied', 'loadeddata'].forEach((t) => v.addEventListener(t, () => {
      if (t === 'emptied') P.played = false;
      if (t === 'playing') P.played = true;
      kick();
    }));
  };
  // videos a page fills later (a source set by its own script): their first load or play brings them in
  ['loadstart', 'play'].forEach((t) => document.addEventListener(t, (e) => add(e.target), true));

  const disp = (P) => (DIRECT ? P.X && P.X.canvas : P.c);
  const hide = (P) => { if (P.shown) { const c = disp(P); if (c) c.style.visibility = 'hidden'; P.shown = false; } };
  const show = (P) => { if (!P.shown) { const c = disp(P); if (c) c.style.visibility = 'visible'; P.shown = true; } };

  // the canvas takes the video's box, corners, fit and transform: read in the frame's read pass, written in its write
  // pass (each print's read after the last one's writes laid the page out again: one frame of 489 ms on the home page)
  const fitRead = (P) => {
    const v = P.v, cs = getComputedStyle(v), par = v.parentElement, ps = getComputedStyle(par);
    const w = parseFloat(cs.width) || v.offsetWidth, h = parseFloat(cs.height) || v.offsetHeight;
    const pl = parseFloat(ps.paddingLeft), pt = parseFloat(ps.paddingTop), pr = parseFloat(ps.paddingRight), pb = parseFloat(ps.paddingBottom);
    // the usual print: the video fills its (positioned) parent's content box. The canvas is laid on the same box by
    // the same numbers, to the fraction of a pixel (offsets are rounded: half a pixel of the video would show)
    const fills = v.offsetParent === par && Math.abs(v.offsetLeft - pl) < 1 && Math.abs(v.offsetTop - pt) < 1
      && Math.abs(w - (par.clientWidth - pl - pr)) < 1 && Math.abs(h - (par.clientHeight - pt - pb)) < 1;
    const b = fills ? { left: `${pl}px`, top: `${pt}px`, width: `calc(100% - ${pl + pr}px)`, height: `calc(100% - ${pt + pb}px)` }
      : { left: `${v.offsetLeft}px`, top: `${v.offsetTop}px`, width: `${w}px`, height: `${h}px` };
    b.borderRadius = cs.borderRadius;
    b.transform = cs.transform === 'none' ? '' : cs.transform;
    b.transformOrigin = cs.transformOrigin;
    b.zIndex = cs.zIndex === 'auto' ? '' : cs.zIndex;
    const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
    b.pw = Math.max(2, Math.round(w * dpr)); b.ph = Math.max(2, Math.round(h * dpr));
    P.box = b; P.fit = cs.objectFit; P.pos = cs.objectPosition; P.boxDirty = false;
  };
  const fitWrite = (P) => {
    const b = P.box, c = disp(P);
    if (!b || !c) return;
    for (const k of ['left', 'top', 'width', 'height', 'borderRadius', 'transform', 'transformOrigin', 'zIndex']) if (c.style[k] !== b[k]) c.style[k] = b[k];
    if (c.width !== b.pw || c.height !== b.ph) { c.width = b.pw; c.height = b.ph; P.lastDraw = ''; }
    P.box = null;
  };
  // canvas uv -> image uv for the video's object-fit (cover / contain / fill) and object-position
  const fitUv = (P, W, H, iw, ih) => {
    const B = W / H, A = iw / ih;
    const pos = (P.pos || '50% 50%').split(' ').map((s) => (s.endsWith('%') ? parseFloat(s) / 100 : 0.5));
    if (P.fit === 'fill') return [0, 0, 1, 1];
    const cover = P.fit !== 'contain';
    if ((B > A) === cover) { const sy = A / B; return [0, (1 - sy) * pos[1], 1, sy]; }
    const sx = B / A; return [(1 - sx) * pos[0], 0, sx, 1];
  };

  // what the element shows now: { col: 'video' | poster url, dep: map url, tile, tileB, mix } or null; action: an
  // action under way (no depth: the print is the plain video)
  const state = (P) => {
    const v = P.v, cur = v.currentSrc || v.getAttribute('src') || '';
    const m = cur && (P.own ? [cur, P.id, 'act'] : CARD.exec(cur));
    // (a film not played since it was given its file shows its poster: the same picture as its first frame, and one
    // a browser can always hand to WebGL. Nor is a frame read before the browser has said it put one of this file on
    // screen: WebKit answers "bad image data")
    const fresh = !P.played && v.paused && v.currentTime < 0.02;
    const framed = v.requestVideoFrameCallback ? P.frameSrc === cur : v.readyState >= 3;
    if (cur && v.readyState >= 2 && m && !fresh && framed) {
      if (m[2] === 'act') return v.ended ? { col: 'video', dep: stillUrl(P.id, 'rest') } : { col: 'video', dep: null, action: true };
      // (?fxd=stills: the brief's first plan, depth on posters and held frames only; a playing loop is the plain film)
      if (STILLS && !v.paused) return { col: 'video', dep: null, action: true };
      // the rest loop: the frame on show -> the window's frame on the eased clock (site_cuts.rest)
      const t = !v.paused && P.mediaTime >= 0 ? P.mediaTime : v.currentTime;
      const k = ((Math.round(t * 30) % LOOP) + LOOP) % LOOP, n = P.card.n;
      if (k === 0 || n < 2) return { col: 'video', dep: stillUrl(P.id, 'rest') };
      const s = (n - 1) * (1 - Math.cos(2 * Math.PI * k / LOOP)) / 2;
      const i = Math.min(Math.floor(s), n - 2);
      return { col: 'video', dep: loopUrl(P.id), tile: i, tileB: i + 1, mix: s - i };
    }
    // the poster: an action's first frame or the rest's (a held blob: the rest's first frame, site.js swapFilm)
    const p = v.getAttribute('poster') || '';
    const pm = p && (P.own ? [p, P.id, 'act'] : CARD.exec(p));
    if (pm) return { col: p, dep: stillUrl(P.id, pm[2] === 'act' && P.card.act ? 'act' : 'rest') };
    if (p.startsWith('blob:')) return { col: p, dep: stillUrl(P.id, 'rest') };
    return null;
  };
  const tileUv = (m, i) => {
    if (i === undefined) return [0, 0, 1, 1];
    const cols = Math.round(m.w / TW), tw = TW / m.w, th = TH / m.h;
    return [(i % cols) * tw, Math.floor(i / cols) * th, tw, th];
  };

  // -------------------------------------------------------------------------------------------- the eye
  let px = -1, py = -1, pIn = false;
  if (hover) {
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX; py = e.clientY; pIn = true; kick(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pIn = false; kick(); });
    addEventListener('blur', () => { pIn = false; kick(); });
  }
  // the phone's tilt, only if the browser already sends it (no permission is ever asked for here)
  let tilt = null, tb = 0, tg = 0, tiltAt = 0;
  if (!hover) {
    addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      const now = performance.now();
      if (!tilt) { tb = e.beta; tg = e.gamma; }
      // the hand's resting angle is followed slowly, so only a change of tilt turns the print
      const k = Math.min(1, (now - tiltAt) / 2500); tb += (e.beta - tb) * k * 0.5; tg += (e.gamma - tg) * k * 0.5;
      tilt = { x: Math.max(-1, Math.min(1, (e.gamma - tg) / 12)), y: Math.max(-1, Math.min(1, (e.beta - tb) / 12)) };
      tiltAt = now; kick();
    }, { passive: true });
    addEventListener('scroll', () => kick(), { passive: true });
  }
  const clamp1 = (x) => Math.max(-1, Math.min(1, x));
  // where the eye is relative to print P (-1 .. 1 each way: +x right, +y down), before easing
  const eyeOf = (P, r, now, vw, vh) => {
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (hover) {
      if (!pIn) return [0, 0];
      const lx = (px - cx) / (r.width / 2), ly = (py - cy) / (r.height / 2);
      if (Math.abs(lx) <= 1 && Math.abs(ly) <= 1) return [lx, ly];
      // anywhere else on the page: two fifths as much, toward the pointer (lead, 7 Dec: was a third)
      return [clamp1((px - cx) / (vw * 0.5)) * 0.4, clamp1((py - cy) / (vh * 0.5)) * 0.4];
    }
    // touch: the print's place on the screen (the eye at the screen's middle), and a slow drift or the tilt
    const sy = clamp1((vh / 2 - cy) / (vh * 0.6));
    const t = now / 1000;
    const tl = tilt && now - tiltAt < 1500 ? tilt : null;
    const dx = tl ? tl.x : 0.75 * Math.sin(t * 2 * Math.PI / 9.5 + P.phase);
    const dy = tl ? tl.y * 0.5 : 0.18 * Math.sin(t * 2 * Math.PI / 13.7 + P.phase * 1.7);
    return [clamp1(dx), clamp1(-sy * 0.75 + dy)];
  };

  // a playing video tells us each frame it presents (its media time: which frame of the loop is on show)
  const watchFrames = (P) => {
    const v = P.v;
    if (!v.requestVideoFrameCallback) {
      if (v.currentTime !== P.lastT) { P.lastT = v.currentTime; P.mediaTime = v.currentTime; P.frameNew = true; P.frameSrc = v.currentSrc; }
      return;
    }
    if (P.rvfc) return;
    P.rvfc = v.requestVideoFrameCallback((_, meta) => {
      P.rvfc = 0; P.mediaTime = meta.mediaTime; P.frameNew = true; P.frameSrc = v.currentSrc; kick();
      if (P.near && !v.paused) watchFrames(P);
    });
  };

  // direct: a print takes a free canvas of the pool (or a new one, up to ACTIVE), laid after its video
  const acquire = (P) => {
    let X = pool().find((x) => !x.P);
    if (!X && pool().length < ACTIVE) X = makeCtx(newCanvas());
    if (!X) return;
    X.P = P; P.X = X; P.shown = false; P.amp = 0; P.dep = null; P.lastDraw = ''; P.boxDirty = true;
    X.canvas.style.visibility = 'hidden';
    P.v.after(X.canvas);
    // (the canvas's box is read in the next frame's read pass, before it is shown)
  };
  const release = (P) => {
    const X = P.X;
    hide(P);
    if (X) {
      const c = X.col.get(P);
      if (c) { if (X.spare) X.gl.deleteTexture(X.spare); X.spare = c.t; X.col.delete(P); }
      X.P = null; if (X.canvas.isConnected) X.canvas.remove();
    }
    P.X = null; P.dep = null; P.amp = 0;
  };

  // -------------------------------------------------------------------------------------------- the frame
  function frame(now) {
    raf = 0;
    const t0 = performance.now();
    const dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 1 / 60); tPrev = now;
    const vw = innerWidth, vh = innerHeight;
    let busy = false;
    if (!DIRECT && !shared) {
      if (!gate) return;                                // (the page is still settling: the plain films show)
      let any = false; for (const P of prints.values()) if (P.near) { any = true; break; }
      if (!any) return;                                 // (nothing near: the observer kicks again when a print comes)
      if (!makeShared()) { dead = true; prints.forEach(hide); return; }
    }
    if (!DIRECT && (shared.lost || shared.failed)) { dead = true; prints.forEach(hide); return; }
    for (const X of DIRECT ? pool() : [shared]) { if (fill(X)) busy = true; sweep(X, now); }

    // reads first (layout, computed style) for every print near the screen; then the writes
    const near = [];
    for (const P of prints.values()) {
      P.rect = null;
      if (!P.near || !P.v.isConnected) continue;
      const r = P.v.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.width < 8) continue;
      const vcs = getComputedStyle(P.v);
      P.rect = r; P.vop = vcs.opacity; P.vvis = vcs.visibility;
      if (P.boxDirty) fitRead(P);
      near.push(P);
    }
    // the prints drawn: the most on screen first
    const vis = (P) => Math.max(0, Math.min(vh, P.rect.bottom) - Math.max(0, P.rect.top)) * P.rect.width;
    near.sort((a, b) => vis(b) - vis(a));
    const on = near.slice(0, ACTIVE);
    const onSet = new Set(on);
    for (const P of prints.values()) if (!onSet.has(P)) { hide(P); P.amp = 0; if (DIRECT && P.X) release(P); }
    // direct: each print drawn borrows a canvas of the pool (a new one only while the pool is not full)
    if (DIRECT) for (const P of on) if (!P.X) { acquire(P); busy = true; }

    let active = 0;
    for (const P of on) {
      const v = P.v, r = P.rect, X = P.X;
      if (!X || X.lost || P.boxDirty) continue;          // (a canvas just laid: its box is read next frame)
      if (!X.ready) continue;                           // (its program is still linking: kick() comes when it is done)
      if (!v.paused) watchFrames(P);
      if (P.box) fitWrite(P);
      active++;
      const S = state(P);
      const dep = S && S.dep ? mapIn(X, S.dep) : null;
      if (S && S.dep && !dep) busy = true;            // (its map is on its way)
      // the amplitude: in (calm) where there is a depth for what is on show, out (quick) during an action
      const target = dep && !S.action ? 1 : 0;
      P.amp += (target - P.amp) * Math.min(1, dt * (target > P.amp ? 1.6 : 12));
      if (Math.abs(target - P.amp) < 0.002) P.amp = target;
      if (P.amp !== target) busy = true;
      // the eye, eased (a soft spring: the print follows, never jumps)
      const [tx, ty] = eyeOf(P, r, now, vw, vh);
      const ek = Math.min(1, dt * (hover ? 5.5 : 3.2));
      P.ex += (tx - P.ex) * ek; P.ey += (ty - P.ey) * ek;
      if (Math.abs(tx - P.ex) + Math.abs(ty - P.ey) < 0.0005) { P.ex = tx; P.ey = ty; } else busy = true;
      if (!hover) busy = true;                          // (touch: the drift never rests)
      // the canvas follows the video's own opacity and visibility (pages fade and hide their films)
      const c = disp(P);
      if (c.style.opacity !== P.vop) c.style.opacity = P.vop;
      if (P.vvis === 'hidden') { hide(P); continue; }
      // with no depth (an action easing out keeps the last one), or nothing to draw: the element itself
      if (dep) { P.dep = dep; P.tile = S.tile; P.tileB = S.tileB; P.mix = S.mix; }
      if (!S || !P.dep || !P.dep.ready || (P.amp < 0.003 && target === 0)) { hide(P); continue; }
      // the colour: the video's frame, or its poster
      let iw = 720, ih = 1280;
      const ck = X.col.get(P);
      if (S.col === 'video') {
        const key = `v:${v.currentSrc}`;
        if (!ck || ck.key !== key || P.frameNew || (v.paused && P.vT !== v.currentTime)) {
          let ok = false;
          try { ok = putColour(X, P, v, !ck || ck.key !== key); } catch (e) { ok = false; }
          if (!ok) { if (ck) ck.key = ''; hide(P); busy = true; continue; }
          X.col.get(P).key = key; P.frameNew = false; P.vT = v.currentTime; P.lastDraw = '';
        }
        iw = v.videoWidth || iw; ih = v.videoHeight || ih;
      } else {
        const key = `p:${S.col}`;
        if (!ck || ck.key !== key) {
          if (!P.poster || P.poster.col !== S.col) {
            if (P.poster && P.poster.pic && P.poster.pic.close) P.poster.pic.close();
            const po = { col: S.col, pic: null, w: 0, h: 0 };
            P.poster = po;
            // (uploaded once decoded, and as a bitmap: WebKit refuses a picture that is loaded but not yet decoded, and
            // an element is decoded again on the upload, 7-15 ms in the frame a print comes on screen)
            // (15 Dec: made in a worker; from the element it was unpacked here, 10-25 ms as each print came in. WebKit keeps
            // the element, which it was measured with)
            const viaImg = () => {
              const im = new Image(); im.src = S.col;
              return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
                .then(() => (window.createImageBitmap ? createImageBitmap(im).catch(() => im) : im));
            };
            (WEBKIT ? viaImg() : unpack(S.col).catch(viaImg))
              .then((pic) => { if (P.poster !== po) { if (pic.close) pic.close(); return; } po.w = pic.naturalWidth || pic.width; po.h = pic.naturalHeight || pic.height; po.pic = pic; kick(); })
              .catch(() => {});
          }
          if (!P.poster.pic || !putColour(X, P, P.poster.pic, true)) { hide(P); continue; }
          X.col.get(P).key = key; P.lastDraw = '';
        }
        iw = P.poster.w || iw; ih = P.poster.h || ih;
      }
      // draw only if something changed; on a touch screen at the film's own 30 fps (the drift and the tilt are slow)
      const W = c.width, H = c.height;
      const key = `${X.col.get(P).key}|${P.amp.toFixed(4)}|${P.ex.toFixed(4)}|${P.ey.toFixed(4)}|${P.tile}|${(P.mix || 0).toFixed(3)}|${W}x${H}`;
      if (key === P.lastDraw || (!hover && P.lastDraw && now - P.lastDrawT < 30)) { show(P); continue; }
      P.lastDraw = key; P.lastDrawT = now;
      draw(X, P, W, H, iw, ih);
      show(P);
    }
    stats.active = active;
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.msMax) stats.msMax = ms;
    if (busy) kick();
  }

  const draw = (X, P, W, H, iw, ih) => {
    const gl = X.gl, U = X.U;
    if (!DIRECT) {
      if (HANDOVER) { if (X.canvas.width !== W || X.canvas.height !== H) { X.canvas.width = W; X.canvas.height = H; } }
      else if (X.canvas.width < W || X.canvas.height < H) { X.canvas.width = Math.max(X.canvas.width, W); X.canvas.height = Math.max(X.canvas.height, H); }
    }
    gl.viewport(0, 0, W, H);
    const col = X.col.get(P);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, col.t);
    gl.uniform1f(U.uGam, col.film ? FILM_G : 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.dep.t);
    const ta = tileUv(P.dep, P.tile), tb = P.tileB === undefined ? ta : tileUv(P.dep, P.tileB);
    gl.uniform4f(U.uTileA, ta[0], ta[1], ta[2], ta[3]);
    gl.uniform4f(U.uTileB, tb[0], tb[1], tb[2], tb[3]);
    gl.uniform1f(U.uMix, P.tileB === undefined ? 0 : P.mix || 0);
    const pivot = Math.max(0.05, P.card.pivot - BEHIND);
    gl.uniform1f(U.uPivot, pivot);
    // the eye to the right moves near things left, the room behind right (y the same, in the picture's pixels)
    const a = AMP * P.amp, Vx = -a * P.ex, Vy = -a * P.ey * (iw / ih);
    gl.uniform2f(U.uV, Vx, Vy);
    gl.uniform1f(U.uZoom, 1 - 2 * AMP * Math.max(pivot, 1 - pivot) * COVER * P.amp);
    const f = fitUv(P, W, H, iw, ih);
    gl.uniform4f(U.uFit, f[0], f[1], f[2], f[3]);
    // steps: about one per 1.5 device pixels of the largest travel
    gl.uniform1i(U.uSteps, Math.max(4, Math.min(24, Math.ceil(Math.hypot(Vx * W / f[2], Vy * H / f[3]) / 1.5))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stats.draws++;
    if (DIRECT) return;
    const t1 = performance.now();
    if (HANDOVER) {
      const bm = X.canvas.transferToImageBitmap();
      if (P.ctx.transferFromImageBitmap) P.ctx.transferFromImageBitmap(bm);
      else { P.ctx.drawImage(bm, 0, 0); bm.close(); }
    } else P.ctx.drawImage(X.canvas, 0, X.canvas.height - H, W, H, 0, 0, W, H);
    stats.handMs += performance.now() - t1;
  };

  // ?fxdgo=<n>: (tests) the n-th print is scrolled to the middle of the screen once the page has settled
  if (Q.has('fxdgo')) setTimeout(() => [...prints.values()][+Q.get('fxdgo') || 0]?.v.scrollIntoView({ block: 'center' }), 1800);
  if (Q.has('fxdhud')) hud();
  document.querySelectorAll('video').forEach(add);
  addEventListener('resize', () => { prints.forEach((P) => { P.boxDirty = true; }); kick(); });
  // layout can move a video without resizing it (a section reflows): its box is read again now and then
  setInterval(() => {
    if (!prints.size) return;
    prints.forEach((P) => { if (P.near) P.boxDirty = true; });
    kick();
  }, 1000);
  kick();
};

// ?fxdhud: the counters on the page (a phone has no console); with ?fxd=off, the page's own frame rate
const hudEl = () => {
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:8px;top:72px;z-index:99999;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.72);color:#fff;border-radius:6px;pointer-events:none';
  document.body.appendChild(el);
  return el;
};
const pageFps = () => { const o = { n: 0 }; const f = () => { o.n++; requestAnimationFrame(f); }; requestAnimationFrame(f); return o; };
function offHud() {
  const el = hudEl(), pf = pageFps(); let n0 = 0, t0 = performance.now();
  setInterval(() => { const t = performance.now(); el.textContent = `fx-depth off\npage fps ${(1000 * (pf.n - n0) / (t - t0)).toFixed(0)}`; n0 = pf.n; t0 = t; }, 1000);
  setTimeout(() => document.querySelectorAll('video[data-src]')[+Q.get('fxdgo') || 0]?.scrollIntoView({ block: 'center' }), 1800);
}
function hud() {
  const el = hudEl(), pf = pageFps();
  let last = { ...stats }, n0 = 0, t0 = performance.now();
  setInterval(() => {
    const t = performance.now(), s = stats, f = s.frames - last.frames || 1, d = s.draws - last.draws || 1;
    el.textContent = `fx-depth ${s.path}  contexts ${s.contexts}\npage fps ${(1000 * (pf.n - n0) / (t - t0)).toFixed(0)}  draws/s ${(1000 * (s.draws - last.draws) / (t - t0)).toFixed(0)}  active ${s.active}\njs/frame ${((s.ms - last.ms) / f).toFixed(2)} ms (max ${s.msMax.toFixed(0)})\nhand-over ${((s.handMs - last.handMs) / d).toFixed(2)} ms  uploads/s ${s.uploads - last.uploads}`;
    last = { ...s }; n0 = pf.n; t0 = t;
  }, 1000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
