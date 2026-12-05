// VIBEZ · Paper Studio · Going out (going-out.html)
//
// One night, on the film's clock. The lead is the film's arched door (assets/film/full/venues.mp4): its split-flap
// clock steps out of the picture on to the paper, big, and flips with the film's own (19:00 at frame 4, 19:10 at 14,
// 19:20 at 21, 19:30 at 29); when the camera goes in through the door the clock flips to the time it is where you are
// (real time), and the door waits for the next round. Below, a small copy of the clock keeps the night's time as the
// film's reservations come round (the table at 20:30, the gig at 21:00). Then the night comes back for the group chat
// that never decides (the film's man has stayed in, at his window; the chat the film showed a shot before goes on round
// him on the page, one bubble at a time), and the answers: see who's out (the
// film's peg friends come out on to the paper), invite in one click (the envelope opens at the seal), share the
// moments (the night's photos land on the paper).
import { reduced, phone, clamp, smooth, range, scroller, revealLines, playOnScreen, inView } from './app-common.js';

const { gsap, ScrollTrigger } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

scroller();
if (!window.VZ?.films) playOnScreen($$('main video[data-src]:not([data-own])'));
document.fonts?.ready.then(() => revealLines($$('.ap-rv')));

// =====================================================================================================================
// the split-flap clock
// =====================================================================================================================
function makeClock(root) {
  const flaps = $$('.fl', root).map((fl) => {
    fl.innerHTML = '<span class="ft"><b></b></span><span class="fb"><b></b></span><span class="ff"><b></b></span><span class="fk"><b></b></span>';
    const [ft, fb, ff, fk] = $$('b', fl);
    return { fl, ft, fb, ff, fk, v: '', t: 0 };
  });
  const setDigit = (f, d, anim) => {
    if (f.v === d) return;
    const old = f.v || d;
    f.v = d; clearTimeout(f.t);
    if (!anim || reduced) { f.ft.textContent = f.fb.textContent = f.ff.textContent = f.fk.textContent = d; f.fl.classList.remove('is-flip'); return; }
    f.ft.textContent = d; f.fb.textContent = old; f.ff.textContent = old; f.fk.textContent = d;
    f.fl.classList.remove('is-flip'); void f.fl.offsetWidth; f.fl.classList.add('is-flip');
    f.t = setTimeout(() => { f.fb.textContent = d; f.ff.textContent = d; f.fl.classList.remove('is-flip'); }, 460);
  };
  let cur = '';
  return {
    get value() { return cur; },
    set(hhmm, anim = true) {
      if (hhmm === cur) return;
      cur = hhmm;
      const ds = hhmm.replace(':', '').split('');
      // a real board turns its flaps a hair apart, right to left
      ds.forEach((d, i) => { const go = () => setDigit(flaps[i], d, anim); if (anim && !reduced) setTimeout(go, (3 - i) * 45); else go(); });
      root.setAttribute('aria-label', `Split-flap clock: ${hhmm}`);
    },
  };
}
const now = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// =====================================================================================================================
// the lead: the door at 19:30
// =====================================================================================================================
(function lead() {
  const sec = $('.go-lead'); if (!sec) return;
  const film = $('.go-door-film', sec), clockEl = $('.go-door .go-clock', sec);
  const capA = $('.go-cap-a', sec), capB = $('.go-cap-b', sec);
  const clock = makeClock(clockEl);
  const caption = (a, b) => { capA.textContent = a; capB.textContent = b; };
  clock.set(now(), false); caption('Now', 'real time');
  const h1 = $$('.go-h1 .ap-ln > span', sec), stop = $('.go-h1 .stop', sec);
  if (reduced) { stop.classList.remove('is-pending'); return; }
  gsap.set(h1, { yPercent: 108 });
  document.fonts?.ready.then(() => gsap.to(h1, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1, delay: 0.15,
    onComplete: () => { stop.classList.remove('is-pending'); stop.classList.add('is-landed'); } }));

  // the film's clock, by its own frames (full clip, 30 fps)
  const FILM_TIME = (t) => t < 14 / 30 ? '19:00' : t < 21 / 30 ? '19:10' : t < 29 / 30 ? '19:20' : '19:30';
  const START = 0.17, END = 3.06;   // after its morph in; before its morph out (the camera is in through the door)
  film.src = '../assets/film/full/venues.mp4';
  film.preload = 'auto';
  let state = 'rest', vis = true, wait = 0, raf = 0;
  const tick = () => {
    raf = 0;
    if (state !== 'play') return;
    const t = film.currentTime;
    if (t >= END) { film.pause(); state = 'out'; setTimeout(rest, 650); return; }
    clock.set(FILM_TIME(t));
    raf = requestAnimationFrame(tick);
  };
  const play = () => {
    if (!vis || document.hidden || state === 'play') return;
    clearTimeout(wait);
    state = 'play';
    try { film.currentTime = START; } catch (e) { /* not loaded yet */ }
    clock.set('19:00'); caption('Tonight', 'reserved');
    film.play().then(() => { if (!raf) raf = requestAnimationFrame(tick); }).catch(() => { state = 'rest'; });
  };
  function rest() {
    state = 'rest';
    try { film.currentTime = START; } catch (e) { /* */ }
    clock.set(now()); caption('Now', 'real time');
    clearTimeout(wait); wait = setTimeout(play, 6500);
  }
  // the minute turns while you look
  setInterval(() => { if (state === 'rest') clock.set(now()); }, 5000);
  const start = () => { clearTimeout(wait); wait = setTimeout(play, 1300); };
  if (film.readyState >= 2) start(); else film.addEventListener('loadeddata', start, { once: true });
  new IntersectionObserver((en) => {
    vis = en[0].isIntersecting;
    if (!vis) { clearTimeout(wait); if (state === 'play') { film.pause(); rest(); clearTimeout(wait); } }
    else if (state === 'rest') { clearTimeout(wait); wait = setTimeout(play, 900); }
  }, { threshold: 0.25 }).observe($('.go-door', sec));
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') { film.pause(); rest(); } });
})();

// =====================================================================================================================
// certainty, hour by hour: the small clock flips to each reservation's time as it comes up
// =====================================================================================================================
(function hours() {
  const el = $('.go-hours-clock .go-clock'); if (!el) return;
  const clock = makeClock(el);
  clock.set('19:30', false);
  const hours = $$('.go-hour');
  hours.forEach((h, i) => ScrollTrigger.create({
    trigger: h, start: 'top 55%', end: 'bottom 55%',
    onToggle: (st) => { if (st.isActive) clock.set(h.dataset.time); else if (i === 0 && st.direction < 0) clock.set('19:30'); },
  }));
  // the film's cards step out on to the paper as their hour comes
  if (reduced) return;
  const tent = $('.go-tent'), tick = $('.go-ticket-print');
  if (tent) gsap.fromTo(tent, { x: 70, y: -30, rotate: 6, opacity: 0 }, { x: 0, y: 0, rotate: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: tent.closest('.go-hour-stage'), start: 'top 75%', end: 'top 30%', scrub: 0.6 } });
  if (tick) gsap.fromTo(tick, { x: -90, y: -50, rotate: -8, opacity: 0 }, { x: 0, y: 0, rotate: 7, opacity: 1, ease: 'none', scrollTrigger: { trigger: tick.closest('.go-hour-stage'), start: 'top 75%', end: 'top 30%', scrub: 0.6 } });
})();

// =====================================================================================================================
// the group chat: the night comes back as a sheet laid over the page; the chat's bubbles come up one by one
// =====================================================================================================================
(function chat() {
  const sec = $('.go-chat'); if (!sec) return;
  const pin = $('.go-chat-pin', sec), bubs = $$('.go-bub', sec), lines = $$('.go-chat-h .ap-ln > span', sec);
  if (reduced) { bubs.forEach((b) => b.classList.add('is-in')); return; }
  gsap.set(lines, { yPercent: 108 });
  let shown = false, lastCi = '';
  const ground = $('.ground');
  const AT = [0.14, 0.28, 0.42, 0.56];
  ScrollTrigger.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onLeave: () => { if (ground) ground.style.backgroundColor = ''; },
    onLeaveBack: () => { if (ground) ground.style.backgroundColor = ''; },
    onUpdate: (st) => {
      const p = st.progress;
      bubs.forEach((b, i) => b.classList.toggle('is-in', p >= AT[i]));
      const k = 1 - smooth(range(p, 0, 0.1)) + smooth(range(p, 0.9, 1));
      const ci = `${(k * (phone() ? 10 : 34)).toFixed(1)}px`;
      if (ci !== lastCi) { lastCi = ci; pin.style.setProperty('--ci', ci); pin.style.setProperty('--cr', `${(k * 28).toFixed(1)}px`); }
      const g = k < 0.001 ? '#04383D' : '';
      if (ground && ground.style.backgroundColor !== g) ground.style.backgroundColor = g;
    },
  });
  ScrollTrigger.create({ trigger: sec, start: 'top 60%', onEnter: () => { if (shown) return; shown = true; gsap.to(lines, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.1 }); } });
})();

// =====================================================================================================================
// see who's out, the envelope, the photos, create the moment
// =====================================================================================================================
inView($$('.go-crowd'), 'is-in', '0px 0px -18% 0px');

(function invite() {
  const env = $('.go-env'); if (!env) return;
  const seal = $('.go-env-seal', env);
  const toggle = () => {
    const open = !env.classList.contains('is-open');
    env.classList.toggle('is-open', open);
    seal.setAttribute('aria-pressed', String(open));
    seal.setAttribute('aria-label', open ? 'Close the invitation' : 'Open the invitation');
  };
  seal.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  env.addEventListener('click', () => { if (env.classList.contains('is-open')) toggle(); });
})();

(function photos() {
  const st = $('.go-moments-stage'); if (!st) return;
  const ph = $$('.go-ph', st);
  if (reduced) { ph.forEach((p) => p.classList.add('is-in')); return; }
  const io = new IntersectionObserver((en) => {
    if (!en[0].isIntersecting) return;
    io.disconnect();
    ph.forEach((p, i) => setTimeout(() => p.classList.add('is-in'), 200 + i * 230));
  }, { rootMargin: '0px 0px -30% 0px' });
  io.observe(st);
})();

(function create() {
  const box = $('.go-create-lines'); if (!box) return;
  const lines = $$('.ap-ln > span', box), stops = $$('.stop', box);
  if (reduced) return;
  gsap.set(lines, { yPercent: 108 }); stops.forEach((s) => s.classList.add('is-pending'));
  ScrollTrigger.create({ trigger: box, start: 'top 80%', once: true, onEnter: () => gsap.to(lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12,
    onComplete: () => stops.forEach((s, i) => setTimeout(() => { s.classList.remove('is-pending'); s.classList.add('is-landed'); }, i * 260)) }) });
})();

addEventListener('load', () => ScrollTrigger.refresh());
