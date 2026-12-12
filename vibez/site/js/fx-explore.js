// VIBEZ · Paper Studio · app.html, 01 · about: "Explore the world with VIBEZ." (fx-explore, 8 Dec 2026)
//
// The film's shop (S21) is the interface (markup: tools/fx_explore/markup.py, styles: css/fx-explore.css).
//  - Stocking: as it comes into view its nine shelves are stocked in the film's order and rhythm (film/runs/
//    shop_times.py LAND), each thing dropping in from behind the lip of the shelf above and landing with a squash, its
//    shadow arriving as it lands (as js/app-shop.js did; this file replaces it).
//  - A shelf is a button (its opening and its label). Point at it (mouse), tab to it (keyboard) or tap it (touch) and
//    its thing comes out of the shelf towards you, turning to the window light: frames of the film's own scene, one
//    sprite sheet per thing (tools/fx_explore/lift.py, pack_lift.py; its shadows on the shop on a second sheet,
//    multiplied). The other shelves fall a shade quieter and the reader beside the shop names it: number, name, line.
//    Pointer away (or Escape, or tap it again) and it goes back to its shelf; the reader returns to the client's line.
//  - Idle: once stocked and until you touch it, one thing at a time peeks half out and goes back (one round, only while
//    the shop is on screen), so the shop shows it can be handled.
//  - Off screen: nothing runs (the frames only move while something is moving; the hover bob pauses).
//  - Reduced motion (or no script): stocked and still; a chosen shelf shows its thing out at once and names it.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const SLOWMO = Math.max(1, +new URLSearchParams(location.search).get('fxexslow') || 1);   // (tests: frame strips)
const sec = document.querySelector('.fxex');
if (sec) explore(sec);

function explore(sec) {
  const stage = sec.querySelector('.fxex-stage');
  const cells = [...sec.querySelectorAll('.fxex-cell')];
  const cellOf = new Map(cells.map((c) => [c.dataset.k, c]));
  const btnOf = new Map([...sec.querySelectorAll('.fxex-cub')].map((b) => [b.dataset.k, b]));
  const mapOf = new Map([...sec.querySelectorAll('.fxex-map i')].map((i) => [i.dataset.k, i]));
  const ORDER = cells.map((c) => c.dataset.k);
  const NAMES = JSON.parse(stage.dataset.names || '{}');
  const metaEl = sec.querySelector('.fxex-lift');
  const META = metaEl ? JSON.parse(metaEl.textContent) : null;
  const nameEl = sec.querySelector('.fxex-name > span'), lineEl = sec.querySelector('.fxex-line > span');
  const noEl = sec.querySelector('.fxex-no'), hintEl = sec.querySelector('.fxex-hint-t');
  if (hintEl && !fine) hintEl.textContent = 'Tap a shelf';
  const SLOW = 1.18;                      // the film's rhythm, a touch slower on the page
  let stocked = false, onScreen = false, touched = false;

  // ------------------------------------------------------------------------------------------------- stocking
  if (reduced) {
    cells.forEach((c) => c.classList.add('is-in'));
    stocked = true;
  } else {
    sec.classList.add('is-armed');
    const drop = (c) => {
      const d = parseFloat(c.style.getPropertyValue('--drop')) || 6;
      const thing = c.querySelector('.fxex-mv'), shade = c.querySelector('.fxex-shade');
      c.classList.add('is-in');
      thing.animate([
        { transform: `translateY(${-d}%)`, easing: 'cubic-bezier(.5, 0, .9, .5)' },
        { transform: 'translateY(0) scale(1, 1)', offset: .34, easing: 'cubic-bezier(.2, .8, .3, 1)' },
        { transform: 'translateY(0) scale(1.04, .94)', offset: .46, easing: 'ease-in-out' },
        { transform: 'translateY(-2.5%) scale(.985, 1.025)', offset: .66, easing: 'ease-in-out' },
        { transform: 'translateY(0) scale(1.006, .994)', offset: .84 },
        { transform: 'none' },
      ], { duration: 640 });
      shade.animate([{ opacity: 0 }, { opacity: 0, offset: .26 }, { opacity: 1, offset: .5 }, { opacity: 1 }], { duration: 640 });
    };
    const run = () => {
      cells.forEach((c) => setTimeout(() => drop(c), 120 + parseFloat(c.dataset.t) * 1000 * SLOW));
      const last = Math.max(...cells.map((c) => parseFloat(c.dataset.t)));
      setTimeout(() => { stocked = true; sec.classList.add('is-stocked'); idle(); }, 900 + last * 1000 * SLOW);
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { io.disconnect(); run(); }
    }), { threshold: 0.42 });
    io.observe(stage);
  }

  // ------------------------------------------------------------------------------------------------- the lifts
  // one per thing: two windows over the shop (its shadows on the shop, multiplied; the thing), each a canvas that draws
  // one frame of its sprite sheet. The sheets are decoded off the main thread before they are first needed
  // (createImageBitmap), so the first frame out is never a blank one and no sheet sits on the GPU as a layer of its own.
  const lifts = new Map();
  const host = sec.querySelector('.fxex-lifts');
  const W = META ? META.size[0] : 1590, H = META ? META.size[1] : 1744;
  const pc = (v, of) => `${(v / of * 100).toFixed(4)}%`;
  const dpr = Math.min(devicePixelRatio || 1, 3);
  let stageW = stage.getBoundingClientRect().width;
  const sheetSet = () => (META && META.small && stageW * dpr <= META.small.upTo ? 'small' : 'full');
  // (the shadow windows sit straight in the stage's blend group, all under all the things: a stacking context round a
  //  multiplied layer would multiply it with nothing, white; only the things carry a z-order)
  if (META) {
    const shades = document.createElement('span'); shades.className = 'fxex-lsh';
    const things = document.createElement('span'); things.className = 'fxex-lth';
    host.append(shades, things);
    ORDER.forEach((k) => {
      const m = META.things[k]; if (!m) return;
      const win = (cls, box) => {
        const w = document.createElement('span'); w.className = `fxex-lw ${cls}`; w.dataset.k = k;
        Object.assign(w.style, { left: pc(box[0], W), top: pc(box[1], H), width: pc(box[2] - box[0], W), height: pc(box[3] - box[1], H) });
        const c = document.createElement('canvas'); c.width = c.height = 1;
        w.appendChild(c);
        return [w, c];
      };
      const [shW, shC] = win('fxex-lw-sh', m.region);
      const bob = document.createElement('span'); bob.className = 'fxex-bob'; bob.dataset.k = k;
      const [thW, thC] = win('fxex-lw-th', m.box);
      bob.appendChild(thW);
      shades.appendChild(shW); things.appendChild(bob);
      lifts.set(k, { k, m, sh: shW, el: bob, shC, thC, u: 0, idx: -1, anim: null, ready: false, loading: null, set: null });
    });
  }

  // the frame for u (0 on its shelf .. 1 out), drawn into the two canvases at the window's size on this screen
  const N = META ? META.frames : 0, COLS = META ? META.cols : 1;
  function fit(L) {
    const s = stageW * dpr / W, b = L.m.box, r = L.m.region;
    const tw = Math.max(1, Math.round((b[2] - b[0]) * s)), th = Math.max(1, Math.round((b[3] - b[1]) * s));
    const sw = Math.max(1, Math.round((r[2] - r[0]) * s * .5)), sh = Math.max(1, Math.round((r[3] - r[1]) * s * .5));   // (soft: half)
    if (L.thC.width !== tw || L.thC.height !== th) { L.thC.width = tw; L.thC.height = th; L.idx = -1; }
    if (L.shC.width !== sw || L.shC.height !== sh) { L.shC.width = sw; L.shC.height = sh; L.idx = -1; }
  }
  function draw(L, i) {
    fit(L);
    [[L.thC, L.thB, L.m.th[L.set]], [L.shC, L.shB, L.m.sh[L.set]]].forEach(([cv, bm, g]) => {
      const x = cv.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.clearRect(0, 0, cv.width, cv.height);
      const c = i % COLS, r = Math.floor(i / COLS);
      x.drawImage(bm, g.pad + c * (g.fw + 2 * g.pad), g.pad + r * (g.fh + 2 * g.pad), g.fw, g.fh, 0, 0, cv.width, cv.height);
    });
  }
  new ResizeObserver(([e]) => {
    stageW = e.contentRect.width;
    lifts.forEach((L) => { if (L.ready && L.live) { L.idx = -1; show(L, L.u); } });
  }).observe(stage);
  const bitmap = (src) => (window.createImageBitmap
    ? fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((bl) => createImageBitmap(bl))
    : new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }));
  function load(k) {
    const L = lifts.get(k); if (!L) return Promise.resolve(null);
    if (L.loading) return L.loading;
    L.set = sheetSet();
    L.loading = Promise.all([bitmap(L.m.th[L.set].src), bitmap(L.m.sh[L.set].src)])
      .then(([a, b]) => { L.thB = a; L.shB = b; L.ready = true; draw(L, 0); L.idx = 0; if (!L.live) clearSh(L); return L; })   // (sized and drawn while hidden)
      .catch(() => null);
    return L.loading;
  }
  let preloading = false;
  function preload() {                    // one sheet after another, in the shop's order, once it is near
    if (preloading || !META) return; preloading = true;
    ORDER.reduce((p, k) => p.then(() => load(k)), Promise.resolve());
  }
  if (META) {
    const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.disconnect(); preload(); } }), { rootMargin: '800px 0px' });
    near.observe(stage);
  }

  // (12 Dec) the shadow window stays shown and is cleared while its thing is home: a tap no longer turns a multiplied
  // layer on (on iPhone Safari a frame could go by before its blend took, and the sheet's white flashed)
  function clearSh(L) {
    const c = L.shC; c.getContext('2d').clearRect(0, 0, c.width, c.height);
    L.idx = -1;                                                        // (the next frame out draws both again)
  }
  function show(L, u) {
    L.u = u;
    const i = Math.max(0, Math.min(N - 1, Math.round(u * (N - 1))));
    const live = u > 0.0001;
    if (live && i !== L.idx && L.ready) { L.idx = i; draw(L, i); }      // (drawn before it is shown)
    if (live !== L.live) {
      L.live = live;
      L.el.classList.toggle('is-live', live);
      L.sh.classList.toggle('is-live', live);
      if (!live) clearSh(L);
      cellOf.get(L.k).classList.toggle('is-out', live);
    }
  }
  // u towards `to` over `dur` ms; `ease` shapes time (the rendered path has its own easing in it)
  const outEase = (t) => 1 - Math.pow(1 - t, 2.2);
  const inOut = (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let raf = 0;
  const moving = new Set();
  function tick(now) {
    raf = 0;
    moving.forEach((L) => {
      const a = L.anim, t = Math.min(1, (now - a.t0) / a.dur);
      show(L, a.from + (a.to - a.from) * a.ease(t));
      if (t >= 1) { moving.delete(L); L.anim = null; L.el.classList.toggle('is-up', a.to >= 1); a.done?.(); }
    });
    if (moving.size) raf = requestAnimationFrame(tick);
  }
  function go(L, to, { dur, ease = outEase, done } = {}) {
    if (!L) return;
    L.el.classList.remove('is-up');
    if (reduced) { show(L, to); L.el.classList.toggle('is-up', to >= 1); done?.(); return; }
    const d = (dur ?? (to > L.u ? 640 : 520) * Math.max(.35, Math.abs(to - L.u))) * SLOWMO;
    L.anim = { from: L.u, to, t0: performance.now(), dur: d, ease, done };
    moving.add(L);
    if (!raf) raf = requestAnimationFrame(tick);
  }
  // no sheet yet (still loading, or none): the thing hops on its shelf instead
  function hop(k) {
    const c = cellOf.get(k); if (!c || reduced || !c.classList.contains('is-in') || c._hop) return;
    c._hop = c.querySelector('.fxex-mv').animate([
      { transform: 'none', easing: 'cubic-bezier(.2, .7, .3, 1)' },
      { transform: 'translateY(-11%)', offset: .38, easing: 'cubic-bezier(.6, 0, .9, .4)' },
      { transform: 'translateY(0) scale(1.03, .95)', offset: .66, easing: 'ease-out' },
      { transform: 'scale(.99, 1.01)', offset: .84 },
      { transform: 'none' },
    ], { duration: 560 });
    c._hop.onfinish = () => { c._hop = null; };
  }

  // ------------------------------------------------------------------------------------------------- the reader
  let sayId = 0;
  function say(k, first) {
    const id = ++sayId;
    const [name, line] = NAMES[k] || [k, ''];
    const no = String(ORDER.indexOf(k) + 1).padStart(2, '0');
    const put = () => { nameEl.textContent = name; lineEl.textContent = line; noEl.textContent = no; };
    [nameEl, lineEl].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    if (reduced) { put(); return; }
    const enter = (wait) => {
      if (id !== sayId) return;
      [nameEl, lineEl].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));   // (the way out held its end)
      put();
      nameEl.animate([{ transform: 'translateY(104%)' }, { transform: 'none' }], { duration: 560 * SLOWMO, delay: wait, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
      lineEl.animate([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520 * SLOWMO, delay: wait + 70 * SLOWMO, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
    };
    if (first) { enter(140 * SLOWMO); return; }                    // (the client's line leaves first)
    const outs = [nameEl, lineEl].map((el, j) => el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }],
      { duration: 150 * SLOWMO, delay: j * 20 * SLOWMO, easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' }).finished.catch(() => {}));
    Promise.all(outs).then(() => enter(0));
  }

  // ------------------------------------------------------------------------------------------------- choosing
  let cur = null, zTop = 1;
  function choose(k) {
    if (k === cur) return;
    if (k && !cellOf.get(k).classList.contains('is-in')) return;    // (not stocked yet: nothing to take out)
    const prev = cur;
    if (prev) {
      btnOf.get(prev).setAttribute('aria-pressed', 'false');
      cellOf.get(prev).classList.remove('is-on');
      mapOf.get(prev)?.classList.remove('is-on');
      go(lifts.get(prev), 0);
    }
    cur = k;
    sec.classList.toggle('has-on', !!k);
    if (!k) return;
    touched = true; stopIdle();
    btnOf.get(k).setAttribute('aria-pressed', 'true');
    cellOf.get(k).classList.add('is-on');
    mapOf.get(k)?.classList.add('is-on');
    say(k, !prev);
    const L = lifts.get(k);
    if (L) L.el.style.zIndex = ++zTop;                                // (over one still on its way back)
    if (L?.ready) go(L, 1);
    else {
      hop(k);
      load(k).then((LL) => { if (LL && cur === k) go(LL, 1); });
    }
  }

  let lastType = 'mouse', leaveT = 0;
  stage.addEventListener('pointerdown', (e) => { lastType = e.pointerType; }, true);
  btnOf.forEach((b, k) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(leaveT); choose(k); });
    b.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(leaveT);
      leaveT = setTimeout(() => { if (!stage.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) choose(null); }, 420);
    });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { clearTimeout(leaveT); choose(k); } });
    b.addEventListener('blur', () => setTimeout(() => {
      const a = document.activeElement;
      if (!(a && a.classList?.contains('fxex-cub')) && !stage.matches(':hover')) choose(null);
    }, 0));
    b.addEventListener('click', (e) => {
      clearTimeout(leaveT);
      if (e.detail > 0 && lastType === 'mouse') choose(k);          // a click under the pointer: it stays out
      else choose(cur === k ? null : k);                              // a tap, Enter or Space: out, and back again
    });
  });
  sec.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cur) { choose(null); }
    // arrows move round the shop's three by three, as on its shelves
    const a = document.activeElement;
    if (!a?.classList?.contains('fxex-cub')) return;
    const i = ORDER.indexOf(a.dataset.k), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    if (d === undefined) return;
    const j = i + d;
    if (j < 0 || j > 8 || (Math.abs(d) === 1 && Math.floor(j / 3) !== Math.floor(i / 3))) return;
    e.preventDefault();
    btnOf.get(ORDER[j]).focus();
  });

  // ------------------------------------------------------------------------------------------------- idle peeks
  let idleT = 0, idleN = 0;
  const PEEK = 0.6;
  const PEEKS = ['attr', 'net', 'news', 'events', 'plan', 'loyal', 'tick', 'venues', 'social'].filter((k) => ORDER.includes(k));
  function stopIdle() { clearTimeout(idleT); idleT = 0; }
  function idle() {
    stopIdle();
    if (touched || reduced || !stocked || !META || idleN >= ORDER.length) return;
    idleT = setTimeout(() => {
      idleT = 0;
      if (touched || !onScreen) return;
      if (cur) return idle();
      let k, L = null;
      while (idleN < PEEKS.length && !L) {                              // (one round; a sheet not ready yet: the next)
        k = PEEKS[idleN++]; L = lifts.get(k);
        if (L && !L.ready) { load(k); L = null; }
      }
      if (!L) return;
      L.el.style.zIndex = ++zTop;
      go(L, PEEK, { dur: 620, ease: inOut, done: () => { if (cur !== k) go(L, 0, { dur: 760, ease: inOut }); } });
      idle();
    }, idleN ? 2700 : 1500);
  }

  // ------------------------------------------------------------------------------------------------- on / off screen
  new IntersectionObserver((es) => es.forEach((e) => {
    onScreen = e.isIntersecting;
    sec.classList.toggle('is-off', !onScreen);
    if (onScreen) idle();
    else {
      stopIdle();
      if (cur) choose(null);
      lifts.forEach((L) => { if (L.u) { moving.delete(L); L.anim = null; show(L, 0); L.el.classList.remove('is-up'); } });
    }
  }), { threshold: 0.25 }).observe(stage);
}
