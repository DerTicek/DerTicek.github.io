// VIBEZ · Paper Studio · Your phone is your ticket: torn from the calendar.
//
// Adrian, 5 Dec, on the old cue (a scanner line, the house lights down, beams, a crowd): "pls completely remake this
// i don't like the idea nor execution". The film's own carrier, told across the page and the film: in the film (S16 to
// S17) the 16th of a March calendar is whipped out from under the guitar, tumbles at the lens, its back is the ticket,
// and it slips into the phone's glass. The website's cut (tools/ticket_web/ticket.py, a re-render of the film's run)
// starts earlier, on the phone lying on the paper, screen lit, waiting, with no calendar: the calendar is the page's.
//
//   0.28 - 0.56  S16's calendar comes down flat on to the paper beside the open print (the film's model and light,
//                as the page's camera sees it there: img/props/ticket-cal.webp), the plane on the 14th, the cloche on
//                the 15th, the guitar on the 16th, all three ringed in teal
//   0.74 - 0.87  the 16th is tugged, then whipped out from under the guitar (on phones, where it lies at the screen's
//                edge, out to the right first, so all of it stays in view)
//   0.87 - hand  round two (Adrian, 5 Dec: "the movement of the ticket from the calendar to the phone is weird make it
//                prettier, more natural"): one toss of a light card. It flies up in an arc, standing up to face you as it
//                rises (its "16"), turns over once about its length (0.95 - 1.14: its back is the ticket,
//                img/props/ticket-16.webp then ticket-print.webp), rocks a little, grows from the calendar's scale to the
//                film's, and is handed to the film just past the top of the arc, outside the picture's left edge, with
//                the film's place, speed, size and attitude (solved from the film's own corners): every turn eased out
//                there, nothing to see where the page stops and the film goes on
//   hand - 1.67  the film takes it over (D.hand = 1.2 s): cells of the ticket alone, rendered by the film's camera wherever
//                it is outside the picture (img/props/ticket-cells.webp), mapped through the picture as the card shader
//                maps the video (its 0.985 inset and slow push-in) and clipped at its edge; it glides on down into the
//                picture's lower left and curls round and up into the glass at one speed (slowing on screen as it turns
//                away from the lens), its attitude steady, so the curve never spins it (film 40.267). Inside is the
//                film, outside is the page, never two copies. Its shadow (the film's sun) slides in ahead of it from
//                the moment it takes off
//   3.3 - 3.8    the card is tossed in from the page's right, the padlock falls from above the picture (cells again)
//                (the ticket's and the card's shadows, as the film's sun casts them, run on outside the picture too)
//   click        the shackle clicks shut: a teal ripple runs out through the paper from the print's foot
//   close        the gate's scan: one soft white flash from the phone over the page; the calendar goes under it
// Everything is a function of the cut's clock (the cue's age, synced to the video by ring.js: ON_FILM_CLOCK), so any
// moment can be drawn (tests: stageCue + holdFilm, bin/filmsheet.py).

import { TICKET as D } from './ticket-data.js';

const T = { drop0: 0.28, drop1: 0.56, tug: 0.74, whip: 0.80, off: 0.87, spin0: 0.95, spin1: 1.14, hand: D.hand / 60, blend: 0.1 };
const BORDER = 0.022 / (0.9 / 2 - 0.022), BORDER_V = 0.022 / (1.6 - 0.044);   // the print's ivory edge round its picture
const LT = [-0.55, 0.72, 0.42];                                                  // the page's key light (from the left, above, in front)
const SQ = [0.601, 0.88], TK = [0.56, 0.992];                                    // the 16th's square and the ticket, film metres
const TEAL = [0, 121, 129];
const CELL_DIM = 0.04;                                                           // the picture shows the video this much darker than its frames
                                                                                 // (the cells have it baked in: tools/ticket_web/pack.py)

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rot = (v, ax, an) => {                                                     // v turned about the unit axis ax by an (Rodrigues)
  const c = Math.cos(an), s = Math.sin(an), k = dot(ax, v) * (1 - c), x = cross(ax, v);
  return [v[0] * c + x[0] * s + ax[0] * k, v[1] * c + x[1] * s + ax[1] * k, v[2] * c + x[2] * s + ax[2] * k];
};
const herm = (p0, v0, p1, v1, u, L) => {                                         // cubic Hermite (2D), u 0..1 over L s
  const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return [p0[0] * h00 + v0[0] * L * h10 + p1[0] * h01 + v1[0] * L * h11, p0[1] * h00 + v0[1] * L * h10 + p1[1] * h01 + v1[1] * L * h11];
};

export function createTicket(k) {
  const { S, load, ready, clamp, smooth, sctx, ctx, hero } = k;
  let env = null, dpr = 1, W = 1, H = 1, zoom = 1, quad = null;

  // ---------- the open print's picture: the unit square (u right, v up) on screen (as plane.js) ----------
  let Hm = null, quadKey = '';
  function homography(q) {
    const p = [0, 1, 2, 3].map((i) => [q[i * 2], q[i * 2 + 1]]).sort((a, b) => a[1] - b[1]);
    const [tl, tr] = p[0][0] < p[1][0] ? [p[0], p[1]] : [p[1], p[0]];
    const [bl, br] = p[2][0] < p[3][0] ? [p[2], p[3]] : [p[3], p[2]];
    const [x0, y0] = bl, [x1, y1] = br, [x2, y2] = tr, [x3, y3] = tl;
    const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    let a, b, c, d, e, f, g, h;
    if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) { a = x1 - x0; b = x3 - x0; c = x0; d = y1 - y0; e = y3 - y0; f = y0; g = 0; h = 0; }
    else {
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
      g = (sx * dy2 - dx2 * sy) / den; h = (dx1 * sy - sx * dy1) / den;
      a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
    }
    return { m: [a, b, c, d, e, f, g, h], bl, br, tr, tl };
  }
  const uv2s = (u, v) => { const [a, b, c, d, e, f, g, h] = Hm.m, w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
  const film2s = (X, Y) => uv2s(0.5 + (X / 1080 - 0.5) * zoom / 0.985, 0.5 + (0.5 - Y / 1920) * zoom / 0.985);
  function outsidePicture(c) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(...Hm.bl); c.lineTo(...Hm.br); c.lineTo(...Hm.tr); c.lineTo(...Hm.tl); c.closePath();
    c.clip('evenodd');
  }

  // ---------- the calendar on the page's paper, for this layout ----------
  // Its middle beside the open print's foot (desktop: in front of it to the left; phones: the narrow paper left of the
  // print, a little back, half of it off the screen's edge with its 15th and 16th in view), its size, and the page
  // camera's own way of seeing it there: the sprite (rendered from 30 deg up) is laid on the paper by the three points
  // it was rendered with (its middle, 1 m right, 1 m towards the camera), so it lies exactly on the page's floor.
  let G = null, gKey = '';
  function geometry() {
    const phone = W < 760, [fx, fz, hw] = env.foot;
    const key = [W, H, fx, fz, hw, env.project(fx, 0, fz).join()].join('|');
    if (key === gKey) return G;
    gKey = key;
    G = build(phone ? [fx - hw - 0.5, fz - 0.62] : [fx - hw - 0.6, fz + 0.36], phone);
    // on desktops it must not lie over the reel and its arrows (bottom left, the copy's column): if its board would,
    // it lies further back on the paper (higher on the screen) by as much as it takes
    const reel = !phone && hero.querySelector('.reel');
    if (reel) {
      const hr = hero.getBoundingClientRect(), rr = reel.getBoundingClientRect(), m = 14;
      const pts = D.cal.board.map((q) => env.project(...G.world(q)));
      const x0 = Math.min(...pts.map((q) => q[0])), y1 = Math.max(...pts.map((q) => q[1]));
      if (x0 < rr.right - hr.left + m && y1 > rr.top - hr.top - m && G.J[1][2] > 1e-3) {
        G = build([G.C[0], G.C[1] - (y1 - (rr.top - hr.top - m)) / G.J[1][2]], phone);
        // further back it may reach the print's foot: then it also moves left, as far as the film link allows
        const q = D.cal.board.map((v) => env.project(...G.world(v))), x1 = Math.max(...q.map((v) => v[0])), xl = Math.min(...q.map((v) => v[0]));
        const edge = env.project(fx - hw, 0, fz)[0] - 12, watch = hero.querySelector('.watch');
        const room = watch ? xl - (watch.getBoundingClientRect().right - hr.left + 24) : 0;
        const dx = Math.min(x1 - edge, room);
        if (dx > 0 && G.J[0][0] > 1e-3) G = build([G.C[0] - dx / G.J[0][0], G.C[1]], phone);
      }
    }
    return G;
  }
  function build(C, phone) {
    const ks = phone ? 0.24 : 0.25;                                                // page units per film metre
    const P = (x, y, z) => env.project(x, y, z);
    const s0 = P(C[0], 0, C[1]), sx = P(C[0] + 0.1, 0, C[1]), sy = P(C[0], 0.1, C[1]), sz = P(C[0], 0, C[1] + 0.1);
    const J = [[(sx[0] - s0[0]) * 10, (sy[0] - s0[0]) * 10, (sz[0] - s0[0]) * 10], [(sx[1] - s0[1]) * 10, (sy[1] - s0[1]) * 10, (sz[1] - s0[1]) * 10]];   // screen px per world unit (x, y, z)
    let v = cross(J[0], J[1]); if (v[1] < 0) v = mul(v, -1);
    const toCam = norm(v), tw = norm([toCam[0], 0, toCam[2]]), rt = [tw[2], 0, -tw[0]];
    const world = ([r, t, u]) => [C[0] + ks * (r * rt[0] + t * tw[0]), ks * u, C[1] + ks * (r * rt[2] + t * tw[2])];
    // the sprite's affine: its px of the middle, 1 m right, 1 m towards -> the page's
    const c = D.cal, a0 = P(...world([0, 0, 0])), a1 = P(...world([1, 0, 0])), a2 = P(...world([0, 1, 0]));
    const e1 = [c.R[0] - c.O[0], c.R[1] - c.O[1]], e2 = [c.T[0] - c.O[0], c.T[1] - c.O[1]], det = e1[0] * e2[1] - e2[0] * e1[1];
    const s1 = [a1[0] - a0[0], a1[1] - a0[1]], s2 = [a2[0] - a0[0], a2[1] - a0[1]];
    const ia = [e2[1] / det, -e2[0] / det, -e1[1] / det, e1[0] / det];             // inverse of [e1 e2]
    const m = [s1[0] * ia[0] + s2[0] * ia[2], s1[1] * ia[0] + s2[1] * ia[2], s1[0] * ia[1] + s2[0] * ia[3], s1[1] * ia[1] + s2[1] * ia[3]];
    const aff = [m[0], m[1], m[2], m[3], a0[0] - (m[0] * c.O[0] + m[2] * c.O[1]), a0[1] - (m[1] * c.O[0] + m[3] * c.O[1])];
    // the 16th's square where it lies, its axes: across (to its print's right), up its print, out of its face
    const q = c.square.map(world), mid = mul(add(add(q[0], q[1]), add(q[2], q[3])), 0.25);
    const U = norm([q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]]), V = norm([q[0][0] - q[3][0], q[0][1] - q[3][1], q[0][2] - q[3][2]]);
    const N = norm(cross(U, V));
    const hw2 = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]) / 2, hl2 = Math.hypot(q[0][0] - q[3][0], q[0][2] - q[3][2]) / 2;
    return { phone, C, ks, J, toCam, world, aff, mid, U, V, N, hw: hw2, hl: hl2, at: P(...mid) };
  }
  const Jv = (v) => [G.J[0][0] * v[0] + G.J[0][1] * v[1] + G.J[0][2] * v[2], G.J[1][0] * v[0] + G.J[1][1] * v[1] + G.J[1][2] * v[2]];

  // ---------- a print on a card: an image on four screen points (tl, tr, br, bl), in small triangles ----------
  function texQuad(c, im, sw, sh, pts, alpha) {
    const nx = 3, ny = 4;
    const at = (u, v) => {                                                         // bilinear across the card
      const top = [pts[0][0] + (pts[1][0] - pts[0][0]) * u, pts[0][1] + (pts[1][1] - pts[0][1]) * u];
      const bot = [pts[3][0] + (pts[2][0] - pts[3][0]) * u, pts[3][1] + (pts[2][1] - pts[3][1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    };
    c.globalAlpha = alpha;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u0 = i / nx, u1 = (i + 1) / nx, v0 = j / ny, v1 = (j + 1) / ny;
      for (const tri of [[[u0, v0], [u1, v0], [u0, v1]], [[u1, v0], [u1, v1], [u0, v1]]]) {
        const S_ = tri.map(([u, v]) => at(u, v)), I = tri.map(([u, v]) => [u * sw, v * sh]);
        const cx = (S_[0][0] + S_[1][0] + S_[2][0]) / 3, cy = (S_[0][1] + S_[1][1] + S_[2][1]) / 3;
        const E = S_.map(([x, y]) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 0.6, y + dy / l * 0.6]; });   // (a hair larger: no seams)
        const [[x0, y0], [x1, y1], [x2, y2]] = I, [[X0, Y0], [X1, Y1], [X2, Y2]] = S_;
        const den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(den) < 1e-9) continue;
        const a = ((X1 - X0) * (y2 - y0) - (X2 - X0) * (y1 - y0)) / den, b = ((Y1 - Y0) * (y2 - y0) - (Y2 - Y0) * (y1 - y0)) / den;
        const cc = ((X2 - X0) * (x1 - x0) - (X1 - X0) * (x2 - x0)) / den, d = ((Y2 - Y0) * (x1 - x0) - (Y1 - Y0) * (x2 - x0)) / den;
        c.save();
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.beginPath(); c.moveTo(...E[0]); c.lineTo(...E[1]); c.lineTo(...E[2]); c.closePath(); c.clip();
        c.setTransform(a * dpr, b * dpr, cc * dpr, d * dpr, (X0 - a * x0 - cc * y0) * dpr, (Y0 - b * x0 - d * y0) * dpr);
        c.drawImage(im, 0, 0, sw, sh);
        c.restore();
      }
    }
    c.globalAlpha = 1;
  }
  function polyPath(c, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }

  // ---------- the calendar ----------
  function drawCalendar(t, end) {
    const c = D.cal, g = G;
    let lift = 0, a = 1, rock = 0;
    if (t < T.drop1) {                                                             // it comes down flat on to the paper
      const u = clamp((t - T.drop0) / (T.drop1 - T.drop0));
      if (u <= 0) return;
      lift = 0.42 * (1 - u * u); a = smooth(u / 0.35); rock = 0.035 * (1 - u) * Math.sin(u * 7.5);
    }
    const settle = t > T.drop1 && t < T.drop1 + 0.3 ? 0.006 * Math.sin((t - T.drop1) * 30) * Math.exp(-(t - T.drop1) * 14) : 0;
    let gone = 0;
    if (end !== Infinity) gone = smooth((t - end - 0.04) / 0.16);                  // it goes under the gate's flash (its peak)
    a *= 1 - gone;
    if (a <= 0.003) return;
    const up = Jv([0, (lift + settle) * g.ks / 0.3, 0]);
    const [m0, m1, m2, m3, m4, m5] = g.aff;
    // its shadow on the paper (softer and fainter while it is still coming down)
    if (ready(S.tkCalSh)) {
      const [ox, oy, kk] = c.sh;
      sctx.save();
      const down = 1 - lift / 0.42;
      sctx.globalAlpha = a * (0.2 + 0.7 * down * down);
      sctx.setTransform(m0 * dpr, m1 * dpr, m2 * dpr, m3 * dpr, m4 * dpr, m5 * dpr);
      if (lift > 0.01) sctx.filter = `blur(${(lift * 10).toFixed(1)}px)`;
      sctx.drawImage(S.tkCalSh, ox, oy, S.tkCalSh.naturalWidth * kk, S.tkCalSh.naturalHeight * kk);
      sctx.restore();
    }
    const torn = t >= T.tug;                                                       // from the tug on, the 16th is the page's card
    ctx.save();
    ctx.globalAlpha = a;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(g.at[0] + up[0], g.at[1] + up[1]); ctx.rotate(rock); ctx.translate(-g.at[0], -g.at[1]);
    ctx.transform(m0, m1, m2, m3, m4, m5);
    ctx.drawImage(S.tkCal, 0, torn ? c.h : 0, c.w, c.h, 0, 0, c.w, c.h);
    ctx.restore();
  }

  // ---------- the 16th: whipped out, tossed up in an arc, turned over once (its back is the ticket), into the film ----------
  // The film's ticket (tools/ticket_web/ticket.py web_fly) comes down out of the page's arc at the hand-off (D.hand),
  // outside the picture's left edge: standing up to the lens, its length along the phone, gliding down and right. The
  // page's card is one motion that ends exactly there, with the film's speed, size and attitude (solved from the
  // film's own corners), and its turns all eased out: you cannot see where the page stops and the film goes on.
  // (corners on screen: the showing print's top left, top right, bottom right, bottom left)
  function cellCorners(i) {
    const f = D.fly[i] || D.fly[i - 1] || D.fly[i + 1];
    if (!f) return null;
    const s = [0, 1, 2, 3].map((j) => film2s(f[j * 2], f[j * 2 + 1]));
    return [s[3], s[2], s[1], s[0]];                                               // its print's top left, top right, bottom right, bottom left
  }
  function cellCornersAt(t) {                                                      // (between two of its frames)
    const f = t * 60, i = Math.floor(f), u = f - i, a = cellCorners(i), b = cellCorners(i + 1);
    if (!a || !b) return a || b;
    return a.map((p, j) => [p[0] + (b[j][0] - p[0]) * u, p[1] + (b[j][1] - p[1]) * u]);
  }
  const centre = (q) => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];

  // attitudes as quaternions [w, x, y, z]: the turn that takes the card's own axes (across its print, up it, out of its
  // face) to the page's world
  const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const qaxis = (ax, an) => { const s = Math.sin(an / 2); return [Math.cos(an / 2), ax[0] * s, ax[1] * s, ax[2] * s]; };
  const qrot = (q, v) => { const u = [q[1], q[2], q[3]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[0])), cross(u, t)); };
  function qbasis(U, V, N) {
    const [m00, m10, m20] = U, [m01, m11, m21] = V, [m02, m12, m22] = N, tr = m00 + m11 + m22;
    let q, s;
    if (tr > 0) { s = Math.sqrt(tr + 1) * 2; q = [s / 4, (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s]; }
    else if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [(m21 - m12) / s, s / 4, (m01 + m10) / s, (m02 + m20) / s]; }
    else if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m02 - m20) / s, (m01 + m10) / s, s / 4, (m12 + m21) / s]; }
    else { s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m10 - m01) / s, (m02 + m20) / s, (m12 + m21) / s, s / 4]; }
    const l = Math.hypot(...q);
    return q.map((v) => v / l);
  }
  function slerp(a, b, u) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map((v) => -v); d = -d; }
    if (d > 0.9995) { const q = a.map((v, j) => v + (b[j] - v) * u), l = Math.hypot(...q); return q.map((v) => v / l); }
    const th = Math.acos(d), sa = Math.sin((1 - u) * th) / Math.sin(th), sb = Math.sin(u * th) / Math.sin(th);
    return a.map((v, j) => v * sa + b[j] * sb);
  }
  const bez = (x1, y1, x2, y2) => (x) => {                                         // a CSS cubic-bezier ease
    x = clamp(x);
    let s = x;
    for (let k = 0; k < 8; k++) {
      const r = 1 - s, f = 3 * r * r * s * x1 + 3 * r * s * s * x2 + s * s * s - x, d = 3 * r * r * x1 + 6 * r * s * (x2 - x1) + 3 * s * s * (1 - x2);
      if (Math.abs(f) < 1e-5 || Math.abs(d) < 1e-6) break;
      s = clamp(s - f / d);
    }
    const r = 1 - s;
    return 3 * r * r * s * y1 + 3 * r * s * s * y2 + s * s * s;
  };
  const STAND = bez(0.3, 0.0, 0.2, 1.0), SPIN = bez(0.45, 0.0, 0.55, 1.0), GROW = bez(0.35, 0.0, 0.3, 1.0);

  // the flight for this layout: where and how it is handed over, its attitude there, the toss that gets it there
  let FP = null, fpKey = '';
  function flight() {
    const key = gKey + '#' + quadKey;
    if (FP && key === fpKey) return FP;
    const g = G, hd = D.hand, qh = cellCorners(hd), qa = cellCorners(hd - 1), qb = cellCorners(hd + 1);
    if (!g || !qh || !qa || !qb) return null;
    fpKey = key;
    const Ph = centre(qh), Vh = [(centre(qb)[0] - centre(qa)[0]) * 30, (centre(qb)[1] - centre(qa)[1]) * 30];
    // its attitude and size there: the card of the ticket's proportions that the page's camera (its local view about
    // the calendar, J) would see as the film's quad. Its width and length vectors on screen, back through J, are each
    // free along the line of sight (d) by as much as makes them square to each other and in the ticket's proportions;
    // of the two such cards (mirror images), the one whose top leans away from you, as the film's does
    const au = [((qh[1][0] - qh[0][0]) + (qh[2][0] - qh[3][0])) / 2, ((qh[1][1] - qh[0][1]) + (qh[2][1] - qh[3][1])) / 2];
    const av = [((qh[0][0] - qh[3][0]) + (qh[1][0] - qh[2][0])) / 2, ((qh[0][1] - qh[3][1]) + (qh[1][1] - qh[2][1])) / 2];
    const [J0, J1] = g.J, a00 = dot(J0, J0), a01 = dot(J0, J1), a11 = dot(J1, J1), det = a00 * a11 - a01 * a01;
    const back3 = (s) => { const c0 = (a11 * s[0] - a01 * s[1]) / det, c1 = (a00 * s[1] - a01 * s[0]) / det; return add(mul(J0, c0), mul(J1, c1)); };
    const p = back3(au), q = back3(av), d = g.toCam, k = TK[0] / TK[1], pq = dot(p, q), b = dot(p, p) - k * k * dot(q, q);
    const lam = Math.sqrt(Math.max(0, (-b + Math.sqrt(b * b + 4 * k * k * pq * pq)) / 2));
    let best = null;
    for (const sg of [1, -1]) {
      const l = sg * lam, m = Math.abs(l) > 1e-9 ? -pq / l : sg * Math.sqrt(Math.max(0, dot(p, p) / (k * k) - dot(q, q)));
      const u3 = add(p, mul(d, l)), v3 = add(q, mul(d, m));
      if (!best || dot(norm(v3), d) < dot(norm(best[1]), d)) best = [u3, v3];
    }
    const Uc = norm(best[0]), Vc = norm(best[1]), Nc = cross(Uc, Vc), sh = Math.hypot(...best[0]) / (TK[0] * g.ks);
    // its way: whipped out from under the guitar (from rest, a cubic on to the toss), then one cubic to the hand-off.
    // The toss is the arc it would fly under one steady pull from its take-off to the film's place and speed there;
    // it is never thrown away from the picture, and it takes off where all of it stays on the screen (phones: the 16th
    // lies at the screen's edge, almost under the hand-off, so it is whipped out to the right, goes up, and the film
    // sweeps it on to the right)
    const Pc = g.at, Tf = T.hand - T.off, Dw = T.off - T.whip, xmin = Math.hypot(au[0], au[1]) / 2 + 5;
    let Poff = Pc, V0 = [0, -1];
    for (let it = 0; it < 4; it++) {
      const gx = 2 * (Poff[0] + Vh[0] * Tf - Ph[0]) / (Tf * Tf), gy = 2 * (Poff[1] + Vh[1] * Tf - Ph[1]) / (Tf * Tf);
      V0 = [Math.max(0, Vh[0] - gx * Tf), Math.min(-200, Vh[1] - gy * Tf)];
      Poff = [Math.max(xmin, Pc[0] + V0[0] * Dw / 2), Pc[1] + V0[1] * Dw / 2];
    }
    const a0 = [6 * (Poff[0] - Pc[0]) - 2 * V0[0] * Dw, 6 * (Poff[1] - Pc[1]) - 2 * V0[1] * Dw], la = Math.hypot(a0[0], a0[1]) || 1;
    FP = { Ph, Vh, Poff, V0, dir: [a0[0] / la, a0[1] / la], sh, q0: qbasis(g.U, g.V, g.N), q1: qbasis(Uc, Vc, Nc) };
    return FP;
  }

  // the card at t: its middle on screen, its axes, its half size (page units), and how high it is off the paper
  function pose(t, f) {
    let c;
    if (t < T.whip) {                                                              // the tug: drawn back a hair, as a hand takes it
      const u = clamp((t - T.tug) / (T.whip - T.tug)), b = -1.6 * Math.sin(Math.PI * u) * (1 - u * 0.4);
      c = [G.at[0] + f.dir[0] * b, G.at[1] + f.dir[1] * b];
    } else if (t < T.off) c = herm(G.at, [0, 0], f.Poff, f.V0, (t - T.whip) / (T.off - T.whip), T.off - T.whip);   // whipped out from under the guitar
    else c = herm(f.Poff, f.V0, f.Ph, f.Vh, clamp((t - T.off) / (T.hand - T.off)), T.hand - T.off);
    // it stands up to face you as it rises (lifting by its leading edge), turns over once about its length, and
    // rocks a little (about its width, then its length) while it flies, all still by the hand-off
    let q = slerp(f.q0, f.q1, STAND((t - T.whip - 0.035) / (T.hand - 0.02 - T.whip - 0.035)));
    q = qmul(q, qaxis([0, 1, 0], Math.PI * SPIN((t - T.spin0) / (T.spin1 - T.spin0))));
    const env = smooth((t - T.off) / 0.06) * (1 - smooth((t - T.hand + 0.15) / 0.13)), x = t - T.off;
    q = qmul(q, qaxis([1, 0, 0], env * 0.11 * Math.sin(x * 2 * Math.PI * 5.5) * Math.exp(-x * 3)));
    q = qmul(q, qaxis([0, 1, 0], env * 0.07 * Math.sin(x * 2 * Math.PI * 4.2 + 1.3) * smooth((t - T.spin1 + 0.02) / 0.06)));
    const U = qrot(q, [1, 0, 0]), V = qrot(q, [0, 1, 0]), N = qrot(q, [0, 0, 1]);
    // its size: the 16th's square, then (as it turns edge-on) the ticket's proportions; and it grows from the
    // calendar's scale to the film's on its way up to you
    const e = smooth((t - T.spin0) / (T.spin1 - T.spin0)), s = 1 + (f.sh - 1) * GROW((t - T.off + 0.01) / (T.hand - T.off - 0.01));
    const half = [(SQ[0] + (TK[0] - SQ[0]) * e) * G.ks / 2 * s, (SQ[1] + (TK[1] - SQ[1]) * e) * G.ks / 2 * s];
    return { c, U, V, N, half, lift: clamp((G.at[1] - c[1]) / 70) };
  }
  function card(t) {
    const f = flight();
    if (!f) return null;
    if (t >= T.hand) { const qc = cellCornersAt(t); return qc && { q: qc, front: false, lit: 0.6, h: 1, pos: centre(qc), edge: 1 }; }
    const { c, U, V, N, half, lift } = pose(t, f);
    const front = dot(N, G.toCam) > 0, du = Jv(mul(U, half[0])), dv = Jv(mul(V, half[1]));
    let q = front ? [[c[0] - du[0] + dv[0], c[1] - du[1] + dv[1]], [c[0] + du[0] + dv[0], c[1] + du[1] + dv[1]], [c[0] + du[0] - dv[0], c[1] + du[1] - dv[1]], [c[0] - du[0] - dv[0], c[1] - du[1] - dv[1]]]
      : [[c[0] + du[0] + dv[0], c[1] + du[1] + dv[1]], [c[0] - du[0] + dv[0], c[1] - du[1] + dv[1]], [c[0] - du[0] - dv[0], c[1] - du[1] - dv[1]], [c[0] + du[0] - dv[0], c[1] + du[1] - dv[1]]];
    // the last of the way: its shape about its middle eased on to the film's quad's (what the page's affine view of
    // the card leaves over against the film's perspective: a few tenths of a pixel; its middle is the film's already)
    const w = smooth((t - (T.hand - T.blend)) / T.blend);
    if (w > 0 && !front) {
      const qc = cellCornersAt(t);
      if (qc) { const cf = centre(qc); q = q.map((p, j) => [p[0] + (qc[j][0] - cf[0] - p[0] + c[0]) * w, p[1] + (qc[j][1] - cf[1] - p[1] + c[1]) * w]); }
    }
    const n = front ? N : mul(N, -1), lit = dot(n, norm(LT)), edge = Math.abs(dot(N, G.toCam));
    return { q, front, lit, h: lift, pos: c, edge, V: dv };
  }
  // the ticket's print as the film's camera shows it (its cells, shot moving, are about half as sharp as the page's
  // print drawn crisp, measured at the hand-off): built once, a scale down to a ninth and up, the same in every browser
  let soft = null;
  function softPrint() {
    if (soft || !ready(S.tkPrint)) return soft;
    const w = S.tkPrint.naturalWidth, h = S.tkPrint.naturalHeight, k = 9;
    const a = document.createElement('canvas'), b = document.createElement('canvas');
    a.width = Math.round(w / k); a.height = Math.round(h / k); b.width = w; b.height = h;
    const ca = a.getContext('2d'), cb = b.getContext('2d');
    ca.imageSmoothingQuality = cb.imageSmoothingQuality = 'high';
    ca.drawImage(S.tkPrint, 0, 0, a.width, a.height); cb.drawImage(a, 0, 0, w, h);
    soft = b; soft.naturalWidth = w; soft.naturalHeight = h; soft.complete = true;
    return soft;
  }
  function drawCard(t, alpha) {
    const cd = card(t);
    if (!cd || alpha <= 0.003) return;
    const { q, front, lit, edge } = cd;
    const im = front ? S.tk16 : (softPrint() || S.tkPrint);
    // the film's shutter (half of its 1/120 s on the way in): where it was 1/240 s ago, fainter, behind it while it is fast
    if (t > T.whip) {
      const pr = card(t - 1 / 240);
      if (pr && pr.front === front && Math.hypot(centre(pr.q)[0] - centre(q)[0], centre(pr.q)[1] - centre(q)[1]) > 1.2 && ready(im))
        texQuad(ctx, im, im.naturalWidth, im.naturalHeight, pr.q, alpha * 0.35);
    }
    const tint = D.cal.tint, dk = Math.min(0.14, Math.max(0, 0.62 - lit) * 0.2);   // (paper in the air stays light: the room's light is soft)
    const ink = (k) => `rgb(${Math.round(255 * tint[0] * k)},${Math.round(255 * tint[1] * k)},${Math.round(255 * tint[2] * k * 0.985)})`;
    // through its turn (edge-on, unseen) it takes on the film's ticket's look in the film's light: its print softened
    // (softPrint) and 0.16 of the way to the paper's white, the whole a shade darker, as the picture shows the video
    // (measured against the film's cell at the hand-off: colour within 2 levels, contrast and sharpness alike)
    const film = smooth((t - T.spin0 - 0.03) / (T.spin1 - T.spin0 - 0.06)), veil = 0.16 * film, dim = 1 - CELL_DIM * film;
    // edge-on, the paper is still there: a hairline along its length
    if (edge < 0.2) {
      const c = cd.pos, dv = cd.V, a = alpha * (1 - smooth(edge / 0.2));
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = a; ctx.strokeStyle = ink(0.86 * (1 - dk)); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c[0] - dv[0], c[1] - dv[1]); ctx.lineTo(c[0] + dv[0], c[1] + dv[1]); ctx.stroke();
      ctx.restore();
    }
    if (!ready(im)) return;
    texQuad(ctx, im, im.naturalWidth, im.naturalHeight, q, alpha);
    // the paper's own shade (the calendar's light on the 16th), turned from the light a little darker; its edge
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    polyPath(ctx, q);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = ink((1 - dk) * dim);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (veil > 0.002) { ctx.globalAlpha = alpha * veil; ctx.fillStyle = `rgb(${Math.round(238 * dim)},${Math.round(240 * dim)},${Math.round(232 * dim)})`; ctx.fill(); ctx.globalAlpha = alpha; }
    ctx.strokeStyle = 'rgba(120,100,84,0.3)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.restore();
    if (t < T.off + 0.04 && t >= T.tug && ready(S.tkCal)) {                         // the guitar stands on it until it is out from under
      const c = D.cal, [m0, m1, m2, m3, m4, m5] = G.aff;
      ctx.save(); ctx.globalAlpha = alpha * (1 - smooth((t - T.off) / 0.04));
      ctx.setTransform(m0 * dpr, m1 * dpr, m2 * dpr, m3 * dpr, m4 * dpr, m5 * dpr);
      ctx.drawImage(S.tkCal, 0, c.h * 2, c.w, c.h, 0, 0, c.w, c.h);
      ctx.restore();
    }
  }

  // ---------- the film's own things outside the picture: cells (as plane.js) ----------
  function drawCell(who, i, alpha) {
    const c = D.cells[who] && D.cells[who][i];
    if (!c || alpha <= 0.003 || !ready(S.tkCells)) return false;
    const [sx, sy, sw, sh, X, Y, s] = c;
    const p0 = film2s(X, Y), p1 = film2s(X + sw * s, Y), p2 = film2s(X, Y + sh * s);
    ctx.save(); outsidePicture(ctx);
    ctx.globalAlpha = alpha;
    ctx.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, p0[0] * dpr, p0[1] * dpr);
    ctx.drawImage(S.tkCells, sx, sy, sw, sh, 0, 0, sw, sh);
    ctx.restore();
    return true;
  }

  // ---------- the film's shadows of the ticket and the card outside the picture ----------
  // The film's sun casts them on its paper ahead of the things (the ticket's slides into the picture before the ticket):
  // their outlines (tools/ticket_web --track: the boxes' corners along the sun on to the paper, film px) through the
  // picture as the cells, clipped at its edge, as dark as the film's (its paper x 0.68 at the core) and as soft as its
  // sun (12 deg wide: a penumbra of 0.21 m per m of height).
  const SH0 = D.shp && D.shp.ticket ? Math.min(...Object.keys(D.shp.ticket).map(Number)) : 0;   // (the first frame of the ticket's)
  function drawShadow(who, t, alpha) {
    const rows = D.shp && D.shp[who];
    if (!rows || alpha <= 0.003) return;
    const f = t * 60, i = Math.floor(f), u = f - i, a = rows[i], b = rows[i + 1];
    const r = a && b && a.length === b.length ? a.map((v, j) => v + (b[j] - v) * u) : (a || b);
    if (!r) return;
    const n = (r.length - 2) / 2, h = r[r.length - 2], ppm = r[r.length - 1];
    const pts = [];
    for (let j = 0; j < n; j++) pts.push(film2s(r[j * 2], r[j * 2 + 1]));
    if (who === 'ticket') alpha *= smooth((t - SH0 / 60) / 0.08);               // (it shows as the 16th takes off: fade in from there)
    if (alpha <= 0.003) return;
    const o = film2s(r[0], r[1]), o1 = film2s(r[0] + 100, r[1]), k = Math.hypot(o1[0] - o[0], o1[1] - o[1]) / 100;   // screen px per film px
    const pen = 0.21 * Math.max(0, h) * ppm * k;
    const OFF = 4 * W * dpr;
    sctx.save(); outsidePicture(sctx);
    if (who === 'ticket') {                                                     // (on the page left of the picture only: where the
      const [bx, by] = Hm.bl, [tx, ty] = Hm.tl, ex = (tx - bx) * 20, ey = (ty - by) * 20;   //  ticket dips low, its shadow
      sctx.beginPath(); sctx.moveTo(tx + ex, ty + ey); sctx.lineTo(bx - ex, by - ey);        //  must not lie on the print's foot)
      sctx.lineTo(bx - ex - 4 * W, by - ey); sctx.lineTo(tx + ex - 4 * W, ty + ey); sctx.closePath(); sctx.clip();
    }
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.shadowColor = `rgba(40,34,30,${(0.36 * alpha).toFixed(3)})`; sctx.shadowBlur = (1 + pen * 0.9) * dpr; sctx.shadowOffsetX = OFF; sctx.fillStyle = '#000';
    sctx.beginPath(); pts.forEach((p, j) => (j ? sctx.lineTo(p[0] * dpr - OFF, p[1] * dpr) : sctx.moveTo(p[0] * dpr - OFF, p[1] * dpr))); sctx.closePath();
    sctx.fill(); sctx.restore();
  }

  // ---------- the click: a teal ripple through the paper from the print's foot (as ring.js's ripples, bigger) ----------
  function drawRipple(t) {
    const u = (t - D.click) / 1.7;
    if (u <= 0 || u >= 1) return u <= 0;
    const [fx, fz] = env.foot, e = 1 - Math.pow(1 - u, 2.4), R = 0.15 + e * 3.6, Wd = 0.06 + 0.3 * u;
    const A = 0.26 * Math.pow(1 - u, 1.6) * smooth(u * 10);
    const c0 = env.project(fx, 0, fz), cx = env.project(fx + 1, 0, fz), cz = env.project(fx, 0, fz + 1);
    const rx = Math.hypot(cx[0] - c0[0], cx[1] - c0[1]), rz = Math.hypot(cz[0] - c0[0], cz[1] - c0[1]);
    const r1 = R + 2.2 * Wd, r0 = Math.max(0, 0.72 * R - 3.4 * Wd);
    ctx.save();
    // (on the paper: the open print stands in front of the part behind it)
    const a = uv2s(-BORDER / 2, -BORDER_V), b = uv2s(1 + BORDER / 2, -BORDER_V), d = uv2s(1 + BORDER / 2, 1 + BORDER_V), e2 = uv2s(-BORDER / 2, 1 + BORDER_V);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath(); ctx.rect(-10, -10, W + 20, H + 20); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...d); ctx.lineTo(...e2); ctx.closePath(); ctx.clip('evenodd');
    ctx.setTransform(dpr * rx, 0, 0, dpr * rz, c0[0] * dpr, c0[1] * dpr);
    const gr = ctx.createRadialGradient(0, 0, r0, 0, 0, r1);
    for (let j = 0; j <= 12; j++) {
      const d = r0 + (r1 - r0) * j / 12;
      const v = Math.exp(-(((d - R) / Wd) ** 2)) + 0.35 * Math.exp(-(((d - 0.72 * R) / (1.6 * Wd)) ** 2));
      gr.addColorStop(j / 12, `rgba(${TEAL[0]},${TEAL[1]},${TEAL[2]},${(A * Math.min(1, v)).toFixed(4)})`);
    }
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r1, 0, 6.2832); ctx.fill();
    ctx.restore();
    return true;
  }

  // ---------- the gate's scan as the print closes: one soft white flash from the phone over the page ----------
  let held = null;
  function drawFlash(t, end) {
    if (end === Infinity) return false;
    const x = t - end;
    if (x < 0 || x > 0.55) return x < 0;
    const k = x < 0.15 ? smooth(x / 0.15) : 1 - smooth((x - 0.15) / 0.38), a = 0.7 * k;
    const ph = held ? held.phone : [W * 0.62, H * 0.55];
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = Math.hypot(W, H) * (0.55 + 0.6 * smooth(x / 0.3));
    const gr = ctx.createRadialGradient(ph[0], ph[1], 0, ph[0], ph[1], R);
    gr.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`); gr.addColorStop(0.35, `rgba(255,253,248,${(a * 0.85).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,252,246,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return true;
  }

  let lastAge = -1, warm = false;
  return {
    load() {
      if (S.tkCal) return;
      S.tkCal = load('props/ticket-cal.webp'); S.tkCalSh = load('props/ticket-cal-sh.webp'); S.tkCells = load('props/ticket-cells.webp');
      S.tk16 = load('props/ticket-16.webp'); S.tkPrint = load('props/ticket-print.webp');
      S.tkCells.decode?.().catch(() => {});
    },
    tail: 1.2,
    draw(age, end) {
      env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
      window.__ticket = { env: () => env, G: () => G, card: (t) => card(t), cell: (i) => cellCorners(i), Hm: () => Hm, zoom: () => zoom, film2s: (X, Y) => (Hm ? film2s(X, Y) : null), hand: () => T.hand, flight: () => flight() };
      if (!S.tkCal || !ready(S.tkCal) || !env.print[2]) return age < 1;
      const film = env.film && env.film.id === 'ticket' ? env.film : null;
      zoom = film ? film.zoom : (Math.abs(age - lastAge) < 1e-6 ? zoom : 1);
      lastAge = age;
      const t = age;
      // the picture: held as it was once the print is open (things outside it keep to it as the print closes)
      const open = env.quad && env.qk > 0.95;
      if (open && end === Infinity) {
        const key = env.quad.join(',') + '|' + zoom;
        if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
        held = { phone: film2s(...(D.phone || [300, 1000])) };
      }
      geometry();
      let live = false;
      if (end === Infinity && Hm && open && drawRipple(t)) live = true;             // (on the paper: under the calendar)
      if (t < (end === Infinity ? 99 : end + 0.5)) { drawCalendar(t, end); live = true; }
      // the 16th on the page, then the film's ticket outside the picture
      const hand = T.hand;
      // (the film's cell comes in over the page's card, which is on the same place by then, and the card goes under it)
      if (end === Infinity && Hm && t >= T.tug && t < hand + 0.005) { drawCard(t, 1 - smooth((t - hand + 1 / 60) * 60)); live = true; }
      if (end === Infinity && Hm && open) {
        const i = Math.floor(t * 60 + 1e-4);   // the frame that has begun at t (as the video shows it)
        drawShadow('ticket', t, 1);
        drawShadow('card', t, 1);
        if (i >= D.hand - 2) drawCell('ticket', i, smooth((t - hand + 2 / 60) * 60));
        drawCell('card', i, 1); drawCell('lock', i, 1);
      }
      if (drawFlash(t, end)) live = true;
      // (the cells' sheet is first drawn at the hand-off: decode and upload it early, while the calendar comes down,
      //  by drawing the hand-off's cell where it will be, all but invisible, or that first frame takes 25 - 40 ms)
      if (t < 0.25) warm = false;                                                   // (once each time the film plays)
      if (!warm && end === Infinity && Hm && open && t > 0.3 && t < T.tug && ready(S.tkCells)) {
        warm = true;
        drawCell('ticket', D.hand, 0.0035);
        softPrint();
      }
      return live || t < D.dur + 0.5;
    },
  };
}
