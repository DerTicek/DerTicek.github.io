// VIBEZ · Paper Studio · fx-echo: a film print's own world, out of focus behind it (8 Dec 2026).
//
// The effect first made for 06 Cashback (js/fx-cashback.js, approved and live: NOTES-fx-cashback.md), made reusable.
// The print is the camera's plane of focus and the film's world goes on behind it: whatever is in frame at this moment
// stands behind the card, bigger and out of focus. It is the film itself, live: every frame the print's video presents
// is copied (small) into a canvas behind it, zoomed about the film's things, defocused through a lens (a disc of taps:
// out of focus the way a camera is, not a glow), toned so the film's backdrop lands on the page's own paper, under the
// paper's own grain, and faded into the paper on every side (never a rectangle). A still (an <img>) is drawn once.
//
// How it moves (8 Dec, Adrian: "make it move the same way like the parallax effect in the card (relative to my
// cursor)? now they're opposite"). The card's motion is js/fx-depth.js: its turn point sits behind the subject, so the
// film's things (the drink, the cloche, the present) move AGAINST the eye and only the room behind moves with it.
// Measured (tools/fx_echo/measure.py, Cashback, pointer from the print's left to its right): the things in the card
// went 7 px left, the paper behind them 8 px right. The echo is those things, so it now moves the way they do:
//   desktop  fx-depth's own eye (the pointer over the print turns it fully, anywhere else two fifths as much, eased
//            back to rest when the pointer leaves), and the echo goes the other way from it, as the card's things do,
//            by EYE_K of the print's width at a full turn; while the card plays its action (fx-depth eases its depth
//            out) the echo eases out too, and back with it
//   touch    fx-depth's touch eye: the print's place on the screen as you scroll (the echo lags the print, as the
//            card's things do), and the phone's tilt where the browser already sends it (no permission is asked);
//            fx-depth's slow sideways drift has a random phase per print, so it is followed only when fx-depth
//            exposes its print (video.__fxd, a one-line export, see NOTES-fx-echo.md); without it the echo keeps
//            still sideways (never against the card)
//
// Who gets one:
//   - a card opts in with data-fx-echo on its print (or plate), options in the attribute ("zoom: 3; focus: .5 .6")
//   - or from script: VZ.echo.add(printOrSelector, options), or VZ.echo.beat('cashback', options) for a home beat
//   - the shortlist below (SHORTLIST): on for everyone since 9 Dec (Adrian: "turn it on"); ?fxecho=off turns every
//     echo off, Cashback's included
// Options (all optional; defaults in DEFAULTS):
//   zoom     how much bigger the film's things are than on the print (the frame zoomed about the focus)
//   focus    [x, y], where the film's things sit (fractions of the picture), or 'auto': measured from the frame (the
//            middle of what differs from its backdrop)
//   follow   (a selector target) it moves on with the selector: lets go of the print it is on, comes in on the new one
//   host     a selector, from the print up: the element the layer lies in (default: the plate's parent)
//   hover    a selector, from the print up (a card): the echo is there only while that card is under the mouse or
//            has the keyboard's focus; on a touch screen, the first tap on it shows it (the link waits for a second
//            tap). One at a time: showing one lets go of the others
//   lens     how far out of focus, as a fraction of the print's width
//   ext      the farthest it reaches past the print before it has faded into the paper: [left, right, up, down]
//            (print widths, widths, heights, heights). It is cut back from the layout: a home beat's runs `reach`
//            (0.3) print widths under its copy column (which lies above it, as Cashback's always did); elsewhere it
//            ends before any copy, picture or other print near it (reach 0.02: the page's content is not always
//            above it); on phones within the screen's sides; and inside whatever clips it
//   tone     'auto' (measured: the frame's edges against the page's paper at the print, live, the ground's colour
//            changes included), or [r, g, b] gains
//   enter    'stage' (a home beat on desktop: comes in as a focus pull as the stage arrives, goes out of focus as it
//            lets go), 'trigger' (on screen: a focus pull once 40 % of the print is in view), 'auto' (stage for a
//            home beat, trigger elsewhere; on phones a home beat follows its print through the screen)
//   push     how much it pushes in while it holds; par: how much it moves with the eye (1: as the card's things)
//   planes   advanced (Cashback's variants): [{ z, res, d, ext, par, a }] drawn in turn
//
// The card that travels the home beats (js/fx-beats.js): the echo never keeps a print it found once. For a home beat it
// asks VZ.fxBeats.card(beat) which card is on screen for it: settled, the beat's own print; moving, the travelling card
// (its box), and the echo is drawn from what the card shows (VZ.fxBeats.echo(video)), the film read off the beat's own
// poster (the card is partly the last film mid-flight). The beat the card is leaving lets go of it at once (its stage
// is drawn over the arriving one, where the card rides). Asked again at each 'fxbeats:card' event, whenever the beat's
// markup changes, and every second; the card's box is read every frame, so it may move, turn or be replaced. No
// VZ.fxBeats (?fxbeat=off, reduced motion): always settled. Any other moving card can be followed by marking its print
// box data-echo-for="<beat id>" (its first <video>, else <img>, is the picture).
//
// Cost: the video is never decoded twice. Each frame it presents (requestVideoFrameCallback) is drawn once into a small
// canvas, toned there, and from it through each plane's lens into that plane's canvas; the zoom, the last softening
// and the mask are the compositor's. At most ACTIVE echoes draw at once (the most visible); off screen, a hidden tab,
// a ground it does not belong on, or fully faded: no work. The backdrop and the focus are read once per film, off this
// thread (a 24 x 43 copy made by the browser, read in a worker). The canvases are warmed while the page is idle. Reduced
// motion: the rest's poster, still (no focus pull, push-in or parallax).
//
// Hooks: window.__fxe (counters, tests); ?fxehud puts them on the page; window.__fxcb is Cashback's (its old tests).


const Q = new URLSearchParams(location.search);
const OFF = Q.get('fxecho') === 'off';
const TRY = !OFF;                                  // the shortlist: on by default since 9 Dec (was ?fxecho=1)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');   // home-story.js's flow (phones, tablets in portrait)
const ACTIVE = hover ? 2 : 1;           // echoes drawing at once (the most visible)
// how far the echo moves at a full turn of the eye, as a fraction of the print's width (the card's things move about
// 1.5 % of it at a full turn; the echo is those things three times their size, a little further back: 4 %)
const EYE_K = 0.04;
// touch: the echo's scroll parallax (it lags the print as the page scrolls, and pushes in) runs on the browser's own
// scroll timeline (11 Dec, Adrian: "the parallax effect on phones of the blurred out bg of the video cards is cool but
// also jittery"). It was a transform written each frame from where the print was: on a phone the page scrolls on its
// own thread, the script a frame or more behind it, so the echo shook against the print it lies under. A ViewTimeline
// animation (Safari 26.4+, Chrome) is worked out with the scroll itself. No ViewTimeline, or ?fxesda=off: the script,
// as before. Each echo checks the timeline against the print's place; a print the timeline cannot see right (sticky,
// moved by a transform) goes back to the script.
const PAR = 0.16;                       // (the echo moves this fraction of the print's distance from the screen's middle)
const SDA = !hover && !reduced && typeof window.ViewTimeline === 'function' && Q.get('fxesda') !== 'off';
// a film card's file (fx-depth's test): .../film/site/[hd/]<id>-act|rest[.av1|.hevc].mp4|jpg
const CARD = /\/film\/site\/(?:hd\/)?([a-z]+(?:-[a-z]+)*?)-(act|rest)(?:\.av1|\.hevc)?\.(?:mp4|jpg)(?:[?#]|$)/;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const rgbOf = (s) => { const m = s && s.match(/[\d.]+/g); return m && m.length >= 3 && (m.length < 4 || +m[3] > 0.5) ? [+m[0], +m[1], +m[2]] : null; };
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export const DEFAULTS = {
  zoom: 3, focus: 'auto', lens: 0.045, res: 176, ext: [0.95, 0.95, 0.34, 0.34], reach: null,
  tone: 'auto', enter: 'auto', push: 0.06, par: 1, planes: null, copy: null, flowDown: 0.12, room: null,
  follow: false, host: null, hover: null,
};

// the shortlist, on by default (NOTES-fx-echo.md: which were enabled, which were rejected and why). Home beats by their
// beat id (their markup is another agent's: nothing here touches it); elsewhere by selector, per page.
// (focus: the things' middle, measured on each film's frames as the module's 'auto' does, tools/fx_echo)
// (the accordion's echo lies under the whole section: the closed cards cover it, it shows round the open one)
const ACCORDION = { follow: true, host: 'section', copy: 'h2, p, .fxa-k.is-open .fxa-copy' };
// (short below: each caption sits right under its print and stays clear)
const CITY = { hover: '.ct-film', host: 'section', copy: '.sh', ext: [0.95, 0.95, 0.34, 0.1] };
export const SHORTLIST = {
  home: {
    clarity: { focus: [0.52, 0.56], zoom: 2.6 },      // favourites: the map and its pins (its postcards stay above)
    certainty: { focus: [0.48, 0.59], zoom: 2.8 },    // venues: the door, the clock, the rope
    connection: { focus: [0.46, 0.56], zoom: 2.6 },   // friends: the paper city block and its people
    // points: the coin stacks and the jar; kept short on the left and below, where the beat's own towers grow
    loyalty: { focus: [0.56, 0.65], zoom: 2.8, ext: [0.4, 0.95, 0.34, 0.16] },
  },
  travel: {
    '.tv-dest .print': { focus: [0.52, 0.56], zoom: 2.6 },                 // favourites
    // points, on the rose chapter: short to the sides and below, where the page's coin stacks stand
    '.tv-cash .print': { focus: [0.56, 0.65], zoom: 2.8, ext: [0.45, 0.45, 0.34, 0.16] },
  },
  // (9 Dec, Adrian: "many of the cards in the Going out subpage would be fitting for this effect - check even other
  // pages"; the survey and what was left out: NOTES-fx-echo.md "Going out and the other pages")
  'going-out': {
    '.go-door .print': { focus: [0.5, 0.6] },                    // the lead: the door, its clock and the rope
    '.go-table .print': { focus: [0.67, 0.62] },                 // Book a table: the table, the Reserved card
    '.go-ticket .print': { focus: [0.3, 0.6] },                  // Your phone is your ticket: the phone, the ticket
    '.go-who-stage .print': { focus: [0.48, 0.53] },             // See who's out: the paper city block
    '.go-moments-film .print': { focus: [0.5, 0.56] },           // Share the moments: the photos and the camera
    // the five kinds (fx-accordion): one echo on whichever card is open, out and in again as the next one opens
    '.fxa-k.is-open .fxa-win': ACCORDION,
  },
  business: { '.fxa-k.is-open .fxa-win': ACCORDION },           // the same five kinds, for venues
  // (9 Dec, Adrian: "Cities - only reveal one at a time with hover or with phone click": three prints in a row, so each
  // echo lies under all three, shown only for the card under the mouse or the one tapped)
  cities: {
    '.ct-film:nth-child(1) .print': { ...CITY, focus: [0.53, 0.49] },   // Things to do near you
    '.ct-film:nth-child(2) .print': { ...CITY, focus: [0.49, 0.54] },   // See who's out
    '.ct-film:nth-child(3) .print': { ...CITY, focus: [0.44, 0.57], zoom: 2.3 },   // Planning a trip (the teal case: less of it)
  },
  rewards: {},
  app: {},
};

const stats = { echoes: 0, active: 0, frames: 0, ms: 0, msMax: 0, draws: 0, drawMs: 0, drawMax: 0, reads: 0, readMax: 0, limMax: 0, readPass: 0, list: [] };
window.__fxe = stats;

// ------------------------------------------------------------------------------------------------ the eye
// fx-depth's eye (js/fx-depth.js eyeOf), so the echo turns with the card: -1 .. 1 each way, +x right, +y down
let px = -1, py = -1, pIn = false;
let tilt = null, tb = 0, tg = 0, tiltAt = 0;
let kick = () => {};
if (!reduced) {
  if (hover) {
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; px = e.clientX; py = e.clientY; pIn = true; kick(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { pIn = false; kick(); });
    addEventListener('blur', () => { pIn = false; kick(); });
  } else {
    // the phone's tilt, only if the browser already sends it (fx-depth's filter: the hand's resting angle is followed
    // slowly, so only a change of tilt turns it)
    addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      const now = performance.now();
      if (!tilt) { tb = e.beta; tg = e.gamma; }
      const k = Math.min(1, (now - tiltAt) / 2500); tb += (e.beta - tb) * k * 0.5; tg += (e.gamma - tg) * k * 0.5;
      tilt = { x: clamp((e.gamma - tg) / 12, -1, 1), y: clamp((e.beta - tb) / 12, -1, 1) };
      tiltAt = now; kick();
    }, { passive: true });
  }
}
const eyeDesk = (r, vw, vh) => {
  if (!pIn) return [0, 0];
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const lx = (px - cx) / (r.width / 2), ly = (py - cy) / (r.height / 2);
  if (Math.abs(lx) <= 1 && Math.abs(ly) <= 1) return [lx, ly];
  return [clamp((px - cx) / (vw * 0.5), -1, 1) * 0.4, clamp((py - cy) / (vh * 0.5), -1, 1) * 0.4];
};

// ------------------------------------------------------------------------------------------------ options
// data-fx-echo="zoom: 3; focus: .5 .6; ext: .9 .7 .3 .3; tone: auto"
const parseAttr = (s) => {
  const o = {};
  (s || '').split(';').forEach((kv) => {
    const [k, v] = kv.split(':').map((x) => x && x.trim());
    if (!k || v === undefined) return;
    const nums = v.split(/[\s,]+/).map(Number);
    o[k] = nums.every((n) => !isNaN(n)) ? (nums.length > 1 ? nums : nums[0]) : v;
  });
  return o;
};

// ------------------------------------------------------------------------------------------------ one echo
const echoes = [];
let ground = null;

function make(spec) {
  const o = { ...DEFAULTS, ...spec.opts };
  const beat = spec.beat || null;            // the beat's section (home)
  const id = spec.id || '';
  if (o.room === null && beat?.dataset.room) o.room = beat.dataset.room;
  const planesSpec = o.planes || [{ z: o.zoom, res: o.res, d: o.lens, ext: o.ext, par: o.par, a: 1 }];

  const E = { id, beat, o, spec, near: false, print: null, src: null, host: null, dirty: true, resolveAt: 0,
    alpha: 0, arrive: 0, ex: 0, ey: 0, amp: 1, trig: false, trigAt: 0, ratio: 0, vis: 0, active: false,
    W: 1, H: 1, cw: 1, geoKey: '', focus: null, focusKey: '', back: null, tone: [1, 1, 1], toneKey: '', toneOk: 1,
    stats: { mode: spec.mode || id, draws: 0, frames: 0, ms: 0, msMax: 0, drawMs: 0, on: false, alpha: 0, back: null, focus: null, tone: null } };
  stats.list.push(E.stats);

  // the layer: .fxe (the page's width, clipped: nothing reaches past the screen's sides) > .fxe-m (a plane's mask,
  // around the print) > canvas (the plane: the frame, zoomed and out of focus)
  const box = document.createElement('div');
  box.className = `fxe ${spec.cls || ''}`.trim(); box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:absolute;z-index:-1;pointer-events:none;overflow:clip;';
  const planes = planesSpec.map((q) => {
    const m = document.createElement('div'); m.className = `fxe-m ${spec.mcls || ''}`.trim();
    m.style.visibility = 'hidden';
    const c = document.createElement('canvas'); c.className = `fxe-c ${spec.ccls || ''}`.trim(); c.width = q.res; c.height = Math.round(q.res * 16 / 9);
    // (.fxe-s: the scroll parallax, on the scroll timeline on touch; the canvas inside it keeps the script's transform)
    const sw = document.createElement('div'); sw.className = 'fxe-s';
    sw.append(c); m.append(sw); box.append(m);
    const ctx = c.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    // the lens: a disc of taps (the middle, a ring at half the radius, a ring at the radius), r in this canvas's pixels
    const r = q.d * q.res / q.z, taps = [[0, 0]];
    // (a touch screen: one ring, 9 taps instead of 19; the print is small there, the difference is not seen)
    if (r > 0.3 && hover) {
      for (let k = 0; k < 6; k++) taps.push([0.5 * r * Math.cos(k * Math.PI / 3 + 0.5), 0.5 * r * Math.sin(k * Math.PI / 3 + 0.5)]);
      for (let k = 0; k < 12; k++) taps.push([r * Math.cos(k * Math.PI / 6), r * Math.sin(k * Math.PI / 6)]);
    } else if (r > 0.3) for (let k = 0; k < 8; k++) taps.push([0.8 * r * Math.cos(k * Math.PI / 4 + 0.4), 0.8 * r * Math.sin(k * Math.PI / 4 + 0.4)]);
    return { ...q, ext: q.ext.length === 3 ? [q.ext[0], q.ext[1], q.ext[2], q.ext[2]] : q.ext, m, c, s: sw, ctx, taps };
  });
  E.box = box; E.planes = planes;
  // the source, small (192 x 341, smoothed on the way down, so a moving highlight does not sparkle), toned here
  const mid = document.createElement('canvas'); mid.width = 192; mid.height = 341;
  const midx = mid.getContext('2d', { alpha: false });
  midx.imageSmoothingEnabled = true; midx.imageSmoothingQuality = 'high';
  E.mid = mid; E.midx = midx;
  // (warmed while the page is idle: a canvas's first draw sets up its surface, 5 ms on a phone, 22 ms with the CPU
  // slowed 4x; done now it never lands in a scrolling frame)
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => {
    midx.fillStyle = '#888'; midx.fillRect(0, 0, mid.width, mid.height);
    planes.forEach((p) => { p.ctx.drawImage(mid, 0, 0, p.c.width, p.c.height); });
  }, { timeout: 2000 });
  echoes.push(E); stats.echoes = echoes.length;
  return E;
}

// the print (and its picture) an echo follows now: for a home beat the card marked as this beat's, else its own print
function resolve(E) {
  E.dirty = false; E.resolveAt = performance.now();
  let print = null, src = null;
  E.card = null;
  if (E.beat) {
    // fx-beats (js/fx-beats.js): while its travelling card stands for this beat's print, the echo lies behind the card
    // and is drawn from what the card shows (VZ.fxBeats.echo); settled, it is the beat's own print. No fx-beats
    // (?fxbeat=off, reduced motion): always settled
    const c = window.VZ?.fxBeats?.card?.(E.id);
    if (c && c.state === 'moving' && c.el && c.el.isConnected) { E.card = c; print = c.el; src = c.video || null; }
    else {
      const ext = E.id && document.querySelector(`[data-echo-for~="${E.id}"]`);
      print = ext || E.beat.querySelector('.beat-set .print') || E.beat.querySelector('.print');
    }
  } else {
    print = typeof E.spec.target === 'string' ? document.querySelector(E.spec.target) : E.spec.target;
    // follow (a selector that moves on, an accordion's open card): the echo lets go of the print it is on, then comes
    // in on the new one with its focus pull
    if (E.o.follow && E.print && E.print.isConnected && print !== E.print && E.alpha > 0.01) { print = E.print; E.leaving = true; }
    else if (E.leaving) { E.leaving = false; E.trig = false; }
  }
  if (print && !print.isConnected) print = null;
  if (print && E.o.hover) hoverWire(E, print);
  if (print && !E.card) src = print.matches('video, img') ? print : print.querySelector('video') || print.querySelector('img');
  if (print !== E.print) { E.print = print; E.geoKey = ''; }
  if (src !== E.src) setSource(E, src);
  // the host: where the layer lives (under the print, in the same stacking context). A beat on desktop: the beat
  // itself, the layer fixed under every stage (9 Dec, Adrian: "as i scroll down before the card settles many of the bg
  // blurred objects are cut off the top roughly in the height of the video card", "also from the bottom": inside the
  // stage, its sticky clip cut the echo wherever the stage was not yet pinned, while the card flies in, or is held,
  // over the stage's edge). Phones (the flow): its .beat-set, which scrolls with the page. Elsewhere the plate's
  // parent (the first that does not clip)
  let host = null;
  const fixed = !!(E.beat && !flowQ.matches);
  if (E.beat) host = fixed ? E.beat : E.beat.querySelector('.beat-set') || E.beat.querySelector('.beat-stage') || E.beat;
  else if (print && E.o.host && print.closest(E.o.host)) host = print.closest(E.o.host);   // (host: a selector, from the print up)
  else if (print) {
    host = (print.closest('.plate, .print-plate') || print).parentElement;
    while (host && host !== document.body && getComputedStyle(host).overflowX !== 'visible') host = host.parentElement;
  }
  if (host && (host !== E.host || fixed !== E.fixed)) {
    E.host = host; E.fixed = fixed;
    // (fixed: z-index -1 in the page's own stacking context, over the ground (-2), under every stage and the card)
    E.box.style.position = fixed ? 'fixed' : 'absolute';
    E.limitsAt = undefined;
    const cs = getComputedStyle(host);
    if (cs.position === 'static') host.style.position = 'relative';
    // (a stacking context of its own, so the layer at z-index -1 lies over the host's background, under its content)
    if (cs.zIndex === 'auto' && cs.isolation !== 'isolate' && cs.transform === 'none' && !E.beat) host.style.isolation = 'isolate';
    host.prepend(E.box);
    E.geoKey = '';
  }
}

// hover: the card under the mouse (or with the keyboard's focus) shows its echo; a touch screen's first tap shows it
// and keeps the link for a second tap; a tap anywhere else, or the card leaving the screen, lets it go
let hoverDoc = false;
function hoverOnly(E, on) {
  if (on) for (const X of echoes) if (X !== E && X.o.hover && X.hot) X.hot = false;
  if (E.hot !== on) { E.hot = on; kick(); }
}
function hoverWire(E, print) {
  const el = print.closest(E.o.hover);
  if (!el || el._fxeHover === E) return;
  el._fxeHover = E;
  let touch = false;
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hoverOnly(E, true); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hoverOnly(E, false); });
  el.addEventListener('focusin', (e) => { if (e.target.matches?.(':focus-visible')) hoverOnly(E, true); });
  el.addEventListener('focusout', () => { if (!touch) hoverOnly(E, false); });
  el.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
  el.addEventListener('click', (e) => {
    if (!touch) return;
    touch = false;
    if (!E.hot) { e.preventDefault(); hoverOnly(E, true); }
  });
  if (!hoverDoc) {
    hoverDoc = true;
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      for (const X of echoes) if (X.o.hover && X.hot && !e.target.closest?.(X.o.hover)) hoverOnly(X, false);
    }, { capture: true, passive: true });
  }
}

// the picture: listeners move with it (a replaced or re-filled element is followed)
function setSource(E, v) {
  const old = E.src;
  if (old && old._fxe) { old._fxe.off(); delete old._fxe; }
  if (E.rvfc && old?.cancelVideoFrameCallback) old.cancelVideoFrameCallback(E.rvfc);
  E.rvfc = 0; E.src = v; E.hasFrame = false; E.drawn = ''; E.poster = null; E.posterUrl = '';
  if (!v) return;
  const on = () => { watch(E); kick(); };
  const empt = () => { E.hasFrame = false; E.drawn = ''; kick(); };
  const ev = ['play', 'playing', 'seeked', 'loadeddata', 'load'];
  ev.forEach((t) => v.addEventListener(t, on));
  v.addEventListener('emptied', empt);
  v._fxe = { off: () => { ev.forEach((t) => v.removeEventListener(t, on)); v.removeEventListener('emptied', empt); } };
}

// ------------------------------------------------------------------------------------------------ reading the film
// the backdrop (the median of the frame's edge, where the echo meets the paper) and the things' middle (what differs
// from the backdrop), from a 24 x 43 copy: once per film
const probe = document.createElement('canvas'); probe.width = 24; probe.height = 43;
const probex = probe.getContext('2d', { willReadFrequently: true });
const readCache = new Map();   // film key -> { back, focus } (or PENDING)
const PENDING = {};
// The read is asynchronous: the browser makes the small copy (createImageBitmap) and a worker reads its pixels
// (OffscreenCanvas), so this page's frame never waits on it (read here, a video frame cost 11 ms once per film, 45 ms
// with the CPU slowed 4x). Without a worker it is read here.
let reader = null, readerId = 0;
const readerWait = new Map();
try {
  if (window.OffscreenCanvas && window.createImageBitmap && window.Worker) {
    const code = `self.onmessage = (e) => { const { id, bm, w, h } = e.data; let d = null;
      try { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0, w, h); d = x.getImageData(0, 0, w, h).data; } catch (err) {}
      if (bm.close) bm.close(); self.postMessage({ id, d }, d ? [d.buffer] : []); };`;
    reader = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    reader.onmessage = (e) => { const f = readerWait.get(e.data.id); readerWait.delete(e.data.id); if (f) f(e.data.d); };
    reader.onerror = () => { reader = null; readerWait.forEach((f) => f(undefined)); readerWait.clear(); };
  }
} catch (e) { reader = null; }
function readAsync(src, fk) {
  readCache.set(fk, PENDING);
  const done = (rd) => { if (rd) readCache.set(fk, rd); else readCache.delete(fk); kick(); };
  const here = (pic) => { try { done(readFilm(pic)); } catch (e) { done({ back: null, focus: null }); } };
  if (!window.createImageBitmap) { here(src); return; }
  let p;
  try { p = createImageBitmap(src, { resizeWidth: probe.width, resizeHeight: probe.height, resizeQuality: 'medium' }); } catch (e) { here(src); return; }
  p.then((bm) => {
    if (!reader) { here(bm); if (bm.close) bm.close(); return; }
    const id = ++readerId;
    // (undefined: the worker failed, read here; null: the picture cannot be read, from elsewhere: no tone)
    readerWait.set(id, (d) => { if (d === undefined) here(src); else done(d ? analyse(d) : { back: null, focus: null }); });
    reader.postMessage({ id, bm, w: probe.width, h: probe.height }, [bm]);
  }).catch(() => here(src));
}
function readPoster(v, fk) {
  const u = v && v.getAttribute('poster');
  if (!u) { readCache.set(fk, { back: null, focus: null }); return; }
  readCache.set(fk, PENDING);
  const im = new Image(); im.src = u;
  (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
    .then(() => { readCache.delete(fk); readAsync(im, fk); }).catch(() => { readCache.set(fk, { back: null, focus: null }); kick(); });
}
function readFilm(src) {
  stats.reads++;
  const t0 = performance.now();
  let d;
  try { probex.drawImage(src, 0, 0, probe.width, probe.height); d = probex.getImageData(0, 0, probe.width, probe.height).data; }
  catch (e) { return { back: null, focus: null }; }   // (a picture from elsewhere cannot be read: no tone)
  stats.readMax = Math.max(stats.readMax, performance.now() - t0);
  return analyse(d);
}
function analyse(d) {
  const w = probe.width, h = probe.height;
  const ring = [[], [], []];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x > 1 && x < w - 2 && y > 1 && y < h - 2) continue;
    const i = (y * w + x) * 4; ring[0].push(d[i]); ring[1].push(d[i + 1]); ring[2].push(d[i + 2]);
  }
  const back = ring.map((a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; });
  if (Math.max(...back) < 4) return null;   // (no picture yet: read again on the next frame)
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const dd = Math.max(Math.abs(d[i] - back[0]), Math.abs(d[i + 1] - back[1]), Math.abs(d[i + 2] - back[2]));
    if (dd > 26) { sx += x + 0.5; sy += y + 0.5; n++; }
  }
  // (too few things in this frame, an action's empty first frame: no focus from it)
  const focus = n > w * h * 0.03 ? [clamp(sx / n / w, 0.3, 0.7), clamp(sy / n / h, 0.3, 0.72)] : null;
  return { back, focus };
}
const filmKey = (src) => {
  const u = src.currentSrc || src.getAttribute('src') || src.getAttribute('poster') || '';
  return u;
};
const filmId = (u) => { const m = CARD.exec(u); return m ? m[1] : u.replace(/[?#].*$/, ''); };

// ------------------------------------------------------------------------------------------------ the copy
// what was read of the film on show now (its tone waits for it, rather than show the film's backdrop on the paper)
function applyRead(E) {
  const fk = E.lastFk, rd = fk && readCache.get(fk);
  // (only the first read holds it back: a film's act and rest, or the next film, keep the last tone until theirs is in)
  E.waitTone = E.o.tone === 'auto' && !!fk && (!rd || rd === PENDING) && !E.back;
  if (!rd || rd === PENDING || !rd.back) return;
  if (!E.back || E.backKey !== fk) { E.back = rd.back; E.backKey = fk; E.toneKey = ''; E.stats.back = rd.back; }
  // (the focus is the film's, not the clip's: its act and its rest share it, so the zoom never jumps)
  const fid = filmId(fk);
  if (E.o.focus === 'auto' && E.focusKey !== fid && rd.focus) { E.focus = rd.focus; E.focusKey = fid; E.geoKey = ''; E.stats.focus = rd.focus; }
}
function copyFrom(E, src, key) {
  const t0 = performance.now();
  try {
    // the film's backdrop and its things' middle: read once per film (cached), from its first copy
    const fk = key.startsWith('p:') ? key.slice(2) : filmKey(E.src || src);
    // (from fx-beats' card: what it shows mid-flight is partly the last film, so the film is read off its own poster)
    if (fk && !readCache.has(fk)) { if (key.startsWith('fxb:')) readPoster(E.src, fk); else readAsync(src, fk); }
    E.lastFk = fk; applyRead(E);
    toneNow(E);
    const mx = E.midx, mid = E.mid;
    mx.globalCompositeOperation = 'source-over'; mx.globalAlpha = 1;
    mx.drawImage(src, 0, 0, mid.width, mid.height);
    // the tone's colour (each channel's gain over the largest, which is the compositor's brightness)
    if (E.mul) { mx.globalCompositeOperation = 'multiply'; mx.fillStyle = E.mul; mx.fillRect(0, 0, mid.width, mid.height); mx.globalCompositeOperation = 'source-over'; }
    // each plane: the frame through its lens (a running average of the taps: each drawn at 1/(n+1) over the last)
    for (const p of E.planes) {
      const x = p.ctx, w = p.c.width, h = p.c.height;
      p.taps.forEach(([dx, dy], n) => { x.globalAlpha = 1 / (n + 1); x.drawImage(mid, dx, dy, w, h); });
      x.globalAlpha = 1;
    }
  } catch (e) { return false; }
  E.drawn = key; E.drawnTone = E.toneKey;
  const ms = performance.now() - t0;
  E.stats.draws++; E.stats.drawMs += ms; stats.draws++; stats.drawMs += ms; if (ms > stats.drawMax) stats.drawMax = ms;
  return true;
}
function posterNow(E) {
  const v = E.src; if (!v) return;
  const p = v.tagName === 'IMG' ? (v.currentSrc || v.src) : (v.getAttribute('poster') || '');
  if (!p) return;
  if (v.tagName === 'IMG' && v.complete && v.naturalWidth) { if (E.drawn !== `p:${p}` || E.drawnTone !== E.toneKey) copyFrom(E, v, `p:${p}`); return; }
  if (p !== E.posterUrl) {
    E.posterUrl = p;
    const im = new Image(); im.src = p;
    (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
      .then(() => { if (E.posterUrl === p) { E.poster = im; E.drawn = ''; kick(); } }).catch(() => {});
    return;
  }
  if (E.poster && (E.drawn !== `p:${p}` || E.drawnTone !== E.toneKey)) copyFrom(E, E.poster, `p:${p}`);
}
// frames: each one the video presents, while the echo is drawing (requestVideoFrameCallback)
function watch(E) {
  const v = E.src;
  if (!v || v.tagName !== 'VIDEO' || E.rvfc || reduced || !E.active || v.paused || !v.requestVideoFrameCallback) return;
  E.rvfc = v.requestVideoFrameCallback(() => {
    E.rvfc = 0;
    if (document.hidden || document.body.classList.contains('ms-open') || !E.active || E.src !== v || (E.alpha <= 0.002 && !E.waitTone)) return;
    if (copyFrom(E, v, 'v')) E.hasFrame = true;
    watch(E);
  });
}

// ------------------------------------------------------------------------------------------------ the tone
// the paper the echo lies on: a local band's own colour if the print stands on one, else the page's ground
function paperOf(E) {
  if (E.localBg !== undefined && performance.now() - (E.localAt || 0) < 2000) return E.localBg ? rgbOf(getComputedStyle(E.localBg).backgroundColor) : null;
  E.localAt = performance.now(); E.localBg = null;
  for (let el = E.host; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (rgbOf(getComputedStyle(el).backgroundColor)) { E.localBg = el; break; }
  }
  return E.localBg ? rgbOf(getComputedStyle(E.localBg).backgroundColor) : null;
}
let groundNow = null, groundFrame = -1;
function groundRgb(frameNo) {
  if (groundFrame === frameNo) return groundNow;
  groundFrame = frameNo;
  ground = ground && ground.isConnected ? ground : document.querySelector('.ground');
  groundNow = (ground && rgbOf(getComputedStyle(ground).backgroundColor)) || rgbOf(getComputedStyle(document.body).backgroundColor) || [236, 230, 217];
  return groundNow;
}
// gains that take the film's backdrop to the paper; how plausible they are (a hue shift distorts the film's things:
// past a spread of 0.1 between the channels, or a level far from 1, the echo fades out rather than tint them)
function toneNow(E) {
  const B = E.paper, A = E.back;
  let g;
  if (Array.isArray(E.o.tone)) g = E.o.tone;
  else if (!A || !B) g = [1, 1, 1];
  else g = A.map((a, i) => B[i] / Math.max(8, a));
  const key = g.map((x) => x.toFixed(3)).join(',');
  if (key === E.toneKey) return;
  E.toneKey = key; E.tone = g; E.stats.tone = g.map((x) => +x.toFixed(3));
  const G = Math.max(...g);
  E.bright = G;
  const m = g.map((x) => Math.round(255 * x / G));
  E.mul = m.every((x) => x >= 255) ? '' : `rgb(${m.join(',')})`;
  const spread = G - Math.min(...g), lvl = Math.abs(Math.log((g[0] + g[1] + g[2]) / 3));
  E.toneOk = Array.isArray(E.o.tone) ? 1 : (1 - smooth(clamp((spread - 0.1) / 0.08))) * (1 - smooth(clamp((lvl - 0.2) / 0.08)));
}

// ------------------------------------------------------------------------------------------------ layout
// the masks and planes round the print (only when the print's box, the clip or the focus changed)
function place(E, pr, hr, vw, flow) {
  const W = pr.width || 1, H = pr.height || 1, cw = document.documentElement.clientWidth;
  const focus = Array.isArray(E.o.focus) ? E.o.focus : (E.focus || [0.5, 0.55]);
  // (fixed: in the screen's coordinates)
  const ox = E.fixed ? 0 : hr.left, oy = E.fixed ? 0 : hr.top, vh = E.fixed ? innerHeight : 0;
  // Move the existing mask as a unit. Vertical travel alone should not
  // resize the canvas, rebuild its scroll animation or relayout the host.
  const shift = (pr.top - oy - H).toFixed(2);
  if (E.shift !== shift) {
    E.shift = shift;
    E.box.style.transform = `translate3d(0, ${shift}px, 0)`;
  }
  const clip = E.fixed ? E.planes.map(({ ext }) =>
    [clamp(pr.top, 0, H * ext[2]), clamp(vh - pr.bottom, 0, H * ext[3])].map(v => v.toFixed(1)).join(',')
  ).join('/') : '';
  const key = [pr.left, clip, ox, W, H, cw, vh, flow ? 1 : 0, focus[0], focus[1], E.clipKey || ''].map((x) => (typeof x === 'number' ? x.toFixed(1) : x)).join('|');
  if (key === E.geoKey) return;
  E.geoKey = key; E.W = W; E.H = H; E.cw = cw; E.ax = focus[0]; E.ay = focus[1];
  // the clip: the page's width, a print's height above and below (in the host's coordinates)
  Object.assign(E.box.style, { left: `${-ox}px`, width: `${cw}px`, top: '0px', height: `${H * 3}px` });
  const lim = E.limits || {};
  E.planes.forEach((p) => {
    let [el, er, eu, ed] = p.ext;
    if (flow) {
      // phones: even, both ways to the screen's sides; below the print, only a little (copy follows it closely)
      el = er = Math.min(el, er, (cw - W) / 2 / W + 0.15);
      if (E.beat) ed = Math.min(ed, E.o.flowDown);
    }
    if (lim.l !== undefined) el = Math.min(el, lim.l);
    if (lim.r !== undefined) er = Math.min(er, lim.r);
    if (lim.u !== undefined) eu = Math.min(eu, lim.u);
    if (lim.d !== undefined) ed = Math.min(ed, lim.d);
    // (fixed: nothing clips it but the screen, so the fade ends inside the screen, as it did inside the pinned stage)
    if (E.fixed) { eu = Math.min(eu, pr.top / H); ed = Math.min(ed, (vh - pr.bottom) / H); }
    el = Math.max(0, el); er = Math.max(0, er); eu = Math.max(0, eu); ed = Math.max(0, ed);
    // the mask's box, in the clip's coordinates
    const L = pr.left - el * W, T = H - eu * H, MW = W * (1 + el + er), MH = H * (1 + eu + ed);
    Object.assign(p.m.style, { left: `${L}px`, top: `${T}px`, width: `${MW}px`, height: `${MH}px` });
    p.m.style.setProperty('--fl', `${(100 * el * W / MW).toFixed(2)}%`);
    p.m.style.setProperty('--fr', `${(100 * er * W / MW).toFixed(2)}%`);
    p.m.style.setProperty('--ft', `${(100 * eu * H / MH).toFixed(2)}%`);
    p.m.style.setProperty('--fb', `${(100 * ed * H / MH).toFixed(2)}%`);
    // the plane: the frame z times the print's size, the things' middle where it is on the print
    const pw = W * p.z, ph = H * p.z;
    p.x0 = el * W + E.ax * W - E.ax * pw; p.y0 = eu * H + E.ay * H - E.ay * ph;
    Object.assign(p.c.style, { width: `${pw}px`, height: `${ph}px`, transformOrigin: `${E.ax * 100}% ${E.ay * 100}%` });
    p._tf = '';
  });
}
// how far it may reach, from the layout: toward copy (desktop: `reach` print widths under it), and inside whatever
// clips it (an ancestor that hides its overflow)
function limits(E, pr, flow) {
  const W = pr.width || 1, H = pr.height || 1, R = (E.o.reach ?? (E.beat ? 0.3 : 0.02)) * W, lim = {};
  const min = (k, v) => { lim[k] = lim[k] === undefined ? v : Math.min(lim[k], v); };
  if (!flow || !E.beat) {
    let copies = [];
    if (E.beat) { const c = E.beat.querySelector(E.o.copy || '.beat-copy, .beat-h'); if (c) copies = [c]; }
    else {
      const scope = E.print.closest('section') || E.host;
      // (copy, pictures and the other prints: the echo lies under its own host's content only)
      const plate = E.print.closest('.plate, .print-plate');
      copies = [...scope.querySelectorAll(E.o.copy || 'h1, h2, h3, h4, p, ul, ol, dl, figcaption, blockquote, .btn, canvas, img, svg, video, .plate, .print-plate')]
        .filter((el) => !el.contains(E.print) && !(plate && plate.contains(el)) && !E.box.contains(el));
    }
    const up = pr.top - H * 0.34, dn = pr.bottom + H * 0.34, lf = pr.left - W, rt = pr.right + W;
    for (const c of copies) {
      const r = c.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const vOver = r.bottom > up && r.top < dn, hOver = r.right > lf && r.left < rt;
      if (r.left >= pr.right - 2 && vOver) min('r', (r.left - pr.right + R) / W);
      else if (r.right <= pr.left + 2 && vOver) { if (E.beat || !flow) min('l', (pr.left - r.right + R) / W); }
      else if (!E.beat && r.top >= pr.bottom - 2 && hOver) min('d', (r.top - pr.bottom + R) / H);
      else if (!E.beat && r.bottom <= pr.top + 2 && hOver) min('u', (pr.top - r.bottom + R) / H);
    }
  }
  // (a page's print near the screen's side: the fade runs only a little past it, not a dark smudge on the edge)
  if (!E.beat && !flow) { const cwd = document.documentElement.clientWidth; min('l', pr.left / W + 0.15); min('r', (cwd - pr.right) / W + 0.15); }
  // whatever clips it: the fade must end inside, not be cut (a fixed layer: nothing does, but the screen, in place())
  let ck = '';
  for (let el = E.fixed ? null : E.host; el && el !== document.body; el = el.parentElement) {
    const cs = getComputedStyle(el);
    const cx = cs.overflowX !== 'visible', cy = cs.overflowY !== 'visible';
    if (!cx && !cy) continue;
    const r = el.getBoundingClientRect();
    if (cy) { min('u', (pr.top - r.top) / H); min('d', (r.bottom - pr.bottom) / H); }
    const cwd = document.documentElement.clientWidth;
    if (cx && r.left > 1) min('l', (pr.left - r.left) / W);
    if (cx && r.right < cwd - 1) min('r', (r.right - pr.right) / W);
    ck += `${el.tagName}`;
  }
  E.limits = lim; E.clipKey = Object.entries(lim).map(([k, v]) => `${k}${v.toFixed(2)}`).join('') + ck;
}

// ------------------------------------------------------------------------------------------------ every frame
let raf = 0, tPrev = 0, frameNo = 0, started = false;
// (where the page runs GSAP's ticker, the echo's frame runs on it, after the page's own (home-story.js writes there,
// fx-beats with the scroll before it): its one read of the layout is then the frame's layout, not a second one. One
// listener, added once, runs the frame when asked: never added from inside a tick, which re-ran it in the same pass)
let onTicker = false;
const tickerFrame = () => { if (raf === -1) { raf = 0; frame(performance.now()); } };
kick = () => {
  if (raf || !started || document.hidden || document.body.classList.contains('ms-open')) return;
  if (!onTicker && window.gsap?.ticker) { onTicker = true; window.gsap.ticker.add(tickerFrame); }
  if (onTicker) raf = -1; else raf = requestAnimationFrame(frame);
};
function frame(now) {
  raf = 0;
  const t0 = performance.now();
  const dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 1 / 60); tPrev = now;
  frameNo++;
  const flow = flowQ.matches, vw = innerWidth, vh = innerHeight;
  let busy = false;
  // read: each echo near the screen, where its print is and how far it should be on
  const near = [];
  for (const E of echoes) {
    if (!E.near) { if (E.alpha > 0) { E.alpha = E.arrive = 0; hideAll(E); } continue; }
    if (E.dirty || !E.print || !E.print.isConnected || now - E.resolveAt > 1000 || (E.beat && E.fixed === flow)
      || (E.o.follow && document.querySelector(E.spec.target) !== E.print)) resolve(E);
    if (!E.print || !E.host) { hideAll(E); continue; }
    const pr = E.print.getBoundingClientRect();
    if (pr.width < 8 || pr.height < 8) { E.vis = 0; E.pr = null; E.alpha = E.arrive = 0; hideAll(E); continue; }
    // Check the previous animation during layout reads, before any mask writes.
    E.scrollProgress = E.sda?.anims[0]?.effect.getComputedTiming().progress;
    E.pr = pr; E.hr = E.host.getBoundingClientRect();
    E.sb = E.beat ? E.beat.getBoundingClientRect() : null;
    E.vr = !E.card && E.src && E.src !== E.print && E.src.tagName === 'VIDEO' ? E.src.getBoundingClientRect() : pr;
    if (E.vr.width < 8) E.vr = pr;
    // the paper it lies on (a beat: the page's ground, which takes the beat's colour; elsewhere a band's own colour
    // if the print stands on one), read before anything is written this frame
    E.paper = E.beat ? groundRgb(frameNo) : (paperOf(E) || groundRgb(frameNo));
    E.vis = Math.max(0, Math.min(vh, pr.bottom) - Math.max(0, pr.top)) * Math.max(0, Math.min(vw, pr.right) - Math.max(0, pr.left));
    // (hover: one shown, or still letting go, draws; the others wait, so they never take its place among the active)
    if (E.o.hover) { if (E.hot && E.ratio <= 0) E.hot = false; if (!E.hot && E.alpha <= 0.002) E.vis = 0; else if (E.hot) E.vis += 1e9; }
    if (E.limitsAt === undefined || now - E.limitsAt > 1500 || E.limitsFlow !== flow || E.limitsW !== pr.width) { E.limitsAt = now; E.limitsFlow = flow; E.limitsW = pr.width; const tl = performance.now(); limits(E, pr, flow); stats.limMax = Math.max(stats.limMax, performance.now() - tl); }
    near.push(E);
  }
  stats.readPass += performance.now() - t0;
  // the most visible draw; the others fade out
  near.sort((a, b) => b.vis - a.vis);
  near.forEach((E, i) => { E.active = i < ACTIVE && E.vis > 0; });
  let active = 0;
  for (const E of near) {
    const pr = E.pr, W = pr.width, H = pr.height;
    place(E, pr, E.hr, vw, flow);
    // where it is: arriving, holding, leaving
    let target, blurK = 1, pushK = 0, oy = 0, scrolly = false;
    const cy = pr.top + H / 2;
    const enter = E.o.enter === 'auto' ? (E.beat ? 'stage' : 'trigger') : E.o.enter;
    if (enter === 'stage' && E.beat && !flow) {
      const sb = E.sb;
      const top = sb.top, over = -(sb.top + sb.height - vh);
      const inn = smooth(clamp((vh * 0.85 - top) / (vh * 0.7)));   // (from the stage's top at 85 % of the screen to 15 %: the action plays inside it)
      const out = smooth(clamp(over / (vh * 0.32)));
      target = inn * (1 - out);
      blurK = 1 + 0.9 * (1 - inn) + 0.8 * out;
      pushK = clamp(-sb.top / Math.max(1, sb.height - vh));
    } else if (E.beat || enter === 'flow') {
      // phones: the print comes up through the screen; the echo is there as it comes in (and it lags the print)
      target = smooth(clamp((vh * 1.05 - pr.top) / (vh * 0.45))) * smooth(clamp((pr.bottom + H * 0.25) / (vh * 0.4)));
      if (!hover) { oy = -(cy - vh / 2) * PAR; scrolly = true; }
      pushK = clamp((vh - cy) / (vh + H));
    } else if (E.o.hover) {
      // hover: shown while its card is (one at a time), a focus pull in, out of focus as it lets go
      const want = E.hot ? 1 : 0;
      E.pull = (E.pull || 0) + (want - (E.pull || 0)) * Math.min(1, dt * (E.hot ? 2.6 : 5));
      if (Math.abs(want - E.pull) < 0.002) E.pull = want; else busy = true;
      target = want * smooth(clamp((pr.bottom + H * 0.25) / (vh * 0.4)));
      blurK = 1 + 1.6 * (1 - E.pull);
      if (!hover) { oy = -(cy - vh / 2) * PAR; scrolly = true; }
      pushK = clamp((vh - cy) / (vh + H));
    } else {
      // elsewhere: on screen, a focus pull (once 40 % of the print is in view; off screen, it is set to come again)
      if (E.ratio >= 0.4 && !E.trig) { E.trig = true; E.trigAt = now; }
      if (E.ratio <= 0 && E.trig && E.alpha < 0.01) E.trig = false;
      const u = E.trig ? clamp((now - E.trigAt) / 1400) : 0;
      if (E.trig && u < 1) busy = true;
      target = E.leaving ? 0 : smooth(u) * smooth(clamp((pr.bottom + H * 0.25) / (vh * 0.4)));
      if (E.leaving) busy = true;
      blurK = 1 + 1.6 * (1 - outCubic(u));
      if (!hover) { oy = -(cy - vh / 2) * PAR; scrolly = true; }
      pushK = clamp((vh - cy) / (vh + H));
    }
    // (fx-beats: the beat the card is leaving lets go of it at once: that beat's stage is drawn over the arriving one,
    // where the card rides, so its echo would lie over the card; the arriving beat's echo follows the card in)
    if (E.card && (flow ? cy < vh * 0.42 : (E.sb && E.sb.top + E.sb.height < vh))) target = 0;
    // a beat's echo only on its own room's colour (as Cashback); the tone follows the paper live
    if (E.roomRgb === undefined) E.roomRgb = E.o.room ? hexRgb(E.o.room) : null;
    if (E.roomRgb) {
      const g = groundRgb(frameNo), d = Math.max(...E.roomRgb.map((c, i) => Math.abs(c - g[i]))) / 255;
      target *= 1 - smooth(clamp(d / 0.07));
    }
    if (E.lastFk) applyRead(E);
    toneNow(E);
    target *= E.toneOk;
    if (!E.active || E.waitTone) target = 0;
    if (reduced) { blurK = 1; pushK = 0.5; oy = 0; }   // (reduced motion: no focus pull, push-in or parallax; it still fades in and out)
    // touch: the scroll parallax and push-in on the scroll timeline (see SDA); the script's transform keeps the rest
    if (scrollPar(E, scrolly && SDA && !E.fixed && !E.card && !E.noSDA, pr, vh)) {
      E.motion = null;
      oy = 0; pushK = 0.5;
    } else if (!reduced && !E.fixed && E.active) {
      // Moving cards and browsers without ViewTimeline use sampled scroll
      // positions. Ease only the extra parallax, never the card's anchor.
      const m = E.motion ||= { oy, pushK };
      const gain = 1 - Math.exp(-dt / 0.065);
      m.oy += (oy - m.oy) * gain;
      m.pushK += (pushK - m.pushK) * gain;
      if (Math.abs(oy - m.oy) > 0.05 || Math.abs(pushK - m.pushK) > 0.0005) {
        busy = true;
        oy = m.oy; pushK = m.pushK;
      } else { m.oy = oy; m.pushK = pushK; }
    } else E.motion = null;
    fade(E, target, dt);
    if (E.arrive !== target) busy = true;
    // the eye: as the card's things move (fx-depth's eye, the other way; out while the card plays its action)
    let tx = 0, ty = 0, ampT = 1;
    const v = E.src;
    const m = v && v.tagName === 'VIDEO' && CARD.exec(v.currentSrc || '');
    if (m && m[2] === 'act' && !v.ended && !(v.paused && v.currentTime < 0.02)) ampT = 0;
    const fxd = v && v.__fxd;   // (fx-depth's print, if it exposes it: its eased eye and amplitude, exactly)
    if (!reduced) {
      if (hover) {
        if (fxd && typeof fxd.ex === 'number') { tx = fxd.ex; ty = fxd.ey; ampT = fxd.amp ?? ampT; }
        else [tx, ty] = eyeDesk(E.vr || pr, vw, vh);
      } else {
        const tl = tilt && now - tiltAt < 1500 ? tilt : null;
        tx = tl ? tl.x : (fxd && typeof fxd.ex === 'number' ? fxd.ex : 0);
        ty = tl ? tl.y * 0.5 : 0;
      }
    }
    E.amp += (ampT - E.amp) * Math.min(1, dt * (ampT > E.amp ? 1.6 : 12));
    if (Math.abs(ampT - E.amp) < 0.002) E.amp = ampT; else busy = true;
    const ek = Math.min(1, dt * (hover ? 4 : 3.2));
    E.ex += (tx - E.ex) * ek; E.ey += (ty - E.ey) * ek;
    if (Math.abs(tx - E.ex) + Math.abs(ty - E.ey) > 0.001) busy = true;
    if (!hover && tilt) busy = true;
    // write: per plane, only what changed
    for (const p of E.planes) {
      const a = E.alpha * p.a;
      const op = a.toFixed(3);
      if (p.m._op !== op) { p.m._op = op; p.m.style.opacity = op; p.m.style.visibility = a > 0.002 ? 'visible' : 'hidden'; }
      if (a <= 0.002) continue;
      const k = 1 + E.o.push * (pushK - 0.5) * 2 * (p.par > 0.5 ? 1 : 0.5);
      const dx = -p.par * E.ex * E.amp * EYE_K * W, dy = -p.par * E.ey * E.amp * EYE_K * W + p.par * oy;
      const tf = `translate3d(${(p.x0 + dx).toFixed(1)}px, ${(p.y0 + dy).toFixed(1)}px, 0) scale(${k.toFixed(4)})`;
      if (p.c._tf !== tf) { p.c._tf = tf; p.c.style.transform = tf; }
      const fl = `blur(${(0.8 * (W * p.z / p.c.width) * blurK).toFixed(1)}px) brightness(${(E.bright || 1).toFixed(3)})`;
      if (p.c._fl !== fl) { p.c._fl = fl; p.c.style.filter = fl; }
    }
    // the picture: the video's frames come by themselves (watch); with none on show, its poster (or the still)
    const fxb = E.card && (E.alpha > 0.002 || E.waitTone) && E.active && v ? window.VZ?.fxBeats?.echo?.(v) : null;
    if (fxb) {
      active++;
      if (E.drawn !== fxb.key || E.drawnTone !== E.toneKey) copyFrom(E, fxb.canvas, fxb.key);
    } else if ((E.alpha > 0.002 || E.waitTone) && E.active && v) {
      active++;
      if (v.tagName === 'VIDEO') {
        if (!reduced && !v.paused) watch(E);
        if (!E.hasFrame || reduced || v.readyState < 2) posterNow(E);
        else if ((v.paused || E.drawnTone !== E.toneKey) && (E.drawn !== 'v' || v.currentTime !== E.lastT || E.drawnTone !== E.toneKey)) { E.lastT = v.currentTime; if (!copyFrom(E, v, 'v')) posterNow(E); }
      } else posterNow(E);
    }
    E.stats.on = E.alpha > 0.002; E.stats.alpha = E.alpha;
    E.stats.frames++;
  }
  stats.active = active;
  const ms = performance.now() - t0;
  stats.frames++; stats.ms += ms; if (ms > stats.msMax) stats.msMax = ms;
  for (const E of near) { E.stats.ms += ms / Math.max(1, near.length); if (ms > E.stats.msMax) E.stats.msMax = ms; }
  if (busy) kick();   // (otherwise the next scroll, pointer move or video frame asks again)
}
// the echo's scroll parallax on a ViewTimeline of its print: one animation per plane on its .fxe-s, linear in the
// print's way through the screen (cover 0 %: its top at the screen's foot; 100 %: its foot at the screen's top), the
// same numbers the script used: dy = PAR * (cy - vh / 2), push-in from the print's middle at the screen's foot. Built
// again when the print or its size changes; checked against the print's place each frame. Returns whether it is on.
function scrollPar(E, on, pr, vh) {
  if (!on) {
    if (E.sda) { E.sda.anims.forEach((a) => a.cancel()); E.sda = null; }
    return false;
  }
  const H = pr.height, c = H / (2 * (vh + H));
  const key = [E.geoKey, H.toFixed(1), vh, E.o.push].join('|');
  try {
    if (!E.sda || E.sda.subject !== E.print) {
      if (E.sda) E.sda.anims.forEach((a) => a.cancel());
      E.sda = { subject: E.print, key: '', bad: 0, timeline: new window.ViewTimeline({ subject: E.print, axis: 'block' }), anims: [] };
    }
    const S = E.sda;
    if (S.key !== key) {
      S.key = key;
      E.planes.forEach((p, i) => {
        const f = p.par > 0.5 ? 1 : 0.5;
        const k = (pk) => (1 + E.o.push * (pk - 0.5) * 2 * f).toFixed(4);
        const dy = (o) => (p.par * PAR * (vh + H) * (o - 0.5)).toFixed(1);
        const tf = (o, pk) => `translate3d(0px, ${dy(o)}px, 0px) scale(${k(pk)})`;
        const kf = [{ offset: 0, transform: tf(0, 0) }, { offset: c, transform: tf(c, 0) }, { offset: 1, transform: tf(1, 1 - c) }];
        // (scaled about the film's things, where the canvas is scaled: the focus on the print)
        p.s.style.transformOrigin = `${(p.x0 + E.ax * E.W * p.z).toFixed(1)}px ${(p.y0 + E.ay * E.H * p.z).toFixed(1)}px`;
        if (S.anims[i]) S.anims[i].effect.setKeyframes(kf);
        else S.anims[i] = p.s.animate(kf, { timeline: S.timeline, fill: 'both', easing: 'linear' });
      });
    }
    // the check: the timeline's progress against the print's own place (a sticky print, or one a transform moves, is
    // not where the timeline thinks: three frames off by more than 8 % and the script takes it back)
    const pj = (vh - pr.top) / (vh + H);
    if (pj > 0.05 && pj < 0.95) {
      const pc = E.scrollProgress;
      E.stats.sdaP = [+pj.toFixed(3), typeof pc === 'number' ? +pc.toFixed(3) : pc];
      if (typeof pc === 'number' && Math.abs(pc - pj) > 0.08) { if (++S.bad >= 3) { E.noSDA = true; stats.sdaOff = (stats.sdaOff || 0) + 1; return scrollPar(E, false); } }
      else S.bad = 0;
    }
    stats.sda = (stats.sda || 0) + 1;
    return true;
  } catch (e) {
    E.noSDA = true;
    return scrollPar(E, false);
  }
}
function fade(E, target, dt) {
  E.target = target;
  E.arrive += (target - E.arrive) * (reduced ? 1 : Math.min(1, dt * 6));
  if (Math.abs(target - E.arrive) < 0.002) E.arrive = target;
  E.alpha = E.arrive;
}
function hideAll(E) {
  E.motion = null;
  for (const p of E.planes) if (p.m._op !== '0.000') { p.m._op = '0.000'; p.m.style.opacity = '0'; p.m.style.visibility = 'hidden'; }
  E.stats.on = false; E.stats.alpha = 0;
}

// ------------------------------------------------------------------------------------------------ when
let io = null, ioRatio = null;
function observe(E) {
  // near (a fifth of a screen ahead) and how much of the print is in view (the trigger)
  io ||= new IntersectionObserver((ens) => ens.forEach((en) => {
    const X = echoes.find((x) => x.watchEl === en.target); if (!X) return;
    X.near = en.isIntersecting;
    if (X.near) { X.dirty = true; X.geoKey = ''; kick(); }
  }), { rootMargin: '20% 0px' });
  ioRatio ||= new IntersectionObserver((ens) => ens.forEach((en) => {
    const X = echoes.find((x) => x.ratioEl === en.target); if (!X) return;
    X.ratio = en.isIntersecting ? en.intersectionRatio : 0; kick();
  }), { threshold: [0, 0.4] });
  E.watchEl = E.beat || (typeof E.spec.target === 'string' ? document.querySelector(E.spec.target) : E.spec.target)?.closest('.plate, .print-plate, figure') || E.print;
  if (E.watchEl) io.observe(E.watchEl);
  const pe = E.beat ? null : (typeof E.spec.target === 'string' ? document.querySelector(E.spec.target) : E.spec.target);
  if (pe) { E.ratioEl = pe; ioRatio.observe(pe); }
  // the page changes under it (a card moved in, replaced, re-filled): look it up again
  if (E.beat) new MutationObserver(() => { E.dirty = true; kick(); }).observe(E.beat, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'poster', 'data-echo-for'] });
}
let docMO = null;
function start() {
  if (started) return;
  started = true;
  // a card elsewhere on the page that names a beat (data-echo-for) is followed from the next frame
  docMO = new MutationObserver((recs) => { if (recs.some((r) => r.attributeName === 'data-echo-for')) echoes.forEach((E) => { if (E.beat) E.dirty = true; }); kick(); });
  docMO.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-echo-for'] });
  // (fx-beats: the card takes over a beat's print, or gives it back)
  document.addEventListener('fxbeats:card', () => { echoes.forEach((E) => { if (E.beat) E.dirty = true; }); kick(); });
  const resume = () => {
    if (document.hidden || document.body.classList.contains('ms-open')) return;
    tPrev = 0; kick(); echoes.forEach(watch);
  };
  document.addEventListener('visibilitychange', resume);
  document.addEventListener('vz:menu', resume);
  addEventListener('scroll', () => kick(), { passive: true });
  addEventListener('resize', () => { echoes.forEach((E) => { E.geoKey = ''; E.limitsAt = undefined; }); kick(); });
  flowQ.addEventListener('change', () => { echoes.forEach((E) => { E.geoKey = ''; E.limitsAt = undefined; }); kick(); });
  // (the page settles: the hero, fonts and late images move things; boxes are read every frame anyway)
  setInterval(() => { if (echoes.some((E) => E.near)) kick(); }, 1500);
  if (Q.has('fxehud')) hud();
}

// the stylesheet comes with the module (pages need no <link>): the layers are made once it is in
let cssReady = null;
function css() {
  if (cssReady) return cssReady;
  const have = [...document.styleSheets].some((s) => (s.href || s.ownerNode?.dataset?.href || '').includes('fx-echo.css'));
  if (have) return (cssReady = Promise.resolve());
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = new URL('../css/fx-echo.css', import.meta.url).href;
  cssReady = new Promise((res) => { l.onload = res; l.onerror = res; setTimeout(res, 3000); });
  document.head.appendChild(l);
  return cssReady;
}

// ------------------------------------------------------------------------------------------------ the API
const ready = () => (document.readyState === 'loading' ? new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true })) : Promise.resolve());
// an echo for a print (an element or a selector: its .print, plate or picture)
export function add(target, opts = {}, extra = {}) {
  if (OFF) return null;
  const E = make({ target, opts, ...extra });
  css().then(() => { start(); resolve(E); observe(E); kick(); });
  return E;
}
// an echo for a home beat (by its data-beat id): it follows whatever print is that beat's card now
export function beat(id, opts = {}, extra = {}) {
  if (OFF) return null;
  const el = document.querySelector(`.beat[data-beat="${id}"]`);
  if (!el) return null;
  const E = make({ beat: el, id, opts, ...extra });
  css().then(() => { start(); resolve(E); observe(E); kick(); });
  return E;
}
window.VZ = window.VZ || {};
window.VZ.echo = { add, beat, DEFAULTS, SHORTLIST, list: echoes };

// declared in the markup (data-fx-echo on a print or its plate), and the shortlist
ready().then(() => {
  if (OFF) return;
  document.querySelectorAll('[data-fx-echo]').forEach((el) => {
    const print = el.matches('.print') ? el : el.querySelector('.print') || el;
    add(print, parseAttr(el.dataset.fxEcho));
  });
  if (!TRY) return;
  const page = document.querySelector('main[data-page]')?.dataset.page || '';
  const list = SHORTLIST[page] || {};
  for (const [k, opts] of Object.entries(list)) {
    if (page === 'home') beat(k, opts, { cls: `fxe-${k}` });
    else if (document.querySelector(k)) add(k, opts);
  }
});

// ?fxehud: the counters on the page (a phone has no console)
function hud() {
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.72);color:#fff;border-radius:6px;pointer-events:none';
  document.body.appendChild(el);
  const pf = { n: 0 }; const f = () => { pf.n++; requestAnimationFrame(f); }; requestAnimationFrame(f);
  let last = { ...stats }, n0 = 0, t0 = performance.now();
  setInterval(() => {
    const t = performance.now(), s = stats, fr = s.frames - last.frames || 1, d = s.draws - last.draws || 1;
    const on = echoes.filter((E) => E.stats.on).map((E) => `${E.stats.mode} ${E.alpha.toFixed(2)}`).join(', ') || 'none';
    el.textContent = `fx-echo  on: ${on}\npage fps ${(1000 * (pf.n - n0) / (t - t0)).toFixed(0)}  copies/s ${(1000 * (s.draws - last.draws) / (t - t0)).toFixed(0)}\njs/frame ${((s.ms - last.ms) / fr).toFixed(2)} ms  copy ${((s.drawMs - last.drawMs) / d).toFixed(2)} ms`;
    last = { ...s }; n0 = pf.n; t0 = t;
  }, 1000);
}
