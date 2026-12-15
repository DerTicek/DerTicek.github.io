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
    if (!cards.has(v)) cards.set(v, films()?.act ? films().act(v, () => v === vids[open] && canPlay()) : null);
    return cards.get(v);
  };
  const load = (v) => {                                // (its action, ready to play; nothing loads before it is near)
    if (reduced || v.src) return;
    const c = card(v);
    if (c) c.toAct(); else { v.loop = true; v.src = v.dataset.src; }
    v.preload = 'auto';
  };
  const canPlay = () => !reduced && onScreen && !document.hidden && !list.closest('[inert]');
  const play = () => {
    const active = canPlay();
    vids.forEach((v, k) => { if ((!active || k !== open) && !v.paused) v.pause(); });
    if (!active) return;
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
    document.addEventListener('vz:menu', play);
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
    const m = items.length - 1;   // (the closed strips: four on Going out, six on For venues & events)
    const need = copy.offsetLeft + copy.offsetWidth + 8, A = W - m * g;
    const o2 = A > need ? Math.min(m * need / (A - need), A / 56 - m) : 0;
    if (o2 > o) { o = +o2.toFixed(3); setVar('--o', `${o}fr`); } else setVar('--o', null);
    const P = list.clientHeight * 9 / 16;
    const c = (A) / (m + o), O = o * c;
    if (!(O > P && P > c)) { setVar('--wk', null); setVar('--wb', null); return; }
    const k = (P - c) / (O - c);
    setVar('--wk', k.toFixed(5));
    setVar('--wb', `${(c * (1 - k)).toFixed(2)}px`);
  };
  fit();
  new ResizeObserver(fit).observe(list);

  // ------------------------------------------------------------------------------------------------ opening
  // stacked, opened by a tap. 11 Dec ("when i click on another of the cards like Clubs and the resize causes a scroll
  // it's jittery on phone") this file moved the rows itself and scrolled the page by the difference every frame, to
  // keep the touched row under the finger. 13 Dec, Adrian on his iPhone, still: "it causes a weird scroll that's
  // jittery; it can cause a scroll that's smooth and natural or no scroll at all". The iPhone scrolls the page on its
  // own thread: a scroll set from script every frame does not land on the frame the rows moved on, so they shook.
  // Now the rows move on their CSS transition (as when the strips move on by themselves) and the page moves only if
  // the opened print would not be wholly on the screen, once, by the browser's own smooth scroll (as the home page's
  // six problems do, js/fx-problems.js bringIntoView). A print closing ABOVE the touched row lifts that row while
  // the rows under it stay put, so a row low on the screen opens upwards into the room the closing print leaves and
  // nothing scrolls. If the row would rise under the masthead the page must come down while the rows go up: that
  // scroll waits until the rows have almost arrived (started with them it pulled the row down before the rows lifted
  // it; started halfway, the row went up, down and up again), so the row rises, then settles back. The masthead stays as it is while the page moves (window.__vzQuiet, js/site.js); a finger or a wheel
  // takes the page back at once.
  let pend = 0, mine = false;
  const quiet = (ms) => { mine = true; window.__vzQuiet = Math.max(window.__vzQuiet || 0, performance.now() + ms); };
  const hands = () => {
    clearTimeout(pend);
    if (mine && performance.now() < (window.__vzQuiet || 0)) window.__vzQuiet = 0;
    mine = false;
  };
  addEventListener('touchstart', hands, { passive: true });
  addEventListener('wheel', hands, { passive: true });
  const openStacked = (i) => {
    clearTimeout(pend);
    const h0 = items.map((li) => li.getBoundingClientRect().height);
    const top0 = items[i].getBoundingClientRect().top;
    // the end state, measured with the transition off; then the rows stand where they are and go there on it
    list.classList.add('fxa-driven');
    list.style.gridTemplateRows = '';
    items.forEach((li, k) => li.classList.toggle('is-open', k === i));
    list.dataset.open = String(i);
    const r = items[i].getBoundingClientRect();
    list.style.gridTemplateRows = h0.map((h) => `${h}px`).join(' ');
    void list.offsetHeight;
    list.classList.remove('fxa-driven');
    list.style.gridTemplateRows = '';
    // the page moves only if the open print would not be wholly on the screen: up as far as its foot needs, never so
    // far that its head goes under the masthead; a head above the screen's top comes down
    const mastY = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-y')) || 0;
    const d = Math.min(Math.max(0, r.bottom - (innerHeight - 16)), r.top - (mastY + 12));
    if (Math.abs(d) < 2) return;
    const y = Math.round(scrollY + d);
    const go = () => {
      quiet(window.__lenis ? 1500 : 1100);
      if (window.VZ?.scrollTo) window.VZ.scrollTo(y, { offset: 0 });
      else scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    };
    if (d < 0 && r.top < top0 - 1 && !reduced) pend = setTimeout(go, DUR * 0.8);
    else go();
  };
  const setOpen = (i, auto = false) => {
    if (i === open) return;
    const prev = open;
    open = i;
    // (moving on by itself never moves the page: the list keeps its height, the rows move on their CSS transition)
    if (!side.matches && !auto) openStacked(i);
    else {
      clearTimeout(pend);
      items.forEach((li, k) => li.classList.toggle('is-open', k === i));
      list.dataset.open = String(i);
    }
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
