// VIBEZ · Paper Studio · Cities (cities.html, css/cities.css)
//
// One long strip of the film's bone paper, walked sideways as the page scrolls: the intro, then London, Dubai and
// Istanbul as small still lifes in the film's own clay, lacquer and brass (tools/cities_models.py builds them with the
// film's Blender kit; every piece is rendered alone with its shadow, js/cities-data.js says where it stands), then the
// next city's place, a dashed footprint with the pin standing over it. "Make each city feel like a place in the film's
// paper world": the pieces land on the paper as you arrive, each with its own move (the bus drives in and stops, the
// water unrolls, the ferry sails on to it, the palms spring up), then live a little (the Eye turns, the palms sway,
// the ferry rides the water). The mint pin drops last: it is VIBEZ, marking the city, as it marks every find in the film.
// Each city's paper takes a breath of its own colour. Reduced motion (or no script): a column, everything standing.

import { CITY } from './cities-data.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IMG = 'img/travel/cities/';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const SPRING = (() => {
  if (!CSS.supports?.('animation-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.2, 1.35, .35, 1)';
  const z = 0.42, w = 11, wd = w * Math.sqrt(1 - z * z), pts = [];
  for (let i = 0; i <= 36; i++) { const t = i / 36; pts.push(+(1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t))).toFixed(4)); }
  pts[36] = 1; return `linear(${pts.join(', ')})`;
})();
const EXPO = 'cubic-bezier(.16, 1, .3, 1)', FALL = 'cubic-bezier(.55, 0, 1, .45)';

// where the pin stands in each city (its foot, in fractions of the city's frame) and how tall it is (of the frame)
const PIN_AT = { london: [0.27, 0.975, 0.115], dubai: [0.715, 0.965, 0.115], istanbul: [0.115, 0.875, 0.11] };
// a piece moved or scaled on the page from where the render stood it ([dx, dy] in frame fractions, scale about its foot)
const NUDGE = {};
// the order the pieces arrive in, and how
const SCRIPT = {
  london: [['tower', 'drop'], ['legs', 'drop'], ['wheel', 'drop'], ['bus', 'drive'], ['pin', 'pin']],
  dubai: [['dune', 'rise'], ['burj', 'drop'], ['sail', 'drop'], ['palm1', 'spring'], ['palm2', 'spring'], ['pin', 'pin']],
  istanbul: [['water', 'unroll'], ['mosque', 'drop'], ['galata', 'drop'], ['ferry', 'sail'], ['pin', 'pin']],
};
// each city's paper (bone, a breath warmer for Dubai's sand, a breath cooler for the Bosphorus)
const PAPER = { intro: [236, 230, 217], london: [236, 230, 217], dubai: [240, 228, 212], istanbul: [231, 230, 222], world: [236, 230, 217] };

// ============================================================================================ the still lifes
const lives = {};
for (const host of $$('.ct-life')) {
  const city = host.dataset.city, data = CITY[city];
  if (!data) continue;
  const AR = data._aspect || 0.62;     // frame height / width
  const pieces = Object.entries(data).filter(([k]) => !k.startsWith('_')).map(([k, b]) => {
    const n = NUDGE[city]?.[k];
    if (!n) return [k, b];
    const [dx, dy, sc] = n, fx = b.x + b.w / 2, fy = b.y + b.h;            // scale about the foot's middle
    const nb = { ...b, w: b.w * sc, h: b.h * sc };
    nb.x = fx - nb.w / 2 + dx; nb.y = fy - nb.h + dy;
    if (b.sh) nb.sh = [fx + (b.sh[0] - fx) * sc + dx, fy + (b.sh[1] - fy) * sc + dy, b.sh[2] * sc, b.sh[3] * sc];
    return [k, nb];
  });
  // the pin, placed in this city's frame
  const P = CITY.pin?.pin;
  if (P) {
    const [fx, fy, fh] = PIN_AT[city];
    const ph = fh, pw = fh * AR * (P.px[0] / P.px[1]) / 1;   // its width in frame-width fractions keeps its own aspect
    const box = { x: fx - pw / 2, y: fy - ph, w: pw, h: ph, px: P.px, src: 'pin-pin' };
    if (P.sh) {   // its shadow, scaled from its own frame into this one
      const sx = pw / P.w, sy = ph / P.h;
      box.sh = [box.x + (P.sh[0] - P.x) * sx, box.y + (P.sh[1] - P.y) * sy, P.sh[2] * sx, P.sh[3] * sy];
    }
    pieces.push(['pin', box]);
  }
  // the union of everything (shadows too), with a little air
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const [, b] of pieces) {
    x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    if (b.sh) { x1 = Math.max(x1, b.sh[0] + b.sh[2] * 0.8); y1 = Math.max(y1, b.sh[1] + b.sh[3]); }
  }
  const m = 0.01; x0 -= m; x1 += m; y0 -= m; y1 += m * 0.4;
  const UW = x1 - x0, UH = y1 - y0;
  host.style.setProperty('--ar', ((UW) / (UH * AR)).toFixed(4));
  const els = {};
  // nearer pieces (lower foot) drawn later
  pieces.sort((a, b) => (a[1].y + a[1].h) - (b[1].y + b[1].h));
  for (const [name, b] of pieces) {
    const el = document.createElement('span');
    el.className = `ct-piece ${name === 'pin' ? 'pin' : name}`;
    Object.assign(el.style, { left: `${((b.x - x0) / UW) * 100}%`, top: `${((b.y - y0) / UH) * 100}%`, width: `${(b.w / UW) * 100}%`, height: `${(b.h / UH) * 100}%` });
    if (b.sh) {
      const s = new Image(); s.className = 's'; s.alt = ''; s.decoding = 'async'; s.loading = 'lazy';
      s.src = `${IMG}${b.src || city + '-' + name}-sh.webp`;
      Object.assign(s.style, { left: `${((b.sh[0] - b.x) / b.w) * 100}%`, top: `${((b.sh[1] - b.y) / b.h) * 100}%`, width: `${(b.sh[2] / b.w) * 100}%`, height: `${(b.sh[3] / b.h) * 100}%` });
      el.appendChild(s);
    }
    const inn = document.createElement('span'); inn.className = 'in';
    const o = new Image(); o.className = 'o'; o.alt = ''; o.decoding = 'async'; o.loading = 'lazy';
    o.src = `${IMG}${b.src || city + '-' + name}.webp`;
    inn.appendChild(o); el.appendChild(inn); host.appendChild(el);
    els[name] = el;
  }
  lives[city] = { host, els, done: false };
  if (!reduced) host.querySelectorAll('.in, .s').forEach((n) => { n.style.opacity = '0'; });
}

// a piece arrives
function arrive(el, how, delay) {
  const inn = el.querySelector('.in'), sh = el.querySelector('.s');
  inn.style.opacity = ''; if (sh) sh.style.opacity = '';
  const o = { delay, fill: 'backwards' };
  const shadowIn = (d = 420) => sh?.animate([{ opacity: 0 }, { opacity: 0.92 }], { ...o, duration: d, easing: 'ease-in' });
  switch (how) {
    case 'drop':
      inn.animate([{ transform: 'translateY(-14%)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { ...o, duration: 440, easing: FALL });
      inn.animate([{ transform: 'scale(1.035, .95)' }, { transform: 'none' }], { ...o, delay: delay + 440, duration: 760, easing: SPRING });
      shadowIn(); break;
    case 'pin':
      inn.animate([{ transform: 'translateY(-120%)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 }], { ...o, duration: 520, easing: FALL });
      inn.animate([{ transform: 'scale(1.12, .8)' }, { transform: 'translateY(-6%) scale(.96, 1.05)', offset: 0.35 }, { transform: 'none' }], { ...o, delay: delay + 520, duration: 820, easing: SPRING });
      shadowIn(520); break;
    case 'drive':
      inn.animate([{ transform: 'translateX(-150%)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], { ...o, duration: 1300, easing: EXPO });
      inn.animate([{ transform: 'none' }, { transform: 'rotate(1.2deg)', offset: 0.35 }, { transform: 'none' }], { ...o, delay: delay + 650, duration: 700, easing: 'ease-out' });
      sh?.animate([{ transform: 'translateX(-150%)', opacity: 0 }, { opacity: 0.92, offset: 0.2 }, { transform: 'none', opacity: 0.92 }], { ...o, duration: 1300, easing: EXPO });
      break;
    case 'sail':
      inn.animate([{ transform: 'translateX(-260%)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1 }], { ...o, duration: 2000, easing: EXPO });
      sh?.animate([{ transform: 'translateX(-260%)', opacity: 0 }, { opacity: 0.92, offset: 0.15 }, { transform: 'none', opacity: 0.92 }], { ...o, duration: 2000, easing: EXPO });
      break;
    case 'rise':
      inn.animate([{ transform: 'scaleY(0)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], { ...o, duration: 900, easing: SPRING });
      shadowIn(600); break;
    case 'spring':
      inn.animate([{ transform: 'scale(.15)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1 }], { ...o, duration: 1000, easing: SPRING });
      shadowIn(600); break;
    case 'unroll':
      inn.style.transformOrigin = '0 50%';
      inn.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { ...o, duration: 1100, easing: EXPO });
      sh?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { ...o, duration: 1100, easing: EXPO });
      break;
  }
}
function bringToLife(city) {
  const L = lives[city];
  if (!L || L.done) return;
  L.done = true;
  if (reduced) return;
  let t = 80;
  for (const [name, how] of SCRIPT[city]) {
    const el = L.els[name]; if (!el) continue;
    arrive(el, how, t);
    t += how === 'pin' ? 0 : how === 'unroll' ? 380 : how === 'drive' || how === 'sail' ? 520 : 260;
    if (SCRIPT[city][SCRIPT[city].length - 2]?.[0] === name) t += 380;   // a beat before the pin
  }
  setTimeout(() => L.host.classList.add('is-alive'), t + 900);
}

// ============================================================================================ the strip
const lead = $('.ct-lead'), pinEl = $('.ct-pin'), track = $('.ct-track');
const panels = $$('.ct-panel', track);
const stops = $$('.ct-stop');
const fill = $('.ct-rail-fill'), dot = $('.ct-dot');
const ground = $('.ground');
const keyOf = (p) => p.dataset.city || (p.classList.contains('ct-intro') ? 'intro' : 'world');
const h1stop = $('.ct-intro .stop');
setTimeout(() => { h1stop?.classList.remove('is-pending'); h1stop?.classList.add('is-landed'); }, reduced ? 0 : 700);
if (!reduced) [...$('.ct-intro-in').children].forEach((n, i) => n.animate([{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: 100 + i * 90, easing: EXPO, fill: 'backwards' }));

let st = null, X = 0;
const span = () => Math.max(0, track.scrollWidth - innerWidth);
function update(x) {
  X = x;
  const vw = innerWidth, mid = vw / 2;
  // which panel holds the middle, and how much (for the paper's colour and the rail)
  let fl = 0;                // a float position: 0 at the intro's middle, 1 at London's, ... 4 at the world's
  const cs = panels.map((p) => p.offsetLeft + p.offsetWidth / 2 + x);
  for (let i = 0; i < cs.length - 1; i++) {
    if (mid >= cs[i] && mid <= cs[i + 1]) { fl = i + (mid - cs[i]) / (cs[i + 1] - cs[i]); break; }
    if (mid > cs[cs.length - 1]) fl = cs.length - 1;
  }
  panels.forEach((p, i) => {
    const near = Math.abs(cs[i] - mid) < vw * 0.32;
    if (near && p.dataset.city) bringToLife(p.dataset.city);
    if (!p.dataset.city && !reduced) p.classList.toggle('is-on', near);
  });
  // the paper
  const i0 = Math.floor(fl), i1 = Math.min(panels.length - 1, i0 + 1), k = fl - i0;
  const a = PAPER[keyOf(panels[i0])], b = PAPER[keyOf(panels[i1])];
  if (ground) ground.style.backgroundColor = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
  // the rail: London at 0, the world at 0.75 of its width
  const r = clamp((fl - 1) / 4, 0, 0.75);
  fill.style.transform = `scaleX(${r})`;
  dot.style.left = `${r * 100}%`;
  const on = Math.round(fl);
  stops.forEach((s) => s.classList.toggle('is-on', +s.dataset.i === on));
  lead.classList.toggle('is-intro', fl < 0.45);
}
function scrollToPanel(id) {
  const p = document.getElementById(id); if (!p) return;
  if (!st) { p.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
  const want = clamp((p.offsetLeft + p.offsetWidth / 2 - innerWidth / 2) / span());
  const y = st.start + want * (st.end - st.start);
  if (window.VZ?.scrollTo) window.VZ.scrollTo(y); else scrollTo({ top: y, behavior: 'smooth' });
}
$$('.ct-index a, .ct-stop').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1);
  if (!document.getElementById(id)) return;
  e.preventDefault(); scrollToPanel(id);
}));

function columnMode() {
  lead.classList.add('is-column');
  Object.keys(lives).forEach((c) => { lives[c].done = true; });
  // still, the paper takes each city's colour as it passes
  const io = new IntersectionObserver((ens) => ens.forEach((en) => {
    if (en.isIntersecting && ground) { const c = PAPER[keyOf(en.target)]; ground.style.backgroundColor = `rgb(${c.join(',')})`; }
  }), { rootMargin: '-45% 0px -45% 0px' });
  panels.forEach((p) => io.observe(p));
}

(async () => {
  for (let i = 0; i < 40 && !(window.gsap && window.ScrollTrigger); i++) await new Promise((r) => setTimeout(r, 50));
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (reduced || !gsap || !ST) { columnMode(); return; }
  gsap.registerPlugin(ST);
  // the track's own animation drives everything (the scrub eases it after the scroll stops: read it as it moves)
  const tw = gsap.to(track, { x: () => -span(), ease: 'none', onUpdate: () => update(gsap.getProperty(track, 'x')) });
  st = ST.create({
    trigger: lead, pin: pinEl, start: 'top top', end: () => '+=' + Math.round(span() * 1.05), scrub: 0.7,
    animation: tw, invalidateOnRefresh: true, anticipatePin: 1,
    onRefresh: () => update(gsap.getProperty(track, 'x')),
  });
  update(0);
  addEventListener('load', () => ST.refresh());
  // keep the paper's colour honest once the strip is behind us
  ST.create({ trigger: '.ct-every', start: 'top 60%', onEnter: () => { if (ground) ground.style.backgroundColor = ''; }, onLeaveBack: () => update(X) });
})();

window.__cities = {
  lives, bringToLife, scrollToPanel, update: () => update(X),
  yFor: (id) => { const p = document.getElementById(id); return st ? st.start + clamp((p.offsetLeft + p.offsetWidth / 2 - innerWidth / 2) / span()) * (st.end - st.start) : p.offsetTop; },
};
