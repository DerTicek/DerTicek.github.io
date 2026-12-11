// VIBEZ loader: the logo sting (VIBEZ/logo-sting/, the boss's logo animation) as the page's loading screen.
//
//   <div id="vz-loader"></div><script src="../../assets/loader/loader.js"></script>     first thing in <body>
//
// The old intro, back on the site (Adrian, 8 Dec: "I choose the old intro animation - let's put that to the main
// website"): the loader from before "Intro, the merge" (6 Dec). The merged one is kept in tools/hero_alone/new-intro/.
//
// What it does, in the order seen:
//   enter  the page's own ground; a mint dot appears where the seal will be and the teal paper opens out of it as a
//          round window with a mint rim, over the whole screen.
//   sting  the sting's 3D part plays on the paper (sting.webm / sting-hevc.mp4: the wordmark cut up to the hand-over,
//          rendered at 60 fps, 1136 x 1200 at 1.33x scale: the seal settles, the six feature tiles drop in, it becomes
//          the dot and glides to its place).
//   logo   on the video's last frame the drawn logo takes over on the same pixel (the sting's own hand-over, frame 52)
//          and "vibez" writes itself out: the film's end card, drawn here (crisp at any size).
//   leave  once the page is ready, the logo folds back into its dot (the write-out backwards), the dot hops to the
//          page's subject and opens there like a lens: the paper falls back from a widening window with a mint rim and
//          the page comes forward through it. The same hand-off as the logo intros on the films (logo-sting/intro/).
// While the page is not ready yet the finished logo holds and its dot gives the seal's little pulse. A click, a tap or
// Esc skips to the leave. Reduced motion: the still logo on the paper, then a fade. ?embed, ?noloader: no loader.
//
// For the page (window.VZLoader, there before any module runs):
//   VZLoader.go          a promise: resolves when the window starts to open. Start the page's intro then.
//   VZLoader.idle        a promise: resolves while nothing here moves (the cover is the page's still ground). The page
//                        starts then; its heavy start (WebGL, shaders: a 50-250 ms task) would stutter the paper and drop
//                        frames of the sting, so the paper only comes in once the page has called set() and then run 6
//                        smooth frames in a row (its first render, with its shader compiles, is done), or after 1 s.
//   VZLoader.set({ focus: () => ({ x, y }), lift: element, ready: promise })
//                        focus: where the dot lands and opens (viewport px, asked as the hop starts; default: middle)
//                        lift: the element that comes forward through the window (scaled 0.92 -> 1 about the focus)
//                        ready: the loader leaves when every promise given has settled (and the fonts and the DOM),
//                        never later than 7 s after it started
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const host = document.getElementById('vz-loader');
  // (the folder of the sting's files: the script's own, or data-src when the page carries it inline,
  // tools/inline_first_paint.py; against the page's <base> when it has one, as a src would be)
  const cs = document.currentScript;
  const here = cs ? new URL('.', new URL(cs.getAttribute('src') || cs.dataset.src || '', document.baseURI)).href : '';
  let opened = false, openGo;
  const go = new Promise((r) => { openGo = r; });
  const release = () => { if (!opened) { opened = true; openGo(); } quiet(); };
  let quietGo;
  const idle = new Promise((r) => { quietGo = r; });
  const quiet = () => quietGo();
  const cfg = { focus: null, lift: null };
  let pending = 0, registered = false, regAt = 0;
  const api = window.VZLoader = {
    go, idle, active: false,
    set(o = {}) {
      if (!registered) { registered = true; regAt = performance.now(); }
      if (o.focus) cfg.focus = o.focus;
      if (o.lift) cfg.lift = o.lift;
      if (o.ready) { pending++; Promise.resolve(o.ready).catch(() => {}).then(() => { pending--; }); }
    },
    skip: () => skip(),
    get phase() { try { return phase; } catch (e) { return 'off'; } },   // (for tests)
  };
  // (arriving from another page of the site: the page transition opens the page instead; see css/site.css)
  let inSite = false;
  try {
    const pt = JSON.parse(sessionStorage.getItem('vz-pt') || 'null');
    inSite = (pt && Date.now() - pt.t < 9000) || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
  } catch (e) {}
  if (!host || inSite || Q.has('embed') || Q.has('noloader') || Q.has('freeze') || !window.Path2D || !window.requestAnimationFrame) {
    if (host) host.remove();
    release();
    return;
  }
  api.active = true;
  quiet();   // the cover is still: the page may start now
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SAVE = !!(navigator.connection && navigator.connection.saveData);
  const SLOW = Math.max(1, parseFloat(Q.get('vzslow')) || 1);   // (for tests: everything n times slower)
  // a phone (a touch screen whose short side is under 760 css px; proto/d1-paper/js/phone-gate.js decides the same way)
  const PHONE = matchMedia('(pointer: coarse) and (hover: none)').matches && Math.min(screen.width, screen.height) < 760;

  // ---------------------------------------------------------------- the sting's plan (logo-sting/sting/plan.py)
  const SIZE = 1080, FPS = 30;
  const K = 600 / 565, LOGO_LEFT = (SIZE - 600) / 2, LOGO_TOP = (SIZE - 245 * K) / 2;
  const DOT = [LOGO_LEFT + 82.36 * K, LOGO_TOP + 80.54 * K], DOT_R = 34.52 * K / 2;   // (327.5, 495.4), r 18.3
  const SEAL = [540, 530];                                    // where the seal settles
  // the video: only the part of the square the 3D ever uses (102-937 x 111-990), rendered at 1440 / 1080 of the square's
  // scale (sting.py --final60 --res 1440 --box 124,136,1136,1200), so the seal is as sharp as the drawn type on a Retina
  // screen; its box in the square's 1080 px
  const VBOX = [93, 102, 852, 900];
  const T_SWAP = 52 / FPS;                                    // the video's end = plan.F_DOTOFF: the drawn logo takes over
  const CUE = { dot: 1.7213333, arc: 1.7600333, ink: 1.8400333, letters: 1.9600333 };   // plan.T_TYPE
  const T_DONE = CUE.letters + 3 * 0.055 + 0.6;              // the last letter is at rest (2.725)
  const HOLD = 0.2;                                           // the logo stands still this long before it may fold
  const D_FOLD = 0.27;                                        // intro_plan.D_FOLD: the write-out backwards, 3.7x as fast
  const TA = 0.04, DI = 0.42;                                 // the window: shows 0.04 s after the dot lands, opens in 0.42 s
  const ENTER_TA = 0.08, ENTER_DI = 0.42;                     // the paper's window as it comes in
  const T_PLAY = 0.16;                                        // the 3D starts once the window is wider than the seal
  const CAP = 7;                                              // never hold the page longer than this (s from the start)
  const MINT = '#00FFB2', INK = '#FFFFFF';
  const WM = {"ink": ["M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z", "M512.315 207.712L565 126.565H537.446L462.961 242.229H562.275V218.915H518.674C512.618 218.915 508.984 212.556 512.315 207.712Z", "M398.77 125.959C366.372 125.959 343.966 152.907 343.966 185.305C343.966 219.823 367.886 244.349 399.981 244.349C423.599 244.349 442.068 230.723 449.941 208.923H425.415C419.965 217.401 410.579 221.337 399.981 221.337C383.328 221.337 370.611 209.831 367.886 194.086H451.152C451.758 190.453 451.758 188.031 451.758 184.397C451.758 152.907 431.168 125.959 398.77 125.959Z", "M427.535 173.8H368.189C370.611 158.66 383.025 148.365 398.77 148.365C414.515 148.365 424.81 158.66 427.535 173.8Z", "M275.839 125.959C262.213 125.959 248.891 130.804 241.926 139.585V80.844H218.612V242.229H241.926V231.632C249.193 240.11 261.608 244.349 275.839 244.349C310.053 244.349 329.432 216.795 329.432 185.608C329.432 154.421 310.053 125.959 275.839 125.959Z", "M274.022 221.337C258.277 221.337 241.018 209.831 241.018 185.608C241.018 161.385 258.277 148.365 274.022 148.365C293.097 148.365 306.117 166.23 306.117 185.608C306.117 204.987 293.097 221.337 274.022 221.337Z", "M472.65 149.879C472.65 149.879 472.347 149.879 500.506 149.879C506.865 149.577 512.315 144.429 512.315 138.071C512.315 131.712 506.865 126.565 500.506 126.565H472.65C466.291 126.565 461.144 131.712 461.144 138.071C461.144 144.429 466.291 149.577 472.65 149.879Z", "M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z", "M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z", "M171.377 126.565V242.229H194.692V126.565H171.377Z"], "dot": "M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z", "arc": "M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z"};   // logo-sting/type/wordmark.json (viewBox 565 x 245)

  // ---------------------------------------------------------------- easing (the film's)
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  function bez(x1, y1, x2, y2) {
    const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    return (u) => { if (u <= 0) return 0; if (u >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (bx(m) < u) lo = m; else hi = m; } return by((lo + hi) / 2); };
  }
  const OUT = bez(0.16, 1, 0.3, 1), SMOOTH = bez(0.45, 0, 0.15, 1);
  const back = (s) => (u) => { const v = clamp(u) - 1; return 1 + (s + 1) * v * v * v + s * v * v; };
  const BACK13 = back(1.3), BACK17 = back(1.7);
  const easeIO = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const easeOut = (u, p = 3) => 1 - Math.pow(1 - clamp(u), p);
  const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

  // ---------------------------------------------------------------- the drawn logo (type/sting_type.src.html)
  const P = (d) => new Path2D(d);
  // ink sub-paths, in file order: 0 pin right arc, 1 z body, 2+3 e, 4+5 b, 6 z bar, 7 V right, 8 V left, 9 i
  const wm = {
    arcR: P(WM.ink[0]), vR: P(WM.ink[7]), vL: P(WM.ink[8]), i: P(WM.ink[9]),
    b: P(WM.ink[4] + WM.ink[5]), e: P(WM.ink[2] + WM.ink[3]), z: P(WM.ink[1] + WM.ink[6]), arcL: P(WM.arc),
  };
  const PIV = [82, 80.8];
  function drawType(g, t) {          // t: the sting's time (the write-out runs from CUE.dot to T_DONE); not the dot
    if (t < CUE.dot) return;
    const rot = (deg) => { g.translate(PIV[0], PIV[1]); g.rotate(deg * Math.PI / 180); g.translate(-PIV[0], -PIV[1]); };
    const a = OUT((t - CUE.arc) / 0.55);
    if (a > 0) { g.save(); g.globalAlpha = Math.min(1, a * 3); rot(-150 * (1 - a)); g.fillStyle = MINT; g.fill(wm.arcL); g.restore(); }
    const k = OUT((t - CUE.ink) / 0.6);
    g.fillStyle = INK;
    if (k > 0) { g.save(); g.globalAlpha = Math.min(1, k * 3); rot(150 * (1 - k)); g.fill(wm.arcR); g.restore(); }
    [[wm.vL, 0], [wm.vR, 0.05]].forEach(([p, d]) => {
      const u = Math.max(0, BACK13(OUT((t - CUE.ink - d) / 0.55)));
      if (u <= 0) return;
      g.save(); g.translate(PIV[0], PIV[1]); g.scale(u, u); g.translate(-PIV[0], -PIV[1]); g.fill(p); g.restore();
    });
    [[wm.i, 0], [wm.b, 1], [wm.e, 2], [wm.z, 3]].forEach(([p, n]) => {
      const u = OUT((t - CUE.letters - n * 0.055) / 0.6);
      const al = Math.min(1, Math.max(0, u * 2.2 - 0.05));
      if (al <= 0) return;
      g.save(); g.globalAlpha = al; g.translate(-(70 + 26 * n) * (1 - u), 0); g.fill(p, 'evenodd'); g.restore();
    });
  }

  // ---------------------------------------------------------------- the page's ground and the paper
  const bgOf = (el) => { const c = el && getComputedStyle(el).backgroundColor; return c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c) ? c : null; };
  const PAGE = bgOf(document.body) || bgOf(document.documentElement) || '#ffffff';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = `position:fixed;inset:0;z-index:2147483600;background:${PAGE};overflow:hidden;contain:strict;` +
    'touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent';
  document.documentElement.classList.add('vz-loading');
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
  host.appendChild(cv);
  const ctx = cv.getContext('2d');
  const paper = document.createElement('canvas');
  let noiseTile = null;
  function noise() {
    if (noiseTile) return noiseTile;
    noiseTile = document.createElement('canvas'); noiseTile.width = noiseTile.height = 128;
    const n = noiseTile.getContext('2d'), im = n.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 256 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    n.putImageData(im, 0, 0);
    return noiseTile;
  }

  // ---------------------------------------------------------------- layout: the sting's square, centred
  // hw x hh: the cover (the layout viewport); the sting is centred in what is on screen (the visual viewport), which is
  // smaller when a page is wider than a phone's screen
  let hw = 0, hh = 0, vx = 0, vy = 0, vw = 0, vh = 0, dpr = 1, S = 0, X0 = 0, Y0 = 0, k = 1, vBox = null;
  const TINY = !/Apple/.test(navigator.vendor || '');   // (the hidden sting waits as a 1 px box: see the video, below)
  const toScr = (p) => [X0 + p[0] * k, Y0 + p[1] * k];
  function layout() {
    hw = host.clientWidth || innerWidth; hh = host.clientHeight || innerHeight;
    const vv = window.visualViewport;
    vw = vv ? Math.min(vv.width, hw) : hw; vh = vv ? Math.min(vv.height, hh) : hh;
    vx = vv ? clamp(vv.offsetLeft, 0, hw - vw) : 0; vy = vv ? clamp(vv.offsetTop, 0, hh - vh) : 0;
    dpr = Math.min(window.devicePixelRatio || 1, PHONE ? 3 : 2);   // (phones: their own density, so the drawn logo is as crisp as the type; the phone hero pass, 7 Dec)
    S = Math.round(Math.min(vw * 0.94, vh * 0.74, 680));
    X0 = Math.round(vx + (vw - S) / 2); Y0 = Math.round(vy + (vh - S) / 2); k = S / SIZE;
    cv.width = Math.round(hw * dpr); cv.height = Math.round(hh * dpr);
    paper.width = cv.width; paper.height = cv.height;
    // the film's teal paper (logo-sting out/plate_*.png): a soft light from above, a little darker at the corners
    const g = paper.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = 'rgb(5,104,110)'; g.fillRect(0, 0, hw, hh);
    const gx = vx + vw * 0.5, gy = vy + vh * 0.28;
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, Math.hypot(vw, vh) * 0.72);
    gr.addColorStop(0, 'rgb(9,117,123)'); gr.addColorStop(0.5, 'rgb(6,106,112)'); gr.addColorStop(1, 'rgb(3,93,98)');
    g.fillStyle = gr; g.fillRect(0, 0, hw, hh);
    // a dither of about one level, in device pixels: an 8-bit gradient this soft would show bands
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.012;
    g.fillStyle = g.createPattern(noise(), 'repeat'); g.fillRect(0, 0, paper.width, paper.height); g.globalAlpha = 1;
    vBox = { left: (X0 + VBOX[0] * k).toFixed(2) + 'px', top: (Y0 + VBOX[1] * k).toFixed(2) + 'px',
             width: (VBOX[2] * k).toFixed(2) + 'px', height: (VBOX[3] * k).toFixed(2) + 'px' };
    // (11 Dec, the speed pass: hidden, it waits as a 1 px box; it takes its box as it starts to play, see seed below)
    if (vid) Object.assign(vid.style, vidPlayed || !TINY ? vBox : { left: vBox.left, top: vBox.top, width: '1px', height: '1px' });
    dirty = true;
  }

  // ---------------------------------------------------------------- the browser's bars
  // Safari's status bar and address bar take the colour of the page's edges (edge-tint.js looks at them about nine
  // times a second, and the paper only reaches the edges at the very end of its opening: the bars used to turn teal a
  // beat after the page did). So the moment the paper starts to come in, its own colour at the top and the bottom is
  // handed over (window.__vzPaper, 0..1 rgb) and edge-tint.js switches its strips to it at once, while the bars still
  // have the whole opening to follow. Handed back (null) when the paper covers the edges: from there the strips see it.
  // (11 Dec, the speed pass) read back only where the bars are tinted from the page (WebKit: the same test as
  // edge-tint.js); elsewhere nobody reads it, and each read-back stalls the GPU while the paper comes in
  const TINTS = CSS.supports('-webkit-touch-callout', 'none') || (/Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(navigator.userAgent)) || /[?&]edges(&|=|$)/.test(location.search);
  function paperBars(on) {
    let v = null;
    if (on && !TINTS) v = { top: [5 / 255, 104 / 255, 110 / 255], bottom: [5 / 255, 104 / 255, 110 / 255] };
    else if (on) {
      try {
        const g = paper.getContext('2d'), W = paper.width, H = paper.height, off = Math.round(3 * dpr);
        const row = (y) => {
          const d = g.getImageData(0, clamp(y, 0, H - 1), W, 1).data; let r = 0, gg = 0, b = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
          const n = d.length / 4 * 255; return [r / n, gg / n, b / n];
        };
        v = { top: row(off), bottom: row(H - 1 - off) };
      } catch (e) { v = { top: [5 / 255, 104 / 255, 110 / 255], bottom: [5 / 255, 104 / 255, 110 / 255] }; }
    }
    window.__vzPaper = v;
    try { dispatchEvent(new Event('vz-paper')); } catch (e) { /* (an old browser: the strips catch up on their next look) */ }
  }

  // ---------------------------------------------------------------- the sting's 3D part
  let vid = null;
  if (!REDUCED && !SAVE) {
    vid = document.createElement('video');
    vid.muted = true; vid.defaultMuted = true; vid.playsInline = true; vid.preload = 'auto'; vid.disablePictureInPicture = true;
    vid.setAttribute('muted', ''); vid.setAttribute('playsinline', '');
    vid.style.cssText = 'position:absolute;display:block;pointer-events:none;opacity:0';
    // Safari plays only the HEVC file's alpha (it ignores a WebM's); Chrome, Edge and Firefox take the VP9 + alpha WebM
    const apple = /Apple/.test(navigator.vendor || '') && vid.canPlayType('video/mp4; codecs="hvc1"');
    vid.src = here + (apple ? 'sting-hevc.mp4' : 'sting.webm');
    host.appendChild(vid);
    vid.addEventListener('error', () => { vidFailed = true; });
    try { vid.playbackRate = vid.defaultPlaybackRate = 1 / SLOW; } catch (e) {}   // (?vzslow only: Chrome stops at 1/16)
    vid.addEventListener('ended', () => { if (!swapAt) swapAt = performance.now() / 1000 / SLOW; });
    // (11 Dec, the speed pass) The browser counts the largest picture painted while a page loads (Largest Contentful
    // Paint), and this loading screen's sting was that picture: its first frame at full size made the page's own first
    // screen look seconds late to Lighthouse (2-11 s on a simulated phone, where the page's text was there at once). A
    // picture is counted once, at the size of its box when its first frame is painted, hidden or not: so while it waits
    // hidden the video is a 1 px box (layout(), vBox), and it takes its real box in the frame it starts to play. Nothing
    // of it is seen before that, as before; it is just no longer counted. (Not in Safari: it does not count these, and
    // its rules for playing a video it judges hidden are its own; it keeps its box from the start, as before.)
  }
  let vidFailed = !vid, vidPlayed = false, playTr = Infinity;
  // iPhone Safari loads only a video's size and length until it is told to play: it ignores preload (measured in the
  // iOS 26.5 simulator: readyState 1 and the network idle for as long as the loader waited, even from localhost), so on
  // phones the 3D part never had a frame when the paper came in and the intro fell back to the logo alone (Adrian, 8 Dec:
  // "one section of the intro is cut off in phone but visible on desktop"). Where the browser stops loading it short,
  // it plays hidden for a moment and goes back to its first frame; from then on it loads through.
  let primed = false, noAuto = false;
  function prime() {
    primed = true;
    vid.addEventListener('playing', () => { if (!vidPlayed) { vid.pause(); try { vid.currentTime = 0; } catch (e) {} } }, { once: true });
    const p = vid.play();
    if (p && p.catch) p.catch(() => { if (!vidPlayed) noAuto = true; });   // no autoplay (iOS Low Power Mode): the logo alone
  }
  const vReady = () => vid && !vidFailed && (vid.readyState >= 4 || (vid.readyState >= 3 && bufferedTo(vid) >= T_SWAP - 0.05));
  const V_WAIT = 2.5;            // the 3D not ready when the paper is in: wait for it at the seal this long, then the logo alone

  // ---------------------------------------------------------------- state
  const T_BOOT = performance.now() / 1000 / SLOW;
  let phase = 'wait';            // wait -> enter (-> sting) -> logo -> leave -> gone
  let t0 = 0;                    // the paper starts to come in
  let plain = !vid;              // no 3D: the dot appears in its place and the logo writes itself out from it
  let swapAt = 0;                // the video ended (the drawn logo takes over)
  let typeT0 = null;             // the sting's clock for the type: t = now - typeT0
  let leaveAt = 0, twLeave = T_DONE, dFold = D_FOLD, hop = null, openAt = 0, focal = null, lift = null;
  let dirty = true, dcl = document.readyState !== 'loading', fontsOk = !document.fonts, loadedDuringLift = false;
  let skipAt = 0, fadeAt = 0;
  document.addEventListener('DOMContentLoaded', () => { dcl = true; }, { once: true });
  if (document.fonts) document.fonts.ready.then(() => { fontsOk = true; });
  layout();
  addEventListener('resize', layout);
  if (window.visualViewport) visualViewport.addEventListener('resize', layout);
  // a page wider than the screen widens the layout viewport as it is parsed, with no resize event
  const ro = window.ResizeObserver ? new ResizeObserver(() => { if (host.clientWidth !== hw || host.clientHeight !== hh) layout(); }) : null;
  if (ro) ro.observe(host);

  const ready = () => dcl && fontsOk && pending === 0 && (registered || now() - T_BOOT > 3);
  const now = () => performance.now() / 1000 / SLOW;

  // ---------------------------------------------------------------- input: nothing scrolls under it; a tap skips
  const stop = (e) => { if (phase !== 'gone') { e.preventDefault(); e.stopPropagation(); } };
  const KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);
  const onKey = (e) => { if (phase === 'gone') return; if (e.key === 'Escape' || e.key === 'Enter') skip(); if (KEYS.has(e.key)) stop(e); };
  addEventListener('wheel', stop, { passive: false, capture: true });
  addEventListener('touchmove', stop, { passive: false, capture: true });
  addEventListener('keydown', onKey, { capture: true });
  host.addEventListener('pointerdown', () => skip());
  function unlock() {
    removeEventListener('wheel', stop, { capture: true });
    removeEventListener('touchmove', stop, { capture: true });
    removeEventListener('keydown', onKey, { capture: true });
  }
  function skip() {
    if (skipAt || phase === 'leave' || phase === 'gone') return;
    skipAt = now();
    if (phase === 'wait' || REDUCED) { fadeAt = skipAt; release(); }
  }

  // ---------------------------------------------------------------- the leave: where to, and what comes forward
  function pickFocal() {
    let f = null;
    try { f = cfg.focus && cfg.focus(); } catch (e) { f = null; }
    if (!f || !isFinite(f.x) || !isFinite(f.y)) f = { x: vx + vw / 2, y: vy + vh / 2 };
    return [clamp(f.x, vx + vw * 0.06, vx + vw * 0.94), clamp(f.y, vy + vh * 0.08, vy + vh * 0.92)];
  }
  function startLift() {
    const el = cfg.lift;
    if (!el || !el.getBoundingClientRect) return null;
    const r = el.getBoundingClientRect();
    const keep = { transform: el.style.transform, origin: el.style.transformOrigin, will: el.style.willChange };
    el.style.transformOrigin = `${(focal[0] - r.left).toFixed(1)}px ${(focal[1] - r.top).toFixed(1)}px`;
    el.style.willChange = 'transform';
    addEventListener('load', onLoadDuringLift, { once: true });
    return { el, keep };
  }
  function onLoadDuringLift() { loadedDuringLift = true; }
  function endLift() {
    if (!lift) return;
    const { el, keep } = lift;
    el.style.transform = keep.transform; el.style.transformOrigin = keep.origin; el.style.willChange = keep.will;
    removeEventListener('load', onLoadDuringLift);
    if (loadedDuringLift && window.ScrollTrigger) window.ScrollTrigger.refresh();
    lift = null;
  }
  function finish() {
    phase = 'gone';
    release();
    endLift();
    unlock();
    removeEventListener('resize', layout);
    if (window.visualViewport) visualViewport.removeEventListener('resize', layout);
    if (ro) ro.disconnect();
    if (vid) { vid.pause(); vid.removeAttribute('src'); vid.load(); }
    if (window.__vzPaper) paperBars(false);
    host.remove();
    document.documentElement.classList.remove('vz-loading');
    api.active = false;
  }

  // ---------------------------------------------------------------- drawing helpers
  function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill(); }
  // a round window of radius r about (x, y) in what is drawn so far; inside it, a soft shadow of the paper's edge
  function windowAt(x, y, rHole, rOut, ringA, shade, shadeW) {
    if (rOut > 0 && ringA > 0) { ctx.globalAlpha = ringA; ctx.fillStyle = MINT; disc(x, y, rOut); ctx.globalAlpha = 1; }
    if (rHole <= 0) return;
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; disc(x, y, rHole);
    ctx.globalCompositeOperation = 'source-over';
    if (shade > 0.003) {
      const r0 = Math.max(0, rHole - shadeW), gr = ctx.createRadialGradient(x, y, r0, x, y, rHole);
      [0, 0.25, 0.5, 0.75, 1].forEach((s) => gr.addColorStop(s, `rgba(0,0,0,${(shade * smooth(s)).toFixed(4)})`));
      ctx.fillStyle = gr; disc(x, y, rHole);
    }
  }
  const farthest = (x, y) => Math.max(Math.hypot(x, y), Math.hypot(hw - x, y), Math.hypot(x, hh - y), Math.hypot(hw - x, hh - y));
  // the window's radius tr s after it starts: from ra (when it appears) to rb, steady on a log scale (a steady zoom),
  // easing out as it reaches the far corner (intro/comp.py iris_radius)
  const iris = (tr, ta, di, ra, rb) => (tr < ta ? 0 : ra * Math.pow(rb / ra, 1 - Math.pow(1 - clamp((tr - ta) / di), 2)));

  // ---------------------------------------------------------------- one frame
  let lastFrame = now(), lastReal = performance.now(), smoothRun = 0;
  function frame() {
    if (phase === 'gone') return;
    requestAnimationFrame(frame);
    lastFrame = now();
    const real = performance.now();
    smoothRun = real - lastReal < 26 ? smoothRun + 1 : 0;   // frames in a row with nothing long on the main thread
    lastReal = real;
    try { step(); } catch (err) { console.warn('loader', err); finish(); }
  }
  function step() {
    const t = now();
    if (fadeAt) {   // skipped before it started, or reduced motion: a plain fade
      const u = clamp((t - fadeAt) / 0.4);
      host.style.opacity = String(1 - u);
      if (u >= 1) finish();
      return;
    }
    if (vid && !primed && !vidPlayed && !vidFailed && vid.readyState < 3 && vid.networkState === 1) prime();   // (1: idle)
    if (phase === 'wait') {
      if (REDUCED) {
        if (!t0) { t0 = t; drawStill(); }
        if ((ready() && t - t0 > 0.5) || t - T_BOOT > CAP) { fadeAt = t; release(); }
        return;
      }
      const vOk = vReady();
      const booted = (registered && performance.now() - regAt > 50 && smoothRun >= 6) || t - T_BOOT > 1.0;
      if (booted && (vOk || t - T_BOOT > 1.2 || vidFailed || noAuto)) {
        // no 3D, or none that will play: the logo alone (still loading: the paper comes in and its dot waits at the seal)
        if (!vOk && (vidFailed || !vid || noAuto)) plain = true;
        phase = 'enter'; t0 = t; paperBars(true);
        if (plain && vid) vid.style.display = 'none';
        if (plain) typeT0 = t0 + 0.5 - CUE.dot;
      } else return;
    }
    const tr = t - t0;
    // the 3D part: play it once the paper has started to come in and the video has loaded through (until then its
    // dot waits at the seal; after V_WAIT, or with no autoplay, the logo writes itself out alone)
    if (!plain && !vidPlayed && tr >= T_PLAY && phase !== 'leave') {
      if (vReady()) {
        vidPlayed = true; playTr = tr; if (vBox) Object.assign(vid.style, vBox); vid.style.opacity = '1';
        const p = vid.play();
        if (p && p.catch) p.catch(() => { if (!swapAt) { plain = true; vid.style.display = 'none'; typeT0 = t - CUE.dot + 0.05; } });
      } else if (noAuto || vidFailed || tr > T_PLAY + V_WAIT) { plain = true; vid.style.display = 'none'; typeT0 = t - CUE.dot + 0.05; dirty = true; }
    }
    if (!plain && vidPlayed && !swapAt) {
      // a stall or no autoplay (iOS Low Power Mode): give up on the 3D after a while and write the logo out alone
      if (tr - playTr > 1.44 && vid.currentTime === 0) { plain = true; vid.style.display = 'none'; typeT0 = t - CUE.dot + 0.05; }
      else if (vid.ended || vid.currentTime >= T_SWAP - 0.004) swapAt = t;
      else if (tr > playTr + T_SWAP + 3) swapAt = t;
    }
    if (swapAt && typeT0 === null) { typeT0 = swapAt - T_SWAP; vid.style.display = 'none'; }
    if (skipAt && (phase === 'logo')) beginSkip(t);   // (not while the paper is still coming in)
    const tw = typeT0 === null ? -1 : t - typeT0;   // the sting's time for the drawn logo
    if (phase === 'enter' && tr >= ENTER_TA + ENTER_DI) { phase = 'logo'; dirty = true; paperBars(false); }
    if (phase === 'logo' && tw >= T_DONE + HOLD && (ready() || t - T_BOOT > CAP)) { phase = 'leave'; leaveAt = t; twLeave = T_DONE; dFold = D_FOLD; }
    draw(t, tr, tw);
  }
  function bufferedTo(v) { try { const b = v.buffered; return b.length ? b.end(b.length - 1) : 0; } catch (e) { return 0; } }

  function beginSkip(t) {
    // from wherever it is: the 3D (if still on) fades, the logo folds from where it has got to, then the hop and the lens
    const tw = typeT0 === null ? -1 : t - typeT0;
    if (vid && !swapAt && !plain) { vid.style.transition = 'opacity .18s'; vid.style.opacity = '0'; }
    if (typeT0 === null || tw < CUE.dot) { typeT0 = t - CUE.dot; twLeave = CUE.dot; dFold = 0; popAt = t; }
    else { twLeave = Math.min(T_DONE, tw); dFold = D_FOLD * (twLeave - CUE.dot) / (T_DONE - CUE.dot); }
    phase = 'leave'; leaveAt = t + (popAt === t ? 0.16 : 0);
  }
  let popAt = 0;

  function drawStill() {   // reduced motion: the paper and the finished logo
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(paper, 0, 0);
    logoAt(T_DONE, MINT, 1);
  }
  function logoAt(tw, dotFill, dotScale, dotPos) {
    ctx.save();
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * X0, dpr * Y0);
    ctx.save(); ctx.translate(LOGO_LEFT, LOGO_TOP); ctx.scale(K, K); drawType(ctx, tw); ctx.restore();
    if (dotScale > 0) { ctx.fillStyle = dotFill; const p = dotPos || DOT; disc(p[0], p[1], DOT_R * dotScale); }
    ctx.restore();
  }

  function draw(t, tr, tw) {
    const holding = !plain && phase === 'logo' && typeT0 === null && tr - playTr < 0.3;   // the seal's dot, waiting or going
    const moving = phase !== 'logo' || (tw >= 0 && tw < T_DONE + 0.05) || pulse(t) !== 1 || popAt || dirty || holding;
    if (!moving) return;
    dirty = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ---- the paper: coming in, or all over
    if (phase === 'enter') {
      const at = plain ? toScr(DOT) : toScr(SEAL);
      const rb = farthest(at[0], at[1]) + 30;
      const rI = iris(tr, ENTER_TA, ENTER_DI, 6 * k + 2, rb);
      const g = rI > 0 ? Math.log(rI / (6 * k + 2)) / Math.log(rb / (6 * k + 2)) : 0;
      ctx.fillStyle = PAGE; ctx.fillRect(0, 0, hw, hh);
      if (rI > 0) {
        // the paper's shadow on the page, just outside its edge
        const sw = 30 * Math.max(k, 0.5), sa = 0.22 * Math.pow(1 - g, 0.7);
        if (sa > 0.003) {
          const gr = ctx.createRadialGradient(at[0], at[1], rI, at[0], at[1], rI + sw);
          [0, 0.25, 0.5, 0.75, 1].forEach((s) => gr.addColorStop(s, `rgba(0,0,0,${(sa * (1 - smooth(s))).toFixed(4)})`));
          ctx.fillStyle = gr; disc(at[0], at[1], rI + sw);
        }
        const w = (8 * (1 - g) + 1.2) * Math.max(k, 0.5), ringA = 1 - smooth((tr - ENTER_TA - 0.3) / 0.16);
        if (ringA > 0) { ctx.globalAlpha = ringA; ctx.fillStyle = MINT; disc(at[0], at[1], rI + w); ctx.globalAlpha = 1; }
        ctx.save(); ctx.beginPath(); ctx.arc(at[0], at[1], rI, 0, Math.PI * 2); ctx.clip();
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(paper, 0, 0); ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      // the mint dot it opens from: pops in, swells as the window opens, and (with the 3D) gives way to the seal
      const pop = BACK17(clamp(tr / 0.16));
      const sw = 1 + 0.35 * Math.sin(Math.PI * clamp((tr - ENTER_TA) / 0.16));
      const gone = plain ? 0 : smooth((tr - playTr - 0.1) / 0.12);
      const r = DOT_R * k * pop * sw * (1 - gone);
      if (r > 0.2) { ctx.fillStyle = MINT; disc(at[0], at[1], r); }
      if (!plain) return;   // with the 3D the logo comes later
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(paper, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (holding) {   // the 3D still loading: its dot waits at the seal with the seal's little pulse, and goes as it starts
        const r = DOT_R * k * (1 - smooth((tr - playTr - 0.1) / 0.12)) * holdPulse(tr);
        if (r > 0.2) { const at = toScr(SEAL); ctx.fillStyle = MINT; disc(at[0], at[1], r); }
      }
    }

    // ---- the logo: written out, holding, or folding back into its dot
    let twDraw = tw, dotFill = MINT, dotScale = 0, dotPos = null;
    if (tw >= CUE.dot - 1e-6) {
      // the 3D dot renders a hair off mint (35,240,169) and settles to the logo's own colour, as the film
      const dc = plain ? 1 : SMOOTH((tw - CUE.dot) / 0.3);
      dotFill = `rgb(${Math.round(35 * (1 - dc))},${Math.round(240 + 15 * dc)},${Math.round(169 + 9 * dc)})`;
      dotScale = plain ? BACK17(clamp((tw - CUE.dot + 0.5) / 0.16)) : 1;   // plain: it popped in on the paper's way in
      dotScale *= pulse(t);
    }
    if (popAt) { dotScale = BACK17(clamp((t - popAt) / 0.16)); dotFill = MINT; if (t - popAt > 0.2) popAt = 0; }
    if (phase === 'leave') {
      const u = dFold > 0 ? clamp((t - leaveAt) / dFold) : 1;
      twDraw = twLeave - u * (twLeave - CUE.dot) + (u >= 1 ? 1e-4 : 0);
      if (!popAt) { dotFill = MINT; dotScale = 1; }
      const tHop = leaveAt + dFold - (dFold > 0 ? 0.023 : 0);
      if (t >= tHop) {
        if (!hop) {
          focal = pickFocal();
          const p0 = toScr(DOT), dist = Math.hypot(focal[0] - p0[0], focal[1] - p0[1]);
          hop = { p0, dur: clamp(0.24 + Math.max(0, dist - 420) / 3000, 0.24, 0.36), dist };
          openAt = tHop + hop.dur;
        }
        twDraw = -1;
      }
    }
    if (twDraw >= CUE.dot) logoAt(twDraw, dotFill, hop ? 0 : dotScale);
    else if (!hop && dotScale > 0) logoAt(-1, dotFill, dotScale);

    // ---- the hop and the window
    if (hop) {
      const tH = t - (openAt - hop.dur);
      const R = DOT_R * k;
      if (t < openAt) {
        const e = easeIO(tH / hop.dur);
        const [x0, y0] = hop.p0, [x2, y2] = focal;
        const x1 = (x0 + x2) / 2, y1 = (y0 + y2) / 2 - 0.22 * hop.dist;   // a small hop up, then down onto the subject
        const x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * x1 + e * e * x2;
        const y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * y1 + e * e * y2;
        ctx.fillStyle = MINT; disc(x, y, R * (1 + 0.16 * Math.sin(Math.PI * e)));
      } else {
        if (!opened) { release(); host.style.background = 'transparent'; lift = startLift(); }
        const to = t - openAt;
        const [fx, fy] = focal, rb = farthest(fx, fy) + 30, ra = Math.max(2, 6 * k);
        const rH = iris(to, TA, DI, ra, rb);
        const g = rH > 0 ? Math.log(rH / ra) / Math.log(rb / ra) : 0;
        const swell = to < 0.16 ? R * (1 + 0.35 * Math.sin(Math.PI * clamp(to / 0.16))) : 0;
        const w = (8 * (1 - g) + 1.2) * Math.max(k, 0.5);
        const rOut = Math.max(swell, rH > 0 ? rH + w : 0, to < 0.05 ? R : 0);
        const ringA = 1 - smooth((to - 0.30) / 0.14);
        windowAt(fx, fy, rH, rOut, ringA, 0.30 * Math.pow(1 - g, 0.6), 22 * Math.max(k, 0.5));
        if (lift) lift.el.style.transform = `scale(${(0.92 + 0.08 * easeOut((to - 0.06) / 0.56)).toFixed(5)})`;
        if (to >= 0.64) finish();
      }
    }
  }
  function holdPulse(tr) {   // waiting on the 3D: the same pulse, from 0.4 s after the paper is in
    const since = tr - 0.9;
    if (since < 0) return 1;
    const p = (since % 1.4) / 0.38;
    return p < 1 ? 1 + 0.18 * Math.sin(Math.PI * p) * (1 - p * 0.35) : 1;
  }
  function pulse(t) {   // waiting on the page: the dot gives the seal's little pulse, every 1.4 s
    if (phase !== 'logo' || typeT0 === null) return 1;
    const since = t - (typeT0 + T_DONE + HOLD + 0.3);
    if (since < 0) return 1;
    const p = (since % 1.4) / 0.38;
    return p < 1 ? 1 + 0.18 * Math.sin(Math.PI * p) * (1 - p * 0.35) : 1;
  }

  // a page on screen whose frames have stopped must never stay covered
  const guard = setInterval(() => {
    if (phase === 'gone') { clearInterval(guard); return; }
    if (!document.hidden && now() - lastFrame > 2.5) { clearInterval(guard); finish(); }
  }, 1000);
  requestAnimationFrame(frame);
})();
