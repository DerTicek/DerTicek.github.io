// VIBEZ · Paper Studio · See who's out: the friends walk off the page and into the film.
//
// The film's white city rises out of the paper round the open print (blocks drawn crisp, at the canvas's full pixel
// density, with their shadows and contact darkening). Four of the film's peg friends step out of its streets, hop
// across the paper to the print's foot and spring up into the picture through its bottom corner, where the film takes
// them over: the website's own cut of S15 (tools/friends_walkin/walkin.py, a re-render of the film's run) has them
// fly in from that corner at the page figure's size, shrink into the map's depth and land on their spots, then the
// film runs as it always did: "Meet at 9?", the routes, everyone meets at the guitar.
//
// The hand-off is on the film's clock: the page reads the playing cut's own time (env.film.t, from ring.js) and draws
// each friend's part outside the picture from cells rendered by the film's camera (img/props/friends-cross.webp: the
// friend alone, the film's light, lean and motion blur), mapped through the open print's picture as the card shader
// maps the video (its 0.985 inset and its slow push-in, env.film.zoom), and clipped at the picture's edge, so the half
// inside is the film's and the half outside is the page's, and there is never a second copy. Before that, the page
// figures (img/props/friends-walk.webp, the same friends in the same light, 8 turns, seen from the page camera's
// 17.5 deg) are sized so that, standing at the take-off, they are as tall as the film's first cell.
// Their routes (5 Dec, friends-route.js): each one's dashed route is drawn behind it as it walks out of its street and
// along the city's front, climbs the print's foot into the picture, where the film's own dashes carry it on to the
// guitar, and is eaten again from the street end as they set off there.
// Everything else is a function of the cue's age (tests: stageCue holds both clocks at the age).

import { FRIENDS } from './friends-data.js';
import { createRoute } from './friends-route.js';

const NAMES = ['friend1', 'friend2', 'friend3', 'friend4'];
// each friend on the page: side (-1 left of the print, 1 right), when it steps out (cue s), the street it comes
// out of (how many streets out from the plaza), how far back in it starts (rows), and where it waits its turn
// beside the one ahead of it (outward and nearer, world units: it springs from there)
// (three take the left corner, one the right; the last one in lands by the guitar and its leap bends round it)
const PLAN = { friend1: { side: -1, t: 0.1, street: 0, back: 1.4, off: [0, 0] }, friend4: { side: -1, t: 0.2, street: 1, back: 1.1, off: [0.11, 0.1] },
  friend3: { side: 1, t: 0.22, street: 0, back: 1.3, off: [0, 0] }, friend2: { side: -1, t: 0.36, street: 2, back: 0.9, off: [0.04, 0.05] } };
const CC = 0.44, CG = 0.075;          // a city block's cell and half a street (the streets fit a friend)
const LD = [0.55, -0.38];             // a block's shadow per unit of height, on the paper (the ring's key light: right and back)
const BORDER = 0.022 / (0.9 / 2 - 0.022), BORDER_V = 0.022 / (1.6 - 0.044);   // the print's ivory edge round its picture
const TAKE = 0.1, CROUCH = 0.07;      // the spring: from the take-off to the film's first cell; the crouch before it

const fract = (x) => x - Math.floor(x);
const h22 = (x, y) => [fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), fract(Math.sin(x * 269.5 + y * 183.3) * 43758.5453)];

export function createFriends(k) {
  const { S, load, ready, clamp, smooth, back, stand, sctx, ctx, hero } = k;
  const W_ = FRIENDS.walk, X_ = FRIENDS.cross;
  let env = null, dpr = 1, W = 1, H = 1;
  const route = createRoute(k);   // (friends-route.js: each one's dashed route from its street into the film)

  // ---------- the open print's picture: the unit square (u right, v up) on screen, a homography ----------
  let Hm = null, quadKey = '';
  function homography(q) {
    // corners by place: the bottom two have the larger y
    const p = [0, 1, 2, 3].map((i) => [q[i * 2], q[i * 2 + 1]]).sort((a, b) => a[1] - b[1]);
    const [tl, tr] = p[0][0] < p[1][0] ? [p[0], p[1]] : [p[1], p[0]];
    const [bl, br] = p[2][0] < p[3][0] ? [p[2], p[3]] : [p[3], p[2]];
    // square -> quad (Heckbert): (0,0) bl, (1,0) br, (1,1) tr, (0,1) tl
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
  const uvMap = (M) => (u, v) => { const [a, b, c, d, e, f, g, h] = M.m, w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
  const uv2s = (u, v) => uvMap(Hm)(u, v);
  // where the picture will be once the print stands in its open place (ring.js poseCard: a 0.9 x 1.6 card with a
  // 0.022 edge, scaled, lifted 0.06 and leaning back 0.06 rad); the real one replaces it once a print has settled there
  function openQuad() {
    const [fx, fz, , sc] = env.foot, hx = (0.45 - 0.022) * sc, T = -0.06, c = Math.cos(T), sn = Math.sin(T);
    return [[-hx, 0.022], [hx, 0.022], [hx, 1.6 - 0.022], [-hx, 1.6 - 0.022]].flatMap(([x, y]) => env.project(fx + x, 0.06 + y * sc * c, fz + y * sc * sn));
  }
  // film px of the 1080 x 1920 cut -> screen, as the card shader shows it (0.985 inset, the slow push-in)
  let zoom = 1;
  const film2s = (X, Y) => uv2s(0.5 + (X / 1080 - 0.5) * zoom / 0.985, 0.5 + (0.5 - Y / 1920) * zoom / 0.985);
  function outsidePicture(c) {   // clip c to everything but the picture
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(...Hm.bl); c.lineTo(...Hm.br); c.lineTo(...Hm.tr); c.lineTo(...Hm.tl); c.closePath();
    c.clip('evenodd');
  }
  function outsideCard(c) {      // ... but the whole card, its ivory edge too (for the blocks behind it)
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    const a = uv2s(-BORDER / 2, -BORDER_V), b = uv2s(1 + BORDER / 2, -BORDER_V), d = uv2s(1 + BORDER / 2, 1 + BORDER_V), e = uv2s(-BORDER / 2, 1 + BORDER_V);
    c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.lineTo(...e); c.closePath();
    c.clip('evenodd');
  }

  // ---------- the city: blocks on a grid behind and beside the print, clear of the copy, the label and the plaza ----------
  let city = [], cityKey = '', camX = 0;
  function buildCity() {
    const [fx, fz, hw] = env.foot, phone = W < 760;
    // the camera's x: the line x = camX looks straight away from it (projected x is the same at every depth)
    { const s1 = env.project(0, 0, 2)[0], s2 = env.project(0, 0, 6)[0], a1 = env.project(1, 0, 2)[0] - s1, a2 = env.project(1, 0, 6)[0] - s2;
      camX = Math.abs(a1 - a2) > 1e-6 ? (s2 - s1) / (a1 - a2) : 0; }
    const hr = hero.getBoundingClientRect();
    const copy = !phone && hero.querySelector('.hero-copy');
    const left = copy ? env.floorAt(copy.getBoundingClientRect().right - hr.left + 24, H * 0.97)[0] : -1e3;
    const lab = !phone && hero.querySelector('.hero-label');
    const lr = lab && getComputedStyle(lab).position === 'absolute' ? lab.getBoundingClientRect() : null;
    const keepOut = lr && lr.width > 0 ? [lr.left - hr.left - 10, lr.top - hr.top - 8, lr.right - hr.left + 10, lr.bottom - hr.top + 8] : null;
    const plaza = Math.max(0.95, hw + 0.32);
    city = [];
    const i0 = Math.floor((fx - 7) / CC), i1 = Math.ceil((fx + 5.4) / CC), j0 = Math.floor(2.9 / CC), j1 = Math.floor((fz + 0.2) / CC);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = (i + 0.5) * CC, cz = (j + 0.5) * CC, rx = cx - fx, rz = cz - fz;
      if (cz < 2.9 || rz > 0.2 || rx > 5.2 || cx < left) continue;
      if (Math.abs(rx) < plaza && rz > -0.62) continue;
      const [r0, r1] = h22(i + 17, j + 17);
      if (r0 < 0.15) continue;
      const h = 0.08 + 0.26 * r1 * r1 + 0.06 * (r0 > 0.86 ? 1 : 0);
      const b = { x0: i * CC + CG, x1: (i + 1) * CC - CG, z0: j * CC + CG, z1: (j + 1) * CC - CG, h, d: Math.hypot(rx, rz), r: r0 };
      // on screen at full height: off it, or over the label: no block
      const pts = [[b.x0, 0, b.z1], [b.x1, 0, b.z1], [b.x0, h, b.z0], [b.x1, h, b.z0], [b.x0, h, b.z1], [b.x1, h, b.z1]].map(([x, y, z]) => env.project(x, y, z));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      b.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if (b.box[2] < -20 || b.box[0] > W + 20 || b.box[3] < -20 || b.box[1] > H + 20) continue;
      if (keepOut && b.box[2] > keepOut[0] && b.box[0] < keepOut[2] && b.box[3] > keepOut[1] && b.box[1] < keepOut[3]) continue;
      city.push(b);
    }
    // far to near, and in a row from the outside in (a block never covers one behind it wrongly)
    city.sort((a, b) => (a.z1 - b.z1) || (Math.abs((b.x0 + b.x1) / 2 - camX) - Math.abs((a.x0 + a.x1) / 2 - camX)));
  }
  const rise = (b, age) => { const e = clamp((age - 0.12 - b.d * 0.085 - 0.05 * b.r) / 0.5); return e > 0 ? back(e) : 0; };

  const C_TOP = 'rgb(249,247,241)', C_FRONT = 'rgb(216,213,206)', C_LEFT = 'rgb(234,231,224)', C_RIGHT = 'rgb(186,184,178)';
  function poly(c, pts) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
  function blockShadow(b, h, k) {
    const dx = LD[0] * h, dz = LD[1] * h, P = (x, z) => env.project(x, 0, z);
    // contact darkening round its foot, then its shadow (the base and the top, cast right and back)
    sctx.globalAlpha = 0.22 * k; sctx.fillStyle = 'rgb(150,152,160)';
    const m = 0.03;
    poly(sctx, [P(b.x0 - m, b.z1 + m), P(b.x1 + m, b.z1 + m), P(b.x1 + m, b.z0 - m), P(b.x0 - m, b.z0 - m)]); sctx.fill();
    const sh = [P(b.x0, b.z1), P(b.x1, b.z1), P(b.x1 + dx, b.z1 + dz), P(b.x1 + dx, b.z0 + dz), P(b.x0 + dx, b.z0 + dz), P(b.x0, b.z0)];
    sctx.fillStyle = 'rgb(186,190,200)'; sctx.globalAlpha = 0.5 * k;   // a soft edge ...
    const s2 = [P(b.x0 - 0.012, b.z1 + 0.012), P(b.x1 + 0.012, b.z1 + 0.012), P(b.x1 + dx * 1.1 + 0.012, b.z1 + dz * 1.1), P(b.x1 + dx * 1.1 + 0.012, b.z0 + dz * 1.1 - 0.012), P(b.x0 + dx * 1.1, b.z0 + dz * 1.1 - 0.012), P(b.x0 - 0.012, b.z0)];
    poly(sctx, s2); sctx.fill();
    sctx.globalAlpha = k; poly(sctx, sh); sctx.fill();   // ... and the shadow
  }
  function drawBlock(b, h) {
    const P = (x, y, z) => env.project(x, y, z);
    const fl = P(b.x0, 0, b.z1), fr = P(b.x1, 0, b.z1), bl = P(b.x0, 0, b.z0), br = P(b.x1, 0, b.z0);
    const tfl = P(b.x0, h, b.z1), tfr = P(b.x1, h, b.z1), tbl = P(b.x0, h, b.z0), tbr = P(b.x1, h, b.z0);
    const side = camX < b.x0 ? -1 : camX > b.x1 ? 1 : 0;
    // the whole silhouette first in the darkest face (no light seams between faces), then the faces
    ctx.fillStyle = C_RIGHT;
    poly(ctx, side < 0 ? [fl, fr, tfr, tbr, tbl, bl] : side > 0 ? [fl, fr, br, tbr, tbl, tfl] : [fl, fr, tfr, tbr, tbl, tfl]); ctx.fill();
    ctx.fillStyle = C_FRONT; poly(ctx, [fl, fr, tfr, tfl]); ctx.fill();
    if (side < 0) { ctx.fillStyle = C_LEFT; poly(ctx, [bl, fl, tfl, tbl]); ctx.fill(); }
    if (side > 0) { ctx.fillStyle = C_RIGHT; poly(ctx, [fr, br, tbr, tfr]); ctx.fill(); }
    // darker where it meets the paper (the film's blocks: the light fades into the street)
    const lh = Math.min(h, 0.07), g = ctx.createLinearGradient(0, fl[1], 0, P(b.x0, lh, b.z1)[1]);
    g.addColorStop(0, 'rgba(60,52,44,0.2)'); g.addColorStop(1, 'rgba(60,52,44,0)');
    ctx.fillStyle = g;
    poly(ctx, [fl, fr, P(b.x1, lh, b.z1), P(b.x0, lh, b.z1)]); ctx.fill();
    if (side) { const x = side < 0 ? b.x0 : b.x1; poly(ctx, [P(x, 0, b.z0), P(x, 0, b.z1), P(x, lh, b.z1), P(x, lh, b.z0)]); ctx.fill(); }
    ctx.fillStyle = C_TOP; poly(ctx, [tfl, tfr, tbr, tbl]); ctx.fill();
    // the top's front edge catches the light (a model's bevel)
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1 / dpr;
    ctx.beginPath(); ctx.moveTo(...tbl); ctx.lineTo(...tfl); ctx.lineTo(...tfr); ctx.stroke();
  }

  // ---------- the friends ----------
  const rowOf = (nm) => W_.rows.indexOf(nm);
  const cellsOf = (nm) => X_.friends[nm].cells;
  const tMeet = (nm) => (cellsOf(nm)[0][0] - X_.cut0) / 30;
  // a cell's solid figure on screen: [x0, y0, x1, y1]
  const solidS = (c, M) => {
    const m = M ? uvMap(M) : uv2s, f = (X, Y) => m(0.5 + (X / 1080 - 0.5) * zoom / 0.985, 0.5 + (0.5 - Y / 1920) * zoom / 0.985);
    const a = f(c[7], c[8]), b = f(c[9], c[10]); return [a[0], a[1], b[0], b[1]];
  };
  let Hp = null, settled = false, still = 0, lastQuad = null;   // the picture in its open place (predicted from the open place; the walk aims at it before the print has arrived)
  // where each walks on the paper: out of its street, across the plaza's edge, to the take-off beside the print's foot
  function path(nm) {
    const P = PLAN[nm], [fx, fz, hw] = env.foot, c0 = cellsOf(nm)[0], c1 = cellsOf(nm)[1] || c0, s = solidS(c0, Hp), s1 = solidS(c1, Hp);
    // the take-off: where a launch from rest, at an even push, reaches the film's first cell at the film's own speed
    const v = [((s1[0] + s1[2]) - (s[0] + s[2])) / 2 * 60, (s1[3] - s[3]) * 60];
    const T0 = env.floorAt((s[0] + s[2]) / 2 - v[0] * TAKE / 2, s[3] - v[1] * TAKE / 2), T = [T0[0] + P.side * P.off[0], T0[1] + P.off[1]];
    const lead = NAMES.find((n) => PLAN[n].side === P.side && !PLAN[n].off[0] && !PLAN[n].off[1]);
    if (lead !== nm && lead) { const L0 = path(lead).T; T0[0] = L0[0]; T0[1] = L0[1]; }   // (the front line is the lead's)
    const plaza = Math.max(0.95, hw + 0.32);
    // the street lines (cell edges) beside the plaza, outward
    const edge = P.side < 0 ? Math.floor((fx - plaza) / CC) * CC : Math.ceil((fx + plaza) / CC) * CC;
    const sx = edge + P.side * P.street * CC;
    // (5 Dec, the routes: down its street to one line along the city's front, shared by everyone on its side, along it
    // towards the print, and a step up to the take-off: the route it leaves on the paper is the way it walked)
    const z0 = fz - 0.2 - P.back * CC, zA = Math.max(T0[1] + 0.03, fz + 0.05), dir = Math.sign(T[0] - sx), r = 0.07;
    return { pts: [[sx, z0], [sx, zA - r], [sx + dir * r, zA], [T[0] - dir * 0.1, zA], [T[0], T[1]]], T, s, zA };
  }
  function along(pts, u) {     // a point and its heading at fraction u of a polyline's length
    let L = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    let d = clamp(u) * L;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) {
        const w = seg[i] > 0 ? clamp(d / seg[i]) : 0, a = pts[i], b = pts[i + 1];
        return { x: a[0] + (b[0] - a[0]) * w, z: a[1] + (b[1] - a[1]) * w, dx: b[0] - a[0], dz: b[1] - a[1], L };
      }
      d -= seg[i];
    }
  }
  // the page figure's height (world units) so that at its take-off it is as tall as the film's first cell
  function heightAt(nm, T, s, yawCell) {
    const bb = W_.bbox[nm][yawCell], solidPx = bb[3] - bb[1];
    const unit = env.project(T[0], 0, T[1])[1] - env.project(T[0], 1, T[1])[1];
    return { h: (s[3] - s[1]) / unit, hfch: solidPx };
  }
  const yawCellOf = (dx, dz) => ((Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) % 8) + 8) % 8;

  // which of the friends is where, for the frame: { nm, mode: 'walk' | 'spring' | 'cross', ... }
  function friendAt(nm, tau, kk, mix) {
    const P = PLAN[nm], tm = tMeet(nm), tTake = tm - TAKE, pth = path(nm);
    const takeCell = P.side < 0 ? 3 : 5;
    const { h, hfch } = heightAt(nm, pth.T, pth.s, takeCell);
    dbg[nm] = { h, sH: pth.s[3] - pth.s[1], T: pth.T, unit: env.project(pth.T[0], 0, pth.T[1])[1] - env.project(pth.T[0], 1, pth.T[1])[1], s: pth.s, real: Hm ? solidS(cellsOf(nm)[0]) : null };
    if (tau < P.t) return null;
    if (tau < tTake) {
      // walking: small hops, leaning into it, eased off at the start and settling at the take-off
      const tw = tTake - CROUCH - P.t, u = clamp((tau - P.t) / tw);
      const e = u < 1 ? u * u * (3 - 2 * u) * 0.35 + u * 0.65 : 1;
      const a = along(pth.pts, e);
      const hops = Math.max(2, Math.round(a.L / (0.42 * h)));
      const walking = u > 0 && u < 1;
      const lift = walking ? Math.abs(Math.sin(Math.PI * hops * e)) * 0.07 * h : 0;
      let cell = walking ? yawCellOf(a.dx, a.dz) : takeCell;
      if (e > 0.85) cell = takeCell;
      const crouch = tau > tTake - CROUCH ? Math.sin(clamp((tau - (tTake - CROUCH)) / CROUCH) * Math.PI / 2) : 0;
      return { nm, mode: 'walk', x: a.x, z: a.z, h, hfch, cell, lift, tilt: walking ? Math.sin(Math.PI * hops * e) * 0.06 * P.side : 0,
        sy: (1 - 0.14 * crouch) * kk, sx: 1 + 0.08 * crouch, alpha: smooth((tau - P.t) / 0.1) * mix, pth };
    }
    if (tau < tm) return { nm, mode: 'spring', u: (tau - tTake) / TAKE, h, hfch, cell: takeCell, pth };
    const cells = cellsOf(nm), n = X_.cut0 + tau * 30;
    if (n > cells[cells.length - 1][0] + 0.25) return null;            // wholly inside the picture: the film has it
    let c = cells[0];
    for (const cc of cells) if (cc[0] <= n + 1e-4) c = cc;   // the frame that has begun (the video shows it; the nearest one ran half a frame ahead)
    return { nm, mode: 'cross', c };
  }

  function drawFriend(f) {
    const row = rowOf(f.nm), cw = W_.cell[0], ch = W_.cell[1], ax = W_.ground[0] / cw, ay = W_.ground[1] / ch;
    if (f.mode === 'walk') {
      const bb = W_.bbox[f.nm][f.cell];
      // hf: the cell's solid height (from its ground row) over the cell's height, for stand()
      stand({ im: S.fwalk, sh: S.fwalkSh, f: row * 8 + f.cell, cols: 8, cw, ch, ax, ay, hf: (W_.ground[1] - bb[1]) / ch, x: f.x, z: f.z, h: f.h * (W_.ground[1] - bb[1]) / (bb[3] - bb[1]),
        lift: f.lift, tilt: f.tilt, sx: f.sx, sy: f.sy, alpha: f.alpha, shA: 0.32 });
      return;
    }
    if (f.mode === 'spring') {
      // from standing at the take-off (crouched) up to where the film's first cell has it, on its way
      const T = f.pth.T, c0 = cellsOf(f.nm)[0];
      const g = env.project(T[0], 0, T[1]), unit = g[1] - env.project(T[0], 1, T[1])[1];
      const s0 = solidS(c0), hs = f.h * unit;
      const A = [g[0], g[1]], B = [(s0[0] + s0[2]) / 2, s0[3]];
      // from rest at an even push: it meets the film's first cell at the film's own speed
      const u = clamp(f.u), x = A[0] + (B[0] - A[0]) * u * u, y = A[1] + (B[1] - A[1]) * u * u;
      const ht = hs + ((s0[3] - s0[1]) - hs) * u;
      const bb = W_.bbox[f.nm][f.cell], solid = bb[3] - bb[1], k = ht / solid;
      // its shadow stays on the paper and fades as it rises
      const sa = 0.32 * (1 - u);
      if (sa > 0.01) {
        sctx.globalAlpha = sa; sctx.setTransform(dpr, 0, 0, dpr, g[0] * dpr, g[1] * dpr); sctx.transform(1, 0, -0.55, 0.3, 0, 0);
        sctx.drawImage(S.fwalkSh, f.cell * cw, row * ch, cw, ch, -W_.ground[0] * k, -bb[3] * k + (bb[3] - W_.ground[1]) * k, cw * k, ch * k);
      }
      ctx.save(); outsidePicture(ctx);
      ctx.globalAlpha = 1;
      const stretch = 1 + 0.08 * Math.sin(u * Math.PI);   // a little long as it springs
      ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); ctx.scale(1 / Math.sqrt(stretch), stretch);
      ctx.drawImage(S.fwalk, f.cell * cw, row * ch, cw, ch, -(bb[0] + bb[2]) / 2 * k, -bb[3] * k, cw * k, ch * k);
      ctx.restore();
      return;
    }
    // over the picture's edge: the film's own cell, outside the picture only
    const c = f.c, S2 = X_.scale;
    const p0 = film2s(c[5], c[6]), p1 = film2s(c[5] + c[3] * S2, c[6]), p2 = film2s(c[5], c[6] + c[4] * S2);
    ctx.save(); outsidePicture(ctx);
    ctx.globalAlpha = 1;
    ctx.setTransform((p1[0] - p0[0]) / c[3] * dpr, (p1[1] - p0[1]) / c[3] * dpr, (p2[0] - p0[0]) / c[4] * dpr, (p2[1] - p0[1]) / c[4] * dpr, p0[0] * dpr, p0[1] * dpr);
    ctx.drawImage(S.fcross, c[1], c[2], c[3], c[4], 0, 0, c[3], c[4]);
    ctx.restore();
  }

  // ---------- the frame ----------
  let lastAge = -1, lastTau = 0, seen = false;
  const dbg = (window.__friends = {});   // (tests: the clock it is on and who is where)
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    if (!ready(S.fwalk) || !ready(S.fwalkSh) || !ready(S.fcross) || !env.quad) return false;
    const kk = k.stay(age, end);
    if (kk <= 0) return false;
    // the film's clock: the cut's own time while it plays (a held test cue: the cue's age)
    const held = Math.abs(age - lastAge) < 1e-6;
    if (age < lastAge - 1e-6) seen = false;   // a new show
    lastAge = age;
    const film = env.film && env.film.id === 'friends' ? env.film : null;
    if (film) { seen = true; lastTau = film.t; }
    const tau = held ? age : film ? film.t : seen ? lastTau : 0;   // (before its film plays: wait; after it: its end)
    zoom = film ? film.zoom : 1;
    // (the print shows its tile, the film's rest with everyone at the guitar, until its film has faded in over it)
    const mixIn = held ? 1 : film ? smooth((film.mix - 0.85) / 0.13) : seen ? 1 : 0;
    const qk = env.qk;
    const key = env.quad.join(',') + '|' + zoom;
    if (key !== quadKey && qk > 0.01) { Hm = homography(env.quad); quadKey = key; }
    const ck = env.foot.join(',') + '|' + W + 'x' + H;
    if (ck !== cityKey) { buildCity(); Hp = homography(openQuad()); cityKey = ck; settled = false; }
    // (the real place, from now on: once a print has stood still in it for a few frames)
    if (!settled && Hm && qk > 0.999) {
      const q = env.quad, moved = lastQuad ? Math.max(...Array.from(q, (v, i) => Math.abs(v - lastQuad[i]))) : 1;
      still = moved < 0.05 ? still + 1 : 0; lastQuad = Float32Array.from(q);
      if (still > 8) { Hp = homography(env.quad); settled = true; }
    }
    // the friends (only once the print is open in its place and its film is on: the picture is the film's)
    const people = [];
    // (over the picture's edge only while its film is on and the print in its place; if the print closes on them
    // mid-walk, those still on the paper sink into it with the city)
    if (Hm) for (const nm of NAMES) {
      const f = friendAt(nm, tau, kk, mixIn);
      if (f && (f.mode === 'walk' || (qk > 0.95 && end === Infinity))) people.push(f);
    }
    // their routes, on the paper under everything (and on the print's rim, under the friends crossing it)
    if (Hm) {
      const walks = NAMES.map((nm) => {
        const P = PLAN[nm], tm = tMeet(nm), tTake = tm - TAKE, u = clamp((tau - P.t) / (tTake - CROUCH - P.t));
        const pth = path(nm), e = tau < P.t ? 0 : u < 1 ? u * u * (3 - 2 * u) * 0.35 + u * 0.65 : 1, a = along(pth.pts, e);
        return { nm, pth, tm, tTake, crouch: CROUCH, e, at: [a.x, a.z] };
      });
      // (a block's shadow on the paper: its foot swept along the light, LD per unit of its height; the dashes under it
      // are darkened as the shadow canvas darkens the paper, since they are drawn over it)
      const shade = (x, z) => {
        let d = 0;
        for (const b of city) {
          const h = b.h * rise(b, age) * kk;
          if (h <= 0.002) continue;
          const vx = LD[0] * h, vz = LD[1] * h;
          let t0 = Math.max(0, (x - b.x1) / vx), t1 = Math.min(1, (x - b.x0) / vx);
          t0 = Math.max(t0, (z - b.z0) / vz); t1 = Math.min(t1, (z - b.z1) / vz);
          if (t1 >= t0) d = Math.max(d, clamp(rise(b, age) * kk));
        }
        return 1 - 0.27 * d;
      };
      route.draw({ env, ctx, dpr, tau, uv2s, film2s, zoom, Hm, alpha: kk * mixIn, rimOn: qk > 0.95 && end === Infinity, friends: walks, shade });
    }
    // the city, far to near, the friends among the blocks where they walk; the blocks behind the print go behind it
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fz = env.foot[1];
    const order = city.map((b) => ({ b }));
    for (const f of people) {
      if (f.mode !== 'walk') continue;
      const s = env.project(f.x, f.h * 0.5, f.z);
      // after every block it stands in front of (and overlaps), before the rest
      let at = 0;
      order.forEach((o, i) => {
        if (!o.b) return;
        const b = o.b;
        const front = f.z > b.z1 || (camX > b.x1 && f.x > b.x1) || (camX < b.x0 && f.x < b.x0);
        if (front && b.box[2] > s[0] - 40 && b.box[0] < s[0] + 40 && b.box[3] > s[1] - 60 && b.box[1] < s[1] + 60) at = i + 1;
      });
      order.splice(at, 0, { f });
    }
    let behind = false;
    for (const o of order) {
      if (o.f) { if (behind) { ctx.restore(); sctx.restore(); behind = false; } drawFriend(o.f); continue; }
      const b = o.b, e = rise(b, age) * kk;
      if (e <= 0.001) continue;
      const h = b.h * e;
      const back_ = b.z1 < fz - 0.05 && Hm && qk > 0.5;
      if (back_ && !behind) { ctx.save(); outsideCard(ctx); sctx.save(); outsideCard(sctx); behind = true; }
      if (!back_ && behind) { ctx.restore(); sctx.restore(); behind = false; }
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      blockShadow(b, h, clamp(e));
      drawBlock(b, h);
    }
    if (behind) { ctx.restore(); sctx.restore(); }
    for (const f of people) if (f.mode !== 'walk') drawFriend(f);
    sctx.globalAlpha = 1; ctx.globalAlpha = 1;
    dbg.tau = tau; dbg.film = film ? film.t : null; dbg.qk = qk; dbg.n = people.length; dbg.modes = people.map((f) => f.nm + ':' + f.mode).join(' ');
    return true;
  }
  return {
    // the sheets (props.js loads them 6 s after start, or when this film opens first)
    load: () => { if (!S.fwalk) { S.fwalk = load('props/friends-walk.webp'); S.fwalkSh = load('props/friends-walk-sh.webp'); S.fcross = load('props/friends-cross.webp'); } },
    draw,
    tail: 1,   // seconds it may run on after its film closes
  };
}
