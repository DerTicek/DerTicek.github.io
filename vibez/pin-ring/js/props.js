// VIBEZ · Paper Studio · the props: the films' own objects, carried on out of the picture on to the page.
//
// stagelight.js re-lights the page for each film and paints its set on the paper (the carpet, the map, the city);
// this layer adds the film's things themselves, drawn from sprites rendered out of the films' own Blender scenes
// (img/props/, img/coins/: the same models, materials and light):
//   points      the rose-gold coins fall past at every depth: far ones small and a little soft, the middle ones sharp
//               and casting a shadow on the page, near ones big and out of focus, all tumbling (32 frames of a turn)
//   table       the striped balloons rise out from behind the picture and drift up the page at three depths, the sun
//               through their stripes throwing coloured shadows on the paper
//   venues      brass posts spring up along the carpet as it rolls past them, the teal rope dropping between them
//   favourites  the map's pins drop on to the page's map with a bounce, and paper palms come up on its shore
//   friends     the guitar the friends meet at stands in the square in front of the print
// Two canvases over the stage light: the shadows (multiply) and the things (normal). Everything is a function of the
// cue's age, so a frame can be drawn for any moment (tests: stageCue). Things in the air keep moving out of the
// picture when their film closes (no new ones start); things standing on the paper sink back into it.

const ROOT = new URL('../img/', import.meta.url).href;
const load = (src) => { const im = new Image(); im.decoding = 'async'; im.src = ROOT + src; return im; };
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
    balloons: () => { if (!S.bal) S.bal = ['0', '1', '2', 'sh'].map((i) => load(`props/balloon-${i}.webp`)); },
    posts: () => { if (!S.post) { S.post = load('props/post.webp'); S.postSh = load('props/post-sh.webp'); } },
    map: () => { if (!S.pin) { S.pin = load('props/pin.webp'); S.palm = load('props/palm.webp'); S.palmSh = load('props/palm-sh.webp'); } },
    city: () => { if (!S.people) { S.people = load('props/people.webp'); S.peopleSh = load('props/people-sh.webp'); S.guitar = load('props/guitar.webp'); S.guitarSh = load('props/guitar-sh.webp'); } },
  };
  const need = { points: ['coins'], table: ['balloons'], venues: ['posts'], favourites: ['map'], friends: ['city'] };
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
  // tilt, flip, lift (world units above the paper), alpha, shA, clip }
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
      sctx.globalAlpha = (o.shA ?? 0.5) * (o.alpha ?? 1) / (1 + lift * 2.5);
      sctx.setTransform(dpr, 0, 0, dpr, gx * dpr, gy * dpr);
      sctx.transform(1, 0, -0.55, 0.3, 0, 0);
      sctx.scale(sx, sy);
      sctx.drawImage(o.sh, fx, fy, o.cw, o.ch, -o.ax * dw, -o.ay * dh - lift * ph / o.h, dw, dh);
    }
    if (o.clip) { ctx.save(); clipPrint(ctx); }
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.setTransform(dpr, 0, 0, dpr, bx * dpr, by * dpr);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale(sx, sy);
    ctx.drawImage(o.im, fx, fy, o.cw, o.ch, -o.ax * dw, -o.ay * dh, dw, dh);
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

  // ---------- table: the balloons ----------
  // (cells: 0 sharp 256x352, 1-2 out of focus 160x220, 3 the light through it; basket at (0.5, 0.92), top 0.079)
  const BAL = { cell: [256, 160, 160, 160], ch: [352, 220, 220, 220], cols: 6, n: 24, ax: 0.5, ay: 0.9207, hf: 0.842 };
  function balloon(lvl, f, x, y, h, alpha = 1, clip = false) {
    const im = S.bal[lvl], cw = BAL.cell[lvl], ch = BAL.ch[lvl], s = h / (BAL.hf * ch);
    const f0 = Math.floor(f) % BAL.n, f1 = (f0 + 1) % BAL.n, u = f - Math.floor(f);
    if (clip) { ctx.save(); clipPrint(ctx); }
    ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    for (const [fr, a] of [[f0, 1], [f1, u]]) {
      if (a < 0.02) continue;
      ctx.globalAlpha = alpha * a;
      ctx.drawImage(im, (fr % BAL.cols) * cw, Math.floor(fr / BAL.cols) * ch, cw, ch, -BAL.ax * cw * s, -BAL.ay * ch * s, cw * s, ch * s);
    }
    if (clip) ctx.restore();
    ctx.globalAlpha = 1;
  }
  function balloonLight(f, x, y, h, alpha) {   // the sun through its stripes, on the paper below and behind it
    const cw = BAL.cell[3], ch = BAL.ch[3], s = h / (BAL.hf * ch), fr = Math.floor(f) % BAL.n;
    sctx.globalAlpha = alpha;
    sctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    sctx.transform(1, 0, -0.5, 0.42, 0, 0);
    sctx.drawImage(S.bal[3], (fr % BAL.cols) * cw, Math.floor(fr / BAL.cols) * ch, cw, ch, -BAL.ax * cw * s, -BAL.ay * ch * s, cw * s, ch * s);
  }
  function drawTable(age, end) {
    if (!S.bal || !S.bal.every(ready) || !env.print[2]) return false;
    const [px, py, ph, pw] = env.print, phone = W < 760;
    let any = false;
    // far: small, a little soft, on the right
    { const t = age - 0.5; if (t > 0 && 0.5 <= end + 0.01) { const u = t / 7; const y = H * (0.78 - 1.15 * u); const hh = H * 0.15; if (y > -0.05 * H) { any = true; balloon(1, 7 + t * 2.2, W * (phone ? 0.86 : 0.88) - u * 0.05 * W, y, hh, 0.95); } } }
    // middle: rises out of the picture, behind it, and drifts up the page to the left; the sun through it on the paper
    { const t = age - 0.1;
      if (t > 0) {
        const u = clamp(t / 5.2), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
        const hh = phone ? H * 0.24 : H * 0.4;
        const y0 = py + ph * 0.18 + hh * 0.86, y1 = -0.06 * H;
        const y = y0 + (y1 - y0) * e, x = px - pw * 0.05 + W * (phone ? 0.12 : -0.17) * Math.pow(u, 1.2) + Math.sin(t * 0.9) * W * 0.004;
        if (y > -0.05 * H) {
          any = true;
          const f = t * 2.6;
          balloonLight(f, x + hh * 0.42, y + hh * 0.5, hh, 0.65 * smooth(t / 0.8) * (1 - 0.5 * u));
          balloon(0, f, x, y, hh, 1, true);
          hidePin();
        }
      } }
    // near: big and out of focus, sliding up the right edge in front of everything
    { const t = age - 0.9; if (t > 0 && 0.9 <= end + 0.01) { const u = t / 3.6; const hh = H * (phone ? 0.46 : 0.88); const y = H * (1.75 - 2.6 * u); if (y > -0.05 * H && y - hh < H) { any = true; balloon(2, 15 + t * 3, W * (phone ? 1.1 : 1.0), y, hh, 1); } } }
    return any;
  }

  // ---------- venues: the posts and the rope ----------
  const POST = { cw: 112, ch: 240, ax: 0.5, ay: 0.9, hf: 0.89, rope: 0.78, low: 0.47 };
  function carpetFront(age) {   // the carpet's front (world z from the print's foot), as stagelight.js rolls it
    const zb = env.floorAt(W * 0.5, H)[1] - env.foot[1] + 0.8;
    return { L: 0.03 + zb * smooth((age - 0.62) / 1.0), zb };
  }
  function drawVenues(age, end) {
    if (!ready(S.post) || !ready(S.postSh)) return false;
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
      rows.push({ z: fz + z, up: back((age - tp - 0.04) / 0.42) * k, rope: (age - tp - 0.3) });
    }
    rows.sort((a, b) => a.z - b.z);
    // the ropes first (they run behind the posts' fronts), then the posts, far to near
    const lvl = clamp((age - 0.08) / 0.5) * 3, dim = 0.34 * smooth(lvl / 3);
    for (const sd of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const A = rows[i], B = rows[i + 1];
        const r = Math.min(A.up, B.up), dr = clamp(Math.min(A.rope, B.rope) / 0.45);
        if (r < 0.6 || dr <= 0) continue;
        const x = fx + sd * xo, hA = hP * A.up * POST.rope, hB = hP * B.up * POST.rope;
        const sag = hP * (POST.rope - POST.low) * (1 + 0.25 * Math.sin(dr * 7) * (1 - dr)) * dr;
        const p0 = env.project(x, hA, A.z), p2 = env.project(x, hB, B.z), pm = env.project(x, (hA + hB) / 2 - sag, (A.z + B.z) / 2);
        const c = [2 * pm[0] - (p0[0] + p2[0]) / 2, 2 * pm[1] - (p0[1] + p2[1]) / 2];
        const lw = Math.max(2, Math.abs(env.project(x, 0, (A.z + B.z) / 2)[1] - env.project(x, 0.036, (A.z + B.z) / 2)[1]));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round';
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#0d5f62'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(c[0], c[1], p2[0], p2[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(80,170,170,0.55)'; ctx.lineWidth = lw * 0.35; ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - lw * 0.22); ctx.quadraticCurveTo(c[0], c[1] - lw * 0.22, p2[0], p2[1] - lw * 0.22); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    for (const R of rows) for (const sd of [-1, 1]) {
      if (R.up <= 0.01) continue;
      stand({ im: S.post, sh: S.postSh, cw: POST.cw, ch: POST.ch, ax: POST.ax, ay: POST.ay, hf: POST.hf, x: fx + sd * xo, z: R.z, h: hP, sy: R.up, sx: 0.9 + 0.1 * R.up, shA: 0.32 });
      blob(fx + sd * xo, R.z, 0.09, 0.22 * clamp(R.up));
    }
    // the evening falls on them too
    if (dim > 0.01) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(52,34,48,${dim})`; ctx.fillRect(0, 0, objC.width, objC.height); ctx.globalCompositeOperation = 'source-over'; }
    return true;
  }

  // ---------- favourites: pins on the map, palms on its shore ----------
  const PIN = { cw: 100, ch: 130, cols: 6, n: 12, ax: 0.5, ay: 0.9777, hf: 0.954 };
  const PINS = [[-1.5, 0.62, 0.5], [1.35, 0.8, 0.66], [-0.85, -1.15, 0.82], [2.25, -0.55, 0.98], [-2.1, -0.3, 1.14], [0.55, -1.75, 1.3], [3.0, 0.5, 1.46], [-0.3, 0.92, 1.6]];
  const PALMS = [[-3.15, -0.55, 1.22, 1.0], [-2.65, 0.75, 1.36, 0.82], [3.7, -1.3, 1.5, 0.9]];
  const PALM = { cw: 192, ch: 256, ax: 0.4033, ay: 0.9222, hf: 0.922 };
  function drawFavourites(age, end) {
    if (!ready(S.pin) || !ready(S.palm) || !ready(S.palmSh)) return false;
    const k = stay(age, end);
    if (k <= 0) return false;
    const [fx, fz] = env.foot, list = [];
    for (const [x, z, t0] of PINS) list.push({ kind: 'pin', x: fx + x, z: fz + z, t: age - t0 });
    for (const [x, z, t0, s] of PALMS) list.push({ kind: 'palm', x: fx + x, z: fz + z, t: age - t0, s });
    list.sort((a, b) => a.z - b.z);
    for (const o of list) {
      if (o.t <= 0) continue;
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

  // ---------- friends: the guitar, the friends walking in, their routes, the message ----------
  const PEOPLE = { cw: 160, ch: 280, cols: 5, ay: 0.9204, ax: [0.417, 0.5, 0.5, 0.5, 0.5], hf: [0.791, 0.8835, 0.791, 0.791, 0.791] };
  const GUITAR = { cw: 96, ch: 293, ax: 0.498, ay: 0.9512, hf: 0.946 };
  // each: figure, side it comes from (-1 left, 1 right), depth offset, start, arrival, end spot round the guitar
  const WALK = [[0, -1, 0.06, 0.2, 2.72, -0.3, 0.04], [1, 1, 0.0, 0.35, 2.82, 0.3, 0.0], [2, 1, 0.34, 0.65, 2.95, 0.07, 0.26], [3, -1, -0.26, 0.5, 2.88, -0.04, -0.26]];
  const meet = () => [env.foot[0] - 0.95, env.foot[1] + 0.55];
  function walker(w, age) {
    const [fig, side, dz, t0, t1, ex, ez] = w, [mx, mz] = meet();
    const z = mz + dz, [, sy] = env.project(mx, 0, z);
    const edge = env.floorAt(side < 0 ? -40 : W + 40, sy)[0] + side * 0.5;
    const u = clamp((age - t0) / (t1 - t0)), e = u < 1 ? smooth(u) * 0.25 + u * 0.75 : 1;
    const x = edge + (mx + ex - edge) * e, zz = z + (mz + ez - z) * e;
    const walking = u > 0 && u < 1;
    const hop = age > 3.0 + fig * 0.06 && age < 3.32 + fig * 0.06 ? Math.sin((age - 3.0 - fig * 0.06) / 0.32 * Math.PI) * 0.07 : 0;
    return { fig, x, z: zz, from: [x, zz], to: [mx + ex, mz + ez], walking, side, lift: (walking ? Math.abs(Math.sin(age * 13 + fig)) * 0.018 : 0) + hop, tilt: walking ? Math.sin(age * 13 + fig) * 0.07 : 0 };
  }
  function drawFriends(age, end) {
    if (!ready(S.people) || !ready(S.peopleSh) || !ready(S.guitar) || !ready(S.guitarSh)) return false;
    const k = stay(age, end);
    if (k <= 0) return false;
    const [mx, mz] = meet();
    const ws = WALK.map((w) => walker(w, age));
    // the meeting place: a ring drawn on the paper round the guitar, and the routes to it, marching in
    const rr = smooth((age - 1.4) / 0.5) * k;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.globalAlpha = 1; sctx.lineCap = 'round';
    const lw = Math.max(1.6, Math.abs(env.project(mx, 0, mz)[1] - env.project(mx, 0.03, mz)[1]));
    if (rr > 0) {
      const pts = []; for (let i = 0; i <= 40 * rr; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI * 2; pts.push([mx + Math.cos(a) * 0.42, mz + Math.sin(a) * 0.42]); }
      sctx.strokeStyle = 'rgba(14,111,106,0.9)'; sctx.lineWidth = lw * 1.3; sctx.setLineDash([]); floorPath(sctx, pts); sctx.stroke();
    }
    const rt = smooth((age - 1.5) / 0.35) * k;
    if (rt > 0) {
      sctx.strokeStyle = `rgba(14,111,106,${0.9 * rt})`; sctx.lineWidth = lw; sctx.setLineDash([lw * 2.6, lw * 2.4]); sctx.lineDashOffset = -age * lw * 14;
      for (const p of ws) { if (!p.walking) continue; floorPath(sctx, [p.from, p.to]); sctx.stroke(); }
      sctx.setLineDash([]);
    }
    // the guitar, then the friends, far to near
    const g = back((age - 0.2) / 0.45) * k;
    const things = ws.map((p) => ({ z: p.z, draw: () => stand({ im: S.people, sh: S.peopleSh, f: p.fig, cols: PEOPLE.cols, cw: PEOPLE.cw, ch: PEOPLE.ch, ax: PEOPLE.ax[p.fig], ay: PEOPLE.ay, hf: PEOPLE.hf[p.fig], x: p.x, z: p.z, h: p.fig === 1 ? 0.33 : 0.3, lift: p.lift, tilt: p.tilt, flip: p.walking && p.side > 0, sy: k, alpha: 1, shA: 0.3 }) }));
    if (g > 0.01) things.push({ z: mz, draw: () => stand({ im: S.guitar, sh: S.guitarSh, cw: GUITAR.cw, ch: GUITAR.ch, ax: GUITAR.ax, ay: GUITAR.ay, hf: GUITAR.hf, x: mx, z: mz, h: 0.5, sy: g, sx: 0.85 + 0.15 * g, shA: 0.3 }) });
    things.sort((a, b) => a.z - b.z).forEach((t) => t.draw());
    // "Meet at 9?": the message goes up from the first of them, as in the film
    const m = age - 1.4;
    if (m > 0 && m < 1.6) {
      const p = ws[0], [bx, by] = env.project(p.x, 0.48 + p.lift, p.z);
      const u = back(m / 0.3) * (1 - smooth((m - 1.3) / 0.3)) * k;
      if (u > 0.01) {
        const fs = Math.max(11, Math.min(15, W / 95));
        ctx.setTransform(dpr * u, 0, 0, dpr * u, bx * dpr, by * dpr);
        ctx.font = `500 ${fs}px ${getComputedStyle(hero).getPropertyValue('--display') || 'sans-serif'}`;
        const txt = 'Meet at 9?', tw = ctx.measureText(txt).width, bw = tw + fs * 1.3, bh = fs * 2;
        ctx.fillStyle = '#0B6B6B';
        ctx.beginPath(); ctx.roundRect(-bw / 2, -bh - fs * 0.5, bw, bh, fs * 0.35); ctx.moveTo(-fs * 0.4, -fs * 0.5 - 1); ctx.lineTo(0, 0); ctx.lineTo(fs * 0.25, -fs * 0.5 - 1); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, -bh / 2 - fs * 0.5);
      }
    }
    return true;
  }

  // ---------- the shows ----------
  const SCENES = { points: { draw: drawCoins, tail: 4 }, table: { draw: drawTable, tail: 6 }, venues: { draw: drawVenues, tail: 1 }, favourites: { draw: drawFavourites, tail: 1 }, friends: { draw: drawFriends, tail: 1 } };
  let shows = [], freeze = null;
  return {
    start(id, clock) {
      want(id);
      for (const s of shows) if (s.end === Infinity) s.end = clock - s.t0;
      if (SCENES[id]) shows.push({ id, t0: clock, end: Infinity });
    },
    stop(clock) { for (const s of shows) if (s.end === Infinity) s.end = clock - s.t0; },
    debug() { return env && { qk: env.qk, quad: Array.from(env.quad), print: Array.from(env.print), W, H }; },
    freeze(id, age) { freeze = id == null ? null : { id, age }; if (freeze) want(id); },
    // e: { clock, fade, W, H, foot, qk, quad, print, project(x, y, z) -> css px, floorAt(px, py) -> [x, z] }
    frame(e) {
      env = e;
      const list = freeze ? (SCENES[freeze.id] ? [{ id: freeze.id, t0: env.clock - freeze.age, end: Infinity }] : []) : shows;
      if (!list.length || env.fade < 0.001) { show(false); return; }
      sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, shadeC.width, shadeC.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, objC.width, objC.height);
      let any = false;
      for (const s of list) {
        const age = env.clock - s.t0, sc = SCENES[s.id];
        sctx.globalAlpha = 1; ctx.globalAlpha = 1;
        const live = sc.draw(age, s.end, env);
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
