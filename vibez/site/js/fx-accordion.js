// VIBEZ · Paper Studio · Going out: the five kinds of place (fx-accordion, 7 Dec 2026). css/fx-accordion.css.
//
// Five prints of the film side by side (phones: stacked), one for each kind of place the app books. One is open: its
// window onto the print has grown to the whole upright print, and its line of copy stands beside it. The list's
// data-open says which (the CSS grid moves between the states); this file decides when:
//   desktop   hovering a strip opens it (after a short pause, so a pointer passing over does not open everything);
//             clicking the open one follows its link
//   touch     the first tap opens a strip, the second follows its link (no hover); on phones the row you touched stays
//             under your finger while the row above it closes, and an open row that runs off the screen is brought up
//   keyboard  focus opens a strip (Tab walks them), Enter follows its link; a screen reader's click always follows
//             (everything a strip says is in the page already)
// Only the open print plays, and only while the section is on screen: its action once (the site's cards: the table
// set and the toast, the clock flipping to 19:30; ours: the needle swinging to the cup, the guitar starting to rock,
// the wheel starting to turn), then its rest, a seamless loop (js/site.js VZ.films.act: the hand-over is on one frame).
// Nobody touching the strips (9 Dec, Adrian): after 5 s of the open print being on screen, the next one opens by itself,
// round and round, desktops and phones (js/fx-auto.js: a mouse over the strips or keyboard focus holds it, a press or
// tap keeps the visitor's pick for two intervals; stacked, it never moves the page: the list keeps its height).
// A strip that closes stops where it is. When the section has left the screen, every print goes back to the start
// of its action, to play it again next time. Reduced motion: the strips switch without moving, posters only (each
// film's settled picture), nothing plays.
import { autoAdvance } from './fx-auto.js';   // (nobody touching the strips: the open one hands over to the next)

const sec = document.querySelector('.fxa');
if (sec) init(sec);

function init(sec) {
  const list = sec.querySelector('.fxa-list');
  const items = [...list.querySelectorAll(':scope > .fxa-k')];
  const links = items.map((li) => li.querySelector('.fxa-a'));
  const vids = items.map((li) => li.querySelector('video'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const side = matchMedia('(min-width: 1000px) and (orientation: landscape)');   // (css: side by side; else stacked)
  const films = () => window.VZ?.films || null;
  const DUR = 800;                                     // (css: --fxa-dur)
  let open = Math.max(0, items.findIndex((li) => li.classList.contains('is-open')));
  let onScreen = false, hoverT = 0, onScreenOf = () => {};

  // Two links go to this page's own hours (20:30 the table, 21:00 the gig): ids go-2030 and go-2100, in the page since
  // the merge; given here too if a copy of the page lacks them.
  [['20:30', 'go-2030'], ['21:00', 'go-2100']].forEach(([t, id]) => {
    const el = document.querySelector(`.go-hour[data-time="${t}"]`);
    if (el && !el.id) el.id = id;
  });

  // ------------------------------------------------------------------------------------------------ the films
  const posterOf = (url) => url.replace(/\.mp4$/, '.jpg');
  if (reduced) vids.forEach((v) => { v.poster = posterOf(v.dataset.src); });
  const cards = new Map();
  const card = (v) => {
    if (!cards.has(v)) cards.set(v, films()?.act ? films().act(v) : null);
    return cards.get(v);
  };
  const load = (v) => {                                // (its action, ready to play; nothing loads before it is near)
    if (reduced || v.src) return;
    const c = card(v);
    if (c) c.toAct(); else { v.loop = true; v.src = v.dataset.src; }
    v.preload = 'auto';
  };
  const play = () => {
    vids.forEach((v, k) => { if (k !== open && !v.paused) v.pause(); });
    if (reduced || !onScreen || document.hidden) return;
    const v = vids[open];
    load(v);
    v._played = true;
    // (an action that has ended stands on its last frame while its rest is fetched: playing it would run it again)
    if (v.paused && !(v.ended && v.dataset.phase === 'rest')) v.play().catch(() => {});
  };
  const rewind = () => vids.forEach((v) => {          // back to the start of each action, for next time
    if (!v._played) return;
    v._played = false;
    v.pause();
    const c = card(v);
    if (c) c.toAct();
  });
  const ready = films()?.ready || Promise.resolve();
  ready.then(() => {
    // near: the open print's action loads; with a mouse, the other four follow when the page is idle, so a strip
    // that opens under the pointer starts playing at once (a video's first start costs a frame or two of decoding:
    // done here, never in the middle of a strip opening). Touch loads a print as it is tapped.
    const fine = matchMedia('(pointer: fine)').matches;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
    const near = new IntersectionObserver((ens) => {
      if (!ens.some((en) => en.isIntersecting)) return;
      near.disconnect();
      load(vids[open]);
      if (fine && !reduced) vids.forEach((v, k) => setTimeout(() => idle(() => load(v), { timeout: 2000 }), 400 + k * 250));
    }, { rootMargin: '600px 0px' });
    near.observe(list);
    // the open print plays while at least 30 % of it is on screen; once the whole list has gone, every print rewinds
    const seen = new Map();
    const wins = items.map((li) => li.querySelector('.fxa-win'));
    const io = new IntersectionObserver((ens) => {
      ens.forEach((en) => seen.set(en.target, en.isIntersecting ? en.intersectionRatio : 0));
      onScreen = (seen.get(wins[open]) || 0) >= 0.3;
      play();
    }, { threshold: [0, 0.3, 0.6] });
    wins.forEach((w) => io.observe(w));
    onScreenOf = () => { onScreen = (seen.get(wins[open]) || 0) >= 0.3; };
    new IntersectionObserver((ens) => { if (!ens[0].isIntersecting) rewind(); }).observe(list);
    document.addEventListener('visibilitychange', play);
  });

  // ------------------------------------------------------------------------------------------------ the windows
  // Side by side, each strip's window onto its print grows in step with its strip: a closed strip's window is the
  // strip, the open one's is the whole print, and in between it is the same fraction of the way (css: --wk, --wb). So
  // while one strip closes and the next opens, both prints change together (with "as wide as the strip, at most the
  // print", the closing print stayed whole until late and two whole prints stood side by side halfway through).
  // The open strip's share (css --o) is also checked here: the open strip must hold its whole print and its copy
  // beside it (a nearly square window can make the print tall and the row short); if it would not, the share grows,
  // never so far that a closed strip is narrower than 56 px.
  const setVar = (k, v) => { if (v === null) list.style.removeProperty(k); else if (list.style.getPropertyValue(k) !== v) list.style.setProperty(k, v); };
  const fit = () => {
    if (!side.matches) { ['--o', '--wk', '--wb'].forEach((k) => setVar(k, null)); return; }
    const cs = getComputedStyle(list);
    const W = list.clientWidth, g = parseFloat(cs.columnGap) || 0;
    let o = parseFloat(cs.getPropertyValue('--o0')) || 5.6;
    const copy = items[0].querySelector('.fxa-copy');
    const need = copy.offsetLeft + copy.offsetWidth + 8, A = W - 4 * g;
    const o2 = A > need ? Math.min(4 * need / (A - need), A / 56 - 4) : 0;
    if (o2 > o) { o = +o2.toFixed(3); setVar('--o', `${o}fr`); } else setVar('--o', null);
    const P = list.clientHeight * 9 / 16;
    const c = (A) / (4 + o), O = o * c;
    if (!(O > P && P > c)) { setVar('--wk', null); setVar('--wb', null); return; }
    const k = (P - c) / (O - c);
    setVar('--wk', k.toFixed(5));
    setVar('--wb', `${(c * (1 - k)).toFixed(2)}px`);
  };
  fit();
  new ResizeObserver(fit).observe(list);

  // ------------------------------------------------------------------------------------------------ opening
  const lenisBy = (d) => {
    const l = window.__lenis;
    if (l) l.scrollTo(l.scroll + d, { immediate: true, force: true });
    else window.scrollBy(0, d);
  };
  // stacked: while the rows move, the row you opened stays where it was on the screen; then, if it runs off the
  // bottom, the page brings it up (never past its top)
  const hold = (el, top0) => {
    const t0 = performance.now();
    const keep = () => {
      const d = el.getBoundingClientRect().top - top0;
      if (Math.abs(d) > 0.5) lenisBy(d);
    };
    const reveal = () => {
      const r = el.getBoundingClientRect();
      const mast = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-h')) || 64;
      const over = r.bottom - (innerHeight - 16);
      const room = r.top - (mast + 12);
      const d = Math.min(over, room);
      if (d > 2) {
        const l = window.__lenis;
        if (l) l.scrollTo(l.scroll + d, { duration: 0.9, immediate: reduced });
        else scrollTo({ top: scrollY + d, behavior: reduced ? 'auto' : 'smooth' });
      }
    };
    keep();
    if (reduced) { reveal(); return; }
    const step = (t) => {
      keep();
      if (t - t0 < DUR + 60) requestAnimationFrame(step); else reveal();
    };
    requestAnimationFrame(step);
  };
  const setOpen = (i, auto = false) => {
    if (i === open) return;
    const prev = open;
    open = i;
    const stacked = !side.matches && !auto;           // (moving on by itself never moves the page: the list keeps its height)
    const top0 = stacked ? items[i].getBoundingClientRect().top : 0;
    items.forEach((li, k) => li.classList.toggle('is-open', k === i));
    list.dataset.open = String(i);
    if (stacked) hold(items[i], top0);
    vids[prev].pause();
    onScreenOf();
    play();
  };

  items.forEach((li, i) => {
    const a = links[i];
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!reduced) ready.then(() => load(vids[i]));   // (fetched while the strip opens)
      if (!side.matches) return;                       // (stacked: rows open on a click only: a row that opens moves the rows under the pointer)
      clearTimeout(hoverT);
      hoverT = setTimeout(() => setOpen(i), 90);
    });
    a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') clearTimeout(hoverT); });
    a.addEventListener('pointerdown', () => { a._was = li.classList.contains('is-open'); });
    a.addEventListener('click', (e) => {
      const was = a._was ?? li.classList.contains('is-open');
      a._was = undefined;
      // a pointer's first click on a closed strip opens it (a keyboard's or a screen reader's click, detail 0, follows)
      if (!was && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();                           // (the shell's same-page handler would scroll and move focus)
        clearTimeout(hoverT);
        setOpen(i);
      }
    });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) setOpen(i); });
  });

  // nobody touching the strips: after a while the next one opens (js/fx-auto.js), round and round; its clock runs
  // while the open print is on screen as its film needs, and the next print's action is fetched a moment before
  autoAdvance({
    list, count: items.length, open: () => open, go: (i) => setOpen(i, true), seen: () => onScreen,
    soon: (i) => ready.then(() => load(vids[i])),
    bar: (i) => items[i].querySelector('.fxa-go'),   // (the countdown: the link's underline fills up)
  });

  // ------------------------------------------------------------------------------------------------ arriving
  // the prints come up on to the paper one after another as the section comes in (nothing moves under reduced motion)
  if (reduced) sec.classList.add('is-in');
  else {
    const io = new IntersectionObserver((ens) => {
      if (ens.some((en) => en.isIntersecting)) { sec.classList.add('is-in'); io.disconnect(); }
    }, { rootMargin: '0px 0px -14% 0px' });
    io.observe(list);
  }
}
