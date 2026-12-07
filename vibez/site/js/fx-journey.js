// VIBEZ · Paper Studio · fx-journey: ONE phone travels the app page (app.html, css/fx-journey.css; 7 Dec, round four).
//
// Adrian: "the iphone in this section should all be the same iphone morphing and smoothingly moving around the site"
// (the route's phone, the venue's, the one that comes apart in #one-app), "just like in the facebook video": one
// object that stays on the screen while the sections change round it.
//
// The stations, top to bottom (app.html's order: route, the 02 chapter, the venue, #one-app, the reel):
//   route   the phone stands in the route's place (the map), and goes with the page, as the section's own phone did
//   lane    as the page moves on it stays on the screen where it stood, in a lane of its own (the left-hand column:
//           nothing else is set there, css), while the chapter ("Know where to go, and what to do.") and the venue's
//           headline pass beside it; as the chapter's headline passes, the window's light runs across its glass and
//           the venue's screen is uncovered under it (the screen waking, not a cut); the phone turns a little to the
//           words going by and the light moves round it
//   venue   the venue's section holds (sticky) while the phone steps into its place there (desktops: from the lane to
//           the middle, growing, turning on the way), then its four marks come up on the screen, the hairlines draw
//           to the notes and the notes rise; the hold ends with the marks and hairlines going (the notes go on with
//           their section)
//   on      the section goes on up; the phone stays, its screen waking to home under another sweep of light; once the
//           venue's notes have passed (it never crosses them) it moves to above where #one-app's phone lies
//   landing #one-app holds; the first stretch of its hold (css --fxx-j) is the landing: the phone comes down on to the
//           paper and lies down (tipped back 58 degrees, turned 16, the film's camera: the exploded view's own pose),
//           and the render takes over at that pose (js/fx-exploded.js: a still cross-fade, the rings, the light);
//           from there it is the exploded phone, and then the reel's first phone (round two)
// Backwards, everything the same way back: it is all a function of the scroll.
//
// How it stays with the page (iOS scrolls on its own thread; a layer moved by script every frame lags it):
//   - the phone rides in a sticky element (.fxt-ride) on a rail (.fxt-rail) laid on the page from the route's phone to
//     #one-app. Before the ride sticks the phone sits in it exactly where the route's phone was: it goes with the page
//     natively. Once it has stuck it is still on the screen, and so is everything it moves against: the venue's section
//     holds (sticky) while it steps in, #one-app's pin holds while it lands. The words that do move (the chapter, the
//     headline, the notes going on) pass beside it, never across it: so whatever the script moves is never measured
//     against something the browser moves
//   - it is one of the site's own 3D phones (js/phone3d.js, driven: el.__p3d.force), its size set to the largest it
//     needs and only ever scaled down. The route's and the venue's own phones stay in their places, parked (not drawn,
//     not shown), so each section keeps its phone's place and its screen's description for screen readers
// Off (each section's own phone, exactly as before): reduced motion, no script, no WebGL, ?fxxstill, ?fxtoff.

(function fxJourney() {
  const R = document.documentElement, q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rail = $('.fxt-rail'), ride = $('.fxt-ride'), tv = $('.fxt-phone');
  const rPhone = $('.ap-route-phone'), actH = $('.ap-act-h');
  const stage = $('.ap-info-stage'), iPhone = $('.ap-info-phone');
  const ftrack = $('.fxx-track'), fpin = $('.fxx-pin');
  const P3 = window.__phone3d;
  if (!rail || !ride || !tv || !rPhone || !actH || !stage || !iPhone || !ftrack || !fpin) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || ['fxxstill', 'fxtoff', 'nophone3d'].some((k) => q.has(k))) return;
  if (!P3?.park || !tv.__p3d || !webgl()) return;
  function webgl() {
    try {
      const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
      if (!g) return false;
      g.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch { return false; }
  }

  // ---------------------------------------------------------------------------------------------- on
  // (this runs before the page's other scripts: they measure the layout this sets)
  R.classList.add('fxt-on');
  const spacer = document.createElement('div');
  spacer.className = 'fxt-spacer'; spacer.setAttribute('aria-hidden', 'true');
  stage.after(spacer);
  P3.park(rPhone); P3.park(iPhone);
  const p3 = tv.__p3d;
  const scr = $$('.fxt-scr', tv);                                                    // map, venue, home (in its face now)
  const tMarks = $$('.ap-mark', tv);
  const notes = $$('.ap-note', stage), leaders = $('.ap-leaders', stage);
  const band = document.createElement('i'); band.className = 'fxt-wake'; band.setAttribute('aria-hidden', 'true');
  $('.p3d-glare', tv)?.append(band);

  // ---------------------------------------------------------------------------------------------- helpers
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const range = (x, a, b) => clamp((x - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const ease2 = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const out3 = (t) => 1 - Math.pow(1 - t, 3);
  const back = (t) => { const c = 1.6, c3 = c + 1; return t <= 0 ? 0 : 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const set = (el, prop, v) => { const k = `_fx${prop}`; if (el[k] !== v) { el[k] = v; el.style[prop] = v; } };
  const setVar = (el, name, v) => { const k = `_fx${name}`; if (el[k] !== v) { el[k] = v; el.style.setProperty(name, v); } };
  const REST = { rx: 0.035, ry: 0.1 };
  const ASP = 1486 / 715;                                                            // the phone's height per width (css/phone3d.css)
  const lensMix = (a, b, e) => 1 / (1 / a + (1 / b - 1 / a) * e);                    // (lenses mix as 1/distance)
  // phone3d's own poses (its target(): a stand phone answers where it is on the screen; the specimen holds still and
  // the light comes round it), without the pointer's lean: the phone must be exactly the same in the lane as it was
  // in its section a moment ago
  const stand = (cx, cy) => {
    const dx = clamp((cx - innerWidth / 2) / innerWidth, -0.8, 0.8), dy = clamp((cy - innerHeight / 2) / innerHeight, -0.8, 0.8);
    return { rx: REST.rx + dy * 0.24, ry: REST.ry + dx * 0.3, rz: 0, ex: 0, ey: 0, lens: 3.1 };
  };
  const specimen = (cx, cy) => {
    const dx = clamp((cx - innerWidth / 2) / innerWidth, -0.8, 0.8), dy = clamp((cy - innerHeight / 2) / innerHeight, -0.8, 0.8);
    return { rx: REST.rx, ry: REST.ry, rz: 0, ex: dx * 0.4, ey: -dy * 0.3, lens: 3.1 };
  };
  const mixPose = (a, b, e) => ({ rx: lerp(a.rx, b.rx, e), ry: lerp(a.ry, b.ry, e), rz: lerp(a.rz, b.rz, e), ex: lerp(a.ex, b.ex, e),
    ey: lerp(a.ey, b.ey, e), lens: lensMix(a.lens, b.lens, e) });

  // ---------------------------------------------------------------------------------------------- layout
  // G: the stations on the screen (px: viewport) and the scroll positions (px: scrollY) where the phone reaches them
  let G = null;
  function layout() {
    const vw = innerWidth, vh = innerHeight, narrow = vw <= 760, sy = scrollY;
    const cs = getComputedStyle(R);
    const safe = (parseFloat(cs.getPropertyValue('--mp-top')) || 12) + (parseFloat(cs.getPropertyValue('--mp-h')) || 58) + 14;
    const pg = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + sy, w: r.width, h: r.height }; };
    for (const n of notes) n.style.transform = 'none';                               // (measured where they rest)
    const rS = pg(rPhone);
    const sr = stage.getBoundingClientRect(), ir = iPhone.getBoundingClientRect();
    const iRel = { x: ir.left - sr.left, y: ir.top - sr.top, w: ir.width, h: ir.height };
    const stH = stage.offsetHeight, stTop = pg(spacer).y - stH;                       // (the stage is sticky: from its spacer)
    // the lane: the phone's middle at the screen's middle; the venue's hold: its phone's middle there too (phones: in
    // the lane exactly, the same size: it does not move at all)
    const T = Math.max(safe, Math.round((vh - rS.h) / 2));
    const slotTop = narrow ? T : Math.max(safe, Math.round((vh - iRel.h) / 2));
    const Ppin = Math.round(slotTop - iRel.y);
    stage.style.setProperty('--fxt-pin', `${Ppin}px`);
    stage.style.setProperty('--fxt-ph', `${Math.round(iRel.h)}px`);                  // (tablets: the notes' heights, css)
    const pinLen = spacer.offsetHeight;
    const s0 = rS.y - T, s1 = stTop - Ppin, s2 = s1 + pinLen, s3 = pg(ftrack).y;
    const L0 = { cx: rS.x + rS.w / 2, cy: T + rS.h / 2, w: rS.w };
    const I = { cx: sr.left + iRel.x + iRel.w / 2, cy: Ppin + iRel.y + iRel.h / 2, w: iRel.w };
    // the chapter's headline passing the phone: the map wakes to the venue (done well before the venue's hold)
    const ah = pg(actH), wc = ah.y + ah.h / 2 - L0.cy;
    const w1 = [clamp(wc - 0.24 * vh, s0 + 40, s1 - 120), 0];
    w1[1] = clamp(wc + 0.1 * vh, w1[0] + 80, s1 - 40);
    const notesRel = notes.map((n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top - sr.top, w: r.width, h: r.height }; });
    G = { vw, vh, narrow, safe, rS, iRel, stH, T, Ppin, slotTop, pinLen, s0, s1, s2, s3, L0, I, w1, notesRel, J: 0, lie: null };
    leadersLayout(sr);
    lieLayout();
    for (const n of notes) { n.style.transform = ''; n._fxtransform = undefined; }   // (the next frame sets them again)
    if (!(s0 < s1 && s1 < s2 && s2 < s3)) { off(); return; }                          // (the page is not in the order this needs)
    frame();
  }
  // where #one-app's phone lies (js/fx-exploded.js, once it has laid itself out), the spot above it the phone comes
  // down from, the phone's own size (the largest it is drawn: only ever scaled down), when it may leave the venue
  function lieLayout() {
    if (!G) return;
    const lie = window.__fxx?.lie?.();
    if (!lie) return;
    const { vh, safe, I, iRel, s2, s3, Ppin, notesRel } = G;
    G.J = window.__fxx.J || 0;
    G.TOUCH = window.__fxx.TOUCH || 0.74; G.XF = window.__fxx.XF || [0.8, 0.92];
    // (the render is orthographic: lying, the 3D phone is seen through a lens long enough to be the same to the pixel)
    G.lie = { cx: lie.x, cy: lie.y, w: lie.w, pose: { ...lie.pose, lens: 400 } };
    // standing, a little above where it will lie, no taller than the room under the masthead
    const cy = lie.y - 0.1 * vh, wMax = Math.max(60, (cy - safe) * 2 / ASP);
    G.pre = { cx: lie.x, cy, w: Math.min(lie.w * 0.92, I.w, wMax) };
    G.Wt = Math.ceil(Math.max(G.rS.w, iRel.w, lie.w, G.pre.w));
    setVar(tv, '--fxt-w', `${G.Wt}px`);
    // leaving the venue: never across its notes. Those standing where the move goes (between the venue's place and the
    // spot above #one-app's phone) must have gone up past the phone first
    const x0 = Math.min(I.cx - I.w / 2, G.pre.cx - G.pre.w / 2) - 12, x1 = Math.max(I.cx + I.w / 2, G.pre.cx + G.pre.w / 2) + 12;
    let nb = 0;
    for (const n of notesRel) if (n.x < x1 && n.x + n.w > x0) nb = Math.max(nb, n.y + n.h);
    const top = Ppin + iRel.y;                                                       // (the phone's top, in the venue's place)
    G.sClear = clamp(nb ? s2 + Ppin + nb - top + 16 : s2, s2, s3 - 0.3 * (s3 - s2));
    const d = s3 - s2;
    G.w2 = [s2 + 0.08 * d, s2 + 0.08 * d + Math.max(160, 0.36 * d)];
    // the rail: from the route's phone (the ride's own place before it sticks) to well past the landing
    const end = s3 + G.J + 0.4 * vh + G.T;
    setVar(rail, '--fxt-top', `${G.rS.y.toFixed(1)}px`);
    setVar(rail, '--fxt-h', `${Math.max(0, end - G.rS.y).toFixed(1)}px`);
    setVar(ride, '--fxt-t', `${G.T}px`);
  }
  // the hairlines (desktops and tablets: app.js's own, drawn from the venue's parked phone's marks, where the
  // travelling phone's marks are when it stands in its place: the same pose, the same size)
  let lines = [];
  function leadersLayout(sr) {
    lines = [];
    if (!leaders) return;
    leaders.innerHTML = '';
    if (G.narrow) return;
    const pr = iPhone.getBoundingClientRect(), marks = $$('.ap-mark', iPhone);
    leaders.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    for (const n of notes) {
      const m = marks.find((k) => k.dataset.n === n.dataset.n); if (!m) continue;
      const mr = m.getBoundingClientRect(), b = n.querySelector('b').getBoundingClientRect();
      const mx = mr.left + mr.width / 2 - sr.left, my = mr.top + mr.height / 2 - sr.top;
      const right = n.dataset.side === 'r';
      const ax = (right ? b.left - 16 : b.right + 16) - sr.left, ay = b.top + b.height / 2 - sr.top;
      const edge = (right ? pr.right + 26 : pr.left - 26) - sr.left;
      const rim = mx + (right ? 1 : -1) * (m.offsetWidth / 2 + 2.5);
      const d = `M${rim.toFixed(1)} ${my.toFixed(1)} L${edge.toFixed(1)} ${my.toFixed(1)} L${(right ? ax - 30 : ax + 30).toFixed(1)} ${ay.toFixed(1)} L${ax.toFixed(1)} ${ay.toFixed(1)}`;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', ax); dot.setAttribute('cy', ay); dot.setAttribute('r', 2.2);
      leaders.append(path, dot);
      const Lp = path.getTotalLength();
      path.style.strokeDasharray = `${Lp} ${Lp}`; path.style.strokeDashoffset = String(Lp); dot.style.opacity = '0';
      lines.push({ path, dot, L: Lp, i: +n.dataset.n - 1 });
    }
  }

  // ---------------------------------------------------------------------------------------------- the move
  // the hold's beats (its own progress 0..1): desktops step in first; phones are already in place
  const HOLD = {
    wide: { glide: [0, 0.3], marks: 0.27, lines: 0.33, notes: 0.38, out: [0.84, 0.95] },
    narrow: { glide: [0, 0.14], marks: 0.06, lines: 0.1, notes: 0.1, out: [0.84, 0.95] },
  };
  let raf = 0, sxLast = -1, settle = 0;
  const stats = { frames: 0, ms: 0, max: 0 };
  function state(s, fl) {
    const g = G, h = g.narrow ? HOLD.narrow : HOLD.wide;
    const st = { cx: 0, cy: 0, w: 0, pose: null, k1: 0, k2: 0, marks: 0, lines: 0, fp: 0, notes: 0, op: 1, cast: 1 };
    st.k1 = range(s, g.w1[0], g.w1[1]);
    if (g.w2) st.k2 = range(s, g.w2[0], g.w2[1]);
    if (s < g.s0) {                                                                   // in the route's place, with the page
      st.cx = g.L0.cx; st.cy = g.rS.y + g.rS.h / 2 - s; st.w = g.rS.w;
      st.pose = stand(st.cx, st.cy);
    } else if (s < g.s1) {                                                            // the lane
      const f = range(s, g.s0, g.s1), a = Math.sin(Math.PI * f);
      st.cx = g.L0.cx; st.cy = g.L0.cy; st.w = g.L0.w;
      const p = stand(st.cx, st.cy);
      // it turns a little to the words going by, and the window's light moves round it
      p.ry += 0.15 * a; p.ex = 0.5 * a; p.ey = 0.1 * Math.sin(2 * Math.PI * f);
      st.pose = p;
    } else if (s < g.s2) {                                                            // the venue's hold
      const fp = range(s, g.s1, g.s2); st.fp = fp;
      const e = ease2(range(fp, h.glide[0], h.glide[1]));
      const from = stand(g.L0.cx, g.L0.cy), to = specimen(g.I.cx, g.I.cy);
      const dir = Math.sign(g.I.cx - g.L0.cx);
      st.cx = lerp(g.L0.cx, g.I.cx, e); st.cy = lerp(g.L0.cy, g.I.cy, e);
      st.w = lerp(g.L0.w, g.I.w, e) * (1 + 0.04 * Math.sin(Math.PI * e) * Math.abs(dir));   // (a little toward you on the way)
      const p = mixPose(from, to, e);
      p.ry += 0.3 * dir * Math.sin(Math.PI * e); p.ex += 0.7 * Math.sin(Math.PI * e) * Math.abs(dir || 0.4);
      st.pose = p;
      const gone = 1 - ease(range(fp, h.out[0], h.out[1]));
      st.marks = gone; st.lines = gone; st.notes = 1;
      st.hold = h;
    } else if (!g.lie || s < g.s3 || fl <= 0) {                                       // on: up and over to #one-app
      const pre = g.pre || { ...g.I };
      const a = ease2(range(s, g.sClear, g.s3)), dir = Math.sign(pre.cx - g.I.cx);
      st.cx = lerp(g.I.cx, pre.cx, a); st.cy = lerp(g.I.cy, pre.cy, a);
      st.w = lerp(g.I.w, pre.w, a) * (1 + 0.03 * Math.sin(Math.PI * a));
      const p = mixPose(specimen(g.I.cx, g.I.cy), stand(pre.cx, pre.cy), a);
      p.ry += 0.22 * dir * Math.sin(Math.PI * a); p.ex += 0.5 * Math.sin(Math.PI * a);
      st.pose = p; st.notes = 1;
    } else {                                                                          // the landing
      const T_ = g.TOUCH, pre = g.pre, lie = g.lie;
      const e = ease2(range(fl, 0, T_)), eR = ease2(range(fl, 0.06, T_));
      st.cx = lerp(pre.cx, lie.cx, e); st.cy = lerp(pre.cy, lie.cy, ease(range(fl, 0, T_)));
      st.w = lerp(pre.w, lie.w, e);
      const from = stand(pre.cx, pre.cy);
      st.pose = { rx: lerp(from.rx, lie.pose.rx, eR), ry: lerp(from.ry, lie.pose.ry, eR), rz: lerp(0, lie.pose.rz, eR),
        ex: lerp(from.ex, 0, eR), ey: lerp(from.ey, 0, eR), lens: lensMix(3.1, lie.pose.lens, eR) };
      st.op = 1 - range(fl, g.XF[0], g.XF[1]);
      st.cast = 1 - range(fl, 0.04, 0.4);
      st.notes = 1;
    }
    return st;
  }

  function frame() {
    raf = 0;
    if (!G) return;
    const t0 = performance.now();
    const s = scrollY, fl = window.__fxx?.fl ?? 0;
    if (!G.lie) lieLayout();
    const st = state(s, fl);
    // the phone: in the ride's px (the ride is the route's phone's place until it sticks, then the screen's T)
    const Wt = G.Wt || Math.max(G.rS.w, G.iRel.w), Ht = Wt * ASP;
    const top = s < G.s0 ? G.rS.y - s : G.T;
    const k = st.w / Wt;
    const x = st.cx - (Wt * k) / 2, y = st.cy - top - (Ht * k) / 2;
    set(tv, 'transform', `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${k.toFixed(5)})`);
    set(tv, 'opacity', st.op >= 1 ? '' : st.op.toFixed(3));
    set(tv, 'visibility', st.op > 0.002 ? '' : 'hidden');
    setVar(tv, '--fxt-cast', st.cast.toFixed(3));
    if (st.op > 0.002) { p3.force = { ...st.pose, snap: true }; P3.render(tv); }
    // its screens: the next uncovered behind a sweep of the window's light (the band's bright line is the edge)
    reveal(scr[1], st.k1); reveal(scr[2], st.k2);
    const kb = st.k1 > 0 && st.k1 < 1 ? st.k1 : st.k2 > 0 && st.k2 < 1 ? st.k2 : -1;
    if (kb >= 0) {
      const xe = -0.15 + 1.3 * kb, Lb = xe - 1.034;                                  // (the line is at 47% of the 220% band)
      set(band, 'transform', `translate3d(${(((Lb + 0.6) / 2.2) * 100).toFixed(2)}%, 0, 0)`);
      set(band, 'opacity', Math.pow(Math.sin(Math.PI * kb), 0.5).toFixed(3));
    } else set(band, 'opacity', '0');
    // the venue's marks (kept their own size however large the phone is drawn), hairlines and notes
    const h = st.hold;
    tMarks.forEach((m, i) => {
      const v = h ? back(range(st.fp, h.marks + i * 0.035, h.marks + i * 0.035 + 0.12)) * st.marks : 0;
      set(m, 'transform', v > 0.001 ? `scale(${(v / Math.max(0.2, k)).toFixed(4)})` : 'scale(0)');
    });
    for (const l of lines) {
      const v = h ? out3(range(st.fp, h.lines + l.i * 0.04, h.lines + l.i * 0.04 + 0.2)) * st.lines : 0;
      set(l.path, 'strokeDashoffset', (l.L * (1 - v)).toFixed(1));
      set(l.dot, 'opacity', range(v, 0.85, 1).toFixed(3));
    }
    notes.forEach((n, i) => {
      const v = h ? out3(range(st.fp, h.notes + i * 0.04, h.notes + i * 0.04 + 0.16)) : st.notes;
      set(n, 'opacity', v >= 1 ? '1' : v.toFixed(3));
      set(n, 'transform', v >= 1 ? 'none' : `translate3d(0, ${((1 - v) * 8).toFixed(2)}px, 0)`);
    });
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.max) stats.max = ms;
    // (#one-app's progress is smoothed there, in its own frame: keep up with it until it has settled. Its smoothed
    // position, not fl: fl sits at 0 or 1 while that position is still on its way in)
    const sx = window.__fxx?.s ?? 0;
    if (s >= G.s3 - 0.6 * G.vh) { if (sx !== sxLast) settle = 4; if (settle-- > 0) wake(); }
    sxLast = sx;
  }
  function reveal(img, kk) {
    if (!img) return;
    const xe = clamp(-0.15 + 1.3 * kk);
    set(img, 'clipPath', xe >= 1 ? 'none' : `inset(0 ${((1 - xe) * 100).toFixed(2)}% 0 0)`);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function off() {
    G = null;
    R.classList.remove('fxt-on');
    spacer.remove();
    P3.park(rPhone, false); P3.park(iPhone, false);
    p3.force = null;
    window.ScrollTrigger?.refresh();
  }

  // ---------------------------------------------------------------------------------------------- wiring
  addEventListener('scroll', () => { settle = 4; wake(); }, { passive: true });
  let rt = 0, lastW = innerWidth, lastH = innerHeight;
  const relayout = () => { clearTimeout(rt); rt = setTimeout(() => { if (R.classList.contains('fxt-on')) layout(); }, 140); };
  // (touch: the address bar's show and hide resizes the window: only a real change of size lays it out again)
  addEventListener('resize', () => {
    const coarse = matchMedia('(pointer: coarse)').matches;
    if (!coarse || innerWidth !== lastW || Math.abs(innerHeight - lastH) > 160) { lastW = innerWidth; lastH = innerHeight; relayout(); }
  });
  new ResizeObserver(relayout).observe(document.querySelector('main') || document.body);
  document.querySelector('.fxx')?.addEventListener('fxx:layout', () => { if (G) { lieLayout(); wake(); } });
  const go = () => { if (R.classList.contains('fxt-on')) layout(); };
  (document.fonts?.ready || Promise.resolve()).then(go);
  addEventListener('load', go, { once: true });
  window.__fxt = { get G() { return G; }, layout, frame, stats, state: (s, fl) => G && state(s, fl) };
})();
