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
// picture, video or canvas there, each element's opacity and blend mode (multiply, soft-light...), anything under a mask
// left out; under it all the .ground sheet as it is lit (its colour, the window light's soft-light pool and the grain,
// from paper.css). Body takes the top colour too (Safari's fallback, and what shows when the page is pulled past its
// ends). It looks about nine times a second while things move, and slows down when nothing does.
// What it cannot see: a WebGL canvas (its picture is gone once it is on screen) and decoration that lets clicks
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

const TOP_Y = 3, BOT_Y = 3;    // where Safari looks: about 4 px inside the top edge, 3 px inside the bottom one
const FAST = 110, SLOW = 420;  // ms between looks while things move / once they have been still a while

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const parse = (s) => {
  if (!s) return null;
  if (s === 'transparent') return [0, 0, 0, 0];
  const m = s.match(/-?[\d.]+(e-?\d+)?/g);
  if (!m || m.length < 3 || !/^rgba?\(/.test(s)) return null;
  return [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : +m[3]];
};

// ---------------------------------------------------------------------------------------------- blending
const softLight = (b, s) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b)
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
const splitTop = (s) => {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(') d++; else if (ch === ')') d--;
    else if (ch === ',' && d === 0) { out.push(s.slice(st, i).trim()); st = i + 1; }
  }
  out.push(s.slice(st).trim());
  return out;
};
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
  const args = splitTop((lin || rad)[1]);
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
function litGround(ground, x, y) {
  const cs = getComputedStyle(ground);
  let c = (parse(cs.backgroundColor) || parse(getComputedStyle(document.body).backgroundColor) || [0.925, 0.902, 0.851, 1]).slice(0, 3);
  const w = innerWidth, h = innerHeight;
  const be = getComputedStyle(ground, '::before');
  const mode = be.mixBlendMode, op = +be.opacity;
  const layers = be.backgroundImage === 'none' ? [] : splitTop(be.backgroundImage);
  for (let i = layers.length - 1; i >= 0; i--) {
    const g = gradientAt(layers[i], w, h, x, y);
    if (g && g[3] > 1e-4) c = over(c, { c: g, a: g[3] * op, mode });
  }
  return c.map((b, i) => b * (1 - GRAIN.a) + GRAIN.c[i] * GRAIN.a);
}

// ---------------------------------------------------------------------------------------------- a picture's pixel
const probe = document.createElement('canvas');
probe.width = probe.height = 1;
let pctx = null;
// Reading a picture back is the one dear thing here (a video frame: several ms on a phone), so each element's last
// reading is kept a while: a video's 0.7 s, a canvas's 0.3 s, an image's 5 s (for the same spot of it).
const TTL = { VIDEO: 700, CANVAS: 300, IMG: 5000 };
const seen = new WeakMap();
function pictureAt(el, x, y) {
  const canvas = el.tagName === 'CANVAS';
  const iw = canvas ? el.width : (el.naturalWidth || el.videoWidth), ih = canvas ? el.height : (el.naturalHeight || el.videoHeight);
  if (!iw || !ih || (el.tagName === 'VIDEO' && el.readyState < 2) || (el.tagName === 'IMG' && !el.complete)) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  const fit = getComputedStyle(el).objectFit;
  const s = fit === 'cover' ? Math.max(r.width / iw, r.height / ih) : fit === 'contain' ? Math.min(r.width / iw, r.height / ih) : 0;
  const sx = s ? (x - r.left - (r.width - iw * s) / 2) / s : (x - r.left) / r.width * iw;
  const sy = s ? (y - r.top - (r.height - ih * s) / 2) / s : (y - r.top) / r.height * ih;
  if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) return [0, 0, 0, 0];
  const t = performance.now(), key = `${Math.round(sx / 8)},${Math.round(sy / 8)}`, was = seen.get(el);
  if (was && t - was.t < TTL[el.tagName] && (el.tagName !== 'IMG' || was.key === key)) return was.c;
  const c = readPixel(el, sx, sy, iw, r);
  seen.set(el, { t, key, c });
  return c;
}
function readPixel(el, sx, sy, iw, r) {
  try {
    pctx ||= probe.getContext('2d', { willReadFrequently: true });
    pctx.clearRect(0, 0, 1, 1);
    const k = Math.max(1, Math.min(4, iw / r.width * 3));
    pctx.drawImage(el, Math.max(0, sx - k / 2), Math.max(0, sy - k / 2), k, k, 0, 0, 1, 1);
    const d = pctx.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  } catch (e) { return null; }   // (a picture from elsewhere: nothing to read)
}

// ---------------------------------------------------------------------------------------------- what is under a point
let strips = [];
let tick = new Map();   // per look: an element's opacity down from body, and whether a mask hides it
const chainOf = (el) => {
  if (!el || el === document.body || el === R) return { op: 1, mask: false };
  let v = tick.get(el);
  if (v) return v;
  const s = getComputedStyle(el), up = chainOf(el.parentElement);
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
  const p = getComputedStyle(el, which);
  if (p.content === 'none' || p.content === 'normal' || p.display === 'none' || !/absolute|fixed/.test(p.position)) return;
  if (p.backgroundImage === 'none' && !(parse(p.backgroundColor)?.[3] > 0.01)) return;
  if (s.position === 'static' && p.position === 'absolute') return;   // (placed against some other box: not known)
  const o = p.position === 'fixed' ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : el.getBoundingClientRect();
  const px = (v) => (v === 'auto' ? null : parseFloat(v));
  const L = px(p.left), T = px(p.top), Rr = px(p.right), B = px(p.bottom), W = px(p.width), H = px(p.height);
  const left = L != null ? o.left + L : Rr != null && W != null ? o.left + o.width - Rr - W : null;
  const top = T != null ? o.top + T : B != null && H != null ? o.top + o.height - B - H : null;
  const w = W != null ? W : L != null && Rr != null ? o.width - L - Rr : null, h = H != null ? H : T != null && B != null ? o.height - T - B : null;
  if (left == null || top == null || !(w > 0) || !(h > 0)) return;
  const r = { left, top, width: w, height: h, right: left + w, bottom: top + h };
  if (!inBox(r, x, y) || w < innerWidth * WIDE) return;
  paintOf(p, r, x, y, op * +p.opacity, BLEND[p.mixBlendMode] ? p.mixBlendMode : 'normal', out);
}
// an element's paint at the point, top first: ::after, its picture, ::before, its backgrounds. Only what spans most of
// the screen's width counts: the bars follow the page's ground (a section, a sheet, the menu, a full-width film), not a
// card, a print or a tag sliding past under them.
const WIDE = 0.85;
function layersOf(el, x, y) {
  const ch = chainOf(el);
  if (ch.mask || ch.op < 0.01) return [];
  const s = getComputedStyle(el);
  if (s.visibility !== 'visible') return [];
  const r = el.getBoundingClientRect(), wide = r.width >= innerWidth * WIDE;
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
function pinnedNow() {
  const t = performance.now();
  if (t - pinnedAt < 2000) return pinned;
  pinnedAt = t;
  pinSel ??= pinSelector();
  try {
    pinned = [...document.querySelectorAll(pinSel)].filter((el) =>
      !strips.includes(el) && !el.closest('.ground') && getComputedStyle(el).pointerEvents === 'none');
  } catch (e) { pinned = []; }
  return pinned;
}
const zOf = (el) => parseInt(getComputedStyle(el).zIndex, 10) || 0;
const isPinned = (el) => /^(fixed|sticky)$/.test(getComputedStyle(el).position);

function colourAt(x, y) {
  const hits = document.elementsFromPoint(x, y).filter((el) => !strips.includes(el) && el !== document.body && el !== R);
  const stack = hits.map((el) => ({ el, z: isPinned(el) ? zOf(el) : null }));   // top first
  for (const el of pinnedNow()) {
    if (stack.some((e) => e.el === el) || !inBox(el.getBoundingClientRect(), x, y)) continue;
    const z = zOf(el);
    let at = z < 0 ? stack.length : 0;
    if (z >= 0) while (at < stack.length && stack[at].z != null && stack[at].z > z) at++;
    stack.forEach((e, i) => { if (el.contains(e.el)) at = Math.max(at, i + 1); });   // (under its own children)
    stack.splice(at, 0, { el, z });
  }
  const layers = [];   // top first
  let base = null;
  for (const { el } of stack) {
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
    tick = new Map();
    const jumped = Math.abs(scrollY - lastY) > innerHeight * 0.6;
    const moved = scrollY !== lastY; lastY = scrollY;
    const x = innerWidth / 2;
    const a = settle(top, colourAt(x, top.y()), jumped), b = settle(bot, colourAt(x, bot.y()), jumped);
    api.top = top.shown; api.bottom = bot.shown;
    if (document.body.style.backgroundColor !== api.top) document.body.style.backgroundColor = api.top;
    still = a || b || moved ? 0 : still + 1;
    slow = still > 10;
    if (!document.hidden) timer = setTimeout(() => requestAnimationFrame(look), slow ? SLOW : FAST);
  };
  const soon = () => { if (!timer) return; clearTimeout(timer); timer = 0; requestAnimationFrame(look); };
  addEventListener('scroll', () => { still = 0; if (slow) { slow = false; soon(); } }, { passive: true });
  addEventListener('resize', soon, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !timer) requestAnimationFrame(look); });
  api.look = () => { clearTimeout(timer); timer = 0; look(); return { top: api.top, bottom: api.bottom }; };
  look();
}
if (on) {
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
}
