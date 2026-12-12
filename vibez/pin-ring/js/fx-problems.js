// VIBEZ · Paper Studio · home: "Six problems, one app" as an accordion of film strips (fx-problems, 7 Dec 2026).
//
// Six prints of the problems' films stand side by side on the paper (css/fx-problems.css lays them out). This script
// decides which one is open and what follows from it:
//  - pointing at a strip (a mouse, after 90 ms, so a pointer crossing the row on its way does not open every strip it
//    passes) or focusing it (the keyboard) opens it; a click on an open strip goes to its beat in the story below (the
//    strips are ordinary links; home.js scrolls to them, site.js moves the focus). A tap, or a click, on a strip that
//    was closed when it started only opens it: on touch the first tap opens and the second jumps.
//  - only the open strip's film plays: its action once (the site's cards: <id>-act, then <id>-rest on a loop, handed
//    over by site.js's player, VZ.films.act), from the moment its print is at least half on screen; the other five
//    show their posters. A strip that closes fades its film out and lets it go; the section leaving the screen sends
//    the open film back to its start, to play again next time.
//  - the paper takes the open film's colour (data-room): the page's ground (paper.css .ground) is painted by
//    home-story.js from each section's colour, and this section's colour is window.__fxProblems.room; the new colour
//    blooms out of the opened print across the paper first (as the Pin Ring's paper does), then the ground takes it.
//    The section's type turns ivory on the dark films' paper (data-ink), each part as the colour reaches it.
//  - desktops: css places and sizes the strips (transforms and clips, no layout); this script only toggles is-open and
//    is-after (the strips after the open one stand an open strip's width further on).
//  - phones (the rows): a row opened by a tap is brought into view if its print would open below the screen's edge.
//  - nobody touching the strips (9 Dec, Adrian): after 5 s of the open print being seen, the next one opens by itself,
//    round and round, desktops and phones (js/fx-auto.js: a mouse over the strips or keyboard focus holds it, a press
//    or tap keeps the visitor's pick for two intervals; it never moves the page)
// Reduced motion: the strips switch at once, posters only, the paper changes at once, nothing opens by itself.

import { autoAdvance } from './fx-auto.js';   // (nobody touching the strips: the open one hands over to the next)

const sec = document.querySelector('#problems.fxp-sec');
const list = sec?.querySelector('.fxp');
if (list) start();

function start() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');   // (the rows: css's and home-story's test)
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const films = () => window.VZ?.films;

  const S = [...list.querySelectorAll('.fxp-i')].map((li, k) => ({
    li, k, a: li.querySelector('.fxp-s'), v: li.querySelector('video'), print: li.querySelector('.fxp-print'),
    stop: li.querySelector('.fxp-h .stop'), room: rgb(li.dataset.room || '#ECE6D9'), ink: li.dataset.ink || 'dark', seen: 0,
  }));
  let open = Math.max(0, S.findIndex((s) => s.li.classList.contains('is-open')));

  // ------------------------------------------------------------------------------------------------ the paper
  // (home-story.js keeps a reference to this same array and mixes it into the ground as the section comes in)
  const shared = (window.__fxProblems ||= { room: [236, 230, 217] });
  shared.room.splice(0, 3, ...S[open].room);
  sec.dataset.ink = sec.dataset.head = S[open].ink;
  // the masthead reads the paper under it when the page scrolls (site.js): it is told the paper changed
  // (only when it is down over the page: a scroll event also wakes every ScrollTrigger on the page)
  const tellMast = () => { if (document.querySelector('.mast.is-shown')) dispatchEvent(new Event('scroll')); };
  // How the colour arrives, as on the Pin Ring: it blooms out of the opened print across the paper. Each change is a
  // layer in the ground (.ground, under its window light and grain: z-index -1 inside it), a soft-edged circle of the
  // new colour growing from the print's middle until it covers the screen; then the ground itself takes the colour
  // (home-story.js paints it from window.__fxProblems.room) and the layer, with any older ones under it, goes. A change
  // made while one is still spreading starts its own on top, so quick changes overlap like washes and nothing jumps.
  // When this section is not what the paper shows (it is coming in or going out, home-story mixes it with its
  // neighbours'), the colour is eased in place instead (a bloom of the pure colour would not match the mix).
  const ground = document.querySelector('.ground');
  const head = sec.querySelector('.hs-intro-head') || sec;
  const next = document.querySelector('#p-time') || sec.nextElementSibling;
  const BLOOM = 1150, EASE = 950;
  // the disc (css .fxp-bloom): 512 px across, solid to 66% of its radius, soft to its rim; it is drawn once and only
  // scaled (on the compositor: no painting while it grows)
  const DISC_SOLID = 256 * 0.66, DISC0 = 0.16;
  const blooms = [];
  let tw = null, raf = 0, inkT = 0, headT = 0;
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  // how much of the paper is this section's (home-story.js's rule: a stretch takes over as its top rises from 62% to
  // 20% of the screen)
  // (read when a change starts and on scroll while a bloom spreads, never in the frame loop: no layout reads there)
  let shareNow = 1;
  const share = () => {
    const vh = innerHeight, a = smooth((vh * 0.62 - sec.getBoundingClientRect().top) / (vh * 0.42));
    const b = next ? smooth((vh * 0.62 - next.getBoundingClientRect().top) / (vh * 0.42)) : 0;
    return (shareNow = a * (1 - b));
  };
  addEventListener('scroll', () => { if (blooms.length) share(); }, { passive: true });
  const css = (c) => `rgb(${c.map(Math.round).join(', ')})`;
  function tint(s) {
    clearTimeout(inkT); clearTimeout(headT);
    if (reduced || !ground) { blooms.splice(0).forEach((b) => b.el.remove()); tw = null; shared.room.splice(0, 3, ...s.room); sec.dataset.ink = sec.dataset.head = s.ink; tellMast(); return; }
    const now = performance.now();
    if (share() > 0.97) {
      // (from the middle of the print where it will stand: on desktops each strip is an open strip's width, placed and
      // cut to size by css, so its open place is worked out from the list: k closed strips and their gaps from the left)
      let x, y;
      if (flowQ.matches) { const r = s.print.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
      else {
        const lr = list.getBoundingClientRect(), O = s.li.offsetWidth, pw = s.li.querySelector('.fxp-plate').offsetWidth;
        x = lr.left + s.k * (lr.width - O) / 5 + pw / 2; y = lr.top + lr.height / 2;
      }
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const el = document.createElement('div');
      el.className = 'fxp-bloom';
      el.style.setProperty('--c', css(s.room));
      ground.append(el);
      const end = R / DISC_SOLID;
      blooms.push({ el, c: s.room, t0: now, x, y, end });
      tw = null;
      // the type turns as the colour reaches it: the answer beside the print at once (it rises in later anyway), the
      // section's head when the bloom's solid middle gets to it
      const reach = (px, py) => {
        const k = (Math.hypot(px - x, py - y) / DISC_SOLID - DISC0) / (end - DISC0);
        return k <= 0 ? 0 : k >= 1 ? BLOOM : (1 - Math.cbrt(1 - k)) * BLOOM;
      };
      // (its middle: the type changes over half a second, while the colour's soft edge crosses the lines)
      const hr = head.getBoundingClientRect();
      inkT = setTimeout(() => { sec.dataset.ink = s.ink; }, BLOOM * 0.12);
      headT = setTimeout(() => { sec.dataset.head = s.ink; }, reach((hr.left + hr.right) / 2, (hr.top + hr.bottom) / 2));
    } else {
      blooms.splice(0).forEach((b) => { shared.room.splice(0, 3, ...b.c); b.el.remove(); });
      tw = { from: shared.room.slice(), to: s.room, t0: now };
      inkT = setTimeout(() => { sec.dataset.ink = sec.dataset.head = s.ink; }, EASE * 0.3);
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function step(now) {
    raf = 0;
    if (tw) {
      const u = Math.min(1, (now - tw.t0) / EASE), e = easeIO(u);
      for (let i = 0; i < 3; i++) shared.room[i] = tw.from[i] + (tw.to[i] - tw.from[i]) * e;
      if (u >= 1) tw = null;
    }
    if (blooms.length) {
      const w = shareNow;
      for (let k = 0; k < blooms.length; k++) {
        const b = blooms[k], u = Math.min(1, (now - b.t0) / BLOOM);
        // fast from the print, slowing as it reaches the edges (an ink spreading in wet paper); from about the print's
        // own width to where its solid middle covers the farthest corner of the screen
        const sc = DISC0 + (b.end - DISC0) * (1 - Math.pow(1 - u, 3));
        b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) scale(${sc.toFixed(4)})`;
        b.el.style.opacity = w.toFixed(3);
        if (u >= 1 && !b.done) { b.done = now; shared.room.splice(0, 3, ...b.c); }
      }
      // a finished layer goes (with every older one) two frames after the ground has its colour, so nothing flashes
      let last = -1;
      blooms.forEach((b, k) => { if (b.done && now - b.done > 40) last = k; });
      if (last >= 0) blooms.splice(0, last + 1).forEach((b) => b.el.remove());
    }
    if (tw || blooms.length) raf = requestAnimationFrame(step);
    else tellMast();
  }

  // ------------------------------------------------------------------------------------------------ the films
  // on: the open print is at least half on screen (an action is seen from its start, as the site's cards are)
  let pageOn = !document.hidden;
  let dealt = true;
  const on = () => !reduced && pageOn && dealt && S[open].seen >= 0.5;
  let playT = 0, moveT = 0;
  function play() {
    const s = S[open], v = s.v, f = films();
    if (!v || !f || !on()) return;
    if (!s.card) {
      // The chat starts on empty teal. Keep its full, matching still above the
      // video while the browser replaces the action with the typing loop.
      if (s.li.dataset.film === 'night') {
        const cover = s.li.querySelector('.fxp-poster');
        s.cover = () => { cover.style.zIndex = '1'; };
        v.addEventListener('ended', () => {
          if (v.dataset.phase === 'act' && s.k === open) s.cover();
        });
        s.uncover = () => cover.style.removeProperty('z-index');
      }
      s.card = f.act(v, () => s.k === open && on());   // site.js's player: the action once, then the rest on a loop, handed over with no flash
      // shown once it has put a frame on the screen ('playing' can come a few frames before the first one is drawn)
      const shown = () => {
        if (s.k !== open || !v.getAttribute('src') || v.ended) return;
        s.li.classList.add('is-playing');
        if (v.loop && v.readyState >= 2) s.uncover?.();
      };
      v.addEventListener('playing', () => {
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(shown);
        else requestAnimationFrame(() => requestAnimationFrame(shown));
      });
    }
    clearTimeout(s.unT);
    // (site.js gives a print its 1080 file when it is drawn wider than 800 device px, measured the first time it loads:
    // here that is mid-change, when the print's width is not its own yet. Its open width decides: never wider than
    // the 720 file needs on any screen this layout runs on, so the 720 file, as its poster)
    if (v._hd === undefined) {
      const fw = flowQ.matches ? list.clientWidth * 0.44 : list.clientHeight * 9 / 16;
      if (fw * Math.min(2, devicePixelRatio || 1) <= 800) v._hd = false;
    }
    // A quick reopen may have cancelled the swap before the loop loaded.
    if (v.ended && v.dataset.phase === 'rest' && s.interrupted) {
      s.cover?.();
      s.card.toRest(true);
    }
    s.interrupted = false;
    if (!v.getAttribute('src')) { v.preload = 'auto'; s.card.toAct(); }
    // (an action that has ended stands on its last frame while its rest is fetched: play() would run it again)
    if (v.paused && !(v.ended && v.dataset.phase === 'rest')) v.play().catch(() => {});
  }
  function pause(s) { if (s.v && !s.v.paused) s.v.pause(); }
  // let a film go: it fades out over its poster, then its file is dropped (its next opening starts from the action)
  function release(s, delay = 340) {
    const v = s.v; if (!v) return;
    pause(s);
    s.interrupted = v.ended && v.dataset.phase === 'rest';
    s.uncover?.();
    s.li.classList.remove('is-playing');
    v._swap = (v._swap || 0) + 1;            // (cancels a hand-over to the rest that is on its way: site.js's swap)
    clearTimeout(s.unT);
    s.unT = setTimeout(() => {
      if (s.k === open && on()) return;
      if (v.getAttribute('src')) { v.removeAttribute('src'); v.load(); }
      v.style.background = ''; delete v.dataset.phase;
    }, delay);
  }
  // only the open strip is watched: its ratio decides
  const io = new IntersectionObserver((ens) => {
    ens.forEach((en) => { const s = S.find((x) => x.print === en.target); if (s) s.seen = en.isIntersecting ? en.intersectionRatio : 0; });
    const s = S[open];
    if (on()) play();
    else if (s.seen === 0) release(s, 0);   // off the screen: back to its start
    else pause(s);
    if (on() && !s.landed) land(s);
  }, { threshold: [0, 0.5, 0.75] });
  S.forEach((s) => io.observe(s.print));
  function syncPlayback() {
    pageOn = !document.hidden && !list.closest('[inert]');
    if (on()) play(); else pause(S[open]);
  }
  document.addEventListener('visibilitychange', syncPlayback);
  document.addEventListener('vz:menu', syncPlayback);

  // the answer's mint stop lands as the strip opens
  function land(s) {
    if (!s.stop) return;
    s.landed = true;
    s.stop.classList.remove('is-landed'); void s.stop.offsetWidth; s.stop.classList.add('is-landed');
  }

  // ------------------------------------------------------------------------------------------------ opening
  function setOpen(k, { reveal = false } = {}) {
    if (k === open) return;
    const prev = S[open], s = S[k];
    open = k;
    // (while the strips move, the open print's soft shadow is not drawn: css .fxp.is-moving)
    if (!reduced) { list.classList.add('is-moving'); clearTimeout(moveT); moveT = setTimeout(() => list.classList.remove('is-moving'), 820); }
    prev.li.classList.remove('is-open'); s.li.classList.add('is-open');
    S.forEach((x) => x.li.classList.toggle('is-after', x.k > k));   // (desktop: the strips after the open one stand on)
    prev.landed = false;
    release(prev);
    land(s);
    tint(s);
    if (reveal) bringIntoView(s);
    // the film starts once the print has most of its width (its first frame is seen, not passed in the move)
    clearTimeout(playT); playT = setTimeout(play, reduced ? 0 : 380);
  }

  // phones: the opened row's print must not open below the screen's edge (the page never moves by itself otherwise)
  function bringIntoView(s) {
    if (!flowQ.matches) return;
    const cs = getComputedStyle(list);
    const row = parseFloat(cs.getPropertyValue('--fxp-row')) || 64;
    const gap = 8;
    const w = list.clientWidth, pph = w * 0.44 * 16 / 9, below = 20;
    const top = list.getBoundingClientRect().top + s.k * (row + gap);    // where the row will be once it is the open one
    const bottom = top + row + pph + below;
    const mastH = 76;
    if (bottom > innerHeight - 12 || top < mastH) {
      const y = scrollY + top - Math.max(mastH, Math.min(innerHeight * 0.18, innerHeight - (bottom - top) - 12));
      window.VZ?.scrollTo ? window.VZ.scrollTo(y, { offset: 0 }) : scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
  }

  S.forEach((s) => {
    let hoverT = 0;
    s.li.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverT); hoverT = setTimeout(() => setOpen(s.k), 90);
    });
    s.li.addEventListener('pointerleave', () => clearTimeout(hoverT));
    // the keyboard (and a press, which focuses too): open at once
    s.a.addEventListener('focus', () => setOpen(s.k));
    // was it open when the press began? (the press's own focus opens it before the click arrives)
    s.a.addEventListener('pointerdown', () => { s.wasOpen = s.k === open; });
    // (caught on the way down, at the strip: home.js gives every #link its own smooth jump, on the link itself, and
    // that must not run for a press that only opens the strip)
    s.li.addEventListener('click', (e) => {
      if (!e.target.closest?.('.fxp-s')) return;
      const was = s.wasOpen ?? s.k === open;
      s.wasOpen = undefined;
      if (was) return;                         // open: an ordinary link to its beat (home.js / site.js scroll there)
      e.preventDefault(); e.stopPropagation();   // closed: this press only opens it
      const opened = s.k !== open;
      setOpen(s.k, { reveal: true });
      if (!opened) bringIntoView(s);
    }, true);
  });

  // the deal: the prints come on to the paper one after another as the section arrives (its first film starts once they
  // are down); not with reduced motion, not if the list is already on screen when this runs
  if (!reduced && list.getBoundingClientRect().top > innerHeight * 0.8) {
    list.classList.add('fxp-deal');
    dealt = false;
    const dio = new IntersectionObserver((ens) => {
      if (!ens.some((en) => en.isIntersecting)) return;
      dio.disconnect();
      list.classList.add('is-in');
      // the open print's film starts as soon as that print is down; the rest of the deal goes on around it
      setTimeout(() => { dealt = true; if (on()) { play(); if (!S[open].landed) land(S[open]); } }, 650 + open * 75);
      setTimeout(() => {
        list.classList.remove('fxp-deal', 'is-in');       // (back to the plain rules: nothing left in the way)
      }, 1100 + S.length * 75);
    }, { threshold: 0.2 });
    dio.observe(list);
  }

  // nobody touching the strips: after a while the next one opens (js/fx-auto.js), round and round; its clock runs
  // while the open print is seen as its film needs (half on screen, dealt), so each one is seen for its whole time
  autoAdvance({
    list, count: S.length, open: () => open, go: (k) => setOpen(k), seen: () => S[open].seen >= 0.5, ready: () => dealt,
    bar: (k) => S[k].li.querySelector('.fxp-go'),   // (the countdown: "See how"'s underline fills up)
  });

  // test hook: ?fxp=3 opens the fourth strip at load
  const q = new URLSearchParams(location.search).get('fxp');
  if (q !== null && S[+q]) setOpen(+q);
}
