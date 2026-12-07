// VIBEZ · Paper Studio · fx-exploded: one app instead of five (app.html #one-app, css/fx-exploded.css).
//
// The film's S02 line ("One app for flights, one for hotels, one for restaurants, and one to plan with friends")
// told by the scroll. The site's phone lies on the bone paper. As the section holds, its glass (the app's real home
// screen) lifts off and five layers of glass come up out of the phone, each with one thing from the film standing on
// it: the plane (S08), the bed with its room key (S09), the table with its Reserved card (S10), the friends round the
// gig's guitar (S15), the rose-gold coins (S19); each is named on the right by a teal hairline. The headline is the
// problem ("App after app", a dim dot). Then the layers sink back into the phone, the glass snaps shut over them,
// the phone settles, and the headline turns to the answer: "One app." with the mint stop landing as the glass does.
//
// How it is drawn: the phone and the five things are renders from the film's own kit (tools/fx_exploded/render.py)
// by ONE orthographic camera, 40 degrees down. In an orthographic view a lift straight up is a plain shift up the
// screen (cos 40 degrees a unit), so the whole explode is pictures moving up and down (compositor only, no WebGL, 60
// fps on a phone). The glass layers, the app's screen (the real screenshot), the corner lines and the labels are the
// page's own, put in the same projection (an affine map: the camera's), so they stay as sharp as the page.
// Reduced motion: the exploded diagram, still and labelled, no pin.
import { VIEW, PICS } from './fx-exploded-data.js';

(function fxExploded() {
  const sec = document.querySelector('.fxx'); if (!sec) return;
  const pin = sec.querySelector('.fxx-pin'), stage = sec.querySelector('.fxx-stage'), head = sec.querySelector('.fxx-head');
  const axes = sec.querySelector('.fxx-axes'), axp = [...axes.querySelectorAll('path')];
  const bodyImg = sec.querySelector('.fxx-body');
  const stop = sec.querySelector('.fxx-say-d .stop'), cue = sec.querySelector('.fxx-cue-line');
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const q = new URLSearchParams(location.search);

  // ---------------------------------------------------------------------------------------------- the geometry
  const D = Math.PI / 180, E = VIEW.elev * D, TH = VIEW.yaw * D;
  const sE = Math.sin(E), cE = Math.cos(E), cT = Math.cos(TH), sT = Math.sin(TH);
  const P = { W: 0.715, H: 1.486, T: 0.0825, RC: 0.118, RIM: 0.013, BZ: 0.016 };   // phone3d-gl.js G (units: 100 mm)
  const SW = P.W - 2 * (P.RIM + P.BZ), SH = P.H - 2 * (P.RIM + P.BZ);               // a layer: the screen's shape
  const GW = P.W - 2 * P.RIM, GH = P.H - 2 * P.RIM;                                 // the glass: inside the rim
  const GAP = 0.4;                                                                  // between layers, opened (units)
  const SGAP = 0.8;                                                                 // the glass, above the top layer (it is
                                                                                    // opaque: the plane must show under it)
  const ORDER = ['plane', 'bed', 'table', 'friends', 'coins'];                     // top to bottom
  const R = VIEW.ppu;                                                               // render px per unit

  // the film's outline (superellipse corners, p = 2.7), as phone3d-gl.js
  function squircle(w, h, r, n = 10, p = 2.7) {
    const e = 2 / p, pts = [];
    for (const [cx, cy, a0] of [[w / 2 - r, -h / 2 + r, -90], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180]]) {
      for (let k = 0; k <= n; k++) {
        const a = (a0 + 90 * k / n) * D, c = Math.cos(a), s = Math.sin(a);
        pts.push([cx + r * Math.sign(c) * Math.abs(c) ** e, cy + r * Math.sign(s) * Math.abs(s) ** e]);
      }
    }
    return pts;
  }
  const turn = ([u, v]) => [u * cT - v * sT, u * sT + v * cT];                      // the phone's yaw on the paper
  const scr = (x, y, z) => [x, -(y * sE + z * cE)];                                  // world (units) -> screen (units, y down)
  const OUT_L = squircle(SW, SH, 0.1452 * SW).map(turn);
  const OUT_G = squircle(GW, GH, P.RC - P.RIM).map(turn);
  // the corner lines: the glass's four corners (each corner's middle)
  const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => {
    const r = P.RC - P.RIM, m = r * (1 - Math.SQRT1_2 ** (2 / 2.7));
    return turn([a * (GW / 2 - m), b * (GH / 2 - m)]);
  });
  // the CSS affine for a flat thing on the paper's plane (local x right, local y toward the phone's foot)
  const MAT = [cT, -sT * sE, sT, cT * sE];

  // ---------------------------------------------------------------------------------------------- the parts
  const layers = [];
  const mk = (el, key, zOpen, w, h, thick) => ({ el, key, zOpen, w, h, thick, a: 0, sheet: el.querySelector('.fxx-sheet'),
    edge: el.querySelector('.fxx-edge'), face: el.querySelector('.fxx-face'), img: el.querySelector('.fxx-thing'),
    lab: sec.querySelector(`.fxx-lab[data-k="${key}"]`), ph: Math.random() * 6.28, hz: 0.32 + Math.random() * 0.16 });
  sec.querySelectorAll('.fxx-layer').forEach((el) => {
    const k = el.dataset.k;
    if (k === 'screen') layers.push(mk(el, k, P.T + 5 * GAP + SGAP, GW, GH, 0.008));
    else layers.push(mk(el, k, P.T + (5 - ORDER.indexOf(k)) * GAP, SW, SH, 0.012));
  });
  const L = Object.fromEntries(layers.map((l) => [l.key, l]));

  // ---------------------------------------------------------------------------------------------- the timeline
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const range = (x, a, b) => clamp((x - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeIn = (t) => t * t * t;
  const back = (t) => { const c = 1.45, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  // [open from, open to, close from, close to] in the section's progress; the glass first off and last on
  const WIN = { screen: [0.04, 0.2, 0.735, 0.83] };
  ORDER.forEach((k, i) => { WIN[k] = [0.11 + i * 0.044, 0.27 + i * 0.044, 0.62 + (4 - i) * 0.018, 0.715 + (4 - i) * 0.018]; });
  const lift = (k, p) => { const w = WIN[k]; return Math.min(ease(range(p, w[0], w[1])), 1 - easeIn(range(p, w[2], w[3]))); };
  const pop = (a) => (a <= 0.32 ? 0 : back(range(a, 0.32, 0.86)));
  const ONE = 0.825, REST = 0.48;                                                   // REST: the still diagram

  // ---------------------------------------------------------------------------------------------- layout
  let ppu = 0, O = [0, 0], lx = 0, lw = 0, small = false, narrow = false, stageBox = null, ready = false, panY = 0;
  function layout() {
    narrow = innerWidth <= 1000 || innerWidth <= innerHeight;
    if (narrow) {                                                                    // the stage starts under the copy
      const hb = head.querySelector('.fxx-h').getBoundingClientRect(), pb = pin.getBoundingClientRect();
      sec.style.setProperty('--fxx-top', `${Math.round(hb.bottom - pb.top + (innerHeight < 700 ? 30 : 40))}px`);
    }
    // (the stage's layout box: offsets, not its rect, which carries the camera's pan)
    stageBox = { x: stage.offsetLeft, y: stage.offsetTop, w: stage.offsetWidth, h: stage.offsetHeight };
    // the opened stack's extent (units, screen axes, from the origin): the body's picture and the glass at the top
    const b = PICS.body, xs = [-b.ox / R, (b.w - b.ox) / R], ys = [-b.oy / R, (b.h - b.oy) / R];
    for (const [x, y] of OUT_G) { const s = scr(x, y, L.screen.zOpen); xs.push(s[0]); ys.push(s[1]); }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const right = Math.max(...OUT_G.map((p) => p[0]));                               // the layers' right-most edge
    const small_ = innerWidth <= 600;                                                // a phone: the labels' own compact style
    lw = small_ ? Math.min(150, Math.max(118, stageBox.w * 0.4)) : Math.min(300, Math.max(210, stageBox.w * 0.32));
    const lead = small_ ? 26 : narrow ? 48 : 64;
    // the labels start a lead's length right of the layers; the body's shadow may run under them
    const wUnits = right - x0;
    ppu = Math.min(stageBox.h / (y1 - y0), (stageBox.w - lw - lead) / wUnits, small_ ? 230 : 330);
    const total = wUnits * ppu + lead + lw;
    // O: where the world's origin (the phone's centre on the paper) is, in the stage's own px
    O = [Math.max(0, (stageBox.w - total) / 2) - x0 * ppu, (stageBox.h - (y1 - y0) * ppu) / 2 - y0 * ppu];
    lx = O[0] + right * ppu + lead;
    // the camera: while the phone is shut it is framed alone, in the middle of the stage; as it opens, the frame
    // pans to hold the whole stack (panY: how far the shut phone sits below where the opened stack puts it)
    const cy = (b.oy - b.h / 2) / R;                                                 // the body picture's middle (units)
    panY = stageBox.h / 2 - (O[1] - cy * ppu);
    sec.style.setProperty('--fxx-lw', `${Math.round(lw)}px`);
    // the pictures: the render's pixels -> CSS px (the smaller set where it is drawn small)
    const dpr = Math.min(3, devicePixelRatio || 1);
    small = ppu * dpr <= R * VIEW.small;                                     // (never drawn larger than rendered)
    const s = ppu / R;
    const place = (img, pic) => {
      const want = img.dataset.src.replace(/(-s)?\.webp$/, small ? '-s.webp' : '.webp');
      if (img.dataset.want !== want) { img.dataset.want = want; if (near) img.src = want; }
      Object.assign(img.style, { width: `${pic.w * s}px`, height: `${pic.h * s}px`, left: `${O[0] - pic.ox * s}px`, top: `${O[1] - pic.oy * s}px`,
        transformOrigin: `${pic.ox * s}px ${pic.oy * s}px` });
    };
    place(bodyImg, PICS.body);
    for (const l of layers) {
      if (l.img) place(l.img, PICS[l.key]);
      const w = l.w * ppu, h = l.h * ppu, m = `matrix(${MAT.map((v) => v.toFixed(5)).join(',')},0,0)`;
      for (const el of [l.edge, l.face]) Object.assign(el.style, { width: `${w}px`, height: `${h}px`, left: `${O[0] - w / 2}px`, top: `${O[1] - h / 2}px` });
      // the face lies at the layer's height (set by the move); its edge a sheet's thickness lower
      l.face.style.transform = `translate3d(0, ${(-P.T * cE * ppu).toFixed(2)}px, 0) ${m}`;
      l.edge.style.transform = `translate3d(0, ${(-(P.T - l.thick) * cE * ppu).toFixed(2)}px, 0) ${m}`;
      // the label's hairline lands on the layer's right-most point
      const [ax, ay] = (l.key === 'screen' ? OUT_G : OUT_L).reduce((m_, q_) => (q_[0] > m_[0] ? q_ : m_), [-9, 0]);
      const sp = scr(ax, ay, P.T);
      l.anchor = [O[0] + sp[0] * ppu, O[1] + sp[1] * ppu];                          // (stage px, the layer at rest)
      if (l.lab) {
        l.lab.style.left = `${stageBox.x + lx}px`;
        l.lab.style.setProperty('--lw', `${Math.max(8, lx - l.anchor[0])}px`);
      }
    }
    axes.setAttribute('width', Math.round(stageBox.w)); axes.setAttribute('height', Math.round(stageBox.h));
    ready = true;
    frame(performance.now(), true);
  }

  // ---------------------------------------------------------------------------------------------- the move
  let target = 0, p = 0, last = 0, raf = 0, near = false, vis = false, one = false, apart = false;
  let settle = 0;                                                                    // the snap: time it closed (ms)
  const still = reducedMQ.matches || q.has('fxxstill');

  function progress() {
    const r = sec.querySelector('.fxx-track').getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  }

  const stats = { frames: 0, ms: 0, max: 0 };
  function frame(now, force) {
    raf = 0;
    if (!ready) return;
    const t0 = performance.now();
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    if (still) { p = target = REST; }
    else {
      target = progress();
      p += (target - p) * (1 - Math.exp(-dt * 11));
      if (Math.abs(target - p) < 0.0004) p = target;
    }
    const t = now / 1000;
    let busy = p !== target;
    // the states the copy follows
    const nApart = !still && p > 0.06 && p < 0.66, nOne = still || p >= ONE;
    if (nApart !== apart) { apart = nApart; sec.classList.toggle('is-apart', apart); }
    sec.classList.toggle('is-moved', p > 0.06);
    if (nOne !== one) {
      one = nOne; sec.classList.toggle('is-one', one);
      if (stop) { stop.classList.toggle('is-pending', !one); stop.classList.toggle('is-landed', one); }
      if (one && !still && !force) settle = now;                                    // it shut: the phone settles once
    }
    if (cue) cue.style.setProperty('--p', range(p, 0, 0.1).toFixed(3));
    // the snap: a small, quick settle of the phone as the glass lands (the film's pop)
    let sy = 0;
    if (settle) {
      const k = (now - settle) / 1000;
      if (k > 0.7) settle = 0; else { sy = Math.sin(k * 26) * Math.exp(-k * 7) * 0.012 * ppu; busy = true; }
    }
    bodyImg.style.transform = sy ? `translate3d(0, ${sy.toFixed(2)}px, 0)` : '';
    const pan = panY * (1 - ease(clamp(lift('screen', p) * 1.15)));
    stage.style.transform = `translate3d(0, ${pan.toFixed(2)}px, 0)`;
    // the layers
    let zTop = P.T;
    for (const l of layers) {
      const a = lift(l.key, p);
      const bob = still ? 0 : Math.sin(t * l.hz * 6.283 + l.ph) * 0.007 * ppu * ease(clamp(a * 1.25 - 0.25));
      if (bob) busy = true;
      const dz = (l.zOpen - P.T) * a;
      const dy = -dz * cE * ppu + bob + (l.key === 'screen' ? sy : 0);
      l.el.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0)`;
      if (l.key !== 'screen') {
        l.sheet.style.opacity = clamp(a * 6).toFixed(3);
        const s = pop(a);
        l.img.style.transform = `scale(${s.toFixed(4)})`;
        l.img.style.visibility = s > 0.001 ? '' : 'hidden';
      }
      if (l.key === 'screen') zTop = P.T + dz;
      if (l.lab) {
        const show = l.key === 'screen' ? clamp((a - 0.55) / 0.35) : clamp((pop(a) - 0.55) / 0.4);
        l.lab.style.opacity = show.toFixed(3);
        l.lab.style.transform = `translate3d(${((1 - show) * 10).toFixed(2)}px, ${(stageBox.y + l.anchor[1] + dy + pan).toFixed(2)}px, 0)`;
        // (never visibility: hidden: a label must stay reachable by the keyboard while the phone is shut)
        l.lab.classList.toggle('is-off', show < 0.5);
      }
    }
    // the corner lines: from the phone's glass plane up to the lifted glass
    const h = (zTop - P.T) * cE * ppu;
    if (h > 0.5) {
      axp.forEach((pa, i) => {
        const [x, y] = CORNERS[i], s0 = scr(x, y, P.T);
        const X = O[0] + s0[0] * ppu, Y = O[1] + s0[1] * ppu + sy;
        pa.setAttribute('d', `M${X.toFixed(1)} ${Y.toFixed(1)}V${(Y - h).toFixed(1)}`);
      });
      axes.style.opacity = clamp(h / (0.6 * ppu)).toFixed(3);
    } else axes.style.opacity = '0';
    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.max) stats.max = ms;
    if (busy && vis) wake();
    else last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  // ---------------------------------------------------------------------------------------------- wiring
  if (still) sec.classList.add('is-still');
  const load = () => { for (const img of sec.querySelectorAll('.fxx-stage img')) if (!img.src || img.dataset.want && !img.src.endsWith(img.dataset.want)) img.src = img.dataset.want || img.dataset.src; };
  new IntersectionObserver((es) => { if (es[0].isIntersecting && !near) { near = true; load(); } }, { rootMargin: '1600px 0px' }).observe(sec);
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; if (vis) wake(); }, { rootMargin: '40px 0px' }).observe(sec);
  // the problem's headline rises as the section comes up (as the page's other headlines do)
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { sec.classList.add('is-in'); io.disconnect(); } }, { rootMargin: '0px 0px -30% 0px' }).observe(head);
  addEventListener('scroll', wake, { passive: true });
  let rt = 0;
  const relayout = () => { clearTimeout(rt); rt = setTimeout(layout, 120); };
  addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(pin);
  // a label reached by the keyboard while it is not shown (the phone shut, or only part open): bring the scroll to
  // where the stack is open
  sec.querySelector('.fxx-labels').addEventListener('focusin', (e) => {
    if (still || !e.target.closest('.fxx-lab')?.classList.contains('is-off')) return;
    const tr = sec.querySelector('.fxx-track'), top = tr.getBoundingClientRect().top + scrollY;
    const y = top + (tr.offsetHeight - innerHeight) * REST;
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
  });
  (document.fonts?.ready || Promise.resolve()).then(layout);
  window.__fxx = { get p() { return p; }, get ppu() { return ppu; }, layout, layers, stats };
})();
