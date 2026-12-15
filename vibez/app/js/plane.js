// VIBEZ · Paper Studio · Book your flight: the plane flies out of the film on to the page.
//
// Adrian, 5 Dec: "yk how the plane goes off screen in the video on the right - if we could either have the plane in
// the website too so it seems like it's also flying off of the video a bit that would be epic". The website's own cut
// of S08 (tools/flight_web/flight.py, a re-render of the film's run) has the plane fly in from the left, cruise with
// its nose past the picture's right edge while the pass is stamped, then fly off to the right, out of the picture,
// where the film's move on to the bed used to be; it ends on the clouds and the stamped pass. (Round two: it holds its
// first frame 0.25 s while the print opens, PLANE_HOLD; and past its end a coda brings the plane back into the film's
// own cruise, which ring.js plays as the print closes, so the print hands back to its tile, the plane in it.)
//
// The page draws the plane wherever it is outside the picture: its tail as it comes in, its nose while it cruises,
// all of it as it flies off across the page. Cells rendered by the film's camera over a frame three times the film's
// (img/props/plane-cells.webp: the plane alone, the film's light and motion blur), one per 60 fps frame of the cut,
// on the cut's own clock (env.film.t, from ring.js), mapped through the open print's picture as the card shader maps
// the video (its 0.985 inset and its slow push-in), and clipped at the picture's edge: inside is the film's plane,
// outside the page's, never two.

import { PLANE } from './plane-data.js';

// the cut holds its first frame this long while the print opens (its rest, the plane cruising, dissolves out first;
// tools/make_cuts.py WEB_CUTS flight: 15 frames): the cells are numbered from the film's first frame after it
export const PLANE_HOLD = 0.25;

export function createPlane(k) {
  const { S, ready, smooth, ctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;

  // the open print's picture: the unit square (u right, v up) on screen (as friends.js)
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

  let lastAge = -1;
  // the cut's frame (60 fps) the plane is on now, or -1 (a held test cue: the cue's age; else only while its film is
  // on: before it the print shows its tile, after it the plane has gone)
  function frameNow(age) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'flight' ? env.film : null;
    zoom = film ? film.zoom : 1;
    if (held) return { i: Math.round((age - PLANE_HOLD) * 60), a: 1 };
    if (!film) return null;
    return { i: Math.floor((film.t - PLANE_HOLD) * 60 + 1e-4), a: smooth((film.mix - 0.85) / 0.13) };   // the frame that has begun at t (rounding ran the page a frame ahead of the film for half of each frame)
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    if (!ready(S.plane) || !env.quad || env.qk < 0.95 || end !== Infinity) return false;
    const fr = frameNow(age);
    if (!fr || fr.a <= 0.01) return false;
    const c = PLANE.cells[fr.i];
    if (!c) return false;
    const key = env.quad.join(',') + '|' + zoom;
    if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
    const [sx, sy, sw, sh, X, Y, s] = c;
    const p0 = film2s(X, Y), p1 = film2s(X + sw * s, Y), p2 = film2s(X, Y + sh * s);
    ctx.save(); outsidePicture(ctx);
    ctx.globalAlpha = fr.a;
    ctx.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, p0[0] * dpr, p0[1] * dpr);
    ctx.drawImage(S.plane, sx, sy, sw, sh, 0, 0, sw, sh);
    ctx.restore();
    return true;
  }
  return { draw };
}
