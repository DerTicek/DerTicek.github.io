// VIBEZ · Paper Studio · Find new favourites: the tips pile up round the print.
//
// Adrian (5 Dec, round one): "Find new favourites card - you removed the envelopes/cards from the website? if so pls
// readd them but similarly to the clouds piling up around the card in the plane card, make these envelopes fall near
// the card and maybe tilt/lean againts it." While the film's two postcards and its stamp cross from the page into the
// film (favcards.js), more tips come down out of the page's sky and settle round the print, as flight's clouds bank up
// round its print: postcards in S11's own design (other places from the film's photo library, the same friends) and
// S22's envelope (its address side with its stamps, its back with the flap), and one loose stamp. Each comes down like
// paper: a side-to-side glide (it stalls and tips up at the end of each swing), a slow turn, a tumble for some, slowing
// over the paper on its cushion of air, then a slide and a settle. Most lie on the paper round the print's foot and
// sides, a little over each other; one leans against the print's face and one against its edge: each comes down
// against the print, its top edge catches it a little high and it slips down until its foot is on the paper. When the
// film closes, a gust from the left lifts them off in turn (the windward edge first), tumbling away up and back.
//
// Drawn as paper cards in the ring's 3D, as the 4 Dec cards were: each face (img/props/favpile.webp, from
// tools/favourites_web/pile/make_pile.py) through an affine map of its pose, its edge as a sliver of its back, shaded
// for how it faces the films' key light (ring.js L) with a faint sheen, its shadow cast along that light on to the
// paper (softer and fainter the higher it is), on to the cards under it, and for the one leaning on its face, on to
// the print. The print's pose is ring.js's: its foot at env.foot, lifted 0.06, scaled foot[3], tipped back 0.06 rad.
// Everything is a function of the cue's age (stageCue holds any moment).

import { PILE } from './fav-pile-data.js';

// ring.js: the print (CW x CH, DEPTH thick, a BORDER round its picture), how it stands when open, the key light
const CW = 0.9, CH = 1.6, DEPTH = 0.016, BORDER = 0.022, LIFT = 0.06, TILT = -0.06;
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const LD = norm([0.55, -1.0, -0.38]);                 // the way the key light travels (ring.js L)
const LT = mul(LD, -1);                               // towards it
const VIEW = [0, Math.sin(17.5 * Math.PI / 180), Math.cos(17.5 * Math.PI / 180)];   // towards the ring's camera
const HALF = norm(add(LT, VIEW));
const UP = [0, 1, 0];
const D2R = Math.PI / 180;
// quaternions [x, y, z, w]
const qAxis = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function qRot(q, v) {
  const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}
function qSlerp(a, b, t) {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (c < 0) { b = b.map((v) => -v); c = -c; }
  if (c > 0.9995) { const r = a.map((v, i) => v + (b[i] - v) * t); const l = Math.hypot(...r); return r.map((v) => v / l); }
  const th = Math.acos(c), s = Math.sin(th), ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
  return a.map((v, i) => v * ka + b[i] * kb);
}
// the quaternion that takes a card lying face up, its top away from us (U (1,0,0), V (0,0,-1), N (0,1,0)) to the
// basis U, V, N
function qBasis(U, V, N) {
  // rotation matrix columns: U, -V, N map x, z, y; build R with R*x = U, R*y = N, R*z = -V
  const m00 = U[0], m10 = U[1], m20 = U[2], m01 = N[0], m11 = N[1], m21 = N[2], m02 = -V[0], m12 = -V[1], m22 = -V[2];
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4; }
  return [x, y, z, w];
}

// ---------- the paper ----------
// [face, back (a face, or a paper colour), width, height, thickness, the edge's colour] (world units at the desktop
// print's scale: the print is 1.26 wide; S11's postcards are 2.0 x 1.33 m to S22's envelope's 2.3 x 1.6)
const KIND = {
  card: { w: 0.72, h: 0.48, th: 0.007, back: '#EDE6D9', edge: '#E4DBCB' },
  env: { w: 0.76, h: 0.529, th: 0.013, back: 'env-back', edge: '#DCD3C2' },
  stamp: { w: 0.1, h: 0.125, th: 0.002, back: '#EFE9DC', edge: '#E8E0D0' },
};
// The pile. Where each one rests (x, z from the print's foot, in the print's scale), how it lies (yaw, deg; face up or
// down), when it lands (cue s: on the film's clock) and how it comes down (T: s in the air; swing: its heading (deg,
// 0 = across to the right), how wide (world), how many half swings, where in a swing it starts); glide: its drift over the fall (world x, z),
// which carries on as a slide after it lands; spin: deg of turn it loses on the way; tumble: whole flips end over end
// early in the fall). lean: 'face' (on the print's face: the corner of its top edge on it, `o` of its width from its
// middle) or 'edge' (on the print's side, `side` -1 left / 1 right), beta: its lean from upright (deg).
// The film: pins land 0.5 - 1.6 s, Ines's card crosses ~1.9 - 2.25, Theo's ~2.15 - 2.6, the stamp ~3.15 - 3.7, the
// film ends 4.92 and the print closes about 5.6. The pile comes in two waves round the crossings: the first as the
// pins finish (1.3 - 1.95: the envelopes at either foot, the stamp, La Perle), nothing lands while the film's cards
// cross (the next wave is still high over the print), then the rest and the two that lean (3.2 - 3.95, resting by
// 4.3), a second before the print closes.
const DESK = [
  // at the print's left foot: an envelope, a postcard over it, and a postcard leaning on the print's face
  { id: 'env-3', kind: 'env', x: -1.06, z: 0.2, yaw: 8, t1: 1.3, T: 1.6, swing: [70, 0.4, 3, 1.2], glide: [0.12, -0.1], spin: 70, tumble: 0 },
  { id: 'pc-motf', kind: 'card', x: -1.26, z: 0.38, yaw: -20, t1: 3.2, T: 1.3, swing: [30, 0.38, 2, 3.4], glide: [0.2, 0.06], spin: -60, tumble: 1, over: ['env-3'] },
  { id: 'pc-arab', kind: 'card', lean: 'face', x: -0.66, yaw: 4, o: 0.42, beta: 41, t1: 3.6, T: 1.45, swing: [75, 0.34, 2, 1.9], glide: [0.42, 0.1], spin: 50, tumble: 0, on: 'env-3' },
  // at its right foot: an envelope's back, the stamp off it, a postcard behind, one in front, an envelope on its edge
  { id: 'env-back', kind: 'env', back: 'env-3', x: 0.8, z: 0.12, yaw: 8, t1: 1.4, T: 1.55, swing: [-70, 0.4, 2, 0.6], glide: [-0.16, 0.1], spin: -90, tumble: 1, down: true },
  { id: 'stamp', kind: 'stamp', x: 0.98, z: 0.2, yaw: 24, t1: 1.75, T: 1.3, swing: [40, 0.14, 5], glide: [0.06, 0.05], spin: 260, tumble: 2, over: ['env-back'] },
  { id: 'pc-rove', kind: 'card', x: 1.36, z: -0.44, yaw: 9, t1: 3.4, T: 1.45, swing: [20, 0.3, 3, 2.2], glide: [-0.14, -0.08], spin: 80, tumble: 0 },
  { id: 'pc-perle', kind: 'card', x: 0.5, z: 0.52, yaw: 13, t1: 1.95, T: 1.5, swing: [-35, 0.4, 3, 4.1], glide: [-0.62, -0.06], spin: 80, tumble: 0, over: ['env-back'] },
  { id: 'env-1', kind: 'env', lean: 'edge', side: 1, yaw: -14, o: -0.24, beta: 32, t1: 3.95, T: 1.5, swing: [50, 0.36, 3, 0.9], glide: [-0.3, 0.05], spin: -70, tumble: 0, on: 'env-back' },
];
// Phones: the print fills most of the width, its foot at the foot of the screen, the headline above it and the help
// porthole in the bottom right: a smaller pile in the gutters (0.8 of the print's scale), each blown in from the
// screen's side below the headline (y0: how high it comes in, world, in the print's scale) rather than down across it
const PHONE = [
  { id: 'env-3', kind: 'env', x: -0.86, z: -1.25, yaw: 14, t1: 1.6, T: 1.5, y0: 1.5, swing: [70, 0.2, 2], glide: [1.15, -0.1], spin: 60, tumble: 0 },
  { id: 'env-back', kind: 'env', back: 'env-1', x: 0.72, z: -1.75, yaw: -6, t1: 2.2, T: 1.5, y0: 1.7, swing: [-70, 0.2, 2], glide: [-1.0, 0.1], spin: -80, tumble: 1, down: true },
  { id: 'pc-arab', kind: 'card', lean: 'edge', side: -1, yaw: -26, o: 0.24, beta: 31, t1: 3.3, T: 1.55, y0: 1.6, swing: [75, 0.2, 2], glide: [1.1, 0.1], spin: 50, tumble: 0 },
];
PHONE.size = 0.8;

export function createFavPile(k) {
  const { smooth, clamp, ctx, sctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;

  // the sheet: decoded off the main thread, then uploaded (and its mipmaps made, by a draw at a smaller size) by two
  // all but invisible draws the next frame, long before favourites opens (it loads with the map's sheets, 6 s in)
  const SRC = new URL('../img/props/favpile.webp', import.meta.url).href;
  let sheet = null, asked = false;
  const warm = (im) => requestAnimationFrame(() => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.004; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, 0, 0, 1, 1, 0, 0, 1, 1);
    ctx.drawImage(im, 0, 0, im.width, im.height, 0, 0, 3, 4);
    ctx.restore();
    sheet = im;
  });
  function load() {
    if (asked) return; asked = true;
    if (window.createImageBitmap) fetch(SRC).then((r) => r.blob()).then((b) => createImageBitmap(b)).then(warm).catch(() => {});
    else { const im = new Image(); im.decoding = 'async'; im.src = SRC; im.decode().then(() => warm(im)).catch(() => {}); }
  }

  // ---------- the print, where it stands open ----------
  let P = null;   // { s, fx, fz, hw, F0, nF, edge: [left, right] (front corner lines' foot), eV (up them) }
  function printPose() {
    const [fx, fz, , s] = env.foot, st = Math.sin(TILT), ct = Math.cos(TILT), d = DEPTH / 2 * s;
    const nF = [0, -st, ct];                                      // its face's normal
    const F0 = [fx, LIFT - d * st, fz + d * ct];                  // its face, at its foot
    const eV = [0, ct, st];                                       // up its face
    const hw = CW / 2 * s;
    return { s, fx, fz, hw, F0, nF, eV, k: s / 1.4 };
  }

  // ---------- poses ----------
  // a card lying on the paper: its centre and orientation
  function flatQ(yaw, down) {
    let q = qAxis(UP, yaw * D2R);
    if (down) q = qMul(q, qAxis([1, 0, 0], Math.PI));
    return q;
  }
  // a card leaning back by beta (deg from upright), turned by yaw, its bottom edge's middle at B
  function leanBasis(yaw, beta) {
    const cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R), cb = Math.cos(beta * D2R), sb = Math.sin(beta * D2R);
    const U = [cy, 0, -sy], F = [sy, 0, cy];                       // across it; the way it faces, on the paper
    const V = [-sb * F[0], cb, -sb * F[2]];                         // up it, leaning back
    return { U, V, N: cross(U, V) };
  }
  // where its bottom edge's middle is when the back of its top edge, `o` (fraction of its width from its middle) along
  // it, rests on the print (its face; or its side's front corner, a line up the side), the bottom edge yb above the
  // paper (the stack under it)
  function leanPose(p, A, beta, yb) {
    const { U, V, N } = leanBasis(p.yaw, beta);
    const K = add(add(mul(V, A.h), mul(N, -A.th / 2)), mul(U, p.o * A.w));   // bottom middle -> the touching point
    let B;
    if (p.lean === 'face') {
      // on the face plane: (B + K - F0) . nF = 0, B = (bx, yb, bz): solve bz
      const bx = P.fx + p.x * P.k;                                   // (x: the bottom edge's middle, in the print's scale)
      const Ty = yb + K[1], Tz = P.F0[2] - P.nF[1] * (Ty - P.F0[1]) / P.nF[2];
      B = [bx, yb, Tz - K[2]];
    } else {
      // on the side's front corner line: E0 + eV * lam (x at the side, z at the face)
      const E0 = [P.fx + p.side * P.hw, LIFT, P.F0[2]];
      const lam = (yb + K[1] - E0[1]) / P.eV[1];
      const T = add(E0, mul(P.eV, lam));
      B = [T[0] - K[0], yb, T[2] - K[2]];
    }
    const C = add(B, mul(V, A.h / 2));
    return { C, q: qBasis(U, V, N), B, U, V, N };
  }
  // the rest of each piece (and for the leaning ones, where their slip down the print starts)
  let lay = null, layKey = '';
  function layout() {
    const phone = W < 760, list = phone ? PHONE : DESK;
    const key = `${W}x${H}|${env.foot.join(',')}`;
    if (key === layKey) return lay;
    layKey = key;
    P = printPose();
    const kk = P.k, rest = {};
    lay = list.map((p) => {
      const A = KIND[p.kind], sz = kk * (list.size || 1), dims = { w: A.w * sz, h: A.h * sz, th: A.th * sz };
      // the stack: what it lies on raises it (cards it overlaps that landed before it)
      const base = (p.over ? p.over.length : 0) * 0.006 * kk + (p.on ? 0.006 * kk : 0) + 0.001 * kk;
      const o = { p, A: dims, kind: A, base };
      if (p.lean) {
        o.rest = leanPose(p, dims, p.beta, base);
        o.catch = leanPose(p, dims, p.beta - 11, base + 0.17 * kk);
        // the lean's z for drawing order: its foot
        o.zs = o.rest.B[2];
      } else {
        const C = [P.fx + p.x * kk, base + dims.th / 2, P.fz + p.z * kk];
        o.rest = { C, q: flatQ(p.yaw, p.down) };
        o.zs = C[2];
      }
      rest[p.id] = o;
      return o;
    });
    // drawn after what it lies on
    for (const o of lay) for (const j of [].concat(o.p.over || [], o.p.on || [])) if (rest[j]) o.zs = Math.max(o.zs, rest[j].zs + 1e-3);
    // how high it starts: above the top of the screen where it comes down
    for (const o of lay) {
      if (o.p.y0) { o.y0 = o.p.y0 * kk; continue; }
      const [x, , z] = o.p.lean ? o.catch.C : o.rest.C, g = o.p.glide;
      const xs = x - g[0] * kk, zs = z - g[1] * kk;
      let y = 1;
      while (y < 14 && env.project(xs, y, zs)[1] > -0.12 * H) y += 0.25;
      o.y0 = y + o.A.w * 0.6;
    }
    return lay;
  }

  // ---------- motion ----------
  // the slide after touching down: the glide's speed, dying away (time constant TAU)
  const TAU = 0.16, SLIP = 0.34;
  // its pose at cue age `age`: { C, q } or null (not yet in the air)
  function poseAt(o, age) {
    const p = o.p, kk = P.k, t0 = p.t1 - p.T;
    if (age < t0) return null;
    const g = [p.glide[0] * kk, 0, p.glide[1] * kk], gl = Math.hypot(g[0], g[2]) || 1, gv = mul(g, 1.5 / p.T);   // glide velocity as it lands
    const slide = mul(gv, TAU);                                         // how far it slides after touching down
    const target = o.p.lean ? o.catch : o.rest;
    // where it touches down: short of its rest by the slide (flat ones); the lean ones touch the print at `catch`
    const Q = o.p.lean ? target.C : sub(target.C, slide);
    if (age < p.t1) {
      const u = (age - t0) / p.T, e = 1 - u;
      // down: fast out of the sky, slowing over the paper (its cushion of air); each swing's end stalls a little
      const [sh, sa, sn, s0 = 0] = p.swing, hd = [Math.cos(sh * D2R), 0, -Math.sin(sh * D2R)];
      const ph = Math.PI * sn * u + s0, sw = Math.sin(ph) * Math.pow(e, 1.2) * sa * kk;
      const y = Q[1] + (o.y0 - Q[1]) * Math.pow(e, 1.75) + 0.05 * kk * Math.pow(Math.sin(ph), 2) * e;
      // the drift comes late (they come down beside the print and glide in under it, clear of the picture)
      const gp = 1 - Math.pow(u, 1.5);
      const C = [Q[0] - g[0] * gp + hd[0] * sw, y, Q[2] - g[2] * gp + hd[2] * sw];
      // it banks with the swing (the edge it swings towards comes up as it stalls), turns slowly, may tumble early on
      const bank = -0.6 * Math.sin(ph) * Math.pow(e, 0.9) - 0.1 * Math.cos(ph) * e;
      const axis = [hd[2], 0, -hd[0]];
      const tumble = p.tumble ? Math.PI * 2 * p.tumble * (1 - smooth(clamp(u / 0.5))) : 0;
      let q = qMul(qAxis(axis, bank), qMul(qAxis(UP, p.spin * D2R * Math.pow(e, 1.4)), qMul(o.p.lean ? qAxis(UP, 0) : target.q, qAxis([1, 0, 0], tumble))));
      if (o.p.lean) {
        // the lean ones turn to meet the print over the last part of the fall
        const fl = qMul(qAxis(axis, bank), qMul(qAxis(UP, (p.yaw + p.spin * Math.pow(e, 1.4)) * D2R), qAxis([1, 0, 0], tumble)));
        q = qSlerp(fl, target.q, smooth(clamp((u - 0.45) / 0.55)));
      }
      return { C, q, air: true, u };
    }
    const ta = age - p.t1;
    if (o.p.lean) {
      // its top edge on the print, it slips down until its foot is on the paper, then a small knock as it settles
      const e = clamp(ta / SLIP), es = e * e * (3 - 2 * e);
      const knock = ta > SLIP ? 1.4 * Math.exp(-(ta - SLIP) / 0.07) * Math.sin((ta - SLIP) * 46) : 0;
      const pose = leanPose(o.p, o.A, o.p.beta - 11 * (1 - es) + knock, o.base + 0.17 * kk * (1 - es) * (1 - es));
      return { C: pose.C, q: pose.q, lean: pose };
    }
    // flat: slides on from where it touched down, slowing; its leading edge dips and settles
    const sd = 1 - Math.exp(-ta / TAU);
    const C = add(Q, mul(slide, sd));
    const wob = 0.05 * Math.exp(-ta / 0.09) * Math.sin(ta * 34);
    const axis = [gv[2] / (Math.hypot(gv[0], gv[2]) || 1), 0, -gv[0] / (Math.hypot(gv[0], gv[2]) || 1)];
    return { C: [C[0], C[1] + Math.abs(wob) * o.A.w * 0.3, C[2]], q: qMul(qAxis(axis, wob), target.q), slid: gl };
  }
  // the gust (once the film has closed at `end`): from the left, it takes them in turn, left to right (the leaning ones
  // at once: the print goes from behind them); each peels up from its leeward edge, then tumbles away up and back
  const GUST = 1.3;
  const WIND = norm([0.8, 0, -0.95]);
  function gustAt(o, pose, age, end, order) {
    if (end === Infinity) return { pose, a: 1 };
    const g = clamp((age - end - (o.p.lean ? 0 : 0.08 + 0.42 * order)) / GUST);
    if (g <= 0) return { pose, a: 1 };
    const kk = P.k;
    // the leeward point of it (on the paper): it turns about it at first
    const U = qRot(pose.q, [1, 0, 0]), V = qRot(pose.q, [0, 0, -1]);
    let piv = pose.C, best = -1e9;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = add(pose.C, add(mul(U, a * o.A.w / 2), mul(V, b * o.A.h / 2)));
      const d = dot(c, WIND) - 0.6 * c[1];
      if (d > best) { best = d; piv = c; }
    }
    const axis = norm(cross(UP, WIND));
    const rot = (0.45 * Math.PI * smooth(g / 0.28) + 1.9 * Math.PI * g * g) * (o.p.lean ? 0.8 : 1);
    const qr = qMul(qAxis(UP, (o.p.lean ? -1 : 1) * 1.1 * g * g), qAxis(axis, -rot));
    const away = add(mul(WIND, 4.6 * kk * Math.pow(g, 1.7)), [0, (2.6 * Math.pow(g, 1.6) + 0.15 * g) * kk, 0]);
    const C = add(add(piv, qRot(qr, sub(pose.C, piv))), away), q = qMul(qr, pose.q);
    // never through the paper: as it turns over, its lowest corner stays on it
    const U2 = qRot(q, [1, 0, 0]), V2 = qRot(q, [0, 0, -1]);
    const low = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => C[1] + U2[1] * a * o.A.w / 2 + V2[1] * b * o.A.h / 2));
    if (low < o.base) C[1] += o.base - low;
    return { pose: { C, q, gone: g }, a: 1 - smooth((g - 0.55) / 0.45) };
  }

  // ---------- drawing ----------
  let drawn = [];   // this frame's cards on screen, lowest first: [polygon, the height of its lowest point]
  const pr = (v) => env.project(v[0], v[1], v[2]);
  function corners(C, U, V, w, h) {
    return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => add(C, add(mul(U, a * w / 2), mul(V, b * h / 2))));
  }
  function polyPath(c, pts, off = 0) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x - off, y) : c.moveTo(x - off, y)));
    c.closePath();
  }
  // a soft shadow: the polygon drawn far off the canvas with its shadow brought back over the spot
  function softPoly(c, pts, alpha, blur) {
    if (alpha < 0.02) return;   // (high in the air its shadow is all but gone: not worth a blur)
    const OFF = 4 * W;
    c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1;
    c.shadowColor = `rgba(52,40,32,${alpha.toFixed(3)})`; c.shadowBlur = blur * dpr; c.shadowOffsetX = OFF * dpr; c.fillStyle = '#000';
    polyPath(c, pts, OFF); c.fill();
    c.restore();
  }
  // the print's outline on screen (its picture's quad grown by its border): things behind it are cut by it
  function printOutline() {
    const q = env.quad, pts = [0, 1, 2, 3].map((i) => [q[i * 2], q[i * 2 + 1]]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4;
    const gx = (CW / 2) / (CW / 2 - BORDER), gy = (CH / 2) / (CH / 2 - BORDER);
    // the quad's own axes: across (p0 -> p1) and up (p1 -> p2)
    const ax = norm([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], 0]), ay = [-ax[1], ax[0]];
    return pts.map(([x, y]) => { const dx = x - cx, dy = y - cy, a = dx * ax[0] + dy * ax[1], b = dx * ay[0] + dy * ay[1]; return [cx + ax[0] * a * gx + ay[0] * b * gy, cy + ax[1] * a * gx + ay[1] * b * gy]; });
  }
  function clipBehind(c) {
    if (!env.quad || env.qk < 0.5) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    const o = printOutline();
    o.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    c.clip('evenodd');
  }
  function clipTo(c, quad) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); quad.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
  }

  function drawPiece(o, pose, alpha) {
    const A = o.A, { C, q } = pose, U = qRot(q, [1, 0, 0]), V = qRot(q, [0, 0, -1]), N = qRot(q, [0, 1, 0]);
    const behind = C[2] < P.fz - 0.02 * P.k && Math.abs(C[0] - P.fx) < P.hw + A.w;
    const cs = corners(C, U, V, A.w, A.h), sc = cs.map(pr);
    // ---- its shadow on the paper, along the light (sharp where it touches, softer and fainter the higher it is)
    const gr = cs.map((p) => add(p, mul(LD, -p[1] / LD[1])));
    const hy = cs.reduce((s, p) => s + p[1], 0) / 4, unit = Math.abs(env.project(P.fx, 1, P.fz)[1] - env.project(P.fx, 0, P.fz)[1]);
    const shA = 0.3 * alpha / (1 + 2.2 * hy / P.k), blur = Math.min(36, 1.4 + 0.11 * hy * unit);
    const gs = gr.map(pr);
    sctx.save();
    if (behind) clipBehind(sctx);
    if (pose.lean) {
      // leaning: the shadow of its lower part is sharp and dark at its foot; the rest falls softer, and (on the face)
      // the part that reaches the print falls on its face
      const lo = [cs[3], cs[2], add(cs[2], mul(sub(cs[1], cs[2]), 0.35)), add(cs[3], mul(sub(cs[0], cs[3]), 0.35))].map((p) => pr(add(p, mul(LD, -p[1] / LD[1]))));
      softPoly(sctx, lo, 0.26 * alpha, 1.6);
      softPoly(sctx, gs, 0.2 * alpha, 2 + 0.06 * hy * unit);
    } else softPoly(sctx, gs, shA, blur);
    sctx.restore();
    if (pose.lean && o.p.lean === 'face') {
      // on the print's face: each corner along the light to the face's plane, cut to the print
      const fp = cs.map((p) => { const t = dot(sub(P.F0, p), P.nF) / dot(LD, P.nF); return pr(add(p, mul(LD, Math.max(0, t)))); });
      sctx.save(); clipTo(sctx, printOutline());
      softPoly(sctx, fp, 0.22 * alpha, 2.5);
      sctx.restore();
    }
    // ---- its shadow on the cards under it (they are on the things' canvas, over the shade's)
    const low = Math.min(...cs.map((p) => p[1]));
    const under = drawn.filter((d) => d[1] < low - 1e-4);
    if (under.length) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath(); for (const [poly] of under) { poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
      ctx.clip();
      softPoly(ctx, gs, Math.min(0.22, shA * 0.9), blur);
      ctx.restore();
    }
    // ---- the card: its edge (a sliver of its back, offset by its thickness), then the face we see, shaded
    const c0 = pr(C), pu0 = pr(sub(C, mul(U, A.w / 2))), pu1 = pr(add(C, mul(U, A.w / 2))), pv0 = pr(sub(C, mul(V, A.h / 2))), pv1 = pr(add(C, mul(V, A.h / 2)));
    const a = (pu1[0] - pu0[0]) / A.w, b = (pu1[1] - pu0[1]) / A.w, c = -(pv1[0] - pv0[0]) / A.h, d = -(pv1[1] - pv0[1]) / A.h;
    const front = a * d - b * c > 0;
    const Nv = front ? N : mul(N, -1);
    const lam = Math.max(0, dot(Nv, LT)), rel = (0.56 + 0.44 * lam) / (0.56 + 0.44 * LT[1]);   // (the day light's fill is strong)
    const spec = Math.pow(Math.max(0, dot(Nv, HALF)), 30) * 0.1;
    ctx.save();
    if (behind) clipBehind(ctx);
    ctx.globalAlpha = alpha;
    // the edge
    const bk = cs.map((p) => pr(add(p, mul(Nv, -A.th))));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = o.kind.edge;
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ctx.moveTo(sc[i][0], sc[i][1]); ctx.lineTo(sc[j][0], sc[j][1]); ctx.lineTo(bk[j][0], bk[j][1]); ctx.lineTo(bk[i][0], bk[i][1]); ctx.closePath(); }
    ctx.fill();
    if (rel < 1) { ctx.fillStyle = `rgba(46,36,30,${Math.min(0.5, (1 - rel) * 0.9 + 0.08).toFixed(3)})`; ctx.fill(); }
    // the face
    ctx.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, c0[0] * dpr, c0[1] * dpr);
    const face = front ? (o.p.down ? o.p.back || o.kind.back : o.p.id) : (o.p.down ? o.p.id : o.p.back || o.kind.back);
    const r = PILE.faces[face];
    const rr = Math.min(A.w, A.h) * 0.03;
    if (!front) ctx.scale(-1, 1);   // its back, seen through the card: mirrored
    if (r) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(sheet, r[0], r[1], r[2], r[3], -A.w / 2, -A.h / 2, A.w, A.h); }
    else { ctx.fillStyle = face; ctx.beginPath(); ctx.roundRect(-A.w / 2, -A.h / 2, A.w, A.h, rr); ctx.fill(); }
    // turned from the light it darkens; turned to it, a little brighter; a faint sheen where it mirrors the light
    const shade = rel < 1 ? `rgba(46,36,30,${Math.min(0.42, (1 - rel) * 0.8).toFixed(3)})` : rel > 1.005 ? `rgba(255,252,246,${Math.min(0.12, (rel - 1) * 0.6).toFixed(3)})` : null;
    if (shade || spec > 0.004) {
      ctx.beginPath(); ctx.roundRect(-A.w / 2, -A.h / 2, A.w, A.h, rr);
      if (shade) { ctx.fillStyle = shade; ctx.fill(); }
      if (spec > 0.004) { ctx.fillStyle = `rgba(255,255,255,${spec.toFixed(3)})`; ctx.fill(); }
    }
    ctx.restore();
    drawn.push([sc, Math.max(...cs.map((p) => p[1]))]);
  }

  // the pile's pieces this frame, for props.js to draw among the pins and palms by depth: [{ z, draw }]
  function items(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    load();
    if (!sheet || !env.foot || api.off) return [];
    drawn = [];
    const L = layout();
    // the gust's order: left to right
    const order = L.filter((o) => !o.p.lean).map((o) => o.rest.C[0]).sort((a, b) => a - b);
    const out = [];
    for (const o of L) {
      if (o.p.t1 - o.p.T > end) continue;   // the film closed before it set off: no new ones start
      const pose0 = poseAt(o, age);
      if (!pose0) continue;
      const rank = o.p.lean ? 0 : order.indexOf(o.rest.C[0]) / Math.max(1, order.length - 1);
      const { pose, a } = gustAt(o, pose0, age, end, rank);
      if (a <= 0.003) continue;
      // in the air it sorts by where it is; resting, by where it rests (over what it lies on)
      out.push({ z: pose0.air || pose.gone ? pose.C[2] : o.zs, draw: api.prof ? () => { const t = performance.now(); drawPiece(o, pose, a); api.prof.push([age, performance.now() - t]); } : () => drawPiece(o, pose, a) });
    }
    return out;
  }
  // how long it can still be drawing after its film closed (props.js keeps the show on for it)
  const tail = 0.5 + GUST;
  const api = {
    load, items, tail,
    // tests: where the print stands and where each piece rests (world, screen)
    debug: () => ({ P, lay: lay && lay.map((o) => ({ id: o.p.id, rest: o.rest.C.map((v) => +v.toFixed(3)), sc: env.project(...o.rest.C).map(Math.round), y0: o.y0 })),
      project: (x, y, z) => env && env.project(x, y, z) }),
  };
  window.__favPile = api;
  return api;
}
