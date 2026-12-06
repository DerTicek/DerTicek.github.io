// VIBEZ · Paper Studio · home, below the hero (the home agent's, 5 Dec 2026).
//
// The six problems as one story. Each beat is a person's question (a chat bubble, the film's night chat), VIBEZ's
// answer (a headline whose mint stop lands) and its film, and the film's own things step out of the print on to the
// page as you scroll: the man's app tiles (Time), the map's postcards (Clarity), the door's brass posts and rope and
// the ticket (Certainty), the friends' pegs (Connection), the coins' towers (Loyalty), the price tags (Cashback).
// On desktops a beat holds still (its stage is sticky) and its progress `p` (0..1 over the hold) drives everything;
// on tablets in portrait and phones the beats run in the page's flow and `p` follows the print through the screen.
// Everything a beat draws is a function of `p` (smoothed), so scrolling back plays it backwards.
//
// The ground (paper.css .ground, the fixed sheet) takes each beat's colour as it comes in; in the first beat it is the
// film's own night, then follows the film frame by frame as its lights come on (the lightson shot, scrubbed by scroll),
// then the studio's bone. The section heads use the shell's reveal (site.js); the beats' headlines rise word by word
// on their own clock (here), the stop landing last.

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const flowQ = matchMedia('(max-width: 899px), (max-aspect-ratio: 4/5)');
const root = document.documentElement;
root.classList.add('js');
const page = document.querySelector('main[data-page="home"]');
const ground = document.querySelector('.ground');
const meta = document.querySelector('meta[name="theme-color"]');

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inCubic = (t) => t * t * t;
const outBack = (t, s = 1.5) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
// a landing: falls in, overshoots a hair, settles (for scrubbed drops)
const settle = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.2) * Math.exp(-t * 6.2) * (1 - t * 0.2));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cssc = (c, a) => (a === undefined ? `rgb(${c.map(Math.round).join(', ')})` : `rgba(${c.map(Math.round).join(', ')}, ${a.toFixed(3)})`);
// write a style only when it changes (a scroll frame touches many; unchanged writes still cost style work)
// the best encode this device decodes (films agent: data-enc, site.js's VZ.films.enc; H.264 until it is known)
const enc = (v, url) => (window.VZ?.films?.enc ? window.VZ.films.enc(v, url) : url);
const setv = (el, k, v) => { const c = el._sv || (el._sv = {}); if (c[k] !== v) { c[k] = v; el.style.setProperty(k, v); } };
const lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

const BONE = rgb('#ECE6D9');
const NIGHT = rgb('#001A1F');                   // the night shots' sky (sofa, window, lightson's first frames)
const INK = rgb('#0B3F44'), IVORY = rgb('#F2ECE0');
// the lightson shot's wall, frame by frame (img/home/lightson-scrub.mp4, top band): night, the pin lands, the lights snap on
const LIGHTSON = '001a1f,001a1f,001a1f,001a1f,001a1f,001a1f,001a1f,001a1f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,00191f,011a20,022125,012426,00191f,00191f,00191f,001a1f,001a20,001b21,001d22,022126,022528,04282b,143234,85877e,c2bdaf,cdc7b7,d2caba'
  .split(',').map((h) => rgb('#' + h));
const SCRUB_FRAMES = 105, SCRUB_FPS = 30;

let flow = flowQ.matches, vw = innerWidth, vh = innerHeight;

// ------------------------------------------------------------------------------------------------ headlines
// each word rises out of its own line; the stop rides with the last word and lands when the words are up
function splitWords(el) {
  if (el.dataset.words) return;
  el.dataset.words = '1';
  let i = 0, last = null;
  const word = (content) => {
    const w = document.createElement('span'); w.className = 'w';
    const s = document.createElement('span'); setv(s, '--i', i++);
    if (typeof content === 'string') s.textContent = content; else s.append(content);
    w.append(s); last = s; return w;
  };
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(document.createTextNode(' '));
          else frag.append(word(part));
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) {
        if (n.classList.contains('sr')) return;
        if (n.classList.contains('stop')) { if (last) last.append(n); return; }
        if (n.style.whiteSpace === 'nowrap') { n.replaceWith(word(n.cloneNode(true))); return; }   // (paper.js keeps the last word with its stop)
        walk(n);
      }
    });
  };
  walk(el);
  el.classList.add('hs-words');
  el._n = i;
}
function setWords(el, on) {
  if (!el || el._on === on) return;
  el._on = on;
  clearTimeout(el._t);
  if (on) {
    el.classList.add('is-in');
    if (reduced) el.classList.add('is-set');
    else el._t = setTimeout(() => el.classList.add('is-set'), 640 + (el._n || 4) * 42);
  } else el.classList.remove('is-in', 'is-set');
}

// ------------------------------------------------------------------------------------------------ the beats
const beats = [...document.querySelectorAll('.beat')].map((el, k) => ({
  el, k, id: el.dataset.beat, room: el.dataset.room ? rgb(el.dataset.room) : null,
  set: el.querySelector('.beat-set'), h: el.querySelector('.beat-h'),
  p: 0, ps: 0, pRaw: 0, top: 0, height: 0, setTop: 0, W: 1, H: 1, state: -1, side: el.classList.contains('is-left') ? -1 : 1,
}));
beats.forEach((b) => splitWords(b.h));
const B = Object.fromEntries(beats.map((b) => [b.id, b]));

// the states a beat goes through as p grows (on desktops; in the flow they follow the elements themselves)
const STATES = { time: [0.02, 0.535, 0.585], clarity: [0.02, 0.2, 0.3], certainty: [0.02, 0.2, 0.3], connection: [0.02, 0.2, 0.3], loyalty: [0.02, 0.2, 0.3], cashback: [0.02, 0.2, 0.3] };
function setState(b, ask, answer, facts) {
  b.el.classList.toggle('is-ask', ask);
  b.el.classList.toggle('is-answer', answer);
  b.el.classList.toggle('is-facts', facts);
  setWords(b.h, answer);
}

// ---------- 01 Time / Speed: the tiles of his evening light up one after another, then gather into the print; the
// print turns to the lightson shot, scrubbed: the pin lands, the lights come on, and the page with them
const time = (() => {
  const b = B.time; if (!b) return null;
  const tiles = [...b.el.querySelectorAll('.tile')];
  const pa = b.el.querySelector('.pv-a'), pb = b.el.querySelector('.pv-b');
  // where each tile floats (in the print's width/height), its tilt; a narrow screen pulls them in
  const WIDE = [[-0.52, 0.04, -9], [1.12, -0.02, 8], [1.2, 0.42, -6], [-0.6, 0.5, 7], [-0.38, 0.84, -5]];
  const NARROW = [[-0.3, -0.04, -9], [1.02, -0.08, 8], [1.06, 0.4, -6], [-0.34, 0.46, 7], [-0.24, 0.82, -5]];
  const LIGHT0 = 0.05, STEP = 0.05, G0 = 0.3, G1 = 0.42, S0 = 0.38, S1 = 0.84;
  let scrubSrc = null, shownF = -1, wantF = 0, loading = false;
  function loadScrub() {
    if (loading || reduced) return; loading = true;
    const url = pb.dataset.scrub;
    // the whole file in memory, so a seek never waits on the network
    // (preload: WebKit keeps a preload="none" element empty, whatever its source)
    pb.preload = 'auto';
    fetch(url).then((r) => r.blob()).then((blob) => { scrubSrc = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: 'video/mp4' })); pb.src = scrubSrc; pb.load(); })
      .catch(() => { pb.src = url; pb.load(); });
    pb.addEventListener('loadeddata', () => { pb.pause(); seek(true); }, { once: true });
  }
  function seek(force) {
    if (pb.readyState < 1 || (pb.seeking && !force)) return;
    if (wantF === shownF && !force) return;
    shownF = wantF; pb.currentTime = (wantF + 0.5) / SCRUB_FPS;
  }
  pb.addEventListener('seeked', () => seek(false));
  return {
    near(d) { if (d < vh * 1.6) loadScrub(); },
    // the ground this beat asks for, at p
    colour(p) {
      if (reduced) return BONE;
      const f = clamp((p - S0) / (S1 - S0)) * (SCRUB_FRAMES - 1);
      if (f <= 0) return NIGHT;
      const i = Math.min(LIGHTSON.length - 1, Math.floor(f)), j = Math.min(LIGHTSON.length - 1, i + 1);
      const film = mixc(LIGHTSON[i], LIGHTSON[j], f - Math.floor(f));
      return mixc(film, BONE, smooth(clamp((f - 37) / 42)));   // once lit, the room brightens to the studio's paper
    },
    draw(p, t) {
      const narrow = b.narrow;
      tiles.forEach((el, k) => {
        const [x0, y0, r0] = (narrow ? NARROW : WIDE)[k];
        const lit = Math.floor((p - LIGHT0) / STEP);
        const on = lit === k, seen = p > LIGHT0 + k * STEP;
        const g = inCubic(clamp((p - G0 - k * 0.012) / (G1 - G0)));
        const bob = reduced ? 0 : Math.sin(t * 1.1 + k * 1.9) * 0.012 * (1 - g);
        const x = lerp(x0, 0.5 - 0.115, g), y = lerp(y0 + bob, 0.44, g);
        setv(el, '--x', `${(x * b.W).toFixed(1)}px`);
        setv(el, '--y', `${(y * b.H).toFixed(1)}px`);
        setv(el, '--r', `${lerp(r0, 0, g).toFixed(2)}deg`);
        setv(el, '--s', (lerp(on ? 1.1 : 1, 0.3, g)).toFixed(3));
        setv(el, '--o', (1 - smooth(clamp((g - 0.55) / 0.45))).toFixed(3));
        setv(el, '--dim', on ? '0' : seen ? '.32' : '.55');
        setv(el, '--dot', seen ? '1' : '0');
      });
      // the scrubbed shot once it can show its frames; until then (slow network) the loop, then its lit poster from the
      // film's own lights-on frame, so the picture and the page never disagree about the lights
      const f = clamp((p - S0) / (S1 - S0)) * (SCRUB_FRAMES - 1);
      const lights = reduced || (p > S0 && (pb.readyState >= 2 || f >= 34));
      b.el.classList.toggle('is-lights', lights);
      if (!reduced) {
        if (lights) { if (!pa.paused) pa.pause(); }
        else if (b.visible && pa.paused) { if (!pa.src) pa.src = enc(pa, pa.dataset.src); pa.play().catch(() => {}); }
        wantF = Math.round(clamp((p - S0) / (S1 - S0)) * (SCRUB_FRAMES - 1));
        seek(false);
      }
    },
    hide() { if (!pa.paused) pa.pause(); },
  };
})();

// ---------- 02 Clarity: the map's postcards fall out of the page's sky and come to rest against the print
const clarity = (() => {
  const b = B.clarity; if (!b) return null;
  const cards = [...b.el.querySelectorAll('.pcard')];
  // [x, y of its foot (print widths/heights), tilt at rest, tilt as it falls, start p]
  const WIDE = [[0.76, 1.0, -9, 26, 0.16], [-0.3, 1.02, 7, -30, 0.24], [-0.5, 0.9, 13, -20, 0.32]];
  const NARROW = [[0.5, 1.05, -7, 26, 0.16], [-0.14, 1.06, 6, -30, 0.24], [-0.24, 0.9, 11, -20, 0.32]];
  return {
    draw(p) {
      cards.forEach((el, k) => {
        const [x, yf, r1, r0, s] = (b.narrow ? NARROW : WIDE)[k];
        const ch = el.offsetHeight || b.W * 0.6;   // (cached by the browser; no layout in a scroll frame unless it changed)
        const t = clamp((p - s) / 0.2), e = settle(t);
        const yEnd = yf * b.H - ch, yStart = -b.H * 0.9 - ch - 120;
        setv(el, '--x', `${(x * b.W + (1 - outCubic(t)) * (k % 2 ? -40 : 40)).toFixed(1)}px`);
        setv(el, '--y', `${lerp(yStart, yEnd, e).toFixed(1)}px`);
        setv(el, '--r', `${lerp(r0, r1, outCubic(t)).toFixed(2)}deg`);
        el.style.visibility = t <= 0 ? 'hidden' : 'visible';
      });
    },
  };
})();

// ---------- 03 Certainty: the rope comes off its post (you're in), the ticket slides out of the film
const certainty = (() => {
  const b = B.certainty; if (!b) return null;
  const cord = b.el.querySelector('.cord'), ticket = b.el.querySelector('.ticket'), tag = b.el.querySelector('.tag-reserved');
  return {
    draw(p) {
      const t = clamp((p - 0.36) / 0.24);
      // a rope let go: it drops, swings past, settles hanging from the first post
      const sw = t <= 0 ? 0 : 19 * (1 - Math.cos(t * Math.PI * 2.6) * Math.exp(-t * 4.2)) ;
      setv(cord, '--rr', `${sw.toFixed(2)}deg`);
      const u = outCubic(clamp((p - 0.44) / 0.24));
      setv(ticket, '--x', `${(lerp(0.36, b.narrow ? 0.58 : 0.86, u) * b.W).toFixed(1)}px`);
      setv(ticket, '--y', `${(lerp(0.2, b.narrow ? -0.17 : 0.1, u) * b.H).toFixed(1)}px`);
      setv(ticket, '--r', `${lerp(0, 7, u).toFixed(2)}deg`);
      const v = clamp((p - 0.24) / 0.1);
      setv(tag, '--to', smooth(v).toFixed(3));
      setv(tag, '--ty', `${((1 - outBack(v)) * 14).toFixed(1)}px`);
      setv(tag, '--ts', lerp(0.9, 1, outBack(v)).toFixed(3));
    },
  };
})();

// ---------- 04 Connection: the people who asked the other questions walk in from the page and meet at the film
const connection = (() => {
  const b = B.connection; if (!b) return null;
  const walkers = [...b.el.querySelectorAll('.walker')];
  const meet = b.el.querySelector('.meet');
  // where each stops: across the crowd's width (1.2 print widths), and how far back (0 in front .. 1 at the print)
  const END = [[0.12, 0.15], [0.29, 0.75], [0.44, 0.05], [0.6, 0.55], [0.78, 0.2]];
  const ORDER = [4, 3, 2, 1, 0];                         // the farthest goes first
  return {
    draw(p) {
      const cw = b.W * 1.2, step = cw * 0.06;
      walkers.forEach((el, k) => {
        const s = 0.1 + ORDER[k] * 0.045, t = clamp((p - s) / 0.3), e = outCubic(t);
        const [ex, depth] = END[k];
        const x1 = ex * cw, x0 = -(b.offLeft + cw * 0.16 + (4 - ORDER[k]) * cw * 0.12);
        const x = lerp(x0, x1, e);
        const moving = t > 0 && t < 1;
        const phase = (x - x0) / step;
        const hop = moving ? Math.abs(Math.sin(phase * Math.PI)) * b.W * 0.026 * (1 - e * e) : 0;
        setv(el, '--x', `${x.toFixed(1)}px`);
        setv(el, '--y', `${(-hop - depth * e * b.H * 0.045).toFixed(1)}px`);
        setv(el, '--sc', (1 - depth * e * 0.16).toFixed(3));
        el.style.zIndex = String(10 - Math.round(depth * 9));
        setv(el, '--lean', `${(moving ? 5 * (1 - e) : 0).toFixed(2)}deg`);
        setv(el, '--sq', moving ? (1 - (1 - Math.abs(Math.sin(phase * Math.PI))) * 0.05).toFixed(3) : '1');
      });
      const v = clamp((p - 0.5) / 0.1);
      setv(meet, '--to', smooth(v).toFixed(3));
      setv(meet, '--ty', `${((1 - outBack(v)) * 14).toFixed(1)}px`);
      setv(meet, '--ts', lerp(0.7, 1, outBack(v)).toFixed(3));
    },
  };
})();

// ---------- 05 Loyalty: visit after visit, a coin lands on a tower; three towers grow at the print's foot
const loyalty = (() => {
  const b = B.loyalty; if (!b) return null;
  const box = b.el.querySelector('.towers');
  const SPEC = [{ x: 0.0, n: 6 }, { x: 0.19, n: 10 }, { x: 0.37, n: 15 }];   // left edges across the box (2.2 print widths)
  const towers = SPEC.map((s) => {
    const el = document.createElement('div'); el.className = 'tower'; el.style.left = `${s.x * 100}%`;
    const coins = Array.from({ length: s.n }, (_, i) => {
      const img = document.createElement('img');
      img.src = i % 4 === 3 ? 'img/home/coin-flat.webp' : 'img/home/coin-face.webp'; img.alt = ''; img.className = 'coin'; img.decoding = 'async';
      setv(img, '--n', i); setv(img, '--jx', `${((i * 37) % 7 - 3) * 0.6}px`);
      img.hidden = true; el.append(img); return img;
    });
    box.append(el); return { el, coins, shown: 0 };
  });
  // the order coins land in: round the towers, the short ones fill first
  const seq = []; { const left = SPEC.map((s) => s.n); let k = 0; while (left.some((n) => n > 0)) { if (left[k] > 0) { seq.push(k); left[k]--; } k = (k + 1) % 3; } }
  return {
    layout() {
      const cw = b.W * 0.3, step = cw * 0.07;
      const X = b.narrow ? [0.11, 0.25, 0.39] : SPEC.map((q) => q.x);
      towers.forEach((t, k) => { setv(t.el, '--step', `${step.toFixed(2)}px`); t.el.style.width = `${cw}px`; t.el.style.left = `${X[k] * 100}%`; });
    },
    draw(p, t, still) {
      const n = Math.round(clamp((p - 0.12) / 0.5) * seq.length);
      const want = [0, 0, 0]; for (let i = 0; i < n; i++) want[seq[i]]++;
      towers.forEach((tw, k) => {
        if (want[k] === tw.shown) return;
        while (tw.shown < want[k]) {
          const c = tw.coins[tw.shown++]; c.hidden = false;
          if (!still && !reduced) {
            const jx = c.style.getPropertyValue('--jx');
            c.animate([
              { transform: `translate(${jx}, -120%)`, opacity: 0 },
              { opacity: 1, offset: 0.4 },
              { transform: `translate(${jx}, 0) scaleY(.86)`, offset: 0.62 },
              { transform: `translate(${jx}, -6%)`, offset: 0.8 },
              { transform: `translate(${jx}, 0)`, opacity: 1 },
            ], { duration: 500, easing: 'cubic-bezier(.3, 0, .2, 1)' });
          }
        }
        while (tw.shown > want[k]) { const c = tw.coins[--tw.shown]; c.hidden = true; c.getAnimations().forEach((a) => a.cancel()); }
        setv(tw.el, '--h', (tw.shown * b.W * 0.3 * 0.07).toFixed(1));
      });
    },
  };
})();

// ---------- 06 Cashback: the film's tags come down on their strings and swing; scrolling sets them swinging
const cashback = (() => {
  const b = B.cashback; if (!b) return null;
  const tags = [...b.el.querySelectorAll('.htag')].map((el, k) => ({ el, string: el.querySelector('.string'), th: 0, om: 0, k }));
  // [x, y of the tag's top (print widths/heights), start p]
  const WIDE = [[1.06, 0.12, 0.16], [-0.44, 0.38, 0.26]];
  const NARROW = [[0.84, 0.08, 0.16], [-0.28, 0.42, 0.26]];
  let lastY = scrollY;
  return {
    draw(p, t, still, dt) {
      const vy = still ? 0 : (scrollY - lastY) / Math.max(dt, 1 / 120); lastY = scrollY;
      tags.forEach((g) => {
        const [x, y1, s] = (b.narrow ? NARROW : WIDE)[g.k];
        const u = clamp((p - s) / 0.18), e = outBack(u, 1.2);
        const yTop = lerp(-b.H * 1.1, y1 * b.H, e);
        // a pendulum: pushed by the page's own movement, damped
        if (!reduced && !still) {
          const push = clamp(-vy * 0.0009, -2.2, 2.2) * (g.k ? -1 : 1);
          g.om += (-26 * g.th - 2.6 * g.om + push * 9) * dt;
          g.th += g.om * dt;
          g.th = clamp(g.th, -0.5, 0.5);
        }
        const drop = u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.12 * (g.k ? 1 : -1) : 0;
        setv(g.el, '--x', `${(x * b.W).toFixed(1)}px`);
        setv(g.el, '--y', `${yTop.toFixed(1)}px`);
        setv(g.el, '--sw', `${((g.th + drop) * 57.3).toFixed(2)}deg`);
        g.string.style.height = `${Math.max(0, flow ? Math.min(yTop + b.topGap, b.H * 0.35) : yTop + b.topGap - 76).toFixed(0)}px`;
        g.el.style.visibility = u <= 0 ? 'hidden' : 'visible';
      });
    },
  };
})();

const DRAW = { time, clarity, certainty, connection, loyalty, cashback };

// ------------------------------------------------------------------------------------------------ the ground
// every coloured stretch of the page, in order; each takes over the paper as its top comes up through the screen
const grounds = [
  { el: document.querySelector('.hs-intro'), c: BONE },
  ...beats.map((b) => ({ el: b.el, c: b.id === 'time' ? null : b.room || BONE, beat: b })),
  { el: document.querySelector('.hs-how'), c: BONE },
  { el: document.querySelector('.hs-cities'), c: BONE },
  { el: document.querySelector('.hs-moment'), c: BONE },
  { el: document.querySelector('.hs-join'), c: rgb('#076D72') },
].filter((g) => g.el);
let groundKey = '';
function paintGround(y) {
  const room = window.__ring?.room;
  let c = room && /^#[0-9a-f]{6}$/i.test(room) ? rgb(room) : BONE;
  for (const g of grounds) {
    const top = g.top - y;
    const e = smooth(clamp((vh * 0.62 - top) / (vh * 0.42)));
    if (e <= 0) break;
    c = mixc(c, g.c || time.colour(g.beat.p), e);
  }
  const key = c.map(Math.round).join(',');
  if (key === groundKey) return c;
  groundKey = key;
  ground.style.backgroundColor = cssc(c);
  story?.style.setProperty('--bar-bg', cssc(c));
  if (meta) meta.content = cssc(c);
  return c;
}

// the first beat's type and the story's bar take the paper's light: ivory on the night, ink once the lights are on
let inkKey = '';
function paintInk(c) {
  const d = clamp((0.42 - lum(c)) / 0.26);   // 1 on the night, 0 on bone
  const key = d.toFixed(3);
  if (key === inkKey) return;
  inkKey = key;
  const fg = mixc(INK, IVORY, d);
  const bt = B.time?.el;
  if (bt) {
    setv(bt, '--hs-fg', cssc(fg));
    setv(bt, '--hs-fg2', cssc(mixc([65, 103, 104], IVORY, d), lerp(1, 0.7, d)));
    setv(bt, '--hs-body', cssc(mixc([40, 40, 40], IVORY, d), lerp(0.8, 0.84, d)));
    setv(bt, '--hs-rule', cssc(fg, lerp(0.14, 0.18, d)));
    // the man's bubble: ivory on the night, the other beats' teal once the lights are on
    setv(bt, '--bubble', cssc(mixc(rgb('#0F4A50'), rgb('#F4EEE2'), d)));
    setv(bt, '--bubble-ink', cssc(mixc(rgb('#F4EEE2'), INK, d)));
  }
  story?.style.setProperty('--bar-ink', cssc(fg));
}

// ------------------------------------------------------------------------------------------------ the story's bar
const story = document.querySelector('.story');
const bar = story?.querySelector('.story-bar');
const barItems = bar ? [...bar.querySelectorAll('li')] : [];
const barPin = bar?.querySelector('.sb-pin');
let barNow = -1;
function setBar(k) {
  if (k === barNow || !bar) return;
  const first = barNow < 0;
  barNow = k;
  barItems.forEach((li, i) => { li.classList.toggle('is-now', i === k); li.classList.toggle('is-done', i < k); li.querySelector('a').toggleAttribute('aria-current', i === k); });
  if (k < 0) return;
  const a = barItems[k].querySelector('a'), ol = a.closest('ol');
  const x = ol.offsetLeft + a.offsetLeft + (a.querySelector('.sb-n').offsetWidth / 2) - 6;
  setv(barPin, '--pin-x', `${x}px`);
  barPin.style.transition = first || reduced ? 'none' : 'transform .62s cubic-bezier(.65, 0, .35, 1)';
  if (!first && !reduced) { barPin.classList.remove('is-hop'); void barPin.offsetWidth; barPin.classList.add('is-hop'); }
}

// ------------------------------------------------------------------------------------------------ how it works
const how = (() => {
  const sec = document.querySelector('.hs-how'); if (!sec) return null;
  const route = sec.querySelector('.route'), svg = sec.querySelector('.route-svg');
  const bed = svg.querySelector('.route-bed'), ink = svg.querySelector('.route-ink'), pin = sec.querySelector('.route-pin');
  const stops = [...sec.querySelectorAll('.stops li')];
  let len = 1, marks = [], top = 0, h = 1, lastOn = -1, pinS = 0;
  function layout() {
    const r = route.getBoundingClientRect(); top = r.top + scrollY; h = r.height;
    svg.setAttribute('viewBox', `0 0 ${r.width.toFixed(1)} ${r.height.toFixed(1)}`);
    // the route's anchors: above each screen (desktop: the four stand in a staggered row; flow: down the left edge)
    // the route's stations: the ring beside each step's number
    const pts = stops.map((li) => {
      const s = li.querySelector('.st-n i').getBoundingClientRect();
      return [s.left - r.left + s.width / 2, s.top - r.top + s.height / 2];
    });
    // a metro line: level along each station's row (over the step's words, never through them), an S-bend in the
    // gap between the columns to the next row; on phones, straight down the left edge
    const first = pts[0], lastP = pts[pts.length - 1];
    const f = (v) => v.toFixed(1);
    let d;
    if (flow) {
      d = `M${f(first[0])} ${f(first[1] - 90)}`;
      pts.forEach((q) => { d += ` L${f(q[0])} ${f(q[1])}`; });
      d += ` L${f(lastP[0])} ${f(lastP[1] + 200)}`;
    } else {
      d = `M${f(first[0] - 110)} ${f(first[1])} L${f(first[0])} ${f(first[1])}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], gap = Math.min(90, (x1 - x0) * 0.3);
        d += ` L${f(x1 - gap)} ${f(y0)} C${f(x1 - gap * 0.35)} ${f(y0)} ${f(x1 - gap * 0.65)} ${f(y1)} ${f(x1)} ${f(y1)}`;
      }
      d += ` L${f(Math.min(lastP[0] + 280, r.width + 10))} ${f(lastP[1])}`;
    }
    bed.setAttribute('d', d); ink.setAttribute('d', d);
    len = ink.getTotalLength();
    ink.style.strokeDasharray = `${len} ${len}`;
    // where along the route each stop's anchor is
    marks = pts.map((q) => { let best = 0, bd = 1e9; for (let s = 0; s <= 200; s++) { const pt = ink.getPointAtLength(len * s / 200); const dd = (pt.x - q[0]) ** 2 + (pt.y - q[1]) ** 2; if (dd < bd) { bd = dd; best = s / 200; } } return best; });
  }
  return {
    layout,
    draw(y) {
      // the pin walks the route as the route goes up through the screen
      const s = reduced ? 1 : clamp((y + vh * 0.72 - top) / (h * 0.92));
      pinS = reduced ? 1 : lerp(pinS, s, 0.16);
      if (Math.abs(pinS - s) < 0.0004) pinS = s;
      const pt = ink.getPointAtLength(len * pinS);
      setv(pin, '--px', `${pt.x.toFixed(1)}px`); setv(pin, '--py', `${(pt.y + 6).toFixed(1)}px`);
      ink.style.strokeDashoffset = (len * (1 - pinS)).toFixed(1);
      let on = -1; marks.forEach((m, i) => { if (pinS >= m - 0.01) on = i; });
      if (on !== lastOn) {
        stops.forEach((li, i) => li.classList.toggle('is-on', i <= on));
        if (on > lastOn && on >= 0 && !reduced) { pin.classList.remove('is-hop'); void pin.offsetWidth; pin.classList.add('is-hop'); }
        lastOn = on;
      }
    },
  };
})();

// ------------------------------------------------------------------------------------------------ create the moment
// One film plays at a time: the print nearest the middle of the screen (or the one under the pointer); the others
// hold their posters. Six loops decoding together would cost the scroll its smoothness, and one lit print walking
// along the row as it drifts is the better picture anyway.
const strip = (() => {
  const sec = document.querySelector('.hs-moment'); if (!sec) return null;
  const el = sec.querySelector('.strip'), wrap = sec.querySelector('.strip-wrap');
  const items = [...el.children].map((li) => ({ li, v: li.querySelector('video') }));
  items.forEach((it) => { it.v.dataset.own = ''; });   // (also in the markup: site.js takes its videos before this module runs)
  let top = 0, h = 1, w = 1, sx = 0, hover = -1, playing = -1, inView = false;
  items.forEach((it, k) => {
    it.li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = k; });
    it.li.addEventListener('pointerleave', () => { if (hover === k) hover = -1; });
  });
  const play = (k) => {
    if (k === playing) return;
    if (playing >= 0) items[playing].v.pause();
    playing = k;
    if (k < 0 || reduced) return;
    const v = items[k].v;
    if (!v.src && v.dataset.src) { v.src = enc(v, v.dataset.src); v.preload = 'auto'; }
    v.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(-1); });
  return {
    layout() { const r = sec.getBoundingClientRect(); top = r.top + scrollY; h = r.height; w = el.scrollWidth; items.forEach((it) => { it.x = it.li.offsetLeft + it.li.offsetWidth / 2; }); },
    draw(y) {
      inView = y + vh > top + vh * 0.25 && y < top + h - vh * 0.2;
      if (!flow && !reduced) {
        const q = clamp((y + vh - top) / (h + vh * 0.4));
        const to = lerp(vw * 0.06, -(w - vw), outCubic(q) * 0.15 + q * 0.85);
        sx = lerp(sx, to, 0.14);
        setv(el, '--sx', `${sx.toFixed(1)}px`);
      } else el.style.removeProperty('--sx');
      if (!inView || document.hidden) { play(-1); return; }
      // the print nearest the screen's middle (desktop: along the drift; phones: along the swipe)
      const off = flow ? -wrap.scrollLeft : sx, mid = vw / 2;
      let best = -1, bd = 1e9;
      items.forEach((it, k) => { const d = Math.abs(it.x + off - mid); if (d < bd) { bd = d; best = k; } });
      play(hover >= 0 ? hover : best);
      items.forEach((it, k) => it.li.classList.toggle('is-lit', k === playing));
    },
  };
})();

// ------------------------------------------------------------------------------------------------ join
// the invitation slides out of its envelope (the print) and comes to rest on the teal paper beside it
const join = (() => {
  const sec = document.querySelector('.hs-join'); if (!sec) return null;
  const card = sec.querySelector('.invite-card'), set = sec.querySelector('.join-set');
  let top = 0, dx = 0, dy = 0, q = 0;
  return {
    layout() {
      card.style.transform = 'none';
      const r = sec.getBoundingClientRect(), c = card.getBoundingClientRect(), s = set.getBoundingClientRect();
      card.style.transform = '';
      top = r.top + scrollY;
      // from the envelope's middle (the print's lower third, where the card sits in the film)
      dx = flow ? 0 : (s.left + s.width * 0.5) - (c.left + c.width * 0.08);
      dy = flow ? (s.top + s.height * 0.55) - (c.top + c.height * 0.3) : (s.top + s.height * 0.6) - (c.top + c.height * 0.5);
    },
    draw(y) {
      const target = reduced ? 1 : clamp((y + vh * 0.78 - (top + (flow ? set.offsetHeight * 0.9 : 0))) / (vh * 0.62));
      q = reduced ? 1 : lerp(q, target, 0.14);
      const e = outCubic(q), sc = lerp(0.42, 1, outCubic(clamp(q * 1.15)));
      setv(card, '--ix', `${((1 - e) * dx).toFixed(1)}px`);
      setv(card, '--iy', `${((1 - e) * dy).toFixed(1)}px`);
      setv(card, '--ir', `${lerp(flow ? -4 : -9, flow ? 0 : -0.6, e).toFixed(2)}deg`);
      setv(card, '--is', sc.toFixed(3));
      card.style.opacity = (smooth(clamp(q * 4))).toFixed(3);
    },
  };
})();

// ------------------------------------------------------------------------------------------------ layout
function measure() {
  flow = flowQ.matches; vw = innerWidth; vh = innerHeight;
  const y = scrollY;
  root.classList.toggle('hs-flow', flow);
  beats.forEach((b) => {
    const r = b.el.getBoundingClientRect(); b.top = r.top + y; b.height = r.height;
    const s = b.set.getBoundingClientRect(); b.setTop = s.top + y; b.W = s.width || 1; b.H = s.height || 1;
    b.offLeft = s.left + 40;                                  // how far the screen's left edge is from the print
    b.narrow = Math.min(s.left, vw - s.right) < b.W * 0.55;   // little paper beside the print: things stay closer
    b.el.classList.toggle('is-narrow', b.narrow);
    const st = b.el.querySelector('.beat-stage').getBoundingClientRect();
    b.topGap = flow ? b.H * 0.25 : (s.top - st.top);            // the strings reach up to the stage's top
    DRAW[b.id]?.layout?.();
  });
  grounds.forEach((g) => { g.top = g.el.getBoundingClientRect().top + y; });
  storyTop = story ? story.getBoundingClientRect().top + y : 0; storyH = story?.offsetHeight || 1;
  how?.layout(); strip?.layout(); join?.layout();
  frame(true);
}
let storyTop = 0, storyH = 1;

// ------------------------------------------------------------------------------------------------ every frame
let t0 = performance.now(), last = t0;
function frame(still = false) {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - t0) / 1000, y = scrollY;
  // the beats
  let current = -1;
  beats.forEach((b) => {
    let p;
    if (flow) p = (y + vh - b.setTop) / (b.H * 0.5 + vh * 0.65);
    else p = (y - b.top) / Math.max(1, b.height - vh);
    b.pRaw = p;
    p = clamp(p);
    const near = y + vh > b.top - vh * 0.5 && y < b.top + b.height + vh * 0.2;
    b.visible = y + vh > b.top && y < b.top + b.height;
    if (!near && !still) return;
    b.ps = reduced || still ? p : lerp(b.ps, p, 0.18);
    if (Math.abs(b.ps - p) < 0.0005) b.ps = p;
    b.p = b.ps;
    if (!flow) {
      const [a, ans, f] = STATES[b.id];
      setState(b, reduced || b.pRaw > a, reduced || b.pRaw > ans, reduced || b.pRaw > f);
    }
    DRAW[b.id]?.draw(reduced ? 1 : b.ps, t, still, dt);
    if (y >= b.top - vh * 0.5 && y < b.top + b.height - vh * 0.5) current = b.k;
  });
  if (time && B.time) time.near(B.time.top - y);
  if (time && B.time && !B.time.visible) time.hide();
  // the bar
  if (story) {
    const on = y > storyTop - vh * 0.2 && y < storyTop + storyH - vh * 0.7;
    story.classList.toggle('is-on', on);
    setv(story, '--story-p', clamp((y - storyTop) / Math.max(1, storyH - vh)).toFixed(4));
    setBar(current);
    // (under the masthead when it comes back down: css, site.js's --mast-y)
  }
  films(y);
  how?.draw(y); strip?.draw(y); join?.draw(y);
  paintInk(paintGround(y));
}

// ------------------------------------------------------------------------------------------------ in the flow: states
// follow the elements (the question when its bubble comes up, the answer when its headline does)
const flowIO = new IntersectionObserver((ens) => ens.forEach((en) => {
  if (!flow || !en.isIntersecting) return;
  const b = beats.find((x) => x.el.contains(en.target)); if (!b) return;
  if (en.target.classList.contains('chat')) b.el.classList.add('is-ask');
  if (en.target === b.h) { b.el.classList.add('is-answer'); setWords(b.h, true); }
  if (en.target.classList.contains('beat-facts')) b.el.classList.add('is-facts');
}), { rootMargin: '0px 0px -14% 0px' });
beats.forEach((b) => { [b.el.querySelector('.chat'), b.h, b.el.querySelector('.beat-facts')].forEach((el) => el && flowIO.observe(el)); });

// ------------------------------------------------------------------------------------------------ the rest
// the index's rows draw in; the cities' pins drop on their names and their numbers count up
const onEnter = (els, fn, margin = '0px 0px -12% 0px') => {
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); fn(en.target); } }), { rootMargin: margin });
  els.forEach((el) => io.observe(el));
};
const index = document.querySelector('.hs-index');
if (index) { [...index.children].forEach((li, i) => setv(li, '--i', i)); onEnter([index], (el) => el.classList.add('is-in')); }
const rows = [...document.querySelectorAll('.city-rows li')];
function countUp(el) {
  const to = +el.dataset.to; if (!to || reduced) return;
  const plus = el.dataset.plus ? '+' : '', fmt = (v) => Math.round(v).toLocaleString('en-GB') + plus;
  const t0c = performance.now(), D = 1400;
  const tick = (now) => { const k = clamp((now - t0c) / D); el.textContent = fmt(to * outCubic(k)); if (k < 1) requestAnimationFrame(tick); };
  el.textContent = fmt(0); requestAnimationFrame(tick);
}
rows.forEach((li, i) => setv(li, '--d', `${0.25 + i * 0.05}s`));
onEnter(rows, (li) => { li.classList.add('is-in'); const n = li.querySelector('.cr-num[data-to]'); if (n) countUp(n); }, '0px 0px -10% 0px');

// the beats' films are this script's, not the shell's: a beat's film is made ready a screen before it arrives (so its
// start never stalls the scroll) and plays only while its beat is on screen (the first beat's scrub and loop are its
// own draw's; data-own is in the markup too, as site.js takes its videos before this module runs)
// (an action starts once half its print is on screen, so it is seen from its start: an observer, no layout reads here)
const halfIO = new IntersectionObserver((ens) => { ens.forEach((en) => { en.target._half = en.intersectionRatio >= 0.5; }); films(scrollY); }, { threshold: [0, 0.5] });
// (films agent, 6 Dec) a beat's film with an action (data-act: tools/site_cuts) plays the action once as its beat comes
// on screen, then its rest loops (site.js's player does the hand-over, VZ.films.act); far away, it goes back to the start
beats.forEach((b) => {
  b.vids = [...b.el.querySelectorAll('video')]; b.vids.forEach((v) => { v.dataset.own = ''; }); b.loop = b.id === 'time' ? null : b.vids[0];
  if (b.loop?.dataset.act && !reduced && window.VZ?.films?.act) { b.card = window.VZ.films.act(b.loop); b.loop.loop = false; halfIO.observe(b.loop); }
});
function films(y) {
  beats.forEach((b) => {
    const v = b.loop; if (!v || reduced) return;
    const ahead = y + vh * 2.2 > b.top && y < b.top + b.height + vh;
    if (ahead && !v.src && v.dataset.src) { v.preload = 'auto'; if (b.card) b.card.toAct(); else v.src = enc(v, v.dataset.src); }
    if (!ahead && b.card && v.dataset.phase === 'rest') { v.pause(); v.removeAttribute('src'); v.load(); delete v.dataset.phase; v.poster = v.dataset.act.replace(/\.mp4$/, '.jpg'); }
    const on = b.visible && !document.hidden && !(b.card && v.dataset.phase === 'act' && v.paused && !v._half);
    if (on && v.paused && v.src) v.play().catch(() => {});
    else if (!on && !v.paused) v.pause();
  });
}
document.addEventListener('visibilitychange', () => films(scrollY));
if (reduced) {
  // a still, calm version: the posters, every beat at its end
  page.querySelectorAll('video[data-src]').forEach((v) => { if (v.dataset.act) v.poster = v.dataset.src.replace(/\.mp4$/, '.jpg'); v.removeAttribute('data-src'); });
}

// ------------------------------------------------------------------------------------------------ start
const ready = Promise.race([document.fonts?.ready || Promise.resolve(), new Promise((r) => setTimeout(r, 1200))]);
await ready;
measure();
const remeasure = () => measure();
let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(remeasure); });
flowQ.addEventListener('change', remeasure);
// images and late layout (the hero's height settles, the footer's partial) shift the page: measure again
addEventListener('load', remeasure);
new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(remeasure); }).observe(page);
const tick = () => frame(false);
if (window.gsap) window.gsap.ticker.add(tick);
else { const loop = () => { tick(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
