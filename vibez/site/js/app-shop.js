// VIBEZ · Paper Studio · The app (app.html): "Explore the world with VIBEZ." (layout agent, 6 Dec 2026)
//
// The film's shop (S21), rendered for the page by tools/layout_shop/, stands on the paper; its nine shelves are
// stocked as it comes into view, in the film's order and at the film's moments (film/runs/shop_times.py LAND: Venues,
// Events, Attractions, Planning, Ticketing, Connections, Loyalty, Reservations, Much more), each thing dropping in
// from behind the lip of the shelf above, landing with a squash, its shadow arriving as it lands. The lattice beside
// it lights each shelf's name as its thing lands. Afterwards the guitar keeps rocking (as in the film) while the shop
// is on screen, and pointing at a shelf or its name makes its thing hop.
// Reduced motion, or no JS: the shop is stocked and still.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sec = document.querySelector('.ap-ex');
if (sec) {
  const cells = [...sec.querySelectorAll('.ap-ex-cell')];
  const items = new Map([...sec.querySelectorAll('.ap-ex-index li')].map((li) => [li.dataset.k, li]));
  const cellOf = new Map(cells.map((c) => [c.dataset.k, c]));
  const stage = sec.querySelector('.ap-ex-stage');
  const SLOW = 1.18;                      // the film's rhythm, a touch slower on the page
  let stocked = false;

  const land = (c) => {
    c.classList.add('is-in');
    items.get(c.dataset.k)?.classList.add('is-on');
  };
  if (reduced) {
    cells.forEach(land);
  } else {
    sec.classList.add('is-armed');
    const drop = (c) => {
      const d = parseFloat(c.style.getPropertyValue('--drop')) || 6;
      const thing = c.querySelector('.ap-ex-mv'), shade = c.querySelector('.ap-ex-shade');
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
      setTimeout(() => items.get(c.dataset.k)?.classList.add('is-on'), 220);
    };
    const run = () => {
      cells.forEach((c) => setTimeout(() => drop(c), 120 + parseFloat(c.dataset.t) * 1000 * SLOW));
      const last = Math.max(...cells.map((c) => parseFloat(c.dataset.t)));
      setTimeout(() => { stocked = true; alive(true); }, 900 + last * 1000 * SLOW);
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { io.disconnect(); run(); }
    }), { threshold: 0.42 });
    io.observe(stage);
  }

  // afterwards: the guitar rocks while the shop is on screen (as it does in the film)
  const guitar = cellOf.get('events');
  let onScreen = true;
  const alive = (on) => guitar?.classList.toggle('is-alive', on && onScreen && stocked && !reduced);
  new IntersectionObserver((es) => es.forEach((e) => { onScreen = e.isIntersecting; alive(true); })).observe(stage);

  // point at a shelf, or at its name: its thing hops, and the two are marked together
  const hop = (k) => {
    const c = cellOf.get(k); if (!c || reduced || !c.classList.contains('is-in') || c._hop) return;
    const thing = c.querySelector('.ap-ex-mv');
    c._hop = thing.animate([
      { transform: 'none', easing: 'cubic-bezier(.2, .7, .3, 1)' },
      { transform: 'translateY(-11%)', offset: .38, easing: 'cubic-bezier(.6, 0, .9, .4)' },
      { transform: 'translateY(0) scale(1.03, .95)', offset: .66, easing: 'ease-out' },
      { transform: 'scale(.99, 1.01)', offset: .84 },
      { transform: 'none' },
    ], { duration: 560 });
    c._hop.onfinish = () => { c._hop = null; };
  };
  const mark = (k, on) => items.get(k)?.classList.toggle('is-hover', on);
  items.forEach((li, k) => {
    li.addEventListener('pointerenter', () => { mark(k, true); hop(k); });
    li.addEventListener('pointerleave', () => mark(k, false));
  });
  // the shelves themselves: find which opening the pointer is over (the cells are under pointer-events: none layers)
  let overK = null;
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * 100, py = (e.clientY - r.top) / r.height * 100;
    let k = null;
    for (const c of cells) {
      const s = c.style, x = parseFloat(s.getPropertyValue('--x')), y = parseFloat(s.getPropertyValue('--y'));
      if (px >= x && px <= x + parseFloat(s.getPropertyValue('--w')) && py >= y && py <= y + parseFloat(s.getPropertyValue('--h'))) { k = c.dataset.k; break; }
    }
    if (k !== overK) { if (overK) mark(overK, false); overK = k; if (k) { mark(k, true); hop(k); } }
  });
  stage.addEventListener('pointerleave', () => { if (overK) mark(overK, false); overK = null; });
}
