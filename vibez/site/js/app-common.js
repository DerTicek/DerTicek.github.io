// VIBEZ · Paper Studio · what app.html and going-out.html share: the flags, smooth scroll (unless the shell already
// runs it), headlines that rise out of their baseline, prints whose films play only while they are on screen, and
// quiet copy that comes up in light.
import { smoothScroll } from './paper.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.add('js');

export const q = new URLSearchParams(location.search);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarse = matchMedia('(pointer: coarse)').matches;
export const embed = q.has('embed');
export const phone = () => innerWidth <= 760;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (x, a, b) => clamp((x - a) / (b - a));
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

// one Lenis for the page: the shell's (js/site.js) if it made one, else ours
export function scroller() {
  if (window.__lenis) return window.__lenis;
  return smoothScroll({ reduced, embed });
}

// headlines (.ap-rv): each line rises out of its own baseline, then the mint stop lands
export function revealLines(els) {
  els.forEach((el) => {
    if (reduced || !window.SplitText) { el.classList.add('is-set'); return; }
    const split = new window.SplitText(el, { type: 'lines', linesClass: 'rl', mask: 'lines' });
    gsap.set(split.lines, { yPercent: 106 });
    ScrollTrigger.create({
      trigger: el, start: 'top 84%', once: true,
      onEnter: () => gsap.to(split.lines, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.1, onComplete: () => el.classList.add('is-set') }),
    });
  });
}

// a film plays only while some of it is on screen; it loads when it first comes near
export function playOnScreen(videos) {
  const near = new IntersectionObserver((entries) => entries.forEach((en) => {
    const v = en.target;
    if (en.isIntersecting && !v.src && v.dataset.src) { v.src = v.dataset.src; v.preload = 'auto'; near.unobserve(v); }
  }), { rootMargin: '400px 0px' });
  const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
    const v = en.target;
    v._on = en.isIntersecting;
    if (en.isIntersecting && !reduced) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); }
    else v.pause();
  }), { threshold: 0.01 });
  videos.forEach((v) => { near.observe(v); seen.observe(v); });
  document.addEventListener('visibilitychange', () => {
    videos.forEach((v) => { if (document.hidden) v.pause(); else if (v._on && !reduced) v.play().catch(() => {}); });
  });
}

// quiet copy comes up in light once ([data-ap-fade], with --d for a stagger); groups get .is-in
export function inView(els, cls = 'is-in', margin = '0px 0px -12% 0px') {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add(cls); io.unobserve(en.target); }
  }), { rootMargin: margin });
  els.forEach((el) => { if (reduced) el.classList.add(cls); else io.observe(el); });
}

// the masthead's tone (the shell's .mast[data-tone]) for a stretch of page with its own ground
export function mastTone(tone) {
  const m = document.querySelector('.mast');
  if (m && m.dataset.tone !== tone) m.dataset.tone = tone;
}
export function themeColor(c) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && meta.content !== c) meta.content = c;
}

// seek a video to t without flooding it: one seek at a time, the latest wins
export function seeker(v) {
  let want = 0, busy = false, last = -1;
  const go = () => {
    if (busy || v.readyState < 1) return;
    if (Math.abs(want - last) < 0.004) return;
    busy = true; last = want;
    try { v.currentTime = want; } catch (e) { busy = false; }
  };
  v.addEventListener('seeked', () => { busy = false; go(); });
  v.addEventListener('loadedmetadata', go);
  return (t) => { want = t; go(); };
}

export function loadImage(src) {
  return new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}
