// VIBEZ · Paper Studio · home, below the hero (the home agent's, 5 Dec 2026).
//
// The six problems as one story. Each beat is a person's question (a chat bubble, the film's night chat), VIBEZ's
// answer (a headline whose mint stop lands) and its film, and the film's own things step out of the print on to the
// page as you scroll: the man's app tiles (Time), the map's postcards (Clarity), the door's brass posts and rope and
// the ticket (Certainty), the friends' pegs (Connection), the coins' towers (Loyalty), the price tags (Cashback).
// On desktops a beat holds still (its stage is sticky) and its progress `p` (0..1 over the hold) drives everything;
// on tablets in portrait and phones the beats run in the page's flow and `p` follows the print through the screen.
// Everything a beat draws is a function of `p` (smoothed), so scrolling back plays it backwards.
//
// The ground (paper.css .ground, the fixed sheet) takes each beat's colour as it comes in; in the first beat it is the
// film's own night, then follows the film frame by frame as its lights come on (the lightson shot, scrubbed by scroll),
// then the studio's bone. The section heads use the shell's reveal (site.js); the beats' headlines rise word by word
// on their own clock (here), the stop landing last.

import { scrollTop, PHONE } from './phone-gate.js';   // the scroll position a frame reads (phones: from the scroll event, no forced layout; elsewhere window.scrollY)

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');
const root = document.documentElement;
root.classList.add('js');
const page = document.querySelector('main[data-page="home"]');
const ground = document.querySelector('.ground');
const meta = document.querySelector('meta[name="theme-color"]');

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inCubic = (t) => t * t * t;
const outBack = (t, s = 1.5) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
// a landing: falls in, overshoots a hair, settles (for scrubbed drops)
const settle = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.2) * Math.exp(-t * 6.2) * (1 - t * 0.2));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cssc = (c, a) => (a === undefined ? `rgb(${c.map(Math.round).join(', ')})` : `rgba(${c.map(Math.round).join(', ')}, ${a.toFixed(3)})`);
// write a style only when it changes (a scroll frame touches many; unchanged writes still cost style work)
// the best encode this device decodes (films agent: data-enc, site.js's VZ.films.enc; H.264 until it is known)
const enc = (v, url) => (window.VZ?.films?.enc ? window.VZ.films.enc(v, url) : url);
const setv = (el, k, v) => { const c = el._sv || (el._sv = {}); if (c[k] !== v) { c[k] = v; el.style.setProperty(k, v); } };
const lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

const BONE = rgb('#ECE6D9');
const NIGHT = rgb('#001A1F');                   // the night shots' sky (sofa, window, lightson's first frames)
const INK = rgb('#0B3F44'), IVORY = rgb('#F2ECE0');
let flow = flowQ.matches, vw = innerWidth, vh = innerHeight;   // (vh: measure() sets it, see viewH)

// ------------------------------------------------------------------------------------------------ headlines
// each word rises out of its own line; the stop rides with the last word and lands when the words are up
function splitWords(el) {
  if (el.dataset.words) return;
  el.dataset.words = '1';
  let i = 0, last = null;
  const word = (content) => {
    const w = document.createElement('span'); w.className = 'w';
    const s = document.createElement('span'); setv(s, '--i', i++);
    if (typeof content === 'string') s.textContent = content; else s.append(content);
    w.append(s); last = s; return w;
  };
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(document.createTextNode(' '));
          else frag.append(word(part));
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) {
        if (n.classList.contains('sr')) return;
        if (n.classList.contains('stop')) { if (last) last.append(n); return; }
        if (n.style.whiteSpace === 'nowrap') { n.replaceWith(word(n.cloneNode(true))); return; }   // (paper.js keeps the last word with its stop)
        walk(n);
      }
    });
  };
  walk(el);
  el.classList.add('hs-words');
  el._n = i;
}
function setWords(el, on) {
  if (!el || el._on === on) return;
  el._on = on;
  clearTimeout(el._t);
  if (on) {
    el.classList.add('is-in');
    if (reduced) el.classList.add('is-set');
    else el._t = setTimeout(() => el.classList.add('is-set'), 640 + (el._n || 4) * 42);
  } else el.classList.remove('is-in', 'is-set');
}

// ------------------------------------------------------------------------------------------------ the beats
const beats = [...document.querySelectorAll('.beat')].map((el, k) => ({
  el, k, id: el.dataset.beat, room: el.dataset.room ? rgb(el.dataset.room) : null,
  set: el.querySelector('.beat-set'), h: el.querySelector('.beat-h'), stage: el.querySelector('.beat-stage'),
  p: 0, ps: 0, pRaw: 0, top: 0, height: 0, setTop: 0, W: 1, H: 1, state: -1, side: el.classList.contains('is-left') ? -1 : 1,
}));
beats.forEach((b) => splitWords(b.h));
const B = Object.fromEntries(beats.map((b) => [b.id, b]));

// the states a beat goes through as p grows (on desktops; in the flow they follow the elements themselves)
const STATES = { time: [0.016, 0.361, 0.411], clarity: [0.02, 0.2, 0.3], certainty: [0.02, 0.2, 0.3], connection: [0.02, 0.2, 0.3], loyalty: [0.02, 0.2, 0.3], cashback: [0.02, 0.2, 0.3] };
function setState(b, ask, answer, facts) {
  b.el.classList.toggle('is-ask', ask);
  b.el.classList.toggle('is-answer', answer);
  b.el.classList.toggle('is-facts', facts);
  setWords(b.h, answer);
}

// ---------- 01 Time / Speed: a before/after across the page (fx-compare, 7 Dec 2026). js/fx-compare.js draws the beat:
// the night of app after app left of a divider, the lights on with the pin right of it, the divider drawn across by the
// scroll until the visitor takes its handle. This hands it the beat's progress and asks it for the beat's ground.
const time = (() => {
  const b = B.time; if (!b) return null;
  const fx = () => window.VZ?.fxCompare;
  return {
    layout() { fx()?.layout(b, flow); },
    near(d) { fx()?.near(d); },
    colour(p) { return fx()?.colour(b, p, flow) || NIGHT; },
    draw(p, t) { fx()?.draw(b, p, t, flow); },
    hide() { fx()?.hide(); },
  };
})();

// ---------- 02 Clarity: the map's postcards fall out of the page's sky and come to rest against the print
const clarity = (() => {
  const b = B.clarity; if (!b) return null;
  const cards = [...b.el.querySelectorAll('.pcard')];
  // Read every card before writing any transforms. Font and image loads
  // can change a card's height without changing the enclosing beat.
  const heights = new Map();
  const resize = new ResizeObserver(entries => {
    for (const { target } of entries) heights.set(target, target.offsetHeight);
  });
  cards.forEach(card => resize.observe(card));
  // [x, y of its foot (print widths/heights), tilt at rest, tilt as it falls, start p]
  const WIDE = [[0.76, 1.0, -9, 26, 0.16], [-0.3, 1.02, 7, -30, 0.24], [-0.5, 0.9, 13, -20, 0.32]];
  const NARROW = [[0.5, 1.05, -7, 26, 0.16], [-0.14, 1.06, 6, -30, 0.24], [-0.24, 0.9, 11, -20, 0.32]];
  return {
    layout() { cards.forEach(card => heights.set(card, card.offsetHeight)); },
    draw(p) {
      cards.forEach((el, k) => {
        const [x, yf, r1, r0, s] = (b.narrow ? NARROW : WIDE)[k];
        const ch = heights.get(el) || b.W * 0.6;
        const t = clamp((p - s) / 0.2), e = settle(t);
        const yEnd = yf * b.H - ch, yStart = -b.H * 0.9 - ch - 120;
        setv(el, '--x', `${(x * b.W + (1 - outCubic(t)) * (k % 2 ? -40 : 40)).toFixed(1)}px`);
        setv(el, '--y', `${lerp(yStart, yEnd, e).toFixed(1)}px`);
        setv(el, '--r', `${lerp(r0, r1, outCubic(t)).toFixed(2)}deg`);
        el.style.visibility = t <= 0 ? 'hidden' : 'visible';
      });
    },
  };
})();

// ---------- 03 Certainty: the velvet rope comes off its post (you're in), the ticket comes out of the film
// The rope line is the film's (S12). Its brass posts, each with the eye on its inner side that the rope's clasp hooks
// on, and their shadows (the film's low key light from the left throws them long to the right) are rendered from the
// film's own set at this view (tools/home_rope: img/home/rope-post-*.webp). The teal velvet rope is simulated once (a
// chain with its weight, its brass clasps and hooks; the paper and the posts' bases under it), baked, and played by
// the scroll, so scrolling back plays it backwards: hooked between the eyes it hangs in its catenary; the right clasp
// lifts off its eye; let go, the free end drops, the rope swings in on the first post, lands on the paper and settles
// hanging from the first post's eye, the rest of it lying on the paper. One canvas draws the shadows, the posts and the
// rope; the velvet is shaded per segment from the film's material as Blender renders it at this view
// (tools/home_rope/fit.py), so it reads the same however the rope turns.
const certainty = (() => {
  const b = B.certainty; if (!b) return null;
  const ticket = b.el.querySelector('.ticket'), tag = b.el.querySelector('.tag-reserved');
  const rope = ropeLine(b.el.querySelector('.rope'));
  return {
    layout() { rope?.layout(); },
    draw(p, t, still) {
      rope?.draw(p, still);
      // the ticket comes out of the film towards you (the Time beat's tiles going into it, backwards) and lands on the
      // print's blank right edge, in front of it like every other beat's things (6 Dec: it used to slide out from
      // behind and stay half under the print). Its box is 0.56 W wide, 0.558 H tall: it starts small on the film's
      // middle and overshoots a touch as it lands.
      const k = clamp((p - 0.44) / 0.26), u = outCubic(k);
      setv(ticket, '--x', `${(lerp(0.22, b.narrow ? 0.62 : 0.86, u) * b.W).toFixed(1)}px`);
      setv(ticket, '--y', `${(lerp(0.15, b.narrow ? -0.15 : 0.1, u) * b.H).toFixed(1)}px`);
      setv(ticket, '--r', `${lerp(0, 7, u).toFixed(2)}deg`);
      setv(ticket, '--s', lerp(0.3, 1, outBack(k, 1.2)).toFixed(3));
      setv(ticket, '--o', smooth(clamp(k / 0.3)).toFixed(3));
      const v = clamp((p - 0.24) / 0.1);
      setv(tag, '--to', smooth(v).toFixed(3));
      setv(tag, '--ty', `${((1 - outBack(v)) * 14).toFixed(1)}px`);
      setv(tag, '--ts', lerp(0.9, 1, outBack(v)).toFixed(3));
    },
  };
})();

function ropeLine(el) {
  const cv = el?.querySelector('canvas.cord'); if (!cv) return null;
  const ctx = cv.getContext('2d');
  const imgL = el.querySelector('.p1 img'), imgR = el.querySelector('.p2 img');
  // the art's anchors (tools/home_rope/pack.py): px per metre, each post's ground point under its axis and its eye
  const ART = { k: 280, l: { gx: 65, gy: 298.8 }, r: { gx: 65, gy: 298.8 }, sh: { k: 140, gx: 42.5, gy: 16.4 } };
  // the page's rope line, in the box's width W: the posts' ground points at 7.5% and 92.5%, 3.2% of W above the box's
  // bottom; KW * W px per metre (the posts as big as before)
  const KW = 0.26, PX0 = 0.075, PX1 = 0.925, GY = 0.032;
  const EL = 14 * Math.PI / 180, CE = Math.cos(EL), SE = Math.sin(EL);   // the view: 14 deg down, as the renders
  const SHX = 1.4296, SHY = 0.4298;            // where the shadow of a point 1 m up lands (right, back), the film's sun
  const S = (PX1 - PX0) / KW;                  // the posts' spacing in metres (axis to axis): the same on every screen

  // ---- the rope, simulated once. World in metres: x right, y back (away from the lens), z up; the paper at z = 0,
  // the posts' axes at x = +-S/2, y = 0. Points: 0 the left hook (in its eye), 1 the clasp's outer end, 2 its inner
  // end (the velvet starts), ..., the right clasp, the right hook.
  const EYE_IN = 0.05, EYE_Z = 0.885, HOOK = 0.06, CLASP = 0.11, NS = 28, RR = 0.046, RC = 0.052;
  const FPS = 60, SUB = 8, T_LIFT = 0.24, T_END = 2.4;
  let sim = null, baking = null;
  function bake() {                                  // returns run(ms): bakes for about that long; true when done
    const xl = -S / 2 + EYE_IN, xr = S / 2 - EYE_IN;
    // the velvet's length: a catenary between the clasps that sags as much as the film's (0.36 m over 2.38 m)
    const span = xr - xl - 2 * (HOOK + CLASP), sag = 0.151 * span;
    let a = span;
    for (let i = 0; i < 200; i++) a *= 1 + (a * Math.cosh(span / (2 * a)) - a - sag) / sag * 0.5;
    const seg = 2 * a * Math.sinh(span / (2 * a)) / NS;
    const L = [HOOK, CLASP, ...Array(NS).fill(seg), CLASP, HOOK], n = L.length + 1;
    const rad = new Float32Array(n).fill(RR), w = new Float32Array(n).fill(1);
    rad[0] = rad[n - 1] = 0.012; rad[1] = rad[2] = rad[n - 2] = rad[n - 3] = RC;
    w[1] = w[2] = w[n - 2] = w[n - 3] = 1 / 2.6;          // the brass clasps weigh (the free end falls with them)
    w[0] = w[n - 1] = 0;                                  // both hooks in their eyes
    // start on the catenary through both eyes with the whole length, then let it come to rest
    const tot = L.reduce((s, v) => s + v, 0), D = xr - xl;
    let c = D;
    for (let i = 0; i < 200; i++) { const f = 2 * c * Math.sinh(D / (2 * c)) - tot; c *= 1 + f / tot; }
    const P = new Float64Array(n * 3), Q = new Float64Array(n * 3);
    let acc = -tot / 2;
    for (let i = 0; i < n; i++) {
      const x = c * Math.asinh(acc / c);
      P[i * 3] = x; P[i * 3 + 1] = 0; P[i * 3 + 2] = EYE_Z - c * (Math.cosh(D / (2 * c)) - Math.cosh(x / c));
      if (i < n - 1) acc += L[i];
    }
    Q.set(P);
    const g = 9.81, dt = 1 / (FPS * SUB), dt2 = dt * dt, ITER = 14;
    const pinR = [P[(n - 1) * 3], P[(n - 1) * 3 + 1], P[(n - 1) * 3 + 2]];
    const LIFT = [-0.03, -0.05, 0.075];        // the right hook lifts off its eye, a little toward the lens
    const TOSS = [-1.1, -2.8, 0.7];            // and is let go with a flick toward the lens: the rope swings open (the
                                               // film's gate) as it falls, and lands curving toward us
    const FRIC = 0.1, DAMP = 0.9992;           // velvet on paper; the air
    const contact = new Uint8Array(n);
    const dome = (d) => (d < 0.036 ? 0.13 : d < 0.06 ? 0.13 - (d - 0.036) / 0.024 * 0.03 : d < 0.17 ? 0.1 - (d - 0.06) / 0.11 * 0.04 : d < 0.205 ? 0.06 - (d - 0.17) / 0.035 * 0.035 : 0);
    function collide(i) {
      const o = i * 3, r = rad[i];
      let x = P[o], y = P[o + 1], z = P[o + 2], hit = 0;
      for (let s = -1; s <= 1; s += 2) {
        const dx = x - s * S / 2; if (dx > 0.3 || dx < -0.3) continue;
        const d = Math.sqrt(dx * dx + y * y);
        if (z < 0.97 && d < 0.034 + r && i !== 0 && i !== n - 1) {      // the shaft
          const m = (0.034 + r) / Math.max(d, 1e-6); x = s * S / 2 + dx * m; y *= m;
        }
        if (d < 0.205 + r * 0.6) { const zd = dome(Math.max(0, d - r * 0.4)) + r; if (z < zd) { z = zd; hit = 1; } }   // its base
      }
      if (z < r) { z = r; hit = 1; }                                     // the paper
      P[o] = x; P[o + 1] = y; P[o + 2] = z; contact[i] = hit;
    }
    function step(t, settle) {
      for (let i = 0; i < n; i++) {
        if (!w[i]) continue;
        const o = i * 3, dmp = settle ? 0.97 : DAMP;
        for (let k = 0; k < 3; k++) {
          const v = (P[o + k] - Q[o + k]) * dmp;
          Q[o + k] = P[o + k]; P[o + k] += v + (k === 2 ? -g * dt2 : 0);
        }
      }
      if (!settle && t < T_LIFT) {                         // the lift: the hook comes up out of its eye, gathering speed
        const e = (t / T_LIFT) ** 2, o = (n - 1) * 3;
        for (let k = 0; k < 3; k++) { Q[o + k] = P[o + k]; P[o + k] = pinR[k] + LIFT[k] * e; }
      }
      for (let it = 0; it < ITER; it++) {
        for (let i = 0; i < n - 1; i++) link(i, i + 1, L[i], 1, 0);
        for (let i = 2; i < n - 4; i++) {                                     // the velvet's stiffness: it bends
          link(i, i + 2, 2 * seg, 0.25, 0);                                     // (but would rather be straight)
          link(i, i + 2, 1.9 * seg, 0.6, 1);                                    // and never kinks
        }
        link(1, 3, CLASP + seg, 1, 0); link(n - 4, n - 2, CLASP + seg, 1, 0);  // each clasp holds its rope's end straight
        for (let i = 0; i < n; i++) if (w[i]) collide(i);
      }
      for (let i = 0; i < n; i++) {                        // the velvet grips the paper
        if (!contact[i] || !w[i]) continue;
        const o = i * 3, f = FRIC;
        Q[o] = P[o] - (P[o] - Q[o]) * (1 - f); Q[o + 1] = P[o + 1] - (P[o + 1] - Q[o + 1]) * (1 - f);
        if (Q[o + 2] < P[o + 2]) Q[o + 2] = P[o + 2] - (P[o + 2] - Q[o + 2]) * 0.3;
      }
    }
    function link(i, j, rest, k, minOnly) {
      const a3 = i * 3, b3 = j * 3, wi = w[i], wj = w[j], ws = wi + wj; if (!ws) return;
      const dx = P[b3] - P[a3], dy = P[b3 + 1] - P[a3 + 1], dz = P[b3 + 2] - P[a3 + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
      if (minOnly && d >= rest) return;
      const f = (d - rest) / d * k / ws;
      P[a3] += dx * f * wi; P[a3 + 1] += dy * f * wi; P[a3 + 2] += dz * f * wi;
      P[b3] -= dx * f * wj; P[b3 + 1] -= dy * f * wj; P[b3 + 2] -= dz * f * wj;
    }
    // first at rest, hooked; then the act, a frame (1/60 s) at a time. In slices, so the page never waits on it.
    const SETTLE = FPS * SUB, NF = Math.ceil(T_END * FPS) + 1, F = new Float32Array(NF * n * 3);
    let s0 = 0, f = 0, t = 0;
    return (ms) => {
      const end = performance.now() + ms;
      while (s0 < SETTLE) {
        step(0, true);
        if (++s0 === SETTLE) Q.set(P);
        if (!(s0 & 31) && performance.now() > end) return false;
      }
      while (f < NF) {
        F.set(P, f++ * n * 3);
        for (let s = 0; s < SUB; s++) {
          step(t, false); t += dt;
          if (w[n - 1] === 0 && t >= T_LIFT) {             // let go: the hook as it came up, and the flick down the end
            w[n - 1] = 1 / 0.5;
            const o = (n - 1) * 3;
            for (let k = 0; k < 3; k++) Q[o + k] = P[o + k] - 2 * LIFT[k] / T_LIFT * dt;
            for (let i = n - 1; i > n - 12; i--) {
              const e = (1 - (n - 1 - i) / 11) ** 1.5, q = i * 3;
              for (let k = 0; k < 3; k++) Q[q + k] -= TOSS[k] * e * dt;
            }
          }
        }
        if (performance.now() > end) break;
      }
      if (f < NF) return false;
      sim = { n, NF, F, seg };
      return true;
    };
  }

  // ---- the velvet's shading (fit.py: the film's rope at this view) and the brass's (the clasp and the post as rendered)
  const VEL = [0.0078, 0.3514, 0.3699], AMB = 0.3367, SKY = -0.0229, KD = 0.5288, S0 = 1.0862, S1 = 0.6341, PW = 3.1026;
  const SHE = [0.5962, 0.5513, 0.5056], LV = [-0.7957, 0.4821, 0.3667];
  const SS = [-1, -0.95, -0.86, -0.72, -0.5, -0.2, 0.15, 0.5, 0.72, 0.86, 0.95, 1];
  const srgb = (v) => Math.round((v <= 0 ? 0 : v >= 1 ? 1 : v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255);
  const NA = 96, LUT = new Map();
  function velvet(ang, cq) {          // the colours across the rope, from its normal's side (s = -1) to the other
    const key = ang * 8 + cq; let st = LUT.get(key); if (st) return st;
    const a = ang / NA * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a), c = cq / 3;
    st = SS.map((s) => {
      const Nx = s * nx, Ny = -s * ny, Nz = Math.sqrt(Math.max(0, 1 - s * s));
      const nl = Math.max(0, Nx * LV[0] + Ny * LV[1] + Nz * LV[2]);
      const occ = 1 - c * 0.72 * Math.max(0, -Ny) ** 0.8;           // lying on the paper: its underside in the dark
      const kk = (AMB + SKY * Ny + KD * nl) * occ, rim = Math.pow(1 - Nz, PW) * (S0 + S1 * nl) * (1 - c * 0.85 * Math.max(0, -Ny));
      return `rgb(${srgb(VEL[0] * kk + SHE[0] * rim)},${srgb(VEL[1] * kk + SHE[1] * rim)},${srgb(VEL[2] * kk + SHE[2] * rim)})`;
    });
    LUT.set(key, st); return st;
  }
  const BRH = ['#d1b082', '#c2a06c', '#ad8a52', '#8a6a34', '#523c0f', '#563f12', '#6a5020', '#bd9656', '#bf9757', '#be9556', '#b98f50', '#a9834a'].map(rgb);
  const BRV = ['#d0ac7c', '#c9a46f', '#c29b5f', '#c49c5b', '#c09858', '#bc9555', '#be9757', '#c19958', '#c39a5a', '#c49c5f', '#cca876', '#d3b38a'].map(rgb);

  // ---- layout
  const shImg = new Image(); shImg.decoding = 'async';
  let W = 1, H = 1, k = 1, dpr = 1, ox = 0, oy = 0, eyeDoc = 0, drawn = '', uS = 0, ready = 0;
  const redraw = () => { drawn = ''; };
  [imgL, imgR, shImg].forEach((im) => im.addEventListener('load', redraw));
  function layout() {
    const r = el.getBoundingClientRect(), c = cv.getBoundingClientRect();
    W = r.width || 1; H = r.height || 1; k = KW * W;
    dpr = Math.min(3, devicePixelRatio || 1);
    const cw = Math.round(c.width * dpr), ch = Math.round(c.height * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    // the world's origin (between the posts' feet) in the canvas
    ox = r.left - c.left + W * (PX0 + PX1) / 2; oy = r.top - c.top + H - GY * W;
    eyeDoc = r.top + scrollY + H - GY * W - EYE_Z * CE * k;
    if (!shImg.src) shImg.src = 'img/home/rope-post-sh.webp';
    if (!sim && !baking) {                           // bake while the page is idle (it is done long before the beat)
      const run = baking = bake();
      const later = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 120 }) : (fn) => setTimeout(fn, 16);
      const tick = () => { if (!sim && !run(6)) later(tick); };
      later(tick);
    }
    drawn = '';
  }
  const sx = (x) => ox + x * k;
  const sy = (y, z) => oy - (z * CE + y * SE) * k;

  // ---- one frame of the rope at scroll u (0 hooked .. 1 settled)
  // (the lift gets the first 12%; then the fall ~35%, the slide and sway ~35%, the settle the rest)
  const tOf = (u) => (u < 0.12 ? T_LIFT * u / 0.12 : T_LIFT + (T_END - T_LIFT) * Math.pow((u - 0.12) / 0.88, 1.3));
  const X = [], Y = [], Z = [];
  function pose(t) {
    const { n, NF, F } = sim, f = Math.min(NF - 1, t * FPS), f0 = Math.floor(f), f1 = Math.min(NF - 1, f0 + 1), a = f - f0;
    for (let i = 0; i < n; i++) {
      const o0 = (f0 * n + i) * 3, o1 = (f1 * n + i) * 3;
      X[i] = F[o0] + (F[o1] - F[o0]) * a; Y[i] = F[o0 + 1] + (F[o1 + 1] - F[o0 + 1]) * a; Z[i] = F[o0 + 2] + (F[o1 + 2] - F[o0 + 2]) * a;
    }
  }
  // the velvet's centre line through the chain (Catmull-Rom, 4 per link): screen x, y, its height, its depth
  const CX = [], CY = [], CZ = [], CD = [];
  function centre(i0, i1) {
    let m = 0;
    const at = (i) => Math.max(i0, Math.min(i1, i));
    for (let i = i0; i < i1; i++) {
      const a = at(i - 1), b0 = i, c0 = i + 1, d = at(i + 2);
      for (let s = 0; s < 4; s++) {
        const t = s / 4, t2 = t * t, t3 = t2 * t;
        const h = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
        const x = h(X[a], X[b0], X[c0], X[d]), y = h(Y[a], Y[b0], Y[c0], Y[d]), z = h(Z[a], Z[b0], Z[c0], Z[d]);
        CX[m] = sx(x); CY[m] = sy(y, z); CZ[m] = z; CD[m] = y * CE - z * SE; m++;
      }
    }
    CX[m] = sx(X[i1]); CY[m] = sy(Y[i1], Z[i1]); CZ[m] = Z[i1]; CD[m] = Y[i1] * CE - Z[i1] * SE;
    return m + 1;
  }
  function render(t) {
    const { n } = sim;
    pose(t);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
    const gL = [sx(-S / 2), oy], gR = [sx(S / 2), oy];
    // the posts' shadows, then the rope's: a soft band where the low sun throws it, and where it lies, its contact
    if (shImg.complete && shImg.naturalWidth) {
      const s2 = k / ART.sh.k;
      for (const g of [gL, gR]) ctx.drawImage(shImg, g[0] - ART.sh.gx * s2, g[1] - ART.sh.gy * s2, shImg.naturalWidth * s2, shImg.naturalHeight * s2);
    }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const OFF = 4000;
    ctx.shadowOffsetX = OFF * dpr; ctx.shadowOffsetY = 0;
    ctx.shadowColor = 'rgba(66, 48, 28, 0.24)'; ctx.shadowBlur = 0.075 * k * dpr;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 0.11 * k;
    ctx.beginPath();
    for (let i = 1; i < n - 1; i++) {
      const x = X[i] + SHX * Z[i], y = Y[i] + SHY * Z[i];
      if (i === 1) ctx.moveTo(sx(x) - OFF, sy(y, 0)); else ctx.lineTo(sx(x) - OFF, sy(y, 0));
    }
    ctx.stroke();
    // contact: under each run of the chain that lies on the paper
    ctx.shadowColor = 'rgba(40, 28, 12, 0.5)'; ctx.shadowBlur = 0.022 * k * dpr; ctx.lineWidth = 0.075 * k;
    ctx.beginPath();
    let on = false;
    for (let i = 1; i < n - 1; i++) {
      const low = Z[i] < rad(i) + 0.035;
      const x = sx(X[i]) - OFF, y = sy(Y[i] - 0.01, 0) + 0.012 * k;
      if (low && !on) { ctx.moveTo(x, y); on = true; } else if (low) ctx.lineTo(x, y); else on = false;
    }
    ctx.stroke();
    ctx.restore();
    // the posts (their eyes on them)
    const s1 = k / ART.k;
    if (imgL.complete && imgL.naturalWidth) ctx.drawImage(imgL, gL[0] - ART.l.gx * s1, gL[1] - ART.l.gy * s1, imgL.naturalWidth * s1, imgL.naturalHeight * s1);
    if (imgR.complete && imgR.naturalWidth) ctx.drawImage(imgR, gR[0] - ART.r.gx * s1, gR[1] - ART.r.gy * s1, imgR.naturalWidth * s1, imgR.naturalHeight * s1);
    // the velvet, a quad per piece with its own gradient across, far pieces first
    const m = centre(2, n - 3), rp = RR * k;
    const NX = [], NY = [];
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1), c = Math.min(m - 1, i + 1);
      let tx = CX[c] - CX[a], ty = CY[c] - CY[a]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      NX[i] = -ty; NY[i] = tx;
    }
    const order = [];
    for (let i = 0; i < m - 1; i++) order.push(i);
    order.sort((p, q) => (CD[q] + CD[q + 1]) - (CD[p] + CD[p + 1]));
    const ext = 0.7 / dpr;
    for (const i of order) {
      const j = i + 1;
      let tx = CX[j] - CX[i], ty = CY[j] - CY[i]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const e = j < m - 1 ? ext : 0, b = i > 0 ? ext * 0.5 : 0;
      const ax = CX[i] - tx * b, ay = CY[i] - ty * b, bx = CX[j] + tx * e, by = CY[j] + ty * e;
      ctx.beginPath();
      ctx.moveTo(ax + NX[i] * rp, ay + NY[i] * rp); ctx.lineTo(bx + NX[j] * rp, by + NY[j] * rp);
      ctx.lineTo(bx - NX[j] * rp, by - NY[j] * rp); ctx.lineTo(ax - NX[i] * rp, ay - NY[i] * rp); ctx.closePath();
      let nx = NX[i] + NX[j], ny = NY[i] + NY[j]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const mx = (CX[i] + CX[j]) / 2, my = (CY[i] + CY[j]) / 2;
      const gr = ctx.createLinearGradient(mx - nx * rp, my - ny * rp, mx + nx * rp, my + ny * rp);
      const ang = ((Math.round(Math.atan2(ny, nx) / (Math.PI * 2) * NA) % NA) + NA) % NA;
      const zc = (CZ[i] + CZ[j]) / 2, cq = zc < RR + 0.02 ? 3 : zc < RR + 0.06 ? 2 : zc < RR + 0.12 ? 1 : 0;
      const st = velvet(ang, cq);
      for (let q = 0; q < SS.length; q++) gr.addColorStop((SS[q] + 1) / 2, st[q]);
      ctx.fillStyle = gr; ctx.fill();
    }
    // the brass: each clasp over its rope's end, and its hook
    clasp(1, 2, 0); clasp(n - 2, n - 3, n - 1);
  }
  const rad = (i) => (i <= 2 || i >= sim.n - 3 ? RC : RR);
  function clasp(io, ii, ih) {
    const x0 = sx(X[io]), y0 = sy(Y[io], Z[io]), x1 = sx(X[ii]), y1 = sy(Y[ii], Z[ii]);
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, ang = Math.atan2(y1 - y0, x1 - x0), r = RC * k;
    const tx = (x1 - x0) / len, ty = (y1 - y0) / len;
    // the hook: out of the clasp's end, over and down (through the eye while it is in)
    const hx = sx(X[ih]), hy = sy(Y[ih], Z[ih]);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0 + tx * r * 0.3, y0 + ty * r * 0.3);
    ctx.quadraticCurveTo(x0 - tx * r * 0.9 - ty * r * 0.5, y0 - ty * r * 0.9 + tx * r * 0.5, (x0 + hx) / 2 - ty * r * 0.25, (y0 + hy) / 2 + tx * r * 0.25);
    ctx.strokeStyle = '#7c5c26'; ctx.lineWidth = Math.max(1, 0.017 * k); ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 204, 150, .8)'; ctx.lineWidth = Math.max(0.5, 0.006 * k); ctx.stroke();
    ctx.translate((x0 + x1) / 2, (y0 + y1) / 2); ctx.rotate(ang);
    // its lit side: the side of the clasp toward the light (up, left); a clasp across the screen shows the film's
    // dark band of sky in its top half, one upright the post's even satin
    const lit = Math.sin(ang) * -0.55 + -Math.cos(ang) * -0.83 > 0;         // is local -y toward the light?
    const wv = Math.abs(Math.sin(ang));
    const gr = ctx.createLinearGradient(0, lit ? -r : r, 0, lit ? r : -r);
    for (let q = 0; q < SS.length; q++) gr.addColorStop((SS[q] + 1) / 2, mixs(BRH[q], BRV[q], wv));
    ctx.fillStyle = gr;
    const L2 = len / 2 + r * 0.06, rr = Math.min(r * 0.32, L2);
    ctx.beginPath(); ctx.roundRect(-L2, -r, L2 * 2, r * 2, rr); ctx.fill();
    ctx.fillStyle = 'rgba(60, 40, 10, .38)'; ctx.fillRect(L2 - r * 0.12, -r * 0.92, r * 0.12, r * 1.84);    // where the velvet goes in
    ctx.fillStyle = 'rgba(255, 238, 200, .35)'; ctx.fillRect(-L2 + r * 0.06, -r * 0.86, r * 0.1, r * 1.72);  // the outer rim
    ctx.restore();
  }
  function mixs(a, b, t) { return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`; }

  return {
    layout,
    draw(p, still) {
      if (!sim && !(baking && baking(Infinity))) return;   // (arrived before the idle bake finished: finish it now)
      // where it is in its act: on desktops the beat's hold; on phones (the flow) its own place on the screen, so it
      // plays where it is seen
      let u;
      if (reduced) u = 1;
      else if (flow) {
        const raw = clamp((vh * 0.8 - (eyeDoc - scrollTop())) / (vh * 0.42));
        uS = still ? raw : lerp(uS, raw, 0.2); if (Math.abs(uS - raw) < 1e-4) uS = raw;
        u = uS;
      } else u = clamp((p - 0.3) / 0.34);
      const t = tOf(u);
      const key = `${t.toFixed(4)}|${cv.width}|${imgL.complete}|${imgR.complete}|${shImg.complete}`;
      if (key === drawn) return;
      drawn = key;
      render(t);
      if (!ready && imgL.complete && imgR.complete && imgL.naturalWidth) { ready = 1; el.classList.add('is-live'); }
    },
  };
}

// ---------- 04 Connection: the people who asked the other questions walk in from the page and meet at the film
const connection = (() => {
  const b = B.connection; if (!b) return null;
  const walkers = [...b.el.querySelectorAll('.walker')];
  const meet = b.el.querySelector('.meet');
  // where each stops: across the crowd's width (1.2 print widths), and how far back (0 in front .. 1 at the print)
  const END = [[0.12, 0.15], [0.29, 0.75], [0.44, 0.05], [0.6, 0.55], [0.78, 0.2]];
  const ORDER = [4, 3, 2, 1, 0];                         // the farthest goes first
  return {
    draw(p) {
      const cw = b.W * 1.2, step = cw * 0.06;
      walkers.forEach((el, k) => {
        const s = 0.1 + ORDER[k] * 0.045, t = clamp((p - s) / 0.3), e = outCubic(t);
        const [ex, depth] = END[k];
        const x1 = ex * cw, x0 = -(b.offLeft + cw * 0.16 + (4 - ORDER[k]) * cw * 0.12);
        const x = lerp(x0, x1, e);
        const moving = t > 0 && t < 1;
        const phase = (x - x0) / step;
        const hop = moving ? Math.abs(Math.sin(phase * Math.PI)) * b.W * 0.026 * (1 - e * e) : 0;
        setv(el, '--x', `${x.toFixed(1)}px`);
        setv(el, '--y', `${(-hop - depth * e * b.H * 0.045).toFixed(1)}px`);
        setv(el, '--sc', (1 - depth * e * 0.16).toFixed(3));
        el.style.zIndex = String(10 - Math.round(depth * 9));
        setv(el, '--lean', `${(moving ? 5 * (1 - e) : 0).toFixed(2)}deg`);
        setv(el, '--sq', moving ? (1 - (1 - Math.abs(Math.sin(phase * Math.PI))) * 0.05).toFixed(3) : '1');
      });
      const v = clamp((p - 0.5) / 0.1);
      setv(meet, '--to', smooth(v).toFixed(3));
      setv(meet, '--ty', `${((1 - outBack(v)) * 14).toFixed(1)}px`);
      setv(meet, '--ts', lerp(0.7, 1, outBack(v)).toFixed(3));
    },
  };
})();

// ---------- 05 Loyalty: visit after visit, a coin lands on a tower; three towers grow at the print's foot
const loyalty = (() => {
  const b = B.loyalty; if (!b) return null;
  const box = b.el.querySelector('.towers');
  const SPEC = [{ x: 0.0, n: 6 }, { x: 0.19, n: 10 }, { x: 0.37, n: 15 }];   // left edges across the box (2.2 print widths)
  const towers = SPEC.map((s) => {
    const el = document.createElement('div'); el.className = 'tower'; el.style.left = `${s.x * 100}%`;
    const coins = Array.from({ length: s.n }, (_, i) => {
      const img = document.createElement('img');
      img.src = i % 4 === 3 ? 'img/home/coin-flat.webp' : 'img/home/coin-face.webp'; img.alt = ''; img.className = 'coin'; img.decoding = 'async';
      setv(img, '--n', i); setv(img, '--jx', `${((i * 37) % 7 - 3) * 0.6}px`);
      img.hidden = true; el.append(img); return img;
    });
    box.append(el); return { el, coins, shown: 0 };
  });
  // the order coins land in: round the towers, the short ones fill first
  const seq = []; { const left = SPEC.map((s) => s.n); let k = 0; while (left.some((n) => n > 0)) { if (left[k] > 0) { seq.push(k); left[k]--; } k = (k + 1) % 3; } }
  return {
    layout() {
      const cw = b.W * 0.3, step = cw * 0.07;
      const X = b.narrow ? [0.11, 0.25, 0.39] : SPEC.map((q) => q.x);
      towers.forEach((t, k) => { setv(t.el, '--step', `${step.toFixed(2)}px`); t.el.style.width = `${cw}px`; t.el.style.left = `${X[k] * 100}%`; });
    },
    draw(p, t, still) {
      const n = Math.round(clamp((p - 0.12) / 0.5) * seq.length);
      const want = [0, 0, 0]; for (let i = 0; i < n; i++) want[seq[i]]++;
      towers.forEach((tw, k) => {
        if (want[k] === tw.shown) return;
        while (tw.shown < want[k]) {
          const c = tw.coins[tw.shown++]; c.hidden = false;
          if (!still && !reduced) {
            const jx = c.style.getPropertyValue('--jx');
            c.animate([
              { transform: `translate(${jx}, -120%)`, opacity: 0 },
              { opacity: 1, offset: 0.4 },
              { transform: `translate(${jx}, 0) scaleY(.86)`, offset: 0.62 },
              { transform: `translate(${jx}, -6%)`, offset: 0.8 },
              { transform: `translate(${jx}, 0)`, opacity: 1 },
            ], { duration: 500, easing: 'cubic-bezier(.3, 0, .2, 1)' });
          }
        }
        while (tw.shown > want[k]) { const c = tw.coins[--tw.shown]; c.hidden = true; c.getAnimations().forEach((a) => a.cancel()); }
        setv(tw.el, '--h', (tw.shown * b.W * 0.3 * 0.07).toFixed(1));
      });
    },
  };
})();

// ---------- 06 Cashback: the film's tags come down on their strings and swing; scrolling sets them swinging
const cashback = (() => {
  const b = B.cashback; if (!b) return null;
  const tags = [...b.el.querySelectorAll('.htag')].map((el, k) => ({ el, string: el.querySelector('.string'), th: 0, om: 0, k }));
  // [x, y of the tag's top (print widths/heights), start p]
  const WIDE = [[1.06, 0.12, 0.16], [-0.44, 0.38, 0.26]];
  const NARROW = [[0.84, 0.08, 0.16], [-0.28, 0.42, 0.26]];
  let lastY = scrollY;
  return {
    draw(p, t, still, dt) {
      const sy = scrollTop(), vy = still ? 0 : (sy - lastY) / Math.max(dt, 1 / 120); lastY = sy;
      tags.forEach((g) => {
        const [x, y1, s] = (b.narrow ? NARROW : WIDE)[g.k];
        const u = clamp((p - s) / 0.18), e = outBack(u, 1.2);
        const yTop = lerp(-b.H * 1.1, y1 * b.H, e);
        // a pendulum: pushed by the page's own movement, damped
        if (!reduced && !still) {
          const push = clamp(-vy * 0.0009, -2.2, 2.2) * (g.k ? -1 : 1);
          g.om += (-26 * g.th - 2.6 * g.om + push * 9) * dt;
          g.th += g.om * dt;
          g.th = clamp(g.th, -0.5, 0.5);
        }
        const drop = u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.12 * (g.k ? 1 : -1) : 0;
        setv(g.el, '--x', `${(x * b.W).toFixed(1)}px`);
        setv(g.el, '--y', `${yTop.toFixed(1)}px`);
        setv(g.el, '--sw', `${((g.th + drop) * 57.3).toFixed(2)}deg`);
        g.string.style.height = `${Math.max(0, flow ? Math.min(yTop + b.topGap, b.H * 0.35) : yTop + b.topGap - 76).toFixed(0)}px`;
        g.el.style.visibility = u <= 0 ? 'hidden' : 'visible';
      });
    },
  };
})();

const DRAW = { time, clarity, certainty, connection, loyalty, cashback };

// ------------------------------------------------------------------------------------------------ the ground
// every coloured stretch of the page, in order; each takes over the paper as its top comes up through the screen
const grounds = [
  { el: document.querySelector('.hs-intro'), c: (window.__fxProblems ||= { room: [...BONE] }).room },   // (fx-problems: the open strip's film colour, eased by js/fx-problems.js)
  ...beats.map((b) => ({ el: b.el, c: b.id === 'time' ? null : b.room || BONE, beat: b })),
  { el: document.querySelector('.hs-how'), c: BONE },
  { el: document.querySelector('.hs-cities'), c: BONE },
  { el: document.querySelector('.hs-moment'), c: BONE },
  { el: document.querySelector('.hs-join'), c: rgb('#076D72') },
].filter((g) => g.el && !root.classList.contains('hero-only'));   // index.html?hero: the hero's own paper runs on below it
let groundKey = '';
function paintGround(y) {
  const room = window.__ring?.room;
  let c = room && /^#[0-9a-f]{6}$/i.test(room) ? rgb(room) : BONE;
  for (const g of grounds) {
    const top = g.top - y;
    const e = smooth(clamp((vh * 0.62 - top) / (vh * 0.42)));
    if (e <= 0) break;
    c = mixc(c, g.c || time.colour(g.beat.p), e);
  }
  const key = c.map(Math.round).join(',');
  if (key === groundKey) return c;
  groundKey = key;
  ground.style.backgroundColor = cssc(c);
  if (bar) setv(bar, '--bar-bg', cssc(c));
  if (meta) meta.content = cssc(c);
  return c;
}

// the first beat's type and the story's bar take the paper's light: ivory on the night, ink once the lights are on
let inkKey = '';
function paintInk(c) {
  const d = clamp((0.42 - lum(c)) / 0.26);   // 1 on the night, 0 on bone
  const key = d.toFixed(3);
  if (key === inkKey) return;
  inkKey = key;
  const fg = mixc(INK, IVORY, d);
  const bt = B.time?.el;
  if (bt) {
    setv(bt, '--hs-fg', cssc(fg));
    setv(bt, '--hs-fg2', cssc(mixc([65, 103, 104], IVORY, d), lerp(1, 0.7, d)));
    setv(bt, '--hs-body', cssc(mixc([40, 40, 40], IVORY, d), lerp(0.8, 0.84, d)));
    setv(bt, '--hs-rule', cssc(fg, lerp(0.14, 0.18, d)));
    // the man's bubble: ivory on the night, the other beats' teal once the lights are on
    setv(bt, '--bubble', cssc(mixc(rgb('#0F4A50'), rgb('#F4EEE2'), d)));
    setv(bt, '--bubble-ink', cssc(mixc(rgb('#F4EEE2'), INK, d)));
  }
  if (bar) setv(bar, '--bar-ink', cssc(fg));
}

// ------------------------------------------------------------------------------------------------ the story's bar
const story = document.querySelector('.story');
const bar = story?.querySelector('.story-bar');
const barItems = bar ? [...bar.querySelectorAll('li')] : [];
const barPin = bar?.querySelector('.sb-pin');
const barProgress = bar?.querySelector('.sb-line i');
let barNow = -1;
function setBar(k, remeasure) {
  const changed = k !== barNow;
  if (!bar || (!changed && !remeasure)) return;
  const first = barNow < 0;
  barNow = k;
  if (changed) barItems.forEach((li, i) => {
    li.classList.toggle('is-now', i === k);
    li.classList.toggle('is-done', i < k);
    const link = li.querySelector('a');
    if (i === k) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  if (k < 0) return;
  const item = barItems[k];
  // The active number settles at its layout position. Only the items after it are translated.
  const x = item.parentElement.offsetLeft + item.offsetLeft + item.querySelector('.sb-n').offsetWidth / 2 - 6;
  if (flow) setv(bar, '--sb-label-shift', `${item.querySelector('.sb-t').offsetWidth}px`);
  setv(barPin, '--pin-x', `${x}px`);
  if (!changed) return;
  barPin.style.transition = first || reduced ? 'none' : 'transform .62s cubic-bezier(.65, 0, .35, 1)';
  if (!first && !reduced) { barPin.classList.remove('is-hop'); void barPin.offsetWidth; barPin.classList.add('is-hop'); }
}

// ------------------------------------------------------------------------------------------------ how it works
const how = (() => {
  const sec = document.querySelector('.hs-how'); if (!sec) return null;
  const route = sec.querySelector('.route'), svg = sec.querySelector('.route-svg');
  const bed = svg.querySelector('.route-bed'), ink = svg.querySelector('.route-ink'), pin = sec.querySelector('.route-pin');
  const stops = [...sec.querySelectorAll('.stops li')];
  let len = 1, marks = [], top = 0, h = 1, lastOn = -1, pinS = 0;
  // (11 Dec, the speed pass) the route is sampled once per layout, 1000 steps along it: the pin reads its place from the
  // table (a straight step between samples ~3 px apart), not from getPointAtLength on every frame of the page (on a
  // slow phone the native call cost more than the rest of the home page's scroll), and is only redrawn when it moves
  const LUT_N = 1000;
  let lut = null, drawn = -1;
  // (12 Dec) on phones the route runs straight down, through the pin: the pin is an open outline, so the teal line showed
  // through it and the pin looked as if it hung behind its own line. In the flow the line stops a little above the pin's
  // head and the dotted way on starts a little under its tip (paper all round the pin), and the gap rides the pin's hop.
  // The hop is drawn here too in the flow, on the same frame as the line (the css hop runs on the compositor: on a busy
  // frame the line and the pin's head parted company). pinUp / pinDown: the pin's head and tip from its point on the
  // route (css: margin-top -32px; draw: +LIFT)
  const LIFT = 6, HALO = 3, DOT = 9, HOP_MS = 620;   // (DOT: the bed's dash period, css .route-bed 2 7)
  const pinImg = pin.querySelector('img');
  let pinUp = 26, pinDown = 6.4, pinH = 32.4, flowV = null, flowL = null, bedD = null, hopT = 0;
  const HOP = [[0, 0, 1, 1], [0.3, -9, 0.94, 1.06], [0.62, 0, 1.18, 0.8], [0.8, -1, 0.96, 1.04], [1, 0, 1, 1]];   // css sbHop: [at, translateY, scale x, y]
  const hopEase = (x) => {   // cubic-bezier(.3, 0, .2, 1), the hop's timing between its keys
    let lo = 0, hi = 1, t = 0.5;
    for (let i = 0; i < 14; i++) { const b = 3 * (1 - t) ** 2 * t * 0.3 + 3 * (1 - t) * t * t * 0.2 + t ** 3; if (b < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return 3 * (1 - t) * t * t + t ** 3;
  };
  const hopPose = (k) => {   // [translateY, scale x, scale y] k of the way through the hop (scaled from the pin's tip)
    let i = 0; while (i < HOP.length - 2 && k >= HOP[i + 1][0]) i++;
    const a = HOP[i], b = HOP[i + 1], e = hopEase(clamp((k - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e];
  };
  const bedFrom = (L) => {   // the flow's route from length L to its end (the dotted way on)
    const end = flowL[flowL.length - 1]; if (L >= end) return '';
    let i = 1; while (flowL[i] <= L) i++;
    const a = flowV[i - 1], b = flowV[i], k = (L - flowL[i - 1]) / Math.max(1e-6, flowL[i] - flowL[i - 1]);
    let d = `M${(a[0] + (b[0] - a[0]) * k).toFixed(1)} ${(a[1] + (b[1] - a[1]) * k).toFixed(1)}`;
    for (; i < flowV.length; i++) d += ` L${flowV[i][0].toFixed(1)} ${flowV[i][1].toFixed(1)}`;
    return d;
  };
  function layout() {
    const r = route.getBoundingClientRect(); top = r.top + scrollY; h = r.height;
    svg.setAttribute('viewBox', `0 0 ${r.width.toFixed(1)} ${r.height.toFixed(1)}`);
    // the route's anchors: above each screen (desktop: the four stand in a staggered row; flow: down the left edge)
    // the route's stations: the ring beside each step's number
    const pts = stops.map((li) => {
      const s = li.querySelector('.st-n i').getBoundingClientRect();
      return [s.left - r.left + s.width / 2, s.top - r.top + s.height / 2];
    });
    // a metro line: level along each station's row (over the step's words, never through them), an S-bend in the
    // gap between the columns to the next row; on phones, straight down the left edge
    const first = pts[0], lastP = pts[pts.length - 1];
    const f = (v) => v.toFixed(1);
    let d;
    if (flow) {
      d = `M${f(first[0])} ${f(first[1] - 90)}`;
      pts.forEach((q) => { d += ` L${f(q[0])} ${f(q[1])}`; });
      d += ` L${f(lastP[0])} ${f(lastP[1] + 200)}`;
      flowV = [[first[0], first[1] - 90], ...pts, [lastP[0], lastP[1] + 200]].map(([x, y]) => [+f(x), +f(y)]);
      flowL = [0]; for (let i = 1; i < flowV.length; i++) flowL.push(flowL[i - 1] + Math.hypot(flowV[i][0] - flowV[i - 1][0], flowV[i][1] - flowV[i - 1][1]));
      const mt = parseFloat(getComputedStyle(pin).marginTop) || -32;
      pinH = pin.getBoundingClientRect().height || pinH;
      pinUp = -(mt + LIFT); pinDown = mt + LIFT + pinH;
    } else {
      flowV = flowL = null; hopT = 0; pinImg.style.transform = '';
      d = `M${f(first[0] - 110)} ${f(first[1])} L${f(first[0])} ${f(first[1])}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], gap = Math.min(90, (x1 - x0) * 0.3);
        d += ` L${f(x1 - gap)} ${f(y0)} C${f(x1 - gap * 0.35)} ${f(y0)} ${f(x1 - gap * 0.65)} ${f(y1)} ${f(x1)} ${f(y1)}`;
      }
      d += ` L${f(Math.min(lastP[0] + 280, r.width + 10))} ${f(lastP[1])}`;
    }
    // Repeated font, load and observer notifications often have identical geometry.
    if (lut && ink.getAttribute('d') === d) return;
    bed.setAttribute('d', d); ink.setAttribute('d', d); bedD = null;
    bed.style.strokeDashoffset = '';
    len = ink.getTotalLength();
    ink.style.strokeDasharray = `${len} ${len}`;
    lut = new Float32Array((LUT_N + 1) * 2);
    for (let i = 0; i <= LUT_N; i++) { const pt = ink.getPointAtLength(len * i / LUT_N); lut[i * 2] = pt.x; lut[i * 2 + 1] = pt.y; }
    drawn = -1;
    // where along the route each stop's anchor is (the same 200 steps as ever: every fifth sample)
    marks = pts.map((q) => { let best = 0, bd = 1e9; for (let s = 0; s <= 200; s++) { const k = s * 10; const dd = (lut[k] - q[0]) ** 2 + (lut[k + 1] - q[1]) ** 2; if (dd < bd) { bd = dd; best = s / 200; } } return best; });
  }
  const at = (u) => {
    if (!lut) { const pt = ink.getPointAtLength(len * u); return [pt.x, pt.y]; }
    const f = clamp(u) * LUT_N, i = Math.min(LUT_N - 1, Math.floor(f)), k = f - i, a = i * 2;
    return [lut[a] + (lut[a + 2] - lut[a]) * k, lut[a + 1] + (lut[a + 3] - lut[a + 1]) * k];
  };
  return {
    layout,
    draw(y) {
      // the pin walks the route as the route goes up through the screen
      const s = reduced ? 1 : clamp((y + vh * 0.72 - top) / (h * 0.92));
      pinS = reduced ? 1 : lerp(pinS, s, 0.16);
      if (Math.abs(pinS - s) < 0.0004) pinS = s;
      let hopK = 0;
      if (hopT) { hopK = (performance.now() - hopT) / HOP_MS; if (hopK >= 1) { hopT = 0; hopK = 1; } }
      if (pinS === drawn && !hopT && hopK < 1) return;
      drawn = pinS;
      const [px, py] = at(pinS);
      setv(pin, '--px', `${px.toFixed(1)}px`); setv(pin, '--py', `${(py + LIFT).toFixed(1)}px`);
      if (flow && flowL) {
        // the line up to just above the pin's head (raised with it while it hops), the dots on from just under its tip
        const [ty, sx, sy] = hopT ? hopPose(hopK) : [0, 1, 1];
        pinImg.style.transform = hopT ? `translateY(${ty.toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` : '';
        const L = pinS * len, rise = Math.max(0, pinH * (sy - 1) - ty);
        ink.style.strokeDashoffset = (len - Math.max(0, L - pinUp - HALO - rise)).toFixed(1);
        const Lb = L + pinDown + HALO, bd = bedFrom(Lb);
        if (bd !== bedD) { bed.setAttribute('d', bd); bedD = bd; }
        bed.style.strokeDashoffset = (Lb % DOT).toFixed(2);
      } else ink.style.strokeDashoffset = (len * (1 - pinS)).toFixed(1);
      let on = -1; marks.forEach((m, i) => { if (pinS >= m - 0.01) on = i; });
      if (on !== lastOn) {
        stops.forEach((li, i) => li.classList.toggle('is-on', i <= on));
        if (on > lastOn && on >= 0 && !reduced) {
          if (flow && flowL) hopT = performance.now();
          else { pin.classList.remove('is-hop'); void pin.offsetWidth; pin.classList.add('is-hop'); }
        }
        lastOn = on;
      }
    },
  };
})();

// ------------------------------------------------------------------------------------------------ create the moment
// One film plays at a time: the print nearest the middle of the screen (or the one under the pointer); the others
// hold their posters. Six loops decoding together would cost the scroll its smoothness, and one lit print walking
// along the row as it drifts is the better picture anyway.
const strip = (() => {
  const sec = document.querySelector('.hs-moment'); if (!sec) return null;
  const el = sec.querySelector('.strip'), wrap = sec.querySelector('.strip-wrap');
  const items = [...el.children].map((li) => ({ li, v: li.querySelector('video') }));
  items.forEach((it) => { it.v.dataset.own = ''; });   // (also in the markup: site.js takes its videos before this module runs)
  let top = 0, h = 1, w = 1, sx = 0, hover = -1, playing = -1, inView = false;
  items.forEach((it, k) => {
    it.li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = k; });
    it.li.addEventListener('pointerleave', () => { if (hover === k) hover = -1; });
  });
  const play = (k) => {
    if (k === playing) return;
    if (playing >= 0) items[playing].v.pause();
    playing = k;
    if (k < 0 || reduced) return;
    const v = items[k].v;
    if (!v.src && v.dataset.src) { v.src = enc(v, v.dataset.src); v.preload = 'auto'; }
    v.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(-1); });
  return {
    layout() { const r = sec.getBoundingClientRect(); top = r.top + scrollY; h = r.height; w = el.scrollWidth; items.forEach((it) => { it.x = it.li.offsetLeft + it.li.offsetWidth / 2; }); },
    draw(y) {
      inView = y + vh > top + vh * 0.25 && y < top + h - vh * 0.2;
      if (!flow && !reduced) {
        const q = clamp((y + vh - top) / (h + vh * 0.4));
        const to = lerp(vw * 0.06, -(w - vw), outCubic(q) * 0.15 + q * 0.85);
        sx = lerp(sx, to, 0.14);
        setv(el, '--sx', `${sx.toFixed(1)}px`);
      } else el.style.removeProperty('--sx');
      if (!inView || document.hidden || page.inert) { play(-1); return; }
      // the print nearest the screen's middle (desktop: along the drift; phones: along the swipe)
      const off = flow ? -wrap.scrollLeft : sx, mid = vw / 2;
      let best = -1, bd = 1e9;
      items.forEach((it, k) => { const d = Math.abs(it.x + off - mid); if (d < bd) { bd = d; best = k; } });
      play(hover >= 0 ? hover : best);
      items.forEach((it, k) => it.li.classList.toggle('is-lit', k === playing));
    },
  };
})();

// ------------------------------------------------------------------------------------------------ join
// the invitation slides out of its envelope (the print) and comes to rest on the teal paper beside it
const join = (() => {
  const sec = document.querySelector('.hs-join'); if (!sec) return null;
  const card = sec.querySelector('.invite-card'), set = sec.querySelector('.join-set');
  let top = 0, dx = 0, dy = 0, q = 0;
  // (11 Dec, the speed pass) the set's height, kept from the layout (and whenever it changes) instead of read on every
  // frame: read after the frame's writes it made the browser lay the whole page out again, on every frame
  let setH = set.offsetHeight;
  new ResizeObserver(() => { setH = set.offsetHeight; }).observe(set);
  return {
    layout() {
      setH = set.offsetHeight;
      card.style.transform = 'none';
      const r = sec.getBoundingClientRect(), c = card.getBoundingClientRect(), s = set.getBoundingClientRect();
      card.style.transform = '';
      top = r.top + scrollY;
      // from the envelope's middle (the print's lower third, where the card sits in the film)
      dx = flow ? 0 : (s.left + s.width * 0.5) - (c.left + c.width * 0.08);
      dy = flow ? (s.top + s.height * 0.55) - (c.top + c.height * 0.3) : (s.top + s.height * 0.6) - (c.top + c.height * 0.5);
    },
    draw(y) {
      const target = reduced ? 1 : clamp((y + vh * 0.78 - (top + (flow ? setH * 0.9 : 0))) / (vh * 0.62));
      q = reduced ? 1 : lerp(q, target, 0.14);
      const e = outCubic(q), sc = lerp(0.42, 1, outCubic(clamp(q * 1.15)));
      setv(card, '--ix', `${((1 - e) * dx).toFixed(1)}px`);
      setv(card, '--iy', `${((1 - e) * dy).toFixed(1)}px`);
      setv(card, '--ir', `${lerp(flow ? -4 : -9, flow ? 0 : -0.6, e).toFixed(2)}deg`);
      setv(card, '--is', sc.toFixed(3));
      card.style.opacity = (smooth(clamp(q * 4))).toFixed(3);
    },
  };
})();

// ------------------------------------------------------------------------------------------------ layout
// (9 Dec: "the six problems move weirdly on scroll, jittery") on a phone window.innerHeight changes as Safari's bars
// fold away and come back, and each change fired a resize, a re-measure and a snap of every beat's progress (and of the
// travelling card's clock) in the middle of a scroll. On phones the height the story is measured against is the
// large viewport's (100lvh, which does not change while scrolling), and a resize that only changes the height is ignored.
const lvhProbe = PHONE ? Object.assign(document.createElement('div'), { ariaHidden: 'true' }) : null;
if (lvhProbe) { lvhProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none'; document.body.append(lvhProbe); }
const viewH = () => (lvhProbe && lvhProbe.offsetHeight) || innerHeight;
function measure() {
  flow = flowQ.matches; vw = innerWidth; vh = viewH();
  window.VZ = window.VZ || {}; window.VZ.vh = vh;   // (fx-beats measures against the same height)
  const y = scrollY;
  root.classList.toggle('hs-flow', flow);
  beats.forEach((b) => {
    const r = b.el.getBoundingClientRect(); b.top = r.top + y; b.height = r.height;
    const s = b.set.getBoundingClientRect(); b.setTop = s.top + y; b.W = s.width || 1; b.H = s.height || 1;
    b.offLeft = s.left + 40;                                  // how far the screen's left edge is from the print
    b.narrow = Math.min(s.left, vw - s.right) < b.W * 0.55;   // little paper beside the print: things stay closer
    b.el.classList.toggle('is-narrow', b.narrow);
    const st = b.el.querySelector('.beat-stage').getBoundingClientRect();
    b.topGap = flow ? b.H * 0.25 : (s.top - st.top);            // the strings reach up to the stage's top
    DRAW[b.id]?.layout?.();
  });
  grounds.forEach((g) => { g.top = g.el.getBoundingClientRect().top + y; });
  storyTop = story ? story.getBoundingClientRect().top + y : 0; storyH = story?.offsetHeight || 1;
  how?.layout(); strip?.layout(); join?.layout();
  fxBeats()?.layout(beats);   // (fx-beats: the one card that travels the six; it measures the prints and the copy here)
  frame(true);
}
// fx-beats (js/fx-beats.js, 8 Dec 2026): ONE card travels from beat to beat. It is told when the beats are measured and
// runs with each frame; a beat's film waits while its print is under the card (holds)
const fxBeats = () => window.VZ?.fxBeats;
window.VZ = window.VZ || {};
window.VZ.homeStoryRemeasure = () => { if (storyTop) fxBeats()?.layout(beats); };
let storyTop = 0, storyH = 1;

// ------------------------------------------------------------------------------------------------ every frame
let t0 = performance.now(), last = t0;
function frame(still = false) {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000, y = scrollTop();
  // the beats
  let current = -1;
  beats.forEach((b) => {
    let p;
    if (flow) p = (y + vh - b.setTop) / (b.H * 0.5 + vh * 0.65);
    else p = (y - b.top) / Math.max(1, b.height - vh);
    b.pRaw = p;
    p = clamp(p);
    const near = y + vh > b.top - vh * 0.5 && y < b.top + b.height + vh * 0.2;
    b.visible = y + vh > b.top && y < b.top + b.height;
    if (!near && !still) return;
    b.ps = reduced || still ? p : lerp(b.ps, p, 0.18);
    if (Math.abs(b.ps - p) < 0.0005) b.ps = p;
    b.p = b.ps;
    if (!flow) {
      const [a, ans, f] = STATES[b.id];
      setState(b, reduced || b.pRaw > a, reduced || b.pRaw > ans, reduced || b.pRaw > f);
    }
    DRAW[b.id]?.draw(reduced ? 1 : b.ps, t, still, dt);
    // (the audit, 6 Dec) a beat that has let go scrolls up under the story's bar: its stage fades out under the bar
    // instead of running through the six names (css: .beat-stage.is-leaving). --cut is the bar's foot in the stage's
    // own pixels; it eases in over the first 90 px so nothing jumps as the stage lets go.
    if (!flow && b.stage) {
      const over = y - (b.top + b.height - vh);
      const leaving = over > 0 && over < vh;
      if (leaving !== b.leaving) { b.leaving = leaving; b.stage.classList.toggle('is-leaving', leaving); }
      if (leaving) setv(b.stage, '--cut', `${((over + (bar ? bar.getBoundingClientRect().top : 0) + 52) * smooth(Math.min(1, over / 90))).toFixed(1)}px`);
    } else if (b.leaving) { b.leaving = false; b.stage.classList.remove('is-leaving'); }
    if (y >= b.top - vh * 0.5 && y < b.top + b.height - vh * 0.5) current = b.k;
  });
  if (time && B.time) time.near(B.time.top - y);
  if (time && B.time && !B.time.visible) time.hide();
  // the bar
  if (story) {
    // (12 Dec) in the flow the bar is fixed to the screen (css): it comes on as the story's top reaches the bar, where
    // the sticky bar began to stick, not a fifth of a screen early (it would sit over the section before)
    const on = y > storyTop - (flow ? 60 : vh * 0.2) && y < storyTop + storyH - vh * 0.7;
    story.classList.toggle('is-on', on);
    if (barProgress) setv(barProgress, '--story-p', clamp((y - storyTop) / Math.max(1, storyH - vh)).toFixed(4));
    setBar(current, still);
  }
  fxBeats()?.frame(beats);
  films(y);
  how?.draw(y); strip?.draw(y); join?.draw(y);
  paintInk(paintGround(y));
}

// ------------------------------------------------------------------------------------------------ in the flow: states
// follow the elements (the question when its bubble comes up, the answer when its headline does)
const flowIO = new IntersectionObserver((ens) => ens.forEach((en) => {
  if (!flow || !en.isIntersecting) return;
  const b = beats.find((x) => x.el.contains(en.target)); if (!b) return;
  if (en.target.classList.contains('chat')) b.el.classList.add('is-ask');
  if (en.target === b.h) { b.el.classList.add('is-answer'); setWords(b.h, true); }
  if (en.target.classList.contains('beat-facts')) b.el.classList.add('is-facts');
}), { rootMargin: '0px 0px -14% 0px' });
beats.forEach((b) => { [b.el.querySelector('.chat'), b.h, b.el.querySelector('.beat-facts')].forEach((el) => el && flowIO.observe(el)); });

// ------------------------------------------------------------------------------------------------ the rest
// the index's rows draw in; the cities' pins drop on their names and their numbers count up
const onEnter = (els, fn, margin = '0px 0px -12% 0px') => {
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); fn(en.target); } }), { rootMargin: margin });
  els.forEach((el) => io.observe(el));
};
const index = document.querySelector('.hs-index');
if (index) { [...index.children].forEach((li, i) => setv(li, '--i', i)); onEnter([index], (el) => el.classList.add('is-in')); }
const rows = [...document.querySelectorAll('.city-rows li')];
function countUp(el) {
  const to = +el.dataset.to; if (!to || reduced) return;
  const plus = el.dataset.plus ? '+' : '', fmt = (v) => Math.round(v).toLocaleString('en-GB') + plus;
  const t0c = performance.now(), D = 1400;
  const tick = (now) => { const k = clamp((now - t0c) / D); el.textContent = fmt(to * outCubic(k)); if (k < 1) requestAnimationFrame(tick); };
  el.textContent = fmt(0); requestAnimationFrame(tick);
}
rows.forEach((li, i) => setv(li, '--d', `${0.25 + i * 0.05}s`));
onEnter(rows, (li) => { li.classList.add('is-in'); const n = li.querySelector('.cr-num[data-to]'); if (n) countUp(n); }, '0px 0px -10% 0px');

// the beats' films are this script's, not the shell's: a beat's film is made ready a screen before it arrives (so its
// start never stalls the scroll) and plays only while its beat is on screen (the first beat's scrub and loop are its
// own draw's; data-own is in the markup too, as site.js takes its videos before this module runs)
// (an action starts once half its print is on screen, so it is seen from its start: an observer, no layout reads here)
const halfIO = new IntersectionObserver((ens) => { ens.forEach((en) => { en.target._half = en.intersectionRatio >= 0.5; }); films(scrollY); }, { threshold: [0, 0.5] });
// (films agent, 6 Dec) a beat's film with an action (data-act: tools/site_cuts) plays the action once as its beat comes
// on screen, then its rest loops (site.js's player does the hand-over, VZ.films.act); far away, it goes back to the start
beats.forEach((b) => {
  b.vids = [...b.el.querySelectorAll('video')]; b.vids.forEach((v) => { v.dataset.own = ''; }); b.loop = b.id === 'time' ? null : b.vids[0];
  if (b.loop?.dataset.act && !reduced && window.VZ?.films?.act) { b.card = window.VZ.films.act(b.loop, () => b.visible && !document.hidden && !page.inert); b.loop.loop = false; halfIO.observe(b.loop); }
});
function films(y) {
  beats.forEach((b) => {
    const v = b.loop; if (!v || reduced) return;
    const ahead = y + vh * 2.2 > b.top && y < b.top + b.height + vh;
    if (ahead && !v.src && v.dataset.src) { v.preload = 'auto'; if (b.card) b.card.toAct(); else v.src = enc(v, v.dataset.src); }
    if (!ahead && b.card && v.dataset.phase === 'rest') { v._swap++; v.pause(); v.removeAttribute('src'); v.load(); delete v.dataset.phase; v.poster = v.dataset.act.replace(/\.mp4$/, '.jpg'); }
    // (fx-beats: the card is over this print, flying to or from it: its film waits, on the frame the card took)
    const on = b.visible && !document.hidden && !page.inert && !(b.card && v.dataset.phase === 'act' && v.paused && !v._half) && !fxBeats()?.holds(b);
    if (on && v.paused && v.src && !(v.ended && v.dataset.phase === 'rest')) v.play().catch(() => {});   // (ended and waiting for its rest: site.js swaps it in)
    else if (!on && !v.paused) v.pause();
  });
}
document.addEventListener('visibilitychange', () => films(scrollY));
if (reduced) {
  // a still, calm version: the posters, every beat at its end
  page.querySelectorAll('video[data-src]').forEach((v) => { if (v.dataset.act) v.poster = v.dataset.src.replace(/\.mp4$/, '.jpg'); v.removeAttribute('data-src'); });
}

// ------------------------------------------------------------------------------------------------ start
const ready = Promise.race([document.fonts?.ready || Promise.resolve(), new Promise((r) => setTimeout(r, 1200))]);
await ready;
measure();
const remeasure = () => measure();
let rz = 0;
let rzW = innerWidth;
addEventListener('resize', () => { if (PHONE && innerWidth === rzW) return; rzW = innerWidth; cancelAnimationFrame(rz); rz = requestAnimationFrame(remeasure); });
flowQ.addEventListener('change', remeasure);
// images and late layout (the hero's height settles, the footer's partial) shift the page: measure again
addEventListener('load', remeasure);
new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(remeasure); }).observe(page);
document.addEventListener('vz:menu', ({ detail: open }) => {
  if (open) { time?.hide(); films(scrollY); strip?.draw(scrollY); }
  else frame(false);
});
const tick = () => { if (!page.inert && !document.hidden) frame(false); };
if (window.gsap) window.gsap.ticker.add(tick);
else { const loop = () => { tick(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
