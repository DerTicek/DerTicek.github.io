// 03 The Pass: app home. The Deck hero, the departures board, stamped tickets, unfolding passes,
// hanging tags and a stub you tear off. GSAP for choreography, Web Animations for the flaps.
import { Flap, FlapLine, DRUM_LOWER, DRUM_UPPER } from './flap.js';
import { onSideScroll } from '../../assets/js/hwheel.js';
import { CUTS, cutSrc } from '../../assets/film/cuts.js';   // each film's cut: its action, no morphs (tools/make_cuts.py)
import { barcode, qr, PIN_SVG, PIN_MONO } from './print.js';
import { initMenu } from './menu.js';
import { openPlayer } from '../../assets/js/player.js';   // tap the front pass's film: the launch film, big, with sound
await window.VZLoader?.idle;   // the loading screen's paper comes in first: the page's heavy start (WebGL, shaders) waits for a still moment (assets/loader/)

const gsap = window.gsap;
const Q = new URLSearchParams(location.search);
const EMBED = Q.has('embed');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const A = '../assets/';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad2 = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BEAT = 0.5;                                   // the film is 120 BPM

/* ------------------------------------------------------------------ the seven passes */
// in/out trim each full shot to its own scene (the masters carry morphs from and to the neighbours)
const PASSES = [
  { id: 'flight', word: 'flight', head: 'Boarding pass', label: 'Flight', main: 'LHR <span class="ar">→</span> DXB', sub: 'London · Dubai',
    fields: [['Date', 'Sat 14 Mar'], ['Departs', '08:40'], ['Seat', '14A']], kick: 'Flight · LHR → DXB', in: 0, out: CUTS.flight, pos: '50% 40%',
    alt: 'A model plane over paper clouds and a VIBEZ boarding pass from London to Dubai' },
  { id: 'stay', word: 'stay', head: 'Hotel check-in', label: 'Stay', main: 'Rove at the Park', sub: 'Dubai',
    fields: [['Nights', '3'], ['Dates', '14–17 Mar']], kick: 'Stay · Rove at the Park', in: 0, out: CUTS.stay, pos: '50% 52%',
    alt: 'A teal bed with a card that reads Rove at the Park, 3 nights' },
  { id: 'table', word: 'table', head: 'Table card', label: 'Table', main: 'Reserved', sub: 'Italian restaurant',
    fields: [['Table for', '3'], ['Time', '20:30']], kick: 'Table · For 3 · 20:30', in: 0, out: CUTS.table, pos: '50% 46%',
    alt: 'A laid table with rosé glasses and a card that reads Reserved, table for 3, 20:30' },
  { id: 'venues', word: 'night', head: 'Guest list', label: 'Venue', main: 'Guest list', sub: 'Doors open 19:30',
    fields: [['Doors', '19:30'], ['Entry', 'Reserved']], kick: 'Venue · Doors 19:30', in: 0, out: CUTS.venues, pos: '50% 62%',
    alt: 'An arched door with a split-flap clock at 19:30, a red carpet and a Reserved sign' },
  { id: 'friends', word: 'plan', head: 'Meet-up', label: 'Friends', main: 'Meet at 9?', sub: 'See who’s out',
    fields: [['Out near you', '4'], ['Reply', 'In']], kick: 'Friends · Meet at 9?', in: 0, out: CUTS.friends, pos: '50% 58%',
    alt: 'A paper city block with little people walking to a sign that reads Meet at 9?' },
  { id: 'ticket', word: 'ticket', head: 'Concert ticket', label: 'Ticket', main: 'International band music', long: true,
    fields: [['Date', 'Mon 16 Mar'], ['Time', '21:00'], ['Gate', '3']], kick: 'Ticket · Mon 16 Mar · Gate 3', in: 0, out: CUTS.ticket, pos: '50% 56%',
    alt: 'A phone holding a concert ticket for International band music on Monday 16 March' },
  { id: 'points', word: 'cashback', head: 'Cashback', label: 'Cashback', main: '£102', sub: 'Earn points and cashback',
    fields: [['Bonus', '+£10'], ['Spend on', 'Free drinks']], kick: 'Cashback · £102 +£10', in: 0, out: CUTS.points, pos: '50% 82%',
    alt: 'Rose-gold coin stacks and a tag that reads Cashback £102 +£10' },
];

/* ------------------------------------------------------------------ hero: build */
const hero = $('.hero'), slot = $('#deckSlot'), stage = $('#stage');
const cards = PASSES.map((p, i) => {
  const el = document.createElement('article');
  el.className = 'pass';
  el.dataset.i = i;
  if (p.long) el.dataset.long = '';
  el.style.setProperty('--pos', p.pos);
  el.setAttribute('aria-label', `${p.head}. ${p.kick}`);
  el.innerHTML = `
    <div class="pass-sh"></div><div class="pass-sh2"></div>
    <div class="pass-paper">
      <header class="pass-head"><span class="pt">${PIN_MONO}${p.head}</span><span class="pn">No. ${pad2(i + 1)}/07</span></header>
      <div class="pass-film"><img src="${A}film/posters/${p.id}.jpg" alt="${p.alt}" draggable="false"><video muted playsinline preload="none" disablepictureinpicture></video><i class="pass-prog"></i></div>
      <div class="pass-perf"></div>
      <div class="pass-stub">
        <div class="st-top"><span class="lbl">${p.label}</span><span class="punch"><i></i></span></div>
        <div class="st-main">${p.main}</div>
        ${p.sub ? `<div class="st-sub">${p.sub}</div>` : ''}
        <dl class="st-f">${p.fields.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <div class="st-foot">${barcode(i * 13 + 5, 52)}<img class="wm" src="${A}brand/wordmark-teal.svg" alt="" draggable="false"></div>
      </div>
    </div>`;
  stage.appendChild(el);
  return { p, i, el, video: el.querySelector('video'), prog: el.querySelector('.pass-prog'), punch: el.querySelector('.punch') };
});
const pin = document.createElement('div'); pin.className = 'pin'; pin.innerHTML = PIN_SVG;
const pinSh = document.createElement('div'); pinSh.className = 'pin-sh'; pinSh.innerHTML = PIN_SVG;
stage.append(pinSh, pin);

// headline flaps + kicker number
const wordLine = new FlapLine($('#flapword'), 8, { drum: DRUM_LOWER });
const kNo = new FlapLine($('#kNo'), 2, { drum: '0123456789', text: '01' });
const kName = $('#kName'), h1sr = $('#h1sr');
const idx = $('#deckIndex');
idx.innerHTML = PASSES.map((p, i) => `<li><button type="button" data-i="${i}"><b>${pad2(i + 1)}</b>${p.label}</button></li>`).join('');

/* ------------------------------------------------------------------ hero: layout */
let order = [0, 1, 2, 3, 4];      // the deck, order[0] is the front pass
let pile = [5, 6];                // the used pile, last is on top
const PILE_MAX = 3;
const L = {};
const FAN = [[0, 0, 0], [.05, -.012, 2.7], [-.045, -.02, -2.4], [.07, -.028, 4.4]];
const PJ = [[9, .02, -.02], [16, -.03, .03], [5, .05, .02], [12, -.01, -.03], [19, .04, .01], [7, -.04, .04], [14, .01, -.01]];
function measure() {
  const h = hero.getBoundingClientRect(), r = slot.getBoundingClientRect();
  L.cw = r.width; L.ch = r.height;
  L.cx = r.left - h.left + r.width / 2; L.cy = r.top - h.top + r.height / 2;
  L.mobile = innerWidth <= 760;
  L.px = L.cx + L.cw * (L.mobile ? 1.06 : 1.2);
  L.py = L.cy + L.ch * (L.mobile ? .015 : .03);
  L.hh = h.height;
  pin.style.width = pinSh.style.width = Math.round(L.cw * .2) + 'px';   // its dot is the size of the punched hole
}
const deckPose = k => { const f = FAN[Math.min(k, 3)]; return { x: L.cx - L.cw / 2 + f[0] * L.cw, y: L.cy - L.ch / 2 + f[1] * L.ch, rotation: f[2], scale: 1 }; };
const pilePose = ci => { const s = PJ[ci]; return { x: L.px - L.cw / 2 + s[1] * L.cw, y: L.py - L.ch / 2 + s[2] * L.ch, rotation: s[0] * (L.mobile ? .6 : 1), scale: 1 }; };
function zAll() {
  order.forEach((ci, k) => { cards[ci].el.style.zIndex = 40 - k; });
  pile.forEach((ci, j) => { cards[ci].el.style.zIndex = 50 + j; });
}
function placeAll() {
  order.forEach((ci, k) => gsap.set(cards[ci].el, deckPose(k)));
  pile.forEach(ci => gsap.set(cards[ci].el, pilePose(ci)));
  zAll();
}

/* ------------------------------------------------------------------ hero: state */
let playTok = 0, phase = 'idle', paused = false, dragging = false, pendingDeal = false, started = false;
let pinTl = null;

function setFront(instant) {
  const ci = order[0], p = PASSES[ci];
  cards.forEach(c => c.el.classList.toggle('front', c.i === ci));
  if (instant) { wordLine.set(p.word); kNo.set(pad2(ci + 1)); }
  else {
    wordLine.flip(p.word, { stagger: 34, step: 104, gap: 0.5, minSteps: 3, maxSteps: 6 });   // ~6 frames a leaf, one released every 52 ms
    kNo.flip(pad2(ci + 1), { stagger: 40, step: 60, minSteps: 2, maxSteps: 4 });
  }
  h1sr.textContent = `Your ${p.word} is sorted.`;
  if (instant || RM) kName.textContent = p.kick;
  else gsap.timeline()
    .to(kName, { yPercent: -60, opacity: 0, duration: .16, ease: 'power2.in' })
    .add(() => { kName.textContent = p.kick; })
    .fromTo(kName, { yPercent: 60 }, { yPercent: 0, opacity: 1, duration: .3, ease: 'power3.out' });
  $$('button', idx).forEach(b => b.setAttribute('aria-current', String(+b.dataset.i === ci)));
}

/* video: at most three decoders (front playing, next preloaded, one releasing) */
function prepVideo(c) {
  const v = c.video;
  if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = cutSrc(A, c.p.id); }   // the best encode for this device
  const seek = () => { try { v.currentTime = c.p.in; } catch (e) { /* not seekable yet */ } };
  if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
}
function releaseVideo(c, delay = 0) {
  setTimeout(() => {
    if (c.i === order[0] || c.i === order[1]) return;
    c.el.classList.remove('live');
    setTimeout(() => {
      if (c.i === order[0] || c.i === order[1]) return;
      c.video.pause(); c.video.removeAttribute('src'); c.video.load();
    }, 300);
  }, delay);
}

function run() {
  if (paused || RM) { phase = 'idle'; return; }
  const tok = ++playTok, c = cards[order[0]];
  phase = 'punch';
  prepVideo(c);
  punch(c).then(() => { if (tok === playTok) play(c, tok); });
}

function play(c, tok) {
  phase = 'play';
  const v = c.video, dur = c.p.out - c.p.in;
  if (v.readyState >= 1 && Math.abs(v.currentTime - c.p.in) > .3 && v.currentTime >= c.p.out - .05) v.currentTime = c.p.in;
  v.play().catch(() => {});
  const onPlaying = () => c.el.classList.add('live');
  if (!v.paused && v.readyState >= 3) onPlaying(); else v.addEventListener('playing', onPlaying, { once: true });
  // preload the next shot while this one plays
  setTimeout(() => { if (tok === playTok && order[1] != null) prepVideo(cards[order[1]]); }, 600);
  let active = 0, last = performance.now();
  const tick = now => {
    if (tok !== playTok) return;
    const dt = Math.min(100, now - last); last = now;
    if (!paused) active += dt;
    const t = v.readyState >= 2 ? clamp((v.currentTime - c.p.in) / dur, 0, 1) : 0;
    c.prog.style.transform = `scaleX(${t})`;
    if (v.currentTime >= c.p.out - .02 || v.ended || active > (dur + 4) * 1000) { endShot(c, tok); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function endShot(c, tok) {
  c.video.pause();
  c.prog.style.transform = 'scaleX(1)';
  phase = 'hold';
  // a short cut (the stay, the venue) holds its rest a little longer (the slow push-in keeps it alive): 2 s at least
  gsap.delayedCall(BEAT + Math.max(0, 2 - (c.p.out - c.p.in)), () => {
    if (tok !== playTok) return;
    if (paused || dragging) { pendingDeal = true; return; }
    deal();
  });
}

/* the pin falls from the camera onto the stub, punches it, and lifts away */
const DOT = [82.055 / 164.413, 80.844 / 242.229];
function punch(c) {
  return new Promise(res => {
    killPin();
    const pr = c.punch.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    const px = pr.left - hr.left + pr.width / 2, py = pr.top - hr.top + pr.height / 2;
    const pw = pin.offsetWidth, ph = pw * 242.229 / 164.413, ox = pw * DOT[0], oy = ph * DOT[1];
    const base = { x: px - ox, y: py - oy, transformOrigin: `${ox}px ${oy}px` };
    gsap.set(pin, base); gsap.set(pinSh, base);
    const s = { h: 1 };
    const draw = () => {
      const h = s.h, near = 1 - h;
      gsap.set(pin, { scale: 1 + 1.6 * h, rotation: -16 * h, opacity: clamp(near * 3, 0, 1) });
      gsap.set(pinSh, { x: base.x + 3 + 125 * h, y: base.y + 5 + 155 * h, scale: 1 + .2 * h, rotation: -16 * h,
        opacity: clamp(near * 2.2, 0, 1) * .4, filter: `blur(${1.5 + 10 * h}px)` });
    };
    draw();
    pinTl = gsap.timeline({ onComplete: res })
      .to(s, { h: 0, duration: .44, ease: 'power3.in', onUpdate: draw })
      .add(() => thump(c))
      .to(pin, { scaleX: 1.08, scaleY: .88, duration: .06, ease: 'power2.out' })
      .add(() => c.el.classList.add('punched'))
      .to(pin, { scaleX: 1, scaleY: 1, duration: .12, ease: 'power2.inOut' })
      .to(s, { h: 1, duration: .5, ease: 'power2.out', onUpdate: draw }, '+=.1');
    if (paused) pinTl.pause();
  });
}
function killPin() { if (pinTl) { pinTl.kill(); pinTl = null; } gsap.set([pin, pinSh], { opacity: 0 }); }
function thump(c) {
  gsap.fromTo(c.el, { scale: .972 }, { scale: 1, duration: .6, ease: 'elastic.out(1.15, .3)' });
  gsap.fromTo(c.el, { rotation: -.8 }, { rotation: 0, duration: .55, ease: 'elastic.out(1.3, .26)' });
  order.slice(1, 4).forEach((ci, k) => {
    const y = deckPose(k + 1).y;
    gsap.fromTo(cards[ci].el, { y: y + 3 - k }, { y, duration: .5, delay: .02 * k, ease: 'elastic.out(1, .3)' });
  });
}

/* deal: the front pass is thrown onto the used pile and the next one comes up */
function deal(o = {}) {
  if (!started || order.length < 2) return;
  const tok = ++playTok;
  pendingDeal = false;
  killPin();
  const ci = order.shift(), c = cards[ci];
  c.video.pause();
  c.el.classList.add('punched');
  pile.push(ci);
  let rec = null;
  if (pile.length > PILE_MAX) { rec = pile.shift(); order.push(rec); }
  const to = pilePose(ci), quick = o.quick ? .55 : 1;
  gsap.killTweensOf(c.el);
  c.el.style.zIndex = 70;
  if (RM) gsap.set(c.el, { ...to, '--lift': 0 });
  else {
    const d = (o.vx ? clamp(.6 - o.vx * .12, .36, .6) : .64) * quick;
    gsap.timeline()
      .to(c.el, { '--lift': 1, scale: 1.045, duration: .13 * quick, ease: 'power2.out' }, 0)
      .to(c.el, { x: to.x, duration: d, ease: 'power3.out' }, o.vx ? 0 : .07 * quick)
      .to(c.el, { y: to.y, duration: d, ease: 'power2.out' }, '<')
      .to(c.el, { rotation: to.rotation, duration: d * 1.08, ease: 'power3.out' }, '<')
      .to(c.el, { scale: 1, '--lift': 0, duration: d * .5, ease: 'power2.in' }, `<+=${d * .14}`)
      .add(() => { zAll(); })
      .fromTo(c.el, { scale: .992 }, { scale: 1, duration: .25, ease: 'power2.out' });
  }
  releaseVideo(c, 700 * quick);
  order.forEach((k, n) => {
    gsap.to(cards[k].el, { ...deckPose(n), duration: RM ? 0 : .62 * quick, delay: RM ? 0 : (.08 + n * .045) * quick, ease: 'back.out(1.7)', overwrite: 'auto' });
  });
  if (rec != null) {
    const r = cards[rec];
    r.el.style.zIndex = 29;
    gsap.to(r.el, { ...deckPose(order.length - 1), duration: RM ? 0 : .8, delay: RM ? 0 : .25, ease: 'power3.inOut', overwrite: 'auto',
      onComplete: () => { r.el.classList.remove('punched', 'live'); r.prog.style.transform = 'scaleX(0)'; zAll(); } });
  }
  zAllDeferred();
  setFront();
  if (!o.quick) gsap.delayedCall(RM ? 0 : .62, () => { if (tok === playTok) run(); });
}
function zAllDeferred() { order.forEach((ci, k) => { if (k < 4) cards[ci].el.style.zIndex = 40 - k; }); }

function takeBack(o = {}) {
  if (!started || !pile.length) return;
  const tok = ++playTok;
  pendingDeal = false;
  killPin();
  const f = cards[order[0]];
  f.video.pause();
  const ci = pile.pop(), c = cards[ci];
  order.unshift(ci);
  if (pile.length < 2 && order.length > 5) {      // keep the pile from running dry: the deck's last pass goes under it
    const last = order.pop(); pile.unshift(last);
    const r = cards[last];
    r.el.style.zIndex = 49; r.el.classList.add('punched');
    gsap.to(r.el, { ...pilePose(last), duration: RM ? 0 : .8, delay: RM ? 0 : .2, ease: 'power3.inOut', onComplete: zAll });
  }
  c.el.classList.remove('punched', 'live');
  c.prog.style.transform = 'scaleX(0)';
  c.el.style.zIndex = 70;
  const quick = o.quick ? .55 : 1;
  gsap.killTweensOf(c.el);
  if (RM) gsap.set(c.el, deckPose(0));
  else gsap.timeline()
    .to(c.el, { '--lift': 1, scale: 1.045, duration: .12 * quick, ease: 'power2.out' }, 0)
    .to(c.el, { x: deckPose(0).x, y: deckPose(0).y, rotation: 0, duration: .58 * quick, ease: 'power3.out' }, .05 * quick)
    .to(c.el, { scale: 1, '--lift': 0, duration: .3 * quick, ease: 'power2.in' }, .3 * quick)
    .add(() => zAll());
  order.forEach((k, n) => { if (n) gsap.to(cards[k].el, { ...deckPose(n), duration: RM ? 0 : .5 * quick, ease: 'power3.out', overwrite: 'auto' }); });
  releaseVideo(f, 500);
  setFront();
  if (!o.quick) gsap.delayedCall(RM ? 0 : .66, () => { if (tok === playTok) run(); });
}

/* jump straight to a pass from the index: deal (or take back) quickly through the deck */
async function jumpTo(i) {
  const steps = order.indexOf(i), back = pile.length - 1 - pile.indexOf(i);
  const n = steps >= 0 ? steps : -(back + 1);
  for (let k = 0; k < Math.abs(n); k++) {
    const lastOne = k === Math.abs(n) - 1;
    n > 0 ? deal({ quick: !lastOne }) : takeBack({ quick: !lastOne });
    if (!lastOne) await new Promise(r => setTimeout(r, 170));
  }
}
idx.addEventListener('click', e => { const b = e.target.closest('button'); if (b) jumpTo(+b.dataset.i); });

/* drag / swipe the front pass: right deals it onto the pile, left takes the last one back */
let drag = null;
stage.addEventListener('pointerdown', e => {
  const el = e.target.closest('.pass');
  if (!el || +el.dataset.i !== order[0] || e.button > 0 || !started || side?.on) return;
  drag = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, rest: deckPose(0), moved: false, dx: 0, hist: [[performance.now(), e.clientX]] };
  el.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 7) return;
    drag.moved = true; dragging = true;
    gsap.killTweensOf(drag.el);
    gsap.to(drag.el, { '--lift': .85, scale: 1.035, duration: .2, ease: 'power2.out' });
  }
  const rx = dx < 0 ? dx * .42 : dx;               // left resists: there is nothing there to throw onto
  gsap.set(drag.el, { x: drag.rest.x + rx, y: drag.rest.y + dy * .22, rotation: clamp(rx * .045, -8, 14) });
  drag.dx = dx;
  drag.hist.push([performance.now(), e.clientX]);
  if (drag.hist.length > 6) drag.hist.shift();
});
const dragEnd = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; dragging = false;
  const h = d.hist, a = h[0], b = h[h.length - 1];
  const vx = (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
  if (!d.moved) {
    if (e.type !== 'pointerup') return;
    // a tap on the film (once it is punched and playing) grows it into the player; anywhere else deals the pass
    const film = d.el.querySelector('.pass-film'), fr = film.getBoundingClientRect();   // (by position: the pass holds the pointer capture)
    const onFilm = e.clientX >= fr.left && e.clientX <= fr.right && e.clientY >= fr.top && e.clientY <= fr.bottom;
    if (onFilm && (phase === 'play' || phase === 'hold') && d.el.classList.contains('punched')) expand(cards[order[0]]);
    else deal();
    return;
  }
  if (d.dx > L.cw * .26 || vx > .55) deal({ vx });
  else if (d.dx < -L.cw * .16 || vx < -.5) { spring(d.el); takeBack(); }
  else { spring(d.el); if (pendingDeal) gsap.delayedCall(.45, () => deal()); }
};
stage.addEventListener('pointerup', dragEnd);
stage.addEventListener('pointercancel', dragEnd);
// hovering the front pass lifts it a little off the deck
stage.addEventListener('pointerover', e => {
  const el = e.target.closest('.pass.front');
  if (!el || dragging || e.pointerType !== 'mouse' || RM) return;
  gsap.to(el, { '--lift': .35, scale: 1.012, duration: .35, ease: 'power2.out', overwrite: 'auto' });
});
stage.addEventListener('pointerout', e => {
  const el = e.target.closest('.pass.front');
  if (!el || dragging || el.contains(e.relatedTarget) || e.pointerType !== 'mouse' || RM) return;
  gsap.to(el, { '--lift': 0, scale: 1, duration: .45, ease: 'power2.out', overwrite: 'auto' });
});
function spring(el) { gsap.to(el, { ...deckPose(0), '--lift': 0, duration: .75, ease: 'elastic.out(1, .55)' }); }

/* sideways scroll (trackpad swipe, shift + wheel) works the front pass like a drag. It follows the swipe, eased, from
   wherever it is (it may still be settling onto the deck); fingers to the right past a quarter of its width throw it
   onto the pile with the swipe's speed, to the left the last pass comes back; less than that and it springs home.
   One swipe, one pass: the momentum after a throw is spent, and a fresh swipe on top of it starts on the next pass.
   A mouse wheel deals one pass per notch (down deals, up takes back). */
let side = null;
function sideTick() {
  const s = side; if (!s || !s.on) return;
  const k = 1 - Math.pow(1 - .3, gsap.ticker.deltaRatio(60)), c = s.cur, t = s.tgt;
  c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.r += (t.r - c.r) * k;
  gsap.set(s.el, { x: c.x, y: c.y, rotation: c.r });
}
function sideEngage(s) {
  gsap.killTweensOf(s.el, 'x,y,rotation');
  s.cur = { x: gsap.getProperty(s.el, 'x'), y: gsap.getProperty(s.el, 'y'), r: gsap.getProperty(s.el, 'rotation') };
  s.tgt = { ...s.cur }; s.on = true; dragging = true;
  gsap.to(s.el, { '--lift': .85, scale: 1.035, duration: .2, ease: 'power2.out', overwrite: 'auto' });
  gsap.ticker.add(sideTick);
}
function sideLetGo(s) { if (s.on) { gsap.ticker.remove(sideTick); s.on = false; dragging = false; } }
onSideScroll(hero, {
  split: true,
  start() {
    if (!started || drag || RM) return;
    side = { el: cards[order[0]].el, rest: deckPose(0), dx: 0, on: false, done: false, hist: [] };
  },
  move(dx, { notch }) {
    const s = side; if (!s || s.done) return;
    if (notch) { s.done = true; sideLetGo(s); if (dx > 0) deal(); else { spring(s.el); takeBack(); } return; }
    s.dx -= dx;                                    // fingers to the right (deltaX < 0) carry the pass right, to the pile
    const now = performance.now(); s.hist.push([now, s.dx]); if (s.hist.length > 6) s.hist.shift();
    if (!s.on) { if (Math.abs(s.dx) < 6) return; sideEngage(s); }
    const rx = s.dx < 0 ? s.dx * .42 : s.dx;        // left resists, as with a drag
    s.tgt = { x: s.rest.x + rx, y: s.rest.y - Math.abs(rx) * .025, r: clamp(rx * .045, -8, 14) };
    const h = s.hist, vx = (h[h.length - 1][1] - h[0][1]) / Math.max(16, h[h.length - 1][0] - h[0][0]);
    if (s.dx > L.cw * .28) { s.done = true; sideLetGo(s); deal({ vx: Math.max(vx, .3) }); }
    else if (s.dx < -L.cw * .2) { s.done = true; sideLetGo(s); spring(s.el); takeBack(); }
  },
  end() {
    const s = side; side = null; if (!s) return;
    if (s.on && !s.done) { sideLetGo(s); spring(s.el); if (pendingDeal) gsap.delayedCall(.45, () => deal()); }
  },
});

addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || !heroVisible) return;
  const ae = document.activeElement;
  if (ae && ae !== document.body && !hero.contains(ae)) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); deal(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); takeBack(); }
});

/* pause everything when the hero is off screen, the tab is hidden or the player is open over it */
let heroVisible = true, held = false;
const syncPause = () => setPaused(held || !heroVisible || document.hidden);
function setPaused(p) {
  if (p === paused) return;
  paused = p;
  const c = cards[order[0]];
  if (p) { c.video.pause(); if (pinTl) pinTl.pause(); return; }
  if (pinTl) pinTl.resume();
  if (phase === 'play') c.video.play().catch(() => {});
  else if (phase === 'idle' && started) run();
  else if (pendingDeal) gsap.delayedCall(.4, () => deal());
}
new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; syncPause(); }, { threshold: .18 }).observe(hero);
document.addEventListener('visibilitychange', syncPause);

/* the player: the front pass's film grows into the launch film, from this shot's line (assets/js/player.js) */
function expand(c) {
  const film = c.el.querySelector('.pass-film'), img = film.querySelector('img');
  const cover = c.el.classList.contains('live') && c.video.readyState >= 2 ? c.video : img;
  openPlayer({
    id: c.p.id, title: `Your ${c.p.word} is sorted`, cover, solid: true,
    from: () => { const r = film.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(film).borderTopLeftRadius) || 8 }; },
    onOpen: () => { held = true; syncPause(); }, onClose: () => { held = false; syncPause(); },
  });
}

/* intro: the passes are dealt onto the paper, the headline flips in, the pin punches the first */
function intro() {
  measure();
  placeAll();
  pile.forEach(ci => cards[ci].el.classList.add('punched'));
  setFront(true);
  wordLine.set('');
  if (RM) { setFront(true); started = true; phase = 'idle'; return; }
  const seq = [...pile, ...order.slice().reverse()];
  seq.forEach((ci, n) => {
    const el = cards[ci].el, to = order.includes(ci) ? deckPose(order.indexOf(ci)) : pilePose(ci);
    gsap.fromTo(el, { x: to.x + L.cw * (.5 + n * .04), y: L.hh + 60, rotation: to.rotation + 24 - n * 2, '--lift': 1 },
      { x: to.x, y: to.y, rotation: to.rotation, '--lift': 0, duration: .8, delay: .15 + n * .085, ease: 'power3.out' });
  });
  const t = .15 + seq.length * .085 + .55;
  gsap.delayedCall(t - .35, () => setFront());
  gsap.delayedCall(t + .15, () => { started = true; run(); });
}

let rz;
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => { measure(); order.forEach(ci => gsap.killTweensOf(cards[ci].el)); pile.forEach(ci => gsap.killTweensOf(cards[ci].el)); placeAll(); buildBoard(); }, 120);
});

/* ------------------------------------------------------------------ departures board */
const CITIES = [
  { dest: 'LONDON', loc: '1,000', st: 'LIVE', more: '1,000 LOCATIONS AT YOUR FINGERTIPS' },
  { dest: 'DUBAI', loc: '500+', st: 'LIVE', more: 'OVER 500 LOCATIONS TO BOOK' },
  { dest: 'ISTANBUL', loc: '2,000+', st: 'LIVE', more: 'OVER 2,000 THROUGH OUR PARTNERS' },
  { dest: 'WORLDWIDE', loc: '—', st: 'COMING SOON', more: 'MORE CITIES COMING SOON' },
];
const boardRows = $('#boardRows'), board = $('#board');
let boardLines = [], boardShown = false, boardMode = '';
const fit = (s, n) => (s + ' '.repeat(n)).slice(0, n);
function wrapTo(s, n) {          // split a sentence into lines of n cells at word breaks
  const out = []; let line = '';
  s.split(' ').forEach(w => { if ((line + (line ? ' ' : '') + w).length > n) { out.push(line); line = w; } else line += (line ? ' ' : '') + w; });
  out.push(line); return out;
}
function buildBoard() {
  const mobile = innerWidth <= 760, mode = mobile ? 'm' : 'd';
  const cells = mobile ? 18 : 34;
  const w = boardRows.clientWidth, pitch = w / cells, gap = Math.max(2, Math.round(pitch * .08));
  const cw = pitch - gap, ch = Math.round(cw * 1.42);
  board.style.setProperty('--cw-px', cw + 'px'); board.style.setProperty('--ch-px', ch + 'px'); board.style.setProperty('--gap-px', gap + 'px');
  board.style.setProperty('--fs', Math.round(cw * .8) + 'px');
  const cols = $$('.board-cols span', board);
  const at = mobile ? { dest: 0, loc: 0, st: 7 } : { dest: 0, loc: 12, st: 21 };
  cols.forEach(s => { s.style.left = `${at[s.dataset.c] * pitch}px`; s.style.display = mobile && s.dataset.c === 'loc' ? 'none' : ''; });
  if (mobile) cols[0].textContent = 'Destination / Locations'; else cols[0].textContent = 'Destination';
  if (mode === boardMode) return;
  boardMode = mode;
  boardRows.innerHTML = '';
  boardLines = [];
  CITIES.forEach((c, r) => {
    const rest = mobile ? [fit(c.dest, 18), fit(c.loc, 7) + fit(c.st, 11)] : [fit(c.dest, 12) + fit(c.loc, 9) + fit(c.st, 13)];
    const more = mobile ? wrapTo(c.more, 18).slice(0, 2) : [c.more];
    while (more.length < rest.length) more.push('');
    const group = document.createElement('div');
    group.className = 'bgroup'; group.tabIndex = 0;
    group.setAttribute('aria-label', `${c.dest}: ${c.more.toLowerCase()}`);
    const lines = rest.map((txt, k) => {
      const row = document.createElement('div'); row.className = 'brow' + (mobile && k === 1 ? ' sub' : '');
      group.appendChild(row);
      const fl = new FlapLine(row, cells, { drum: DRUM_UPPER });
      if (boardShown) fl.set(txt);
      return { fl, rest: txt, more: more[k] };
    });
    boardRows.appendChild(group);
    const show = alt => lines.forEach((l, k) => l.fl.flip(alt ? l.more : l.rest, { stagger: 16, delay: k * 60, step: 52, minSteps: 2, maxSteps: 5 }));
    let on = false;
    const set = v => { if (!boardShown || v === on) return; on = v; show(v); };
    group.addEventListener('mouseenter', () => set(true));
    group.addEventListener('mouseleave', () => set(false));
    group.addEventListener('focus', () => set(true));
    group.addEventListener('blur', () => set(false));
    group.addEventListener('click', e => { if (e.pointerType !== 'mouse') set(!on); });
    boardLines.push(...lines.map(l => ({ ...l, r })));
  });
}
buildBoard();
function boardIn() {
  if (boardShown) return;
  boardShown = true;
  boardLines.forEach(l => l.fl.flip(l.rest, { delay: l.r * 170, stagger: 20, step: 54, minSteps: 4, maxSteps: 9 }));
}
new IntersectionObserver(([en]) => { if (en.isIntersecting) boardIn(); }, { threshold: .4 }).observe(board);

// a live London clock in the board's header
const clockEl = $('#clock');
const hh = new FlapLine(clockEl, 2, { drum: '0123456789' });
clockEl.insertAdjacentHTML('beforeend', '<span class="colon">:</span>');
const mm = new FlapLine(clockEl, 2, { drum: '0123456789' });
const londonTime = () => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' }).format(new Date()).split(':');
function tickClock(first) {
  const [h, m] = londonTime();
  if (first) { hh.set('19'); mm.set('30'); }
  else { hh.flip(h, { stagger: 40, minSteps: 1, maxSteps: 3 }); mm.flip(m, { stagger: 40, minSteps: 1, maxSteps: 3 }); }
}
tickClock(true);
new IntersectionObserver(([en]) => { if (en.isIntersecting && !clockEl.dataset.live) { clockEl.dataset.live = 1; setTimeout(() => tickClock(), 1400); setInterval(() => tickClock(), 15000); } }, { threshold: .4 }).observe(board);

/* ------------------------------------------------------------------ how it works: stamps */
const tickets = $$('.tk4');
tickets.forEach((li, i) => {
  li.querySelector('.tk4-bc').innerHTML = barcode(i * 7 + 21, 30);
  const st = document.createElement('span');
  st.className = 'stamp';
  st.innerHTML = `${li.dataset.stamp}<small>VIBEZ · ${['14 MAR', '14 MAR', '15 MAR', '16 MAR'][i]}</small>`;
  st.setAttribute('aria-hidden', 'true');
  li.querySelector('.tk4-in').appendChild(st);
  li._stamp = st;
  gsap.set(st, { rotation: +li.dataset.r, opacity: RM ? .9 : 0 });
});
// each ticket is stamped as it arrives; tickets that arrive together are stamped on successive beats
let stampQueue = 0;
const stampIO = new IntersectionObserver(ens => {
  ens.forEach(en => {
    if (!en.isIntersecting) return;
    const li = en.target;
    stampIO.unobserve(li);
    if (RM) return;
    const st = li._stamp, r = +li.dataset.r, n = stampQueue++;
    setTimeout(() => { stampQueue = Math.max(0, stampQueue - 1); }, 600);
    gsap.timeline({ delay: .15 + n * BEAT })
      .fromTo(st, { scale: 2.3, opacity: 0, rotation: r - 9 }, { scale: 1, opacity: .92, rotation: r, duration: .19, ease: 'power4.in' })
      .add(() => gsap.fromTo(li, { x: -2.5, y: 2, rotation: -.45 }, { x: 0, y: 0, rotation: 0, duration: .5, ease: 'elastic.out(1.3, .28)' }))
      .fromTo(st, { scale: .965 }, { scale: 1, duration: .3, ease: 'power2.out' });
  });
}, { threshold: .6 });
tickets.forEach(li => stampIO.observe(li));

/* ------------------------------------------------------------------ features: passes that unfold */
const fps = $$('.fp');
fps.forEach(fp => {
  fp.querySelector('.fp-film img').src = `${A}film/posters/${fp.dataset.clip}.jpg`;
  fp.querySelector('.fp-row').addEventListener('click', () => toggleFp(fp));
});
function toggleFp(fp) {
  const open = !fp.classList.contains('open');
  fps.forEach(o => { if (o !== fp && o.classList.contains('open')) foldFp(o); });
  open ? unfoldFp(fp) : foldFp(fp);
}
function unfoldFp(fp) {
  fp.classList.add('open');
  fp.querySelector('.fp-row').setAttribute('aria-expanded', 'true');
  const panel = fp.querySelector('.fp-panel'), leaf = fp.querySelector('.fp-leaf'), v = fp.querySelector('video');
  gsap.killTweensOf([panel, leaf]);
  const h = leaf.offsetHeight;
  if (RM) gsap.set(panel, { height: 'auto' });
  else {
    gsap.to(panel, { height: h, duration: .7, ease: 'power3.inOut', onComplete: () => gsap.set(panel, { height: 'auto' }) });
    gsap.fromTo(leaf, { rotationX: -96, transformPerspective: 1300, '--fold': 1 }, { rotationX: 0, '--fold': 0, duration: 1, ease: 'back.out(1.5)' });
  }
  if (!v.getAttribute('src')) v.src = `${A}film/loops/${fp.dataset.clip}.mp4`;
  v.play().then(() => v.classList.add('on')).catch(() => {});
}
function foldFp(fp) {
  fp.classList.remove('open');
  fp.querySelector('.fp-row').setAttribute('aria-expanded', 'false');
  const panel = fp.querySelector('.fp-panel'), leaf = fp.querySelector('.fp-leaf'), v = fp.querySelector('video');
  gsap.killTweensOf([panel, leaf]);
  gsap.set(panel, { height: panel.offsetHeight });
  gsap.to(panel, { height: 0, duration: RM ? 0 : .55, ease: 'power3.inOut' });
  if (!RM) gsap.to(leaf, { rotationX: -96, '--fold': 1, duration: .5, ease: 'power2.in' });
  v.classList.remove('on');
  setTimeout(() => { if (!fp.classList.contains('open')) { v.pause(); v.removeAttribute('src'); v.load(); } }, 600);
}
let fpAuto = false;
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && !fpAuto) { fpAuto = true; setTimeout(() => { if (!fps.some(f => f.classList.contains('open'))) unfoldFp(fps[0]); }, 350); }
  const o = fps.find(f => f.classList.contains('open'));
  if (o) { const v = o.querySelector('video'); en.isIntersecting ? v.play().catch(() => {}) : v.pause(); }
}, { threshold: .3 }).observe($('#flist'));

/* ------------------------------------------------------------------ rewards: hanging tags */
const rw = $('#rwStage'), rwVid = $('.rw-film video');
const tags = $$('.rewards .tag').map(el => ({ el, a: 0, v: 0, w2: el.classList.contains('tag-a') ? 16 : 26, card: el.querySelector('.tag-card') }));
let rwOn = false, rwRaf = 0, rwPrimed = false;
function hangTags() {
  const m = innerWidth <= 760;
  tags.forEach(t => {
    t.el.style.top = m ? (rw.offsetTop + rw.parentElement.offsetTop) + 'px' : '0px';
    if (m) { t.el.style.setProperty('--x', t.el.classList.contains('tag-a') ? '34%' : '18%'); t.el.style.setProperty('--len', t.el.classList.contains('tag-a') ? '230px' : '120px'); }
    else { t.el.style.removeProperty('--x'); t.el.style.removeProperty('--len'); }
  });
}
hangTags();
addEventListener('resize', hangTags);
function rwLoop() {
  tags.forEach(t => {
    for (let k = 0; k < 2; k++) {                     // two half steps per frame keep the pendulum stable
      const acc = -t.w2 * Math.sin(t.a) - 1.15 * t.v;
      t.v += acc / 120; t.a += t.v / 120;
    }
    t.el.style.transform = `rotate(${t.a}rad)`;
  });
  rwRaf = rwOn ? requestAnimationFrame(rwLoop) : 0;
}
let lastPX = null, lastScroll = scrollY;
$('.rewards').addEventListener('pointermove', e => {
  if (lastPX == null) { lastPX = e.clientX; return; }
  const vx = e.clientX - lastPX; lastPX = e.clientX;
  tags.forEach(t => {
    const r = t.card.getBoundingClientRect();
    const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    if (d < 220) t.v += vx * .006 * (1 - d / 220);
  });
});
addEventListener('scroll', () => {
  const dy = scrollY - lastScroll; lastScroll = scrollY;
  if (rwOn && !RM) tags.forEach((t, i) => { t.v += clamp(dy, -60, 60) * (i ? .0012 : -.0016); });
}, { passive: true });
new IntersectionObserver(([en]) => {
  rwOn = en.isIntersecting && !RM;
  if (en.isIntersecting) {
    if (!rwVid.getAttribute('src')) rwVid.src = rwVid.dataset.src;
    rwVid.play().then(() => rwVid.classList.add('on')).catch(() => {});
    if (!rwPrimed && !RM) { rwPrimed = true; tags[0].a = -.38; tags[1].a = .26; }
  } else rwVid.pause();
  if (rwOn && !rwRaf) rwRaf = requestAnimationFrame(rwLoop);
}, { threshold: .15 }).observe(rw);

/* ------------------------------------------------------------------ get the app: tear the stub */
const tk = $('#tk'), stub = $('#tkStub'), under = $('#tkUnder'), again = $('#tkAgain'), tkVid = $('.tk-film video');
$('#qr').innerHTML = qr(29);
$('.ts-bc', stub).innerHTML = barcode(77, 40);
$('.rc-bc').innerHTML = barcode(101, 90);
const tear = { p: 0, done: false };
const mob = () => innerWidth <= 760;
function setTear(p) {
  tear.p = p;
  if (mob()) gsap.set(stub, { rotation: -p * 7, y: p * 6, transformOrigin: '100% 0%' });
  else gsap.set(stub, { rotation: p * 11, x: p * 7, transformOrigin: '0% 100%' });
}
gsap.set($$('.badges a, .qr, .qr-l', under), { opacity: 0, y: 10 });
let td = null;
stub.addEventListener('pointerdown', e => {
  if (tear.done) return;
  td = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
  stub.setPointerCapture(e.pointerId);
  gsap.killTweensOf(tear);
});
stub.addEventListener('pointermove', e => {
  if (!td || e.pointerId !== td.id) return;
  const dx = e.clientX - td.x0, dy = e.clientY - td.y0;
  if (!td.moved && Math.hypot(dx, dy) > 6) td.moved = true;
  if (!td.moved) return;
  const pull = mob() ? (dy * .8 - dx * .4) : (dx * .7 + dy * .55);
  setTear(clamp(pull / 170, 0, 1));
  if (tear.p >= 1) { td = null; finishTear(); }
});
const tdEnd = e => {
  if (!td || e.pointerId !== td.id) return;
  const t = td; td = null;
  if (!t.moved) return;                                // a plain click is handled by the click event
  t.wasDrag = true; stub._drag = true;
  if (tear.p > .42) finishTear();
  else gsap.to(tear, { p: 0, duration: .7, ease: 'elastic.out(1, .45)', onUpdate: () => setTear(tear.p) });
};
stub.addEventListener('pointerup', tdEnd);
stub.addEventListener('pointercancel', tdEnd);
stub.addEventListener('click', () => {
  if (stub._drag) { stub._drag = false; return; }
  if (!tear.done) {
    if (RM) { finishTear(); return; }
    gsap.timeline()
      .to(tear, { p: .35, duration: .25, ease: 'power2.out', onUpdate: () => setTear(tear.p) })
      .to(tear, { p: .3, duration: .12, ease: 'power1.inOut', onUpdate: () => setTear(tear.p) })
      .add(finishTear);
  }
});
function finishTear() {
  if (tear.done) return;
  tear.done = true;
  stub.classList.add('gone');
  const rect = tk.getBoundingClientRect(), sr = stub.getBoundingClientRect();
  const fall = rect.bottom - sr.top + (mob() ? 40 : 30);
  const tl = gsap.timeline();
  if (!RM) tl.to(tear, { p: 1, duration: .16, ease: 'power3.in', onUpdate: () => setTear(tear.p) });
  tl.to(stub, mob()
    ? { y: fall, x: 30, rotation: -14, duration: RM ? 0 : .9, ease: 'power2.in' }
    : { keyframes: [{ x: 40, y: fall * .35, rotation: 22, duration: .35, ease: 'power1.in' }, { x: 18, y: fall * .78, rotation: 9, duration: .3, ease: 'sine.inOut' }, { x: 34, y: fall, rotation: 16, duration: .28, ease: 'power2.in' }] })
    .to(stub, { opacity: 0, duration: .3 }, '-=.05')
    .to($$('.qr, .qr-l, .badges a', under), { opacity: 1, y: 0, duration: .45, stagger: .08, ease: 'back.out(2)' }, RM ? 0 : .2)
    .add(() => { again.hidden = false; gsap.fromTo(again, { opacity: 0 }, { opacity: 1, duration: .3 }); });
}
again.addEventListener('click', () => {
  tear.done = false; stub.classList.remove('gone'); again.hidden = true;
  gsap.set(stub, { x: 0, y: -30, rotation: 0, opacity: 0 }); tear.p = 0;
  gsap.to(stub, { y: 0, opacity: 1, duration: .5, ease: 'back.out(1.6)' });
  gsap.to($$('.qr, .qr-l, .badges a', under), { opacity: 0, y: 10, duration: .2 });
});
new IntersectionObserver(([en]) => {
  if (en.isIntersecting) { if (!tkVid.getAttribute('src')) tkVid.src = tkVid.dataset.src; tkVid.play().then(() => tkVid.classList.add('on')).catch(() => {}); }
  else tkVid.pause();
}, { threshold: .2 }).observe(tk);

initMenu([['The app', '#app'], ['Travel', '#top'], ['Rewards', '#rewards'], ['Cities', '#cities'], ['For venues', '#how'], ['Journal', '#foot'], ['About', '#foot'], ['Help', '#foot'], ['Token ↗', 'token.html']]);

/* ------------------------------------------------------------------ go */
const go = () => requestAnimationFrame(intro);
// the loading screen (assets/loader/): the passes are dealt as its window opens onto the deck; the front pass's film
// loads behind it
const gate = window.VZLoader ? window.VZLoader.go : Promise.resolve();
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => gate).then(go);
if (window.VZLoader) {
  const front = cards[order[0]];
  if (!RM) prepVideo(front);
  window.VZLoader.set({
    focus: () => { const r = slot.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
    lift: hero,
    ready: RM ? null : new Promise(r => { const v = front.video; if (v.readyState >= 3) r(); v.addEventListener('canplay', r, { once: true }); setTimeout(r, 4000); }),
  });
}
if (!EMBED && location.hash === '') { /* never steal focus; nothing to do */ }
window.__pass = { deal, takeBack, jumpTo, word: wordLine, get order() { return order; }, get pile() { return pile; }, get phase() { return phase; } };
