// The film player of every hero: tap the film playing in a hero and it grows into a big player that plays the launch
// film with sound, from the tapped shot's narration line. The motion is motionwisp.com's: the frame morphs out of the
// tapped picture the way an app opens on iOS (position on one spring, size and corner radius on another, a little
// bounce in the size only), the page behind dims to teal and blurs, and closing flies the film back into its slot.
// Either can interrupt the other mid-flight.
//
//   openPlayer({ id, title, from, cover, onOpen, onClose })
//     id      a carousel film ('flight', ...): the player starts on its line (START); none = the film from the start
//     title   the shot's headline, shown under the player with the mint full stop
//     from()  where it grows out of / lands back in, in viewport px: { left, top, width, height, radius }; asked again
//             on close (the page holds still meanwhile, but the window can resize)
//     cover   what the picture shows now (a <video>, <img> or <canvas>): drawn into the frame so it starts as exactly
//             what was tapped, and fades into the film as soon as the film's first frame is up
//     solid   the source is the film's picture even though it is cropped to another shape (else: by its aspect)
//     onOpen  the page holds its show (its clock, its videos) behind the player; onClose lets it go on
//
// The film is assets/film/launch.* (tools/make_film.sh), in the encode cuts.js picked for this device.
import { cutFormat } from '../film/cuts.js';

// Each carousel film in the launch film (s): [where the player starts, where its picture starts]. It starts a beat
// before the shot's narration line, never mid-sentence; the film cuts on the voice, so a line often begins while the
// shot before it is still up (the stay's line over the plane). The tapped picture stays up until the film reaches the
// shot's own first clean frame (the cut's first frame, tools/make_cuts.py), so it never shows the shot before; the
// voice is already running under it. The keyframes of launch.* are forced on the starts (tools/make_film.sh KF).
export const START = {
  lightson: [16.5, 16.5], flight: [29.3, 29.7], stay: [31.3, 32.63], table: [34.3, 35.07], favourites: [38, 38.47],
  venues: [43, 43.83], friends: [53, 53.13], ticket: [59.1, 60.2], points: [66.3, 67.57],
};
const DURATION = 91;

let ext = '.mp4';
cutFormat.then((e) => { ext = e; });
const filmUrl = () => new URL(`../film/launch${ext}`, import.meta.url).href;
const posterUrl = (id) => new URL(`../film/posters/${id}.jpg`, import.meta.url).href;

// ---------- springs (response = period of the undamped oscillation in s, damping = fraction of critical) ----------
class Spring {
  constructor(x, response, damping) { this.x = x; this.v = 0; this.target = x; this.set(response, damping); }
  set(response, damping) { const w = (2 * Math.PI) / response; this.k = w * w; this.c = 2 * damping * w; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n; i++) { this.v += (this.k * (this.target - this.x) - this.c * this.v) * h; this.x += this.v * h; }
  }
  snap(x) { this.x = this.target = x; this.v = 0; }
  get resting() { return Math.abs(this.target - this.x) < 1e-4 && Math.abs(this.v) < 1e-3; }
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
// open: the size carries a little bounce, the position does not; close: both land without overshoot
const OPEN_MOVE = [0.5, 0.88], OPEN_GROW = [0.52, 0.75], CLOSE = [0.4, 1];
const LAND = 0.02;   // close is over this near the slot (the frame has faded onto the card by then)
const IDLE_MS = 2500;
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const CSS = `
.vzp { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; touch-action: none;
  font-family: 'Red Hat Text', system-ui, sans-serif; -webkit-tap-highlight-color: transparent; }
.vzp-backdrop { position: absolute; inset: 0; opacity: 0; background: rgba(3, 34, 37, .76);
  -webkit-backdrop-filter: blur(22px) saturate(1.1); backdrop-filter: blur(22px) saturate(1.1); }
.vzp-stage { position: relative; display: flex; flex-direction: column; align-items: center; gap: 16px; }
.vzp-frame { position: relative; container-type: inline-size; aspect-ratio: 9 / 16; border-radius: 30px; overflow: hidden;
  height: min(84svh, 900px, calc((100vw - 32px) * 16 / 9)); background: #ECE6D9; will-change: transform;
  box-shadow: 0 40px 120px -24px rgba(0, 18, 20, .6), 0 0 0 1px rgba(255, 255, 255, .07); }
.vzp-surface { position: absolute; inset: 0; will-change: transform; }
.vzp-video, .vzp-cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.vzp-cover { transition: opacity .28s ease; pointer-events: none; }
.vzp.is-closing .vzp-cover { transition-duration: .18s; }
.vzp-cover.is-off { opacity: 0; }
.vzp-big { position: absolute; left: 50%; top: 50%; width: 84px; height: 84px; margin: -42px 0 0 -42px; display: grid;
  place-items: center; border: 0; border-radius: 50%; color: #fff; cursor: pointer; background: rgba(4, 44, 48, .32);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .35);
  opacity: 0; transform: scale(.9); pointer-events: none; transition: opacity .2s ease, transform .35s cubic-bezier(.2, 1.4, .4, 1); }
.vzp.is-paused .vzp-big { opacity: 1; transform: none; pointer-events: auto; }
.vzp-big svg { width: 34px; height: 34px; margin-left: 4px; }
.vzp-chrome { position: absolute; left: 12px; right: 12px; bottom: 12px; padding: 10px 12px 8px; border-radius: 20px; color: #fff;
  background: rgba(4, 40, 44, .42); -webkit-backdrop-filter: blur(18px) saturate(1.5); backdrop-filter: blur(18px) saturate(1.5);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .12); opacity: 0; transform: translateY(10px); pointer-events: none;
  transition: opacity .2s ease, transform .3s cubic-bezier(.16, 1, .3, 1); }
.vzp.is-open.has-controls .vzp-chrome { opacity: 1; transform: none; pointer-events: auto; }
.vzp-bar { position: relative; height: 16px; cursor: pointer; touch-action: none; outline: none; }
.vzp-bar::before, .vzp-bar i { content: ''; position: absolute; left: 0; right: 0; top: 6px; height: 3px; border-radius: 3px; }
.vzp-bar::before { background: rgba(255, 255, 255, .25); }
.vzp-bar i { background: #F2ECE0; transform-origin: 0 50%; transform: scaleX(0); }
.vzp-bar:focus-visible::before { box-shadow: 0 0 0 2px rgba(255, 255, 255, .5); }
.vzp-row { display: flex; align-items: center; gap: 6px; }
.vzp-btn { display: grid; place-items: center; width: 36px; height: 36px; flex: none; border: 0; border-radius: 50%;
  background: none; color: inherit; cursor: pointer; }
.vzp-btn:hover { background: rgba(255, 255, 255, .12); }
.vzp-btn svg { width: 20px; height: 20px; }
.vzp-time { font: 500 12px/1 'Red Hat Mono', ui-monospace, monospace; letter-spacing: .02em; opacity: .85; white-space: nowrap;
  font-variant-numeric: tabular-nums; }
.vzp-spacer { flex: 1; }
.vzp-meta { display: flex; align-items: center; justify-content: space-between; gap: 20px; width: 100%; min-width: 300px;
  color: #fff; opacity: 0; transform: translateY(8px); transition: opacity .4s ease .2s, transform .5s cubic-bezier(.16, 1, .3, 1) .2s; }
.vzp.is-open .vzp-meta { opacity: 1; transform: none; }
.vzp.is-closing .vzp-chrome, .vzp.is-closing .vzp-meta { transition: opacity .16s ease, transform .3s cubic-bezier(.16, 1, .3, 1); }
.vzp-name { margin: 0; font: 500 20px/1.1 'Red Hat Display', system-ui, sans-serif; letter-spacing: -.025em; }
.vzp-name .stop { display: inline-block; width: .2em; height: .2em; margin-left: .04em; border-radius: 50%; background: #00FFB2; }
.vzp-kind { margin: 6px 0 0; font: 500 11px/1.3 'Red Hat Mono', ui-monospace, monospace; letter-spacing: .08em;
  text-transform: uppercase; color: rgba(255, 255, 255, .6); }
.vzp-again { margin-left: 10px; padding: 0; border: 0; background: none; color: rgba(255, 255, 255, .86); font: inherit;
  letter-spacing: inherit; text-transform: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.vzp-again[hidden] { display: none; }
.vzp-close { display: grid; place-items: center; width: 46px; height: 46px; flex: none; border: 0; border-radius: 50%;
  color: #fff; cursor: pointer; background: rgba(255, 255, 255, .14); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16);
  transition: transform .45s cubic-bezier(.2, 1.4, .4, 1); }
.vzp-close:hover { transform: rotate(90deg); }
.vzp button:focus, .vzp-bar:focus { outline: none; }
.vzp button:focus-visible { outline: 2px solid rgba(255, 255, 255, .75); outline-offset: 2px; }
.vzp-close svg { width: 20px; height: 20px; }
@container (max-width: 280px) { .vzp-time { display: none; } }
@media (max-width: 760px) {
  .vzp-frame { height: min(calc(100svh - 108px), calc((100vw - 32px) * 16 / 9)); border-radius: 24px; }
  .vzp-stage { gap: 12px; }
  .vzp-meta { min-width: 0; padding: 0 2px; gap: 12px; }
  .vzp-name { font-size: 18px; }
  .vzp-kind { margin-top: 4px; font-size: 10px; }
}
@media (prefers-reduced-motion: reduce) { .vzp-chrome, .vzp-meta, .vzp-cover { transition: none; } }
`;
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z" fill="currentColor"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
  muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

let styled = false, current = null;
export const playerOpen = () => !!current;

export function openPlayer({ id = null, title = 'Own your night', from = null, cover = null, solid: isFilm, onOpen, onClose } = {}) {
  if (current) return current;
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [t0, tPic] = id && START[id] ? START[id] : [0, 0];

  const root = document.createElement('div');
  root.className = 'vzp is-from has-controls';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'The VIBEZ launch film');
  root.innerHTML = `
    <div class="vzp-backdrop"></div>
    <div class="vzp-stage">
      <div class="vzp-frame"><div class="vzp-surface">
        <video class="vzp-video" playsinline webkit-playsinline preload="auto"></video>
        <canvas class="vzp-cover"></canvas>
        <button class="vzp-big" type="button" aria-label="Play">${ICON.play}</button>
        <div class="vzp-chrome">
          <div class="vzp-bar" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${DURATION}"><i></i></div>
          <div class="vzp-row">
            <button class="vzp-btn vzp-toggle" type="button" aria-label="Pause">${ICON.pause}</button>
            <span class="vzp-time">${fmt(t0)} / ${fmt(DURATION)}</span><span class="vzp-spacer"></span>
            <button class="vzp-btn vzp-mute" type="button" aria-label="Mute">${ICON.sound}</button>
          </div>
        </div>
      </div></div>
      <div class="vzp-meta">
        <div><p class="vzp-name"></p><p class="vzp-kind">The launch film<button class="vzp-again" type="button"${t0 ? '' : ' hidden'}>Watch from the start</button></p></div>
        <button class="vzp-close" type="button" aria-label="Close">${ICON.close}</button>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const backdrop = $('.vzp-backdrop'), frame = $('.vzp-frame'), surface = $('.vzp-surface'), video = $('.vzp-video');
  const coverCv = $('.vzp-cover'), bar = $('.vzp-bar'), fill = $('.vzp-bar i'), time = $('.vzp-time');
  const toggleBtn = $('.vzp-toggle'), muteBtn = $('.vzp-mute'), closeBtn = $('.vzp-close'), again = $('.vzp-again');
  const words = title.trim().replace(/[.!?]+$/, '');
  $('.vzp-name').innerHTML = `${words.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}<span class="stop" aria-hidden="true"></span>`;
  if (!cover && !id) frame.style.background = '#073338';   // the film from its start opens on its teal room
  document.body.appendChild(root);

  // ---- the film: starts on its line (a media fragment, so not a sound of the film's start is heard), with sound if
  // the browser allows it (this runs inside the tap), else muted with the sound button showing it
  video.src = t0 ? `${filmUrl()}#t=${t0}` : filmUrl();
  video.muted = false; video.volume = reduce ? 1 : 0;
  let playReq = video.play();
  playReq?.catch?.((err) => {
    if (err && err.name === 'AbortError') return;
    video.muted = true; showMuted();
    video.play().catch(() => setPaused(true));
  });

  // ---- the cover: what was tapped, until the film's first frame is up
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let covered = false;
  const drawCover = (src) => {
    try {
      const r = frame.getBoundingClientRect();
      const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
      const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
      if (!sw || !sh) return false;
      coverCv.width = cw; coverCv.height = ch;
      const s = Math.max(cw / sw, ch / sh), w = sw * s, h = sh * s;
      coverCv.getContext('2d').drawImage(src, (cw - w) / 2, (ch - h) / 2, w, h);
      return true;
    } catch (e) { return false; }
  };
  if (cover && (cover.tagName !== 'VIDEO' || cover.readyState >= 2)) covered = drawCover(cover);
  if (!covered && id) {
    const img = new Image(); img.src = posterUrl(id);
    img.decode?.().then(() => { if (!shown) drawCover(img); }).catch(() => {});
  }
  let shown = false;
  // (kept: on close the film fades back into it, so it lands in its slot as the picture it left)
  const showFilm = () => {
    if (shown) return; shown = true;
    coverCv.classList.add('is-off');
  };
  // the film comes up on its first frame at or after the shot's own picture
  const firstFrame = () => {
    if (shown) return;
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback((now, m) => { if (m.mediaTime >= tPic - 0.02) showFilm(); else firstFrame(); });
    else if (video.currentTime >= tPic - 0.02) showFilm();
    else video.addEventListener('timeupdate', firstFrame, { once: true });
  };
  video.addEventListener('playing', firstFrame, { once: true });
  video.addEventListener('seeked', () => { if (video.paused) firstFrame(); });
  video.addEventListener('loadeddata', () => { if (video.paused) setTimeout(() => { if (video.paused) showFilm(); }, 600); });   // refused to play: its frame, not the cover

  // ---- the morph. The frame keeps its final layout box; a non-uniform scale makes it any rect (radii corrected so
  // the corners stay round) and the surface inside is counter-scaled so the film always covers it, never stretches.
  const measure = () => {
    frame.style.transform = surface.style.transform = frame.style.borderRadius = '';
    const b = frame.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, r: parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0 };
  };
  const sourceBox = () => {
    const b = typeof from === 'function' ? from() : from;
    if (!b || !b.width || !b.height) return null;
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, r: b.radius ?? b.width * 0.06 };
  };
  let F = measure();
  const fallback = () => ({ ...F, w: F.w * 0.86, h: F.h * 0.86 });
  let S = sourceBox() || fallback();
  // a source shaped like the film (a print, a screen) *is* the film: the frame is opaque from the start, so the two read
  // as one object. Anything else (a button) stays put and the frame fades in as it grows out of it.
  // (solid: true says so for a cropped picture of the film)
  const solid = isFilm ?? Math.abs(S.w / S.h - F.w / F.h) < 0.08;
  const move = new Spring(0, ...OPEN_MOVE), grow = new Spring(0, ...OPEN_GROW), fade = new Spring(0, 0.3, 1);
  move.target = grow.target = fade.target = 1;
  if (reduce) { move.snap(1); grow.snap(1); }
  let closing = false, settled = false, done = false, raf = 0, last = performance.now();
  const draw = () => {
    if (reduce) { frame.style.opacity = backdrop.style.opacity = fade.x.toFixed(3); return; }
    const g = grow.x, m = move.x;
    const w = Math.max(1, mix(S.w, F.w, g)), h = Math.max(1, mix(S.h, F.h, g));
    const sx = w / F.w, sy = h / F.h, s = Math.max(sx, sy);
    const r = Math.max(0, Math.min(mix(S.r, F.r, g), w / 2, h / 2));
    frame.style.transform = `translate(${(mix(S.x, F.x, m) - F.x).toFixed(2)}px, ${(mix(S.y, F.y, m) - F.y).toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    frame.style.borderRadius = `${(r / sx).toFixed(2)}px / ${(r / sy).toFixed(2)}px`;
    surface.style.transform = `scale(${(s / sx).toFixed(4)}, ${(s / sy).toFixed(4)})`;
    frame.style.opacity = solid && !closing ? '1' : clamp((g - LAND) / (solid ? 0.13 : 0.28)).toFixed(3);
    backdrop.style.opacity = clamp(g).toFixed(3);
  };
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    move.step(dt); grow.step(dt); fade.step(dt);
    draw();
    if (!video.muted || closing) {
      // the sound comes up with the frame, and goes with it
      const vol = reduce ? fade.x : closing ? clamp(grow.x) : clamp(grow.x * 1.6);
      try { video.volume = vol; } catch (e) { /* iOS: volume is read-only */ }
    }
    if (closing) {
      if (reduce ? fade.x < LAND : move.x < LAND && grow.x < LAND) return finish();
    } else if (move.resting && grow.resting && fade.resting) {
      // open and still: hand the frame back to CSS so it follows resizes
      settled = true; frame.style.transform = surface.style.transform = frame.style.borderRadius = '';
      try { video.volume = 1; } catch (e) {}
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  draw();
  raf = requestAnimationFrame(tick);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!closing) { root.classList.remove('is-from'); root.classList.add('is-open'); } }));

  // ---- the page behind: still, unscrollable, and deaf to keys meant for the player
  const restoreFocus = document.activeElement;
  const html = document.documentElement, prevOverflow = html.style.overflow;
  html.style.overflow = 'hidden';
  // (stopped here too: a smooth-scroll library listening on the window would scroll the page under the player)
  const noScroll = (e) => { e.stopPropagation(); if (!e.target.closest?.('.vzp-bar')) e.preventDefault(); };
  root.addEventListener('touchmove', noScroll, { passive: false });
  root.addEventListener('wheel', noScroll, { passive: false });
  try { onOpen?.(); } catch (e) { console.error(e); }
  closeBtn.focus({ preventScroll: true });

  // ---- controls. A tap that opened the player is followed by the browser's click at the same spot, which now lands on
  // the player (on the film it would pause it, on the backdrop close it): a click counts only if it was pressed here
  // (or comes from the keyboard)
  let pressed = false;
  root.addEventListener('pointerdown', () => { pressed = true; }, true);
  root.addEventListener('click', (e) => { if (!pressed && e.detail > 0) { e.stopImmediatePropagation(); e.preventDefault(); } pressed = false; }, true);
  let controlsTimer = 0, pointerType = 'mouse';
  const reveal = () => {
    clearTimeout(controlsTimer);
    root.classList.add('has-controls');
    if (video.paused || video.ended) return;
    controlsTimer = setTimeout(() => {
      if (root.querySelector('.vzp-chrome').contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
      if (!video.paused) root.classList.remove('has-controls');
    }, IDLE_MS);
  };
  function setPaused(p) {
    root.classList.toggle('is-paused', p);
    toggleBtn.innerHTML = p ? ICON.play : ICON.pause; toggleBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
    reveal();
  }
  function showMuted() { muteBtn.innerHTML = video.muted ? ICON.muted : ICON.sound; muteBtn.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute'); }
  const toggle = () => {
    if (video.paused || video.ended) { if (video.ended) video.currentTime = 0; video.play().catch(() => setPaused(true)); }
    else video.pause();
  };
  let barRaf = 0;
  const paintBar = () => {
    const d = video.duration || DURATION, t = video.currentTime || 0;
    fill.style.transform = `scaleX(${clamp(t / d).toFixed(4)})`;
    bar.setAttribute('aria-valuenow', String(Math.round(t)));
    bar.setAttribute('aria-valuetext', `${fmt(t)} of ${fmt(d)}`);
  };
  const barLoop = () => { barRaf = 0; paintBar(); if (!video.paused && !video.ended && !document.hidden) barRaf = requestAnimationFrame(barLoop); };
  const showTime = () => { time.textContent = `${fmt(video.currentTime || 0)} / ${fmt(video.duration || DURATION)}`; paintBar(); };
  video.addEventListener('playing', () => { setPaused(false); if (!barRaf) barRaf = requestAnimationFrame(barLoop); });
  video.addEventListener('pause', () => { setPaused(true); showTime(); });
  video.addEventListener('ended', () => { setPaused(true); showTime(); again.hidden = false; });
  ['timeupdate', 'seeked', 'durationchange', 'loadedmetadata'].forEach((ev) => video.addEventListener(ev, showTime));
  video.addEventListener('volumechange', showMuted);
  toggleBtn.addEventListener('click', toggle);
  $('.vzp-big').addEventListener('click', toggle);
  muteBtn.addEventListener('click', () => { video.muted = !video.muted; if (!video.muted) { try { video.volume = 1; } catch (e) {} } });
  again.addEventListener('click', () => { showFilm(); video.currentTime = 0; video.play().catch(() => {}); reveal(); });
  surface.addEventListener('pointerdown', (e) => { pointerType = e.pointerType; });
  surface.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') reveal(); });
  video.addEventListener('click', () => {
    if (pointerType === 'touch' && !video.paused) {   // a tap shows or hides the controls; a click plays and pauses
      if (root.classList.contains('has-controls')) { clearTimeout(controlsTimer); root.classList.remove('has-controls'); }
      else reveal();
    } else { toggle(); reveal(); }
  });
  const seekTo = (e) => {
    showFilm();
    const r = bar.getBoundingClientRect(), d = video.duration || DURATION;
    video.currentTime = clamp((e.clientX - r.left) / r.width, 0, 0.999) * d; paintBar();
  };
  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault(); bar.setPointerCapture?.(e.pointerId); seekTo(e); reveal();
    const mv = (ev) => seekTo(ev);
    const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
    bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  });
  bar.addEventListener('keydown', (e) => {
    const d = video.duration || DURATION; let t;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = video.currentTime + 5;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = video.currentTime - 5;
    else if (e.key === 'Home') t = 0; else if (e.key === 'End') t = d; else return;
    e.preventDefault(); e.stopPropagation(); showFilm(); video.currentTime = clamp(t, 0, d);
  });
  backdrop.addEventListener('click', () => close());
  closeBtn.addEventListener('click', () => close());
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === ' ' && !(document.activeElement && root.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON')) { e.preventDefault(); toggle(); }
    else if (e.key === 'Tab') {   // focus stays inside the player
      const f = [...root.querySelectorAll('button:not([hidden]), [tabindex="0"]')];
      if (f.length && e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (f.length && !e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    reveal();
    e.stopImmediatePropagation();   // the page's own keys (arrows turn its carousel) wait until the player is closed
  };
  window.addEventListener('keydown', keys, true);
  const resized = () => { if (settled && !closing) F = measure(); };
  window.addEventListener('resize', resized);

  function close() {
    if (closing || done) return;
    closing = true;
    root.classList.remove('is-open'); root.classList.add('is-closing');
    if (settled) { settled = false; F = measure(); }
    S = sourceBox() || fallback();
    if (coverCv.width) coverCv.classList.remove('is-off');
    move.set(...CLOSE); grow.set(...CLOSE);
    move.target = grow.target = fade.target = 0;
    last = performance.now();
    draw();
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function finish() {
    if (done) return; done = true;
    cancelAnimationFrame(raf); cancelAnimationFrame(barRaf); clearTimeout(controlsTimer);
    window.removeEventListener('keydown', keys, true); window.removeEventListener('resize', resized);
    video.pause(); video.removeAttribute('src'); video.load();
    root.remove();
    html.style.overflow = prevOverflow;
    current = null;
    try { onClose?.(); } catch (e) { console.error(e); }
    restoreFocus?.focus?.({ preventScroll: true });
  }
  current = { close, root, video };
  return current;
}
