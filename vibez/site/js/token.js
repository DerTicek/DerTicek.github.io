// VIBEZ · Paper Studio · the token site's home (token.html): the hero's copy, the paper's colour per chapter, and
// the chapters' own motion. The token itself is js/token-hero.js.
//   - the headline rises out of its lines; its mint full stop lands when the coin lands on its edge
//   - the one sheet of paper (.ground) turns rose, bone, teal as each chapter reaches the middle of the screen
//   - about: a coin rolls along the four places as you read down (one economy, every place on its way)
//   - what it answers: the film's coins stack up, coin by coin, into the three steps of loyalty; the cashback tag
//     swings on its string when it comes into view (and when you touch it)
//   - holders: the band "Discover VIBEZ · Own your night" (the old site's) slides with the scroll
//   - who we work with: the kind of place you point at (or that crosses the middle of a phone) shows its film
//   - invest: the last coin lands on the pile
import { createTokenHero } from './token-hero.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { gsap, ScrollTrigger } = window;
if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
const onEnter = (els, fn, margin = '0px 0px -14% 0px') => {
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); fn(en.target); } }), { rootMargin: margin });
  els.forEach((el) => io.observe(el));
};

// ------------------------------------------------------------------------------------------------ the hero
const hero = document.querySelector('.tk-hero');
const h1 = hero.querySelector('.tk-h1'), stop = h1.querySelector('.stop');
const landStop = () => { if (stop.classList.contains('is-landed')) return; stop.classList.remove('is-pending'); stop.classList.add('is-landed'); };
if (reduced || !gsap) { landStop(); h1.classList.add('is-set'); }
else {
  const lines = h1.querySelectorAll('.ln > span');
  gsap.set(lines, { yPercent: 108 });
  document.fonts?.ready.then(() => {
    gsap.to(lines, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.12, delay: 0.1, onComplete: () => h1.classList.add('is-set') });
    gsap.from(['.tk-kicker', '.tk-lede', '.tk-copy .tk-ctas', '.tk-faces', '.tk-foot'], { opacity: 0, duration: 1, ease: 'power2.out', stagger: 0.07, delay: 0.5 });
  });
  hero.addEventListener('tk:landed', landStop, { once: true });
  setTimeout(landStop, 4200);   // (no WebGL, or a slow load: the stop lands anyway)
}
const token = createTokenHero(hero);
if (!token) landStop();

// ------------------------------------------------------------------------------------------------ the paper's colour
const GROUND = { rose: '#C77E69', bone: '#ECE6D9', teal: '#076D72' };
const ground = document.querySelector('.ground');
if (ground) {
  ground.style.transition = reduced ? 'none' : 'background-color .7s cubic-bezier(.4, 0, .2, 1)';
  const chapters = [...document.querySelectorAll('main > section[data-ground]')];
  // (the audit: the body says which sheet it is, so a chapter's type can follow the paper it is actually on: token.css)
  const set = (g) => { ground.style.backgroundColor = GROUND[g] || GROUND.rose; document.body.style.setProperty('--ground', GROUND[g]); document.body.dataset.sheet = GROUND[g] ? g : 'rose'; };
  set('rose');
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) set(en.target.dataset.ground); }), { rootMargin: '-85% 0px -14% 0px' });
  chapters.forEach((c) => io.observe(c));
  // past the last chapter the footer's teal sheet lies on the last paper: keep it
}

// ------------------------------------------------------------------------------------------------ coin piles
// one rendered coin (img/token/coin-flat.webp) laid on itself: each coin a rim's height (0.111 of its width) above
// the last, a hair off-centre, a soft contact shadow and a cast shadow that grows with the pile
function buildPile(pile) {
  const n = +pile.dataset.n || 4;
  pile.style.setProperty('--n', n);
  const cast = document.createElement('span'); cast.className = 'pile-cast';
  pile.appendChild(cast);
  const sh = document.createElement('i'); sh.className = 'c sh'; pile.appendChild(sh);
  const coins = [];
  let seed = n * 17 + 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.className = 'c';
    c.style.bottom = `calc(var(--cw) * ${(i * 0.111).toFixed(3)})`;
    c.style.setProperty('--jx', `${((rnd() - 0.5) * (i === n - 1 ? 5 : 3)).toFixed(1)}%`);
    pile.appendChild(c); coins.push(c);
  }
  pile.style.height = `calc(var(--cw) * ${(0.496 + (n - 1) * 0.111).toFixed(3)})`;
  cast.style.setProperty('--h', n);
  return { coins, cast, n };
}
function dropCoins(piles, { gap = 0.075, lastBig = false } = {}) {
  // coin after coin, the piles in turn as their heights allow (a coin lands where the next one in the queue goes)
  let t = 0;
  const order = [];
  const maxN = Math.max(...piles.map((p) => p.n));
  for (let i = 0; i < maxN; i++) piles.forEach((p) => { if (i < p.n) order.push([p, i]); });
  piles.forEach((p) => { p.coins.forEach((c) => { c.style.opacity = '0'; }); p.cast.style.opacity = '0'; });
  order.forEach(([p, i], k) => {
    const c = p.coins[i], last = lastBig && k === order.length - 1;
    const d = (t += gap * (last ? 4 : 1)) * 1000;
    c.animate([{ transform: `translate(var(--jx), -${last ? 260 : 70}px)`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translate(var(--jx), 0)', opacity: 1 }],
      { duration: last ? 520 : 260, delay: d, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'backwards' });
    c.animate([{ transform: 'translate(var(--jx), 0) scale(1.04, .9)' }, { transform: 'translate(var(--jx), -2px) scale(.99, 1.02)', offset: 0.45 }, { transform: 'translate(var(--jx), 0)' }],
      { duration: last ? 520 : 300, delay: d + (last ? 520 : 260), easing: 'ease-out' });
    setTimeout(() => { c.style.opacity = ''; p.cast.style.opacity = String(Math.min(1, (i + 1) / p.n)); }, d + 60);
  });
}
const loyaltyPiles = [...document.querySelectorAll('.tk-stacks .tk-pile')].map(buildPile);
const joinPiles = [...document.querySelectorAll('.tk-join-pile .tk-pile')].map(buildPile);
if (!reduced) {
  loyaltyPiles.forEach((p) => { p.coins.forEach((c) => { c.style.opacity = '0'; }); p.cast.style.opacity = '0'; });
  joinPiles.forEach((p) => { p.coins.forEach((c) => { c.style.opacity = '0'; }); p.cast.style.opacity = '0'; });
  onEnter([document.querySelector('.tk-stacks')], () => dropCoins(loyaltyPiles), '0px 0px -22% 0px');
  onEnter([document.querySelector('.tk-join-pile')], () => dropCoins(joinPiles, { gap: 0.06, lastBig: true }), '0px 0px -18% 0px');
}

// ------------------------------------------------------------------------------------------------ the rolling coin
const roll = document.querySelector('.tk-roll');
if (roll && gsap && ScrollTrigger && !reduced) {
  const row = roll.parentElement;
  ScrollTrigger.create({
    trigger: row, start: 'top 85%', end: 'bottom 35%', scrub: 0.6,
    onUpdate: (st) => {
      const w = row.clientWidth - roll.offsetWidth, x = st.progress * w;
      const deg = (x / (roll.offsetWidth / 2)) * (180 / Math.PI);
      roll.style.transform = `translate3d(${x}px, 0, 0)`;
      roll.querySelector('img').style.transform = `rotate(${deg}deg)`;
    },
  });
} else if (roll) roll.style.display = 'none';

// ------------------------------------------------------------------------------------------------ the cashback tag
// a paper tag on a string: a damped pendulum (gravity, the string's drag); it is set swinging when it comes into view
// and when it is touched or the pointer brushes it
const tag = document.querySelector('.tk-tag');
if (tag && !reduced) {
  let a = 0, v = 0, raf = 0, last = 0;
  const tick = (now) => {
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    v += (-26 * Math.sin(a) - 1.5 * v) * dt; a += v * dt;
    tag.style.transform = `rotate(${a}rad)`;
    if (Math.abs(a) < 0.0008 && Math.abs(v) < 0.002) { raf = 0; tag.style.transform = ''; return; }
    raf = requestAnimationFrame(tick);
  };
  const push = (dv) => { v += dv; if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  onEnter([tag], () => { a = 0.32; push(0); }, '0px 0px -20% 0px');
  tag.addEventListener('pointerenter', (e) => push((e.movementX || 4) > 0 ? 0.9 : -0.9));
  tag.addEventListener('pointerdown', () => push(1.6));
}

// ------------------------------------------------------------------------------------------------ the band
const band = document.querySelector('.tk-band-line');
if (band && gsap && ScrollTrigger && !reduced) {
  gsap.fromTo(band, { xPercent: 0 }, { xPercent: -26, ease: 'none', scrollTrigger: { trigger: '.tk-early', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
}

// ------------------------------------------------------------------------------------------------ who we work with
const kinds = [...document.querySelectorAll('.tk-kinds li')];
const kfilm = document.querySelector('.tk-kinds-film video');
if (kinds.length) {
  const FILM = '../assets/film/';
  let cur = null;
  const pick = (li) => {
    if (li === cur) return;
    cur = li;
    kinds.forEach((k) => k.classList.toggle('is-on', k === li));
    if (!kfilm || getComputedStyle(kfilm.closest('.tk-kinds-film')).display === 'none') return;
    const id = li.dataset.film;
    kfilm.style.opacity = '0';
    setTimeout(() => {
      kfilm.poster = `${FILM}site/${id}-rest.jpg`;                  // (the films agent: the shots' clean rests, tools/site_cuts)
      kfilm.setAttribute('data-enc', '');
      kfilm.src = window.VZ?.films?.enc ? window.VZ.films.enc(kfilm, `${FILM}site/${id}-rest.mp4`) : `${FILM}site/${id}-rest.mp4`;
      if (!reduced) kfilm.play().catch(() => {});
      kfilm.style.opacity = '';
    }, reduced ? 0 : 220);
  };
  kinds.forEach((li) => li.addEventListener('pointerenter', () => pick(li)));
  onEnter([document.querySelector('.tk-partners')], () => { if (!cur) pick(kinds[0]); }, '0px 0px 30% 0px');
  // on the way down, the kind crossing the middle of the screen is the one shown
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) pick(en.target); }), { rootMargin: '-46% 0px -46% 0px' });
  kinds.forEach((k) => io.observe(k));
  if (kfilm) {
    new IntersectionObserver(([en]) => { if (!en.isIntersecting) kfilm.pause(); else if (kfilm.src && !reduced) kfilm.play().catch(() => {}); }).observe(kfilm);
  }
}
