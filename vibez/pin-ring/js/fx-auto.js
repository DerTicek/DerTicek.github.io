// VIBEZ · Paper Studio · the accordions move on by themselves (9 Dec 2026).
//
// Shared by the home page's six problems (js/fx-problems.js) and the five kinds of place on Going out and Business
// (js/fx-accordion.js). When nobody is touching the strips, the open one hands over to the next after a while, round
// and round, on desktops and phones alike. The clock only runs while the open print is being seen (the host's own
// test: the same one that lets its film play), so every print gets its full time on the screen and nothing changes
// while the section is off it.
//   - a mouse over the strips holds it; when the pointer leaves, the open print gets a whole interval again
//   - a press, a click or a tap (also a touch that starts a scroll on the list) restarts the clock, with a longer
//     first wait: what the visitor picked stays open for two intervals
//   - keyboard focus inside the list holds it until the focus leaves
//   - the page hidden, the section scrolled away: held; the open print gets a whole interval when it comes back
// Reduced motion: nothing moves on by itself. Test hooks: ?fxauto=<ms> sets the interval, ?fxauto=0 turns it off.
export function autoAdvance({ list, count, open, go, seen = () => true, ready = () => true, soon = null, every = 7000 }) {
  const q = new URLSearchParams(location.search).get('fxauto');
  if (q !== null && q !== '') every = +q;
  const api = { every, reset() {} };
  if (!list || count < 2 || !(every > 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) return api;

  const TICK = 200, AHEAD = 1600;      // (ms: how often the clock is read; how early the next print is fetched)
  let acc = 0, wait = every, last = 0, near = false, hover = false, kb = false, loop = 0, warned = -1;
  const running = () => near && !hover && !kb && !document.hidden && ready() && seen();
  const reset = (w = every) => { acc = 0; wait = w; warned = -1; };
  function step() {
    const now = performance.now(), dt = Math.min(now - last, 1000);
    last = now;
    if (!running()) return;
    acc += dt;
    const next = (open() + 1) % count;
    if (soon && warned !== next && acc >= wait - AHEAD) { warned = next; soon(next); }
    if (acc >= wait) { reset(); go(next); }
  }

  // the clock ticks only while the list is near the screen
  new IntersectionObserver(([en]) => {
    near = en.isIntersecting;
    if (near && !loop) { last = performance.now(); loop = setInterval(step, TICK); }
    else if (!near && loop) { clearInterval(loop); loop = 0; reset(); }
  }).observe(list);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  list.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
  list.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hover = false; reset(); } });
  list.addEventListener('pointerdown', () => reset(every * 2), true);
  // (only keyboard focus holds it: a click focuses a link in some browsers, and that focus stays after the press)
  list.addEventListener('focusin', (e) => { kb = !!e.target.matches?.(':focus-visible'); if (kb) reset(); });
  list.addEventListener('focusout', (e) => { if (!list.contains(e.relatedTarget)) { if (kb) reset(); kb = false; } });

  api.reset = reset;
  return api;
}
