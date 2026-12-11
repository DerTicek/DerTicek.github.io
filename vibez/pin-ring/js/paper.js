// VIBEZ · Paper Studio · shared motion: things drop onto the paper, land with a squash, settle.
const { gsap, ScrollTrigger } = window;

// The mint full stop is an inline-block, and a line may break before an inline-block: keep it with its last word.
document.querySelectorAll('.stop').forEach((stop) => {
  const prev = stop.previousSibling;
  if (!prev || prev.nodeType !== 3) return;
  const m = prev.textContent.match(/(\S+)$/);
  if (!m) return;
  prev.textContent = prev.textContent.slice(0, -m[1].length);
  const keep = document.createElement('span');
  keep.style.whiteSpace = 'nowrap';
  stop.before(keep);
  keep.append(m[1], stop);
});

export function smoothScroll({ reduced, embed }) {
  if (window.__lenis) return window.__lenis;   // (js/site.js made one already)
  if (reduced || embed || !window.Lenis || matchMedia('(pointer: coarse)').matches) return null;
  // a box with its own scroll keeps the wheel (as js/site.js's)
  const ownScroll = window.__ownScroll || ((n) => n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY));
  const lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 0.95, prevent: ownScroll });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
  return lenis;
}

// a print falls a short way, lands (squash), settles; its shadow sharpens as it meets the paper,
// and a faint teal ripple runs out across the paper from its foot.
export function landPlates(plates, { reduced, stagger = 0.125 } = {}) {
  const groups = new Map();
  plates.forEach((p) => {
    const ripple = document.createElement('span'); ripple.className = 'paper-ripple'; ripple.setAttribute('aria-hidden', 'true');
    p.appendChild(ripple);
    if (reduced) return;
    const key = p.closest('.grid, section');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  if (reduced) return;
  groups.forEach((list) => {
    list.forEach((p, k) => {
      const print = p.querySelector('.print'), cast = p.querySelector('.cast'), contact = p.querySelector('.contact'), ripple = p.querySelector('.paper-ripple');
      gsap.set(print, { y: -48, opacity: 0, transformOrigin: '50% 100%' });
      gsap.set(cast, { opacity: 0 }); gsap.set(contact, { opacity: 0, scaleX: 1.8 });
      const tl = gsap.timeline({ paused: true, delay: k * stagger });
      tl.to(print, { opacity: 1, duration: 0.14, ease: 'none' })
        .to(print, { y: 0, duration: 0.4, ease: 'power2.in' }, 0)
        .to(cast, { opacity: 1, duration: 0.4, ease: 'power2.in' }, 0)
        .to(contact, { opacity: 1, scaleX: 1, duration: 0.4, ease: 'power2.in' }, 0)
        .to(print, { scaleY: 0.955, scaleX: 1.016, duration: 0.07, ease: 'power1.out' }, 0.4)
        .fromTo(ripple, { opacity: 0.5, scale: 0.25 }, { opacity: 0, scale: 1.6, duration: 1.4, ease: 'power2.out' }, '<')
        .to(print, { scaleY: 1, scaleX: 1, duration: 0.75, ease: 'elastic.out(1, 0.38)' }, '<0.07');
      ScrollTrigger.create({ trigger: p, start: 'top 88%', once: true, onEnter: () => tl.play() });
    });
  });
}

// loops only decode while they are on screen
export function playWhenVisible(videos) {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const v = en.target;
    if (en.isIntersecting) {
      if (!v.src && v.dataset.src) { v.src = v.dataset.src; v.preload = 'auto'; }
      v.play().catch(() => {});
    } else v.pause();
  }), { rootMargin: '120px 0px' });
  videos.forEach((v) => io.observe(v));
  document.addEventListener('visibilitychange', () => { if (document.hidden) videos.forEach((v) => v.pause()); });
}

// A headline split into lines for the rise (the audit, 6 Dec; js/site.js does the same for its own). Where the last word
// and its stop (the nowrap "keep" span) wrap on to a line of their own, SplitText leaves an empty copy of that span at
// the end of the line before, and the empty copy took a line to itself: a blank line in the headline on phones. The
// empty copies are taken out; a headline still waiting is split again when the window's width changes; and once it has
// risen it goes back to plain text, so it reflows like any other text.
// (the audit, 6 Dec; the same two helpers are in js/site.js) A headline waiting to rise must stand exactly where its plain text will: once risen it goes back
// to plain text, and any difference between the two layouts is a hop at that moment (the home page's "What are you
// waiting for? Join VIBEZ today." grew 15 px and pushed its card's copy down: its small first line is a block with a
// margin in plain text, and loses both inside a split line). lineTops: where each line of text sits, from the element's
// top. seatLines: after the split, each masked line is moved (position: relative, so nothing else is pushed) to where
// that line sat before, and the element is held at its plain height until it is plain text again. A headline whose two layouts already agree is untouched.
const lineTops = (el) => {
  const top0 = el.getBoundingClientRect().top, rects = [], r = document.createRange();
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    if (!n.data.trim()) continue;
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 0.5 && b.height > 0.5) rects.push(b);
  }
  rects.sort((a, b) => a.top - b.top);
  const lines = [];
  for (const b of rects) {
    const L = lines[lines.length - 1], mid = (b.top + b.bottom) / 2;
    if (L && mid > L.top && mid < L.bottom) L.bottom = Math.max(L.bottom, b.bottom); else lines.push({ top: b.top, bottom: b.bottom });
  }
  return lines.map((L) => L.top - top0);
};
const seatLines = (el, lines, tops, h0) => {
  const now = lineTops(el);
  if (now.length === tops.length && now.length === lines.length) {
    lines.forEach((line, i) => {
      const d = tops[i] - now[i], mask = line.parentElement !== el ? line.parentElement : line;
      if (Math.abs(d) > 0.5) { mask.style.position = 'relative'; mask.style.top = `${d.toFixed(2)}px`; }
    });
  }
  if (Math.abs(h0 - el.getBoundingClientRect().height) > 0.5) el.style.height = `${h0.toFixed(2)}px`;
};
const waitingLines = new Set();
let wLines = innerWidth, tLines = 0;
addEventListener('resize', () => {
  if (innerWidth === wLines || !waitingLines.size) return;
  clearTimeout(tLines);
  tLines = setTimeout(() => { wLines = innerWidth; waitingLines.forEach((it) => { it.s.revert(); it.s = it.split(); }); }, 160);
});
export function riseLines(el, y = 105) {
  const it = {
    split: () => {
      el.style.height = '';
      const tops = lineTops(el), h0 = el.getBoundingClientRect().height;
      const s = new window.SplitText(el, { type: 'lines', linesClass: 'rl', mask: 'lines' });
      el.querySelectorAll('span:empty').forEach((n) => { if (n.style.whiteSpace === 'nowrap') n.remove(); });
      seatLines(el, s.lines, tops, h0);
      gsap.set(s.lines, { yPercent: y });
      return s;
    },
    rise: () => {
      waitingLines.delete(it);
      gsap.to(it.s.lines, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.1, onComplete: () => { it.s.revert(); el.style.height = ''; el.classList.add('is-set'); } });
    },
  };
  it.s = it.split();
  waitingLines.add(it);
  return it;
}

// headline lines rise out of their own baseline; when the last line is set, the mint full stop lands.
export function revealHeadlines(els, { reduced }) {
  els.forEach((el) => {
    if (el.dataset.rv) return;   // (js/site.js reveals it)
    el.dataset.rv = 'paper';
    if (reduced || !window.SplitText) { el.classList.add('is-set'); return; }
    const it = riseLines(el, 105);
    ScrollTrigger.create({
      trigger: el, start: 'top 82%', once: true,
      onEnter: () => it.rise(),
    });
  });
}

// the paper changes colour by chapter, like the film's grounds: slow, deliberate, scroll-linked
export function groundChapters(chapters, base) {
  const ground = document.querySelector('.ground');
  const meta = document.querySelector('meta[name="theme-color"]');
  const mix = gsap.utils.interpolate;
  let last = '';
  const update = () => {
    let c = typeof base === 'function' ? base() : base;
    const vh = innerHeight;
    chapters.forEach(({ el, color }) => {
      const top = el.getBoundingClientRect().top;
      const p = Math.min(1, Math.max(0, (vh * 0.62 - top) / (vh * 0.42))); // over the empty paper between chapters
      const e = p * p * (3 - 2 * p);
      if (e > 0) c = mix(c, color, e);
    });
    if (c === last) return;   // (11 Dec, the speed pass: written when it changes, not on every frame)
    last = c;
    ground.style.backgroundColor = c;
    if (meta) meta.content = c;
  };
  gsap.ticker.add(update);
  update();
}
