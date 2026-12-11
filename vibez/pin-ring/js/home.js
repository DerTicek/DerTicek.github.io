// VIBEZ · Paper Studio · app home: hero ring, plates that land, the scrubbed film chapter, chapter grounds.
import { initRing } from './ring.js';
import { createHeadline } from './headline.js';   // the headline is the room's: it is reprinted on each film's colour wave
import { smoothScroll } from './paper.js';   // (below the hero: js/home-story.js)
import { openPlayer } from '../../assets/js/player.js';
await window.VZLoader?.idle;   // the loading screen's paper comes in first: the page's heavy start (WebGL, shaders) waits for a still moment (assets/loader/)

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const embed = new URLSearchParams(location.search).has('embed');
const { gsap, ScrollTrigger } = window;
document.documentElement.classList.add('js');
gsap.registerPlugin(ScrollTrigger, window.SplitText);

smoothScroll({ reduced, embed });

// ---------- hero ----------
const hero = document.querySelector('.hero');
const h1 = hero.querySelector('.h1');
const stop = h1.querySelector('.stop');
const landStop = () => { stop.classList.remove('is-pending'); stop.classList.add('is-landed'); };
// (11 Dec, the speed pass) where WebGL would be drawn in software (no GPU: PageSpeed's machines, VMs, acceleration switched
// off) the full show (eight films playing, the stage light, the props) stalls the whole page frame after frame. There the
// ring takes its reduced-motion form (standing, the front print open on its still) and draws only when something in it
// changes (ring.js); the page around it is unchanged. The ring's own context is asked for here, with three's attributes:
// with a GPU it is the context the ring gets, made at the same moment, and nothing changes. Tests: ?ringsoft=1 / 0.
const softQ = new URLSearchParams(location.search).get('ringsoft');
const soft = !reduced && (softQ === '1' || (softQ !== '0' && !(() => {
  try { return hero.querySelector('.hero-gl').getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); } catch (e) { return null; }
})()));
if (soft) hero.classList.add('is-soft');

// the loading screen (assets/loader/): the hero's intro starts as its window opens onto the deck
const VZ = window.VZLoader;
const gate = VZ ? VZ.go : Promise.resolve();
if (reduced) {
  landStop(); h1.classList.add('is-set');
} else gate.then(() => {
  gsap.from(h1.querySelectorAll('.line > span'), { yPercent: 108, duration: 1.15, ease: 'expo.out', stagger: 0.12, delay: 0.1, onComplete: () => { h1.classList.add('is-set'); if (soft) landStop(); } });   // (soft: no pin drop, the stop lands with the line)
  gsap.from(['.ledes', '.hero-act'], { opacity: 0, y: 10, duration: 1.1, ease: 'power3.out', stagger: 0.1, delay: 0.6 });
  gsap.from(['.mast-id', '.mast-main', '.mast-more', '.mast-cta', '.mast-menu'], { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: 0.07, delay: 0.25 });
  gsap.from('.ring-index', { opacity: 0, duration: 0.8, ease: 'power2.out', delay: 2.4 });
});

// the reel (now showing): which of the eight is at the front, as it turns (the count rolls, the bar moves along)
const reel = hero.querySelector('.reel');
const reelNow = reel.querySelector('.reel-now'), reelSegs = [...reel.querySelectorAll('.reel-track button')];
let reelAt = -1;
function onFront(i) {
  if (i === reelAt) return;
  const dir = reelAt < 0 ? 0 : ((i - reelAt + 8) % 8 <= 4 ? 1 : -1);
  reelAt = i;
  reel.style.setProperty('--i', i);
  reelSegs.forEach((b, k) => { b.classList.toggle('is-done', k < i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  const txt = String(i + 1).padStart(2, '0');
  // a turn while the last one still rolls: that one lands at once
  while (reelNow.children.length > 1) reelNow.firstElementChild.remove();
  const old = reelNow.firstElementChild;
  old.getAnimations().forEach((a) => a.cancel());
  if (old.textContent === txt) return;
  if (!dir || reduced) { old.textContent = txt; return; }
  // the old number rolls out the way the ring turns, the new one rolls in behind it
  const next = document.createElement('span'); next.textContent = txt;
  reelNow.appendChild(next);
  const o = { duration: 460, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' };
  old.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-100 * dir}%)` }], o);
  const roll = next.animate([{ transform: `translateY(${dir > 0 ? 0 : -200}%)` }, { transform: 'translateY(-100%)' }], o);
  roll.finished.then(() => { old.remove(); roll.cancel(); }).catch(() => {});
}

const headline = createHeadline({ hero, reduced });
let headlineOn = false;   // (the ring's first room, set as it boots, is not a change)
let ring = null;
try {
  ring = initRing({
    hero,
    canvas: hero.querySelector('.hero-gl'),
    stage: hero.querySelector('.ring-stage'),
    caption: hero.querySelector('.hero-caption'),
    label: hero.querySelector('.hero-label'),
    index: hero.querySelector('.ring-index'),
    ground: embed ? null : document.querySelector('.ground'),   // the paper takes the colour of the film that plays (roomlight.js)
    reduced: reduced || soft, soft,
    onLand: landStop,
    onFront,
    onRoom: (id, info) => { if (headlineOn) headline.to(id, info); },
  });
  headlineOn = true;
  window.__headline = headline;   // (tests)
} catch (err) {
  console.warn('ring unavailable', err);
  hero.classList.add('no-gl'); landStop();
}
reelSegs.forEach((b, k) => b.addEventListener('click', () => ring?.bringToFront(k)));
// the hint goes once the ring has been turned by hand
hero.querySelector('.hero-gl').addEventListener('pointerdown', () => hero.querySelector('.idx-hint')?.classList.add('is-done'), { once: true });
// (lead, 8 Dec; Adrian: "keep it in one place" and then "a little too high it's overlapping with the expanded card")
// the hint's place is worked out once per window size, from the open print fully open (sampled while the page is at its
// top, the ring unfolded), then it stays: under the print on the reel's line where there is room below it; where the
// print reaches down past that line (wide, short windows: 1920x960, 1536x730), on the same line just left of the
// print, clear of the reel's controls. It fades in once placed and never follows the ring.
{
  const hint = hero.querySelector(':scope > .idx-hint'), reelRow = hero.querySelector('.reel-row');
  if (hint && ring?.openRect) {
    let box = null, t0 = 0, timer = 0;
    const place = () => {
      const h = hero.getBoundingClientRect(), H = h.height;
      const textTop = H - 30 - 36 + 9;                             // (the line box: 36 px, 30 px off the hero's foot)
      if (box.bottom + 14 <= textTop) { hint.style.left = ''; hint.style.transform = ''; hint.hidden = false; }
      else {
        const right = box.left - 28, reel = reelRow ? reelRow.getBoundingClientRect().right - h.left : 0;
        hint.hidden = false;
        hint.hidden = right - hint.offsetWidth < reel + 24;         // (no room beside it either: none)
        hint.style.left = `${Math.round(right)}px`; hint.style.transform = 'translateX(-100%)';
      }
      hint.classList.add('is-placed');
    };
    const sample = () => {
      timer = 0;
      if (hint.classList.contains('is-done')) return;
      const r = ring.openRect();
      if (r && scrollY < 4) {
        const h = hero.getBoundingClientRect();
        const b = { left: r.left - h.left, bottom: r.top + r.height - h.top };
        if (!box) { box = b; t0 = performance.now(); } else { box.left = Math.min(box.left, b.left); box.bottom = Math.max(box.bottom, b.bottom); }
        if (performance.now() - t0 > 1400) { place(); return; }   // (the print has finished opening)
      }
      timer = setTimeout(sample, 100);
    };
    sample();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { box = null; hint.classList.remove('is-placed'); if (!timer) sample(); }, 200); });
  }
}
// "Watch the film": the whole launch film from its start, in the player, growing out of its print (the film's first
// frame, so the print *is* the film as it opens and lands back) (assets/js/player.js)
const watch = document.getElementById('watch');
const still = watch.querySelector('.watch-print');
watch.addEventListener('click', () => openPlayer({
  title: 'Own your night',
  from: () => { const r = still.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, radius: 5 }; },
  cover: still.querySelector('img'),
  onOpen: () => ring?.hold(true), onClose: () => ring?.hold(false),
}));
VZ?.set({ focus: () => ring?.focus(), lift: hero, ready: ring?.ready });
if (ring) {
  ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: (s) => ring.setFold(s.progress) });
}

// ---------- below the hero ----------
// The six problems, how it works, the cities, create the moment and the closing are js/home-story.js's (the home
// agent's, 5 Dec): it starts on its own and reads the ring's room through window.__ring.

// anchors: Lenis-aware smooth jump
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const t = id.length > 1 && document.querySelector(id);
  if (!t) { if (id.length > 1) e.preventDefault(); return; }
  e.preventDefault();
  window.__lenis ? window.__lenis.scrollTo(t, { duration: 1.4 }) : t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}));
