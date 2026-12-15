// VIBEZ · Paper Studio · Find new favourites: the tips come from your side, across the page and into the film.
//
// ideas/crossing, "the tips come from your side" (the lead's pick for favourites, 5 Dec): in S11 Ines's postcard slides
// in flat from the left, Theo's is tossed in from the lens side, below the frame, and the avatar stamp thumps in from
// the lens side on "there." The film brings each of them in from just outside its frame, so the page shows them
// before the film does, on paths that run into the film's own entries (the same place, speed and turn): Ines's card
// slides in along the table from beyond the screen's left edge, gathering speed (on desktops out from under a soft
// edge just right of the copy); Theo's is tossed up from below the screen in front of the print, hangs a moment at its
// foot and drops into the film; the stamp is flicked up from below, stops and falls in. A phone shows no page below
// the print, and its help porthole holds the right-hand gutter: there Theo's card and the stamp come in from the left,
// in front of the print's lower part, and dive under its foot into the film's entries. (All of it keeps clear of the
// porthole, which stands above these canvases anyway; on a phone the film's own entry under the foot passes by it.)
//
// Cells rendered by the film's own camera and light (tools/favourites_web/favourites.py, a copy of the film's run R3:
// img/props/favcards-desk-N.webp and -phone-N.webp, js/favcards-data.js), one per 60 fps frame of the cut, on the cut's
// own clock (env.film.t), mapped through the open print's picture as the card shader maps the video (its 0.985 inset
// and its slow push-in). Before its entry in the film each one is drawn whole (it is in front of the print, or off its
// edge: the film has not got it yet); from its entry on, only outside the picture: inside is the film's card, outside
// the page's, never two. (These replace the page's own copies of the two postcards, 4 Dec.)

import { FAV } from './favcards-data.js';

const WHO = ['ines', 'theo', 'stamp'];

export function createFavCards(k) {
  const { smooth, ctx } = k;
  let env = null, dpr = 1, W = 1, H = 1;
  // each layout's sheet comes in pages (2048 x 1024): each decoded off the main thread (createImageBitmap from its
  // file), then uploaded by one invisible draw, one page a frame, before the cards are needed. (One 2048 x 4400 sheet
  // drawn the first time mid-crossing took ~80 ms; warmed whole at the cue's start, 134 + 99 ms.)
  const ROOT = new URL('../img/props/', import.meta.url).href;
  const sheets = {};
  function sheet(lay) {
    if (sheets[lay]) return sheets[lay];
    const pages = sheets[lay] = Array.from({ length: FAV.pages[lay] }, () => ({ im: null, warm: false }));
    pages.forEach((pg, i) => {
      const src = `${ROOT}favcards-${lay}-${i}.webp`;
      if (window.createImageBitmap) {
        fetch(src).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((im) => { pg.im = im; }).catch(() => {});
      } else {
        const im = new Image(); im.decoding = 'async'; im.src = src;
        im.decode().then(() => { pg.im = im; }).catch(() => {});
      }
    });
    return pages;
  }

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

  // The copy stands on the page left of the print (desk): Ines's card never crosses it. Where it slides in at the copy's
  // height, it comes out from under a soft edge just right of the copy's elements (as the friends' city keeps right of
  // the copy), whatever the layout (5 Dec: at 1440x900 its band is clear, at 1280x720 and 1920x1080 it holds the
  // store badges). The copy's boxes are read once per layout (hero px).
  const COPY = '.hero-copy .h1, .hero-copy .lede, .hero-copy .badges, .hero-copy .watch, .hero-label, .reel-row, .idx-buttons';
  let copyKey = '', copyBoxes = [];
  function copyEdge(y0, y1) {
    const key = W + 'x' + H;
    if (key !== copyKey) {
      copyKey = key;
      const hr = k.hero.getBoundingClientRect();
      copyBoxes = [...k.hero.querySelectorAll(COPY)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
        .map((r) => [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top]);
    }
    let x = -1e4;
    for (const [, t, r, b] of copyBoxes) if (b > y0 - 12 && t < y1 + 12) x = Math.max(x, r);
    return x;
  }
  let oc = null, octx = null;
  const FADE = 72;   // css px the soft edge takes

  let lastAge = -1;
  // the cut's frame (60 fps) now, or null (a held test cue: the cue's age; else only while its film is on: before it
  // the print shows its tile, after it the cards are in the film). The video shows the frame that has begun at its
  // time, so the frame is floor(t * 60): with Math.round the page's part ran a frame ahead of the film's for half of
  // every frame (seen at the foot as Theo's card crosses it, 5 Dec)
  const frameAt = (t) => Math.floor(t * 60 + 1e-4);
  function frameNow(age) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'favourites' ? env.film : null;
    zoom = film ? film.zoom : 1;
    if (held) return { i: frameAt(age), a: 1 };
    if (!film) return null;
    return { i: frameAt(film.t), a: smooth((film.mix - 0.85) / 0.13) };
  }
  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    const lay = W < 760 ? 'phone' : 'desk', pages = sheet(lay), set = FAV[lay];
    const cold = pages.find((pg) => pg.im && !pg.warm);
    if (cold) {   // one page a frame: one pixel of it at 1:1, all but invisible
      cold.warm = true;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.004;
      ctx.drawImage(cold.im, 0, 0, 1, 1, 0, 0, 1, 1);
      ctx.restore();
    }
    if (!env.quad || env.qk < 0.95 || end !== Infinity) return false;
    const fr = frameNow(age);
    if (!fr || fr.a <= 0.01) return false;
    const key = env.quad.join(',') + '|' + zoom;
    if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
    let any = false;
    for (const nm of WHO) {
      const c = set[nm] && set[nm][fr.i];
      if (!c) continue;
      const [pg, sx, sy, sw, sh, X, Y, s] = c, im = pages[pg].im;
      if (!im) continue;
      const p0 = film2s(X, Y), p1 = film2s(X + sw * s, Y), p2 = film2s(X, Y + sh * s);
      const T = [(p1[0] - p0[0]) / sw, (p1[1] - p0[1]) / sw, (p2[0] - p0[0]) / sh, (p2[1] - p0[1]) / sh, p0[0], p0[1]];
      // (desk) Ines's card comes out from under the soft edge right of the copy
      let edge = -1e4;
      if (nm === 'ines' && lay === 'desk') {
        const ys = [p0[1], p1[1], p2[1], p1[1] + p2[1] - p0[1]];
        edge = copyEdge(Math.min(...ys), Math.max(...ys)) + 24;
        const xr = Math.max(p0[0], p1[0], p2[0], p1[0] + p2[0] - p0[0]);
        if (xr <= edge) continue;
      }
      ctx.save();
      if (fr.i >= FAV.entry[nm]) outsidePicture(ctx);
      ctx.globalAlpha = fr.a;
      const xl = Math.min(p0[0], p1[0], p2[0], p1[0] + p2[0] - p0[0]);
      if (xl < edge + FADE) {
        // drawn on its own, the part over the edge rubbed out (a ramp FADE wide), then laid on the page
        const xs = [p0[0], p1[0], p2[0], p1[0] + p2[0] - p0[0]], ys = [p0[1], p1[1], p2[1], p1[1] + p2[1] - p0[1]];
        const bx = Math.floor(Math.max(Math.min(...xs), edge)), by = Math.floor(Math.min(...ys));
        const bw = Math.ceil(Math.max(...xs)) - bx + 1, bh = Math.ceil(Math.max(...ys)) - by + 1;
        const cw = Math.max(1, Math.ceil(bw * dpr)), ch = Math.max(1, Math.ceil(bh * dpr));
        if (!oc) { oc = document.createElement('canvas'); octx = oc.getContext('2d'); }
        if (oc.width < cw || oc.height < ch) { oc.width = Math.max(oc.width, cw); oc.height = Math.max(oc.height, ch); }
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalCompositeOperation = 'source-over'; octx.clearRect(0, 0, cw, ch);
        octx.setTransform(T[0] * dpr, T[1] * dpr, T[2] * dpr, T[3] * dpr, (T[4] - bx) * dpr, (T[5] - by) * dpr);
        octx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
        octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalCompositeOperation = 'destination-out';
        const g = octx.createLinearGradient((edge - bx) * dpr, 0, (edge + FADE - bx) * dpr, 0);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        octx.fillStyle = g; octx.fillRect(0, 0, cw, ch);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(oc, 0, 0, cw, ch, bx * dpr, by * dpr, cw, ch);
      } else {
        ctx.setTransform(T[0] * dpr, T[1] * dpr, T[2] * dpr, T[3] * dpr, T[4] * dpr, T[5] * dpr);
        ctx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
      }
      ctx.restore();
      any = true;
    }
    return any;
  }
  return { draw, load: () => sheet(k.W() < 760 ? 'phone' : 'desk') };   // (props.js loads them with the map's sheets)
}
