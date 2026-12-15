// VIBEZ · Paper Studio · Cities (cities.html, css/cities.css)
//
// One long strip of the film's bone paper, walked sideways as the page scrolls: the intro, then London, Dubai and
// Istanbul as architect's models in the film's clay (js/cities3d.js draws them in real time, with the light Cycles
// baked for them), then the world: a clay globe on a brass meridian. One camera walks the strip with the copy, so every city
// moves with its own words while its near corner passes a little faster than its far one. Each city builds itself as
// it arrives (its landmarks drop and settle, the bus drives over the bridge, the boats come in, trees and people pop
// up), its number counts up, and the VIBEZ pin carries us on: it lands on each city's square, lifts off and arcs to
// the next, and at the end hops onto the globe and round the three live cities (a drag turns the globe, a tap sends
// the pin to a city). The strip settles on a city when the scroll rests (towards
// where you were going), the arrow keys step through it, and each city's paper takes a breath of its own colour.
// Reduced motion, no WebGL or no script: a column of the cities as still Cycles renders, nothing moving.

import { createCities3D } from './cities3d.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const EXPO = 'cubic-bezier(.16, 1, .3, 1)';

const IDS = ['london', 'dubai', 'istanbul', 'next'];
// each city's paper (bone, a breath warmer for Dubai's sand, a breath cooler for the Bosphorus)
const PAPER = { intro: [236, 230, 217], london: [236, 230, 217], dubai: [240, 228, 212], istanbul: [231, 230, 222], next: [236, 230, 217] };

const lead = $('.ct-lead'), pinEl = $('.ct-pin'), track = $('.ct-track');
const panels = $$('.ct-panel', track);
const cityPanel = Object.fromEntries(IDS.map((id) => [id, panels.find((p) => p.dataset.city === id)]));
const linkedCity = () => panels.find((p) => p.dataset.city && '#' + p.id === location.hash);
const stops = $$('.ct-stop');
const fill = $('.ct-rail-fill'), dot = $('.ct-dot');
const ground = $('.ground');
const keyOf = (p) => p.dataset.city || 'intro';

const h1stop = $('.ct-intro .stop');
// (11 Dec, the speed pass) the intro's copy comes up, and its stop lands, from the page's first paint: css/cities.css
// (.ct-intro-in, the same keyframes, curve and steps this did here). Done here, it waited for this script, and so for
// three.js: the copy was painted, then hidden and brought up again 1.5 s later on a slow phone. Reduced motion: at once.
if (reduced) { h1stop?.classList.remove('is-pending'); h1stop?.classList.add('is-landed'); }

// (11 Dec, the speed pass) asked of the browser, not of a throwaway context (a GPU start-up of its own); the stage's own
// renderer is the real test, and the column is the fallback if it fails (below)
function canGL() { return !!(window.WebGL2RenderingContext || window.WebGLRenderingContext); }

// ============================================================================================ the copy arrives
const fmt = (n) => Math.round(n).toLocaleString('en-GB');
function arriveCopy(panel, delay = 0) {
  if (!panel || panel.dataset.arrived) return;
  panel.dataset.arrived = '1';
  panel.classList.add('is-arrived');
  if (reduced) return;
  const parts = $$('.ct-n, .ct-pre, .ct-num, .ct-unit, .ct-line, .ct-get', panel);
  parts.forEach((n, i) => n.animate([{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 900, delay: delay + 80 + i * 70, easing: EXPO, fill: 'backwards' }));
  const num = $('.ct-num', panel), to = +(num?.dataset.to || 0);
  if (num && to) {
    const t0 = performance.now() + delay + 140, dur = 1300, end = num.textContent;
    num.style.minWidth = num.offsetWidth + 'px';
    const step = (t) => {
      const u = clamp((t - t0) / dur), e = 1 - Math.pow(1 - u, 4);
      num.textContent = u >= 1 ? end : fmt(to * e);
      if (u < 1) requestAnimationFrame(step); else num.style.minWidth = '';
    };
    num.textContent = '0';
    requestAnimationFrame(step);
  }
}

// ============================================================================================ column (calm) mode
function columnMode() {
  lead.classList.add('is-column');
  // the stills are only fetched here (the live models need none; without script the noscript copies show them)
  lead.querySelectorAll('.ct-poster[data-src]').forEach((im) => { im.src = im.dataset.src; im.removeAttribute('data-src'); });
  panels.forEach((p) => p.classList.add('is-arrived'));
  const io = new IntersectionObserver((ens) => ens.forEach((en) => {
    if (en.isIntersecting && ground) { const c = PAPER[keyOf(en.target)]; ground.style.backgroundColor = `rgb(${c.join(',')})`; }
  }), { rootMargin: '-45% 0px -45% 0px' });
  panels.forEach((p) => io.observe(p));
  const reset = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting && ground) ground.style.backgroundColor = ''; }), { rootMargin: '-40% 0px -55% 0px' });
  const every = $('.ct-every'); if (every) reset.observe(every);
  // A late WebGL fallback changes the strip into a column after the browser has followed the link.
  if (!reduced) linkedCity()?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

// ============================================================================================ the walk
(async () => {
  for (let i = 0; i < 40 && !(window.gsap && window.ScrollTrigger); i++) await new Promise((r) => setTimeout(r, 50));
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (reduced || !gsap || !ST || !canGL()) { columnMode(); return; }
  gsap.registerPlugin(ST);
  lead.classList.add('is-3d');

  const canvas = $('.ct-gl');
  const small = matchMedia('(max-width: 760px), (max-height: 520px)').matches;      // phones: the half-size lightmaps
  let stage;
  try { stage = createCities3D({ canvas, ids: IDS, initial: linkedCity()?.dataset.city, small, external: true, onReady: () => { lead.classList.add('is-gl'); measure(); } }); }
  catch (err) { console.warn('[cities] 3D unavailable', err); lead.classList.remove('is-3d'); columnMode(); return; }

  let homes = {}, span = 0, X = 0, F = 0, st = null;
  const spanOf = () => Math.max(0, track.scrollWidth - innerWidth);
  function measure() {
    span = spanOf();
    homes = { intro: 0 };
    for (const id of IDS) homes[id] = Math.min(span, cityPanel[id]?.offsetLeft ?? 0);
    const p = cityPanel.london, life = p && $('.ct-life', p);
    if (!life) return;
    const pr = p.getBoundingClientRect(), lr = life.getBoundingClientRect(), cr = pinEl.getBoundingClientRect();
    stage.layout({ W: pinEl.clientWidth, H: pinEl.clientHeight, rect: { x: lr.left - pr.left, y: lr.top - cr.top, w: lr.width, h: lr.height }, homes });
  }
  // where the strip stands as a float: 0 the intro, 1 London, 2 Dubai, 3 Istanbul, 4 the next city
  const order = ['intro', ...IDS];
  function fOf(s) {
    for (let i = 0; i < order.length - 1; i++) {
      const a = homes[order[i]], b = homes[order[i + 1]];
      if (s <= b || i === order.length - 2) return i + clamp((s - a) / Math.max(1, b - a), 0, 1);
    }
    return 0;
  }
  const sOf = (f) => { const i = Math.floor(clamp(f, 0, order.length - 1)), u = f - i; const a = homes[order[i]], b = homes[order[Math.min(order.length - 1, i + 1)]]; return a + (b - a) * u; };

  function update(nextX = -gsap.getProperty(track, 'x')) {
    X = nextX;
    F = fOf(X);
    stage.setScroll(X, F);
    // arrivals: a city builds itself as it comes to the middle
    IDS.forEach((id, i) => {
      if (Math.abs(F - (i + 1)) < 0.34 && !cityPanel[id]?.dataset.arrived) { stage.land(id); arriveCopy(cityPanel[id], 250); }
    });
    // the paper
    const i0 = Math.floor(F), i1 = Math.min(order.length - 1, i0 + 1), k = F - i0;
    const a = PAPER[order[i0]], b = PAPER[order[i1]];
    if (ground && !lead.classList.contains('is-past')) ground.style.backgroundColor = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
    // the rail: London at 0, the next city at 0.75 of its width
    const r = clamp((F - 1) / 4, 0, 0.75);
    fill.style.transform = `scaleX(${r})`;
    dot.style.left = `${r * 100}%`;
    const on = Math.round(F);
    stops.forEach((s) => s.classList.toggle('is-on', +s.dataset.i === on));
    lead.classList.toggle('is-intro', F < 0.45);
  }

  const lenis = () => window.__lenis || null;
  const tw = gsap.to(track, { x: () => -spanOf(), ease: 'none' });
  st = ST.create({
    trigger: lead, pin: pinEl, pinSpacer: pinEl.parentElement.classList.contains('ct-pin-spacer') ? pinEl.parentElement : undefined, start: 'top top', end: () => '+=' + Math.round(spanOf()), scrub: lenis() ? true : 0.45,
    animation: tw, invalidateOnRefresh: true, anticipatePin: 1,
    onRefresh: () => { measure(); update(); },
  });
  addEventListener('load', () => ST.refresh());
  // the stage only draws while the strip is on screen
  let near = false, running = false;
  function tick() {
    // The models move independently. Repaint the rail and paper only when the strip moves.
    const x = -gsap.getProperty(track, 'x');
    if (x !== X) update(x);
    stage.tick(performance.now());
  }
  function syncStage() {
    const active = near && !document.hidden && !lead.closest('[inert]');
    if (active === running) return;
    running = active;
    if (active) { update(); stage.start(); gsap.ticker.add(tick); }
    else { gsap.ticker.remove(tick); stage.stop(); }
  }
  new IntersectionObserver(([en]) => { near = en.isIntersecting; syncStage(); }, { rootMargin: '10% 0px' }).observe(lead);
  document.addEventListener('visibilitychange', syncStage);
  document.addEventListener('vz:menu', syncStage);
  measure(); update();
  // keep the paper's colour honest once the strip is behind us
  ST.create({ trigger: '.ct-every', start: 'top 60%', onEnter: () => { lead.classList.add('is-past'); if (ground) ground.style.backgroundColor = ''; }, onLeaveBack: () => { lead.classList.remove('is-past'); update(); } });

  // ---------------------------------------------------------------------------------- settling on a city
  const yOf = (s) => st.start + (span ? s / span : 0) * (st.end - st.start);
  let goTo = null;
  function scrollToF(f, dur = 1.1) {
    const y = yOf(sOf(f));
    const l = lenis();
    if (l) l.scrollTo(y, { duration: dur, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
    else scrollTo({ top: y, behavior: 'smooth' });
    goTo = { f, until: performance.now() + dur * 1000 + 200 };
  }
  let idleT = 0, lastY = scrollY, dir = 0, touching = false;
  addEventListener('touchstart', () => { touching = true; clearTimeout(idleT); }, { passive: true });
  addEventListener('touchend', () => { touching = false; arm(); }, { passive: true });
  function arm() {
    clearTimeout(idleT);
    idleT = setTimeout(settle, touching ? 400 : 160);
  }
  function settle() {
    if (touching || !st || (goTo && performance.now() < goTo.until)) return;
    const y = scrollY;
    if (y <= st.start + 2 || y >= st.end - 2) return;           // coming in or going out: let it be
    const f = fOf(((y - st.start) / Math.max(1, st.end - st.start)) * span), base = Math.floor(f), frac = f - base;
    if (frac < 0.004 || frac > 0.996) return;
    let to = dir > 0 ? (frac > 0.3 ? base + 1 : base) : dir < 0 ? (frac < 0.7 ? base : base + 1) : Math.round(f);
    to = clamp(to, 0, order.length - 1);
    scrollToF(to, 0.55 + Math.min(0.6, Math.abs(to - f) * 0.9));
  }
  // settle as soon as the glide slows down (Lenis' long tail would otherwise hold the strip between two cities)
  let lastT = performance.now();
  addEventListener('scroll', () => {
    const y = scrollY, t = performance.now();
    const v = Math.abs(y - lastY) / Math.max(1, t - lastT);          // px per ms
    if (Math.abs(y - lastY) > 0.5) dir = Math.sign(y - lastY);
    lastY = y; lastT = t;
    if (goTo && t < goTo.until) return;
    clearTimeout(idleT);
    // the hand has let go and the glide is slow: take it the rest of the way now
    if (!touching && t - lastInput > 160 && v < 0.3) { settle(); return; }
    idleT = setTimeout(settle, touching ? 400 : 160);
  }, { passive: true });
  let lastInput = 0;
  ['wheel', 'touchmove', 'keydown'].forEach((ty) => addEventListener(ty, () => { lastInput = performance.now(); }, { passive: true }));
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, () => { goTo = null; }, { passive: true }));

  // The panels share a vertical position. Map an incoming city link to its place on the pinned strip.
  function followCityLink() {
    const panel = linkedCity();
    if (!panel) return;
    clearTimeout(idleT);
    goTo = null;
    pinEl.scrollLeft = 0;
    const y = Math.round(yOf(homes[panel.dataset.city]));
    const l = lenis();
    if (l) {
      l.resize(); // include the newly pinned strip in the scroll limit before the first resize observer fires
      l.scrollTo(y, { immediate: true });
    } else scrollTo({ top: y, behavior: 'instant' });
    ST.update();
    const scrub = st.getTween();
    if (scrub) scrub.progress(1);
    update();
  }
  addEventListener('hashchange', followCityLink);
  const initialCity = () => {
    if (!lastInput && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') followCityLink();
  };
  if (document.readyState === 'complete') initialCity();
  else addEventListener('load', initialCity, { once: true });

  // the rail and the index step to a city
  $$('.ct-index a, .ct-stop').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1), i = IDS.indexOf(id === 'worldwide' ? 'next' : id);
    if (i < 0) return;
    e.preventDefault(); scrollToF(i + 1, 1.2);
  }));
  // the arrow keys step through the strip while it is on screen
  addEventListener('keydown', (e) => {
    if (lead.closest('[inert]') || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !st) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (/input|textarea|select/i.test(document.activeElement?.tagName || '')) return;
    if (scrollY < st.start - innerHeight * 0.3 || scrollY > st.end + innerHeight * 0.3) return;
    e.preventDefault();
    const f = Math.round(F) + (e.key === 'ArrowRight' ? 1 : -1);
    scrollToF(clamp(f, 0, order.length - 1), 1.0);
  });
  // the pointer turns the room a touch (and the pin leans to it)
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => stage.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  }
  addEventListener('resize', () => { measure(); });

  // ---------------------------------------------------------------------------------- the globe at the end
  // a drag in its box turns it (with inertia; then it comes home to the three cities), a tap on a city sends the pin there, a
  // city under the mouse swells. Only sideways drags are its own (touch-action: pan-y): the page still scrolls.
  const worldLife = cityPanel.next && $('.ct-life', cityPanel.next);
  if (worldLife && stage.globe) {
    const atWorld = () => Math.abs(F - (order.length - 1)) < 0.05 && stage.globe.ready();
    const ndc = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]; };
    let drag = null;
    const mark = (h) => { worldLife.classList.toggle('is-over-city', h.city >= 0); worldLife.classList.toggle('is-over-globe', h.hit && h.city < 0); };
    worldLife.addEventListener('pointerdown', (e) => {
      if (!atWorld() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const h = stage.globe.hit(...ndc(e));                     // a drag anywhere in its box turns it (small on phones)
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: performance.now(), v: 0, moved: 0, city: h.city, on: false };
      try { worldLife.setPointerCapture(e.pointerId); } catch (_) { /* fine without */ }
    });
    worldLife.addEventListener('pointermove', (e) => {
      if (drag && e.pointerId === drag.id) {
        const t = performance.now(), dx = e.clientX - drag.lx;
        drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0));
        if (!drag.on && drag.moved > 6) { drag.on = true; stage.globe.grab(); worldLife.classList.add('is-turning'); }
        if (drag.on) { stage.globe.turn(dx); drag.v = drag.v * 0.55 + (dx / Math.max(1, t - drag.lt)) * 1000 * 0.45; }
        drag.lx = e.clientX; drag.lt = t;
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const h = atWorld() ? stage.globe.hit(...ndc(e)) : { hit: false, city: -1 };
      stage.globe.hover(h.city); mark(h);
    });
    const end = (e, cancel) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.on) stage.globe.release(cancel || performance.now() - drag.lt > 90 ? 0 : drag.v);
      else if (!cancel && drag.city >= 0) stage.globe.send(drag.city);
      worldLife.classList.remove('is-turning');
      drag = null;
    };
    worldLife.addEventListener('pointerup', (e) => end(e, false));
    worldLife.addEventListener('pointercancel', (e) => end(e, true));
    worldLife.addEventListener('pointerleave', () => { if (!drag) { stage.globe.hover(-1); mark({ hit: false, city: -1 }); } });
  }

  window.__cities = {
    stage, update, scrollToF, F: () => F, X: () => X, homes: () => homes,
    yFor: (id) => yOf(homes[id === 'worldwide' ? 'next' : id] ?? 0),
  };
})();
