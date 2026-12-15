// VIBEZ · Paper Studio · Earn points and cashback: the coins that land in the film fall down the page first.
//
// The page's rain is the film's rain: the rose-gold coins fall past the print at every depth (props.js drawCoins).
// Four of them, and the brass pound, are the film's own: the website's cut of S19 (tools/points_web/points.py, a
// re-render of the film's run) starts on the stacks a moment earlier and has its four coins fall out of the page's sky
// above-left of the picture instead of lobbing over from S18's photos; each swoops in through the picture's left
// edge, below the headline, and lands on its stack at the film's own moment, with the film's rattle. The pound drops
// from the sky right of the pin, in through the picture's top edge, into the jar on "cashback".
//
// The page draws them wherever they are outside the picture: cells rendered by the film's camera over a frame four
// times the film's (img/coins/points-cells.webp: the coins alone, the film's light and motion blur), one per 60 fps
// frame of the cut, on the cut's own clock (env.film.t, from ring.js), mapped through the open print's picture as the
// card shader maps the video (its 0.985 inset and its slow push-in), and clipped at the picture's edge: inside is the
// film's coin, outside the page's, never two. Each casts a soft shadow on the paper as the rain's middle coins do.

import { POINTS } from './points-data.js';

export function createPoints(k) {
  const { smooth, ctx, sctx, root } = k;
  let env = null, dpr = 1, W = 1, H = 1;

  // the open print's picture: the unit square (u right, v up) on screen (as plane.js)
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
  let zoom = 1;
  const film2s = (X, Y) => uv2s(0.5 + (X / 1080 - 0.5) * zoom / 0.985, 0.5 + (0.5 - Y / 1920) * zoom / 0.985);
  function outsidePicture(c) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(...Hm.bl); c.lineTo(...Hm.br); c.lineTo(...Hm.tr); c.lineTo(...Hm.tl); c.closePath();
    c.clip('evenodd');
  }
  // draw sheet rect (sx, sy, sw, sh) over the film px rect from (X, Y), fw x fh film px, offset (ox, oy) css px
  function blit(c, im, sx, sy, sw, sh, X, Y, fw, fh, ox = 0, oy = 0) {
    const p0 = film2s(X, Y), p1 = film2s(X + fw, Y), p2 = film2s(X, Y + fh);
    c.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, (p0[0] + ox) * dpr, (p0[1] + oy) * dpr);
    c.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
  }

  // the two sheets, decoded off the main thread into ImageBitmaps (fetched as blobs: an <img> is decoded on the main
  // thread at its first draw, or by createImageBitmap, 60-75 ms for the cells), then drawn once on to the canvases so
  // their textures are up before the first cell. props.js asks for them with the rain's sheets.
  let bm = null, bmSh = null, asked = false;
  function load() {
    if (asked) return;
    asked = true;
    const urls = ['coins/points-cells.webp', 'coins/points-shadow.webp'].map((u) => root + u);
    const viaImg = () => Promise.all(urls.map((u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; })));
    const viaBlob = () => Promise.all(urls.map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }).then((b) => createImageBitmap(b))));
    (window.createImageBitmap ? viaBlob().catch(viaImg) : viaImg()).then(([a, b]) => {
      bm = a; bmSh = b;
      for (const [c, im] of [[ctx, a], [sctx, b]]) {
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.01; c.drawImage(im, 0, 0, 1, 1, 0, 0, 1, 1); c.restore();
      }
    }).catch(() => {});
  }

  let lastAge = -1;
  // the cut's frame (60 fps) now, or null (a held test cue: the cue's age; else only while its film is on: before it
  // the print shows its tile, after it every coin has landed)
  function frameNow(age) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'points' ? env.film : null;
    zoom = film ? film.zoom : 1;
    if (held) return { i: Math.round(age * 60), a: 1 };
    if (!film) return null;
    return { i: Math.floor(film.t * 60 + 1e-4), a: smooth((film.mix - 0.85) / 0.13) };   // the frame that has begun at t
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    load();
    if (!bm || !bmSh || !env.quad || env.qk < 0.95 || end !== Infinity) return false;
    const fr = frameNow(age);
    if (!fr || fr.a <= 0.01) return false;
    const list = POINTS.cells[fr.i];
    if (!list) return false;
    const key = env.quad.join(',') + '|' + zoom;
    if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
    const unit = Math.hypot(...[0, 1].map((j) => film2s(1080, 0)[j] - film2s(0, 0)[j])) / 1080;   // css px per film px
    const P = POINTS.pad;
    // the shadows on the paper: down and to the right, as the rain's middle coins cast theirs
    sctx.save(); outsidePicture(sctx);
    sctx.globalAlpha = 0.22 * fr.a;
    for (const [, , w, h, X, Y, s, u, v, sw, sh] of list) {
      const off = 230 * 0.5 * unit;
      blit(sctx, bmSh, u, v, sw, sh, X - 2 * P * s, Y - 2 * P * s, sw * 2 * s, sh * 2 * s, off * 0.6, off);
    }
    sctx.restore();
    ctx.save(); outsidePicture(ctx);
    ctx.globalAlpha = fr.a;
    for (const [x, y, w, h, X, Y, s] of list) blit(ctx, bm, x, y, w, h, X, Y, w * s, h * s);
    ctx.restore();
    return true;
  }
  return { draw, load };
}
