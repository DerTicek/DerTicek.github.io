// VIBEZ · Paper Studio · The app (app.html)
//
// The lead is the film's first act, scrubbed by the scroll (assets/film/site/app-scrub.mp4, tools/site_cuts: the loop's
// still into S02's chat tile becoming the bubble, a dissolve, then film 420-795): the man on the sofa at night, app after app round him (and the same tiles, rendered from the film's
// S01 scene by tools/app_tiles/, float out of the picture on to the night page); the pin drops on to his table and the
// lights come on, in the film and on the page at once (the night opens from the film's lamp outward); the tiles take
// the light, then go into the picture where the pin stands; the box opens. The headline turns from the problem
// ("Hours of searching, app after app", its full stop a dim dot: no VIBEZ yet) to the answer ("It can be easier and
// faster", the mint stop landing as the pin does).
// Below: the features grouped by the two problems they answer, each with its own move: the film's boarding pass and
// room key stepping out of their prints, the pin travelling the route from planning to arriving, the venue screen
// labelled like a specimen, the film's compass world on the paper telling the AI's three parts (js/app-ai.js), the
// screens pulled past sideways.
import { reduced, coarse, phone, clamp, smooth, lerp, range, easeOut, easeInOut, scroller, revealLines, playOnScreen, inView, mastTone, themeColor, seeker, loadImage } from './app-common.js';

const { gsap, ScrollTrigger } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

scroller();
if (!window.VZ?.films) playOnScreen($$('video.ap-v'));
document.fonts?.ready.then(() => revealLines($$('.ap-rv')));
$$('.ap-shelves li').forEach((li, i) => li.style.setProperty('--i', i));
inView($$('.ap-shelves'));

// =====================================================================================================================
// the lead
// =====================================================================================================================
(function lead() {
  const sec = $('.ap-lead'); if (!sec) return;
  const pin = $('.ap-lead-pin', sec), night = $('.ap-night', sec), sky = $('.ap-sky', sec);
  const scrub = $('.ap-scrub', sec), loop = $('.ap-loop', sec), print = $('.ap-handset', sec);
  const sayN = $('.ap-say-n', sec), sayD = $('.ap-say-d', sec);
  const linesN = $$('.ap-ln > span', sayN), linesD = $$('.ap-ln > span', sayD);
  const cue = $('.ap-cue-line', sec), ground = $('.ground');
  document.body.dataset.mastTone = 'dark';
  mastTone('dark');
  if (!reduced) gsap.set(linesD, { yPercent: 108 });
  sec.classList.add('is-ready');

  if (reduced) {
    sec.classList.add('is-lit', 'is-box', 'is-done');
    sayD.removeAttribute('aria-hidden'); $('.ap-lede-d', sec).removeAttribute('aria-hidden');
    document.body.dataset.mastTone = 'light'; mastTone('light'); themeColor('#ECE6D9');
    return;
  }

  // the films: while the page is still, S02's run as a seamless loop (assets/film/site/app-lead: he looks at the plane,
  // the bed and the fork tiles in turn and back down at his phone; tools/site_cuts, films agent 6 Dec); the scrub as
  // soon as the scroll moves. The scrub starts on the loop's first frame and ends at film frame 795, before the box's
  // lid starts closing into the suitcase (the old one ran on to 800: "it snaps/moves weirdly towards the end")
  // (the audit: on a print drawn across more than 800 device pixels, the 1080 scrub and loop: site.js's hd tier)
  const SCRUB = '../assets/film/site/app-scrub.mp4', Fm = window.VZ?.films;
  (Fm?.ready || Promise.resolve()).then(() => { scrub.src = Fm?.hd ? Fm.hd(loop, SCRUB) : SCRUB; });
  let loopReady = false;
  function syncLoop() {
    if (!loopReady) return;
    if (!inview || p > 0.025 || document.hidden || sec.closest('[inert]')) {
      if (!loop.paused) loop.pause();
      return;
    }
    if (!loop.src) loop.src = Fm?.enc ? Fm.enc(loop, loop.dataset.src) : loop.dataset.src;
    if (loop.paused) loop.play().catch(() => {});
  }
  (Fm?.ready || Promise.resolve()).then(() => { loopReady = true; syncLoop(); });
  document.addEventListener('visibilitychange', syncLoop);
  document.addEventListener('vz:menu', syncLoop);
  const seek = seeker(scrub);
  const FPS = 30, LAST = 419;
  // scroll progress -> scrub frame (the pin's drop and the light are given more of the scroll than the rest)
  const KEYS = [[0, 0], [0.06, 0], [0.30, 116], [0.40, 136], [0.66, 300], [0.94, LAST], [1, LAST]];
  const frameAt = (p) => {
    for (let i = 1; i < KEYS.length; i++) {
      const [p1, f1] = KEYS[i], [p0, f0] = KEYS[i - 1];
      if (p <= p1) return lerp(f0, f1, easeInOut(range(p, p0, p1)) * 0.25 + range(p, p0, p1) * 0.75);
    }
    return LAST;
  };
  const P_LIT = 0.352, P_BOX = 0.8;          // the lights are up by scrub frame ~127; the box is open by ~380
  const BLOOM = [0.322, 0.43];               // the night opens from the lamp (scrub frames ~122-140)

  // --- the tiles: the film's own, 16 cells x 3 focus levels, once lit by the night rig and once by the day rig
  const sheets = { night: null, day: null };
  Promise.all([loadImage('img/app/tiles-night.webp'), loadImage('img/app/tiles-day.webp')]).then(([n, d]) => { sheets.night = n; sheets.day = d; });
  const cell = (i, lv) => lv === 0 ? [(i % 8) * 256, Math.floor(i / 8) * 256, 256]
    : [(lv === 2 ? 1024 : 0) + (i % 8) * 128, 512 + Math.floor(i / 8) * 128, 128];
  let tiles = [];
  const rnd = (() => { let a = 7; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const ctx = sky.getContext('2d');
  let W = 1, H = 1, dpr = 1, pr = null, lamp = { x: 0, y: 0 };
  const layout = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = pin.clientWidth; H = pin.clientHeight;
    const width = Math.round(W * dpr), height = Math.round(H * dpr);
    if (sky.width !== width) sky.width = width;
    if (sky.height !== height) sky.height = height;
    const r = print.getBoundingClientRect(), pr0 = pin.getBoundingClientRect();
    pr = { x: r.left - pr0.left, y: r.top - pr0.top, w: r.width, h: r.height };
    lamp = { x: pr.x + pr.w * 0.66, y: pr.y + pr.h * 0.62 };   // where the film's pin stands on the table
    night.style.setProperty('--lx', lamp.x + 'px'); night.style.setProperty('--ly', lamp.y + 'px');
    // the tiles hang round the picture, clear of the headline: far ones small and soft, near ones big and soft
    const copy = $('.ap-lead-copy', sec).getBoundingClientRect();
    const keep = { x0: copy.left - pr0.left - 20, y0: copy.top - pr0.top - 10, x1: copy.right - pr0.left - 40, y1: copy.bottom - pr0.top };
    // (the audit) on phones the copy runs the full width above the picture, and the tiles rise as you scroll: they
    // fade out under the copy's foot instead of drifting through the headline
    const cut = phone() ? `linear-gradient(to bottom, transparent ${Math.round(keep.y1 - 6)}px, #000 ${Math.round(keep.y1 + 30)}px)` : '';
    sky.style.webkitMaskImage = cut; sky.style.maskImage = cut;
    const n = phone() ? 11 : 20, base = phone() ? 46 : clamp(W * 0.052, 58, 98);
    tiles = [];
    const rr = rnd; let tries = 0;
    const cx = pr.x + pr.w / 2, cy = pr.y + pr.h * 0.46;
    while (tiles.length < n && tries++ < 900) {
      const ring = tiles.length < n * 0.3 ? 0 : 1;
      const z = tiles.length % 5 === 0 ? 1.35 + rr() * 0.35 : tiles.length % 3 === 0 ? 0.48 + rr() * 0.2 : 0.82 + rr() * 0.3;
      const a = rr() * Math.PI * 2, d = (ring ? 0.75 + rr() * 1.15 : 0.62 + rr() * 0.25) * Math.max(pr.w, pr.h * 0.55);
      const x = cx + Math.cos(a) * d * (phone() ? 1.25 : 1.15), y = cy + Math.sin(a) * d * 0.82;
      const s = base * z;
      if (x < s * 0.3 || x > W - s * 0.3 || y < 70 + s * 0.2 || y > H - s * 0.4) continue;
      if (x > keep.x0 && x < keep.x1 && y > keep.y0 && y < keep.y1) continue;
      if (x > pr.x + 10 && x < pr.x + pr.w - 10 && y > pr.y + 10 && y < pr.y + pr.h - 10 && z < 1.3) continue;   // only near ones may cross the picture
      if (tiles.some((t) => Math.hypot(t.x - x, t.y - y) < (t.s + s) * 0.62)) continue;
      const lv = z > 1.3 ? 2 : z < 0.7 ? 1 : 0;
      tiles.push({ i: tiles.length % 16, x, y, z, s, lv, ph: rr() * 6.28, sp: 0.5 + rr() * 0.5, rot: (rr() - 0.5) * 0.5, delay: 0 });
    }
    tiles.sort((a, b) => a.z - b.z);
    const far = Math.max(...tiles.map((t) => Math.hypot(t.x - lamp.x, t.y - lamp.y)), 1);
    tiles.forEach((t) => { t.delay = Math.hypot(t.x - lamp.x, t.y - lamp.y) / far; });
  };

  let p = 0, lit = false, box = false, inview = true, mx = 0, my = 0, pmx = 0, pmy = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const setLit = (on) => {
    if (on === lit) return; lit = on;
    sec.classList.toggle('is-lit', on);
    sayN.setAttribute('aria-hidden', on ? 'true' : 'false'); sayD.setAttribute('aria-hidden', on ? 'false' : 'true');
    $('.ap-lede-n', sec).setAttribute('aria-hidden', on ? 'true' : 'false'); $('.ap-lede-d', sec).setAttribute('aria-hidden', on ? 'false' : 'true');
    gsap.to(linesN, { yPercent: on ? -108 : 0, duration: on ? 0.5 : 0.8, ease: on ? 'power3.in' : 'expo.out', stagger: on ? 0.05 : 0.07, overwrite: true });
    gsap.to(linesD, { yPercent: on ? 0 : 108, duration: on ? 0.95 : 0.45, ease: on ? 'expo.out' : 'power3.in', stagger: 0.08, delay: on ? 0.18 : 0, overwrite: true });
    document.body.dataset.mastTone = on ? 'light' : 'dark';
    if (scrollY < 20 || !$('.mast')?.classList.contains('is-pinned')) mastTone(on ? 'light' : 'dark');
    themeColor(on ? '#ECE6D9' : '#04383D');
  };

  const draw = (now) => {
    // When the 3D tiles are up, leave the original night sky as a fallback.
    if (print.parentElement.classList.contains('has-stage')) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!sheets.night || !tiles.length) return;
    const t = now / 1000;
    pmx += (mx - pmx) * 0.06; pmy += (my - pmy) * 0.06;
    const k = smooth(range(p, 0.33, 0.39));                 // the tiles take the lights' colour
    for (const tl of tiles) {
      // in: they go to the pin, the nearest first, smaller as they go, and are gone at the picture's edge
      const f = easeInOut(range(p, 0.355 + tl.delay * 0.09, 0.47 + tl.delay * 0.08));
      if (f >= 1) continue;
      const drift = -range(p, 0, 0.34) * H * 0.16 * tl.z;   // they rise past as the night goes on (parallax by depth)
      const bob = Math.sin(t * tl.sp + tl.ph) * 6 * tl.z, sway = Math.sin(t * tl.sp * 0.7 + tl.ph * 1.7) * 0.06;
      const px = tl.x + pmx * -26 * tl.z, py = tl.y + drift + bob + pmy * -16 * tl.z;
      const x = lerp(px, lamp.x, f) + Math.sin(f * Math.PI) * (tl.x < lamp.x ? -1 : 1) * 30 * tl.z;
      const y = lerp(py, lamp.y, f) - Math.sin(f * Math.PI) * 60 * tl.z;
      const s = tl.s * lerp(1, 0.16, f);
      const a = 1 - smooth(range(f, 0.72, 1));
      const rot = tl.rot + sway + f * (tl.x < lamp.x ? 2.4 : -2.4);
      const [sx, sy, sz] = cell(tl.i, f > 0.25 && tl.lv === 0 ? 1 : tl.lv);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      if (k < 1) { ctx.globalAlpha = a * (1 - k) * (tl.z < 0.7 ? 0.75 : 1); ctx.drawImage(sheets.night, sx, sy, sz, sz, -s / 2, -s / 2, s, s); }
      if (k > 0 && sheets.day) { ctx.globalAlpha = a * k; ctx.drawImage(sheets.day, sx, sy, sz, sz, -s / 2, -s / 2, s, s); }
      ctx.restore();
    }
  };

  // Stop the fallback's ticker when the 3D layer takes over. Restore it
  // if the graphics context is lost, or the lead scrolls back into view.
  const plate = print.parentElement;
  const skyEnd = 0.47 + 0.08;  // the last fallback tile has the maximum delay
  const drawSky = time => draw(time * 1000);
  let skyActive = false;
  function syncSky() {
    const active = p < skyEnd && inview && !document.hidden && !sec.closest('[inert]') && !plate.classList.contains('has-stage');
    if (active === skyActive) return;
    skyActive = active;
    if (active) gsap.ticker.add(drawSky);
    else {
      gsap.ticker.remove(drawSky);
      if (p >= skyEnd) ctx.clearRect(0, 0, W, H);
    }
  }
  new MutationObserver(syncSky).observe(plate, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', syncSky);
  document.addEventListener('vz:menu', syncSky);

  const update = (prog) => {
    const wasClear = sec.stageShrink === 1;
    const fallbackClear = p >= skyEnd;
    p = prog;
    // The film and the 3D layer share one cue for the icons disappearing.
    sec.stageShrink = smooth((p - 0.305) / 0.18);
    if (wasClear !== (sec.stageShrink === 1)) sec.dispatchEvent(new Event('stagechange'));
    if (fallbackClear !== (p >= skyEnd)) syncSky();
    const f = frameAt(p);
    seek((f + 0.5) / FPS);
    loop.classList.toggle('is-off', p > 0.025);
    syncLoop();
    // the lights: the night opens from the lamp, soft-edged, faster as it goes
    const far = Math.hypot(Math.max(lamp.x, W - lamp.x), Math.max(lamp.y, H - lamp.y)) + 200;
    const b = range(p, BLOOM[0], BLOOM[1]);
    night.style.setProperty('--lr', (Math.pow(b, 1.6) * far) + 'px');
    night.style.setProperty('--lsoft', lerp(60, 260, b) + 'px');
    night.style.visibility = b >= 1 ? 'hidden' : '';
    // the page's paper is night under the lead until the light starts (the pinned masthead takes the paper's colour)
    const g = b > 0 ? '' : '#04383D';
    if (ground && ground.style.backgroundColor !== g) ground.style.backgroundColor = g;
    setLit(p >= P_LIT);
    if ((p >= P_BOX) !== box) { box = p >= P_BOX; sec.classList.toggle('is-box', box); }
    sec.classList.toggle('is-done', p > 0.97);
    cue?.style.setProperty('--p', range(p, 0, P_LIT).toFixed(3));
  };

  layout();
  addEventListener('resize', () => { layout(); update(p); });
  // (the lead's state always follows where the page is: a reload part-way down, a jump past the lead (an anchor, the
  // scrollbar) or a refresh would otherwise leave the night on the page's paper below it; 8 Dec, Adrian: "the rest of
  // the website can sometimes bug and have teal bg permanently")
  const lead = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: (st) => update(st.progress),
    onToggle: (st) => update(st.progress), onRefresh: (st) => { layout(); update(st.progress); } });
  const view = ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top',
    onToggle: st => { inview = st.isActive; syncLoop(); syncSky(); } });
  inview = view.isActive;
  syncSky();
  update(lead.progress);
  // iOS paints a seeked frame only once the video has played once
  const prime = () => { scrub.play().then(() => scrub.pause()).catch(() => {}); removeEventListener('touchstart', prime); };
  if (coarse) addEventListener('touchstart', prime, { passive: true });
})();

// =====================================================================================================================
// 02 · book it: the boarding pass and the room key slide out of their pictures on to the paper
// =====================================================================================================================
(function book() {
  const st = $('.ap-book-stage'); if (!st || reduced) return;
  const pass = $('.ap-pass', st), key = $('.ap-keycard', st);
  gsap.fromTo(pass, { xPercent: -46, yPercent: -10, rotate: 2, opacity: 0 }, { xPercent: 0, yPercent: 0, rotate: -4, opacity: 1, ease: 'none',
    scrollTrigger: { trigger: st, start: 'top 80%', end: 'top 30%', scrub: 0.6 } });
  gsap.fromTo(key, { xPercent: 40, yPercent: 8, rotate: -3, opacity: 0 }, { xPercent: 0, yPercent: 0, rotate: 5, opacity: 1, ease: 'none',
    scrollTrigger: { trigger: st, start: 'top 77%', end: 'top 31%', scrub: 0.6 } });
  gsap.fromTo($$('.ap-bk', st), { y: (i) => 40 + i * 40 }, { y: 0, ease: 'none', scrollTrigger: { trigger: st, start: 'top bottom', end: 'bottom top', scrub: true } });
})();

// =====================================================================================================================
// 04 · the route: drawn with the scroll, the pin going along it from the phone to "Arrive"
// =====================================================================================================================
(function route() {
  const st = $('.ap-route-stage'); if (!st) return;
  const svg = $('.ap-route-path', st), base = $('.ap-rp-base', st), draw = $('.ap-rp-draw', st), pinEl = $('.ap-route-pin', st);
  const stops = $$('.ap-stop', st), cab = $('.ap-cab', st), timeline = $('.ap-stops', st);
  const PTS = 'M20 210 C 170 210, 210 70, 360 70 S 560 230, 690 200 S 860 70, 980 90';
  const STOPS = [0.0, 0.31, 0.66, 1.0];   // where each stop lies along the path (fraction of its length)
  let len = 1, w = 1, h = 1, prog = 0;
  const fit = () => {
    w = svg.clientWidth; h = svg.clientHeight; if (!w || !h) { set(prog); return; }
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const d = PTS.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (m, x, y) => `${(x / 1000 * w).toFixed(1)} ${(y / 300 * h).toFixed(1)}`);
    base.setAttribute('d', d); draw.setAttribute('d', d);
    len = draw.getTotalLength();
    draw.style.strokeDasharray = `${len} ${len}`;
    set(prog);
  };
  const set = (p) => {
    prog = p;
    stops.forEach((s, i) => s.classList.toggle('is-past', p >= STOPS[i] - 0.005));
    if (!w || !h) {
      // The narrow layout has four stops of different heights. Follow
      // their real centres, including the last stop when its text wraps.
      let i=0;
      while (i<2 && p>STOPS[i+1]) i++;
      const top=lerp(stops[i].offsetTop,stops[i+1].offsetTop,range(p,STOPS[i],STOPS[i+1]));
      timeline.style.setProperty('--route-y',top+'px');
      return;
    }
    draw.style.strokeDashoffset = String(len * (1 - p));
    const pt = draw.getPointAtLength(len * p), ahead = draw.getPointAtLength(Math.min(len, len * p + 2));
    const sr = svg.getBoundingClientRect(), tr = st.getBoundingClientRect();
    const ox = sr.left - tr.left, oy = sr.top - tr.top;
    const tilt = Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 0.25;
    pinEl.style.transform = `translate(${ox + pt.x}px, ${oy + pt.y}px) rotate(${tilt}rad)`;
    // Leave room for both bumpers and keep the wheels on the route.
    const inset = Math.min(.13, cab.clientWidth*.44/len);
    const dist = len*lerp(inset,1-inset,p);
    const centre = draw.getPointAtLength(dist);
    const next = draw.getPointAtLength(dist+3);
    const angle = Math.atan2(next.y-centre.y,next.x-centre.x);
    cab.style.transform = `translate(${ox+centre.x}px,${oy+centre.y}px) translate(-50%,-74%) rotate(${angle}rad)`;
    cab.distance = dist;
  };
  addEventListener('resize', fit);
  fit();
  if (reduced) { set(1); return; }
  set(0);
  ScrollTrigger.create({ trigger: st, start: 'top 75%', end: 'bottom 45%', onUpdate: (s) => set(easeInOut(s.progress) * 0.5 + s.progress * 0.5), onRefresh: fit });
})();

// =====================================================================================================================
// 01 · the venue screen, labelled: hairlines from each mark on the screen to its note, drawn in
// =====================================================================================================================
(function info() {
  const st = $('.ap-info-stage'); if (!st) return;
  if (document.documentElement.classList.contains('fxt-on')) return;   // (js/fx-journey.js: the travelling phone docks here and draws these)
  const svg = $('.ap-leaders', st), phoneEl = $('.ap-info-phone', st);
  const marks = $$('.ap-mark', st), notes = $$('.ap-note', st);
  marks.forEach((m, i) => m.style.setProperty('--d', `${0.15 + i * 0.12}s`));
  notes.forEach((n, i) => n.style.setProperty('--d', `${0.35 + i * 0.12}s`));
  const paths = [];
  const fit = () => {
    svg.innerHTML = ''; paths.length = 0;
    if (phone()) return;
    const sr = st.getBoundingClientRect(), pr = phoneEl.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    notes.forEach((n) => {
      const m = marks.find((k) => k.dataset.n === n.dataset.n); if (!m) return;
      const mr = m.getBoundingClientRect(), b = n.querySelector('b').getBoundingClientRect();
      const mx = mr.left + mr.width / 2 - sr.left, my = mr.top + mr.height / 2 - sr.top;
      const right = n.dataset.side === 'r';
      const ax = (right ? b.left - 16 : b.right + 16) - sr.left, ay = b.top + b.height / 2 - sr.top;
      const edge = (right ? pr.right + 26 : pr.left - 26) - sr.left;
      const rim = mx + (right ? 1 : -1) * (m.offsetWidth / 2 + 2.5);   // audit: from the mark's rim, never through its number
      const d = `M${rim.toFixed(1)} ${my.toFixed(1)} L${edge.toFixed(1)} ${my.toFixed(1)} L${(right ? ax - 30 : ax + 30).toFixed(1)} ${ay.toFixed(1)} L${ax.toFixed(1)} ${ay.toFixed(1)}`;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('cx', ax); dot.setAttribute('cy', ay); dot.setAttribute('r', 2.2);
      svg.append(path, dot);
      const L = path.getTotalLength();
      path.style.strokeDasharray = `${L} ${L}`;
      path.style.strokeDashoffset = st.classList.contains('is-in') || reduced ? '0' : String(L);
      dot.style.opacity = st.classList.contains('is-in') || reduced ? '1' : '0';
      paths.push({ path, dot, L, i: +n.dataset.n - 1 });
    });
  };
  const go = () => paths.forEach(({ path, dot, i }) => {
    path.style.transition = `stroke-dashoffset 1s cubic-bezier(.65,0,.25,1) ${0.2 + i * 0.12}s`; path.style.strokeDashoffset = '0';
    dot.style.transition = `opacity .3s ${0.95 + i * 0.12}s`; dot.style.opacity = '1';
  });
  addEventListener('resize', fit);
  (document.fonts?.ready || Promise.resolve()).then(() => {
    fit();
    if (reduced) { st.classList.add('is-in'); return; }
    const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { st.classList.add('is-in'); go(); io.disconnect(); } }, { rootMargin: '0px 0px -25% 0px' });
    io.observe(st);
  });
})();

// 03 · recommendations and the AI: js/app-ai.js (the film's S14 compass world on the paper)

// =====================================================================================================================
// the screens: the reel is pulled past sideways while the section holds (desktop); on touch it is a swipe
// =====================================================================================================================
(function screens() {
  const sec = $('.ap-screens'); if (!sec) return;
  const track = $('.ap-reel-track', sec), reel = $('.ap-reel', sec);
  // (12 Dec, Adrian: "when i click on the next iphone on the edge of my phone screen i want it to scroll horizontally to
  // that iphone so it's in the middle") where the reel is a swipe (it scrolls sideways itself: phones), a tap on a phone
  // glides it to the middle of the screen (the first and the last: as far as the reel goes). The glide is the page's
  // own, its snap off on the way: the browser's smooth scroll begun from a tap inside the reel waited for the next touch
  let glide = 0;
  const stopGlide = () => { if (!glide) return; cancelAnimationFrame(glide); glide = 0; reel.style.scrollSnapType = ''; };
  reel.addEventListener('touchstart', stopGlide, { passive: true });
  reel.addEventListener('wheel', stopGlide, { passive: true });
  reel.addEventListener('click', (e) => {
    const li = e.target.closest('.ap-sc');
    if (!li || reel.scrollWidth <= reel.clientWidth + 1 || getComputedStyle(reel).overflowX === 'hidden') return;
    const r = li.getBoundingClientRect(), rr = reel.getBoundingClientRect();
    const from = reel.scrollLeft;
    const to = clamp(from + (r.left + r.width / 2) - (rr.left + rr.width / 2), 0, reel.scrollWidth - reel.clientWidth), d = to - from;
    if (Math.abs(d) < 1) return;
    stopGlide();
    if (reduced) { reel.scrollLeft = to; return; }
    const dur = clamp(300 + Math.abs(d) * 0.55, 0, 700), t0 = performance.now();
    reel.style.scrollSnapType = 'none';
    const step = (now) => {
      const k = clamp((now - t0) / dur);
      reel.scrollLeft = from + d * easeInOut(k);
      if (k < 1) glide = requestAnimationFrame(step);
      else { glide = 0; reel.style.scrollSnapType = ''; }
    };
    glide = requestAnimationFrame(step);
  });
  if (reduced) return;
  if (sec.classList.contains('fx-own')) return;            // (js/fx-exploded.js holds this reel and pulls it itself)
  let st = null;
  const build = () => {
    st?.kill(); st = null;
    gsap.set(track, { x: 0 }); sec.style.height = '';
    if (phone() || coarse) return;
    const over = track.scrollWidth - reel.clientWidth;
    if (over <= 0) return;
    sec.style.height = `${innerHeight + over}px`;
    st = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: (s) => gsap.set(track, { x: -over * s.progress }) });
  };
  build();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); ScrollTrigger.refresh(); }, 150); });
})();

addEventListener('load', () => ScrollTrigger.refresh());
