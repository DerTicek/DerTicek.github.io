// 03 The Pass: token home. A metal membership card that tilts toward the pointer, a ledger that prints
// line by line, passes dealt from a deck, and a roadmap board that pages through each quarter.
import { FlapLine, DRUM_UPPER } from './flap.js';
import { barcode } from './print.js';
import { initMenu } from './menu.js';
initMenu([['Token', '#top'], ['Utility', '#utility'], ['Tokenomics', '#tokenomics'], ['How to buy', '#buy'], ['Roadmap', '#roadmap'], ['FAQ', '#foot'], ['Partners', '#foot'], ['Whitepaper', '#foot'], ['Risk disclosure', '#risk'], ['VIBEZ app ↗', 'index.html']]);

const gsap = window.gsap;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BEAT = 0.5;

/* ------------------------------------------------------------------ the membership card */
const wrap = $('#mcWrap'), tilt = $('#mcTilt'), card = $('#mc'), floor = $('#mcShadow');
const tierNo = new FlapLine($('#tierNo'), 1, { drum: '0123456789', text: '1' });
const st = { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0, px: .3, py: .25, over: false, t0: performance.now() };
let cardOn = true;
function aim(e) {
  const r = tilt.getBoundingClientRect();
  const x = clamp((e.clientX - r.left) / r.width, -.3, 1.3), y = clamp((e.clientY - r.top) / r.height, -.3, 1.3);
  st.tx = (y - .5) * -16; st.ty = (x - .5) * 22; st.px = x; st.py = y; st.over = true;
}
$('.t-hero').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) aim(e); });
$('.t-hero').addEventListener('pointerleave', () => { st.over = false; });
tilt.addEventListener('pointerdown', e => { aim(e); });
function cardLoop(now) {
  if (!st.over && !RM) {        // a slow drift so the metal still catches the light
    const t = (now - st.t0) / 1000;
    st.tx = Math.sin(t * .55) * 4; st.ty = Math.sin(t * .4 + 1) * 7;
    st.px = .5 + Math.sin(t * .4 + 1) * .35; st.py = .3 + Math.sin(t * .55) * .2;
  }
  // spring toward the target (stiff, a little under-damped)
  st.vx += (st.tx - st.rx) * .09; st.vx *= .76; st.rx += st.vx;
  st.vy += (st.ty - st.ry) * .09; st.vy *= .76; st.ry += st.vy;
  tilt.style.transform = `rotateX(${st.rx}deg) rotateY(${st.ry}deg)`;
  card.style.setProperty('--sx', (st.ry * -2.4).toFixed(2));
  card.style.setProperty('--px', st.px.toFixed(3)); card.style.setProperty('--py', st.py.toFixed(3));
  floor.style.transform = `translate(${st.ry * 1.4 + 14}px, ${-st.rx * 1.4 + 20}px)`;
  if (cardOn) requestAnimationFrame(cardLoop);
}
if (!RM) requestAnimationFrame(cardLoop);
new IntersectionObserver(([en]) => { const was = cardOn; cardOn = en.isIntersecting && !document.hidden; if (cardOn && !was && !RM) requestAnimationFrame(cardLoop); }).observe(wrap);

// tier change: the card flips through its edge and comes back in the new finish
let flipping = null;
$$('.tiers button').forEach(b => b.addEventListener('click', () => setTier(+b.dataset.t)));
function setTier(t) {
  if (card.dataset.tier === String(t)) return;
  $$('.tiers button').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.t === t)));
  const names = { 1: 'teal lacquer', 2: 'brass', 3: 'rose gold' };
  const swap = () => { card.dataset.tier = t; $('#mcTier').textContent = `Tier ${t}`; card.setAttribute('aria-label', `VIBEZ membership card, tier ${t}, ${names[t]}, with the VIBEZ pin embossed`); };
  tierNo.flip(String(t), { minSteps: 1, maxSteps: 3 });
  if (RM) { swap(); return; }
  if (flipping) flipping.kill();
  flipping = gsap.timeline()
    .to(card, { rotationY: 90, duration: .26, ease: 'power2.in' })
    .add(swap)
    .set(card, { rotationY: -90 })
    .to(card, { rotationY: 0, duration: .7, ease: 'back.out(1.7)' });
  gsap.fromTo(floor, { opacity: .55 }, { opacity: 1, duration: .9, ease: 'power2.out' });
}
// intro: the card lands on the paper
if (!RM) {
  gsap.from('#mcBox', { y: -70, rotationX: 30, opacity: 0, duration: 1.1, ease: 'power3.out', delay: .15, transformPerspective: 1400 });
  gsap.from('.tiers button', { y: 14, opacity: 0, duration: .5, stagger: .08, delay: .7, ease: 'power3.out' });
}

/* ------------------------------------------------------------------ utility tabs */
const UT = [
  { k: 'Rewards', rows: [['01', 'Tier-based benefits', 'Grow your status and unlock more as you go.'], ['02', 'A clear reward structure', 'Eligible bookings earn cashback in VIBEZ Tokens.'], ['03', 'Ecosystem utility', 'Use tokens for travel bookings, lifestyle experiences and tier upgrades.']] },
  { k: 'App', rows: [['01', 'Discover new locations', 'Restaurants, clubs, cafes and events in one place.'], ['02', 'One platform', 'Travel and lifestyle together, from planning to arriving.'], ['03', 'Earn everywhere', 'Every experience you book can earn rewards.']] },
  { k: 'AI', rows: [['01', 'AI recommendations', 'Places picked for what you like.'], ['02', 'Smart detection', 'Relevant venues and trending spots near you.'], ['03', 'Tailored itineraries', 'A plan for the trip or the night, built around you.']] },
  { k: 'Travel', rows: [['3M+', 'Hotels', 'More than three million hotels to book.'], ['1,700+', 'Airlines', 'Flights across more than 1,700 airlines.'], ['100k+', 'Activities', 'Over 100,000 things to do, with member pricing.']], foot: 'Earn up to 10% back in VIBEZ Tokens on eligible bookings.' },
];
const panel = $('#ut-p');
function showUT(k, first) {
  const u = UT[k];
  $$('.ut-tabs button').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.k === k)));
  panel.setAttribute('aria-label', u.k);
  panel.innerHTML = `<div class="ut-rows">${u.rows.map(r => `<div><span class="n">${r[0]}</span><h3>${r[1]}</h3><p>${r[2]}</p></div>`).join('')}</div>
    <div class="ut-foot"><span class="lbl">${u.k}</span><span class="lbl">${u.foot || 'VIBEZ Token utility'}</span></div>`;
  if (!first && !RM) gsap.from($$('.ut-rows > div', panel), { y: 18, opacity: 0, duration: .45, stagger: .07, ease: 'power3.out' });
}
showUT(0, true);
$$('.ut-tabs button').forEach(b => b.addEventListener('click', () => showUT(+b.dataset.k)));
$('.ut-tabs').addEventListener('keydown', e => {
  const cur = $$('.ut-tabs button').findIndex(b => b.getAttribute('aria-selected') === 'true');
  const n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!n) return;
  e.preventDefault();
  const k = (cur + n + 4) % 4; showUT(k); $$('.ut-tabs button')[k].focus();
});

/* ------------------------------------------------------------------ the ledger prints */
const feed = $('#feed'), ledger = $('#ledger'), body = $('.pr-body');
$('.rc-bc', ledger).innerHTML = barcode(41, 70);
$('.foot .rc-bc').innerHTML = barcode(101, 90);
let printed = false;
function feedTo(px, d = .09) { return gsap.to(ledger.parentElement, { y: px, duration: d, ease: 'power2.out' }); }
function printLedger() {
  if (printed) return;
  printed = true;
  const H = ledger.offsetHeight;
  if (RM) return;
  gsap.set(ledger.parentElement, { y: -H });
  const lines = $$('.ln', ledger);
  body.classList.add('printing');
  const tl = gsap.timeline({ delay: .2, onComplete: () => body.classList.remove('printing') });
  lines.forEach((ln, i) => {
    const bottom = ln.offsetTop + ln.offsetHeight + 12;
    tl.add(feedTo(-(H - bottom), .1), i ? '+=.065' : 0)
      .add(() => gsap.fromTo(body, { y: -1 }, { y: 0, duration: .08 }), '<');
  });
  tl.add(feedTo(0, .3));
}
new IntersectionObserver(([en]) => { if (en.isIntersecting) printLedger(); }, { threshold: .35 }).observe($('#printer'));

/* ------------------------------------------------------------------ how to buy: dealt from a deck */
const bps = $$('.bp');
let dealt = false;
const narrow = () => innerWidth <= 760;
// on a phone each pass is dealt in as it arrives (the deck would sit off screen)
const bpIO = new IntersectionObserver(ens => ens.forEach(en => {
  if (!en.isIntersecting || !narrow()) return;
  bpIO.unobserve(en.target);
  const i = bps.indexOf(en.target);
  gsap.fromTo(en.target, { x: -40, y: 24, rotation: -5, opacity: 0 }, { x: 0, y: 0, rotation: [-1.2, .8, -.5, 1.4][i], opacity: 1, duration: .6, ease: 'power3.out' });
}), { threshold: .3 });
if (!RM) bps.forEach(li => bpIO.observe(li));
new IntersectionObserver(([en]) => {
  if (!en.isIntersecting || dealt || RM || narrow()) return;
  dealt = true;
  const first = bps[0].getBoundingClientRect();
  bps.forEach((li, i) => {
    const r = li.getBoundingClientRect();
    const rest = [-1.2, .8, -.5, 1.4][i];       // dealt by hand: each lands a little off square
    gsap.fromTo(li, { x: first.left - r.left - 30 + i * 3, y: 30 - i * 3, rotation: -6 + i * 2.5, opacity: i ? 1 : 0 },
      { x: 0, y: 0, rotation: rest, opacity: 1, duration: .62, delay: .1 + i * BEAT * .5, ease: 'power3.out' });
  });
}, { threshold: .35 }).observe($('#bpasses'));
if (!RM) gsap.set(bps, { opacity: 0 });
new IntersectionObserver(([en]) => { if (en.isIntersecting && RM) gsap.set(bps, { opacity: 1 }); }).observe($('#bpasses'));

/* ------------------------------------------------------------------ roadmap board */
const RMQ = [
  { q: 'Q3 2025', items: ['TOKEN LAUNCH', 'APP BETA', 'STAKING POOLS', 'IST & DXB PARTNERSHIPS'] },
  { q: 'Q4 2025', items: ['LOYALTY TIERS', 'NFT PASSES', '50+ VENUES'] },
  { q: 'Q1 2026', items: ['MARKETPLACE', 'TOKEN BURN', 'GLOBAL EVENT SERIES'] },
  { q: 'Q2 2026', items: ['CROSS-CHAIN BRIDGE', 'DAO LAUNCH'] },
  { q: 'Q3 2026', items: ['US & EUROPE EXPANSION', 'APP 2.0'] },
];
const board = $('#rmBoard'), rows = $('#rmRows');
const fit = (s, n) => (s + ' '.repeat(n)).slice(0, n);
let lines = [], mode = '', shown = false, page = 0;
const pageFlap = new FlapLine($('#rmPage'), 3, { drum: ' 0123456789/', text: '1/4' });
function build() {
  const m = innerWidth <= 760, md = m ? 'm' : 'd', cells = m ? 20 : 41;
  const w = rows.clientWidth, pitch = w / cells, gap = Math.max(2, Math.round(pitch * .08)), cw = pitch - gap;
  board.style.setProperty('--cw-px', cw + 'px'); board.style.setProperty('--ch-px', Math.round(cw * 1.42) + 'px');
  board.style.setProperty('--gap-px', gap + 'px'); board.style.setProperty('--fs', Math.round(cw * .8) + 'px');
  const at = m ? { q: 0, it: 0, st: 10 } : { q: 0, it: 9, st: 31 };
  $$('.board-cols span', board).forEach(s => { s.style.left = `${at[s.dataset.c] * pitch}px`; s.style.display = m && s.dataset.c === 'it' ? 'none' : ''; });
  if (md === mode) return;
  mode = md; rows.innerHTML = ''; lines = [];
  RMQ.forEach((r, k) => {
    const g = document.createElement('div'); g.className = 'bgroup';
    const mk = () => { const row = document.createElement('div'); row.className = 'brow'; g.appendChild(row); return new FlapLine(row, cells, { drum: DRUM_UPPER }); };
    const a = mk(), b = m ? mk() : null;
    rows.appendChild(g);
    lines.push({ r, k, a, b, m });
    if (shown) paint(lines[lines.length - 1], true);
  });
}
const text = (l, p) => {
  const it = l.r.items[p % l.r.items.length];
  return l.m ? [fit(l.r.q, 10) + 'SEE UPDATE', fit(it, 20)] : [fit(l.r.q, 9) + fit(it, 22) + 'SEE UPDATE'];
};
function paint(l, instant, delay = 0) {
  const [ta, tb] = text(l, page);
  if (instant) { l.a.set(ta); l.b && l.b.set(tb); return; }
  const o = { delay, stagger: 18, step: 54, minSteps: 2, maxSteps: 6 };
  if (l.m) { l.a.flip(ta, o); l.b.flip(tb, { ...o, delay: delay + 80 }); }
  else l.a.flip(ta, { ...o, only: shown && page ? (i => i >= 9 && i < 31) : null });
}
build();
let pager = null;
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && !shown) { shown = true; lines.forEach(l => paint(l, false, l.k * 170)); }
  if (en.isIntersecting && !pager && !RM) pager = setInterval(() => {
    page = (page + 1) % 4;
    pageFlap.flip(`${page + 1}/4`, { minSteps: 1, maxSteps: 3 });
    lines.forEach(l => paint(l, false, l.k * 120));
  }, 4000);
  if (!en.isIntersecting && pager) { clearInterval(pager); pager = null; }
}, { threshold: .35 }).observe(board);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(build, 150); });
