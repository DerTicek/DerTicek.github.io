// VIBEZ · Paper Studio · Book a table: the three glasses of rosé come down out of the page's air into the picture.
//
// Adrian, 5 Dec: "pls dont make it bout the balloons let's ditch those and rather focus on the other theme" (the line's
// first half: "Book a table, catch up with friends"). The website's own cut of S10 (tools/table_web/table.py, a re-render
// of the film's run without its balloon) has the places set as in the film, and then the three glasses come down to the
// table one after another, each from its own side, as three friends arrive: the left one falls past the print's left
// and comes in through its left edge, the right one past its right and in through its right edge, the back one from
// above, in through the top edge right of the pin. Each glides down on a long curve and is set straight down on its
// place, the wine leaning as it brakes; then the film's toast (the glasses lift, lean in and kiss over the card).
//
// The page draws each glass wherever it is outside the picture: cells rendered by the film's camera over a frame three
// times the film's (img/props/table-glass.webp, its light, its motion blur), one per 60 fps frame of the cut, on the
// cut's own clock (env.film.t), mapped through the open print's picture as the card shader maps the video (its 0.985
// inset and its slow push-in), and clipped at the picture's edge: inside is the film's glass, outside the page's, never
// two (as plane.js). A glass is see-through: each cell has a second layer, the rosé's tint (-tint.webp), multiplied into
// the page behind it on the shade canvas, so the paper shows through the glass tinted by the wine (tools/table_web/
// pack.py). They come out of the air below the masthead (phones: below the headline). If the print closes while one is
// still on the page, it goes on falling and fades.
//
// Round two (5 Dec, evening): the page's own glass. A fourth glass of the film's, held by a guest on our side of the
// table, nearer to us than the picture, rises in at the picture's lower left, waits, lifts with the film's three and
// kisses theirs on the film's clink; it is drawn whole over the video (see "the page's own glass" below). The film's
// tables round the print are table-bank.js.

import { GLASS } from './table-data.js';
import { PG } from './table-pg-data.js';

export function createTable(k) {
  const { smooth, ctx, sctx, hero } = k;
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
  const uv2s = (M, u, v) => { const [a, b, c, d, e, f, g, h] = M.m, w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
  let zoom = 1;
  const film2s = (M, X, Y) => uv2s(M, 0.5 + (X / 1080 - 0.5) * zoom / 0.985, 0.5 + (0.5 - Y / 1920) * zoom / 0.985);
  function outsidePicture(c, M) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.beginPath(); c.rect(-10, -10, W + 20, H + 20);
    c.moveTo(...M.bl); c.lineTo(...M.br); c.lineTo(...M.tr); c.lineTo(...M.tl); c.closePath();
    c.clip('evenodd');
  }

  // where the page's air begins (css px from the hero's top): under the masthead, or on phones under the headline
  let airAt = 0, airT = -1;
  function air(now) {
    if (now - airT < 0.5 && airT >= 0) return airAt;
    airT = now;
    const hr = hero.getBoundingClientRect();
    const el = W < 760 ? hero.querySelector('.h1') : document.querySelector('.mast');
    const r = el && el.getBoundingClientRect();
    airAt = r ? r.bottom - hr.top - (W < 760 ? 6 : 28) : 0;
    return airAt;
  }
  const BAND = () => (W < 760 ? 34 : 64);   // css px over which a glass comes out of the air

  // one glass's cell (film frame i of glass g) on screen, through picture M
  function quad(M, c) {
    const [sx, sy, sw, sh, X, Y, s] = c;
    const p0 = film2s(M, X, Y), p1 = film2s(M, X + sw * s, Y), p2 = film2s(M, X, Y + sh * s);
    return { sx, sy, sw, sh, p0, p1, p2, top: p0[1] + (p2[1] - p0[1]) * 0.3 };
  }
  function put(q, a, dy = 0) {
    const t = [(q.p1[0] - q.p0[0]) / q.sw * dpr, (q.p1[1] - q.p0[1]) / q.sw * dpr, (q.p2[0] - q.p0[0]) / q.sh * dpr, (q.p2[1] - q.p0[1]) / q.sh * dpr, q.p0[0] * dpr, (q.p0[1] + dy) * dpr];
    // the rosé's tint, multiplied into the page behind the glass
    sctx.globalAlpha = a; sctx.globalCompositeOperation = 'multiply';
    sctx.setTransform(...t);
    sctx.drawImage(B.tint, q.sx, q.sy, q.sw, q.sh, 0, 0, q.sw, q.sh);
    sctx.globalCompositeOperation = 'source-over';
    // the glass's own light: its rims, the wine
    ctx.globalAlpha = a;
    ctx.setTransform(...t);
    ctx.drawImage(B.glass, q.sx, q.sy, q.sw, q.sh, 0, 0, q.sw, q.sh);
  }

  let lastAge = -1;
  // the cut's frame (60 fps) now, or null (a held test cue: the cue's age; else only while its film is on)
  function frameNow(age) {
    const held = Math.abs(age - lastAge) < 1e-6;
    lastAge = age;
    const film = env.film && env.film.id === 'table' ? env.film : null;
    zoom = film ? film.zoom : 1;
    if (held) return { i: Math.round(age * 60), a: 1 };
    if (!film) return null;
    return { i: Math.floor(film.t * 60 + 1e-4), a: smooth((film.mix - 0.85) / 0.13) };   // the frame that has begun at t
  }

  // the sheets (img/props/table-glass.webp, -tint.webp), fetched and decoded off the main thread (createImageBitmap
  // of the file) when props.js loads its sheets: a sheet decoded on its first draw holds the page up for a few frames
  const ROOT = new URL('../img/props/', import.meta.url).href;
  const B = { glass: null, tint: null, asked: false };
  function load() {
    if (B.asked) return;
    B.asked = true;
    const one = (name) => fetch(ROOT + name).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => createImageBitmap(b))
      .catch(() => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = ROOT + name; }));
    one('table-glass.webp').then((g) => { B.glass = g; });
    one('table-glass-tint.webp').then((t) => { B.tint = t; });
    for (let i = 0; i < PG.pages; i++) {   // the page's own glass, in pages
      one(`table-pg-${i}.webp`).then((im) => { P.pages[i] = im; });
      one(`table-pg-tint-${i}.webp`).then((im) => { P.tints[i] = im; });
    }
  }

  // what was last drawn of each glass, so that it can go on falling if the print closes under it
  let last = null;
  function falls(age, end, fr) {
    if (!B.glass || !B.tint) return false;
    const y0 = air(performance.now() / 1000), band = BAND();
    if (end !== Infinity) {
      // the film has closed: a glass still on the page falls on, out of the air, and fades (0.35 s)
      if (!last || !last.list.length) return false;
      const u = (age - end) / 0.35;
      if (u >= 1) { last = null; return false; }
      ctx.save(); sctx.save(); outsidePicture(ctx, last.M); outsidePicture(sctx, last.M);
      for (const g of last.list) put(g.q, g.a * (1 - smooth(u)), g.v * (age - end) + 0.5 * 900 * (age - end) ** 2);
      ctx.restore(); sctx.restore();
      ctx.globalAlpha = 1; sctx.globalAlpha = 1;
      return true;
    }
    if (!fr) { last = null; return false; }
    const list = [];
    for (const g of [0, 2, 1]) {
      const cells = GLASS.cells[g], c = cells && cells[fr.i];
      if (!c) continue;
      const q = quad(Hm, c);
      const a = fr.a * smooth((q.top - y0) / band);
      if (a <= 0.004) continue;
      // its speed down the screen (css px/s), from the cell a frame before (for the fall on after a close)
      const cp = cells[fr.i - 1];
      const v = cp ? (q.p0[1] - quad(Hm, cp).p0[1]) * 60 : 0;
      list.push({ q, a, v: Math.max(0, v) });
    }
    if (!list.length) { last = null; return false; }
    ctx.save(); sctx.save(); outsidePicture(ctx, Hm); outsidePicture(sctx, Hm);
    for (const g of list) put(g.q, g.a);
    ctx.restore(); sctx.restore();
    ctx.globalAlpha = 1; sctx.globalAlpha = 1;
    last = { M: Hm, list };
    return true;
  }

  // ---------- the page's own glass (round two) ----------
  // Adrian, 5 Dec evening: "add another glass/es that's not in the video but in the website but in front of the card and
  // they cheerse the same glasses in the video". A fourth glass of the film's, held by a guest on our side of the table,
  // nearer to us than the picture (tools/table_web/table.py: rendered alone by the film's camera, its light, its rosé).
  // It rises in from below at the picture's lower left and waits there, low, while the film's glasses come down and are
  // set; it lifts with theirs, leans in, and on the film's kiss its rim meets theirs where they kiss over the card (the
  // same camera, mapped through the same picture: it lines up on any screen); it gives, recoils and wobbles, its wine
  // sloshing; it holds the toast; when the print closes it is lowered away, down past the picture's lower left. It is
  // in front of the print, so it is drawn whole, over the video, never clipped; its tint multiplies the page and the
  // picture behind it. If the print closes before the toast it drops away and fades instead.
  const P = { pages: [], tints: [], warm: new Set() };
  const pgReady = () => P.pages.length === PG.pages && P.tints.length === PG.pages && P.pages.every(Boolean) && P.tints.every(Boolean);
  function pgWarm() {   // one page a frame, drawn whole at 1:1 and all but invisible: its upload, before it is needed
    for (const im of P.pages.concat(P.tints)) {   // (a 1 px draw left most of a page to upload on its first real draw)
      if (im && !P.warm.has(im)) {
        P.warm.add(im);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.004;
        ctx.drawImage(im, 0, 0);
        ctx.restore();
        return;
      }
    }
  }
  function pgPut(M, c, a, dy = 0) {
    const [pg, sx, sy, sw, sh, X, Y, s] = c;
    const p0 = film2s(M, X, Y), p1 = film2s(M, X + sw * s, Y), p2 = film2s(M, X, Y + sh * s);
    const t = [(p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, p0[0] * dpr, (p0[1] + dy) * dpr];
    sctx.globalAlpha = a; sctx.globalCompositeOperation = 'multiply';
    sctx.setTransform(...t);
    sctx.drawImage(P.tints[pg], sx, sy, sw, sh, 0, 0, sw, sh);
    sctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a;
    ctx.setTransform(...t);
    ctx.drawImage(P.pages[pg], sx, sy, sw, sh, 0, 0, sw, sh);
  }
  // the clink, where the rims meet: a small bright glint on them (the stage light's rosé ring rings out under it)
  function pgClink(M, i) {
    const tau = (i - PG.kiss) / 60;
    if (tau < 0 || tau > 0.35) return;
    const g = Math.exp(-tau / 0.1) * Math.min(1, tau / 0.017 + 0.35);
    const [x, y] = film2s(M, PG.kissPx[0], PG.kissPx[1]);
    const ph = Math.hypot(...[0, 1].map((j) => film2s(M, 0, 1920)[j] - film2s(M, 0, 0)[j]));
    const R = ph * 0.05, L = ph * 0.11;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(255,246,242,${(0.9 * g).toFixed(3)})`); gr.addColorStop(0.35, `rgba(255,214,206,${(0.35 * g).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,200,190,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
    for (const [dx, dy, l] of [[1, 0, L], [0, 1, L * 0.7], [0.7, 0.7, L * 0.35], [0.7, -0.7, L * 0.35]]) {
      const lg = ctx.createLinearGradient(x - dx * l, y - dy * l, x + dx * l, y + dy * l);
      lg.addColorStop(0, 'rgba(255,240,236,0)'); lg.addColorStop(0.5, `rgba(255,246,242,${(0.8 * g).toFixed(3)})`); lg.addColorStop(1, 'rgba(255,240,236,0)');
      ctx.strokeStyle = lg; ctx.lineWidth = Math.max(1, ph * 0.004); ctx.beginPath(); ctx.moveTo(x - dx * l, y - dy * l); ctx.lineTo(x + dx * l, y + dy * l); ctx.stroke();
    }
    ctx.restore();
  }
  let pgLast = null;   // { M, i, a }: the picture and the frame it was last drawn on
  function page(age, end, fr) {
    if (!pgReady()) return false;
    if (end === Infinity) {
      if (!fr) { pgLast = null; return false; }
      const i = Math.min(fr.i, PG.hold), c = PG.cells[i];
      if (!c) { pgLast = null; return false; }
      pgPut(Hm, c, fr.a);
      pgClink(Hm, i);
      ctx.globalAlpha = 1; sctx.globalAlpha = 1;
      pgLast = { M: Hm, i, a: fr.a };
      return true;
    }
    // the print has closed: lowered away (from the toast held), or (closed before it) it drops away and fades
    // (end is the film's time when it closed: the cue is on the film's clock)
    let L = pgLast;
    if (!L && env.quad && env.qk > 0.3) L = { M: homography(env.quad), i: Math.min(PG.hold, Math.floor(end * 60)), a: 1 };   // (a held test cue)
    if (!L) return false;
    const dt = age - end;
    if (end * 60 >= PG.kiss + 24) {
      const c = PG.cells[PG.hold + Math.floor(dt * 60)];
      if (!c) { pgLast = null; return false; }
      pgPut(L.M, c, L.a);
    } else {
      const u = dt / 0.35, c = PG.cells[L.i];
      if (u >= 1 || !c) { pgLast = null; return false; }
      pgPut(L.M, c, L.a * (1 - smooth(u)), 0.5 * 900 * dt * dt);
    }
    ctx.globalAlpha = 1; sctx.globalAlpha = 1;
    return true;
  }

  function draw(age, end) {
    env = k.env(); dpr = k.dpr(); W = k.W(); H = k.H();
    load();
    pgWarm();
    let fr = null;
    if (end === Infinity && env.quad && env.qk >= 0.95) {
      fr = frameNow(age);
      if (fr && fr.a > 0.01) {
        const key = env.quad.join(',') + '|' + zoom;
        if (key !== quadKey) { Hm = homography(env.quad); quadKey = key; }
      } else fr = null;
    }
    const a = falls(age, end, fr);
    const b = page(age, end, fr);   // in front of everything
    return a || b;
  }
  return { draw, load };
}
