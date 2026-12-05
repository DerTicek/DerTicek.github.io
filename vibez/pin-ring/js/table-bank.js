// VIBEZ · Paper Studio · Book a table: the film's tables round the open print, the way flight's clouds bank round its.
//
// Adrian, 5 Dec (round two): "add a few more tables around the card (similarly to how the clouds surround the plane
// card) - some in front some on the sides/maybe even back". S10's own table (its floor-length ivory cloth, set for three:
// plates with their teal rim line, brass cutlery, three glasses of rosé standing at their places) stands on the paper
// round the open print: two behind it, further off and softer, one at each side, one in front of its foot (phones:
// two behind it, peeking out at its sides). Sprites rendered from the storyboard's own shot (tools/table_web/
// table_sprites.py: its light, its materials, the ring camera's 17.5 deg) in three turns, so no two tables are the same,
// and five states of the skirt (the film's own shape key).
//
// They come up as the film's table does (r3.py, S09 -> S10): each breaks up through the paper and rises (out of the
// floor: the paper hides what is still under it), its skirt trailing tucked in, flaring out as the top stops and
// dropping back to the floor; a few at a time, from the back. When the print closes they go as the film's do at the end
// of S10: down into the paper, front ones first, the hem lifting as it sinks. When the glasses kiss in the film, the
// rosé light that rings out from them (stagelight.js) catches each table as it passes.
// Placed in the print's half widths from its foot, so the bank keeps its shape on any screen.

import { BANK } from './table-bank-data.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outCubic = (u) => 1 - Math.pow(1 - clamp(u), 3);
const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

// [turn (sheet row), x and z from the print's foot (its half widths), the cloth's top (half widths), when it comes up
//  (s), how out of focus (0 sharp .. 1)]
const DESK = [
  [1, -1.5, -3.0, 0.3, 0.06, 0.6],      // behind it, left, further off
  [2, 1.62, -2.3, 0.3, 0.16, 0.45],     // behind it, right
  [0, -2.0, -0.15, 0.32, 0.3, 0],       // at its left side
  [2, 1.74, -0.75, 0.31, 0.4, 0.15],    // at its right side, a step back (the mascot's corner is below it)
  [1, 0.6, 1.1, 0.32, 0.54, 0],         // in front of its foot (clear of the mascot's corner and the reel's hint)
];
const PHONE = [
  [1, -1.18, -2.4, 0.28, 0.06, 0.55],   // behind it, peeking out at its left
  [2, 1.2, -2.7, 0.28, 0.16, 0.55],     // behind it, peeking out at its right
];   // (the screen's lower left is the page glass's: it waits there)
// the film's rise (r3.py: T_TABLE, the cloth 0.24 s out_cubic; its flare keys), a little slower for the page
const RISE = 0.34, SLOW = 1.3;
function flareAt(t) {   // the skirt's shape key, t s after the table starts to come up
  t /= SLOW;
  if (t < 0) return -0.25;
  if (t < 0.12) return -0.25 + (0.75 + 0.25) * (1 - Math.pow(1 - t / 0.12, 2));          // the skirt keeps going up as the top stops
  if (t < 0.23) return 0.75 - 0.75 * Math.pow((t - 0.12) / 0.11, 2);                     // falls to the floor
  if (t < 0.40) return 0;
  if (t < 0.50) return 0.09 * (1 - Math.pow(1 - (t - 0.40) / 0.10, 2));                  // the hem settles late
  if (t < 0.66) return 0.09 * (1 - ease((t - 0.50) / 0.16));
  return 0;
}
const SINK = 0.46;   // s each table takes to go down into the paper

export function createTableBank(k) {
  const { ctx, sctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;

  // the three sheets, fetched and decoded off the main thread, then uploaded by one invisible draw each, one a frame
  const ROOT = new URL('../img/props/', import.meta.url).href;
  const S = { im: null, blur: null, sh: null, asked: false, warm: new Set() };
  function load() {
    if (S.asked) return;
    S.asked = true;
    const one = (name, key) => fetch(ROOT + name).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => createImageBitmap(b))
      .catch(() => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = ROOT + name; }))
      .then((im) => { S[key] = im; });
    one('table-bank.webp', 'im'); one('table-bank-blur.webp', 'blur'); one('table-bank-sh.webp', 'sh');
  }
  function warm() {
    for (const key of ['im', 'blur', 'sh']) {
      if (S[key] && !S.warm.has(key)) {
        S.warm.add(key);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.004;
        ctx.drawImage(S[key], 0, 0, 1, 1, 0, 0, 1, 1);
        ctx.restore();
        return;
      }
    }
  }

  // everything but the open print (its picture and its ivory edge): for the tables behind it
  function clipBehind(c) {
    if (!env || env.qk < 0.5) return;
    const q = env.quad, cx = (q[0] + q[2] + q[4] + q[6]) / 4, cy = (q[1] + q[3] + q[5] + q[7]) / 4, g = 1.045;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    for (let i = 0; i < 4; i++) { const x = cx + (q[i * 2] - cx) * g, y = cy + (q[i * 2 + 1] - cy) * g; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.closePath();
    c.clip('evenodd');
  }
  // the paper over what is still under it: only what is above the front of the hole the table comes through is seen
  function clipFloor(c, gx, gy, rx, ry) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath();
    c.moveTo(gx - rx - 4000, gy); c.lineTo(gx - rx, gy);
    c.ellipse(gx, gy, rx, ry, 0, Math.PI, 0, true);
    c.lineTo(gx + rx + 4000, gy); c.lineTo(gx + rx + 4000, -4000); c.lineTo(gx - rx - 4000, -4000); c.closePath();
    c.clip();
  }
  // a cell of a sheet (sc: the sheet's scale against the sharp one) stood on the paper: ground point at screen (bx, by)
  function cell(c, im, sc, row, col, bx, by, s, alpha) {
    if (alpha <= 0.003) return;
    c.globalAlpha = alpha;
    c.setTransform(dpr * s, 0, 0, dpr * s, bx * dpr, by * dpr);
    c.drawImage(im, col * BANK.cw * sc, row * BANK.ch * sc, BANK.cw * sc, BANK.ch * sc, -BANK.ax * BANK.cw, -BANK.ay * BANK.ch, BANK.cw, BANK.ch);
  }

  // the rosé light ringing out from the kiss (stagelight.js, table): how much of it is on a screen point now
  function rose(film, x, y) {
    if (!film || !env.print) return 0;
    const tc = film.t - 2.267;
    if (tc <= 0 || tc > 2.5) return 0;
    const [tx, ty, ph, pw] = env.print, Cx = tx - 0.08 * pw, Cy = ty + 0.31 * ph;
    const r = Math.hypot(x - Cx, y - Cy) / H, R = tc * 0.7;
    return Math.exp(-Math.pow((r - R) / (0.05 + R * 0.25), 2)) * Math.exp(-tc / 0.7) * clamp(tc / 0.08);
  }

  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    const film = env.film && env.film.id === 'table' ? env.film : null;
    if (!S.im || !S.blur || !S.sh) { load(); return false; }
    warm();
    if (!env.foot) return false;
    const phone = W < 760, list = phone ? PHONE : DESK;
    const [fx, fz, hw] = env.foot;
    const dz0 = Math.min(...list.map((t) => t[2]));
    let any = false;
    const items = list.map(([row, dx, dz, hh, t0, blur], j) => ({ row, x: fx + dx * hw, z: fz + dz * hw, h: hh * hw, t0, blur, j, dz }))
      .sort((a, b) => a.z - b.z);
    for (const o of items) {
      const t = age - o.t0;
      if (t <= 0) continue;
      // up out of the paper, or (once the print has closed) back down into it: front ones first
      let lift, flare;
      const Dn = BANK.top * o.h * 1.04;                                 // the whole table, its glasses too, below the paper
      if (end === Infinity) {
        const u = t / RISE;
        lift = -Dn * (1 - outCubic(u));
        flare = flareAt(t);
      } else {
        const delay = o.dz > 0.8 ? 0 : o.dz > dz0 + 0.3 ? 0.09 : 0.18;
        const s = clamp((age - end - delay) / SINK), up = clamp((end - o.t0) / RISE);
        if (s >= 1) continue;
        const l0 = -Dn * (1 - outCubic(up));
        lift = l0 + (-Dn - 0.04 - l0) * s * s;                          // the film's sink: in_quad
        flare = (up < 1 ? flareAt(end - o.t0) : 0) * (1 - s) + 0.5 * ease(s / 0.6) * (1 - ease((s - 0.7) / 0.3));
      }
      any = true;
      const [bx, by] = env.project(o.x, lift, o.z), [, ty] = env.project(o.x, lift + o.h, o.z), [gx, gy] = env.project(o.x, 0, o.z);
      const ph = by - ty;
      if (!(ph > 0.5)) continue;
      const s = ph / (BANK.hf * BANK.ch);
      // which skirt: the two cells either side of the flare, the second over the first
      const F = BANK.flare, fi = clamp((flare - F[0]) / (F[1] - F[0]), 0, F.length - 1.0001), c0 = Math.floor(fi), w = fi - c0;
      const up = lift > -1e-4 ? 1 : 0;
      const risen = clamp(1 + lift / Dn);
      const hem = BANK.hem * o.h * (1 + 0.27 * Math.max(0, flare));
      const [ex] = env.project(o.x + hem, 0, o.z), [, ey] = env.project(o.x, 0, o.z - hem);
      const rx = Math.abs(ex - gx), ry = Math.max(1, Math.abs(gy - ey));
      // its shadow on the paper (the silhouette laid back, away from the films' key light) and its contact shadow
      sctx.save();
      if (o.z < fz) clipBehind(sctx);
      sctx.globalAlpha = 0.24 * risen * risen * (1 - 0.5 * o.blur);
      sctx.setTransform(dpr, 0, 0, dpr, gx * dpr, gy * dpr);
      sctx.transform(1, 0, -0.55, 0.3, 0, 0);
      sctx.drawImage(S.sh, c0 * BANK.cw / 2, o.row * BANK.ch / 2, BANK.cw / 2, BANK.ch / 2, -BANK.ax * BANK.cw * s, -BANK.ay * BANK.ch * s, BANK.cw * s, BANK.ch * s);
      sctx.setTransform(dpr, 0, 0, dpr, gx * dpr, gy * dpr); sctx.scale(1, ry / Math.max(rx, 1));
      const gr = sctx.createRadialGradient(0, 0, rx * 0.55, 0, 0, rx * 1.12);
      gr.addColorStop(0, `rgba(40,30,28,${0.3 * risen})`); gr.addColorStop(1, 'rgba(40,30,28,0)');
      sctx.globalAlpha = 1; sctx.fillStyle = gr; sctx.beginPath(); sctx.arc(0, 0, rx * 1.12, 0, 6.2832); sctx.fill();
      sctx.restore();
      // the table: sharp, or (further off) out of focus
      ctx.save();
      if (o.z < fz) clipBehind(ctx);
      if (!up) clipFloor(ctx, gx, gy, rx, ry);
      const b = o.blur;
      if (b < 0.999) { cell(ctx, S.im, 1, o.row, c0, bx, by, s, 1 - b); if (w > 0.004) cell(ctx, S.im, 1, o.row, c0 + 1, bx, by, s, w * (1 - b)); }
      if (b > 0.001) { cell(ctx, S.blur, 0.5, o.row, c0, bx, by, s, b); if (w > 0.004) cell(ctx, S.blur, 0.5, o.row, c0 + 1, bx, by, s, w * b); }
      // the rosé light passing over it as the glasses kiss: a warm wash, a glint on its glasses
      const g = rose(film, gx, by - ph * 0.9);
      if (g > 0.01) {
        const top = by - BANK.ay * BANK.ch * s, wd = BANK.cw * s;
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-atop';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = `rgba(255,196,190,${(0.3 * g).toFixed(3)})`;
        ctx.fillRect(bx - wd / 2, top, wd, BANK.ch * s);
        const gx2 = bx, gy2 = by - ph * 1.28, R = ph * 0.9;            // brightest on its glasses
        const sp = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, R);
        sp.addColorStop(0, `rgba(255,240,236,${(0.55 * g).toFixed(3)})`); sp.addColorStop(1, 'rgba(255,214,208,0)');
        ctx.fillStyle = sp; ctx.fillRect(gx2 - R, gy2 - R, 2 * R, 2 * R);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1; sctx.globalAlpha = 1;
    return any;
  }
  return { draw, load };
}
