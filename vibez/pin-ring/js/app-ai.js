// VIBEZ · Paper Studio · The app, feature 03: "Recommendations made for you." (app.html .ap-ai)
//
// The film's S14 carried out on to the page: its brass compass with the VIBEZ pin as the needle, its two teal range
// rings printed on the paper, and its ceramic places, seen through the film's own camera (S14's camera B, 42 degrees
// down) and lit by its window light. Everything is a render of the film's scene (tools/app_ai/render.py: the
// storyboard's own s11.py, plus S09's bed, S08's plane and the set's boat and cloche plate), laid on the paper where
// the film's camera sees it: the page projects every point through that camera (AI.P, a 3 x 4 matrix to render px).
//
// The scroll tells the AI's three parts, in step with the list beside it (clock T):
//   0 .. 1  the section comes in: the rings draw themselves round the compass (inner, then outer), the places are
//           set down on the outer ring in plain plaster (S11's architect's-model white), each with a soft tap as the
//           ring passes it, and the needle swings round and settles on north. (The film: S14, 33.3 - 34.4.)
//   1 .. 2  AI recommendations: the needle swings to three picks in turn, and each takes its colour: a destination
//           (the palm), a hotel (the bed), something to do (the guitar).
//   2 .. 3  Smart detection: the needle sweeps a full turn; the coffee and the fish take their colour as it passes
//           them, and every place in colour comes in to the inner ring, beside you: the film's own S14 picture.
//   3 .. 4  Tailored itineraries: the plane (far out) takes its colour, and S15's inlaid dashes print a route from it
//           to the bed, the palm and the guitar: from your flight to the night out; the needle follows it stop by stop.
// Scrolled back, it all runs back. The needle is never quite still (a compass's needle lives), and on a desktop it
// looks at what you point at: hover a place and it swings to it, and the place lifts.
//
// Layout: desktops pin the section (300vh) with the copy left and the world filling the right, past the edge of the
// page. Phones: the copy, then a sticky stage (the world, framed tighter) over the list, which opens one part at a
// time as the scroll runs the clock. Reduced motion: no pinning, no clock: the finished picture (every part told),
// the list open. The needle sprites are 24 angles, 15 degrees apart; between two the page turns each by the rest in
// the paper's own plane (J R J^-1 about the pivot) and blends them, so the needle turns smoothly at any angle.
import { AI } from './app-ai-data.js';

const sec = document.querySelector('.ap-ai');
if (sec && AI) main(sec);

function main(sec) {
  const { gsap, ScrollTrigger } = window;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const MQ = matchMedia('(max-width: 760px), (max-width: 1100px) and (orientation: portrait)');   // = app-ai.css
  const phone = () => MQ.matches;
  const stage = sec.querySelector('.ap-ai-stage');
  const play = sec.querySelector('.ap-ai-play');
  const cv = stage.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const items = [...sec.querySelectorAll('.ap-ai-item')];

  // ------------------------------------------------------------------------------------------------ maths
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (x, a, b) => clamp((x - a) / (b - a));
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const eio = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const eout = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const P = AI.P;
  const proj = (x, y, z = 0) => {
    const w = P[2][0] * x + P[2][1] * y + P[2][2] * z + P[2][3];
    return [(P[0][0] * x + P[0][1] * y + P[0][2] * z + P[0][3]) / w, (P[1][0] * x + P[1][1] * y + P[1][2] * z + P[1][3]) / w];
  };
  const at = (r, deg) => { const a = deg * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
  // the needle swings like the film's: out past its mark, back, settled (a damped spring in the swing's own time)
  const swing = (t) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.exp(-4.2 * t) * Math.cos(t * Math.PI * 1.5); };
  // a soft tap: the piece lifts a little and lands, with one small after-bounce
  const tap = (t, h) => { if (t <= 0 || t >= 1) return 0; if (t < 0.72) { const u = t / 0.72; return h * 4 * u * (1 - u); } const u = (t - 0.72) / 0.28; return h * 0.12 * 4 * u * (1 - u); };

  // ------------------------------------------------------------------------------------------------ the places
  const L = AI.layout, PC = AI.pieces;
  const NAMES = Object.keys(L);
  const NORTH = 90 + AI.cyaw;                                     // the dial's N (the case is turned by the film)
  const bearingOf = (nm, spot = 'field') => (L[nm][spot] || L[nm].field)[1];
  // part 1's picks, part 2's detected places and comers-in, part 3's route
  const PICKS = [['palm', 1.06], ['bed', 1.40], ['guitar', 1.72]];        // [place, when the needle leaves for it]
  const FIVE = ['palm', 'bed', 'guitar', 'cafe', 'fish'];
  const DETECT = ['cafe', 'fish'];
  const SCAN0 = 2.04, SCAN1 = 2.5;                                     // the needle's full turn
  const COME0 = 2.5, COME_D = 0.24, COME_STEP = 0.045;
  const STOPS = AI.route.stops;
  const ROUTE0 = 3.2, ROUTE1 = 3.86;

  // the order they come in: nearest the lens first, as the film sets things down
  const comeOrder = FIVE.slice().sort((a, b) => PC[a].home.xy[1] - PC[b].home.xy[1]);
  // part 0: each place is set down as the outer ring's line passes it (the ring draws from the front, anticlockwise)
  const RING_A0 = 270;
  const ringT = [[0.06, 0.42], [0.22, 0.66]];                          // inner, outer: [start, end] in T
  const ringHead = (k, T) => RING_A0 + 360 * eio(span(T, ringT[k][0], ringT[k][1]));
  const dropT = {};
  NAMES.forEach((nm) => {
    const b = bearingOf(nm);
    const u = (((b - RING_A0) % 360) + 360) % 360 / 360;
    dropT[nm] = lerp(ringT[1][0], ringT[1][1], u) + 0.02 + (L[nm].field[0] > 3.2 ? 0.16 : 0);
  });

  // the needle's bearing at T (before the idle life and the pointer)
  function needleAt(T) {
    let a = NORTH - 150;                                            // where it lies before it swings in
    a = lerp(a, NORTH, swing(span(T, 0.34, 0.92)));
    let from = NORTH;
    for (const [nm, t0] of PICKS) {
      const to = unwrap(from, bearingOf(nm));
      a = lerp(a, to, swing(span(T, t0, t0 + 0.24)));
      if (T < t0) return a;
      from = to;
    }
    // part 2: a full turn from the guitar back to the guitar
    if (T < SCAN0) return a;
    const g = from;
    a = g + 360 * eio(span(T, SCAN0, SCAN1));
    if (T < 3.0) return a;
    // part 3: to the plane, then each stop as the route reaches it
    let cur = g + 360;
    a = lerp(cur, unwrap(cur, bearingOf('plane')), swing(span(T, 3.02, 3.24)));
    cur = unwrap(cur, bearingOf('plane'));
    for (let i = 1; i < STOPS.length; i++) {
      const tr = lerp(ROUTE0, ROUTE1, STOPS[i].u) - 0.05;
      const to = unwrap(cur, STOPS[i].bearing);
      a = lerp(a, to, swing(span(T, tr, tr + 0.2)));
      cur = to;
    }
    return a;
  }
  function unwrap(from, to) { let d = ((to - from) % 360 + 540) % 360 - 180; return from + d; }
  // when the scan passes each detected place (its colour comes as the needle's tip crosses it)
  const detectT = {};
  DETECT.forEach((nm) => {
    const g = bearingOf('guitar');
    let b = bearingOf(nm); while (b < g) b += 360;
    const frac = (b - g) / 360;
    // invert eio
    let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (eio(m) < frac) lo = m; else hi = m; }
    detectT[nm] = lerp(SCAN0, SCAN1, lo) - 0.01;
  });
  const colourT = { palm: PICKS[0][1] + 0.17, bed: PICKS[1][1] + 0.17, guitar: PICKS[2][1] + 0.17, ...detectT, plane: 3.06 };
  const COLOUR_D = 0.16;

  // the state of one place at T: where it stands (plane metres), how high it is lifted, how much colour it has
  function pieceAt(nm, T) {
    const lay = L[nm];
    const f = PC[nm].field, h = PC[nm].home;
    let x = f.xy[0], y = f.xy[1], z = 0, glide = 0, colour = 0, shown = 1;
    // set down (part 0)
    const d0 = dropT[nm];
    const dt = span(T, d0 - 0.12, d0 + 0.08);
    shown = T < d0 - 0.12 ? 0 : 1;
    if (dt < 1) z += (1 - eout(dt * 1.15)) * 0.55 + (dt > 0.86 ? tap((dt - 0.86) / 0.14, 0.05) : 0);
    // colour (a little hop as it takes it)
    if (colourT[nm] != null) {
      const ct = span(T, colourT[nm], colourT[nm] + COLOUR_D);
      colour = smooth(span(ct, 0.15, 0.75));
      z += tap(ct, 0.13);
    }
    // in to the inner ring (part 2)
    if (h && FIVE.includes(nm)) {
      const k = comeOrder.indexOf(nm);
      const t0 = COME0 + k * COME_STEP;
      glide = eio(span(T, t0, t0 + COME_D));
      const gt = span(T, t0, t0 + COME_D * 1.25);
      x = lerp(f.xy[0], h.xy[0], glide); y = lerp(f.xy[1], h.xy[1], glide);
      z += Math.sin(Math.PI * clamp(glide)) * 0.16 + (gt > 0.8 ? tap((gt - 0.8) / 0.2, 0.035) : 0);
    }
    // the route reaches it (part 3): a nod
    const si = STOPS.findIndex((s) => s.name === nm);
    if (si > 0) z += tap(span(T, lerp(ROUTE0, ROUTE1, STOPS[si].u) + 0.02, lerp(ROUTE0, ROUTE1, STOPS[si].u) + 0.14), 0.07);
    if (lay.plaster_only) colour = 0;
    return { x, y, z, glide, colour, shown };
  }

  // ------------------------------------------------------------------------------------------------ the sheets
  let set = null, sheets = [], ready = false, near = false;
  const SPR = AI.spr;
  function pickSet(scale) { return scale * Math.min(devicePixelRatio || 1, 2) > 0.55 ? 's2' : 's1'; }
  function load(tag) {
    if (set === tag) return;
    set = tag;
    const S = AI.sheets[tag];
    const ims = S.files.map((f) => { const im = new Image(); im.decoding = 'async'; im.src = `img/app/ai/${f}`; return im; });
    Promise.all(ims.map((im) => im.decode().catch(() => null))).then(() => {
      if (set !== tag) return;
      sheets = ims; ready = true; stage.classList.add('is-ready'); draw();
    });
  }
  // draw sprite `name` (its own place in render px) moved by (dx, dy) render px and scaled k about its foot (fx, fy)
  function sprite(name, dx = 0, dy = 0, k = 1, fx = 0, fy = 0, alpha = 1) {
    const S = AI.sheets[set], r = S.rects[name], d = SPR[name];
    if (!r || !d || alpha <= 0.002) return;
    const im = sheets[r[0]]; if (!im) return;
    ctx.globalAlpha = alpha;
    const x = fx + (d[0] - fx) * k + dx, y = fy + (d[1] - fy) * k + dy;
    ctx.drawImage(im, r[1], r[2], r[3], r[4], x, y, d[2] * k, d[3] * k);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------------------------------------ the frame
  let W = 0, H = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
  const ring2 = Array.from({ length: 64 }, (_, i) => at(AI.rings.r[1] + 0.02, i * 360 / 64)).map(([x, y]) => proj(x, y));
  const unionBox = (names, extra = []) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = (a, b, c, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
    names.forEach((n) => { const d = SPR[n]; if (d) add(d[0], d[1], d[0] + d[2], d[1] + d[3]); });
    extra.forEach(([u, v]) => add(u, v, u, v));
    return [x0, y0, x1, y1];
  };
  function layout() {
    const r = stage.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    const mobile = phone();
    const fieldNames = NAMES.filter((n) => n !== 'boat').map((n) => `${n}-field-plaster`);
    const box = unionBox(['compass', ...fieldNames], ring2);
    const mast = mobile ? 0 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-h')) || 84);
    const padT = mobile ? 6 : mast + 18, padB = mobile ? 4 : 36, padL = mobile ? 2 : 12, padR = mobile ? 2 : 20;
    const bw = box[2] - box[0], bh = box[3] - box[1];
    sc = Math.min((W - padL - padR) / bw, (H - padT - padB) / bh, mobile ? 1 : 0.6);
    ox = padL + (W - padL - padR - bw * sc) / 2 - box[0] * sc;
    oy = padT + (H - padT - padB - bh * sc) / 2 - box[1] * sc;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    if (near) load(pickSet(sc));
    needleBuf = null;
  }

  // ------------------------------------------------------------------------------------------------ drawing
  const RGB = AI.rings.rgb;
  function ringPath(k, T) {
    const r = AI.rings.r[k], w = AI.rings.w;
    const t = span(T, ringT[k][0], ringT[k][1]);
    if (t <= 0) return;
    const a0 = RING_A0, a1 = ringHead(k, T);
    const n = Math.max(2, Math.ceil((a1 - a0) / 1.5));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const [x, y] = at(r + w / 2, lerp(a0, a1, i / n)); const [u, v] = proj(x, y, 0.002); i ? ctx.lineTo(u, v) : ctx.moveTo(u, v); }
    for (let i = n; i >= 0; i--) { const [x, y] = at(r - w / 2, lerp(a0, a1, i / n)); const [u, v] = proj(x, y, 0.002); ctx.lineTo(u, v); }
    ctx.closePath();
    ctx.fillStyle = `rgb(${RGB[0]},${RGB[1]},${RGB[2]})`;
    ctx.fill();
  }

  function routeDraw(T) {
    const head = eio(span(T, ROUTE0, ROUTE1)) * 1.0001;
    if (head <= 0) return;
    const D = AI.route.dashes;
    ctx.save();
    ctx.beginPath();
    const ppm = PC.palm.home.ppm;
    const hw = 0.05 * ppm;                                           // half a dash's width, roomy
    const n = D.length;
    for (let i = 0; i < n; i++) {
      const d = D[i];
      // each dash prints over its own short stretch of the route
      const u0 = d.u - 0.5 / n, u1 = d.u + 0.5 / n;
      if (head <= u0) break;
      const f = clamp((head - u0) / (u1 - u0));
      const bx = lerp(d.a[0], d.b[0], f), by = lerp(d.a[1], d.b[1], f);
      let tx = d.b[0] - d.a[0], ty = d.b[1] - d.a[1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const nx = -ty * hw, ny = tx * hw, ex = tx * hw * 0.6, ey = ty * hw * 0.6;
      ctx.moveTo(d.a[0] - ex + nx, d.a[1] - ey + ny); ctx.lineTo(bx + (f >= 1 ? ex : 0) + nx, by + (f >= 1 ? ey : 0) + ny);
      ctx.lineTo(bx + (f >= 1 ? ex : 0) - nx, by + (f >= 1 ? ey : 0) - ny); ctx.lineTo(d.a[0] - ex - nx, d.a[1] - ey - ny); ctx.closePath();
    }
    ctx.clip();
    sprite('route');
    ctx.restore();
  }

  // the needle: two neighbouring frames, each turned the rest of the way in the paper's plane, blended exactly
  let needleBuf = null, nctx = null;
  const NZ = AI.needle.z - 0.03;
  const pivot = proj(0, 0, NZ);
  const J = (() => { const e = 0.05; const a = proj(e, 0, NZ), b = proj(0, e, NZ); return [(a[0] - pivot[0]) / e, (b[0] - pivot[0]) / e, (a[1] - pivot[1]) / e, (b[1] - pivot[1]) / e]; })();
  const Ji = (() => { const [a, b, c, d] = J, det = a * d - b * c; return [d / det, -b / det, -c / det, a / det]; })();
  function turn(delta) {                                            // J R(delta) J^-1, as canvas (a, b, c, d)
    const r = delta * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
    const [a, b, c, d] = J, [ia, ib, ic, id] = Ji;
    const m00 = a * cs + b * sn, m01 = -a * sn + b * cs, m10 = c * cs + d * sn, m11 = -c * sn + d * cs;
    return [m00 * ia + m01 * ic, m10 * ia + m11 * ic, m00 * ib + m01 * id, m10 * ib + m11 * id];
  }
  const NB = 340;                                                     // the needle's buffer, render px each way of the pivot
  function needleDraw(theta) {
    const step = AI.needle.step;
    const t = ((theta % 360) + 360) % 360;
    const k0 = Math.floor(t / step), w = t / step - k0;
    const a0 = k0 * step, a1 = ((k0 + 1) * step) % 360;
    const res = Math.max(0.25, sc * dpr);
    const bs = Math.ceil(NB * 2 * res);
    if (!needleBuf || needleBuf.width !== bs) { needleBuf = document.createElement('canvas'); needleBuf.width = needleBuf.height = bs; nctx = needleBuf.getContext('2d'); }
    nctx.setTransform(1, 0, 0, 1, 0, 0);
    nctx.clearRect(0, 0, bs, bs);
    nctx.globalCompositeOperation = 'lighter';
    for (const [a, al] of [[a0, 1 - w], [a1, w]]) {
      if (al < 0.002) continue;
      const name = `needle-${String(a).padStart(3, '0')}`;
      const r = AI.sheets[set].rects[name], d = SPR[name]; if (!r) continue;
      let delta = t - a; if (delta > 180) delta -= 360; if (delta < -180) delta += 360;
      const [ma, mb, mc, md] = turn(delta);
      // buffer px = res * (M (p - pivot)) + NB*res
      nctx.setTransform(res * ma, res * mb, res * mc, res * md, NB * res, NB * res);
      nctx.globalAlpha = al;
      nctx.drawImage(sheets[r[0]], r[1], r[2], r[3], r[4], d[0] - pivot[0], d[1] - pivot[1], d[2], d[3]);
    }
    nctx.globalAlpha = 1;
    nctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(needleBuf, pivot[0] - NB, pivot[1] - NB, NB * 2, NB * 2);
  }

  function pieceDraw(nm, s, pass) {
    const lay = L[nm];
    if (!s.shown) return;
    const f = PC[nm].field, h = PC[nm].home;
    const [fu, fv] = proj(s.x, s.y, 0);
    const kF = (lerp(f.ppm, h ? h.ppm : f.ppm, s.glide)) / f.ppm;
    const up = [lerp(f.up[0], h ? h.up[0] : f.up[0], s.glide), lerp(f.up[1], h ? h.up[1] : f.up[1], s.glide)];   // render px per metre up
    if (pass === 'sh') {
      // the shadow stays on the paper: it slides with the piece, and the higher the piece the softer and fainter
      const lift = clamp(s.z / 0.5);
      const sx = s.x + s.z * 1.196, sy = s.y + s.z * 0.893;            // along the key (0.67, 0.50, -0.56)
      const [su, sv] = proj(sx, sy, 0);
      const al = 1 - lift * 0.55;
      const grow = 1 + lift * 0.18;
      const one = (spot, a) => { const st = PC[nm][spot]; sprite(`${nm}-${spot}-sh`, su - st.foot[0], sv - st.foot[1], grow * kF * f.ppm / st.ppm, st.foot[0], st.foot[1], a * al); };
      if (h && s.glide > 0) { one('field', 1 - smooth(span(s.glide, 0.35, 0.65))); one('home', smooth(span(s.glide, 0.35, 0.65))); } else one('field', 1);
      return;
    }
    const lu = up[0] * s.z, lv = up[1] * s.z;
    const drawAt = (spot, look, a) => {
      const st = PC[nm][spot];
      const k = kF * f.ppm / st.ppm;
      sprite(`${nm}-${spot}-${look}`, fu - st.foot[0] + lu, fv - st.foot[1] + lv, k, st.foot[0], st.foot[1], a);
    };
    const home = h && s.glide > 0 ? smooth(span(s.glide, 0.3, 0.7)) : 0;
    if (home < 1) {
      drawAt('field', 'plaster', 1);
      if (!lay.plaster_only && s.colour > 0) drawAt('field', 'colour', s.colour);
    }
    if (home > 0) drawAt('home', 'colour', home);
  }

  let T = 0, Tt = 0, idle = 0, theta = NORTH;
  let hover = null, hoverLift = {}, magnet = null, magnetW = 0;
  function draw() {
    if (!ready) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr);
    ctx.imageSmoothingQuality = 'high';
    ringPath(0, T); ringPath(1, T);
    routeDraw(T);
    const st = {};
    NAMES.forEach((nm) => { st[nm] = pieceAt(nm, T); st[nm].z += hoverLift[nm] || 0; });
    // the compass is there from the start (the film's S14 opens on it); its shadow first, with the places'
    sprite('compass-sh');
    NAMES.forEach((nm) => pieceDraw(nm, st[nm], 'sh'));
    const order = NAMES.slice().sort((a, b) => st[b].y - st[a].y);
    let compassDone = false;
    const compass = () => { sprite('compass'); needleDraw(theta); compassDone = true; };
    for (const nm of order) {
      if (!compassDone && st[nm].y < 0.2) compass();
      pieceDraw(nm, st[nm], 'obj');
    }
    if (!compassDone) compass();
  }

  // ------------------------------------------------------------------------------------------------ the list
  let on = -1;
  function pick(i) {
    if (i === on) return; on = i;
    items.forEach((it, k) => it.classList.toggle('is-on', k === i));
  }
  const fitItems = () => items.forEach((it) => { const p = it.querySelector('p'); if (p) p.style.setProperty('--h', p.scrollHeight + 'px'); });
  fitItems(); document.fonts?.ready?.then(fitItems);

  // ------------------------------------------------------------------------------------------------ the clock
  let st = null;
  const ACT_T = [1.93, 2.93, 3.93];
  function target() {
    if (reduced) return 4;
    const trig = phone() ? play : sec;
    const r = trig.getBoundingClientRect();
    const vh = innerHeight;
    const top = phone() ? (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-h')) || 64) : 0;
    const len = r.height - (phone() ? (vh - top) : vh);
    const p = (top - r.top) / Math.max(1, len);
    if (p <= 0) return clamp((vh * 0.92 - r.top) / (vh * 0.92 - top)) * 1;      // coming in
    return 1 + 3 * clamp(p);
  }
  items.forEach((it, k) => it.addEventListener('click', () => {
    if (reduced) return;
    const trig = phone() ? play : sec;
    const r = trig.getBoundingClientRect();
    const top = phone() ? (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-h')) || 64) : 0;
    const len = r.height - (phone() ? innerHeight - top : innerHeight);
    const y = scrollY + r.top - top + len * (ACT_T[k] - 1) / 3;
    window.VZ?.scrollTo ? window.VZ.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' });
  }));

  // ------------------------------------------------------------------------------------------------ pointer: the needle looks at what you point at
  const toRender = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) - ox) / sc, ((e.clientY - r.top) - oy) / sc]; };
  // the plane point under a render px (z = 0): invert the ground homography
  const Hm = [[P[0][0], P[0][1], P[0][3]], [P[1][0], P[1][1], P[1][3]], [P[2][0], P[2][1], P[2][3]]];
  const Hi = (() => {
    const m = Hm, a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], i = m[2][2];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  })();
  const ground = (u, v) => { const w = Hi[2][0] * u + Hi[2][1] * v + Hi[2][2]; return [(Hi[0][0] * u + Hi[0][1] * v + Hi[0][2]) / w, (Hi[1][0] * u + Hi[1][1] * v + Hi[1][2]) / w]; };
  if (fine && !reduced) {
    cv.addEventListener('pointermove', (e) => {
      const [u, v] = toRender(e);
      // a place under the pointer (its drawn picture, a little inset), nearest first
      let best = null;
      const stt = {};
      NAMES.forEach((nm) => { stt[nm] = pieceAt(nm, T); });
      for (const nm of NAMES.slice().sort((a, b) => stt[a].y - stt[b].y)) {
        const s = stt[nm]; if (!s.shown) continue;
        const spot = s.glide > 0.5 ? 'home' : 'field', pc = PC[nm][spot];
        const d = SPR[`${nm}-${spot}-${L[nm].plaster_only ? 'plaster' : 'plaster'}`] || SPR[`${nm}-${spot}-colour`];
        if (!d) continue;
        const [fu, fv] = proj(s.x, s.y, 0);
        const x0 = d[0] - pc.foot[0] + fu, y0 = d[1] - pc.foot[1] + fv;
        if (u > x0 + d[2] * 0.12 && u < x0 + d[2] * 0.88 && v > y0 + d[3] * 0.08 && v < y0 + d[3] * 0.95) { best = nm; break; }
      }
      hover = best;
      const g = ground(u, v);
      if (best) { const s = stt[best]; magnet = Math.atan2(s.y, s.x) * 180 / Math.PI; }
      else if (Math.hypot(g[0], g[1]) < 1.05) magnet = Math.atan2(g[1], g[0]) * 180 / Math.PI;     // on the compass: it follows you
      else magnet = null;
      cv.style.cursor = best ? 'pointer' : '';
    });
    cv.addEventListener('pointerleave', () => { hover = null; magnet = null; cv.style.cursor = ''; });
  }

  // ------------------------------------------------------------------------------------------------ run
  let vis = false, last = performance.now(), mw = 0, mAng = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    Tt = target();
    T += (Tt - T) * (1 - Math.exp(-dt * 7));
    if (Math.abs(Tt - T) < 0.0004) T = Tt;
    if (window.__aiT != null) T = Tt = window.__aiT;                 // QA: hold the clock (tools/app_ai/qa.py)
    idle += dt;
    pick(T < 2 ? 0 : T < 3 ? 1 : 2);
    let a = needleAt(T);
    if (!reduced) a += Math.sin(idle * 1.3) * 0.7 + Math.sin(idle * 2.9 + 1) * 0.35;   // a compass's needle lives
    // the pointer's pull: springs toward the bearing you point at, and back when you leave
    mw += ((magnet != null ? 1 : 0) - mw) * (1 - Math.exp(-dt * (magnet != null ? 5 : 3)));
    if (magnet != null) mAng = unwrap(a, magnet);
    theta = lerp(a, mAng, smooth(mw));
    NAMES.forEach((nm) => { hoverLift[nm] = lerp(hoverLift[nm] || 0, hover === nm ? 0.07 : 0, 1 - Math.exp(-dt * 10)); });
    draw();
  }
  let running = false, raf = 0;
  function tick() {
    frame(performance.now());
    if (!gsap && running) raf = requestAnimationFrame(tick);
  }
  function sync() {
    const active = vis && !document.hidden && !sec.closest('[inert]');
    if (active === running) return;
    running = active;
    if (active) {
      last = performance.now();
      if (gsap) gsap.ticker.add(tick); else raf = requestAnimationFrame(tick);
    } else if (gsap) gsap.ticker.remove(tick);
    else cancelAnimationFrame(raf);
  }
  layout();
  let lw = W, lh = H;
  const relayout = () => { const r = stage.getBoundingClientRect(); if (Math.round(r.width) === lw && Math.round(r.height) === lh) return; layout(); lw = W; lh = H; draw(); };
  addEventListener('resize', () => { fitItems(); relayout(); });
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(stage);
  // the sheets load when the section comes near
  new IntersectionObserver((en) => { if (en[0].isIntersecting && !near) { near = true; load(pickSet(sc)); } }, { rootMargin: '1400px 0px' }).observe(stage);
  if (reduced) {
    T = Tt = 4; theta = needleAt(4); pick(-1);
    items.forEach((it) => it.classList.add('is-on'));
    new IntersectionObserver((en) => { if (en[0].isIntersecting) draw(); }, { rootMargin: '600px 0px' }).observe(stage);
    return;
  }
  new IntersectionObserver(([entry]) => { vis = entry.isIntersecting; sync(); }, { rootMargin: '200px 0px' }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('vz:menu', sync);
  T = target(); pick(0);
}
