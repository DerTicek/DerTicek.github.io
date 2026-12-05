// VIBEZ · Paper Studio · Earn points and cashback: the coins pile up into towers round the print.
//
// Adrian (5 Dec, round two): "make some coins pile up into towers (just like in the video) around the actual video
// card (similar to the clouds in the plane card)"; round three: "some towers should appear in front of the video - on
// the sides so we create depth like the clouds". S19's own rose-gold coins stand on the paper round the open print as
// flight's clouds bank up round theirs: at each side a tower behind the print's edge and one hugging it; before it, two
// tall towers standing over its picture's lower corners (drawn over the video, the film's own stacks between them), a
// nearer one under its right corner, a low pair and a loose coin before its foot, and one close to us, out of focus.
// They are built coin by coin by the page's rain: each coin falls out of the sky above its tower, turning end over end,
// meets the coin under it at the film's first-contact tilt (12 deg) and rattles down flat with the film's own rattle
// (points.py sky_coin), the coins under it shaking a hair (the film's 2.5 Hz). Each tower's last coin lands on one of
// the film's own moments, on the film's clock: its coins' landings (0.80, 0.96, 1.10, 1.60 s), the pound's (1.47), the
// beats after (2.10, 2.60).
// When the print closes they topple, the ones before it first, then its sides, then the ones behind (as the clouds
// part): each tower rocks back a hair and tips over (away from the print, but the ones before its right corner tip
// inwards, across its foot), slowly then faster; a quarter of the way over it comes apart and its coins fly on with
// the swing, still turning, spreading out in depth; each meets the paper, slaps flat, rattles down (the film's rattle
// again) and slides on a little; then they sink into the paper.
//
// The coins are cells rendered in S19's own scene and light (tools/points_web/towers.py: a coin at the bottom of a
// stack, in the middle, on top, alone; falling; its rattle; tipping over sideways) at the page camera's 17.5 deg,
// stacked here one by one (img/coins/towers.webp, towers-blur.webp; js/points-towers-data.js). Each coin's shadow is a
// soft disc laid on the paper by the page's light (as props.js stand() lays the clouds'), drawn 'darken' so a tower's
// shadows join into one band without doubling up. Towers behind the print are clipped by its card.

import { TOWERS as T } from './points-towers-data.js';

const CR = T.coin[0], CT = T.coin[1], CH = CT / 2;
const LIFT0 = T.lift[0];   // film metres: the coin's centre above its rest at first contact (12 deg)
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lift = (th) => Math.abs(CR * Math.sin(th)) + Math.abs(CH * Math.cos(th));   // a coin's centre over what it rests on

// The towers, from the open print's foot (world x, z; as props.js CLOUDS): the coins each gets, when its last coin
// lands (film s), when its first does, out of focus, which way it topples (else away from the print; the ones before
// the print's right corner topple inwards, so the bottom right stays the mascot's). The landings come about evenly
// from 0.45 to 2.6 s (some 30 a second), the tall ones starting first. Round three (Adrian: "some towers should
// appear in front of the video - on the sides so we create depth like the clouds"): tall ones before the print over
// its picture's lower corners, drawn over the video, the middle of the picture left to the film (its stacks, jar and
// tag fill it from x 0.07 to 0.86 and down to 0.82 of its height; its coins come in through the left edge no lower
// than 0.64): so the depth runs from the out-of-focus one close to us, through the corner towers, to the ones behind.
const DESK = [
  [-0.74, -0.8, 7, 2.10, 0.45],                   // behind it: left, behind its edge
  [-1.02, -0.42, 4, 1.60, 0.8],                   //            left, hugging it
  [0.8, -1.05, 9, 2.60, 0.55],                    //            right, behind its edge
  [1.06, -0.5, 4, 2.10, 0.92],                    //            right, hugging it
  [-0.66, 0.34, 14, 2.10, 0.5],                   // before it: tall, over the picture's lower left corner
  [0.7, 0.32, 13, 2.60, 0.6, 0, -1],              //            tall, over its lower right corner (topples inwards)
  [0.64, 0.86, 5, 1.47, 0.9, 0, -1],              //            nearer, under the right corner (topples inwards)
  [-0.28, 0.78, 2, 0.96, 0.8],                    //            a low pair before its foot
  [0.16, 0.62, 1, 1.10, 1.1],                     //            a loose coin
  [-1.1, 1.2, 10, 2.60, 0.75, 1, 1],              //            close to us, out of focus (it topples towards the middle)
];
// Phones (the print fills most of the width; the mascot keeps the bottom right): one behind the left edge and one
// further out, two behind the right edge above the mascot, and a tall one before the print over its picture's lower
// left corner (its top just under the film's coin lying there).
const PHONE = [
  [-1.2, -1.15, 9, 1.60, 0.56],
  [-1.78, -2.5, 4, 0.96, 0.52],
  [1.52, -3.4, 10, 2.10, 0.62],
  [1.78, -5.2, 5, 1.10, 0.58],
  [-1.0, 0.45, 12, 2.10, 0.5],                    // before it: tall, over the picture's lower left corner
];
const S_DESK = 0.47, S_PHONE = 0.6;   // world units per film metre (the coin 0.39 world across: about 70 css px at the print)
const FRONT = 0.1;                   // towers this far before the print's foot (world z) stand before its picture
const FALL = 0.44;                    // s a coin is seen falling (from above the screen's top)

function plan(list, seed) {
  const r = rng(seed);
  return list.map(([dx, dz, n, crown, first, blur, dir], j) => {
    const coins = [];
    // where a coin starts its fall, across from its tower (-1 .. 1 of a twentieth of the screen): the ones before the
    // print come down outside its picture's edge, so they never cross the film's own coins coming in there
    const out = (v) => dz > FRONT ? Math.sign(dx || 1) * (0.7 + 0.6 * v) : (v - 0.5) * 2;
    for (let i = 0; i < n; i++) {
      // quick at first, slower to the last: u^1.1 spreads the late ones out a little (a little jitter, never out of order)
      const u = n > 1 ? i / (n - 1) : 1;
      const tl = n > 1 ? first + (crown - first) * Math.pow(u, 1.1) + (i && i < n - 1 ? (r() - 0.5) * 0.04 : 0) : crown;
      coins.push({
        tl, look: r() < 0.5 ? 'A' : 'B', jx: (r() - 0.5) * 0.028, jz: (r() - 0.5) * 0.02,
        fall: FALL * (0.9 + 0.25 * r()), spin: 1.7 + 0.7 * r(), from: out(r()), a: 0.32 + 0.12 * r(),
      });
    }
    for (let i = 1; i < n; i++) coins[i].tl = Math.max(coins[i].tl, coins[i - 1].tl + 0.045);
    return { dx, dz, n, crown, blur: !!blur, coins, dir: dir || (dx > 0.05 ? 1 : dx < -0.05 ? -1 : (j % 2 ? 1 : -1)), j, wob: r() * 6.28 };
  });
}

export function createTowers(k) {
  const { root, smooth, clamp, ctx, sctx, blob } = k;
  let env = null, dpr = 1, W = 1, H = 1;
  const desk = plan(DESK, 41), phone = plan(PHONE, 43);

  // ---------- the sheets (decoded off the main thread, then drawn once so their textures are up: as points.js) ----------
  let sh = null, shB = null, asked = false;
  function load() {
    if (asked) return;
    asked = true;
    const urls = ['coins/towers.webp', 'coins/towers-blur.webp'].map((u) => root + u);
    const viaImg = () => Promise.all(urls.map((u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; })));
    const viaBlob = () => Promise.all(urls.map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }).then((b) => createImageBitmap(b))));
    (window.createImageBitmap ? viaBlob().catch(viaImg) : viaImg()).then(([a, b]) => {
      sh = a; shB = b;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.01;
      ctx.drawImage(a, 0, 0, 1, 1, 0, 0, 1, 1); ctx.drawImage(b, 0, 0, 1, 1, 0, 0, 1, 1); ctx.restore();
    }).catch(() => {});
  }
  // a coin's soft shadow on the paper: an opaque disc, white outside, the shadow's own colour inside (drawn 'darken',
  // so overlapping ones make one shadow); made once
  const disc = (() => {
    const c = document.createElement('canvas'), N = 96;
    c.width = c.height = N;
    const g = c.getContext('2d'), im = g.createImageData(N, N), D = 0.34, col = [40, 30, 28];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1);
      const s = r >= 1 ? 0 : D * (1 - smooth((r - 0.42) / 0.58));
      const o = (y * N + x) * 4;
      for (let q = 0; q < 3; q++) im.data[o + q] = Math.round(255 * (1 - s * (1 - col[q] / 255)));
      im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  })();

  // everything but the open print's card (its picture and its border): for the towers behind it
  function clipCard(c) {
    if (!env || env.qk < 0.5) return;
    const q = env.quad;
    let cx = 0, cy = 0;
    for (let i = 0; i < 4; i++) { cx += q[i * 2] / 4; cy += q[i * 2 + 1] / 4; }
    const w = Math.abs(q[2] - q[0]) || 1, h = Math.abs(q[5] - q[1]) || 1, b = 0.048 * w, ex = 1 + 2 * b / w, ey = 1 + 2 * b / h;   // (the border: about 5% of its width)
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    for (let i = 0; i < 4; i++) { const x = cx + (q[i * 2] - cx) * ex, y = cy + (q[i * 2 + 1] - cy) * ey; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.closePath();
    c.clip('evenodd');
  }

  // ---------- a tower on screen ----------
  // its ground point, px per film metre up (vy) and across (hx), the sheet's scale (q: css px per sheet px)
  function geo(t, s) {
    const [fx, fz] = env.foot, x = fx + t.dx, z = fz + t.dz;
    const p0 = env.project(x, 0, z), p1 = env.project(x, s, z), p2 = env.project(x + s, 0, z);
    const hx = Math.abs(p2[0] - p0[0]);
    return { x, z, gx: p0[0], gy: p0[1], vy: p0[1] - p1[1], lean: p1[0] - p0[0], hx, q: hx / (t.blur ? T.kb : T.k) };
  }
  function cell(g, t, name, X, Y, alpha) {
    const c = (t.blur ? T.blur : T.cells)[name];
    if (!c || alpha <= 0.003) return;
    const [sx, sy, sw, shh, ax, ay] = c;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.setTransform(g.q * dpr, 0, 0, g.q * dpr, X * dpr, Y * dpr);
    ctx.drawImage(t.blur ? shB : sh, sx, sy, sw, shh, -ax, -ay, sw, shh);
  }
  // a coin's shadow: its disc on the paper, cast up and right by the page's light from height v (css px), as stand()
  function shade(g, X, v, a, gy = g.gy) {
    if (a <= 0.003) return;
    const w = 2 * CR * g.hx * 1.06, hh = w * 0.34, k = 1 / (1 + Math.max(0, v) / 260);
    sctx.globalAlpha = Math.min(1, a * k);
    sctx.setTransform(dpr, 0, 0, dpr, (X + 0.55 * v) * dpr, (gy - 0.3 * v) * dpr);
    sctx.drawImage(disc, -w / 2, -hh / 2, w, hh);
  }

  // ---------- the topple ----------
  const G = 15;   // film metres / s^2 (the film's coins are big: this is what makes a tower fall at a heavy pace)
  // a coin of the column, its centre hi up, the column turned by a (+: over to the right, about its right edge)
  function column(a, hi) {
    const b = Math.abs(a), sg = a < 0 ? -1 : 1;
    return { u: sg * (CR * (1 - Math.cos(b)) + hi * Math.sin(b)), h: CR * Math.sin(b) + hi * Math.cos(b) };
  }
  const fly = (f, x) => ({ u: f.u0 + f.vu * x, h: f.h0 + f.vh * x - 0.5 * G * x * x, w: f.vw * x, a: f.a0 + f.om * x });
  // how a tower of n coins comes apart, closed at `end` (worked out once): when it lets go, each coin's flight, when it
  // meets the paper (its centre down to its edge's height), where and how it lies down flat
  function spill(t, n, end) {
    const key = n + '|' + end;
    if (t.spill && t.spill.key === key) return t.spill;
    const r = rng(97 + t.j * 13), d = t.dir;
    const TR = n > 1 ? 0.26 + 0.035 * Math.sqrt(n) : 0, AR = 0.5, W0 = n > 1 ? 2 * AR / (TR - 0.09) : 0;
    const th = (x) => x < 0.09 ? -0.045 * Math.sin(x / 0.09 * Math.PI) : AR * Math.pow((x - 0.09) / (TR - 0.09), 2);
    const coins = [];
    // where a coin starts its fall, across from its tower (-1 .. 1 of a twentieth of the screen): the ones before the
    // print come down outside its picture's edge, so they never cross the film's own coins coming in there
    const out = (v) => dz > FRONT ? Math.sign(dx || 1) * (0.7 + 0.6 * v) : (v - 0.5) * 2;
    for (let i = 0; i < n; i++) {
      const hi = CH + i * CT, R = [r(), r(), r(), r()];
      let f;
      if (n > 1) {
        const { u, h } = column(d * AR, hi), sa = Math.sin(AR), ca = Math.cos(AR);
        f = { u0: u, h0: h, a0: d * AR, vu: d * W0 * (CR * sa + hi * ca) * (0.8 + 0.45 * R[0]), vh: W0 * (CR * ca - hi * sa) + 0.2 + 1.4 * R[1],
          vw: (R[2] - 0.5) * (0.4 + 1.9 * hi), om: d * (W0 + 3 + 12 * R[3]) };
        // the ones before the print spill shorter and back towards it (clear of the reel's arrows and the mascot)
        if (t.dz > FRONT) { f.vu *= 0.72; f.vw = f.vw * 0.6 - 0.35 * hi; }
      } else f = { u0: 0, h0: CH, a0: 0, vu: d * 0.3, vh: 2.1, vw: (R[2] - 0.5) * 0.3, om: d * 12.5 };
      // first contact: stepped, then halved down to a 60th of a frame
      let lo = 0.02, hiT = 0.02;
      const below = (x) => f.h0 + f.vh * x - 0.5 * G * x * x <= lift(f.a0 + f.om * x);
      while (hiT < 2 && !below(hiT)) { lo = hiT; hiT += 0.02; }
      for (let k = 0; k < 8; k++) { const m = (lo + hiT) / 2; if (below(m)) hiT = m; else lo = m; }
      const p = fly(f, hiT);
      f.tc = hiT; f.uc = p.u; f.wc = p.w; f.ac = p.a;
      f.af = Math.PI * Math.round(p.a / Math.PI);                 // the nearest way to lie flat
      f.ts = 0.04 + 0.08 * Math.abs(f.af - f.ac) / (Math.PI / 2);   // the slap down to it
      coins.push(f);
    }
    t.spill = { key, TR, th, coins };
    return t.spill;
  }

  // where each coin is and what it shows at `age` (film s), the print closed at `end` (or Infinity)
  function drawTower(t, age, end) {
    const s = W < 760 ? S_PHONE : S_DESK, g = geo(t, s);
    const go = end === Infinity ? Infinity : end + (t.dz > 0.1 ? 0 : t.dz > -0.5 ? 0.12 : 0.26) + 0.05 * (t.j % 3);
    const landed = (c) => c.tl <= Math.min(age, end + 0.12);
    const n = t.coins.filter(landed).length;
    const behind = t.dz < -0.05;
    if (behind) { ctx.save(); clipCard(ctx); sctx.save(); clipCard(sctx); }
    const at = (h, u = 0) => [g.gx + g.lean * h + u * g.hx, g.gy - g.vy * h];   // (film metres up, across) -> css px
    const tau = age - go;
    let live = false;
    if (tau < 0) {
      // ---------- standing, growing ----------
      if (n) blob(g.x, g.z, CR * s * 1.15, 0.2 * clamp(n / 2));
      sctx.globalCompositeOperation = 'darken';
      for (let i = 0; i < n; i++) {
        const c = t.coins[i], x = age - c.tl, nx = t.coins[i + 1];
        // its rattle (pressed down quickly once the next one lands on it)
        let f = Math.floor(x * 60 + (nx && age > nx.tl ? (age - nx.tl) * 180 : 0));
        // the landings above shake it a hair (the film's: 2.5 Hz, dying away, less the further down)
        let sx = 0;
        for (let m = i + 1; m < Math.min(n, i + 4); m++) {
          const d = age - t.coins[m].tl;
          if (d > 0 && d < 0.4) sx += 0.011 * Math.pow(0.6, m - i - 1) * Math.exp(-5 * d / 0.3) * Math.sin(2 * Math.PI * 2.5 * d / 0.3) * Math.cos(t.wob + m);
        }
        const h = CH + i * CT, [X0, Y0] = at(h, c.jx + sx);
        const Y = Y0 + c.jz * g.vy * 0.3;
        const top = i === n - 1 || (nx && age < nx.tl + 0.2);   // (the one under a landing coin stays lit until it is down)
        if (i % 2 === 0 || i === n - 1) shade(g, X0, g.vy * h, 1);   // (every other one is enough: the discs overlap)
        if (f < 16) cell(g, t, `rattle${c.look}${String(Math.max(0, f)).padStart(2, '0')}`, X0, Y, 1);
        else cell(g, t, i === 0 ? (top ? `single${c.look}` : 'bottom') : top ? `top${c.look}` : 'mid', X0, Y, 1);
      }
      live = n > 0;
      // the ones on their way down
      for (let i = n; i < t.coins.length; i++) {
        const c = t.coins[i], t0 = c.tl - c.fall;
        if (age < t0) break;
        const u = clamp((age - t0) / c.fall);
        const fade = end === Infinity ? 1 : 1 - clamp((age - end) / 0.18);
        if (fade <= 0) continue;
        const h = CH + i * CT + LIFT0, [EX, EY] = at(h, c.jx);
        const top = -0.06 * H - 2 * CR * g.hx, SX = EX + c.from * 0.05 * W;
        const X = SX + (EX - SX) * Math.pow(u, 2.6), Y = top + (EY - top) * (c.a * u + (1 - c.a) * u * u);
        const kk = Math.round((c.tl - age) * c.spin * 24), fr = ((kk % 24) + 24) % 24;
        shade(g, X, Math.max(0, g.gy - Y), 0.8 * fade);
        cell(g, t, `fall${c.look}${String(fr).padStart(2, '0')}`, X, Y, fade);
        live = true;
      }
    } else if (n) {
      // ---------- toppling over ----------
      // The column tips about the edge of its bottom coin away from the print (after a hair of a rock back), slowly
      // then faster; a quarter of the way over it comes apart: each coin flies on with the swing, still turning, the
      // higher ones further and spreading out more in depth. Each meets the paper, slaps flat, rattles down (the
      // film's rattle) and slides on a little; then they sink into the paper, the first down first. A coin alone hops
      // and flips over where it lies.
      const sp = spill(t, n, end);
      blob(g.x, g.z, CR * s * 1.15, 0.2 * (1 - smooth((tau - sp.TR) / 0.25)));
      sctx.globalCompositeOperation = 'darken';
      const list = [];
      for (let i = 0; i < n; i++) {
        const c = t.coins[i], f = sp.coins[i];
        let u, h, w = 0, a, al = 1, name = null;
        if (tau < sp.TR && n > 1) {
          a = sp.th(tau) * t.dir;
          ({ u, h } = column(a, CH + i * CT));
          if (Math.abs(a) < 0.13) name = i === 0 ? 'bottom' : i === n - 1 ? `top${c.look}` : 'mid';
        } else {
          const x = tau - (n > 1 ? sp.TR : 0);
          if (x < f.tc) ({ u, h, w, a } = fly(f, x));
          else {
            const y = x - f.tc, k = 1 - Math.exp(-y * 7);
            u = f.uc + f.vu * 0.3 * k; w = f.wc + f.vw * 0.3 * k;
            if (y < f.ts) { a = f.ac + (f.af - f.ac) * smooth(y / f.ts); h = lift(a); }
            else {   // flat on the paper: the film's rattle from its third frame, then still
              const fr = 2 + Math.floor((y - f.ts) * 60);
              h = CH; a = f.af;
              name = fr < 16 ? `rattle${c.look}${String(fr).padStart(2, '0')}` : `single${c.look}`;
            }
            al = 1 - smooth((y - 0.24 - 0.012 * i) / 0.32);
          }
        }
        list.push({ i, u: u + c.jx, h, w, a, al, name });
      }
      list.sort((A, B) => A.w - B.w || A.i - B.i);
      for (const o of list) {
        // its ground point through the ring's camera; its height over it as the tower's own (it stays close to it)
        const Gp = env.project(g.x + o.u * s, 0, g.z + o.w * s), P = [Gp[0] + g.lean * o.h, Gp[1] - g.vy * o.h];
        shade(g, P[0], Math.max(0, g.vy * o.h), o.al, Gp[1]);
        if (o.al <= 0.003) continue;
        live = true;
        if (o.name) { cell(g, t, o.name, P[0], P[1], o.al); continue; }
        // the roll cells: 15 deg apart, -180 .. 165 (+: its face tips to the right)
        const deg = ((o.a * 180 / Math.PI + 180) % 360 + 360) % 360 - 180;
        cell(g, t, `roll${String(((Math.round((deg + 180) / 15) % 24) + 24) % 24).padStart(2, '0')}`, P[0], P[1], o.al);
      }
    }
    sctx.globalCompositeOperation = 'source-over';
    if (behind) { ctx.restore(); sctx.restore(); }
    ctx.globalAlpha = 1; sctx.globalAlpha = 1;
    return live;
  }

  // layer 'back': the towers behind the print and beside it (props.js draws them behind the rain's middle coins);
  // 'front': the ones before it, which stand over its picture's lower corners (drawn after the film's own coins,
  // points.js, before the rain's near ones)
  function draw(age, end, layer = 'back') {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    load();
    if (!sh || !shB || !env.foot) return false;
    const all = W < 760 ? phone : desk, front = layer === 'front';
    const list = all.filter((t) => (t.dz > FRONT) === front).sort((a, b) => a.dz - b.dz);
    let any = false;
    for (const t of list) if (drawTower(t, age, end)) any = true;
    // tests: each tower's foot on screen, its coins' width and its full height (css px)
    if (front) window.__towers = all.map((t) => { const g = geo(t, W < 760 ? S_PHONE : S_DESK); return { dx: t.dx, dz: t.dz, n: t.n, x: Math.round(g.gx), y: Math.round(g.gy), w: Math.round(2 * CR * g.hx), h: Math.round(g.vy * t.n * CT + CR * g.hx * 0.6) }; });
    return any;
  }
  return { draw, load };
}
