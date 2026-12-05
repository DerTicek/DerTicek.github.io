// VIBEZ · Paper Studio · the props: the films' own objects, carried on out of the picture on to the page.
//
// stagelight.js re-lights the page for each film and paints its set on the paper (the carpet, the map, the city);
// this layer adds the film's things themselves, drawn from sprites rendered out of the films' own Blender scenes
// (img/props/, img/coins/: the same models, materials and light):
//   points      the rose-gold coins fall past at every depth: far ones small and a little soft, the middle ones sharp
//               and casting a shadow on the page, near ones big and out of focus, all tumbling (32 frames of a turn)
//   flight      (plane.js) the film's plane flies out of the picture on to the page and off across it
//   stay        (stay.js) two of the film's clouds sail in from the page and are the bed's pillows; then the room key
//               comes in from the page through the sun and lands on them
//   table       the striped balloons rise out from behind the picture and drift up the page at three depths, the sun
//               through their stripes throwing coloured shadows on the paper
//   venues      (venues-set.js) the film's rope swings in from beyond the picture's edge and out past it again, and as
//               the camera rushes in the film's set grows out past every edge; brass posts spring up along the carpet
//               as it rolls past them, their teal ropes swinging on like the film's; they swing open with the film's,
//               and give way to the film's set and the door's warm as the camera rushes in
//   favourites  the map's pins drop on to the page's map with a bounce, and paper palms come up on its shore
//   friends     (friends.js) the film's white city rises round the print; the friends walk out of it and hop up into
//               the picture, handed over to the film on its own clock
// Two canvases over the stage light: the shadows (multiply) and the things (normal). Everything is a function of the
// cue's age, so a frame can be drawn for any moment (tests: stageCue). Things in the air keep moving out of the
// picture when their film closes (no new ones start); things standing on the paper sink back into it.

import { createFriends } from './friends.js';
import { createPlane } from './plane.js';
import { createStay } from './stay.js';
import { createVenuesSet } from './venues-set.js';

const ROOT = new URL('../img/', import.meta.url).href;
const load = (src) => { const im = new Image(); im.decoding = 'async'; im.src = ROOT + src; im.decode?.().catch(() => {}); return im; };   // decoded off the main thread, before its first draw
const ready = (im) => im && im.complete && im.naturalWidth > 0;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const back = (t) => { t = clamp(t); const x = t - 1; return 1 + 2.70158 * x * x * x + 1.70158 * x * x; };   // ease out, overshooting
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the sheets ----------
// coins: 32 frames of a tumble, 8 x 4; level 0 sharp (256 cells, the coin 0.74 of a cell), 1-3 by depth (128, 0.6)
const COIN = { cols: 8, n: 32, cell: [256, 128, 128, 128, 128], frac: [0.74, 0.6, 0.6, 0.6, 0.6] };

export function createProps(hero) {
  const mk = (cls) => {
    const c = document.createElement('canvas');
    c.className = 'stage-props ' + cls; c.setAttribute('aria-hidden', 'true');
    hero.appendChild(c);
    return c;
  };
  const shadeC = mk('is-shade'), objC = mk('is-obj');
  const sctx = shadeC.getContext('2d'), ctx = objC.getContext('2d');
  let W = 1, H = 1, dpr = 1, shown = false;
  const resize = () => {
    W = hero.clientWidth; H = hero.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [shadeC, objC]) { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); }
  };
  new ResizeObserver(resize).observe(hero);
  resize();
  const show = (on) => { if (on === shown) return; shown = on; shadeC.style.visibility = objC.style.visibility = on ? 'visible' : 'hidden'; };
  show(false);

  // sheets load once the page has settled (or at once when a film that needs them opens first)
  const S = {};
  const sheets = {
    coins: () => { if (!S.coin) S.coin = [0, 1, 2, 3].map((i) => load(`coins/coin-${i}.webp`)).concat([load('coins/coin-shadow.webp')]); },
    balloons: () => { if (!S.bal) S.bal = ['a0', 'a1', 'a2', 'ash'].map((i) => load(`props/balloon-${i}.webp`)); },
    posts: () => { if (!S.post) { S.post = load('props/post.webp'); S.postSh = load('props/post-sh.webp'); vset.want(false); } },
    clouds: () => { if (!S.cloud) { S.cloud = load('props/cloud.webp'); S.cloudB = load('props/cloud-blur.webp'); S.cloudSh = load('props/cloud-sh.webp'); S.plane = load('props/plane-cells.webp'); } },
    map: () => { if (!S.pin) { S.pin = load('props/pin.webp'); S.palm = load('props/palm.webp'); S.palmSh = load('props/palm-sh.webp'); S.cards = [load('props/card-ines.webp'), load('props/card-theo.webp')]; } },
  };
  const need = { flight: ['clouds'], points: ['coins'], table: ['balloons'], venues: ['posts'], favourites: ['map'] };
  const want = (id) => (need[id] || []).forEach((k) => sheets[k]());
  setTimeout(() => Object.keys(sheets).forEach((k) => sheets[k]()), 6000);

  // ---------- points: the coins ----------
  // Each coin: when it starts, its depth (0 far .. 3 in front), where it comes in, how it falls and turns.
  const coins = [];
  {
    const r = rng(19), phone = () => W < 760;
    const N = 40;
    for (let j = 0; j < N; j++) {
      const u = r();
      const depth = j === 0 ? 3 : u < 0.42 ? 0 : u < 0.78 ? 1 : u < 0.93 ? 2 : 3;
      const lvl = [1, 0, 2, 3][depth];
      const scale = [0.42 + 0.16 * r(), 0.8 + 0.25 * r(), 1.6 + 0.5 * r(), 2.7 + 0.8 * r()][depth];
      const speed = [0.55, 1, 1.65, 2.5][depth] * (0.9 + 0.2 * r());
      coins.push({
        t: j === 0 ? 0.04 : 0.1 + 2.2 * Math.pow(j / N, 1.25) + 0.12 * r(), depth, lvl, scale, speed,
        x: j === 0 ? 0.62 : depth === 3 ? (r() < 0.5 ? -0.05 + 0.22 * r() : 0.83 + 0.22 * r()) : r(),
        vx: (r() - 0.5) * 0.06, v0: 0.32 + 0.2 * r(), spin: (0.9 + 1.6 * r()) * (r() < 0.5 ? -1 : 1), ph: r(),
        rot: (r() - 0.5) * 1.2, wr: (r() - 0.5) * 1.4, sway: r() * 6.28, phoneSkip: r() < 0.4,
      });
    }
    coins.sort((a, b) => a.scale - b.scale);   // far first
    coins.phone = phone;
  }
  function drawCoins(age, end) {
    if (!S.coin || !S.coin.every(ready)) return false;
    const D = 0.085 * Math.min(W, 1.1 * H), phone = coins.phone();
    let any = false;
    for (const c of coins) {
      if (phone && c.phoneSkip) continue;
      const t = age - c.t;
      if (t < 0 || c.t > end) continue;
      const d = D * c.scale, sp = c.speed * H;
      const y = -d * 0.7 + (c.v0 * t + 0.42 * t * t) * sp;
      if (y - d > H) continue;
      any = true;
      const x = c.x * W + c.vx * W * t + Math.sin(c.sway + t * 2.2) * 0.012 * W * c.speed;
      const f = Math.floor((((c.ph + c.spin * t) % 1) + 1) % 1 * COIN.n) % COIN.n;
      const L = c.lvl, cell = COIN.cell[L], size = d / COIN.frac[L];
      const sx = (f % COIN.cols) * cell, sy = Math.floor(f / COIN.cols) * cell;
      const a = c.rot + c.wr * t;
      const cos = Math.cos(a) * dpr, sin = Math.sin(a) * dpr;
      // its shadow on the page (the far ones are close to it: a crisp shadow just below; the middle ones further)
      if (c.depth < 2) {
        const off = d * (c.depth === 0 ? 0.22 : 0.55), ss = size * (c.depth === 0 ? 1.02 : 1.12), sc = COIN.cell[4];
        sctx.globalAlpha = c.depth === 0 ? 0.3 : 0.2;
        sctx.setTransform(cos, sin, -sin, cos, (x + off * 0.6) * dpr, (y + off) * dpr);
        sctx.drawImage(S.coin[4], sx / cell * sc, sy / cell * sc, sc, sc, -ss / 2, -ss / 2, ss, ss);
      }
      ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
      ctx.drawImage(S.coin[L], sx, sy, cell, cell, -size / 2, -size / 2, size, size);
    }
    return any;
  }

  // ---------- things that stand on the paper ----------
  // A sprite whose cell has its ground point at (ax, ay) (fractions of the cell) and spans hf of the cell's height,
  // stood on the paper at (x, z), h tall (world units); its shadow (a soft silhouette) laid on the paper behind it to
  // the right, away from the films' key light. o: { im, sh, f (frame), cols, cw, ch, ax, ay, hf, x, z, h, sx, sy,
  // tilt, flip, lift (world units above the paper), alpha, shA, shAlpha (the shadow's own alpha, else alpha's), clip }
  let env = null;
  function stand(o) {
    const lift = o.lift || 0;
    const [bx, by] = env.project(o.x, lift, o.z), [, ty] = env.project(o.x, lift + o.h, o.z), [gx, gy] = env.project(o.x, 0, o.z);
    const ph = by - ty;
    if (!(ph > 0.5)) return;
    const s = ph / (o.hf * o.ch), dw = o.cw * s, dh = o.ch * s;
    const f = o.f || 0, cols = o.cols || 1, fx = (f % cols) * o.cw, fy = Math.floor(f / cols) * o.ch;
    const sx = (o.flip ? -1 : 1) * (o.sx ?? 1), sy = o.sy ?? 1;
    if (o.sh && (o.shA ?? 0.5) > 0.004) {
      if (o.clip) { sctx.save(); clipPrint(sctx); }
      sctx.globalAlpha = (o.shA ?? 0.5) * (o.shAlpha ?? o.alpha ?? 1) / (1 + lift * 2.5);
      sctx.setTransform(dpr, 0, 0, dpr, gx * dpr, gy * dpr);
      sctx.transform(1, 0, -0.55, 0.3, 0, 0);
      sctx.scale(sx, sy);
      const kh = o.kh || 1;   // the shadow sheet's cell scale (half-size sheets)
      sctx.drawImage(o.sh, fx * kh, fy * kh, o.cw * kh, o.ch * kh, -o.ax * dw, -o.ay * dh - lift * ph / o.h, dw, dh);
      if (o.clip) sctx.restore();
    }
    if (o.clip) { ctx.save(); clipPrint(ctx); }
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.setTransform(dpr, 0, 0, dpr, bx * dpr, by * dpr);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale(sx, sy);
    const ki = o.ki || 1;
    ctx.drawImage(o.im, fx * ki, fy * ki, o.cw * ki, o.ch * ki, -o.ax * dw, -o.ay * dh, dw, dh);
    if (o.clip) ctx.restore();
    ctx.globalAlpha = 1;
  }
  // everything but the open print's picture (for things behind it)
  function clipPrint(c) {
    if (!env || env.qk < 0.5) return;
    const q = env.quad;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.lineTo(q[6], q[7]); c.closePath();
    c.clip('evenodd');
  }
  // and the pin standing on it: rub out what was just drawn behind it
  function hidePin() {
    const p = env && env.pin;
    if (!p) return;
    const [tx, ty, hx, hy, r] = p, R = r * 1.08;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(hx, hy, R, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx, ty + 2); ctx.lineTo(hx - R * 0.9, hy + R * 0.3); ctx.lineTo(hx + R * 0.9, hy + R * 0.3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // a soft round shadow on the paper under something (r: world radius)
  function blob(x, z, r, alpha) {
    if (alpha < 0.004) return;
    const [cx, cy] = env.project(x, 0, z), [ex] = env.project(x + r, 0, z), [, ey] = env.project(x, 0, z - r);
    const rx = Math.abs(ex - cx), ry = Math.max(1, Math.abs(cy - ey));
    sctx.setTransform(dpr, 0, 0, dpr, cx * dpr, cy * dpr); sctx.scale(1, ry / Math.max(rx, 1));
    const g = sctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(40,30,28,${alpha})`); g.addColorStop(0.55, `rgba(40,30,28,${alpha * 0.55})`); g.addColorStop(1, 'rgba(40,30,28,0)');
    sctx.globalAlpha = 1; sctx.fillStyle = g; sctx.beginPath(); sctx.arc(0, 0, rx, 0, 6.2832); sctx.fill();
  }
  // a line on the paper (world points), as a polyline on screen
  function floorPath(c, pts) {
    c.beginPath();
    pts.forEach(([x, z], i) => { const [sx, sy] = env.project(x, 0, z); if (i) c.lineTo(sx, sy); else c.moveTo(sx, sy); });
  }
  // a cue's things sink back into the paper once its film has closed
  const stay = (age, end) => (end === Infinity ? 1 : clamp(1 - (age - end) / 0.9));

  // ---------- flight: the plaster clouds ----------
  // S08's clouds stand on the paper like set pieces (cloud.webp: five of them, 520x300 cells, 3 a row; -blur and -sh
  // at half size). They come up out of the paper round the print and drift slowly left as the plane flies right; a
  // couple more float high in the sky; the plane's shadow (stagelight.js draws it on the paper) passes over them too.
  const CLOUD = { cw: 520, ch: 300, cols: 3, k: [[0.5067, 0.781, 0.6377, 0.3803], [0.5002, 0.752, 0.5687, 0.3392], [0.534, 0.808, 0.728, 0.4342], [0.4885, 0.7333, 0.5633, 0.336], [0.5073, 0.7067, 0.4633, 0.2763]] };
  // The print sits half-buried in a bank of them: a row in front of its foot (they carry on the film's own clouds, low
  // in its picture), two hugging its sides, two big ones billowing up behind it, smaller ones trailing off either
  // way, and one out of focus close to us. [which, x and z from the print's foot, height, when it comes up, out of focus]
  const CLOUDS = [
    [1, -0.4, -1.0, 0.9, 0.05], [0, 0.95, -1.3, 0.8, 0.15],                   // behind it
    [2, -2.55, -0.75, 0.34, 0.5], [3, 2.8, -0.95, 0.38, 0.58],                // trailing off
    [3, -1.45, -0.35, 0.62, 0.28], [4, 1.62, -0.25, 0.55, 0.36],              // hugging its sides
    [0, -0.82, 0.12, 0.42, 0.44], [1, 0.92, 0.2, 0.46, 0.52], [2, 0.08, 0.32, 0.5, 0.6],   // in front of its foot
    [4, 0.1, 1.32, 0.5, 0.85, 1],                                             // close to us, out of focus
  ];
  // one small one high in the sky, drifting in from the right (desktop)
  const SKY = [[2, 1.02, 0.17, 0.055, 0.6]];
  // the plane's shadow on the paper (as stagelight.js casts it): outlines in its own frame (u along its heading)
  const PLANE = (() => {
    const out = [], ccw = (P) => { let A = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; A += x0 * y1 - x1 * y0; } return A < 0 ? P.reverse() : P; };
    const top = [], bot = [];
    for (let i = 0; i <= 40; i++) {
      const u = -1.21 + 2.42 * i / 40;
      let r = 0.135 * (1 - 0.55 * smooth((Math.min(u, 1.06) - 0.65) / 0.47));
      const ov = Math.abs(u + 0.02) - 1.08; if (ov > 0) r = Math.sqrt(Math.max(0, r * r - ov * ov));
      top.push([u, r]); bot.unshift([u, -r]);
    }
    out.push(ccw(top.concat(bot)));
    for (const sg of [1, -1]) {
      out.push(ccw([[0.30, 0], [-0.14, 1.36 * sg], [-0.34, 1.36 * sg], [-0.18, 0]]));
      out.push(ccw([[-0.80, 0], [-1.0, 0.52 * sg], [-1.16, 0.52 * sg], [-1.05, 0]]));
      const e = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; e.push([0.12 + 0.164 * Math.cos(a), 0.52 * sg + 0.09 * Math.sin(a)]); }
      out.push(ccw(e));
    }
    return out;
  })();
  function planeShadow(age, y) {   // on the clouds: the same shape at the height of their middles, soft, only on them
    const k = clamp((age - 0.05) / 0.05) * (1 - clamp((age - 2.5) / 0.05));
    if (k <= 0) return;
    let e = clamp((age - 0.05) / 2.3); e = e * e * (3 - 2 * e) * 0.3 + e * 0.7;
    const n = Math.hypot(1, 0.32), hx = 1 / n, hz = -0.32 / n, rx = -hz, rz = hx;
    const Px = -13 + hx * 32 * e, Pz = env.foot[1] - 1.2 + hz * 32 * e, OFF = 4 * W * dpr;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
    ctx.shadowColor = `rgba(58,78,108,${0.3 * k})`; ctx.shadowBlur = 5 * dpr; ctx.shadowOffsetX = OFF; ctx.fillStyle = '#000';
    ctx.beginPath();
    for (const poly of PLANE) poly.forEach(([u, v], i) => {
      const [sx, sy] = env.project(Px + 1.9 * (u * hx + v * rx), y, Pz + 1.9 * (u * hz + v * rz));
      if (i) ctx.lineTo(sx * dpr - OFF, sy * dpr); else ctx.moveTo(sx * dpr - OFF, sy * dpr);
    });
    ctx.fill(); ctx.restore();
  }
  // When the film closes they part and dissolve instead of sinking: the row in front of the print's foot first, then
  // the ones at its sides, then the ones behind it. Each drifts out away from the print and lifts off the paper as it
  // goes (its shadow thinning and falling behind), swells a little, softens into its out-of-focus self and fades;
  // the sky ones drift off faster. (Before 5 Dec they squashed flat into the paper: Adrian, "make the clouds
  // disappear with a nicer animation".)
  const CLOUD_OUT = 1.35;   // s each cloud takes to go, after its turn
  const cloudGo = (age, end, dz) => end === Infinity ? 0 : clamp((age - end - (dz > 0 ? 0 : dz > -0.5 ? 0.12 : 0.26)) / CLOUD_OUT);
  function drawFlight(age, end) {
    if (!ready(S.cloud) || !ready(S.cloudB) || !ready(S.cloudSh)) return false;
    const phone = W < 760;
    if (end !== Infinity && age - end > 0.26 + CLOUD_OUT) return false;
    const [fx, fz] = env.foot;
    // the sky ones first (they are far), then the standing ones far to near
    if (!phone) for (const [i, x0, y0, hf, t0] of SKY) {
      const t = age - t0; if (t <= 0) continue;
      const g = cloudGo(age, end, 1), gd = g * g;
      const [ax, ay, chf] = CLOUD.k[i], h = H * hf * (1 + 0.12 * smooth(g)), s = h / (chf * CLOUD.ch);
      const x = W * (x0 - 0.028 * t - 0.09 * gd), y = H * (y0 - 0.02 * gd) + Math.sin(t * 0.7 + i) * H * 0.003;
      if (x + CLOUD.cw * s < 0) continue;
      const a = clamp(t / 0.4) * (1 - smooth((g - 0.2) / 0.8)), b = smooth(g / 0.6);
      const sx = (i % CLOUD.cols) * CLOUD.cw, sy = Math.floor(i / CLOUD.cols) * CLOUD.ch;
      ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
      ctx.globalAlpha = a * (1 - b);
      ctx.drawImage(S.cloud, sx, sy, CLOUD.cw, CLOUD.ch, -ax * CLOUD.cw * s, -ay * CLOUD.ch * s, CLOUD.cw * s, CLOUD.ch * s);
      ctx.globalAlpha = a * b;
      ctx.drawImage(S.cloudB, sx / 2, sy / 2, CLOUD.cw / 2, CLOUD.ch / 2, -ax * CLOUD.cw * s, -ay * CLOUD.ch * s, CLOUD.cw * s, CLOUD.ch * s);
    }
    ctx.globalAlpha = 1;
    const list = CLOUDS.map(([i, dx, dz, h, t0, blur], j) => {
      const g = cloudGo(age, end, dz), drift = g * g * (1.6 - 0.6 * g);   // slow to start, then away on the wind
      const out = (dx >= 0 ? 1 : -1) * (0.75 + 0.3 * Math.min(Math.abs(dx), 2.8));
      return { i, x: fx + dx - 0.025 * age + 0.035 * Math.sin(age * 0.5 + j * 1.7) + out * drift, z: fz + dz + 0.25 * drift * (dz > 0.5 ? 1 : 0), h: h * (1 + 0.16 * smooth(g)),
        u: back((age - t0) / 0.9), lift: 0.22 * drift * h, a: 1 - smooth((g - 0.3) / 0.7), b: blur ? 1 : smooth(g / 0.55), blur, j };
    }).sort((a, b) => a.z - b.z);
    for (const c of list) {
      if (c.u <= 0.01 || c.a <= 0.003) continue;
      const [ax, ay, hf] = CLOUD.k[c.i];
      const breathe = 1 + 0.012 * Math.sin(age * 1.1 + c.j * 2.3);
      const o = { sh: S.cloudSh, kh: 0.5, f: c.i, cols: CLOUD.cols, cw: CLOUD.cw, ch: CLOUD.ch, ax, ay, hf, x: c.x, z: c.z, h: c.h, lift: c.lift,
        sy: c.u * breathe, sx: (0.86 + 0.14 * c.u) / breathe, flip: c.j % 3 === 1, clip: c.z < fz };
      // sharp, crossing into its out-of-focus self as it goes (one shadow, under the pair)
      if (c.b < 0.999) stand({ ...o, im: S.cloud, alpha: c.a * (1 - c.b), shA: c.blur ? 0 : 0.22, shAlpha: c.a });
      if (c.b > 0.001) stand({ ...o, im: S.cloudB, ki: 0.5, alpha: c.a * c.b, shA: c.b < 0.999 || c.blur ? 0 : 0.22, shAlpha: c.a });
    }
    planeShadow(age, 0.3);
    plane.draw(age, end);   // the film's plane, wherever it is outside the picture (plane.js)
    return true;
  }

  // where the film's print stood on screen: things that come out of it keep to that place after it closes, while the
  // ring turns the next one forward (s: the show; held once the print is fully open)
  const printOf = (sh) => {
    if (sh && sh.end === Infinity && env.qk > 0.95) sh.print = Array.from(env.print);
    return sh && sh.end !== Infinity && sh.print ? sh.print : env.print;
  };
  // ---------- table: the balloons ----------
  // A slow turn (S10's balloon, 36 frames 3 deg apart from -36 deg; 0 deg, frame 12, is the film's view with the pin
  // to the camera). Cells: 0 sharp 400x550, 1 small and crisp 200x275 (the far one), 2 out of focus 160x220 (the
  // near one), 3 the sun through it 160x220; the basket's foot at (0.5, 0.9233), the envelope's top 0.0762.
  const BAL = { cell: [400, 200, 160, 160], ch: [550, 275, 220, 220], cols: 6, n: 36, ax: 0.5, ay: 0.9233, hf: 0.8471, turn: 3 };
  const balFrame = (f) => clamp(f, 0, BAL.n - 1.001);
  function balloon(lvl, f, x, y, h, alpha = 1, clip = false) {
    const im = S.bal[lvl], cw = BAL.cell[lvl], ch = BAL.ch[lvl], s = h / (BAL.hf * ch);
    f = balFrame(f);
    const f0 = Math.floor(f), f1 = Math.min(f0 + 1, BAL.n - 1), u = f - f0;
    if (clip) { ctx.save(); clipPrint(ctx); }
    ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    ctx.imageSmoothingQuality = lvl === 1 ? 'high' : 'low';   // only the far one is drawn smaller than its cells
    for (const [fr, a] of [[f0, 1], [f1, u]]) {
      if (a < 0.02) continue;
      ctx.globalAlpha = alpha * a;
      ctx.drawImage(im, (fr % BAL.cols) * cw, Math.floor(fr / BAL.cols) * ch, cw, ch, -BAL.ax * cw * s, -BAL.ay * ch * s, cw * s, ch * s);
    }
    if (clip) ctx.restore();
    ctx.globalAlpha = 1;
  }
  function balloonLight(f, x, y, h, alpha) {   // the sun through its stripes, on the paper below and behind it
    const cw = BAL.cell[3], ch = BAL.ch[3], s = h / (BAL.hf * ch), fr = Math.round(balFrame(f));
    sctx.globalAlpha = alpha;
    sctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    sctx.transform(1, 0, -0.5, 0.42, 0, 0);
    sctx.drawImage(S.bal[3], (fr % BAL.cols) * cw, Math.floor(fr / BAL.cols) * ch, cw, ch, -BAL.ax * cw * s, -BAL.ay * ch * s, cw * s, ch * s);
  }
  function drawTable(age, end, sh) {
    if (!S.bal || !S.bal.every(ready) || !env.print[2]) return false;
    const [px, py, ph, pw] = printOf(sh), phone = W < 760;
    let any = false;
    // far: small and crisp, drifting in high over the empty paper on the left, rising a little as it goes (desktop)
    { const t = age - 0.3;
      if (!phone && t > 0 && 0.3 <= end + 0.01) {
        const hh = H * 0.105, x = W * (-0.04 + 0.062 * t), y = H * (0.235 - 0.012 * t) + Math.sin(t * 0.8) * H * 0.004;
        if (x < W * 0.62) { any = true; balloon(1, 6 + t * 1.6, x, y, hh, 1); }
      } }
    // middle: S10's balloon rises out of the picture, behind it, and drifts up the page to the left; the sun through it
    { const t = age - 0.1;
      if (t > 0) {
        const u = clamp(t / 5.2), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
        const hh = phone ? H * 0.24 : H * 0.4;
        const y0 = py + ph * 0.18 + hh * 0.86, y1 = -0.06 * H;
        const y = y0 + (y1 - y0) * e, x = px - pw * 0.05 + W * (phone ? 0.12 : -0.17) * Math.pow(u, 1.2) + Math.sin(t * 0.9) * W * 0.004;
        if (y > -0.05 * H) {
          any = true;
          const f = 2 + t * BAL.turn;   // the pin turns to us as it clears the print
          balloonLight(f, x + hh * 0.42, y + hh * 0.5, hh, 0.6 * smooth(t / 0.8) * (1 - 0.5 * u));
          balloon(0, f, x, y, hh, 1, end === Infinity);
          if (end === Infinity) hidePin();
        }
      } }
    // near: big and out of focus, sliding up the right edge in front of everything
    { const t = age - 0.9; if (t > 0 && 0.9 <= end + 0.01) { const u = t / 3.6; const hh = H * (phone ? 0.46 : 0.88); const y = H * (1.75 - 2.6 * u); if (y > -0.05 * H && y - hh < H) { any = true; balloon(2, 20 + t * 2.4, W * (phone ? 1.1 : 1.0), y, hh, 1); } } }
    return any;
  }

  // ---------- venues: the posts and the rope ----------
  const POST = { cw: 112, ch: 240, ax: 0.5, ay: 0.9, hf: 0.89, rope: 0.78, low: 0.47 };
  function carpetFront(age) {   // the carpet's front (world z from the print's foot), as stagelight.js rolls it
    const zb = env.floorAt(W * 0.5, H)[1] - env.foot[1] + 0.8;
    return { L: 0.03 + zb * smooth((age - 0.62) / 1.0), zb };
  }
  // Each rope is hung like the film's: from the eye of its post nearer the print, its far end swinging like a gate.
  // It swings on (from out beside the carpet across to the next post, knocking it and rebounding: the film's rope at
  // the start of its cut), swings open again when the film's does (2.13 s on, the near ones first) and swings back on
  // as the print closes. (gate angle: 0 shut, + swung out away from the carpet, degrees)
  const gateOn = (t) => t < 0 ? 100 : t < 0.34 ? 100 * Math.cos(t / 0.34 * Math.PI / 2) : t < 0.42 ? 9 * Math.sin((t - 0.34) / 0.08 * Math.PI / 2) : t < 0.56 ? 9 * (1 - smooth((t - 0.42) / 0.14)) : 0;
  const gateOpen = (t) => t <= 0 ? 0 : t < 0.48 ? 104 * smooth(Math.pow(t / 0.48, 0.8)) : 104 - 6 * smooth((t - 0.48) / 0.22);
  // the door's warm on the page (as stagelight.js floods it): its centre and radius on screen, how strong. It holds
  // while the print shows the film's warm last frame and draws back into the door as the print closes (`end`: the
  // cue's fall there, 1.1 s eased twice, as ring.js fades a cue and stagelight.js reads it)
  function floodOf(age, end) {
    const [tx, ty, ph, pw] = env.print, D = [tx - 0.03 * pw, ty + 0.6 * ph], Rmax = Math.hypot(W, H) / H * 1.08;
    if (age < 2.57) return null;
    const g = clamp((age - 2.57) / 0.36), shut = end === Infinity ? 0 : 1 - smooth(smooth(clamp(1 - (age - end) / 1.1)));
    const R = 0.1 + (Rmax - 0.1) * Math.pow(g, 2.2), ew = 0.16 + 0.3 * (1 - g) + 0.3 * shut;
    return { x: D[0], y: D[1], R: (R + (0.02 - R) * shut) * H, ew: ew * H, k: smooth(g * 2.5) * 0.93 * (1 - shut) };
  }
  function drawVenues(age0, end0) {
    // the cut holds its first frame 0.25 s while the print fades in (the rope resting out past the picture's edge,
    // tools/venues_web/assemble.py): the times here are the film's own, after that hold
    const age = age0 - 0.25, end = end0 - 0.25;
    if (!ready(S.post) || !ready(S.postSh)) return vset.draw(age0, end0);
    const k = stay(age, end);
    if (k <= 0) return false;
    const [fx, fz, hw] = env.foot, { zb } = carpetFront(age);
    const xo = 0.7 * hw + 0.13, hP = 0.3;
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const z = 0.2 + i * 0.62;
      if (z > zb - 0.3) break;
      // when the carpet's front passes it (inverse of its roll)
      const y = clamp((z - 0.03) / zb), tp = 0.62 + 1.0 * (0.5 - Math.sin(Math.asin(1 - 2 * y) / 3));
      rows.push({ z: fz + z, up: back((age - tp - 0.04) / 0.42) * k, rope: (age - tp - 0.3), i });
    }
    rows.sort((a, b) => a.z - b.z);
    // the ropes first (they run behind the posts' fronts), then the posts, far to near
    const lvl = clamp((age - 0.08) / 0.5) * 3, fl = floodOf(age, end), dim = 0.34 * smooth(lvl / 3) * (1 - (fl ? fl.k : 0));
    const shut = end === Infinity ? 1 : 1 - smooth((age - end) / 0.55);   // as the print closes, the ropes swing back on
    // as the camera rushes in, the film's own posts and rope slide out past the picture's sides right where these
    // stand (venues-set.js): these give way under the door's warm (never two sets), and come back as it draws back
    const give = 1 - smooth((age - 2.6) / 0.12) * (fl ? fl.k / 0.93 : 0);
    for (const sd of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const A = rows[i], B = rows[i + 1];
        const r = Math.min(A.up, B.up), tr = Math.min(A.rope, B.rope);
        if (r < 0.6 || tr <= 0 || give < 0.004) continue;
        const th = shut * Math.max(gateOn(tr), gateOpen(age - 2.13 - 0.06 * Math.min(A.i, B.i))) * Math.PI / 180;
        const x = fx + sd * xo, hA = hP * A.up * POST.rope, hB = hP * B.up * POST.rope, Lz = B.z - A.z;
        // the far end: at the next post's eye when shut, swung out about the near post's eye when open
        const ex = x + sd * Math.sin(th) * Lz, ez = A.z + Math.cos(th) * Lz, eh = hA + (hB - hA) * Math.cos(th);
        const dr = clamp(tr / 0.12);
        const sag = hP * (POST.rope - POST.low) * (1 + 0.12 * Math.sin(age * 9 + i) * Math.exp(-Math.max(tr - 0.5, 0) * 3)) * dr;
        const p0 = env.project(x, hA, A.z), p2 = env.project(ex, eh, ez), pm = env.project((x + ex) / 2, (hA + eh) / 2 - sag, (A.z + ez) / 2);
        const c = [2 * pm[0] - (p0[0] + p2[0]) / 2, 2 * pm[1] - (p0[1] + p2[1]) / 2];
        const lw = Math.max(2, Math.abs(env.project(x, 0, (A.z + B.z) / 2)[1] - env.project(x, 0.036, (A.z + B.z) / 2)[1]));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
        ctx.globalAlpha = k * dr * give;
        ctx.strokeStyle = '#0d5f62'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(c[0], c[1], p2[0], p2[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(80,170,170,0.55)'; ctx.lineWidth = lw * 0.35; ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - lw * 0.22); ctx.quadraticCurveTo(c[0], c[1] - lw * 0.22, p2[0], p2[1] - lw * 0.22); ctx.stroke();
        // its brass clasp at the free end
        ctx.fillStyle = '#c9a25a'; ctx.beginPath(); ctx.arc(p2[0], p2[1], lw * 0.62, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    for (const R of rows) for (const sd of [-1, 1]) {
      if (R.up <= 0.01 || give < 0.004) continue;
      stand({ im: S.post, sh: S.postSh, cw: POST.cw, ch: POST.ch, ax: POST.ax, ay: POST.ay, hf: POST.hf, x: fx + sd * xo, z: R.z, h: hP, sy: R.up, sx: 0.9 + 0.1 * R.up, shA: 0.32, alpha: give });
      blob(fx + sd * xo, R.z, 0.09, 0.22 * clamp(R.up) * give);
    }
    // the evening falls on them too; the door's warm takes them as it floods the page
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
    if (dim > 0.01) { ctx.fillStyle = `rgba(52,34,48,${dim})`; ctx.fillRect(0, 0, objC.width, objC.height); }
    if (fl && fl.k > 0.004) {
      const gr = ctx.createRadialGradient(fl.x * dpr, fl.y * dpr, 0, fl.x * dpr, fl.y * dpr, Math.max(1, fl.R * dpr));
      const e = clamp(1 - fl.ew / Math.max(fl.R, 1e-3)), col = (al) => `rgba(249,224,186,${(al * fl.k).toFixed(3)})`;
      gr.addColorStop(0, col(1)); gr.addColorStop(e, col(1)); gr.addColorStop(1, col(0));
      ctx.fillStyle = gr; ctx.fillRect(0, 0, objC.width, objC.height);
    }
    ctx.globalCompositeOperation = 'source-over';
    vset.draw(age0, end0);   // the film's set, wherever it is outside the picture (venues-set.js), in its own light
    return true;
  }

  // ---------- favourites: pins on the map, palms on its shore ----------
  const PIN = { cw: 100, ch: 130, cols: 6, n: 12, ax: 0.5, ay: 0.9777, hf: 0.954 };
  const PINS = [[-0.95, 0.74, 0.5], [2.45, 1.05, 0.66], [-0.85, -1.15, 0.82], [2.25, -0.55, 0.98], [-1.05, -0.3, 1.14], [0.55, -1.75, 1.3], [3.05, 0.9, 1.46], [-0.3, 0.92, 1.6]];
  const PALMS = [[-1.75, -1.05, 1.22, 1.0], [3.45, -0.15, 1.36, 0.82], [3.7, -1.3, 1.5, 0.9]];
  const PALM = { cw: 192, ch: 256, ax: 0.4033, ay: 0.9222, hf: 0.922 };
  // the film's two postcards from people who've been there (S11): Ines's slides in from the right and lies flat on the map, Theo's
  // flutters down after it and lands propped up on it, leaning back so every word reads, as in the film. Drawn as
  // paper cards in the page's 3D (the print's own texture on an affine quad: they are small next to the distance).
  // [texture, x and z from the foot, yaw (deg), tilt up from the paper (deg), when it lands, how it comes in]
  const CARDS = [[0, 1.42, 0.5, -10, 0, 2.15, 'slide'], [1, 1.16, 0.26, 8, 62, 2.75, 'flutter']];
  const CARD_W = 1.08, CARD_H = CARD_W / 1.5, LT = [-0.55, 0.72, 0.42];
  function card(tex, C, U, V, alpha) {
    const P = (u, v) => env.project(C[0] + U[0] * u + V[0] * v, C[1] + U[1] * u + V[1] * v, C[2] + U[2] * u + V[2] * v);
    const w = CARD_W / 2, h = CARD_H / 2;
    const [ux1, uy1] = P(w, 0), [ux0, uy0] = P(-w, 0), [vx1, vy1] = P(0, h), [vx0, vy0] = P(0, -h), [cx, cy] = P(0, 0);
    const a = (ux1 - ux0) / CARD_W, b = (uy1 - uy0) / CARD_W, c = -(vx1 - vx0) / CARD_H, d = -(vy1 - vy0) / CARD_H;
    // its shadow: the corners along the light down to the paper, softer the higher it is
    const cs = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [C[0] + U[0] * u + V[0] * v, C[1] + U[1] * u + V[1] * v, C[2] + U[2] * u + V[2] * v]);
    const hy = Math.max(0, Math.min(...cs.map((q) => q[1]))), OFF = 4 * W * dpr;
    sctx.save(); sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1;
    sctx.shadowColor = `rgba(52,40,32,${(0.3 * alpha / (1 + hy * 3)).toFixed(3)})`; sctx.shadowBlur = (2 + hy * 30) * dpr; sctx.shadowOffsetX = OFF; sctx.fillStyle = '#000';
    sctx.beginPath();
    cs.forEach((q, i) => { const t = q[1] / LT[1], [sx, sy] = env.project(q[0] - LT[0] * t, 0, q[2] - LT[2] * t); if (i) sctx.lineTo(sx * dpr - OFF, sy * dpr); else sctx.moveTo(sx * dpr - OFF, sy * dpr); });
    sctx.fill(); sctx.restore();
    // the card: its face if it faces us, else its plain back
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, cx * dpr, cy * dpr);
    ctx.beginPath(); ctx.roundRect(-w, -h, CARD_W, CARD_H, 0.03); ctx.clip();
    const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    if (a * d - b * c > 0) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(tex, -w, -h, CARD_W, CARD_H); }
    else { ctx.fillStyle = '#EFE8DC'; ctx.fillRect(-w, -h, CARD_W, CARD_H); n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
    const lit = n[0] * LT[0] + n[1] * LT[1] + n[2] * LT[2];   // turned from the light, a little darker
    if (lit < 0.78) { ctx.fillStyle = `rgba(40,30,30,${Math.min(0.4, (0.78 - lit) * 0.45).toFixed(3)})`; ctx.fillRect(-w, -h, CARD_W, CARD_H); }
    ctx.restore();
  }
  function drawCards(age, k) {
    if (!S.cards || !S.cards.every(ready)) return;
    const [fx, fz] = env.foot;
    for (const [ti, dx, dz, yaw, tilt, t1, how] of CARDS) {
      const T = how === 'slide' ? 0.6 : 1.15, p = clamp((age - (t1 - T)) / T);
      if (p <= 0) continue;
      const q = 1 - p, e = 1 - q * q * q;
      // where it is and how it turns on its way in
      let x = fx + dx, z = fz + dz, y = 0, ya = yaw, ti2 = tilt, roll = 0;
      if (how === 'slide') { x += 1.6 * (1 - e); ya -= 14 * (1 - e); y = 0.02 * Math.sin(p * Math.PI); }
      else {
        y = 1.5 * Math.pow(q, 1.5); x += 0.45 * Math.sin(p * Math.PI * 2.2) * q; z += 1.1 * q;
        ya += 70 * q * Math.cos(p * 5.0); roll = 38 * Math.sin(p * Math.PI * 3.1) * q; ti2 = tilt * e + 160 * q * Math.sin(p * 4.2);
      }
      // a little settle as it lands
      const land = age - t1;
      if (land > 0 && land < 0.5) ti2 += (how === 'slide' ? 0 : 4 * Math.sin(land * 22) * Math.exp(-land * 9));
      const r = Math.PI / 180, cy = Math.cos(ya * r), sy = Math.sin(ya * r), ct = Math.cos(ti2 * r), st = Math.sin(ti2 * r), cr = Math.cos(roll * r), sr = Math.sin(roll * r);
      // axes: across it (U) and up its face (V): lying flat, its top away from us; tilted up about U, rolled about V,
      // then turned about the vertical
      const yawv = ([vx, vy, vz]) => [vx * cy + vz * sy, vy, -vx * sy + vz * cy];
      const U = yawv([cr, sr * ct, sr * st]), V = yawv([0, st, -ct]);
      // its bottom edge rests on the paper (or on Ines's card); lift it clear of the paper wherever it has turned
      const C = [x + V[0] * CARD_H / 2, y + V[1] * CARD_H / 2 + (ti === 1 ? 0.006 : 0.002), z + V[2] * CARD_H / 2];
      let lo = 0; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) lo = Math.min(lo, C[1] + U[1] * u * CARD_W / 2 + V[1] * v * CARD_H / 2);
      C[1] -= lo;
      card(S.cards[ti], C, U, V, k);
    }
  }
  function drawFavourites(age, end) {
    if (!ready(S.pin) || !ready(S.palm) || !ready(S.palmSh)) return false;
    const k = stay(age, end);
    if (k <= 0) return false;
    const [fx, fz] = env.foot, list = [];
    for (const [x, z, t0] of PINS) list.push({ kind: 'pin', x: fx + x, z: fz + z, t: age - t0 });
    for (const [x, z, t0, s] of PALMS) list.push({ kind: 'palm', x: fx + x, z: fz + z, t: age - t0, s });
    list.push({ kind: 'cards', z: fz + 0.5, t: 1 });   // the postcards, between what stands behind and in front of them
    list.sort((a, b) => a.z - b.z);
    for (const o of list) {
      if (o.t <= 0) continue;
      if (o.kind === 'cards') { drawCards(age, k); continue; }
      if (o.kind === 'pin') {
        // drops from above, turning, lands with a squash and a little bounce
        const T = 0.34, h0 = 1.3, hP = 0.36;
        let lift = 0, sy = 1, sx = 1, f = 0;
        if (o.t < T) { const u = o.t / T; lift = h0 * (1 - u * u); f = Math.floor((1 - u) * 24) % 12; }
        else { const t = o.t - T; lift = Math.max(0, 0.14 * Math.sin(t * 9) * Math.exp(-t * 7)); const sq = Math.exp(-t * 9) * Math.cos(t * 26); sy = 1 - 0.22 * sq; sx = 1 + 0.14 * sq; }
        blob(o.x, o.z, 0.1, 0.32 * clamp(1 - lift / h0) * k);
        stand({ im: S.pin, f, cols: PIN.cols, cw: PIN.cw, ch: PIN.ch, ax: PIN.ax, ay: PIN.ay, hf: PIN.hf, x: o.x, z: o.z, h: hP, lift, sx: sx * (0.4 + 0.6 * k), sy: sy * k, clip: o.z < fz });
      } else {
        const u = back(o.t / 0.5) * k;
        if (u <= 0.01) continue;
        stand({ im: S.palm, sh: S.palmSh, cw: PALM.cw, ch: PALM.ch, ax: PALM.ax, ay: PALM.ay, hf: PALM.hf, x: o.x, z: o.z, h: 0.92 * o.s, sy: u, sx: 0.85 + 0.15 * u, shA: 0.3, tilt: Math.sin(age * 1.3 + o.x) * 0.02, clip: o.z < fz });
      }
    }
    return true;
  }

  // ---------- ticket: the crowd in front of the stage ----------
  // The open print is the stage: a low crowd stands in front of it, two rows, the back one smaller and lighter, some
  // with an arm up and a phone glowing, bobbing on the beat (0.5 s). Drawn crisp at the screen's resolution; it fades
  // out towards its ends so it never runs into the page's controls.
  const CROWD = (() => {
    const r = rng(41), list = [];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 22; i++) {
      list.push({ row, x: (i + 0.5 + (r() - 0.5) * 0.5 + row * 0.5) / 22, h: 0.88 + 0.24 * r(), ph: r() * 0.25,
        arm: r() < (row ? 0.34 : 0.22) ? (r() < 0.5 ? -1 : 1) : 0, phone: r() < 0.7, sw: r() * 6.28, w: 0.92 + 0.16 * r() });
    }
    return list;
  })();
  function drawTicket(age, end, sh) {
    const k = stay(age, end) * smooth((age - 1.1) / 0.6);
    if (k <= 0 || !env.print[2]) return age < 1.2 || end === Infinity;
    const phone = W < 760, P = printOf(sh), [px] = P;
    const span = phone ? W * 0.62 : Math.min(W * 0.3, P[3] * 1.9), x0 = px - span;
    const bt = Math.max(age - 1.3, 0) / 0.5;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const row of [1, 0]) {
      const U = H * (phone ? 0.05 : 0.062) * (row ? 0.8 : 1), floor = phone ? Math.min(H, P[1] + P[2] + H * 0.03) : H;   // phones: the stage runs on below the screen
      const base = floor + U * (1 - k) * 1.2 + (row ? -U * 0.42 : U * 0.06);
      ctx.fillStyle = row ? '#8b7f9c' : '#41364f';
      for (const c of CROWD) {
        if (c.row !== row) continue;
        const x = x0 + c.x * span * 2, edge = Math.min(1, Math.min(x - x0, x0 + span * 2 - x) / (span * 0.35));
        if (edge <= 0) continue;
        const beat = Math.pow(Math.max(Math.sin((bt + c.ph) * 6.2832), 0), 2) * U * 0.06 * (age > 1.3 ? 1 : 0);
        const h = U * c.h, y = base - beat, hw = U * 0.2 * c.w, hr = U * 0.135;
        ctx.globalAlpha = edge;
        ctx.beginPath();
        ctx.roundRect(x - hw, y - h * 0.66, hw * 2, h, hw * 0.9);                 // shoulders
        ctx.moveTo(x + hr, y - h * 0.8); ctx.arc(x, y - h * 0.8, hr, 0, 6.2832);  // head
        ctx.fill();
        if (c.arm && age > 1.35) {
          const sw = 0.22 * Math.sin(age * 3.14159 + c.sw), sx = x + c.arm * hw * 0.62, sy = y - h * 0.58;
          const hx = sx + c.arm * U * 0.1 + Math.sin(sw) * U * 0.3, hy = sy - U * 0.62 * Math.cos(sw);
          ctx.strokeStyle = ctx.fillStyle; ctx.lineCap = 'round'; ctx.lineWidth = U * 0.11;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
          if (c.phone) {   // the phone's screen, lit
            const pw = U * 0.1, phh = U * 0.17;
            ctx.save(); ctx.translate(hx, hy - phh * 0.45); ctx.rotate(Math.sin(sw) * 0.4);
            ctx.shadowColor = 'rgba(160,255,225,0.9)'; ctx.shadowBlur = U * 0.28 * dpr;
            ctx.fillStyle = `rgba(220,255,240,${0.75 + 0.25 * Math.sin(age * 2 + c.sw)})`;
            ctx.beginPath(); ctx.roundRect(-pw / 2, -phh / 2, pw, phh, pw * 0.25); ctx.fill();
            ctx.restore();
            ctx.fillStyle = row ? '#8b7f9c' : '#41364f';
          }
        }
      }
    }
    ctx.globalAlpha = 1;
    return true;
  }

  // ---------- the shows ----------
  // friends (See who's out) lives in friends.js: it gets the same helpers
  const friends = createFriends({ S, load, ready, clamp, smooth, back, stand, blob, floorPath, clipPrint, hidePin, stay,
    sctx, ctx, hero, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  sheets.city = friends.load; need.friends = ['city'];
  const plane = createPlane({ S, ready, smooth, ctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const stayFilm = createStay({ S, load, ready, smooth, clamp, ctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  sheets.stay = stayFilm.load; need.stay = ['stay']; need.flight = need.flight.concat('stay');   // (stay follows flight on the ring: its cells load while flight plays)
  const vset = createVenuesSet({ load, ready, ctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const SCENES = { flight: { draw: drawFlight, tail: 1.7 }, ticket: { draw: drawTicket, tail: 1 }, points: { draw: drawCoins, tail: 4 }, table: { draw: drawTable, tail: 6 }, venues: { draw: drawVenues, tail: 1 }, favourites: { draw: drawFavourites, tail: 1 }, friends: { draw: friends.draw, tail: friends.tail } };
  SCENES.stay = { draw: stayFilm.draw, tail: 1 };   // (stay.js)
  let shows = [], freeze = null;
  return {
    start(id, clock) {
      want(id);
      for (const s of shows) if (s.end === Infinity) s.end = clock - s.t0;
      if (SCENES[id]) shows.push({ id, t0: clock, end: Infinity });
    },
    stop(clock) { for (const s of shows) if (s.end === Infinity) s.end = clock - s.t0; },
    sync(id, t0) { for (const s of shows) if (s.id === id && s.end === Infinity) s.t0 = t0; },   // a show on its film's own clock
    stayShadow: (e) => stayFilm.shadow(e),   // stay: the cloud's and the key's shadows for the stage light (stay.js)
    debug() { return env && { qk: env.qk, quad: Array.from(env.quad), print: Array.from(env.print), foot: Array.from(env.foot), W, H,
      grid: [[0, 0.5], [0.3, 0.7], [0.5, 0.75], [0.7, 0.7], [0.5, 0.95], [0.9, 0.9], [0.4, 0.62]].map(([u, v]) => [u, v, ...env.floorAt(u * W, v * H)]),
      unit: env.project(env.foot[0], 1, env.foot[1])[1] - env.project(env.foot[0], 0, env.foot[1])[1] }; },
    freeze(id, age, end = Infinity) { freeze = id == null ? null : { id, age, end }; if (freeze) want(id); },
    // e: { clock, fade, W, H, foot, qk, quad, print, project(x, y, z) -> css px, floorAt(px, py) -> [x, z] }
    frame(e) {
      env = e;
      const list = freeze ? (SCENES[freeze.id] ? [{ id: freeze.id, t0: env.clock - freeze.age, end: freeze.end }] : []) : shows;
      if (!list.length || env.fade < 0.001) { show(false); return; }
      sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, shadeC.width, shadeC.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, objC.width, objC.height);
      let any = false;
      for (const s of list) {
        const age = env.clock - s.t0, sc = SCENES[s.id];
        sctx.globalAlpha = 1; ctx.globalAlpha = 1;
        const live = sc.draw(age, s.end, s);
        if (live) any = true;
        else if (age > s.end + 0.5) s.done = true;
        if (age > s.end + sc.tail) s.done = true;
      }
      shows = shows.filter((s) => !s.done);
      sctx.globalAlpha = 1; ctx.globalAlpha = 1;
      const op = env.fade.toFixed(3);
      if (objC.style.opacity !== op) { objC.style.opacity = op; shadeC.style.opacity = op; }
      show(any);
    },
  };
}
