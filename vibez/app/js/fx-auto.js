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
// The countdown is shown on the open strip's own link (Adrian, 9 Dec: "a loading bar or smth that signals when the
// change is gonna happen ... incorporate it into an existing element"): its underline fills from left to right, and
// the strip changes as it reaches the end. `bar(k)` names the link; a thin line is added inside it (.fx-auto-bar, its
// look in each accordion's stylesheet) and run by the same clock as the change (Web Animations, on the compositor),
// paused with it, emptied while a pointer or the keyboard holds it.
// Reduced motion: nothing moves on by itself, no bar. Test hooks: ?fxauto=<ms> sets the interval, ?fxauto=0 turns it off.
// (5 s: 9 Dec, "i think it takes to long to switch"; it was 7 s. The shop's action, 4.8 s, is the only longer one.)
export function autoAdvance({ list, count, open, go, seen = () => true, ready = () => true, soon = null, bar = null, every = 5000 }) {
  const q = new URLSearchParams(location.search).get('fxauto');
  if (q !== null && q !== '') every = +q;
  const api = { every, reset() {} };
  if (!list || count < 2 || !(every > 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) return api;
  list.classList.add('fx-auto');

  const POLL = 200, AHEAD = 1600;      // (ms: how often the host's tests are read; how early the next print is fetched)
  let cur = open(), acc = 0, wait = every, t0 = 0, on = false, near = false, hover = false, kb = false;
  let fireT = 0, soonT = 0, poll = 0;
  const now = () => performance.now();
  const elapsed = () => acc + (on ? now() - t0 : 0);
  const nextOf = (k) => (k + 1) % count;

  // ------------------------------------------------------------------------------------------------ the bar
  const bars = new Map();
  function barOf(k) {
    if (!bar) return null;
    let b = bars.get(k);
    if (!b) {
      const host = bar(k);
      if (!host) return null;
      const el = document.createElement('i'), fill = document.createElement('i');
      el.className = 'fx-auto-bar'; el.setAttribute('aria-hidden', 'true');
      el.append(fill); host.append(el);
      bars.set(k, (b = { el, fill, anim: null, wait: 0, outT: 0 }));
    }
    return b;
  }
  function paint() {
    const b = barOf(cur);
    if (!b) return;
    clearTimeout(b.outT);
    if (!b.anim || b.wait !== wait) {
      b.anim?.cancel();
      b.anim = b.fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: wait, fill: 'both' });
      b.wait = wait;
    }
    // (never at its very end: play() on a finished animation would start it again from nothing)
    b.anim.currentTime = Math.min(elapsed(), wait - 1);
    if (on) b.anim.play(); else b.anim.pause();
    b.el.classList.toggle('is-held', hover || kb);
  }
  // a strip that closes keeps its full line while its copy fades out, then it is emptied for next time
  function retire(k) {
    const b = bars.get(k);
    if (!b?.anim) return;
    b.anim.pause();
    clearTimeout(b.outT);
    b.outT = setTimeout(() => { if (k !== cur) { b.anim.cancel(); b.anim = null; } }, 450);
  }

  // ------------------------------------------------------------------------------------------------ the clock
  function sync(force = false) {
    const k = open();
    if (k !== cur) { retire(cur); cur = k; acc = 0; if (on) t0 = now(); force = true; }
    const run = near && !hover && !kb && !document.hidden && ready() && seen();
    if (run === on && !force) return;
    if (run && !on) t0 = now();
    else if (!run && on) acc += now() - t0;
    on = run;
    clearTimeout(fireT); clearTimeout(soonT);
    if (on) {
      const left = wait - elapsed(), n = nextOf(cur);
      fireT = setTimeout(fire, Math.max(0, left));
      if (soon) soonT = setTimeout(() => soon(n), Math.max(0, left - AHEAD));
    }
    paint();
  }
  function fire() {
    if (!on) return;
    acc = 0; wait = every;
    go(nextOf(cur));
    sync(true);
  }
  function reset(w = every) {
    acc = 0; wait = w;
    if (on) t0 = now();
    sync(true);
  }

  // the clock runs only while the list is near the screen (the host's tests are read a few times a second there)
  new IntersectionObserver(([en]) => {
    near = en.isIntersecting;
    if (near && !poll) poll = setInterval(sync, POLL);
    else if (!near && poll) { clearInterval(poll); poll = 0; acc = 0; }
    sync(true);
  }).observe(list);
  document.addEventListener('visibilitychange', () => { if (document.hidden) acc = 0; sync(true); });

  list.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = true; sync(true); } });
  list.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hover = false; reset(); } });
  list.addEventListener('pointerdown', () => reset(every * 2), true);
  // (only keyboard focus holds it: a click focuses a link in some browsers, and that focus stays after the press)
  list.addEventListener('focusin', (e) => { const was = kb; kb = !!e.target.matches?.(':focus-visible'); if (kb !== was) reset(); });
  list.addEventListener('focusout', (e) => { if (kb && !list.contains(e.relatedTarget)) { kb = false; reset(); } });

  api.reset = reset;
  return api;
}
