// VIBEZ · Paper Studio · See who's out: one route, from the page's street to the guitar.
//
// Adrian's pick of ideas/crossing ("One route", 5 Dec). Each friend's dashed teal route starts on the page, at the
// street it walked out of, runs to the open print's foot, climbs the print's ivory edge into the picture where they
// leapt in and goes on to the guitar inside the film: one line across the picture's edge, never two. Inside the
// picture the line is the film's own: the website cut (tools/friends_walkin/walkin.py, "WEB (route)") has the film's
// dashes run from beyond the picture's bottom edge across the paper to the tile and along its streets to each friend,
// joined to the friend's own route. This file draws the rest:
//   - the film's dashes beyond the picture's edge, on the print's ivory rim (cut px, from the film's camera at every
//     60 fps frame of the cut, mapped through the picture's quad like the video, clipped to the rim);
//   - from the print's foot, the page's part on the paper, a comb laid as the film lays its routes: up the print's 0.06
//     lift to its foot, out along one line in front of the city (the friends walk it: friends.js path()) and up each
//     one's street. The ring looks at the floor at 17.5 deg and the film at its paper at 50, so the page's dashes are
//     not painted flat on the floor (dashes running down a street would turn into wide stubs): they keep the film's
//     dash and width where the line leaves the print and shrink with depth as the floor does, the same rhythm all the
//     way (one count, s, for the film's metres and the page's line).
// The three from the left corner share one line into the picture (it branches on the film's paper); friend3 has the
// right one. The page's line is drawn behind each friend as it walks out (the trunk at the print's foot as the first
// one springs), and eaten from the street end with the film's front: the film eats its part from E_EDGE at V_EAT
// (cut time), behind them as they set off for the guitar, and the page's part is the same front, earlier.

import { FRIENDS } from './friends-data.js';

const TR = FRIENDS.trail;
const TEAL = [26, 120, 119];          // the film's dash on its paper (sampled from the cut)
const BORDER_V = 0.022 / (1.6 - 0.044), BORDER_U = 0.022 / (0.9 - 0.044);

export function createRoute(k) {
  const { clamp } = k;
  if (!TR) return { draw: () => {} };
  const SIDES = ['left', 'right'];
  // the film's dash rhythm on each side's first stretch (its exported dashes, in order along the line)
  const rhythm = {};
  for (const [si, side] of SIDES.entries()) {
    const ds = TR.dashes.filter((d) => d[0] === si).sort((a, b) => a[1] - b[1]);
    const len = Math.hypot(ds[0][7], ds[0][8], ds[0][9]) * 2;
    rhythm[side] = { step: ds[1][1] - ds[0][1], dl: len, s0: ds[0][1], ds };
  }

  let cam = null;
  const proj = (P) => {   // world -> cut px by the film's camera on this frame
    const [ox, oy, oz, fx, fy, fz, rx, ry, rz, ux, uy, uz, fpx] = cam;
    const dx = P[0] - ox, dy = P[1] - oy, dz = P[2] - oz, z = dx * fx + dy * fy + dz * fz;
    return [540 + fpx * (dx * rx + dy * ry + dz * rz) / z, 960 - fpx * (dx * ux + dy * uy + dz * uz) / z];
  };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const easeOut = (x) => 1 - (1 - x) * (1 - x), easeIn = (x) => x * x;

  // a polyline on screen with its count: pts [{x, y, k (scale), l (scaled length from the start)}]
  function run(pts) {
    let l = 0;
    pts[0].l = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], kk = (a.k + b.k) / 2;
      l += Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.05, kk);
      b.l = l;
    }
    return pts;
  }
  // the point (and its scale) at scaled length l along a run
  function at(r, l) {
    let i = 1;
    while (i < r.length - 1 && r[i].l < l) i++;
    const a = r[i - 1], b = r[i], w = b.l > a.l ? clamp((l - a.l) / (b.l - a.l)) : 0;
    return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, k: a.k + (b.k - a.k) * w, i };
  }
  // stroke the run's [l0, l1] (scaled lengths), width w at scale 1; darker where a block's shadow lies on it
  function stroke(c, r, l0, l1, w, a, shade) {
    if (l1 - l0 < 0.05) return;
    const p0 = at(r, l0), p1 = at(r, l1);
    const m = at(r, (l0 + l1) / 2), q = r[Math.min(r.length - 1, m.i)], f = shade && q.fz !== undefined ? shade(q.fx, q.fz) : 1;
    const col = `rgb(${Math.round(TEAL[0] * f)},${Math.round(TEAL[1] * f)},${Math.round(TEAL[2] * f)})`;
    c.beginPath(); c.moveTo(p0.x, p0.y);
    for (let i = p0.i; i < p1.i; i++) c.lineTo(r[i].x, r[i].y);
    c.lineTo(p1.x, p1.y);
    c.lineWidth = w * (p0.k + p1.k) / 2;
    c.strokeStyle = col; c.globalAlpha = a;
    c.stroke();
  }

  const dbg = {};
  function draw(R) {
    const { env, ctx, dpr, tau, uv2s, film2s, zoom, Hm, alpha, rimOn, friends, shade } = R;
    if (window.__friends) window.__friends.route = dbg;   // (tests)
    if (!Hm || alpha <= 0.003) return;
    cam = TR.cam[clamp(Math.floor(tau * 60 + 1e-4), 0, TR.cam.length - 1)];
    const [fxw, fzw] = env.foot;
    const unitAt = (x, z) => Math.abs(env.project(x, 1, z)[1] - env.project(x, 0, z)[1]);
    const Yb = 1920 * (0.5 + (0.5 + BORDER_V) * 0.985 / zoom);       // the print's bottom edge, in cut px
    const sE = (tau - TR.eatEdge) * TR.vEat;                             // the eat front, from the picture's edge (m)
    const col = `rgb(${TEAL[0]},${TEAL[1]},${TEAL[2]})`;
    for (const [si, side] of SIDES.entries()) {
      const S = TR.sides[side], ry = rhythm[side];
      const p0 = S.p0, p1 = S.p1, L01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      // where the line meets the print's bottom edge (the film's paper seen through the picture, carried on)
      let lo = 0, hi = 1;
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (proj(lerp3(p0, p1, m))[1] > Yb) lo = m; else hi = m; }
      const sC = lo * L01, qC = lerp3(p0, p1, lo), C = film2s(...proj(qC));
      const C2 = film2s(...proj(lerp3(p0, p1, lo + 0.02)));
      const Lf = Math.hypot(C2[0] - C[0], C2[1] - C[1]) / (0.02 * L01);  // screen px per film metre along the line here
      const nx = -(p1[1] - p0[1]) / L01, ny = (p1[0] - p0[0]) / L01;
      const wa = film2s(...proj([qC[0] + nx * 0.026, qC[1] + ny * 0.026, qC[2]])), wb = film2s(...proj([qC[0] - nx * 0.026, qC[1] - ny * 0.026, qC[2]]));
      const wC = Math.hypot(wa[0] - wb[0], wa[1] - wb[1]);               // the film's dash width there (px)
      // the print's foot under it (the card stands 0.06 off the floor), and the floor from there
      const lift = env.project(fxw, 0, fzw)[1] - env.project(fxw, 0.06, fzw)[1];
      const M = [C[0], C[1] + lift], Mf = env.floorAt(M[0], M[1]);
      const uM = unitAt(Mf[0], Mf[1]);
      const fl = (x, z) => { const p = env.project(x, 0, z); return { x: p[0], y: p[1], k: unitAt(x, z) / uM, fx: x, fz: z }; };
      // the page's line is a comb, laid as the film lays its routes: each one's street, straight down to a line along
      // the city's front where they come out of it; that line runs to the print's foot (straight out in front of where
      // the film's line leaves the picture), and the trunk climbs it
      const lead = friends.filter((f) => S.friends.includes(f.nm)).sort((a, b) => a.tTake - b.tTake);
      if (!lead.length) continue;
      const first = lead[0];
      const zA = first.pth.zA;                                            // the front line (friends.js path())
      const K = [Mf[0], zA];
      const sample = (pts, from) => {                                    // floor polyline -> run points (every 4 cm)
        const out = from ? [] : [fl(...pts[0])];
        for (let i = 1; i < pts.length; i++) {
          const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.04));
          for (let q = 1; q <= n; q++) out.push(fl(x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n));
        }
        return out;
      };
      const trunk = run([{ x: C[0], y: C[1], k: 1 }, { x: M[0], y: M[1], k: 1 }, ...sample([Mf, K], true)]);
      const lK = trunk[trunk.length - 1].l;
      // the front line, from the trunk out past every street (nearest first)
      const streets = lead.map((f) => ({ f, sx: f.pth.pts[0][0], z0: f.pth.pts[0][1] })).sort((a, b) => Math.abs(a.sx - K[0]) - Math.abs(b.sx - K[0]));
      const front = [{ ...fl(...K) }];
      for (const st of streets) {
        const n = front.length;
        front.push(...sample([[front[n - 1].fx, zA], [st.sx, zA]], true));
        st.iA = front.length - 1;
      }
      run(front);
      for (const p of front) p.l += lK;
      // the count: scaled length l from the print's bottom edge <-> the film's metres s = sC - l / Lf
      const lOf = (s) => (sC - s) * Lf;
      const lEat = lOf(sE + S.sEdge);                                     // eaten beyond this
      const shown = (r, l0, l1) => {                                      // the dashes of [l0, l1] on run r
        l1 = Math.min(l1, lEat, r[r.length - 1].l); l0 = Math.max(l0, r[0].l);
        if (l1 <= l0) return;
        // dash j covers s in [s0 + j step - dl/2, s0 + j step + dl/2]
        const sHi = sC - l0 / Lf, sLo = sC - l1 / Lf;
        const j0 = Math.floor((sLo - ry.s0) / ry.step) - 1, j1 = Math.ceil((sHi - ry.s0) / ry.step) + 1;
        for (let j = j0; j <= j1; j++) {
          const c = ry.s0 + j * ry.step;
          const a = Math.max(l0, lOf(c + ry.dl / 2)), b = Math.min(l1, lOf(c - ry.dl / 2));
          if (b > a) stroke(ctx, r, a, b, wC, alpha, shade);
        }
      };
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      // the scaled length on the front line at floor x
      const lAtX = (x) => {
        for (let i = 1; i < front.length; i++) {
          const a = front[i - 1], b = front[i];
          if ((x - a.fx) * (x - b.fx) <= 0) return a.l + (b.l - a.l) * clamp((x - a.fx) / ((b.fx - a.fx) || 1e-9));
        }
        return Math.abs(x - front[0].fx) < Math.abs(x - front[front.length - 1].fx) ? front[0].l : front[front.length - 1].l;
      };
      // the first one's spring draws the rest: along the front line from its take-off to the print, and up it
      const lT = lAtX(first.pth.T[0]);
      const td = clamp((tau - (first.tTake - first.crouch)) / (first.tm - (first.tTake - first.crouch)));
      const lS = lT * (1 - td);
      shown(trunk, lS, lK);
      shown(front, Math.max(lK, lS), lT);
      // behind each walker: down its street, then along the front line as far as it has walked
      const along = [];
      for (const st of streets) {
        const f = st.f;
        if (f.e <= 0) continue;
        const lA = front[st.iA].l;
        const road = run([{ ...front[st.iA] }, ...sample([[st.sx, zA], [st.sx, st.z0]], true)]);
        for (const p of road) p.l += lA;
        const lEnd = road[road.length - 1].l, pts = f.pth.pts, seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
        let Lw = 0; for (let i = 1; i < pts.length; i++) Lw += seg(pts[i - 1], pts[i]);
        const pS = clamp((f.at[1] - st.z0) / (zA - st.z0)), out = f.e * Lw > seg(pts[0], pts[1]);   // (out of its street)
        shown(road, out ? lA : lEnd - pS * (lEnd - lA), lEnd);
        if (out) along.push([Math.min(lA, lAtX(f.at[0])), lA]);
      }
      // (the front line's drawn stretches, merged: the later ones run on to the earlier ones' streets)
      along.sort((a, b) => a[0] - b[0]);
      let cur = null;
      for (const iv of along) {
        if (cur && iv[0] <= cur[1]) cur[1] = Math.max(cur[1], iv[1]);
        else { if (cur) shown(front, cur[0], cur[1]); cur = [...iv]; }
      }
      if (cur) shown(front, cur[0], cur[1]);
      dbg[side] = { C, M, sC, Lf, wC, lK, lEat, td };
      ctx.restore();
      // the film's dashes on the print's rim (between the picture's edge and the print's foot), as the film draws them
      if (!rimOn) continue;
      ctx.save();
      // clip: the card, less the picture
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath();
      const a = uv2s(-BORDER_U, -BORDER_V), b = uv2s(1 + BORDER_U, -BORDER_V), c = uv2s(1 + BORDER_U, 1 + BORDER_V), d = uv2s(-BORDER_U, 1 + BORDER_V);
      ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath();
      ctx.moveTo(...Hm.bl); ctx.lineTo(...Hm.br); ctx.lineTo(...Hm.tr); ctx.lineTo(...Hm.tl); ctx.closePath();
      ctx.clip('evenodd');
      ctx.fillStyle = col; ctx.globalAlpha = alpha;
      for (const D of ry.ds) {
        const [, s, tIn, tOut, cx, cy, cz, ax, ay, az, bx, by, bz] = D;
        if (tau < tIn || tau > tOut + 0.09) continue;
        // it grows from its back end as it is drawn and shrinks to its front end as it is eaten (the film's own moves)
        const g = easeOut(clamp((tau - tIn) / 0.07)), e = 1 - easeIn(clamp((tau - tOut) / 0.09));
        let u0 = -1, u1 = -1 + 2 * g;
        if (tau > tOut) u0 = 1 - 2 * e;
        if (u1 <= u0) continue;
        const P = (u, v) => film2s(...proj([cx + ax * u + bx * v, cy + ay * u + by * v, cz + az * u + bz * v]));
        const q = [P(u0, -1), P(u1, -1), P(u1, 1), P(u0, 1)];
        ctx.beginPath(); ctx.moveTo(...q[0]); ctx.lineTo(...q[1]); ctx.lineTo(...q[2]); ctx.lineTo(...q[3]); ctx.closePath(); ctx.fill();
        dbg[side].rim = (dbg[side].rim || 0) + 1;
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  return { draw };
}
