// VIBEZ · Paper Studio · And your stay: the flight's clouds come in from the page and are the pillows; then the room
// key comes in through the sun.
//
// Adrian, 5 Dec: "And your stay is cool but it needs something extra it's too subtle compared to others". The website's
// own cut of S09 (tools/stay_web/stay.py, a re-render of the film's run R2) starts on bare paper. Two of the flight's
// plaster clouds sail in from outside the picture, big and near, shrinking as they come down to the headboard, and
// relax into its pillows exactly as the film's do (the film's own melt), while the bed rises under them; then the teal
// room key comes in from the page on the window's side, a long arc with one lazy half-turn (its plain back first, the
// printed face coming round), and lands on the pillows with the film's own fall and spring back. It ends on the S09
// still (the film's frame: loop, poster and tile are the film's).
//
// The page draws the clouds and the key wherever they are outside the picture, from cells the film's camera rendered
// (img/props/stay-cells.webp: each one alone, the film's light and motion blur), one per 60 fps frame of the cut, on
// the cut's own clock (env.film.t), mapped through the open print's picture as the card shader maps the video and
// clipped at its edge, as plane.js does: inside is the film's, outside the page's, never two. Desktops see the left
// cloud and the key come down from above the page; phones, where the headline stands above the print, see them come
// in from the left edge (stay-cells-phone.webp, rendered for it: the two versions are one curve from just outside the
// picture on, so the cut is the same). If the print closes while they are still out on the page, they drift out and
// dissolve. shadow() gives the stage light (stagelight.js) the left cloud's and the key's shadows on the paper, which it
// shows only where the window's sun falls.

import { STAY } from './stay-data.js';
import { unpack } from './unpack.js';

const ORDER = ['pillow1', 'pillow0', 'keycard'];   // drawn far to near (the key is the nearest when it comes)
// the sun their shadows fall by, its direction of travel in the ring's world: high (45 deg), from behind you and a
// little to the right, so a thing passing down the left of the print shades the near end of the window's patch
// beside its foot (tried along the patch: the shadows fell off the screen's foot, or behind the print)
const SUN = (() => { const e = 45 * Math.PI / 180, c = Math.cos(e); return [-0.2 * c, -Math.sin(e), -0.98 * c]; })();
// how much of a box (film px: middle x, y, width, height) is outside the picture (its shadow goes as it goes in)
const outside = (X, Y, w, h) => {
  const ix = Math.max(0, Math.min(X + w / 2, 1080) - Math.max(X - w / 2, 0)), iy = Math.max(0, Math.min(Y + h / 2, 1920) - Math.max(Y - h / 2, 0));
  return 1 - ix * iy / Math.max(1, w * h);
};

// the open print's picture: the unit square (u right, v up) on screen (as friends.js and plane.js)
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
const mapper = (Hm, zoom) => {
  const [a, b, c, d, e, f, g, h] = Hm.m;
  return (X, Y) => {
    const u = 0.5 + (X / 1080 - 0.5) * zoom / 0.985, v = 0.5 + (0.5 - Y / 1920) * zoom / 0.985, w = g * u + h * v + 1;
    return [(a * u + b * v + c) / w, (d * u + e * v + f) / w];
  };
};

export function createStay(k) {
  const { S, load, ready, smooth, clamp, ctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;
  const variant = () => (k.W() < 760 ? 'phone' : 'desk');
  // the sheet, decoded into a bitmap as soon as it has loaded and drawn once off the canvas, so the first frame that
  // shows it does not stall on decoding and uploading 2048 x 3590 px (it loads while flight plays: props.js)
  const bm = {};
  const sheet = (v) => {
    const key = v === 'phone' ? 'stayP' : 'stayD';
    if (!S[key]) {
      const im = S[key] = load('props/' + STAY.sheets[v]);
      const warm = () => unpack(im.src).catch(() => (window.createImageBitmap ? createImageBitmap(im) : im)).then((b) => {
        bm[key] = b; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.01; ctx.drawImage(b, 0, 0, 1, 1, -8, -8, 1, 1); ctx.restore();
      }).catch(() => {});
      if (im.complete && im.naturalWidth) warm(); else im.addEventListener('load', warm, { once: true });
    }
    return bm[key] || S[key];
  };

  let quadKey = '', Hm = null, film2s = null;
  function setQuad(quad, zoom) {
    const key = quad.join(',') + '|' + zoom;
    if (key !== quadKey) { Hm = homography(quad); film2s = mapper(Hm, zoom); quadKey = key; }
  }
  function clipOutside(c, h) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(...h.bl); c.lineTo(...h.br); c.lineTo(...h.tr); c.lineTo(...h.tl); c.closePath();
    c.clip('evenodd');
  }
  // one cell, through a mapping, at alpha a; grow about its middle by g and move it by (dx, dy) css px (the exit)
  function cell(im, c, map, a, g = 1, dx = 0, dy = 0) {
    const [sx, sy, sw, sh, X, Y, s] = c;
    let p0 = map(X, Y), p1 = map(X + sw * s, Y), p2 = map(X, Y + sh * s);
    if (g !== 1 || dx || dy) {
      const m = map(X + sw * s / 2, Y + sh * s / 2), gr = (p) => [m[0] + (p[0] - m[0]) * g + dx, m[1] + (p[1] - m[1]) * g + dy];
      p0 = gr(p0); p1 = gr(p1); p2 = gr(p2);
    }
    ctx.globalAlpha = a;
    ctx.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, p0[0] * dpr, p0[1] * dpr);
    ctx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
  }

  let lastAge = -1, gone = null;
  // the cut's time now (s) and how much the page shows it, or null: a held test cue (no film) uses the cue's age;
  // else only while its film is on (before it the print shows its tile, after it they are all inside)
  function timeNow(age, end) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'stay' ? env.film : null;
    if (film && end === Infinity) return { t: film.t, zoom: film.zoom, a: smooth((film.mix - 0.85) / 0.13) };
    if (held && end === Infinity) return { t: age, zoom: 1.05, a: 1 };
    return null;
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    const v = variant(), im = sheet(v);
    if (!(im instanceof Image ? ready(im) : im)) return age < 4;
    const cells = STAY[v];
    const now = env.quad && env.qk >= 0.95 ? timeNow(age, end) : null;
    if (now && now.a > 0.01) {
      const i = Math.floor(now.t * STAY.fps + 1e-4);   // the frame that has begun at t (rounding ran the page a frame ahead of the film for half of each frame)
      setQuad(env.quad, now.zoom);
      const list = ORDER.filter((nm) => cells[nm][i]);
      if (list.length) {
        ctx.save(); clipOutside(ctx, Hm);
        for (const nm of list) cell(im, cells[nm][i], film2s, now.a);
        ctx.restore();
        gone = { i, Hm, map: film2s, at: env.clock, list, v };   // where they were, for the exit
      } else gone = null;
      return true;
    }
    // the print closed (or turned away) while some of them were still out on the page: they drift on out, away from the
    // picture, swell a little and dissolve (0.7 s), as flight's clouds part
    if (gone && gone.v === v) {
      const g = (env.clock - gone.at) / 0.7;
      if (g >= 1) { gone = null; return false; }
      const e = smooth(g), [mx, my] = gone.map(540, 960);
      ctx.save(); clipOutside(ctx, gone.Hm);
      for (const nm of gone.list) {
        const c = cells[nm][gone.i], [cx, cy] = gone.map(c[4] + c[2] * c[6] / 2, c[5] + c[3] * c[6] / 2);
        const dx = cx - mx, dy = cy - my, L = Math.hypot(dx, dy) || 1;
        cell(im, c, gone.map, 1 - e, 1 + 0.12 * e, dx / L * 46 * e, dy / L * 46 * e - 18 * e);
      }
      ctx.restore();
      return true;
    }
    return age < 4 && end === Infinity;
  }

  // ---------- their shadows on the paper (for the stage light) ----------
  // The cells are drawn in the picture's own plane (through its quad), so that is where the page sees them: a point
  // of the film frame is that point of the print's picture carried on past its edges, standing on the paper at the
  // print's foot. The shadow is laid on the paper along the sun (SUN); the key's as its card (narrow as it turns
  // edge-on), the cloud's soft; each comes as its thing comes on to the screen and goes as it goes into the picture.
  function shadow(e) {
    const film = e.film && e.film.id === 'stay' ? e.film : null;
    if (!film || !(e.qk >= 0.95) || !e.project) return null;
    const i = Math.floor(film.t * STAY.fps + 1e-4), tr = STAY.track[variant()];
    const kt = tr.keycard[i], ct = tr.pillow0[i];
    if (!kt && !ct) return null;
    const [fx, fz, , fs] = e.foot;
    setQuad(e.quad, film.zoom);
    const vw = k.W(), vh = k.H();
    const seen = (X, Y, w, h) => {   // how much of it is on the screen
      const a = film2s(X - w / 2, Y - h / 2), b = film2s(X + w / 2, Y + h / 2);
      const ix = Math.max(0, Math.min(b[0], vw) - Math.max(a[0], 0)), iy = Math.max(0, Math.min(b[1], vh) - Math.max(a[1], 0));
      return ix * iy / Math.max(1, (b[0] - a[0]) * (b[1] - a[1]));
    };
    const pw = 0.856 * fs, ph = 1.556 * fs, base = 0.022 * fs;   // the picture in the ring's world (the print less its border)
    const inPlane = (X, Y) => [fx + (X / 1080 - 0.5) * pw, base + (1 - Y / 1920) * ph];
    const toFloor = (x, y) => { const t = y / -SUN[1]; return e.project(x + SUN[0] * t, 0, fz + SUN[2] * t); };
    const out = { key: [0, 0, 0, 0, 0, 0, 0, 0], kk: [0, 1], cloud: [0, 0, 1, 0] };
    if (kt) {
      const [X, Y, w, h, , , spin] = kt, [x, y] = inPlane(X, Y);
      const hw = w / 1080 * pw / 2 * Math.max(0.08, Math.abs(Math.cos(spin * Math.PI / 180))), hh = h / 1920 * ph / 2;
      [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([dx, dy], j) => {
        const [sx, sy] = toFloor(x + dx, Math.max(0.01, y + dy));
        out.key[j * 2] = sx; out.key[j * 2 + 1] = sy;
      });
      const lift = clamp(y / ph);   // higher above the paper: softer and lighter
      out.kk = [(0.9 - 0.25 * lift) * smooth(outside(X, Y, w, h) * 1.4) * smooth(seen(X, Y, w, h) * 1.6), 1.5 + 4 * lift];
    }
    if (ct) {
      const [X, Y, w, h] = ct, [x, y] = inPlane(X, Y), t = y / -SUN[1];
      out.cloud = [x + SUN[0] * t, fz + SUN[2] * t, w / 1080 * pw * 0.55, (0.62 - 0.2 * clamp(y / ph)) * smooth(outside(X, Y, w, h) * 1.4) * smooth(seen(X, Y, w, h) * 1.6)];
    }
    window.__stayShadow = out;   // (tests: the shadows now)
    return out;
  }
  return { draw, shadow, load: () => sheet(variant()) };
}
