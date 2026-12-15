// VIBEZ · Paper Studio · the browser's bars take the page's colour.
//
// Safari 26 and later (iPhone, iPad, Mac) no longer read <meta name="theme-color">. It tints the strip over the top of
// the page (the status bar, round the Dynamic Island) and the one at the bottom (round the address bar) from a fixed
// element that touches that edge, full width and opaque, and it keeps what it sampled; with none, from body's
// background. Ours was first the loading screen (fixed, opaque, the page's bone), then the .ground sheet: bone bars over
// a teal or rose page, or over a hero whose paper has taken its film's colour.
//
// So two thin strips lie on the edges, above everything (12 px tall; 5 px of the top one and 4 px of the bottom one on
// screen, under the bars), each the colour of what is right under it. That colour is worked out the way the page is
// painted, from the top layer down to the first opaque one: backgrounds (colours and CSS gradients), the pixel of a
// picture, video or canvas there, each element's opacity and blend mode (multiply, soft-light, colour dodge...), anything
// under a mask left out; under it all the .ground sheet as it is lit (the room light's paper or the sheet's colour, the
// window light's soft-light pool and the grain, from paper.css). Body takes the top colour too (Safari's fallback, and
// what shows when the page is pulled past its ends). It looks about nine times a second while things move, and slows
// down when nothing does.
// The edge is looked at in five places across it and the bar takes the colour most of them agree on (a print or a
// prop standing in the middle of the edge is left out; the paper round it is the bar's).
// The hero's light is drawn in WebGL (the room light's paper under the grain, the stage light's two layers over the
// page), whose picture is gone once it is on screen: those canvases keep theirs while this runs (they ask EDGES, below,
// and mark themselves data-edge="gl"), and their pixels at the edges are read back once each time they draw.
// What it cannot see: another WebGL canvas (the ring's prints, a 3D scene: left out) and decoration that lets clicks
// through (pointer-events: none) is not found under the point; there the strip is the paper under them.
//
// Only where the browser tints its bars from the page: Safari on iPhone, iPad and the Mac (every iOS browser is WebKit,
// so the touch test catches them all). ?edges forces it on anywhere (window.__edges has the colours, for the checks).

const R = document.documentElement;
const ua = navigator.userAgent;
const force = /[?&]edges(&|=|$)/.test(location.search);
const touchWebKit = CSS.supports('-webkit-touch-callout', 'none');
const macSafari = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(ua);
const on = (force || touchWebKit || macSafari) && !/[?&]embed(&|=|$)/.test(location.search);
// WebKit's own blending (the soft-light below): every browser on iOS, and Safari (or any WebKit) on the Mac
const webkit = touchWebKit || (/AppleWebKit\//.test(ua) && !/Chrome\/|Chromium|Edg\/|OPR\/|Firefox/.test(ua));
// For the WebGL layers the bars should see (roomlight.js, stagelight.js): keep the drawing buffer
// (preserveDrawingBuffer: EDGES), mark the canvas data-edge="gl", and count each draw in canvas.vzDrawn.
export const EDGES = on;

const TOP_Y = 3, BOT_Y = 3;    // where Safari looks: about 4 px inside the top edge, 3 px inside the bottom one
const FAST = 110, SLOW = 420;  // ms between looks while things move / once they have been still a while

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// (the same few strings come by again and again: what was worked out from one is kept, up to a few hundred)
const memo = (f) => { const m = new Map(); return (s) => { let v = m.get(s); if (v === undefined) { if (m.size > 400) m.clear(); m.set(s, v = f(s)); } return v; }; };
const parse = memo((s) => {
  if (!s) return null;
  if (s === 'transparent') return [0, 0, 0, 0];
  const m = s.match(/-?[\d.]+(e-?\d+)?/g);
  if (!m || m.length < 3 || !/^rgba?\(/.test(s)) return null;
  return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : +m[3]];
});

// ---------------------------------------------------------------------------------------------- blending
// soft-light: WebKit (iOS 26.5, measured in the simulator over 5 grounds x 3 sources x 2 covers, plain and composited
// layers alike, 8 Dec) paints (1 - 2s)b² + 2sb, within half a level everywhere; the spec's formula, which Chrome
// follows, is the same for a dark source but darker for a light one (up to 19 levels): with it the bars came out a few
// levels darker than the paper under the window light. (multiply and colour dodge: WebKit follows the spec.)
const softLight = webkit ? (b, s) => (1 - 2 * s) * b * b + 2 * s * b
  : (b, s) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b)
    : b + (2 * s - 1) * ((b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b));
const hardLight = (b, s) => (s <= 0.5 ? b * 2 * s : b + (2 * s - 1) - b * (2 * s - 1));
const BLEND = {
  multiply: (b, s) => b * s,
  screen: (b, s) => b + s - b * s,
  overlay: (b, s) => hardLight(s, b),
  'hard-light': hardLight,
  'soft-light': softLight,
  darken: Math.min,
  lighten: Math.max,
  'color-dodge': (b, s) => (b <= 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s))),
  'color-burn': (b, s) => (b >= 1 ? 1 : s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s)),
};
// a layer (colour c, cover a, blend mode) over what is under it
const over = (under, l) => {
  const f = BLEND[l.mode];
  return under.map((b, i) => (1 - l.a) * b + l.a * (f ? f(b, l.c[i]) : l.c[i]));
};

// ---------------------------------------------------------------------------------------------- CSS gradients
// The computed background-image, one layer at a time: linear and radial gradients filling the element's box are
// worked out at the point; anything else (an image, a conic or repeating gradient, a sized or tiled layer) is not
// known, and is left out.
const splitTop = memo((s) => {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') d++; else if (ch === ')') d--;
    else if (ch === ',' && d === 0) { out.push(s.slice(st, i).trim()); st = i + 1; }
  }
  out.push(s.slice(st).trim());
  return out;
});
// a length against its reference (px): 30px, 62%, calc(100% - 30px)
const lenOf = (v, ref) => {
  const m = v.match(/^calc\((.*)\)$/);
  if (!m) return v.endsWith('%') ? parseFloat(v) / 100 * ref : parseFloat(v);
  let sum = 0, sign = 1;
  for (const t of m[1].replace(/\(|\)/g, ' ').split(/\s+/).filter(Boolean)) {
    if (t === '+' || t === '-') sign = t === '-' ? -1 : 1;
    else sum += sign * lenOf(t, ref);
  }
  return sum;
};
const words = (s) => s.match(/(?:[^\s(]+|\([^)]*\))+/g) || [];   // split on spaces outside brackets
const KEY = { left: '0%', center: '50%', right: '100%', top: '0%', bottom: '100%' };
function stopsOf(args, L) {
  const list = [];
  for (const a of args) {
    const m = a.match(/^(rgba?\([^)]*\)|transparent)\s*(.*)$/);
    if (!m) continue;                                     // a hint (a lone length): left out
    const c = parse(m[1]);
    const ps = words(m[2].trim());
    if (!ps.length) list.push({ c, p: null });
    else ps.forEach((p) => list.push({ c, p: lenOf(p, L) / L }));
  }
  if (!list.length) return null;
  if (list[0].p == null) list[0].p = 0;
  if (list[list.length - 1].p == null) list[list.length - 1].p = 1;
  let hi = -Infinity;
  list.forEach((s) => { if (s.p != null) { s.p = Math.max(s.p, hi); hi = s.p; } });
  for (let i = 1; i < list.length; i++) {
    if (list[i].p != null) continue;
    let j = i; while (list[j].p == null) j++;
    const a = list[i - 1].p, b = list[j].p;
    for (let k = i; k < j; k++) list[k].p = a + (b - a) * (k - i + 1) / (j - i + 1);
  }
  return list;
}
function stopAt(list, t) {
  if (t <= list[0].p) return list[0].c;
  for (let i = 1; i < list.length; i++) {
    if (t <= list[i].p) {
      const A = list[i - 1], B = list[i], k = B.p > A.p ? (t - A.p) / (B.p - A.p) : 1;
      const a = A.c[3] * (1 - k) + B.c[3] * k;               // premultiplied, as browsers mix gradient stops
      if (a <= 0) return [0, 0, 0, 0];
      return [0, 1, 2].map((n) => (A.c[n] * A.c[3] * (1 - k) + B.c[n] * B.c[3] * k) / a).concat(a);
    }
  }
  return list[list.length - 1].c;
}
function gradientAt(g, w, h, x, y) {
  const lin = g.match(/^linear-gradient\((.*)\)$/), rad = g.match(/^radial-gradient\((.*)\)$/);
  if (!lin && !rad) return null;
  const args = splitTop((lin || rad)[1]).slice();   // (a copy: the first may be shifted off)
  const first = /^(rgba?\(|transparent)/.test(args[0]) ? null : args.shift();
  if (lin) {
    let dx = 0, dy = 1;                                    // (to bottom)
    if (first) {
      const m = first.match(/^(-?[\d.]+)(deg|turn|rad|grad)$/);
      if (m) {
        const a = +m[1] * { deg: Math.PI / 180, turn: 2 * Math.PI, rad: 1, grad: Math.PI / 200 }[m[2]];
        dx = Math.sin(a); dy = -Math.cos(a);
      } else if (/^to /.test(first)) {
        const sx = /right/.test(first) ? 1 : /left/.test(first) ? -1 : 0, sy = /bottom/.test(first) ? 1 : /top/.test(first) ? -1 : 0;
        if (sx && sy) { const n = Math.hypot(w, h); dx = sx * h / n; dy = sy * w / n; } else { dx = sx; dy = sy; }
      } else return null;
    }
    const L = Math.abs(w * dx) + Math.abs(h * dy);
    const list = stopsOf(args, L); if (!list) return null;
    return stopAt(list, ((x - w / 2) * dx + (y - h / 2) * dy) / L + 0.5);
  }
  // radial: [shape] [size] [at position]
  const [sizePart, posPart] = (first || '').split(/\s*\bat\b\s*/);
  const pos = (posPart || '50% 50%').trim().split(/\s+/).map((v) => KEY[v] || v);
  if (pos.length === 1) pos.push('50%');
  if (/^(top|bottom)$/.test((posPart || '').trim().split(/\s+/)[0] || '')) pos.reverse();
  const cx = lenOf(pos[0], w), cy = lenOf(pos[1], h);
  const toks = (sizePart || '').trim().split(/\s+/).filter(Boolean);
  const circle = toks.includes('circle');
  const sz = toks.filter((t) => t !== 'circle' && t !== 'ellipse');
  const sideN = [cx, w - cx].map(Math.abs), sideM = [cy, h - cy].map(Math.abs);
  let rx, ry;
  if (sz.length && /\d/.test(sz[0])) {
    rx = lenOf(sz[0], w); ry = sz[1] ? lenOf(sz[1], h) : rx;
  } else {
    const kw = sz[0] || 'farthest-corner';
    const far = /farthest/.test(kw);
    const ex = far ? Math.max(...sideN) : Math.min(...sideN), ey = far ? Math.max(...sideM) : Math.min(...sideM);
    if (/side/.test(kw)) { rx = ex; ry = ey; if (circle) rx = ry = far ? Math.max(ex, ey) : Math.min(ex, ey); }
    else if (circle) { rx = ry = Math.hypot(ex, ey); }
    else { rx = ex * Math.SQRT2; ry = ey * Math.SQRT2; }
  }
  if (!(rx > 0) || !(ry > 0)) return null;
  const list = stopsOf(args, rx); if (!list) return null;
  return stopAt(list, Math.hypot((x - cx) / rx, (y - cy) / ry));
}

// ---------------------------------------------------------------------------------------------- the ground, as lit
// paper.css: .ground::before is two radial gradients under mix-blend-mode: soft-light (a pale pool of window light
// from the upper left, a shadow tone low on the right); ::after the grain at .32 (its mean: 2 % cover of a warm grey).
const GRAIN = { a: 0.32 * 0.0196, c: [161.5 / 255, 152.5 / 255, 141.4 / 255] };
const GRAIN_COVER = 0.0196;   // (the grain's mean cover at full opacity: a ::before or ::after laid with it, the menu sheet's paper)
// Under them the room light's paper where it is drawn (roomlight.js: a WebGL canvas in the sheet, faded out as the hero
// scrolls away), over the sheet's own colour.
function litGround(ground, x, y) {
  const cs = styleOf(ground);
  let c = (parse(cs.backgroundColor) || parse(styleOf(document.body).backgroundColor) || [0.925, 0.902, 0.851, 1]).slice(0, 3);
  const paper = ground.querySelector(':scope > canvas[data-edge="gl"]');
  if (paper) {
    const ps = styleOf(paper), op = +ps.opacity;
    const p = op > 0.004 && ps.visibility === 'visible' && ps.display !== 'none' ? glAt(paper, x, y) : null;
    if (p) c = over(c, { c: p, a: op, mode: 'normal' });
  }
  const w = innerWidth, h = innerHeight;
  const be = styleOf(ground, '::before');
  const mode = be.mixBlendMode, op = +be.opacity;
  const layers = be.backgroundImage === 'none' ? [] : splitTop(be.backgroundImage);
  for (let i = layers.length - 1; i >= 0; i--) {
    const g = gradientAt(layers[i], w, h, x, y);
    if (g && g[3] > 1e-4) c = over(c, { c: g, a: g[3] * op, mode });
  }
  return c.map((b, i) => b * (1 - GRAIN.a) + GRAIN.c[i] * GRAIN.a);
}

// ---------------------------------------------------------------------------------------------- a picture's pixel
const COLS = 48;   // a picture's row is read at 48 columns, one draw for every place along the edge
const probe = document.createElement('canvas');
probe.width = COLS; probe.height = 1;
let pctx = null;
// Reading a picture back is the one dear thing here (a video frame: several ms on a phone), so each element's last
// reading is kept a while: a video's 0.7 s, a canvas's 0.3 s, an image's 5 s (for the same row of it).
// A canvas that reads back empty (someone else's WebGL, whose picture is gone once on screen) is tried again only
// every 5 s; one marked data-edge="skip" (the ring's prints) never.
const TTL = { VIDEO: 700, CANVAS: 300, IMG: 5000, BLANK: 5000 };
const seen = new WeakMap();
function pictureAt(el, x, y) {
  const canvas = el.tagName === 'CANVAS';
  if (canvas && (el.dataset.edge === 'gl' || el.dataset.edge === '2d')) return glAt(el, x, y);
  if (canvas && el.dataset.edge === 'skip') return null;
  const iw = canvas ? el.width : (el.naturalWidth || el.videoWidth), ih = canvas ? el.height : (el.naturalHeight || el.videoHeight);
  if (!iw || !ih || (el.tagName === 'VIDEO' && el.readyState < 2) || (el.tagName === 'IMG' && !el.complete)) return null;
  const r = rectOf(el);
  if (r.width < 2 || r.height < 2) return null;
  const fit = styleOf(el).objectFit;
  const s = fit === 'cover' ? Math.max(r.width / iw, r.height / ih) : fit === 'contain' ? Math.min(r.width / iw, r.height / ih) : 0;
  const sx = s ? (x - r.left - (r.width - iw * s) / 2) / s : (x - r.left) / r.width * iw;
  const sy = s ? (y - r.top - (r.height - ih * s) / 2) / s : (y - r.top) / r.height * ih;
  if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) return [0, 0, 0, 0];
  const t = performance.now(), key = Math.round(sy / 8);
  let was = seen.get(el);
  const blank = canvas && was && was.blank;
  if (!was || t - was.t >= TTL[blank ? 'BLANK' : el.tagName] || was.key !== key) seen.set(el, was = { t, key, ...readRow(el, sy, iw, ih, r) });
  if (!was.d) return null;
  const i = Math.min(COLS - 1, Math.floor(sx / iw * COLS)) * 4, d = was.d;
  return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, d[i + 3] / 255];
}
// One of our own layers, its draws counted in vzDrawn: a WebGL one (data-edge="gl", drawn with preserveDrawingBuffer, the
// room and stage light) or a 2D one (data-edge="2d", the props): the row of it at the point's height, read once per
// draw, and a few pixels of it round the point (the shaders dither). Its box is its buffer, stretched.
const glRows = new WeakMap();
function glAt(el, x, y) {
  const v = el.vzDrawn | 0;
  if (!v) return null;   // (not drawn yet)
  const two = el.dataset.edge === '2d', cx2 = two ? el.getContext('2d') : null, gl = two ? null : el.getContext('webgl');
  if (two ? !cx2 : (!gl || gl.isContextLost())) return null;
  const r = rectOf(el), W = el.width, H = el.height;
  if (!inBox(r, x, y) || W < 1 || H < 1) return null;
  const row = Math.min(H - 1, Math.floor((y - r.top) / r.height * H));
  let c = glRows.get(el);
  if (!c || c.v !== v || c.W !== W || c.H !== H) glRows.set(el, c = { v, W, H, rows: new Map() });
  let px = c.rows.get(row);
  if (!px) {
    try {
      if (two) px = cx2.getImageData(0, row, W, 1).data;
      else { px = new Uint8Array(W * 4); gl.readPixels(0, H - 1 - row, W, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    } catch (e) { return null; }
    c.rows.set(row, px);
  }
  const cx = Math.min(W - 1, Math.floor((x - r.left) / r.width * W));
  const s = [0, 0, 0]; let n = 0, a = 0;
  for (let i = Math.max(0, cx - 2); i <= Math.min(W - 1, cx + 2); i++, n++) {
    const al = two ? px[i * 4 + 3] / 255 : 1;
    for (let k = 0; k < 3; k++) s[k] += px[i * 4 + k] * al;
    a += al;
  }
  return a < 1e-3 ? [0, 0, 0, 0] : [s[0] / a / 255, s[1] / a / 255, s[2] / a / 255, a / n];
}
// (The whole picture is drawn, stretched so a row of the probe is ~3 css px of it on screen, and shifted so its row at
// sy lands in the probe: no source rectangle, which would be in the picture's own pixels, not the density-corrected
// size an image from a srcset reports.)
function readRow(el, sy, iw, ih, r) {
  try {
    pctx ||= probe.getContext('2d', { willReadFrequently: true });
    pctx.clearRect(0, 0, COLS, 1);
    const rows = Math.max(2, r.height / 3);
    pctx.drawImage(el, 0, 0.5 - sy / ih * rows, COLS, rows);
    const d = pctx.getImageData(0, 0, COLS, 1).data;
    let blank = true;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 2) { blank = false; break; }
    return { d, blank };
  } catch (e) { return { d: null, blank: true }; }   // (a picture from elsewhere: nothing to read)
}

// ---------------------------------------------------------------------------------------------- what is under a point
let strips = [];
// per look: an element's style and box, its opacity down from body, and whether a mask hides it
let tick = new Map(), styles = new Map(), rects = new Map();
const styleOf = (el, pseudo) => {
  const k = pseudo ? pseudoKey(el, pseudo) : el;
  let m = styles.get(k);
  if (!m) styles.set(k, m = getComputedStyle(el, pseudo || null));
  return m;
};
const pkeys = new WeakMap();   // (an element's ::before and ::after, as keys)
const pseudoKey = (el, p) => { let o = pkeys.get(el); if (!o) pkeys.set(el, o = {}); return (o[p] ||= {}); };
const rectOf = (el) => { let r = rects.get(el); if (!r) rects.set(el, r = el.getBoundingClientRect()); return r; };
const chainOf = (el) => {
  if (!el || el === document.body || el === R) return { op: 1, mask: false };
  let v = tick.get(el);
  if (v) return v;
  const s = styleOf(el), up = chainOf(el.parentElement);
  const m = s.maskImage || s.webkitMaskImage;
  v = { op: up.op * +s.opacity, mask: up.mask || (!!m && m !== 'none') };
  tick.set(el, v);
  return v;
};
const inBox = (r, x, y) => x >= r.left && x < r.right && y >= r.top && y < r.bottom;
// a box's backgrounds at the point, top first: its gradients (filling the box, untiled), then its colour
function paintOf(s, r, x, y, op, mode, out) {
  if (s.backgroundImage !== 'none' && !/text/.test(s.backgroundClip || s.webkitBackgroundClip || '')) {
    const sizes = splitTop(s.backgroundSize);
    splitTop(s.backgroundImage).forEach((g, i) => {
      const z = sizes[i % sizes.length];
      if (z !== 'auto' && z !== 'auto auto' && z !== '100% 100%' && z !== 'cover') return;
      const c = gradientAt(g, r.width, r.height, x - r.left, y - r.top);
      if (c && c[3] > 0.01) out.push({ c, a: c[3] * op, mode });
    });
  }
  const bg = parse(s.backgroundColor);
  if (bg && bg[3] > 0.01) out.push({ c: bg, a: bg[3] * op, mode });
}
// a ::before or ::after placed absolutely over its element (the story bar's paper, a sheen): its box from its offsets
function pseudoAt(el, s, which, x, y, op, out) {
  const p = styleOf(el, which);
  if (p.content === 'none' || p.content === 'normal' || p.display === 'none' || !/absolute|fixed/.test(p.position)) return;
  if (p.backgroundImage === 'none' && !(parse(p.backgroundColor)?.[3] > 0.01)) return;
  if (s.position === 'static' && p.position === 'absolute') return;   // (placed against some other box: not known)
  const o = p.position === 'fixed' ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : rectOf(el);
  const px = (v) => (v === 'auto' ? null : parseFloat(v));
  const L = px(p.left), T = px(p.top), Rr = px(p.right), B = px(p.bottom), W = px(p.width), H = px(p.height);
  const left = L != null ? o.left + L : Rr != null && W != null ? o.left + o.width - Rr - W : null;
  const top = T != null ? o.top + T : B != null && H != null ? o.top + o.height - B - H : null;
  const w = W != null ? W : L != null && Rr != null ? o.width - L - Rr : null, h = H != null ? H : T != null && B != null ? o.height - T - B : null;
  if (left == null || top == null || !(w > 0) || !(h > 0)) return;
  const r = { left, top, width: w, height: h, right: left + w, bottom: top + h };
  if (!inBox(r, x, y) || w < innerWidth * WIDE) return;
  const mode = BLEND[p.mixBlendMode] ? p.mixBlendMode : 'normal';
  if (/grain\.png/.test(p.backgroundImage)) out.push({ c: GRAIN.c, a: GRAIN_COVER * op * +p.opacity, mode });
  paintOf(p, r, x, y, op * +p.opacity, mode, out);
}
// an element's paint at the point, top first: ::after, its picture, ::before, its backgrounds. Only what spans most of
// the screen's width counts: the bars follow the page's ground (a section, a sheet, the menu, a full-width film), not a
// card, a print or a tag sliding past under them.
const WIDE = 0.85;
function layersOf(el, x, y) {
  const ch = chainOf(el);
  if (ch.mask || ch.op < 0.01) return [];
  const s = styleOf(el);
  if (s.visibility !== 'visible') return [];
  const r = rectOf(el), wide = r.width >= innerWidth * WIDE;
  const mode = BLEND[s.mixBlendMode] ? s.mixBlendMode : 'normal', out = [];
  pseudoAt(el, s, '::after', x, y, ch.op, out);
  if (wide && /^(IMG|VIDEO|CANVAS)$/.test(el.tagName)) {
    const c = pictureAt(el, x, y);
    if (c && c[3] > 0.01) out.push({ c, a: c[3] * ch.op, mode });
  }
  pseudoAt(el, s, '::before', x, y, ch.op, out);
  if (wide) paintOf(s, r, x, y, ch.op, mode, out);
  return out;
}

// Sticky and fixed things that let clicks through (pointer-events: none: the story's bar, a veil) are not found under
// a point. The style sheets say which rules make something sticky or fixed; the elements they match are looked up
// every two seconds and taken in where they cover the point, above the page (below a higher fixed layer, at the
// bottom if they sit behind it).
let pinSel = null, pinned = [], pinnedAt = -1e9;
function pinSelector() {
  const sels = new Set(['[style*="position: fixed"]', '[style*="position:fixed"]', '[style*="sticky"]']);
  const walk = (rules) => {
    for (const r of rules) {
      if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
      if (!r.style || !/^(fixed|sticky)$/.test(r.style.position)) continue;
      for (const one of splitTop(r.selectorText)) {
        const sel = one.replace(/::?(before|after|backdrop|placeholder|marker|selection)\b.*$/, '').trim();
        try { if (sel) { document.querySelector(sel); sels.add(sel); } } catch (e) { /* (a selector this browser does not know) */ }
      }
    }
  };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) { /* (a sheet from elsewhere) */ } }
  return [...sels].join(', ');
}
// Our WebGL layers over the page (the stage light: pointer-events: none, mix-blend-mode) are made hittable while a look
// runs (.vz-hit), so each point's stack has them exactly where they are painted.
let glLayers = [];
function pinnedNow() {
  const t = performance.now();
  if (t - pinnedAt < 2000) return pinned;
  pinnedAt = t;
  pinSel ??= pinSelector();
  try {
    pinned = [...document.querySelectorAll(pinSel)].filter((el) =>
      !strips.includes(el) && !el.closest('.ground') && getComputedStyle(el).pointerEvents === 'none');
  } catch (e) { pinned = []; }
  glLayers = [...document.querySelectorAll('canvas[data-edge="gl"], canvas[data-edge="2d"]')].filter((el) => !el.closest('.ground'));
  return pinned;
}
const zOf = (el) => parseInt(styleOf(el).zIndex, 10) || 0;
const isPinned = (el) => /^(fixed|sticky)$/.test(styleOf(el).position);
// the z-index a thing found under the point is painted at among the pinned layers: that of the outermost positioned box
// with a z-index it is in, itself included (the menu: the masthead at z 75 and the sheet's paper, in the fixed sheet at
// z 70, are over the veil at 69, which was put on top of them and turned the bars grey); none for the page's flow
const pinZ = (el) => {
  let z = null;
  for (let e = el; e && e !== document.body && e !== R; e = e.parentElement) {
    const s = styleOf(e);
    if (s.position !== 'static' && s.zIndex !== 'auto') z = parseInt(s.zIndex, 10) || 0;
  }
  return z;
};

// A place on the edge: what was found under the middle of the edge (top first) that covers it, plus the pinned things
// over it. (Only boxes that span most of the width paint into the bars, and those all cross the middle: one hit test
// per edge, not one per place, the dear part of a look.)
function colourAt(x, y, hits, dbg) {
  const stack = hits.filter((el) => inBox(rectOf(el), x, y)).map((el) => ({ el, z: pinZ(el) }));   // top first
  for (const el of pinnedNow()) {
    if (stack.some((e) => e.el === el) || !inBox(rectOf(el), x, y)) continue;
    const z = zOf(el);
    let at = z < 0 ? stack.length : 0;
    if (z >= 0) while (at < stack.length && stack[at].z != null && stack[at].z > z) at++;
    stack.forEach((e, i) => { if (el.contains(e.el)) at = Math.max(at, i + 1); });   // (under its own children)
    stack.splice(at, 0, { el, z });
  }
  const layers = [];   // top first
  let base = null;
  for (const { el } of stack) {
    if (dbg) dbg.push([el.tagName + '.' + String(el.className).split(' ')[0], layersOf(el, x, y).map((l) => [l.c.map((v) => Math.round(v * 255)), +l.a.toFixed(3), l.mode])]);
    for (const l of layersOf(el, x, y)) {
      if (l.a >= 0.995 && l.mode === 'normal') { base = l.c.slice(0, 3); break; }
      layers.push(l);
    }
    if (base || layers.length > 12) break;
  }
  if (!base) {
    const ground = document.querySelector('.ground');
    base = ground ? litGround(ground, x, y) : (parse(getComputedStyle(document.body).backgroundColor) || [1, 1, 1]).slice(0, 3);
  }
  for (let i = layers.length - 1; i >= 0; i--) base = over(base, layers[i]);
  return base;
}

// The edge, looked at across its width: the colour most of the five places agree on. Each place counts by how many
// others are near it (within ~15 levels, softly), to the fourth power: a print or a prop alone in the middle of the
// edge all but drops out, two equal halves blend, and nothing flips from one look to the next.
const XS = [0.04, 0.17, 0.5, 0.83, 0.96];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function agreed(cs) {
  const w = cs.map((a) => cs.reduce((s, b) => s + Math.exp(-((dist(a, b) / 0.06) ** 2)), 0) ** 4);
  const sw = w.reduce((s, v) => s + v, 0);
  return [0, 1, 2].map((i) => cs.reduce((s, c, j) => s + c[i] * w[j], 0) / sw);
}
let parts = null;   // (for the checks: the five places' colours)
function edgeAt(y) {
  const hits = document.elementsFromPoint(innerWidth / 2, y).filter((el) => !strips.includes(el) && el !== document.body && el !== R);
  const cs = XS.map((f) => colourAt(innerWidth * f, y, hits));
  if (parts) parts.push(cs.map((c) => c.map((v) => Math.round(clamp01(v) * 255))));
  return agreed(cs);
}

// ---------------------------------------------------------------------------------------------- the strips
function boot() {
  const css = 'position:fixed;left:0;width:100%;height:12px;z-index:2147483646;pointer-events:none;contain:strict;';
  const make = (where) => {
    const d = document.createElement('div');
    d.className = 'vz-edge';
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = css + where;
    document.body.appendChild(d);
    return d;
  };
  const top = { el: make('top:-7px;'), y: () => TOP_Y, now: null, shown: '' };
  const bot = { el: make('bottom:-8px;'), y: () => innerHeight - BOT_Y, now: null, shown: '' };
  strips = [top.el, bot.el];
  const hit = document.createElement('style');
  hit.textContent = '.vz-hit { pointer-events: auto !important; }';
  document.head.appendChild(hit);
  const api = window.__edges = { top: '', bottom: '' };

  // a little easing for small drifts, so a film under the bar or a page slowly turning colour does not flicker it; a
  // real change (the loading screen lifting, a new section, the menu) is taken at once. (Safari follows a strip's
  // colour as it changes: checked in the iOS 26.5 simulator.)
  const settle = (s, target, snap) => {
    const far = !s.now || Math.hypot(...target.map((v, i) => v - s.now[i])) > 0.1;
    s.now = far || snap ? target : s.now.map((v, i) => v + (target[i] - v) * 0.6);
    const css = `rgb(${s.now.map((v) => Math.round(clamp01(v) * 255)).join(', ')})`;
    if (css === s.shown) return false;
    s.el.style.backgroundColor = css;
    s.shown = css;
    return true;
  };
  let timer = 0, still = 0, lastY = scrollY, slow = false;
  const look = () => {
    timer = 0;
    tick = new Map(); styles = new Map(); rects = new Map();
    const jumped = Math.abs(scrollY - lastY) > innerHeight * 0.6;
    const moved = scrollY !== lastY; lastY = scrollY;
    pinnedNow();
    const lift = glLayers.filter((el) => el.isConnected && getComputedStyle(el).visibility === 'visible');
    lift.forEach((el) => el.classList.add('vz-hit'));
    // the loading screen's paper coming in (loader.js hands its edge colours over the moment it starts to open): the
    // bars go to it at once and have the whole opening to follow, instead of waiting for the paper to reach the edges
    const vp = window.__vzPaper;
    let ct, cb;
    try {
      if (vp) { ct = vp.top; cb = vp.bottom; } else { ct = edgeAt(top.y()); cb = edgeAt(bot.y()); }
    } finally { lift.forEach((el) => el.classList.remove('vz-hit')); }
    const a = settle(top, ct, jumped || !!vp), b = settle(bot, cb, jumped || !!vp);
    api.top = top.shown; api.bottom = bot.shown;
    if (document.body.style.backgroundColor !== api.top) document.body.style.backgroundColor = api.top;
    still = a || b || moved ? 0 : still + 1;
    slow = still > 10;
    if (!document.hidden) timer = setTimeout(() => requestAnimationFrame(look), slow ? SLOW : FAST);
  };
  const soon = () => { if (!timer) return; clearTimeout(timer); timer = 0; requestAnimationFrame(look); };
  addEventListener('scroll', () => { still = 0; if (slow) { slow = false; soon(); } }, { passive: true });
  addEventListener('resize', soon, { passive: true });
  addEventListener('vz-paper', soon);   // (loader.js: its paper starts to come in / covers the edges)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !timer) requestAnimationFrame(look); });
  api.at = (x, y) => {   // (for the checks: the stack and its layers at a point)
    tick = new Map(); styles = new Map(); rects = new Map(); pinnedNow();
    const hits = document.elementsFromPoint(innerWidth / 2, y).filter((el) => !strips.includes(el) && el !== document.body && el !== R);
    const dbg = [], c = colourAt(x, y, hits, dbg);
    return { c: c.map((v) => Math.round(v * 255)), dbg };
  };
  api.look = () => { clearTimeout(timer); timer = 0; parts = []; look(); const p = parts; parts = null; return { top: api.top, bottom: api.bottom, parts: p }; };
  look();
  underFoot();
}

// (13 Dec, Adrian on his iPhone: pulled past the end of a page, "it reveals a white website bg between the bottom teal
// safari strip and the footer's teal bg") Safari keeps the fixed paper (.ground) where it is while the page springs back,
// so its colour (bone at the end of most pages) showed under the footer's teal sheet. Once the footer covers the lower
// part of the screen, a layer of the footer's own colour lies there over the paper and under everything else: hidden
// by the footer itself, it is only ever seen past the page's end.
function underFoot() {
  const foot = document.querySelector('.site-foot .sf-sheet');
  if (!foot) return;
  const under = document.createElement('div');
  under.className = 'vz-under';
  under.setAttribute('aria-hidden', 'true');
  under.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;contain:strict;display:none;';
  document.body.appendChild(under);
  const GAP = 48;   // (px kept between the footer's top, its rounded corners, and the layer's top)
  let q = 0, key = '';
  const check = () => {
    q = 0;
    const r = foot.getBoundingClientRect(), h = innerHeight;
    const H = Math.round(Math.min(h * 0.5, r.height - GAP));   // the screen's lower half (less under a short footer)
    // (past the end, while the page springs back, the footer is higher still: the layer stays)
    const k = H > 0 && r.top <= h - H - GAP ? `${H}|${getComputedStyle(foot).backgroundColor}` : '';
    if (k === key) return;
    key = k;
    if (k) { under.style.height = `${H}px`; under.style.backgroundColor = k.split('|')[1]; }
    under.style.display = k ? 'block' : 'none';
  };
  const queue = () => { if (!q) q = requestAnimationFrame(check); };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  queue();
}
if (on) {
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
}
