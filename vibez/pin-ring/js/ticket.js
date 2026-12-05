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
//   0.76 - 0.94  the 16th is tugged, then whipped out from under the guitar towards you, and takes off
//   0.94 - hand  it tumbles up towards you (its "16" faces you), flips over (its back is the ticket) and dives at the
//                picture's left edge, turning on to its way in; the page's card is drawn from the two prints
//                (img/props/ticket-16.webp, ticket-print.webp) and, over its last 0.14 s, eased on to the film's own
//                ticket where the film's camera sees it outside the picture
//   hand - 1.67  the film takes it over: cells of the ticket alone, rendered by the film's camera wherever it is
//                outside the picture (img/props/ticket-cells.webp), mapped through the picture as the card shader maps
//                the video (its 0.985 inset and slow push-in) and clipped at its edge; inside, the video slips it into
//                the glass (film 40.267). Inside is the film, outside is the page, never two copies.
//   3.3 - 3.8    the card is tossed in from the page's right, the padlock falls from above the picture (cells again)
//                (the ticket's and the card's shadows, as the film's sun casts them, run on outside the picture too)
//   click        the shackle clicks shut: a teal ripple runs out through the paper from the print's foot
//   close        the gate's scan: one soft white flash from the phone over the page; the calendar goes under it
// Everything is a function of the cut's clock (the cue's age, synced to the video by ring.js: ON_FILM_CLOCK), so any
// moment can be drawn (tests: stageCue + holdFilm, bin/filmsheet.py).

import { TICKET as D } from './ticket-data.js';

const T = { drop0: 0.28, drop1: 0.56, tug: 0.76, whip: 0.80, free: 0.94, apex: 1.08, hand: D.hand / 60, morph: 0.14 };
const BORDER = 0.022 / (0.9 / 2 - 0.022), BORDER_V = 0.022 / (1.6 - 0.044);   // the print's ivory edge round its picture
const LT = [-0.55, 0.72, 0.42];                                                  // the page's key light (from the left, above, in front)
const SQ = [0.601, 0.88], TK = [0.56, 0.992];                                    // the 16th's square and the ticket, film metres
const TEAL = [0, 121, 129];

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

  // ---------- the 16th: tugged, whipped out, up at you, over on to its back (the ticket), down into the picture ----------
  // (corners on screen tl, tr, br, bl; which print shows; how it is lit; how high it is over the paper)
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
  function card(t) {
    const g = G, hand = T.hand, s60 = Math.round(hand * 60);
    const qh = cellCorners(s60), qh1 = cellCorners(s60 - 1);
    if (!qh || !qh1) return null;
    const ch = centre(qh), vh = [(ch[0] - centre(qh1)[0]) * 60, (ch[1] - centre(qh1)[1]) * 60];   // where the film's is at the hand-off, how fast
    const lenH = Math.hypot(qh[0][0] - qh[3][0], qh[0][1] - qh[3][1]);             // (its length on screen there)
    let pos, h = 0, th = 0, ph = 0, sc = 1;
    const p0 = g.at, back_ = Jv(mul(g.V, g.hl)), out = Jv(mul(g.V, -2.4 * g.hl));
    const p1 = [p0[0] + out[0], p0[1] + out[1] - 6];                               // where it takes off: out from under the guitar
    const phone = g.phone;
    const p2 = [p1[0] + (phone ? 10 : 50), p1[1] - (phone ? 120 : 220)];           // the top of its flight, up at you
    const v1 = [(p1[0] - p0[0]) * 7, (p1[1] - p0[1]) * 7 - (phone ? 520 : 900)], v2 = [phone ? 90 : 260, 0];
    if (t < T.whip) {                                                              // tugged back a hair
      const u = clamp((t - T.tug) / (T.whip - T.tug)), b = Math.sin(Math.PI * u) * 0.12;
      pos = [p0[0] + back_[0] * b, p0[1] + back_[1] * b];
    } else if (t < T.free) {                                                       // whipped out from under the guitar, towards you
      const u = (t - T.whip) / (T.free - T.whip), e = u * u;
      pos = [p0[0] + (p1[0] - p0[0]) * e, p0[1] + (p1[1] - p0[1]) * e];
      h = 0.04 * e * e; th = 14 * e * e; sc = 1 + 0.12 * e;
    } else if (t < T.apex) {                                                       // up at you, standing up to face you (its 16)
      const u = (t - T.free) / (T.apex - T.free);
      pos = herm(p1, v1, p2, v2, u, T.apex - T.free);
      h = 0.04 + 0.85 * Math.sin(u * Math.PI / 2); th = 14 + 106 * (1 - (1 - u) * (1 - u)); sc = 1.12 + 1.0 * u;
    } else {                                                                        // over on to its back, and down into the picture
      const u = clamp((t - T.apex) / (hand - T.apex));
      pos = herm(p2, v2, ch, vh, u, hand - T.apex);
      h = 0.89 - 0.3 * u; th = 120 + 150 * smooth(u / 0.8); ph = -90 * smooth((u - 0.25) / 0.7); sc = 2.12;
    }
    // the card's axes now: tumbled forward about its width (its top edge comes up and over towards you), then turned in
    // its own plane on to the way it goes
    const a = th * Math.PI / 180;
    let U = g.U, V = rot(g.V, g.U, a), N = rot(g.N, g.U, a);
    if (ph) { const b = ph * Math.PI / 180; U = rot(U, N, b); V = rot(V, N, b); }
    const front = dot(N, g.toCam) > 0;
    // its size: the square until it is edge-on, then the ticket (as wide as the square was), growing on to the film's
    const ts = (lenH / Math.hypot(...Jv(mul([0, 1, 0], TK[1] * g.ks)))) / 1.0;
    const half = front ? [SQ[0] * g.ks / 2 * sc, SQ[1] * g.ks / 2 * sc] : (() => {
      const k0 = sc * SQ[0] / TK[0], kk = t > T.apex ? k0 + (ts - k0) * smooth((t - T.apex) / (hand - T.apex)) : k0;
      return [TK[0] * g.ks / 2 * kk, TK[1] * g.ks / 2 * kk];
    })();
    const du = Jv(mul(U, half[0])), dv = Jv(mul(V, half[1]));
    let q = front ? [[pos[0] - du[0] + dv[0], pos[1] - du[1] + dv[1]], [pos[0] + du[0] + dv[0], pos[1] + du[1] + dv[1]], [pos[0] + du[0] - dv[0], pos[1] + du[1] - dv[1]], [pos[0] - du[0] - dv[0], pos[1] - du[1] - dv[1]]]
      : [[pos[0] + du[0] - dv[0], pos[1] + du[1] - dv[1]], [pos[0] - du[0] - dv[0], pos[1] - du[1] - dv[1]], [pos[0] - du[0] + dv[0], pos[1] - du[1] + dv[1]], [pos[0] + du[0] + dv[0], pos[1] + du[1] + dv[1]]];
    // the last of the way: eased on to the film's own ticket (on it 0.04 s before the cells take over)
    const w = smooth((t - (hand - 0.04 - T.morph)) / T.morph);
    if (w > 0 && !front) {
      const qc = cellCornersAt(t);
      if (qc) q = q.map((p, j) => [p[0] + (qc[j][0] - p[0]) * w, p[1] + (qc[j][1] - p[1]) * w]);
    }
    const n = front ? N : mul(N, -1), lit = dot(n, norm(LT));
    return { q, front, lit, h, n, pos };
  }
  function drawCard(t, alpha) {
    const cd = card(t);
    if (!cd || alpha <= 0.003) return;
    const { q, front, lit, h, pos } = cd;
    // the film's shutter (half a film frame): where it was 1/90 and 1/180 s ago, fainter, behind it while it is fast
    if (t > T.whip) for (const [dt, a] of [[1 / 90, 0.22], [1 / 180, 0.34]]) {
      const pr = card(t - dt);
      if (!pr || pr.front !== front) continue;
      const mv = Math.hypot(centre(pr.q)[0] - centre(q)[0], centre(pr.q)[1] - centre(q)[1]);
      if (mv < 1.5) continue;
      const im = front ? S.tk16 : S.tkPrint;
      if (ready(im)) texQuad(ctx, im, im.naturalWidth, im.naturalHeight, pr.q, alpha * a);
    }
    // its shadow on the paper: under it, a little away from the light, softer and fainter the higher it is
    if (h < 0.8 && t < T.apex + 0.1) {                                             // (then the film's own takes over: drawShadow)
      const fl = Jv([0, -h * G.ks / 0.3, 0]), off = Jv([-LT[0] / LT[1] * h * 0.5, 0, -LT[2] / LT[1] * h * 0.5]);
      const OFF = 4 * W * dpr, sq = q.map((p) => [(p[0] + fl[0] + off[0]) * dpr - OFF, (p[1] + fl[1] * 1.0 + off[1]) * dpr]);
      const flat = sq.map((p, j) => [p[0], (p[1] - (pos[1] + fl[1]) * dpr) * 0.45 + (pos[1] + fl[1]) * dpr]);
      sctx.save(); sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.shadowColor = `rgba(52,40,32,${(0.34 * alpha * (1 - h / 0.8) * (1 - smooth((t - T.apex) / 0.1))).toFixed(3)})`; sctx.shadowBlur = (1.5 + h * 22) * dpr; sctx.shadowOffsetX = OFF; sctx.fillStyle = '#000';
      polyPath(sctx, flat); sctx.fill(); sctx.restore();
    }
    const im = front ? S.tk16 : S.tkPrint;
    if (!ready(im)) return;
    texQuad(ctx, im, im.naturalWidth, im.naturalHeight, q, alpha);
    // the paper's own shade (the calendar's light on the 16th), turned from the light a little darker; its edge
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    polyPath(ctx, q);
    const tint = D.cal.tint, dk = Math.max(0, 0.62 - lit) * 0.22;                  // (paper in the air stays light: the room's light is soft)
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${Math.round(255 * tint[0] * (1 - dk))},${Math.round(255 * tint[1] * (1 - dk))},${Math.round(255 * tint[2] * (1 - dk * 0.9))})`;
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(120,100,84,0.35)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.restore();
    if (t < T.free + 0.02 && t >= T.tug && ready(S.tkCal)) {                       // the guitar stands on it until it is out from under
      const c = D.cal, [m0, m1, m2, m3, m4, m5] = G.aff;
      ctx.save(); ctx.globalAlpha = alpha * (1 - smooth((t - T.free + 0.04) / 0.06));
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
  function drawShadow(who, t, alpha) {
    const rows = D.shp && D.shp[who];
    if (!rows || alpha <= 0.003) return;
    const f = t * 60, i = Math.floor(f), u = f - i, a = rows[i], b = rows[i + 1];
    const r = a && b && a.length === b.length ? a.map((v, j) => v + (b[j] - v) * u) : (a || b);
    if (!r) return;
    const n = (r.length - 2) / 2, h = r[r.length - 2], ppm = r[r.length - 1];
    const pts = [];
    let mx = -1e9;
    for (let j = 0; j < n; j++) { pts.push(film2s(r[j * 2], r[j * 2 + 1])); mx = Math.max(mx, r[j * 2]); }
    if (who === 'ticket') alpha *= smooth((mx + 160) / 100);                    // (it comes in near the picture's edge, as the film's
    if (alpha <= 0.003) return;                                                 //  does, not far off under the calendar)
    const o = film2s(r[0], r[1]), o1 = film2s(r[0] + 100, r[1]), k = Math.hypot(o1[0] - o[0], o1[1] - o[1]) / 100;   // screen px per film px
    const pen = 0.21 * Math.max(0, h) * ppm * k;
    const OFF = 4 * W * dpr;
    sctx.save(); outsidePicture(sctx);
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

  let lastAge = -1;
  return {
    load() {
      if (S.tkCal) return;
      S.tkCal = load('props/ticket-cal.webp'); S.tkCalSh = load('props/ticket-cal-sh.webp'); S.tkCells = load('props/ticket-cells.webp');
      S.tk16 = load('props/ticket-16.webp'); S.tkPrint = load('props/ticket-print.webp');
    },
    tail: 1.2,
    draw(age, end) {
      env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
      window.__ticket = { env: () => env, G: () => G, card: (t) => card(t), cell: (i) => cellCorners(i), Hm: () => Hm, zoom: () => zoom, film2s: (X, Y) => (Hm ? film2s(X, Y) : null) };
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
      if (end === Infinity && Hm && t >= T.tug && t < hand + 0.005) { drawCard(t, 1 - smooth((t - hand + 0.03) / 0.03)); live = true; }
      if (end === Infinity && Hm && open) {
        const i = Math.floor(t * 60 + 1e-4);   // the frame that has begun at t (as the video shows it)
        drawShadow('ticket', t, 1);
        drawShadow('card', t, 1);
        if (i >= D.hand - 2) drawCell('ticket', i, smooth((t - hand + 0.04) / 0.03));
        drawCell('card', i, 1); drawCell('lock', i, 1);
      }
      if (drawFlash(t, end)) live = true;
      return live || t < D.dur + 0.5;
    },
  };
}
