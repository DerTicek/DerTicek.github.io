// VIBEZ · token-tokenomics.html: one coin for every 1% of the supply. The film's coins fall out of the page's sky on to
// the rose paper and stack up, the three published allocations together (each stack fills at its own rate, so all three
// finish on the same beat: 10, 10 and 25 coins); the unpublished 55% is a pencil outline 55 coins high, drawn on the
// paper once the coins have landed. Every coin is the same height, so the stacks are exact. Hover (or tap) a label to
// measure its stack. Below, the same hundred coins laid out ten to a row, by the table.
import { initPage, reduced, loadCoins, coinScale, coinStep, liftPx, drawCoin, drawShadow, shadowSheet, fitCanvas, rng, COIN } from './token-pages.js';

initPage();
const { gsap, ScrollTrigger } = window;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const SIN_E = Math.sin(COIN.elev * Math.PI / 180);

// ------------------------------------------------------------------------------------------------ the lead: the stacks
const stage = document.querySelector('.tk-stage');
const [shadeCv, coinCv] = stage.querySelectorAll('.tk-cv');
const shade = fitCanvas(shadeCv), front = fitCanvas(coinCv);
const items = [...stage.querySelectorAll('.tk-stacks li')];
const countEl = stage.querySelector('.tk-count b');
const hint = stage.querySelector('.tk-hint');
if (hint && matchMedia('(hover: none)').matches) hint.textContent = 'Tap a stack to measure it';

const G = 3400;                 // px/s²: a coin falls from the top of the screen in about three quarters of a second
const SETTLE = 0.3;             // s: the rattle as a coin comes to rest (six tipped frames)
const SPAN = 2.4;               // s: from the first coin landing to the last (all three stacks finish together)
const TURNS = 1.25;             // turns a coin makes on its way down
let geo = null, plan = null, t0 = null, measured = -1, im = null, shSheet = null, running = false;

function layout() {
  shade.fit(); front.fit();
  const cvr = coinCv.getBoundingClientRect();
  const rows = stage.querySelector('.tk-stacks').getBoundingClientRect();
  const colW = items[0].getBoundingClientRect().width;
  const stageTop = stage.getBoundingClientRect().top - cvr.top;
  // as wide as the column allows, but the 55-coin outline must stand inside the stage
  const room = rows.top - cvr.top - stageTop - 40;
  const coinW = clamp(Math.min(colW * 0.5, room / (55 * coinStep(coinScale(1)) + 0.32)), 30, 96);
  const s = coinScale(coinW), step = coinStep(s);
  const ry = COIN.r * SIN_E * COIN.flat.ppm * s;              // half the height of a coin's face on screen
  const baseY = rows.top - cvr.top - ry - 14;                 // the paper under the stacks' centres
  geo = {
    s, step, ry, coinW, baseY, w: front.w, h: front.h,
    x: items.map((li) => li.getBoundingClientRect().left - cvr.left + coinW / 2 + 2),
  };
}

function makePlan() {
  const r = rng(45);
  const out = items.map((li, j) => ({ n: +li.dataset.n, ghost: li.classList.contains('is-ghost'), coins: [] }));
  let first = Infinity;
  out.forEach((st, j) => {
    if (st.ghost) return;
    for (let i = 0; i < st.n; i++) {
      const land = (i + 1) / st.n * SPAN + j * 0.045 + (r() - 0.5) * 0.03;
      const yLand = geo.baseY - i * geo.step - liftPx(COIN.thick / 2, geo.s);
      const fall = Math.sqrt(2 * Math.max(60, yLand + COIN.tumble.ch * geo.s * 0.5) / G);
      st.coins.push({ i, land, fall, yaw: Math.floor(r() * 8), jx: (r() - 0.5) * geo.coinW * 0.035, spin: r() < 0.5 ? 1 : -1, ph: Math.floor(r() * 2) * 12 });
      first = Math.min(first, land - fall);
    }
  });
  out.forEach((st) => st.coins.forEach((c) => { c.land -= first; }));
  out.end = SPAN + 0.6 - first;
  return out;
}

function draw(t) {
  const { s, step, baseY, ry, coinW } = geo;
  const sc = shade.ctx, fc = front.ctx;
  sc.clearRect(0, 0, shade.w, shade.h); fc.clearRect(0, 0, front.w, front.h);
  let landed = 0;
  plan.forEach((st, j) => {
    const x = geo.x[j];
    if (st.ghost) { ghost(fc, x, baseY, st.n, t); return; }
    const down = st.coins.filter((c) => c.land <= t);
    landed += down.length;
    if (down.length) drawShadow(sc, shSheet, down.length, x, baseY, s, 0.5);
    for (const c of st.coins) {
      const y = baseY - c.i * step;
      if (c.land <= t) {
        const a = t - c.land;
        if (a < SETTLE) drawCoin(fc, im, 'wobble', Math.min(5, Math.floor(a / SETTLE * 6)), x + c.jx, y, s);
        else drawCoin(fc, im, 'flat', c.yaw, x + c.jx, y, s);
      } else if (t > c.land - c.fall) {
        const left = c.land - t;                                   // seconds to landing
        const yc = y - liftPx(COIN.thick / 2, s) - 0.5 * G * left * left;
        const f = Math.round(c.ph + c.spin * 24 * TURNS * left / c.fall);
        drawCoin(fc, im, 'tumble', f, x + c.jx, yc, s);
      }
    }
  });
  if (countEl) countEl.textContent = landed;
  if (measured >= 0) measure(measured);
}

// the unpublished 55%: a pencil outline of a stack 55 coins high, drawn up from the paper after the coins land
function ghost(ctx, x, y, n, t) {
  const k = reduced ? 1 : smooth((t - plan.end + 0.35) / 1.3);
  if (k <= 0) return;
  const { step, ry, coinW } = geo;
  const rx = coinW / 2 - 1, H = n * step, top = y - H * k;
  ctx.save();
  ctx.strokeStyle = getComputedStyle(stage).getPropertyValue('--pencil') || 'rgba(52,24,16,.42)';
  ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI); ctx.stroke();                 // the front of its foot
  ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.lineTo(x - rx, top); ctx.moveTo(x + rx, y); ctx.lineTo(x + rx, top); ctx.stroke();
  ctx.globalAlpha = smooth((k - 0.85) / 0.15);
  ctx.beginPath(); ctx.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();           // its top, once it is up
  ctx.globalAlpha = 1; ctx.setLineDash([]);
  for (let c = 5; c <= n * k; c += 5) {                                                   // a tick every five coins
    const yy = y - c * step, w = c % 10 ? 4 : 8;
    ctx.beginPath(); ctx.moveTo(x - rx - 5 - w, yy); ctx.lineTo(x - rx - 5, yy); ctx.stroke();
  }
  ctx.restore();
}

// measuring: a pencil line from a stack's top across the stage
const meter = document.createElement('div');
meter.className = 'tk-measure'; meter.setAttribute('aria-hidden', 'true');
meter.innerHTML = '<span class="mono"></span>';
stage.appendChild(meter);
function measure(j) {
  measured = j;
  items.forEach((li, k) => li.classList.toggle('is-measured', k === j));
  if (j < 0 || !geo) { meter.classList.remove('is-on'); return; }
  const n = +items[j].dataset.n, cvr = coinCv.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  const y = cvr.top - sr.top + geo.baseY - n * geo.step - geo.ry * 0.0;
  meter.style.transform = `translateY(${y.toFixed(1)}px)`;
  meter.style.left = `${geo.x[j] + geo.coinW / 2 + 6}px`;
  meter.querySelector('span').textContent = `${n} coins · ${n}% · ${(n * 50).toLocaleString('en-GB')},000,000 VIBEZ`;
  meter.classList.add('is-on');
}
items.forEach((li, j) => {
  const b = li.querySelector('button');
  b.addEventListener('mouseenter', () => measure(j));
  b.addEventListener('mouseleave', () => measure(-1));
  b.addEventListener('focus', () => measure(j));
  b.addEventListener('blur', () => measure(-1));
  b.addEventListener('click', () => measure(measured === j ? -1 : j));
});

function frame() {
  const t = t0 === null ? -1 : (performance.now() - t0) / 1000;
  draw(t);
  if (t > plan.end + 1.8) { gsap.ticker.remove(frame); running = false; }
}
function start() {
  if (t0 !== null) return;
  t0 = performance.now();
  if (!running) { running = true; gsap.ticker.add(frame); }
}

loadCoins().then((sheets) => {
  im = sheets; shSheet = shadowSheet(sheets.shadow, '92,38,24');
  layout(); plan = makePlan();
  if (reduced) { t0 = performance.now() - 1e7; draw(1e4); return; }
  draw(-1);
  ScrollTrigger.create({ trigger: stage, start: 'top 82%', once: true, onEnter: () => gsap.delayedCall(scrollY < 40 ? 0.9 : 0.15, start) });
});
let rz = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(rz);
  rz = requestAnimationFrame(() => {
    if (!im) return;
    layout(); plan = makePlan();
    draw(t0 === null ? -1 : (performance.now() - t0) / 1000);
    if (tray) { tray.layout(); tray.draw(); }
  });
});

// ------------------------------------------------------------------------------------------------ the tray: 100 coins
const tray = (() => {
  const box = document.querySelector('.tk-tray');
  if (!box) return null;                         // (fx-particles, 7 Dec: the coin of grains, js/fx-particles.js, took the tray's place)
  const [tsCv, tcCv] = box.querySelectorAll('.tk-tray-cv');
  const ts = fitCanvas(tsCv), tc = fitCanvas(tcCv);
  const table = document.querySelector('.tk-table');
  const KIND = (i) => (i < 10 ? 'staking' : i < 20 ? 'liquidity' : i < 45 ? 'rewards' : 'tbp');
  const r = rng(100);
  const yaw = Array.from({ length: 100 }, () => Math.floor(r() * 8));
  let g = null, pick = null, tStart = null, live = false;
  const o = {};
  o.layout = () => {
    const w = box.getBoundingClientRect().width;
    const pitch = w / 10, coinW = pitch * 0.78, s = coinScale(coinW);
    const ry = COIN.r * SIN_E * COIN.flat.ppm * s, rowDy = pitch * 0.6;
    const h = Math.ceil(9 * rowDy + ry * 2 + coinStep(s) + 26);
    box.style.aspectRatio = 'auto'; box.style.height = `${h}px`;
    ts.fit(); tc.fit();
    g = { pitch, coinW, s, ry, rowDy, top: ry + coinStep(s) + 8 };
  };
  o.draw = () => {
    if (!g) return;
    const t = tStart === null ? (reduced ? 99 : -1) : (performance.now() - tStart) / 1000;
    ts.ctx.clearRect(0, 0, ts.w, ts.h); tc.ctx.clearRect(0, 0, tc.w, tc.h);
    const pencil = getComputedStyle(box).getPropertyValue('--pencil') || 'rgba(11,63,68,.4)';
    for (let i = 0; i < 100; i++) {
      const row = Math.floor(i / 10), col = i % 10;
      const x = (col + 0.5) * g.pitch, y = g.top + row * g.rowDy;
      const k = KIND(i), dim = pick && pick !== k ? 0.28 : 1;
      if (k === 'tbp') {
        const a = reduced ? 1 : smooth((t - 1.2 - (i - 45) * 0.008) / 0.4);
        if (a <= 0) continue;
        tc.ctx.save(); tc.ctx.globalAlpha = a * dim; tc.ctx.strokeStyle = pencil; tc.ctx.setLineDash([2.5, 3]); tc.ctx.lineWidth = 1;
        tc.ctx.beginPath(); tc.ctx.ellipse(x, y, g.coinW / 2 - 1, g.ry, 0, 0, Math.PI * 2); tc.ctx.stroke(); tc.ctx.restore();
        continue;
      }
      const at = i * 0.026, a = t - at;                      // each coin drops a short way into its place, in reading order
      if (a < 0) continue;
      const k2 = smooth(a / 0.22);
      const dy = (1 - k2) * -26;
      if (a >= 0.22) drawShadow(ts.ctx, shSheet, 1, x, y, g.s, 0.42 * dim);
      if (a < 0.22) drawCoin(tc.ctx, im, 'tumble', Math.round((1 - k2) * 10), x, y + dy - liftPx(COIN.thick / 2, g.s), g.s, k2 * dim);
      else if (a < 0.22 + SETTLE) drawCoin(tc.ctx, im, 'wobble', Math.min(5, Math.floor((a - 0.22) / SETTLE * 6)), x, y, g.s, dim);
      else drawCoin(tc.ctx, im, 'flat', yaw[i], x, y, g.s, dim);
    }
    if (live && t > 2.6) { live = false; gsap.ticker.remove(o.draw); }
  };
  o.start = () => { if (tStart !== null) return; tStart = performance.now(); live = true; gsap.ticker.add(o.draw); };
  o.pick = (k) => {
    pick = k;
    table.classList.toggle('is-pick', !!k);
    table.querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('is-on', tr.dataset.k === k));
    if (!live) o.draw();
  };
  table.querySelectorAll('tbody tr').forEach((tr) => {
    tr.addEventListener('mouseenter', () => o.pick(tr.dataset.k));
    tr.addEventListener('mouseleave', () => o.pick(null));
  });
  return o;
})();
if (tray) loadCoins().then(() => {
  tray.layout(); tray.draw();
  ScrollTrigger.create({ trigger: '.tk-tray', start: 'top 85%', once: true, onEnter: () => (reduced ? tray.draw() : tray.start()) });
});
