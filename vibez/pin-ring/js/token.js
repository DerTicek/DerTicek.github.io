// VIBEZ · Paper Studio · token site: the pin drops into the rewards room, the prints land, the coins stack up.
import { landPlates, playWhenVisible, revealHeadlines, smoothScroll } from './paper.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const embed = new URLSearchParams(location.search).has('embed');
const { gsap, ScrollTrigger } = window;
document.documentElement.classList.add('js');
gsap.registerPlugin(ScrollTrigger, window.SplitText);
smoothScroll({ reduced, embed });

const h1 = document.querySelector('.h1');
const stop = h1.querySelector('.stop');
const landStop = () => { stop.classList.remove('is-pending'); stop.classList.add('is-landed'); };
const room = document.querySelector('.room');
const pin = room.querySelector('.pin'), pinShadow = room.querySelector('.pin-shadow'), pinRipple = room.querySelector('.pin-ripple');
const plates = [...room.querySelectorAll('.plate')];

playWhenVisible(document.querySelectorAll('video[data-src]'));

if (reduced) {
  landStop(); h1.classList.add('is-set');
} else {
  // copy
  gsap.from(h1.querySelectorAll('.line > span'), { yPercent: 108, duration: 1.15, ease: 'expo.out', stagger: 0.12, delay: 0.1, onComplete: () => h1.classList.add('is-set') });
  gsap.from(['.t-hero .label', '.lede', '.ctas', '.risk'], { opacity: 0, duration: 1, ease: 'power2.out', stagger: 0.08, delay: 0.55 });
  // the pin drops onto the rose paper: shadow grows as it falls, squash, settle, a faint teal ripple
  const tl = gsap.timeline({ delay: 0.35 });
  gsap.set(pin, { y: -window.innerHeight * 0.75, rotationY: 50 });
  gsap.set(pinShadow, { opacity: 0.1, scaleX: 2.4, scaleY: 1.6 });
  tl.to(pin, { y: 0, rotationY: 0, duration: 0.7, ease: 'power2.in' })
    .to(pinShadow, { opacity: 1, scaleX: 1, scaleY: 1, duration: 0.7, ease: 'power2.in' }, 0)
    .to(pin, { scaleY: 0.72, scaleX: 1.18, duration: 0.07, ease: 'power1.out' })
    .add(landStop, '<')
    .fromTo(pinRipple, { opacity: 0.6, scale: 0.15 }, { opacity: 0, scale: 1.3, duration: 1.5, ease: 'power2.out' }, '<')
    .to(pin, { scaleY: 1, scaleX: 1, duration: 0.8, ease: 'elastic.out(1, 0.32)' }, '<0.07');
  // the two prints land behind it, a beat apart
  plates.forEach((p, k) => {
    const print = p.querySelector('.print'), cast = p.querySelector('.cast'), contact = p.querySelector('.contact');
    gsap.set(print, { y: -140, transformOrigin: '50% 100%' }); gsap.set([cast, contact], { opacity: 0 });
    const t = gsap.timeline({ delay: 1.25 + k * 0.25 });
    t.to(print, { y: 0, duration: 0.46, ease: 'power2.in' })
      .to([cast, contact], { opacity: 1, duration: 0.46, ease: 'power2.in' }, 0)
      .to(print, { scaleY: 0.955, scaleX: 1.016, duration: 0.07, ease: 'power1.out' })
      .to(print, { scaleY: 1, scaleX: 1, duration: 0.75, ease: 'elastic.out(1, 0.38)' });
  });
  gsap.from('.room .plate-cap', { opacity: 0, duration: 0.8, delay: 2.1, stagger: 0.15 });
}

revealHeadlines(document.querySelectorAll('.reveal'), { reduced });

// tokenomics: the plate lands, then each allocation stacks up coin by coin
(() => {
  const card = document.querySelector('.tk-card');
  const cols = [...document.querySelectorAll('.stack .col i')];
  if (reduced) return;
  gsap.set(card, { y: -90, transformOrigin: '50% 100%' }); gsap.set(['.tk-cast', '.tk-contact'], { opacity: 0 });
  gsap.set(cols, { scaleY: 0 });
  const tl = gsap.timeline({ paused: true });
  tl.to(card, { y: 0, duration: 0.48, ease: 'power2.in' })
    .to(['.tk-cast', '.tk-contact'], { opacity: 1, duration: 0.48, ease: 'power2.in' }, 0)
    .to(card, { scaleY: 0.985, scaleX: 1.004, duration: 0.07 })
    .to(card, { scaleY: 1, scaleX: 1, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
  cols.forEach((c, k) => {
    const coins = Math.max(4, Math.round(parseFloat(getComputedStyle(c.closest('.stack')).getPropertyValue('--p')) / 2.2));
    tl.to(c, { scaleY: 1, duration: 0.14 * Math.sqrt(coins), ease: `steps(${coins})` }, 0.75 + k * 0.25);
  });
  ScrollTrigger.create({ trigger: '.tk-plate', start: 'top 80%', once: true, onEnter: () => tl.play() });
})();

document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); const t = id.length > 1 && document.querySelector(id);
  if (!t) { if (id.length > 1) e.preventDefault(); return; }
  e.preventDefault();
  window.__lenis ? window.__lenis.scrollTo(t, { duration: 1.4 }) : t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}));
