// VIBEZ · Paper Studio · app home: hero ring, plates that land, the scrubbed film chapter, chapter grounds.
import { initRing } from './ring.js';
import { landPlates, playWhenVisible, revealHeadlines, groundChapters, smoothScroll } from './paper.js';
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

// the loading screen (assets/loader/): the hero's intro starts as its window opens onto the deck
const VZ = window.VZLoader;
const gate = VZ ? VZ.go : Promise.resolve();
if (reduced) {
  landStop(); h1.classList.add('is-set');
} else gate.then(() => {
  gsap.from(h1.querySelectorAll('.line > span'), { yPercent: 108, duration: 1.15, ease: 'expo.out', stagger: 0.12, delay: 0.1, onComplete: () => h1.classList.add('is-set') });
  gsap.from(['.hero-eyebrow', '.lede', '.ctas', '.hero .badges'], { opacity: 0, duration: 1.0, ease: 'power2.out', stagger: 0.08, delay: 0.55 });
  gsap.from('.ring-index', { opacity: 0, duration: 0.8, ease: 'power2.out', delay: 2.4 });
});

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
    reduced,
    onLand: landStop,
  });
} catch (err) {
  console.warn('ring unavailable', err);
  hero.classList.add('no-gl'); landStop();
}
// "Watch the film": the whole launch film from its start, in the player, growing out of the button (assets/js/player.js)
const watch = document.getElementById('watch');
watch.addEventListener('click', () => openPlayer({
  title: 'Own your night',
  from: () => { const r = watch.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, radius: r.height / 2 }; },
  onOpen: () => ring?.hold(true), onClose: () => ring?.hold(false),
}));
VZ?.set({ focus: () => ring?.focus(), lift: hero, ready: ring?.ready });
if (ring) {
  ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: (s) => ring.setFold(s.progress) });
}

// ---------- sections ----------
revealHeadlines(document.querySelectorAll('.reveal'), { reduced });
landPlates(document.querySelectorAll('main .chapter .plate'), { reduced });
playWhenVisible(document.querySelectorAll('video[data-src]'));
groundChapters([
], () => ring?.room || '#ECE6D9');   // the hero's room (the film playing) is the ground the chapters start from

// ---------- how it works: scrub the film's middle chapter by scroll ----------
(() => {
  const sec = document.querySelector('.scrub');
  const video = sec.querySelector('.scrub-video');
  const FRAMES = 832, FPS = 30, START = 16; // the first frames are the morph in from the film's previous shot
  const CUTS = [0, 142, 217, 307, 382, 472, 637, 742];
  const titles = [...sec.querySelectorAll('.st')], lines = [...sec.querySelectorAll('.sl')], steps = [...sec.querySelectorAll('.scrub-steps li')];
  const frameEl = sec.querySelector('.frame'), rail = sec.querySelector('.scrub-rail i');
  // whole file in memory so seeking never waits on the network
  fetch('../assets/film/scrub-chapter.mp4').then((r) => r.blob()).then((b) => { video.src = URL.createObjectURL(b); }).catch(() => { video.src = '../assets/film/scrub-chapter.mp4'; });
  video.addEventListener('loadeddata', () => { video.pause(); video.currentTime = (START + 0.5) / FPS; }, { once: true });
  let targetF = START, curF = START, shownF = -1, step = 0, active = false;
  const setStep = (k) => {
    if (k === step) return;
    titles[step].classList.remove('is-on'); titles[step].classList.add('was');
    const old = titles[step]; setTimeout(() => old.classList.remove('was'), 420);
    lines[step].classList.remove('is-on');
    step = k;
    titles[k].classList.add('is-on'); lines[k].classList.add('is-on');
    steps.forEach((li, j) => { li.classList.toggle('is-on', j === k); li.classList.toggle('is-done', j < k); });
  };
  ScrollTrigger.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => { targetF = START + s.progress * (FRAMES - 1 - START); },
    onToggle: (s) => { active = s.isActive; },
  });
  ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: (s) => { active = s.isActive; } });
  gsap.ticker.add(() => {
    if (!active) return;
    curF += (targetF - curF) * (reduced ? 1 : 0.16);
    if (Math.abs(targetF - curF) < 0.05) curF = targetF;
    const f = Math.round(curF);
    if (f !== shownF && video.readyState >= 1 && !video.seeking) {
      video.currentTime = (f + 0.5) / FPS; shownF = f;
      frameEl.textContent = `Frame ${String(f).padStart(4, '0')} / ${FRAMES}`;
      rail.style.transform = `scaleX(${(f / (FRAMES - 1)).toFixed(4)})`;
    }
    let k = 0; for (let j = 0; j < CUTS.length; j++) if (curF >= CUTS[j] - 2) k = j;
    setStep(k);
  });
})();

// anchors: Lenis-aware smooth jump
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const t = id.length > 1 && document.querySelector(id);
  if (!t) { if (id.length > 1) e.preventDefault(); return; }
  e.preventDefault();
  window.__lenis ? window.__lenis.scrollTo(t, { duration: 1.4 }) : t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}));
