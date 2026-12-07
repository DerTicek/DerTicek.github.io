// VIBEZ · Paper Studio · fx-exploded: one app instead of five (app.html #one-app, css/fx-exploded.css).
//
// The film's S02 line ("One app for flights, one for hotels, one for restaurants, and one to plan with friends")
// told by the scroll. As the section arrives the site's phone drops on to the bone paper (its shadow first, the
// landing, two rings on the paper, the screen waking under the window's warm light). As the section holds, its glass
// (the app's real home screen) lifts off and five layers of glass come up out of the phone, each with one thing from
// the film standing on it: the plane (S08), the bed with its room key (S09), the table with its Reserved card (S10),
// the friends round the gig's guitar (S15), the rose-gold coins (S19); each is named on the right by a teal hairline.
// The headline is the problem ("App after app", a dim dot). Then the layers sink back into the phone, the glass snaps
// shut over them, the phone settles, and the headline turns to the answer: "One app." with the mint stop.
// Then the hand-over: the phone lifts off the paper, stands up and flies into the reel below ("Screen by screen.",
// the app's six screens on the site's 3D phones), where it IS the first phone; the reel's other five are dealt out
// from behind it, one after another, each rocking once as it lands.
//
// How it is drawn: the phone and the five things are renders from the film's own kit (tools/fx_exploded/render.py)
// by ONE orthographic camera, 32 degrees down. In an orthographic view a lift straight up is a plain shift up the
// screen (cos 32 degrees a unit), so the whole explode is pictures moving up and down (compositor only, no WebGL, 60
// fps on a phone). The glass layers, the app's screen (the real screenshot), the corner lines and the labels are the
// page's own, put in the same projection (an affine map: the camera's), so they stay as sharp as the page. A camera
// over it all (the stage's one transform): pushed in on the shut phone, pulled back to hold the opened stack.
//
// The hand-over: the reel's section overlaps this one by the hand-over's length (css: a negative margin, a spacer),
// so for that stretch BOTH pins hold, everything is still on the screen and only the scroll moves things. Over it
// one of the site's own 3D phones (js/phone3d.js, .fxx-proxy in the reel's pin) is driven pose by pose: it starts as
// the render exactly (lying on the paper, the film's camera: tilted back 58 degrees, turned 16, a near-orthographic
// lens), covers it and the render goes; it rises (its shadow softens and goes), stands up, turns, comes a little
// toward you and lands on the reel's first phone's place, at that phone's own live pose and lens; there the two
// swap in one frame (the same pose, the same pixels), and the reel's phone carries on. Backwards: the same, reversed.
// Reduced motion: the exploded diagram, still and labelled, no pin, the reel as it always was.
// (7 Dec, round four) With js/fx-journey.js (html.fxt-on) the phone does not drop in from nowhere: it is the phone that has
// travelled down the page (the route's, the venue's), and the pin's first stretch (J, css --fxx-j) is its landing:
// fx-journey.js brings it down on to the paper and lays it down; this script takes it from there (fl: the landing's
// progress; the render comes in over the 3D phone, still, at the same pose; the rings, the light, then the copy).
import { VIEW, PICS } from './fx-exploded-data.js';

(function fxExploded() {
  const sec = document.querySelector('.fxx'); if (!sec) return;
  const $ = (s, r = sec) => r.querySelector(s);
  const track = $('.fxx-track'), pin = $('.fxx-pin'), stage = $('.fxx-stage'), head = $('.fxx-head');
  const axes = $('.fxx-axes'), axp = [...axes.querySelectorAll('path')];
  const bodyImg = $('.fxx-body'), shImg = $('.fxx-sh'), softImg = $('.fxx-soft'), light = $('.fxx-light');
  const rings = [...sec.querySelectorAll('.fxx-ring')];
  const stop = $('.fxx-say-d .stop'), cue = $('.fxx-cue-line');
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const q = new URLSearchParams(location.search);
  const still = reducedMQ.matches || q.has('fxxstill');
  const journey = !still && document.documentElement.classList.contains('fxt-on');   // (js/fx-journey.js)

  // the reel below (app.html: .ap-screens.fx-own, the next section): held under this one, its first phone handed over
  const rs = sec.nextElementSibling?.matches('.ap-screens.fx-own') ? sec.nextElementSibling : null;
  const RL = rs && {
    pin: $('.ap-screens-pin', rs), reel: $('.ap-reel', rs), track: $('.ap-reel-track', rs), proxy: $('.fxx-proxy', rs),
    stop: $('.fxr-h .stop', rs), items: [...rs.querySelectorAll('.ap-sc')],
  };
  if (RL) { RL.phones = RL.items.map((li) => $('.ap-phone', li)); RL.caps = RL.items.map((li) => $('p', li)); }

  // ---------------------------------------------------------------------------------------------- the geometry
  const D_ = Math.PI / 180, E_ = VIEW.elev * D_, TH = VIEW.yaw * D_;
  const sE = Math.sin(E_), cE = Math.cos(E_), cT = Math.cos(TH), sT = Math.sin(TH);
  const P = { W: 0.715, H: 1.486, T: 0.0825, RC: 0.118, RIM: 0.013, BZ: 0.016 };   // phone3d-gl.js G (units: 100 mm)
  const SW = P.W - 2 * (P.RIM + P.BZ), SH = P.H - 2 * (P.RIM + P.BZ);               // a layer: the screen's shape
  const GW = P.W - 2 * P.RIM, GH = P.H - 2 * P.RIM;                                 // the glass: inside the rim
  const GAP = 0.4;                                                                  // between layers, opened (units)
  const SGAP = 0.8;                                                                 // the glass, above the top layer (it is
                                                                                    // opaque: the plane must show under it)
  const ORDER = ['plane', 'bed', 'table', 'friends', 'coins'];                     // top to bottom
  const R = VIEW.ppu;                                                               // render px per unit
  // the lying phone in phone3d's terms (three.js Euler YXZ): the film's camera 32 degrees down = the phone's top
  // tipped 58 degrees away; its turn on the paper = a roll about its own axis
  const RX0 = -(90 - VIEW.elev) * D_, RY0 = 0, RZ0 = VIEW.yaw * D_, LENS0 = 40;

  // the film's outline (superellipse corners, p = 2.7), as phone3d-gl.js
  function squircle(w, h, r, n = 10, p = 2.7) {
    const e = 2 / p, pts = [];
    for (const [cx, cy, a0] of [[w / 2 - r, -h / 2 + r, -90], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180]]) {
      for (let k = 0; k <= n; k++) {
        const a = (a0 + 90 * k / n) * D_, c = Math.cos(a), s = Math.sin(a);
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
  const mk = (el, key, zOpen, w, h, thick) => ({ el, key, zOpen, w, h, thick, sheet: el.querySelector('.fxx-sheet'),
    edge: el.querySelector('.fxx-edge'), face: el.querySelector('.fxx-face'), img: el.querySelector('.fxx-thing'),
    lab: sec.querySelector(`.fxx-lab[data-k="${key}"]`), ph: Math.random() * 6.28, hz: 0.32 + Math.random() * 0.16, show: -1, a: 0, v: 0 });
  sec.querySelectorAll('.fxx-layer').forEach((el) => {
    const k = el.dataset.k;
    if (k === 'screen') layers.push(mk(el, k, P.T + 5 * GAP + SGAP, GW, GH, 0.008));
    else layers.push(mk(el, k, P.T + (5 - ORDER.indexOf(k)) * GAP, SW, SH, 0.012));
  });
  const L_ = Object.fromEntries(layers.map((l) => [l.key, l]));
  const scrImg = L_.screen.face.querySelector('img');

  // ---------------------------------------------------------------------------------------------- the timeline
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const range = (x, a, b) => clamp((x - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeIn = (t) => t * t * t;
  const out3 = (t) => 1 - Math.pow(1 - t, 3), out4 = (t) => 1 - Math.pow(1 - t, 4);
  const ease2 = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const back = (t) => { const c = 1.45, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  // the explode, in its own hold's progress (0..1 over E): [open from, open to, close from, close to]; the glass
  // first off and last on
  const WIN = { screen: [0.04, 0.2, 0.735, 0.83] };
  ORDER.forEach((k, i) => { WIN[k] = [0.11 + i * 0.044, 0.27 + i * 0.044, 0.62 + (4 - i) * 0.018, 0.715 + (4 - i) * 0.018]; });
  const lift = (k, p) => { const w = WIN[k]; return Math.min(ease(range(p, w[0], w[1])), 1 - easeIn(range(p, w[2], w[3]))); };
  const pop = (a) => (a <= 0.32 ? 0 : back(range(a, 0.32, 0.86)));
  const ONE = 0.825, REST = 0.48;                                                   // REST: the still diagram
  const TD = 0.62, Z0 = 1.5;                                                        // the entrance: touchdown (s), drop (units)
  // the layers ride the scroll on a spring (a quick scroll: they overshoot a little and settle; a slow one: exact);
  // the paper is a floor: a layer (and the glass) lands, it never sinks into the phone
  const OMEGA = 2 * Math.PI * 2.4, ZETA = 0.6;
  const HU = 0.1;                                                                   // the hand-over: the cross-fade's length (u)
  const TOUCH = 0.74, XF = [0.8, 0.92];                                             // the journey's landing (fl): touch, the cross-fade

  // writes only what changed (a frame here touches many small things)
  const set = (el, prop, v) => { const k = `_fx${prop}`; if (el[k] !== v) { el[k] = v; el.style[prop] = v; } };
  const setVar = (el, name, v) => { const k = `_fx${name}`; if (el[k] !== v) { el[k] = v; el.style.setProperty(name, v); } };
  const tog = (el, cls, on) => { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };

  // ---------------------------------------------------------------------------------------------- layout
  // ppu: px per unit with the stack open; Z: the camera's push-in on the shut phone; L = ppu * Z: px per unit as laid
  // out (the stage is laid out at the shut phone's scale and only ever scaled down, so it never draws soft)
  let ppu = 0, Z = 1, L = 0, O = [0, 0], C = [0, 0], Pc = [0, 0], Po = [0, 0], lx = 0, lw = 0, small = false, narrow = false;
  let stageBox = null, ready = false, Hp = 0, E = 1, D = 0, H = 0, A = 0, J = 0, over = -1, near = false, z0 = Z0;
  const vhOf = (name) => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0) / 100;

  function layout() {
    narrow = innerWidth <= 1000 || innerWidth <= innerHeight;
    if (narrow) {                                                                    // the stage starts under the copy
      const hb = head.querySelector('.fxx-h').getBoundingClientRect(), pb = pin.getBoundingClientRect();
      sec.style.setProperty('--fxx-top', `${Math.round(hb.bottom - pb.top + (innerHeight < 700 ? 30 : 40))}px`);
    }
    // (the stage's layout box: offsets, not its rect, which carries the camera)
    stageBox = { x: stage.offsetLeft, y: stage.offsetTop, w: stage.offsetWidth, h: stage.offsetHeight };
    // the holds, in px (css: --fxx-e, --fxx-d, in the small viewport's heights; this pin is that tall)
    Hp = pin.offsetHeight;
    E = Math.max(1, vhOf('--fxx-e') * Hp);
    J = journey ? Math.max(1, vhOf('--fxx-j') * Hp) : 0;
    D = still || !RL ? 0 : vhOf('--fxx-d') * Hp;
    H = D * 0.56; A = D - H;
    // the opened stack's extent (units, screen axes, from the origin): the body's picture and the glass at the top
    const b = PICS.body, xs = [-b.ox / R, (b.w - b.ox) / R], ys = [-b.oy / R, (b.h - b.oy) / R];
    for (const [x, y] of OUT_G) { const s = scr(x, y, L_.screen.zOpen); xs.push(s[0]); ys.push(s[1]); }
    const x0 = Math.min(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const right = Math.max(...OUT_G.map((p) => p[0]));                               // the layers' right-most edge
    const small_ = innerWidth <= 600;                                                // a phone: the labels' own compact style
    lw = small_ ? Math.min(150, Math.max(118, stageBox.w * 0.4)) : Math.min(300, Math.max(210, stageBox.w * 0.32));
    const lead = small_ ? 26 : narrow ? 48 : 64;
    // the labels start a lead's length right of the layers; the body's shadow may run under them
    const wUnits = right - x0;
    ppu = Math.min(stageBox.h / (y1 - y0), (stageBox.w - lw - lead) / wUnits, small_ ? 230 : 330);
    const total = wUnits * ppu + lead + lw;
    // O: where the world's origin (the phone's centre on the paper) is with the stack open, in the stage's px
    O = [Math.max(0, (stageBox.w - total) / 2) - x0 * ppu, (stageBox.h - (y1 - y0) * ppu) / 2 - y0 * ppu];
    lx = O[0] + right * ppu + lead;
    // the camera: shut, the phone alone, larger, in the middle of the stage; open, the whole stack
    const bw = b.w / R, bh = b.h / R;
    Z = still ? 1 : clamp(Math.min(stageBox.w * (narrow ? 0.84 : 0.6) / (bw * ppu), stageBox.h * (narrow ? 0.66 : 0.56) / (bh * ppu)), 1, 2.2);
    L = ppu * Z;
    C = [stageBox.w / 2, stageBox.h / 2];
    Pc = [(b.w / 2 - b.ox) / R, (b.h / 2 - b.oy) / R];                               // the shut phone's picture, its middle
    Po = [(C[0] - O[0]) / ppu, (C[1] - O[1]) / ppu];                                 // what the open camera centres on
    // the entrance's drop: from above the screen on desktops; on phones and upright tablets the copy is above the
    // stage, so the phone falls only through the room between them (it never crosses the headline)
    z0 = narrow ? clamp((C[1] - L * bh / 2 - 6) / (cE * L), 0.35, Z0) : Z0;
    sec.style.setProperty('--fxx-lw', `${Math.round(lw)}px`);
    // the pictures: the render's pixels -> CSS px (the smaller set where it is drawn small), laid out round (0, 0)
    const dpr = Math.min(3, devicePixelRatio || 1);
    small = L * dpr <= R * VIEW.small;                                               // (never drawn larger than rendered)
    const s = L / R;
    const place = (img, pic, fixed) => {
      const want = fixed ? img.dataset.src : img.dataset.src.replace(/(-s)?\.webp$/, small ? '-s.webp' : '.webp');
      if (img.dataset.want !== want) { img.dataset.want = want; if (near) img.src = want; }
      Object.assign(img.style, { width: `${pic.w * s}px`, height: `${pic.h * s}px`, left: `${-pic.ox * s}px`, top: `${-pic.oy * s}px`,
        transformOrigin: `${pic.ox * s}px ${pic.oy * s}px` });
    };
    place(bodyImg, PICS.body); place(shImg, PICS.body); place(softImg, PICS['body-soft'], true);
    // the window's light: a pool on the paper round the phone, toward the window (up and left)
    const lc = scr(-0.32, 0.34, 0), Rl = 2.05 * L;
    Object.assign(light.style, { width: `${2 * Rl}px`, height: `${2 * Rl * sE}px`, left: `${lc[0] * L - Rl}px`, top: `${lc[1] * L - Rl * sE}px` });
    const rr = 1.5 * L;
    for (const r of rings) Object.assign(r.style, { width: `${2 * rr}px`, height: `${2 * rr}px`, left: `${-rr}px`, top: `${-rr}px` });
    const m = `matrix(${MAT.map((v) => v.toFixed(5)).join(',')},0,0)`;
    for (const l of layers) {
      if (l.img) place(l.img, PICS[l.key]);
      const w = l.w * L, h = l.h * L;
      for (const el of [l.edge, l.face]) Object.assign(el.style, { width: `${w}px`, height: `${h}px`, left: `${-w / 2}px`, top: `${-h / 2}px` });
      // the face lies at the layer's height (set by the move); its edge a sheet's thickness lower
      l.face.style.transform = `translate3d(0, ${(-P.T * cE * L).toFixed(2)}px, 0) ${m}`;
      l.edge.style.transform = `translate3d(0, ${(-(P.T - l.thick) * cE * L).toFixed(2)}px, 0) ${m}`;
      // the label's hairline lands on the layer's right-most point (labels show only with the camera pulled back)
      const [ax, ay] = (l.key === 'screen' ? OUT_G : OUT_L).reduce((m_, q_) => (q_[0] > m_[0] ? q_ : m_), [-9, 0]);
      const sp = scr(ax, ay, P.T);
      l.anchor = [sp[0] * L, sp[1] * L];                                             // (layout px, the layer at rest)
      if (l.lab) {
        l.lab.style.left = `${stageBox.x + lx}px`;
        l.lab.style.setProperty('--lw', `${Math.max(8, lx - (O[0] + sp[0] * ppu))}px`);
        l.lab.style.opacity = '1';
        l.show = -1;
      }
    }
    if (RL) layoutReel();
    ready = true;
    sec.dispatchEvent(new CustomEvent('fxx:layout'));                                  // (js/fx-journey.js: where the phone lies)
    frame(performance.now(), true);
  }

  // the reel: its first phone's size (the 3D phone that carries the hand-over is made that size, or larger where the
  // shut phone is: it is only ever scaled down), where the others are dealt from, how far it is pulled sideways
  function layoutReel() {
    const ph = RL.phones[0];
    RL.w1 = ph.offsetWidth; RL.h1 = ph.offsetHeight;
    RL.s0 = 0.715 * L / RL.w1;
    RL.kp = Math.max(1, RL.s0);
    Object.assign(RL.proxy.style, { width: `${RL.w1 * RL.kp}px`, height: `${RL.h1 * RL.kp}px` });
    // where the phones are, in the track's own px (the track is their offsetParent: it has will-change: transform)
    // and the track in the pin's; the camera's origin: the first phone's left, its middle
    RL.x = RL.items.map((li) => li.offsetLeft);
    RL.cx = RL.x.map((x) => x + RL.w1 / 2);
    RL.midY = RL.phones[0].offsetTop + RL.h1 / 2;
    RL.tx0 = RL.track.offsetLeft; RL.ty0 = RL.track.offsetTop;
    RL.pinW = RL.pin.clientWidth;
    const rowW = RL.x[RL.x.length - 1] + RL.w1 - RL.x[0];
    RL.zoom = Math.min(1, (RL.pinW - 2 * (RL.tx0 + RL.x[0])) / rowW);
    RL.cam = RL.zoom < 0.8;                                                          // (the row does not fit: phones, tablets)
    RL.track.style.transformOrigin = `${RL.x[0]}px ${RL.midY}px`;
    // pulled back, the row is centred in the room under the headline (what of the pin is on the screen)
    const hd = RL.pin.querySelector('.ap-screens-head'), top = hd.offsetTop + hd.offsetHeight + 12;
    RL.camY = (top + Math.min(RL.pin.offsetHeight, innerHeight)) / 2 - (RL.ty0 + RL.midY);
    pull();
  }
  // desktops and tablets: the reel is pulled past sideways while its section holds on after the hand-over (as app.js
  // did before this section took it over); phones swipe it
  function pull() {
    // (the row's own width: not its overflow, which a phone's skewed shadow can stretch)
    const o = !still && D && innerWidth > 760 ? Math.max(0, RL.track.offsetWidth - RL.reel.clientWidth) : 0;
    if (o === over) return;
    const first = over < 0;
    over = o; rs.style.setProperty('--fxx-over', `${over}px`);
    if (!first) window.ScrollTrigger?.refresh();
  }

  // ---------------------------------------------------------------------------------------------- the move
  let s = 0, sS = 0, last = 0, raf = 0, vis = false, rvis = false, one = false, apart = false;
  let settle = 0, amp = 0.012;                                                       // the settle: when, how hard
  let te = -1, entered = still || journey, frozen = false;                           // the entrance: its clock (s), done
  let flWas = 0, ringT = 0;                                                          // (the journey's landing: rings on the touch)
  // the five's arrival (see arrival()): which way, b's clock, their own poses
  const AV = ['a', 'b', 'c'].includes(q.get('fxarrive')) ? q.get('fxarrive') : 'a';
  const TB = 2.3, NAT0 = { rx: 0.035, ry: 0.1, rz: 0, ex: 0, ey: 0 };
  const RZJ = [0, 0.05, -0.04, 0.06, -0.05, 0.03];                                   // (b: each print lies a little askew)
  let tb = 0, tbSnap = false, tbHold = null;

  const stats = { frames: 0, ms: 0, max: 0 };
  function frame(now, force) {
    raf = 0;
    if (!ready) return;
    const t0 = performance.now();
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const tr = track.getBoundingClientRect();
    s = -tr.top;
    let busy = false;
    if (still) sS = REST * E;
    else {
      if (Math.abs(s - sS) > 2.5 * Hp) { sS = s; tbSnap = true; }                    // a jump (a link, a reload): no scrub through
      sS += (s - sS) * (1 - Math.exp(-dt * 11));
      if (Math.abs(s - sS) < 0.3) sS = s; else busy = true;
    }
    const sx = sS - J;                                                               // (the journey: its landing comes first)
    const fl = journey ? clamp(sS / J) : 1;                                          // the landing
    const pe = still ? REST : clamp(sx / E);                                         // the explode
    const u = D ? clamp((sx - E) / H) : 0;                                           // the hand-over
    const w = D ? clamp((sx - E - H) / A) : 1;                                       // the reel's phones arriving
    const t = now / 1000;
    // (every read of the layout here, before this frame writes anything)
    const handing = RL && D && u > 0 && u < 1 && RL.proxy.__p3d;
    const rects = handing ? [RL.pin.getBoundingClientRect(), pin.getBoundingClientRect(), RL.phones[0].getBoundingClientRect()] : null;
    const swiped = RL && D && (w < 1 || RL.busy) && innerWidth <= 760 && RL.reel.scrollLeft > 0;
    // b plays on time: forwards once the first phone has landed, backwards once it is lifted again
    if (RL && D && AV === 'b') {
      const fwd = w > 0.015;
      if (tbHold !== null) tb = tbHold;
      else if (tbSnap) tb = fwd ? TB : 0; else tb = clamp(tb + (fwd ? dt : -dt * 1.3), 0, TB);
      if (tb > 0 && tb < TB) busy = true;
    }
    tbSnap = false;
    // the five's own poses (phone3d's, read now): while they arrive they are driven from lying to exactly these
    if (RL && D && u > 0.78 && (w < 1 || RL.busy)) for (let i = 1; i < RL.items.length; i++) RL.nat[i] = window.__phone3d?.natural(RL.phones[i]) || NAT0;

    // the entrance: once, when the stage is well up the screen; part-way in already (a reload, from below): just there
    if (!entered) {
      if (pe > 0.05 || u > 0) entered = true;
      else if (te < 0 && vis && tr.top < innerHeight * 0.25) te = 0;
      if (te >= 0 && !entered && !frozen) { te += dt * (pe > 0.01 ? 3.5 : 1); busy = true; if (te > 2.6) entered = true; }
    }
    const tE = entered ? 99 : te;
    let zDrop = 0, phOp = 1, contact = 1, soft = 0, softK = 0, scrOn = 1, lightOn = 1;
    if (tE < 0) { phOp = 0; contact = 0; scrOn = 0; lightOn = 0; }
    else if (tE < 99) {
      const f = clamp(tE / TD);
      zDrop = z0 * (1 - f * f);                                                      // falling (gravity: the square)
      phOp = range(tE, 0, narrow ? 0.32 : 0.2);
      contact = range(tE, TD, TD + 0.05);
      soft = tE < TD ? 0.12 + 0.6 * f * f : 0.72 * (1 - out3(range(tE, TD, TD + 0.4)));
      softK = zDrop / Z0;
      scrOn = ease(range(tE, TD + 0.15, TD + 0.6));
      lightOn = ease(range(tE, 0.05, 1.7));
      if (tE >= TD && !settle && !sec.classList.contains('is-landed')) { settle = now; amp = 0.03; }
    }
    if (journey) {
      // the landing: the travelling 3D phone comes down and lies down (js/fx-journey.js); it touches the paper at TOUCH,
      // its contact shadow with it, the soft one under it while it is in the air; then the render comes in over it
      // (the same pose, still: it comes in under the 3D phone, which then goes off it); the rings go out from the touch;
      // the window's light comes up
      phOp = range(fl, XF[0] - 0.03, XF[0]);                                         // (in under it, still covered: never two half-faded phones)
      contact = range(fl, TOUCH - 0.03, TOUCH + 0.02);
      soft = fl > 0.25 && fl < TOUCH + 0.08 ? 0.66 * range(fl, 0.25, 0.5) * (1 - range(fl, TOUCH, TOUCH + 0.08)) : 0;
      softK = 1 - range(fl, 0.3, TOUCH);
      lightOn = ease(range(fl, 0.2, 0.95));
      if (fl >= TOUCH && flWas < TOUCH && !force) ringT = now;                      // (forwards only)
      if (fl < TOUCH - 0.05) ringT = 0;
      flWas = fl;
      tog(sec, 'is-in', fl >= 0.88);                                                // (the copy waits for the phone)
      tog(sec, 'is-landed', fl >= 0.96);
    } else {
      tog(sec, 'is-landed', !still && tE >= TD + 0.7);
      tog(sec, 'is-woke', !still && tE >= TD + 0.1);
    }
    // the hand-over, this side: the 3D phone covers the render and it goes; the contact shadow goes as the phone
    // lifts, a soft one grows and goes as it rises; the light goes with it
    // (u 0..0.1: the 3D phone fades in over the render, both still on the paper; then it lifts)
    const mine = !(RL && u >= HU);
    if (u > 0) {
      const up = ease(range(u, HU, 0.5));
      contact *= 1 - range(u, HU, HU + 0.06);
      soft = 0.72 * range(u, HU, HU + 0.06) * (1 - range(u, HU + 0.08, 0.42));
      softK = up;
      lightOn *= 1 - ease(range(u, 0.2, 0.7));
    }

    // the states the copy follows
    const nApart = !still && pe > 0.06 && pe < 0.66, nOne = still || pe >= ONE;
    if (nApart !== apart) { apart = nApart; tog(sec, 'is-apart', apart); }
    tog(sec, 'is-moved', !still && pe > 0.06);
    if (nOne !== one) {
      one = nOne; tog(sec, 'is-one', one);
      if (stop) { tog(stop, 'is-pending', !one); tog(stop, 'is-landed', one); }
      if (one && !still && !force) { settle = now; amp = 0.012; }                    // it shut: the phone settles once
    }
    tog(sec, 'is-gone', !still && u >= 0.2);                                         // (once the phone is off the paper)
    if (cue) setVar(cue, '--p', range(pe, 0, 0.1).toFixed(3));
    // the settle: a small, quick bounce of the phone as it lands or as the glass does (the film's pop)
    let sy = 0;
    if (settle) {
      const k = (now - settle) / 1000;
      if (k > 0.8) settle = 0; else { sy = Math.sin(k * 26) * Math.exp(-k * 7) * amp * L; busy = true; }
    }
    const phY = -zDrop * cE * L + sy;                                                // the phone's own drop and bounce
    set(bodyImg, 'transform', `translate3d(0, ${phY.toFixed(2)}px, 0)`);
    set(bodyImg, 'opacity', (mine ? phOp : 0).toFixed(3));
    set(shImg, 'opacity', contact.toFixed(3));
    set(softImg, 'opacity', soft.toFixed(3));
    {
      const o = scr(0.16 * softK * Z0, -0.08 * softK * Z0, 0);                       // (the light is up and left)
      set(softImg, 'transform', `translate3d(${(o[0] * L).toFixed(2)}px, ${(o[1] * L).toFixed(2)}px, 0) scale(${(1 + 0.55 * softK).toFixed(4)})`);
    }
    set(light, 'opacity', lightOn.toFixed(3));
    set(scrImg, 'opacity', scrOn.toFixed(3));
    rings.forEach((r, i) => {
      const k = journey ? (ringT ? (now - ringT) / 1000 - i * 0.16 : -1) : tE - TD - i * 0.16;
      if (journey && ringT && k <= 1.2) busy = true;
      if ((journey || tE < 99) && k >= 0 && k <= 1.2) {
        const f = k / 1.2, rad = 0.52 + 0.48 * out3(f);                             // (from under the phone's corners)
        set(r, 'opacity', (0.7 * Math.pow(1 - f, 1.4) * (i ? 0.5 : 1)).toFixed(3));
        set(r, 'transform', `matrix(${rad.toFixed(4)}, 0, 0, ${(rad * sE).toFixed(4)}, 0, 0)`);
      } else set(r, 'opacity', '0');
    });

    // the camera: pushed in on the shut phone, pulled back to hold the opened stack (done before any label shows)
    const cam = ease(clamp(lift('screen', pe) * 1.45));
    const k = Math.pow(Z, -cam);
    const pcx = Pc[0] + (Po[0] - Pc[0]) * cam, pcy = Pc[1] + (Po[1] - Pc[1]) * cam;
    const Tx = C[0] - k * pcx * L, Ty = C[1] - k * pcy * L;
    set(stage, 'transform', `translate3d(${Tx.toFixed(2)}px, ${Ty.toFixed(2)}px, 0) scale(${k.toFixed(5)})`);

    // the layers
    let zTop = P.T;
    for (const l of layers) {
      const A = lift(l.key, pe);
      if (still || force) { l.a = A; l.v = 0; }
      else {
        l.v += (OMEGA * OMEGA * (A - l.a) - 2 * ZETA * OMEGA * l.v) * dt; l.a += l.v * dt;
        if (l.a < 0) { l.a = 0; l.v = 0; }
        if (Math.abs(A - l.a) < 2e-4 && Math.abs(l.v) < 2e-3) { l.a = A; l.v = 0; } else busy = true;
      }
      const a = l.a;
      const bob = still ? 0 : Math.sin(t * l.hz * 6.283 + l.ph) * 0.007 * L * ease(clamp(a * 1.25 - 0.25));
      if (bob) busy = true;
      const dz = (l.zOpen - P.T) * a;
      const dy = -dz * cE * L + bob + (l.key === 'screen' ? phY : 0);
      set(l.el, 'transform', `translate3d(0, ${dy.toFixed(2)}px, 0)`);
      if (l.key !== 'screen') {
        set(l.sheet, 'opacity', clamp(a * 6).toFixed(3));
        const sc = pop(a);
        set(l.img, 'transform', `scale(${sc.toFixed(4)})`);
        set(l.img, 'visibility', sc > 0.001 ? '' : 'hidden');
      } else {
        set(l.el, 'opacity', (mine ? phOp : 0).toFixed(3));
        zTop = P.T + dz;
      }
      if (l.lab) {
        // the ring lands on the layer, the hairline draws from it to the label, then the words come in
        const show = l.key === 'screen' ? clamp((a - 0.7) / 0.3) : clamp((pop(a) - 0.55) / 0.4);
        if (show !== l.show) {
          l.show = show;
          setVar(l.lab, '--lr', back(range(show, 0, 0.32)).toFixed(3));
          setVar(l.lab, '--ld', out3(range(show, 0.14, 0.62)).toFixed(3));
          setVar(l.lab, '--lt', out3(range(show, 0.46, 1)).toFixed(3));
          // (never visibility: hidden: a label must stay reachable by the keyboard while the phone is shut)
          tog(l.lab, 'is-off', show < 0.5);
        }
        set(l.lab, 'transform', `translate3d(0, ${(stageBox.y + Ty + k * (l.anchor[1] + dy)).toFixed(2)}px, 0)`);
      }
    }
    // the corner lines: from the phone's glass plane up to the lifted glass
    const h = (zTop - P.T) * cE * L;
    if (h > 0.5) {
      axp.forEach((pa, i) => {
        const [x, y] = CORNERS[i], s0 = scr(x, y, P.T);
        const X = s0[0] * L, Y = s0[1] * L + phY;
        pa.setAttribute('d', `M${X.toFixed(1)} ${Y.toFixed(1)}V${(Y - h).toFixed(1)}`);
      });
      set(axes, 'opacity', clamp(h / (0.6 * L)).toFixed(3));
    } else set(axes, 'opacity', '0');

    if (RL && D) reel(u, w, phY, rects, swiped);

    const ms = performance.now() - t0;
    stats.frames++; stats.ms += ms; if (ms > stats.max) stats.max = ms;
    if (busy && (vis || rvis)) wake();
    else last = 0;
  }

  // ---------------------------------------------------------------------------------------------- the reel
  function reel(u, w, phY, rects, swiped) {
    const headIn = u >= 0.74;                                                        // (as the phone comes into its place)
    tog(rs, 'fx-hold', !headIn);
    if (RL.stop) { tog(RL.stop, 'is-pending', !headIn); tog(RL.stop, 'is-landed', headIn); }
    // the first phone: the 3D phone stands in for it until the hand-over is done
    const p3 = RL.proxy.__p3d, handing = u > 0 && u < 1;
    set(RL.items[0], 'visibility', u < (p3 ? 1 : 0.05) ? 'hidden' : '');
    tog(RL.proxy, 'is-on', handing);
    if (handing && p3) proxy(u, phY, rects);
    if (swiped) RL.reel.scrollLeft = 0;                                              // (phones: the reel at its start until they have all arrived)
    const ar = arrival(u, w);
    RL.busy = !ar.done;
    tog(rs, 'fx-wait', !ar.done);                                                     // (it lies over this pin: no pointer)
    for (let i = 1; i < RL.items.length; i++) phone(i, ar.st[i]);
    set(RL.items[0], 'zIndex', '10');
    set(RL.caps[0], 'opacity', ar.cap1 < 1 ? ar.cap1.toFixed(3) : '');
    set(RL.caps[0], 'transform', ar.cap1 < 1 ? `translate3d(0, ${((1 - ar.cap1) * 14).toFixed(2)}px, 0)` : '');
    // the camera (narrow screens: pulled back to hold the row) and then (desktops, tablets) the reel pulled past
    // sideways, one px of scroll a px
    const sc = 1 - ar.cam * (1 - RL.zoom), px = over > 0 ? -clamp(s - J - E - D, 0, over) : 0, py = ar.cam * RL.camY;
    set(RL.track, 'transform', sc < 0.99999 || px || Math.abs(py) > 0.01 ? `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(${sc.toFixed(5)})` : '');
    if (RL.beam) {
      const bm = ar.beam;
      if (bm && bm.a > 0.001) {
        const X = RL.tx0 + RL.x[0] + (bm.x - RL.x[0]) * sc, Y = RL.ty0 + RL.midY + py, Wb = RL.w1 * 2.6 * sc, Hb = RL.h1 * 1.5 * sc;
        set(RL.beam, 'transform', `translate3d(${(X - Wb / 2).toFixed(2)}px, ${(Y - Hb / 2).toFixed(2)}px, 0)`);
        set(RL.beam, 'width', `${Wb.toFixed(1)}px`); set(RL.beam, 'height', `${Hb.toFixed(1)}px`);
        set(RL.beam, 'opacity', bm.a.toFixed(3));
      } else set(RL.beam, 'opacity', '0');
    }
  }

  // ---------------------------------------------------------------------------------------------- the five arrive
  // three ways, to compare (?fxarrive=a|b|c; a unless asked):
  //   a  stand up, in a wave (the scroll): they lie face up on the paper in their places, as the first phone lay a
  //      moment ago (the film's camera); one after another each stands up on its bottom edge, its screen waking
  //      under a sweep of the window's light, its shadow rising with it
  //   b  dealt like prints (on time, once the first phone has landed; backwards, in reverse): dealt on to the paper
  //      from the right like the Pin Ring's prints, sliding flat with a little spin, one after another; then all
  //      stand up together and wake
  //   c  turned to the light (the scroll): they stand in their places with their backs to you, like cards dealt face
  //      down; a pool of the window's light runs along the row from the first phone, and as it reaches each one it
  //      turns round to face you, its screen catching the light as it comes round
  // Where the row does not fit (phones, upright tablets) the camera pulls back to hold all six while they arrive
  // and comes back to the first; their captions rise as it does.
  function arrival(u, w) {
    const st = [], cap = (x) => out3(clamp(x)), n = RL.items.length;
    const nat = (i) => RL.nat[i] || (RL.nat[i] = window.__phone3d?.natural(RL.phones[i]) || NAT0);
    let cam = 0, cap1 = 1, beam = null, done = true;
    if (AV === 'b') {
      const t = tb;
      cam = RL.cam ? ease(range(t, 0, 0.4)) * (1 - ease(range(t, 1.95, TB))) : 0;
      const sc = 1 - cam * (1 - RL.zoom), xv = RL.x[0] + (RL.pinW - RL.tx0 - RL.x[0]) / sc;   // the screen's right edge
      for (let i = 1; i < n; i++) {
        const a = 0.25 + (i - 1) * 0.12, d = out3(range(t, a, a + 0.6));
        const g = 1.15 + (i - 1) * 0.05, e = ease2(range(t, g, g + 0.55));
        const sd = standing(nat(i), e, RZ0 + RZJ[i] + 0.2 * (1 - d));                // (it spins into its skew as it slows)
        const k = range(t, g + 0.3, g + 0.75);
        st[i] = { op: range(t, a, a + 0.05), tx: (xv - RL.x[i] + RL.w1 * 0.45) * (1 - d), ty: sd.ty, pose: e < 1 ? sd.pose : null,
          scr: 1, sweep: k, cast: range(e, 0.3, 1), lie: 1 - e,
          cap: RL.cam ? cap(range(t, 2.0, TB)) : cap(range(t, g + 0.6, g + 0.9)) };
      }
      cap1 = RL.cam ? cap(range(t, 2.0, TB)) : cap(range(t, 0.05, 0.4));
      done = t >= TB;
    } else if (AV === 'c') {
      cam = RL.cam ? ease(range(w, 0, 0.14)) * (1 - ease(range(w, 0.86, 1))) : 0;
      const b = range(w, RL.cam ? 0.12 : 0.02, RL.cam ? 0.84 : 0.9);
      const bx = RL.cx[0] + (RL.cx[n - 1] + RL.w1 * 0.7 - RL.cx[0]) * b;
      for (let i = 1; i < n; i++) {
        // (its back to you, the light comes, it turns round to face you: through its edge, its screen to the light)
        const lit = range(bx - RL.cx[i], -0.55 * RL.w1, 0.3 * RL.w1), e = ease(lit), N = nat(i);
        st[i] = { op: w > 0 ? 1 : ease(range(u, 0.82, 0.98)), tx: 0, ty: 0, pose: e < 1 ? { ...N, ry: N.ry - Math.PI * (1 - e), lens: 3.1, snap: true } : null,
          scr: 1, sweep: range(lit, 0.45, 1), cast: range(e, 0.5, 1), lie: 0,
          cap: RL.cam ? cap(range(w, 0.88, 1)) : cap(range(lit, 0.75, 1)) };
      }
      cap1 = RL.cam ? cap(range(w, 0.88, 1)) : cap(range(w, 0, 0.12));
      beam = { x: bx, a: b > 0 && b < 1 ? Math.pow(Math.sin(Math.PI * b), 0.6) * 0.95 : 0 };
      done = w >= 1;
    } else {
      cam = RL.cam ? ease(range(w, 0, 0.14)) * (1 - ease(range(w, 0.86, 1))) : 0;
      const s0 = RL.cam ? 0.14 : 0.04, step = RL.cam ? 0.1 : 0.12, dur = RL.cam ? 0.3 : 0.4;
      for (let i = 1; i < n; i++) {
        const a = s0 + (i - 1) * step, e = ease2(range(w, a, a + dur)), sd = standing(nat(i), e);
        st[i] = { op: w > 0 ? 1 : ease(range(u, 0.82, 0.98)), tx: 0, ty: sd.ty, pose: e < 1 ? sd.pose : null,
          scr: 1, sweep: range(e, 0.45, 1), cast: range(e, 0.3, 1), lie: 1 - e,
          cap: RL.cam ? cap(range(w, 0.88, 1)) : cap(range(w, a + dur * 0.8, a + dur + 0.08)) };
      }
      cap1 = RL.cam ? cap(range(w, 0.88, 1)) : cap(range(w, 0, 0.12));
      done = w >= 1;
    }
    return { st, cam, cap1, beam, done };
  }
  // lying face up (the film's camera: tipped back 58 degrees, a near-orthographic lens) -> its own pose; and how far
  // its middle drops so that its bottom edge stays on the paper (it stands up on that edge, as a print does)
  const lensAt = (e) => 1 / (1 / LENS0 + (1 / 3.1 - 1 / LENS0) * e);
  const baseY = (rx, lens) => { const h = RL.h1, Pp = lens * h, f = -rx; return (h / 2) * Math.cos(f) * Pp / (Pp - (h / 2) * Math.sin(f)); };
  function standing(N, e, roll = RZ0) {
    const pose = { rx: RX0 + (N.rx - RX0) * e, ry: N.ry * e, rz: roll * (1 - e), ex: N.ex * e, ey: N.ey * e, lens: lensAt(e), snap: true };
    return { pose, ty: baseY(N.rx, 3.1) - baseY(pose.rx, pose.lens) };
  }
  // one of the five, this frame: where it is, its pose (driven, or its own again), its screen, its shadows, its caption
  function phone(i, q_) {
    const li = RL.items[i], el = RL.phones[i], p = el.__p3d;
    set(li, 'opacity', q_.op >= 1 ? '' : q_.op.toFixed(3));
    set(li, 'transform', q_.tx || Math.abs(q_.ty) > 0.01 ? `translate3d(${q_.tx.toFixed(2)}px, ${q_.ty.toFixed(2)}px, 0)` : '');
    set(li, 'zIndex', String(10 - i));
    setVar(li, '--fxr-ty', `${q_.ty.toFixed(2)}px`);
    setVar(li, '--fxr-cast', q_.cast.toFixed(3));
    setVar(li, '--fxr-lie', q_.lie.toFixed(3));
    if (p) {
      if (q_.pose) { p.force = q_.pose; window.__phone3d?.render(el); }
      else if (p.force) { p.force = null; window.__phone3d?.wake(); }               // (let go at its own pose: it does not move)
    }
    if (RL.imgs[i]) set(RL.imgs[i], 'opacity', q_.scr >= 1 ? '' : q_.scr.toFixed(3));
    const sw = RL.sweeps[i];
    if (sw) {
      if (q_.sweep > 0 && q_.sweep < 1) {
        set(sw, 'opacity', Math.sin(Math.PI * q_.sweep).toFixed(3));
        set(sw, 'transform', `translate3d(${(-40 + 76 * q_.sweep).toFixed(2)}%, 0, 0)`);
      } else set(sw, 'opacity', '0');
    }
    const c = q_.cap;
    set(RL.caps[i], 'opacity', c < 1 ? c.toFixed(3) : '');
    set(RL.caps[i], 'transform', c < 1 ? `translate3d(0, ${((1 - c) * 14).toFixed(2)}px, 0)` : '');
  }

  // the 3D phone, from the render's pose to the first phone's: one continuous object
  function proxy(u, phY, [pr, mr, r1]) {
    const p3 = RL.proxy.__p3d, to = RL.phones[0].__p3d?.x || { rx: 0.035, ry: 0.1, rz: 0, ex: 0, ey: 0 };
    // from: the shut phone's glass on the stage (the camera on the shut phone: scale 1); to: the first phone's middle
    const g = scr(0, 0, P.T);
    const x0 = mr.left + stageBox.x + C[0] + (g[0] - Pc[0]) * L - pr.left;
    const y0 = mr.top + stageBox.y + C[1] + (g[1] - Pc[1]) * L + phY - pr.top;
    const x1 = r1.left + r1.width / 2 - pr.left, y1 = r1.top + r1.height / 2 - pr.top;
    const e = ease2(range(u, HU, 0.95));
    // the path: straight up off the paper first, then across, gliding into its place level (a cubic curve)
    const ax = x0, ay = y0 - innerHeight * 0.1, bx = x1 + (x0 - x1) * 0.3, by = y1, f = 1 - e;
    const X = f * f * f * x0 + 3 * f * f * e * ax + 3 * f * e * e * bx + e * e * e * x1;
    const Y = f * f * f * y0 + 3 * f * f * e * ay + 3 * f * e * e * by + e * e * e * y1;
    // its size: the shut phone's to the reel phone's, coming a little toward you on the way
    const a0 = Math.log(RL.s0 / RL.kp), a1 = Math.log(1 / RL.kp);
    const sc = Math.exp(a0 + (a1 - a0) * e) * (1 + 0.05 * Math.sin(Math.PI * e));
    const W = RL.w1 * RL.kp, Hh = RL.h1 * RL.kp;
    set(RL.proxy, 'transform', `translate3d(${(X - W / 2).toFixed(2)}px, ${(Y - Hh / 2).toFixed(2)}px, 0) scale(${sc.toFixed(5)})`);
    set(RL.proxy, 'opacity', ease(range(u, 0, HU * 0.9)).toFixed(3));
    setVar(RL.proxy, '--fxx-cast', range(u, 0.8, 1).toFixed(3));
    // its pose: stands up (tipped back 58 degrees -> the reel's), turns straight (its turn on the paper -> none),
    // swings toward where it is going and back, the studio's light running once along its band; the lens from near
    // orthographic (the film's camera) to the site's long lens
    const eR = ease2(range(u, HU, 0.8)), eZ = ease2(range(u, HU, 0.72)), eL = ease2(range(u, HU, 0.9));
    const dir = Math.sign(x1 - x0) || -1, arc = Math.sin(Math.PI * e);
    p3.force = {
      rx: RX0 + (to.rx - RX0) * eR,
      ry: RY0 + (to.ry - RY0) * e + 0.36 * dir * arc,
      rz: RZ0 + (to.rz - RZ0) * eZ,
      ex: to.ex * e + 0.9 * arc,
      ey: to.ey * e,
      lens: 1 / (1 / LENS0 + (1 / 3.1 - 1 / LENS0) * eL),
      snap: true,
    };
    window.__phone3d?.render(RL.proxy);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }

  // ---------------------------------------------------------------------------------------------- wiring
  if (still) {
    sec.classList.add('is-still');
    if (RL && !reducedMQ.matches) RL.reel.style.overflowX = 'auto';                   // (?fxxstill: the test view, not the reel's own)
  } else if (RL) {
    // the reel waits out of sight until the hand-over (no flash if the page opens down there: the first frame sets it)
    rs.classList.add('fx-wait', 'fx-hold', `fxr-${AV}`);
    RL.nat = []; RL.busy = true;
    RL.imgs = RL.phones.map((el) => el.querySelector('img'));
    // each screen's wake (a sweep of the window's light on its glass) and each phone's shadow while it lies on the paper
    RL.sweeps = RL.phones.map((el, i) => {
      if (!i) return null;
      const lie = document.createElement('span'); lie.className = 'fxr-lie'; lie.setAttribute('aria-hidden', 'true'); el.prepend(lie);
      const gl = el.querySelector('.p3d-glare'); if (!gl) return null;
      const sw = document.createElement('i'); sw.className = 'fxr-wake'; gl.append(sw); return sw;
    });
    if (AV === 'c') { RL.beam = document.createElement('i'); RL.beam.className = 'fxr-beam'; RL.beam.setAttribute('aria-hidden', 'true'); RL.pin.insertBefore(RL.beam, RL.reel); }
    RL.items.forEach((li, i) => { li.style.zIndex = String(10 - i); if (i) li.style.opacity = '0'; else li.style.visibility = 'hidden'; });
    RL.caps.forEach((c) => { c.style.opacity = '0'; });
  }
  const load = () => { for (const img of sec.querySelectorAll('.fxx-stage img')) if (!img.src || img.dataset.want && !img.src.endsWith(img.dataset.want)) img.src = img.dataset.want || img.dataset.src; };
  new IntersectionObserver((es) => { if (es[0].isIntersecting && !near) { near = true; load(); } }, { rootMargin: '1600px 0px' }).observe(sec);
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; if (vis) wake(); }, { rootMargin: '40px 0px' }).observe(sec);
  if (RL) new IntersectionObserver((es) => { rvis = es[0].isIntersecting; if (rvis) wake(); }, { rootMargin: '40px 0px' }).observe(rs);
  // the problem's headline rises as the section comes up (as the page's other headlines do)
  // (the journey: the copy waits for the phone to land; frame() says when)
  if (!journey) new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { sec.classList.add('is-in'); io.disconnect(); } }, { rootMargin: '0px 0px -30% 0px' }).observe(head);
  addEventListener('scroll', wake, { passive: true });
  let rt = 0, lastW = innerWidth;
  const relayout = () => { clearTimeout(rt); rt = setTimeout(layout, 120); };
  // (touch: the address bar's show and hide resizes the window, not the small viewport this is built on)
  addEventListener('resize', () => { if (!matchMedia('(pointer: coarse)').matches || innerWidth !== lastW) { lastW = innerWidth; relayout(); } });
  new ResizeObserver(relayout).observe(pin);
  // the keyboard: a label reached while it is not shown (the phone shut, or only part open) brings the scroll to
  // where the stack is open; the reel reached before its phones have arrived brings the scroll to where they have
  const toS = (v) => {
    const y = track.getBoundingClientRect().top + scrollY + v;
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
  };
  sec.querySelector('.fxx-labels').addEventListener('focusin', (e) => {
    if (still || !e.target.closest('.fxx-lab')?.classList.contains('is-off')) return;
    toS(J + REST * E);
  });
  if (RL && !still) RL.reel.addEventListener('focusin', () => { if (s - J < E + D - 2 || RL.busy) { tbSnap = true; toS(J + E + D + 2); } });
  (document.fonts?.ready || Promise.resolve()).then(layout);
  window.__fxx = { get p() { return clamp((sS - J) / E); }, get s() { return sS; }, get E() { return E; }, get D() { return D; }, get H() { return H; },
    get J() { return J; }, get fl() { return journey ? clamp(sS / J) : 1; }, journey, TOUCH, XF,
    // (js/fx-journey.js) where the shut phone's glass lies while this pin holds (its top at the screen's): its middle
    // on the screen and its width (px), at the camera's start (pushed in on it), the pose the render is seen in
    lie() {
      if (!ready) return null;
      const g = scr(0, 0, P.T), pr = pin.getBoundingClientRect();
      return { x: pr.left + stageBox.x + C[0] + (g[0] - Pc[0]) * L, y: stageBox.y + C[1] + (g[1] - Pc[1]) * L, w: 0.715 * L,
        pose: { rx: RX0, ry: RY0, rz: RZ0, ex: 0, ey: 0, lens: LENS0 } };
    },
    get A() { return A; }, get ppu() { return ppu; }, get Z() { return Z; }, get te() { return te; }, get entered() { return entered; },
    get over() { return over; }, get AV() { return AV; }, get tb() { return tb; }, layout, layers, stats, toS, RL,
    // (tests: hold the entrance at a moment, or let it run again from there)
    holdB(t) { tbHold = t; wake(); },
    entry(t, hold = true) { te = t; entered = false; frozen = hold; settle = 0; sec.classList.remove('is-landed', 'is-woke'); wake(); } };
})();
