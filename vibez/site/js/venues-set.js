// VIBEZ · Paper Studio · Reserve in real time: the film's set crosses the picture's edge on to the page.
//
// Adrian, 5 Dec: "make the teal ribbon appear with animation not just appear and also let the video play for a bit
// longer so we see how the ribbon opens and the pov goes into the open door and make the website effect tailored for
// this too so it's epic". The website's own cut of S12 (tools/venues_web/venues.py) opens with the rope pointing out
// past the picture's left edge; it swings in across the runner on to the right post. "In real time" it swings open
// again past the left edge, the doors open and the camera rushes up the runner and in through the door.
//
// The page draws what of the set is outside the picture, as the film's camera sees it: the rope's free end and brass
// clasp resting out on the page while the print fades in from its tile (the cut holds its first frame 0.25 s), then
// swinging in across the edge (0.25 - 0.37 s); the rope swinging open out past the left edge (from 2.73 s); then, as
// the camera rushes in (2.9 - 3.17 s), the posts sliding out past the sides, the arch's plaster, the clock and the
// door leaves growing out past every edge, so the page itself goes in through the door, into the page's warm flood
// (stagelight.js) that is already there beyond it. On the film's last frames its warm veil comes over everything
// (the picture goes all warm); the strips fade with it, so the page is all warm where the film is.
//
// Cells rendered by the film's camera over a frame 9.4 times the film's (img/props/venues-rope.webp, venues-set-N.webp:
// the set alone, the film's light and motion blur, no runner and no warm room: the page's carpet and its warm are
// those), one per 60 fps frame of the cut, in strips round the picture; drawn on the cut's own clock (env.film.t,
// from ring.js), mapped through the open print's picture as the card shader maps the video (its 0.985 inset and its
// slow push-in) and clipped at the picture's edge: inside is the film, outside the page, never two copies.

import { VSET } from './venues-set-data.js';

export function createVenuesSet(k) {
  const { load, ready, ctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;

  // the open print's picture: the unit square (u right, v up) on screen (as friends.js, plane.js)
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
  // the cut's frame (60 fps) now, or null (a held test cue: the cue's age; else only while its film is on)
  function frameNow(age) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'venues' ? env.film : null;
    zoom = film ? film.zoom : 1;
    if (held) return { i: Math.round(age * 60), a: 1 };
    if (!film) return null;
    return { i: Math.floor(film.t * 60 + 1e-4), a: film.mix };   // as the picture fades in from the tile, so does the page's
  }
  // the film's warm veil on its last frames (venues.py: none on film frame 1401, half on 1402, all on 1403)
  const veil = (i) => Math.min(1, Math.max(0, (i - VSET.hold - 172) / 4));
  // the sheets: the rope's swing in (small) loads with the posts, the rush in (five sheets) only once the cue is on.
  // A sheet's first draw uploads it to the GPU (one big sheet cost a 50 ms frame as the camera began to rush in), so
  // each is drawn once, full size and all but transparent (the canvas is cleared every frame), as soon as it has
  // loaded: the rope's at once, the rush's one at a time while the film is quiet (the carpet, the flashbulbs).
  const sheets = VSET.sheets.map(() => null), warm = VSET.sheets.map(() => false);
  let since = 0;
  function want(cue) {
    if (!sheets[0]) sheets[0] = load(VSET.sheets[0]);
    if (cue) for (let s = 1; s < sheets.length; s++) if (!sheets[s]) sheets[s] = load(VSET.sheets[s]);
  }
  function prewarm(t) {   // t: the cut's time now (-1: no film yet)
    since++;
    for (let s = 0; s < sheets.length; s++) {
      if (warm[s] || !ready(sheets[s])) continue;
      if (s > 0 && ((t >= 0 && t < 0.6) || since < 6)) return;   // not while the rope swings in; six frames apart
      warm[s] = true; since = 0;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.004;
      ctx.drawImage(sheets[s], 0, 0);
      ctx.restore();
      return;
    }
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    want(true);
    const fr = env.quad && env.qk >= 0.95 && end === Infinity ? frameNow(age) : null;
    prewarm(fr ? fr.i / 60 : -1);
    if (!fr) return false;
    const strips = VSET.cells[fr.i];
    const a = fr.a * (1 - veil(fr.i));
    if (!strips || a <= 0.01) return false;
    const key = env.quad.join(',') + '|' + zoom;
    if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
    ctx.save(); outsidePicture(ctx);
    ctx.globalAlpha = a;
    let any = false;
    for (const [s, sx, sy, sw, sh, X, Y, kk] of strips) {
      const im = sheets[s];
      if (!ready(im)) continue;
      const p0 = film2s(X, Y), p1 = film2s(X + sw * kk, Y), p2 = film2s(X, Y + sh * kk);
      ctx.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, p0[0] * dpr, p0[1] * dpr);
      ctx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      any = true;
    }
    ctx.restore();
    return any;
  }
  return { draw, want };
}
