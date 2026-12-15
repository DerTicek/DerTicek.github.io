// VIBEZ · Paper Studio · the props: the films' own objects, carried on out of the picture on to the page.
//
// stagelight.js re-lights the page for each film and paints its set on the paper (the carpet, the map, the city);
// this layer adds the film's things themselves, drawn from sprites rendered out of the films' own Blender scenes
// (img/props/, img/coins/: the same models, materials and light):
//   points      the rose-gold coins fall past at every depth: far ones small and a little soft, the middle ones sharp
//               and casting a shadow on the page, near ones big and out of focus, all tumbling (32 frames of a turn);
//               (points.js) four of them and the brass pound are the film's own, and fall on into the picture;
//               (points-towers.js) the rest pile up into towers of S19's coins round the print, and topple as it closes
//   flight      (plane.js) the film's plane flies out of the picture on to the page and off across it
//   stay        (stay.js) two of the film's clouds sail in from the page and are the bed's pillows; then the room key
//               comes in from the page through the sun and lands on them
//   table       (table.js) the three glasses of rosé come down out of the page's air, each from its own side, and
//               into the picture, where they are set on the table and raise the toast; the page's own glass rises
//               in front of the print and joins the toast; (table-bank.js) the film's tables stand round the print
//   venues      (venues-set.js) the film's rope swings in from beyond the picture's edge and out past it again, and as
//               the camera rushes in the film's set grows out past every edge; brass posts spring up along the carpet
//               as it rolls past them, their teal ropes swinging on like the film's; they swing open with the film's,
//               and give way to the film's set and the door's warm as the camera rushes in, for good (when the print
//               closes the ones still there sink; none come back, none start)
//   favourites  the map's pins drop on to the page's map with a bounce, and paper palms come up on its shore;
//               (favcards.js) the two postcards and the stamp come from the page's side into the film; (fav-pile.js)
//               more postcards and envelopes flutter down and pile up round the print, two leaning on it
//   friends     (friends.js) the film's white city rises round the print; the friends walk out of it and hop up into
//               the picture, handed over to the film on its own clock
//   ticket      (ticket.js) S16's March calendar lies on the paper beside the print; its 16th is torn off, flips over
//               (its back is the ticket) and dives into the picture, where the film slips it into the phone; the card
//               is tossed in, the padlock dropped, its click a teal ripple through the paper; the gate's flash on close
// Two canvases over the stage light: the shadows (multiply) and the things (normal). Everything is a function of the
// cue's age, so a frame can be drawn for any moment (tests: stageCue). Things in the air keep moving out of the
// picture when their film closes (no new ones start); things standing on the paper sink back into it.

import { EDGES } from './edge-tint.js';   // Safari's bars read these canvases at the page's edges
import { createFriends } from './friends.js';
import { createPlane, PLANE_HOLD } from './plane.js';
import { createStay } from './stay.js';
import { createVenuesSet } from './venues-set.js';
import { createFavCards } from './favcards.js';
import { createFavPile } from './fav-pile.js';
import { createPoints } from './points.js';
import { createTowers } from './points-towers.js';
import { createTicket } from './ticket.js';
import { createTable } from './table.js';
import { createTableBank } from './table-bank.js';
import { unpack } from './unpack.js';

const ROOT = new URL('../img/', import.meta.url).href;
const load = (src) => { const im = new Image(); im.decoding = 'async'; im.src = ROOT + src; im.decode?.().catch(() => {}); return im; };   // decoded off the main thread, before its first draw
const ready = (im) => im && ('complete' in im ? im.complete && im.naturalWidth > 0 : im.width > 0);   // (an image or a bitmap)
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
    if (EDGES) c.dataset.edge = '2d';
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
    coins: () => { if (!S.coin) { S.coin = [0, 1, 2, 3].map((i) => load(`coins/coin-${i}.webp`)).concat([load('coins/coin-shadow.webp')]); pointsCells.load(); towers.load(); } },
    glasses: () => { table.load(); bank.load(); },   // (table.js and table-bank.js decode their own sheets off the main thread)
    posts: () => { if (!S.post) { S.post = load('props/post.webp'); S.postSh = load('props/post-sh.webp'); vset.want(false); } },
    clouds: () => { if (!S.cloud) { S.cloud = load('props/cloud.webp'); S.cloudB = load('props/cloud-blur.webp'); S.cloudSh = load('props/cloud-sh.webp'); S.plane = load('props/plane-cells.webp'); warm('plane'); } },
    map: () => { if (!S.pin) { S.pin = load('props/pin.webp'); S.palm = load('props/palm.webp'); S.palmSh = load('props/palm-sh.webp'); favcards.load(); favpile.load(); } },
  };
  // a sheet drawn once (one pixel at 1 %) as soon as it has loaded and decoded, so the first frame that shows it does
  // not stall on uploading it (the plane's, 2048 x 1853, cost 58 ms 0.3 s into flight the first time it opened; on the
  // page with its loading screen the sheets load during the intro, so it is uploaded there)
  const warm = (key) => {
    const im = S[key];
    const go = () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.01; ctx.drawImage(S[key], 0, 0, 1, 1, 0, 0, 1, 1); ctx.restore(); };   // (on the canvas: a draw outside it is culled and uploads nothing; the canvas is cleared each frame)
    // (15 Dec: from here on the sheet is a bitmap unpacked in a worker: the image, though decoded, was unpacked again at
    // its first draw, 54 ms)
    unpack(im.src).then((b) => { S[key] = b; go(); })
      .catch(() => (im.decode ? im.decode() : Promise.resolve()).then(go, () => im.addEventListener('load', go, { once: true })));
  };
  const need = { flight: ['clouds'], points: ['coins'], table: ['glasses'], venues: ['posts'], favourites: ['map'] };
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
        tower: depth === 1 && j % 2 === 1,   // (every other middle coin is one of the towers' now: points-towers.js)
      });
    }
    coins.sort((a, b) => a.scale - b.scale);   // far first
    coins.phone = phone;
  }
  function drawCoins(age, end) {
    if (!S.coin || !S.coin.every(ready)) { const tw = towers.draw(age, end); const fc = pointsCells.draw(age, end); return towers.draw(age, end, 'front') || fc || tw; }
    const D = 0.085 * Math.min(W, 1.1 * H), phone = coins.phone();
    let any = false, film = false, tw = false;
    for (const c of coins) {
      // the towers (points-towers.js) stand on the paper behind the middle coins, in front of the far ones; the film's
      // own coins (points.js) fall at the picture's depth: behind the near ones, in front of the rest; the towers
      // before the print stand in front of them
      if (!tw && c.depth >= 1) { tw = true; if (towers.draw(age, end)) any = true; }
      if (!film && c.depth >= 2) { film = true; if (pointsCells.draw(age, end)) any = true; if (towers.draw(age, end, 'front')) any = true; }
      if ((phone && c.phoneSkip) || c.tower) continue;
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
    if (!tw && towers.draw(age, end)) any = true;
    if (!film && pointsCells.draw(age, end)) any = true;
    if (!film && towers.draw(age, end, 'front')) any = true;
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
  // at half size). They drift in and settle round the print and drift slowly left as the plane flies right; a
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
  // They arrive the way they leave, the other way round and eased to land (5 Dec, round two; Adrian: "make the clouds
  // appear with the same animation like they disappear"; before, they popped up out of the paper with an overshoot).
  // Each in its turn (the two behind the print first, then its sides, the row at its foot, the stragglers and the one
  // close to us: the order they go in, reversed), it drifts in toward the print out of its soft, out-of-focus self, a
  // little swollen and up off the paper, sharpening and shrinking a hair as it comes, and settles down on to the paper
  // last, its shadow firming up under it as it lands. The drift is a long ease-out over the first 82 % (nothing
  // overshoots) and the settle a softer one over the whole, so it lands on the paper rather than stopping in the air.
  // The sky one comes the same way, in from the right and a little higher, on the wind that takes it off.
  // p: how much of its drift is still to come, l: of its lift, a: its opacity, b: how soft, sw: its swell, sh: its shadow
  const CLOUD_IN = 1.15;   // s each cloud takes to arrive, from its turn
  const cloudCome = (age, t0) => {
    const v = clamp((age - t0) / CLOUD_IN), q = 1 - clamp(v / 0.82);
    return { on: age > t0, p: q * q * q, l: Math.pow(1 - v, 2.2), a: smooth(v / 0.4), b: 1 - smooth((v - 0.12) / 0.5), sw: 1 - smooth(v / 0.75), sh: smooth((v - 0.25) / 0.75) };
  };
  function drawFlight(age, end) {
    if (!ready(S.cloud) || !ready(S.cloudB) || !ready(S.cloudSh)) return false;
    const phone = W < 760;
    if (end !== Infinity && age - end > 0.26 + CLOUD_OUT) return false;
    const [fx, fz] = env.foot;
    // the sky ones first (they are far), then the standing ones far to near
    if (!phone) for (const [i, x0, y0, hf, t0] of SKY) {
      const t = age - t0, cm = cloudCome(age, t0); if (!cm.on || t0 > end) continue;
      const g = cloudGo(age, end, 1), gd = g * g;
      const [ax, ay, chf] = CLOUD.k[i], h = H * hf * (1 + 0.12 * Math.max(smooth(g), cm.sw)), s = h / (chf * CLOUD.ch);
      const x = W * (x0 - 0.028 * t - 0.09 * gd + 0.07 * cm.p), y = H * (y0 - 0.02 * gd - 0.02 * cm.l) + Math.sin(t * 0.7 + i) * H * 0.003;
      if (x + CLOUD.cw * s < 0) continue;
      const a = cm.a * (1 - smooth((g - 0.2) / 0.8)), b = Math.max(smooth(g / 0.6), cm.b);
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
      const cm = cloudCome(age, t0), d = drift + cm.p;                       // (a print closed while they come: both)
      const out = (dx >= 0 ? 1 : -1) * (0.75 + 0.3 * Math.min(Math.abs(dx), 2.8));
      return { i, x: fx + dx - 0.025 * age + 0.035 * Math.sin(age * 0.5 + j * 1.7) + out * d, z: fz + dz + 0.25 * d * (dz > 0.5 ? 1 : 0), h: h * (1 + 0.16 * Math.max(smooth(g), cm.sw)),
        on: cm.on && t0 <= end, lift: 0.22 * (drift + cm.l) * h, a: cm.a * (1 - smooth((g - 0.3) / 0.7)), b: blur ? 1 : Math.max(smooth(g / 0.55), cm.b), sh: cm.sh, blur, j };
    }).sort((a, b) => a.z - b.z);
    for (const c of list) {
      if (!c.on || c.a <= 0.003) continue;
      const [ax, ay, hf] = CLOUD.k[c.i];
      const breathe = 1 + 0.012 * Math.sin(age * 1.1 + c.j * 2.3);
      const o = { sh: S.cloudSh, kh: 0.5, f: c.i, cols: CLOUD.cols, cw: CLOUD.cw, ch: CLOUD.ch, ax, ay, hf, x: c.x, z: c.z, h: c.h, lift: c.lift,
        sy: breathe, sx: 1 / breathe, flip: c.j % 3 === 1, clip: c.z < fz };
      // sharp, crossing into its out-of-focus self as it goes and out of it as it comes (one shadow, under the pair)
      if (c.b < 0.999) stand({ ...o, im: S.cloud, alpha: c.a * (1 - c.b), shA: c.blur ? 0 : 0.22, shAlpha: c.a * c.sh });
      if (c.b > 0.001) stand({ ...o, im: S.cloudB, ki: 0.5, alpha: c.a * c.b, shA: c.b < 0.999 || c.blur ? 0 : 0.22, shAlpha: c.a * c.sh });
    }
    planeShadow(age - PLANE_HOLD, 0.3);   // (on the film's plane: after the cut's held first frame)
    plane.draw(age, end);   // the film's plane, wherever it is outside the picture (plane.js)
    return true;
  }

  // where the film's print stood on screen: things that come out of it keep to that place after it closes, while the
  // ring turns the next one forward (s: the show; held once the print is fully open)
  const printOf = (sh) => {
    if (sh && sh.end === Infinity && env.qk > 0.95) sh.print = Array.from(env.print);
    return sh && sh.end !== Infinity && sh.print ? sh.print : env.print;
  };
  // ---------- venues: the posts and the rope ----------
  const POST = { cw: 112, ch: 240, ax: 0.5, ay: 0.9, hf: 0.89, rope: 0.78, low: 0.47 };
  function carpetFront(age) {   // the carpet's front (world z from the print's foot), as stagelight.js rolls it
    const zb = env.floorAt(W * 0.5, H)[1] - env.foot[1] + 0.8;
    return { L: 0.03 + zb * smooth((age - 0.62) / 1.0), zb };
  }
  // Each rope is hung like the film's: from the eye of its post nearer the print, its far end swinging like a gate.
  // It swings on (from out beside the carpet across to the next post, knocking it and rebounding: the film's rope at
  // the start of its cut) and swings open again when the film's does (2.13 s on, the near ones first). When the print
  // closes, a rope already swinging carries on as its post sinks; none starts. (Until round two they all swung back on
  // as the print closed, and the posts came back from under the door's warm: the page's scene "beginning to being
  // built again ... but then stops", Adrian, 5 Dec.) (gate angle: 0 shut, + swung out away from the carpet, degrees)
  const gateOn = (t) => t < 0 ? 100 : t < 0.34 ? 100 * Math.cos(t / 0.34 * Math.PI / 2) : t < 0.42 ? 9 * Math.sin((t - 0.34) / 0.08 * Math.PI / 2) : t < 0.56 ? 9 * (1 - smooth((t - 0.42) / 0.14)) : 0;
  const gateOpen = (t) => t <= 0 ? 0 : t < 0.48 ? 104 * smooth(Math.pow(t / 0.48, 0.8)) : 104 - 6 * smooth((t - 0.48) / 0.22);
  // the venues scene's clock: it stops where the print closed (as stagelight.js reads it from the cue's fall: 0.044 s
  // on, and never before 1 s), so nothing new starts on the page once it is closing
  const sceneAt = (age, end) => Math.min(age, Math.max(1, end + 0.044));
  // the door's warm on the page (as stagelight.js floods it): its centre and radius on screen, how strong. It holds
  // while the print shows the film's warm last frame and draws back into the door as the print closes (`end`: the
  // cue's fall there, 1.1 s eased twice, as ring.js fades a cue and stagelight.js reads it)
  function floodOf(age, end) {
    const [tx, ty, ph, pw] = env.print, D = [tx - 0.03 * pw, ty + 0.6 * ph], Rmax = Math.hypot(W, H) / H * 1.08;
    const as = sceneAt(age, end);
    if (as < 2.57) return null;
    const g = clamp((as - 2.57) / 0.36), shut = end === Infinity ? 0 : 1 - smooth(smooth(clamp(1 - (age - end) / 1.1)));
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
    const [fx, fz, hw] = env.foot, { zb } = carpetFront(age), as = sceneAt(age, end);
    const xo = 0.7 * hw + 0.13, hP = 0.3;
    const rows = [];
    for (let i = 0; i < 6; i++) {
      const z = 0.2 + i * 0.62;
      if (z > zb - 0.3) break;
      // when the carpet's front passes it (inverse of its roll)
      const y = clamp((z - 0.03) / zb), tp = 0.62 + 1.0 * (0.5 - Math.sin(Math.asin(1 - 2 * y) / 3));
      // (a post or a rope that had not begun when the print closed never does)
      rows.push({ z: fz + z, up: (as > tp + 0.04 ? back((age - tp - 0.04) / 0.42) : 0) * k, rope: age - tp - 0.3, on: as > tp + 0.3, i });
    }
    rows.sort((a, b) => a.z - b.z);
    // (the evening on them: as stagelight.js takes the page down a little as the clock turns)
    const fl = floodOf(age, end), dim = 0.06 * smooth((as - 0.04) / 0.6) * (1 - (fl ? fl.k : 0));
    // as the camera rushes in, the film's own posts and rope slide out past the picture's sides right where these
    // stand (venues-set.js): these give way under the door's warm as it grows (never two sets), for good: they do not
    // come back as it draws back into the door
    const give = 1 - smooth((as - 2.6) / 0.12) * smooth(clamp((as - 2.57) / 0.36) * 2.5);
    // the ropes first (they run behind the posts' fronts), then the posts, far to near
    for (const sd of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const A = rows[i], B = rows[i + 1];
        const r = Math.min(A.up, B.up), tr = Math.min(A.rope, B.rope);
        if (r < 0.6 || tr <= 0 || !A.on || !B.on || give < 0.004) continue;
        const tO = 2.13 + 0.06 * Math.min(A.i, B.i);   // it swings open with the film's (if the print was still open then)
        const th = Math.max(gateOn(tr), as > tO ? gateOpen(age - tO) : 0) * Math.PI / 180;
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
    if (dim > 0.004) { ctx.fillStyle = `rgba(60,44,42,${dim.toFixed(3)})`; ctx.fillRect(0, 0, objC.width, objC.height); }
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
  const PINS = [[-0.72, 0.86, 0.5], [2.45, 1.05, 0.66], [-0.85, -1.15, 0.82], [2.25, -0.55, 0.98], [-1.25, -0.42, 1.14], [0.55, -1.75, 1.3], [3.05, 0.9, 1.46], [-0.3, 0.92, 1.6]];
  const PALMS = [[-1.75, -1.05, 1.22, 1.0], [3.45, -0.15, 1.36, 0.82], [3.7, -1.3, 1.5, 0.9]];
  const PALM = { cw: 192, ch: 256, ax: 0.4033, ay: 0.9222, hf: 0.922 };
  function drawFavourites(age, end) {
    if (!ready(S.pin) || !ready(S.palm) || !ready(S.palmSh)) return false;
    const k = stay(age, end);
    const pile = favpile.items(age, end);   // the postcards and envelopes that settle round the print (fav-pile.js)
    if (k <= 0 && !pile.length) return false;
    const [fx, fz] = env.foot, list = [];
    if (k > 0) {
      for (const [x, z, t0] of PINS) list.push({ kind: 'pin', x: fx + x, z: fz + z, t: age - t0 });
      for (const [x, z, t0, s] of PALMS) list.push({ kind: 'palm', x: fx + x, z: fz + z, t: age - t0, s });
    }
    for (const it of pile) list.push({ kind: 'pile', z: it.z, t: 1, draw: it.draw });
    list.sort((a, b) => a.z - b.z);
    for (const o of list) {
      if (o.t <= 0) continue;
      if (o.kind === 'pile') { o.draw(); continue; }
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
    if (k > 0) favcards.draw(age, end);   // the postcards and the stamp, on their way into the film (in front of everything)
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
  const favcards = createFavCards({ smooth, ctx, hero, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const favpile = createFavPile({ smooth, clamp, ctx, sctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const pointsCells = createPoints({ root: ROOT, smooth, ctx, sctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const towers = createTowers({ root: ROOT, smooth, clamp, ctx, sctx, blob, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const ticket = createTicket({ S, load, ready, clamp, smooth, back, sctx, ctx, hero, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  sheets.ticket = ticket.load; need.ticket = ['ticket'];
  const table = createTable({ smooth, ctx, sctx, hero, env: () => env, dpr: () => dpr, W: () => W, H: () => H });
  const bank = createTableBank({ ctx, sctx, env: () => env, dpr: () => dpr, W: () => W, H: () => H });   // the film's tables round the print
  const drawTable = (age, end) => { const a = bank.draw(age, end); const b = table.draw(age, end); return a || b; };
  const SCENES = { flight: { draw: drawFlight, tail: 1.7 }, ticket: { draw: ticket.draw, tail: ticket.tail }, points: { draw: drawCoins, tail: 4 }, table: { draw: drawTable, tail: 1 }, venues: { draw: drawVenues, tail: 1 }, favourites: { draw: drawFavourites, tail: Math.max(1, favpile.tail) }, friends: { draw: friends.draw, tail: friends.tail } };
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
    pileDebug: () => favpile.debug(),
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
      shadeC.vzDrawn = objC.vzDrawn = (objC.vzDrawn | 0) + 1;   // (edge-tint.js reads them once per draw)
      const op = env.fade.toFixed(3);
      if (objC.style.opacity !== op) { objC.style.opacity = op; shadeC.style.opacity = op; }
      show(any);
    },
  };
}
