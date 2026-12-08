// VIBEZ · Paper Studio · the hero's headline is the room's.
//
// Each film has its own headline and lede, and the bare paper has the brand's ("Own your night. And your next trip.").
// When the pin lands on a print, the print's colour blooms out across the paper (ring.js bloomTo, roomlight.js): the
// headline is printed on that paper, so it is reprinted as the colour's front passes under it. Letter by letter, in
// the order the front reaches them (on desktop from the lede's right end up to the headline's top left, about a
// third of a second), each old letter lifts off the wet paper, blurring and washing into the new room's ink, and the
// new one soaks up through it, sharp, in the room's ink, which dries to the type's own colour. The wave starts as the
// print opens, with the film (8 Dec, Adrian: "when the phone screen goes to the next feature, the title comes later. So
// if the title can change with the change of the screen is better"): it used to wait for the front to reach the copy,
// about a second after the print opened, and finished a second after that. The mint full stop is
// the pin's dot: as the front reaches it, it hops from the old first line's end to the new one's and lands with the
// pin's squash. The scroll drains the room back to bare paper, and the brand's headline comes back on the same wave.
//
// The headlines all sit in one grid cell (no reflow, the layout never moves); the visible one is plain text. For a
// change, the two are drawn letter by letter at their own kerned places (measured with Ranges) in a layer over them,
// then the plain text takes over again. The brand's <h1> stays the page's heading for readers; the films' headlines
// are aria-hidden (the print's own caption, aria-live, says which film plays).

export const HEADS = {
  // l1 ends in the mint stop; ol: the first line's optical edge (round letters sit further out on the column line)
  flight:     { l1: 'Fly for less', l2: 'In a few taps.', lede: '<span class="nw">1,700+ airlines</span> at member prices, booked in the same app as everything else.' },
  stay:       { l1: 'Your room’s ready', l2: 'Before you land.', ol: -0.03, lede: '<span class="nw">3 million+ hotels,</span> booked in the same app as your flight. One trip, one place.' },
  table:      { l1: 'Pull up a chair', l2: 'Dinner’s sorted.', lede: 'Find restaurants, try something new and book a table with <span class="nw">real-time availability.</span>' },
  venues:     { l1: 'Your name’s down', l2: 'Walk straight in.', ol: -0.03, lede: 'The best venues with live availability: see what’s free tonight and <span class="nw">reserve it</span> in real time.' },
  favourites: { l1: 'Trust the regulars', l2: 'Then find yours.', ol: -0.035, lede: 'Tips, reviews and photos from people who’ve been there, so every night out finds <span class="nw">somewhere new.</span>' },
  friends:    { l1: 'Your crew is out', l2: 'Meet them at 9.', ol: -0.03, lede: 'See which friends and new faces are nearby, invite them in one click and <span class="nw">make the plan.</span>' },
  ticket:     { l1: 'Pay in a tap', l2: 'Then just scan in.', lede: 'Secure payment, and the ticket in your pocket: nothing to print, <span class="nw">nothing to lose.</span>' },
  points:     { l1: 'Get more back', l2: 'Every time you go.', ol: -0.05, lede: 'Points and cashback on every visit, plus bonuses and perks that grow <span class="nw">with your status.</span>' },
};

const STRETCH = 1.45;   // the wave across the copy, a little slower than the paper's front (it rushes into the distance)
const LEAD = 0.08;      // s the old letter starts lifting before the front (the wet halo runs ahead of it)
const SOAK = 0.07;      // s after the front the new one starts to soak up
const SYNC = 0.12;      // s after the print starts to open the first letter is reached (the rest follow in the front's order)
const ease = { out: 'cubic-bezier(.16, 1, .3, 1)', lift: 'cubic-bezier(.55, 0, .8, .35)', io: 'cubic-bezier(.65, 0, .35, 1)' };
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };

export function createHeadline({ hero, reduced = false }) {
  const hl = hero.querySelector('.hl'), ledes = hero.querySelector('.ledes');
  if (!hl || !ledes) return { to() {} };
  const V = { paper: { h: hl.querySelector('.hl-v'), l: ledes.querySelector('.hl-v') } };
  for (const [id, d] of Object.entries(HEADS)) {
    const h = document.createElement('p');
    h.className = 'h1 hl-v is-set'; h.setAttribute('aria-hidden', 'true'); h.dataset.v = id;
    h.innerHTML = `<span class="line" style="margin-left:${d.ol ?? -0.02}em"><span>${d.l1}<span class="stop">.</span></span></span><span class="line lo"><span>${d.l2}</span></span>`;
    const l = document.createElement('p');
    l.className = 'lede hl-v'; l.setAttribute('aria-hidden', 'true'); l.dataset.v = id; l.innerHTML = d.lede;
    hl.appendChild(h); ledes.appendChild(l);
    V[id] = { h, l };
  }

  let cur = 'paper', want = 'paper', busy = null, queued = null;
  const trace = [], note = (...a) => { trace.push([Math.round(performance.now()), ...a]); if (trace.length > 40) trace.shift(); };   // (tests)

  // the letters (or the lede's words) of a headline, where they stand in their box, and its stop
  const range = document.createRange();
  function measure(el, box, words) {
    const b = box.getBoundingClientRect(), out = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      const p = n.parentElement;
      if (p.closest('.stop')) continue;
      const lo = !!p.closest('.lo'), s = n.data;
      const add = (i, j) => {
        range.setStart(n, i); range.setEnd(n, j);
        const r = range.getBoundingClientRect();
        if (r.width > 0) out.push({ t: s.slice(i, j), x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, lo });
      };
      if (words) for (const m of s.matchAll(/\S+/g)) add(m.index, m.index + m[0].length);
      else for (let i = 0; i < s.length; i++) if (!/\s/.test(s[i])) add(i, i + 1);
    }
    let stop = null;
    const st = el.querySelector('.stop');
    if (st) {
      const r = st.getBoundingClientRect(), fs = parseFloat(getComputedStyle(st).fontSize);
      stop = { x: r.left - b.left + 0.045 * fs, y: r.bottom - b.top - (0.085 + 0.165) * fs, s: 0.165 * fs };
    }
    return { g: out, stop, at: [b.left, b.top] };
  }

  function layer(box, cls) {
    const f = document.createElement('div');
    f.className = 'hl-fx ' + cls; f.setAttribute('aria-hidden', 'true');
    box.appendChild(f);
    return f;
  }
  function glyph(f, g) {
    const s = document.createElement('span');
    s.textContent = g.t;
    if (g.lo) s.className = 'lo';
    s.style.cssText = `left:${g.x}px;top:${g.y}px;height:${g.h}px;line-height:${g.h}px`;
    f.appendChild(s);
    return s;
  }

  function finish(state) {
    if (!state || state.done) return;
    state.done = true;
    clearTimeout(state.timer);
    state.anims.forEach((a) => a.cancel());
    state.layers.forEach((f) => f.remove());
    hl.classList.remove('is-fx'); ledes.classList.remove('is-fx');
    for (const [id, v] of Object.entries(V)) { const on = id === state.to; v.h.classList.toggle('is-on', on); v.l.classList.toggle('is-on', on); }
    cur = state.to; note('done', cur);
    if (busy === state) busy = null;
    if (queued) { const q = queued; queued = null; if (q.id !== cur) run(q.id, q.info, (performance.now() - q.t) / 1000); }
  }

  // reduced motion: the two cross-fade in place
  function fade(id) {
    const from = V[cur], to = V[id];
    const state = { to: id, anims: [], layers: [], done: false };
    busy = state;
    [from.h, from.l].forEach((e) => state.anims.push(e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' })));
    [to.h, to.l].forEach((e) => { e.classList.add('is-on'); state.anims.push(e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160, fill: 'backwards' })); });
    Promise.all(state.anims.map((a) => a.finished)).then(() => finish(state), () => {});
  }

  // late: how long ago the front set off (a change that waited for the last to finish)
  function run(id, info, late = 0) {
    if (reduced || !info) { fade(id); return; }
    const from = V[cur], to = V[id];
    const hr = hero.getBoundingClientRect();
    const parts = [[hl, from.h, to.h, false], [ledes, from.l, to.l, true]].map(([box, ea, eb, words]) => ({ box, ea, eb, a: measure(ea, box, words), b: measure(eb, box, words), words }));
    // when the front reaches each letter (s from now), the wave across the copy eased out a little; a change that
    // waited keeps its order, quicker
    // Where the paper's front is flat across a block (phones: the headline stands above the paper's horizon, so the
    // front reaches a whole line at once) the wave also runs out on the screen from where the pin landed, so a line
    // is never reprinted all at once
    const [ox, oy] = info.from || [hr.width, hr.height];
    const all = [];
    parts.forEach((p) => {
      const pts = [];
      const add = (m, g) => {
        const px = m.at[0] - hr.left + g.x + g.w / 2, py = m.at[1] - hr.top + g.y + g.h / 2;
        g.ta = info.reach(px, py) + (hash(g.x, g.y) - 0.5) * 0.05; g.sd = Math.hypot(px - ox, py - oy);
        pts.push(g);
      };
      p.a.g.forEach((g) => add(p.a, g)); p.b.g.forEach((g) => add(p.b, g));
      if (p.a.stop) add(p.a, Object.assign(p.a.stop, { w: p.a.stop.s, h: p.a.stop.s }));
      if (p.b.stop) add(p.b, Object.assign(p.b.stop, { w: p.b.stop.s, h: p.b.stop.s }));
      const ts = pts.map((g) => g.ta), ds = pts.map((g) => g.sd);
      const spread = Math.max(...ts) - Math.min(...ts), d0 = Math.min(...ds), d1 = Math.max(...ds);
      const k = Math.max(0, 0.34 - spread);
      if (k > 0.02 && d1 > d0) pts.forEach((g) => { g.ta += k * (g.sd - d0) / (d1 - d0); });
      pts.forEach((g) => all.push(g.ta));
    });
    // the copy changes with the screen: the whole wave is moved forward so it starts as the print opens (the order and
    // the spread stay the front's)
    const shift = Math.max(0, Math.min(...all) - SYNC);
    if (shift) parts.forEach((p) => [...p.a.g, ...p.b.g, p.a.stop, p.b.stop].forEach((g) => { if (g) g.ta -= shift; }));
    const t0 = Math.min(...all) - shift;
    const when = (t) => { const s = t0 + (t - t0) * STRETCH; return late ? Math.max(s - late, (s - t0) * 0.6) : s; };
    const start = Math.max(0, when(t0) - LEAD - 0.12);   // the layer takes over just before the first letter moves
    const state = { to: id, anims: [], layers: [], done: false };
    busy = state; note('run', cur, id, +start.toFixed(2), +late.toFixed(2));
    state.timer = setTimeout(() => {
      if (state.done) return;
      // (measured again now: the page may have moved under it, and the times are counted from here)
      const off = start * 1000;
      parts.forEach((p) => {
        const a = measure(p.ea, p.box, p.words), b = measure(p.eb, p.box, p.words);
        a.g.forEach((g, k) => { g.ta = p.a.g[k]?.ta ?? t0; }); b.g.forEach((g, k) => { g.ta = p.b.g[k]?.ta ?? t0; });
        if (a.stop) a.stop.ta = p.a.stop?.ta ?? t0; if (b.stop) b.stop.ta = p.b.stop?.ta ?? t0;
        const f = layer(p.box, p.box === hl ? 'h1' : 'lede');
        state.layers.push(f);
        const fs = parseFloat(getComputedStyle(f).fontSize);
        const e = (k) => (k * fs).toFixed(2) + 'px';
        // the old letters: the water lifts them off, blurring, washing into the new ink
        a.g.forEach((g) => {
          const s = glyph(f, g), d = Math.max(0, when(g.ta) * 1000 - LEAD * 1000 - off), r = (hash(g.y, g.x) - 0.5) * 6;
          state.anims.push(s.animate([
            { transform: 'none' },
            { transform: `translate(${e(-0.02)}, ${e(-0.24)}) rotate(${r.toFixed(1)}deg) scale(1.04, .94)` },
          ], { duration: 420, delay: d, easing: 'cubic-bezier(.4, 0, .7, .6)', fill: 'both' }));
          // (gone within a fifth of a second: the new letter must never print over a readable old one)
          state.anims.push(s.animate([
            { opacity: 1, filter: 'blur(0px)' },
            { opacity: 0.55, filter: `blur(${e(p.words ? 0.06 : 0.035)})`, offset: 0.35 },
            { opacity: 0, filter: `blur(${e(p.words ? 0.16 : 0.09)})` },
          ], { duration: p.words ? 190 : 220, delay: d, easing: 'linear', fill: 'both' }));
          state.anims.push(s.animate([{ color: info.ink }], { duration: 110, delay: d, easing: 'ease-out', fill: 'forwards' }));
        });
        // the new ones: soak up through the paper in the room's ink, sharpen, and dry to the type's colour
        b.g.forEach((g) => {
          const s = glyph(f, g), d = Math.max(0, when(g.ta) * 1000 + SOAK * 1000 - off), r = (hash(g.x + 3, g.y) - 0.5) * 5;
          s.style.opacity = '0';
          state.anims.push(s.animate([
            { transform: `translate(${e(0.025)}, ${e(0.3)}) rotate(${r.toFixed(1)}deg) scale(.97, 1.08)` },
            { transform: 'none' },
          ], { duration: p.words ? 900 : 1150, delay: d, easing: ease.out, fill: 'both' }));
          state.anims.push(s.animate([
            { opacity: 0, filter: `blur(${e(p.words ? 0.14 : 0.075)})` },
            { opacity: 0.9, filter: `blur(${e(p.words ? 0.03 : 0.015)})`, offset: 0.5 },
            { opacity: 1, filter: 'blur(0px)' },
          ], { duration: p.words ? 420 : 460, delay: d, easing: 'cubic-bezier(.3, .4, .4, 1)', fill: 'both' }));
          state.anims.push(s.animate([{ color: info.ink }, { color: info.ink, offset: 0.25 }], { duration: 1500, delay: d, easing: ease.io, fill: 'backwards' }));
        });
        // the mint stop: the pin's dot hops to the new line's end
        if (a.stop && b.stop) {
          const dot = document.createElement('i'), body = document.createElement('b');
          dot.className = 'hl-dot'; dot.style.cssText = `left:${a.stop.x}px;top:${a.stop.y}px;width:${a.stop.s}px;height:${a.stop.s}px`;
          dot.appendChild(body); f.appendChild(dot);
          const dx = b.stop.x - a.stop.x, dy = b.stop.y - a.stop.y;
          const lift = Math.max(0, when(a.stop.ta) * 1000 - LEAD * 1000 - off);
          const land = Math.max(lift + 520, when(b.stop.ta) * 1000 - off + 260);
          const air = land - lift - 110, hgt = fs * (0.55 + Math.min(0.5, Math.abs(dx) / fs * 0.12));
          const kf = [];
          for (let k = 0; k <= 16; k++) {
            const u = k / 16, x = dx * (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), y = dy * u - hgt * 4 * u * (1 - u);
            kf.push({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`, offset: u });
          }
          state.anims.push(dot.animate(kf, { duration: air, delay: lift + 110, easing: 'linear', fill: 'both' }));
          // it crouches, stretches in the air, lands with the pin's squash (stopLand)
          const T = land - lift + 420, o = (ms) => Math.min(1, Math.max(0, ms / T));
          state.anims.push(body.animate([
            { transform: 'none', offset: 0 },
            { transform: 'scale(1.22, .78)', offset: o(100), easing: 'cubic-bezier(.3, 0, .6, 1)' },
            { transform: 'scale(.86, 1.2)', offset: o(220) },
            { transform: 'scale(.94, 1.08)', offset: o(air * 0.8 + 110) },
            { transform: 'scale(1.3, .68)', offset: o(air + 110 + 70) },
            { transform: 'scale(.94, 1.06)', offset: o(air + 110 + 210) },
            { transform: 'none', offset: 1 },
          ], { duration: T, delay: lift, fill: 'both' }));
          // and where it lands, a ring runs out on the paper in the room's ink, as under the pin
          const ring = document.createElement('i');
          ring.className = 'hl-ring';
          const rw = fs * 0.9;
          ring.style.cssText = `left:${b.stop.x + b.stop.s / 2 - rw / 2}px;top:${b.stop.y + b.stop.s - rw * 0.14}px;width:${rw}px;height:${rw * 0.28}px;border-color:${info.ink}`;
          f.appendChild(ring);
          state.anims.push(ring.animate([
            { transform: 'scale(.12)', opacity: 0 },
            { transform: 'scale(.4)', opacity: 0.55, offset: 0.12 },
            { transform: 'scale(1)', opacity: 0 },
          ], { duration: 820, delay: lift + air + 110 + 30, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'both' }));
        } else if (b.stop) {   // (no stop before: it drops in)
          const dot = document.createElement('i'), body = document.createElement('b');
          dot.className = 'hl-dot'; dot.style.cssText = `left:${b.stop.x}px;top:${b.stop.y}px;width:${b.stop.s}px;height:${b.stop.s}px`;
          dot.appendChild(body); f.appendChild(dot);
          state.anims.push(body.animate([{ transform: 'translateY(-1.6em) scale(.55)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.42 }, { transform: 'scale(1.28, .7)', offset: 0.56 }, { transform: 'scale(.94, 1.06)', offset: 0.74 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: Math.max(0, when(b.stop.ta) * 1000 - off + 200), fill: 'both' }));
        }
      });
      hl.classList.add('is-fx'); ledes.classList.add('is-fx');
      Promise.all(state.anims.map((x) => x.finished)).then(() => finish(state), () => {});
    }, start * 1000);
  }

  // a resize mid-change: it lands at once
  let rw = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; if (busy) { queued = null; finish(busy); } } });

  return {
    // the room changed: id is a film's (HEADS) or 'paper'; info = { ink, reach(px, py) } from ring.js
    to(id, info) {
      note('room', id);
      if (!V[id] || id === want) return;
      want = id;
      if (busy) { queued = { id, info, t: performance.now() }; return; }
      if (id === cur) return;
      run(id, info);
    },
    get now() { return cur; },
    get trace() { return trace.slice(); },
  };
}
