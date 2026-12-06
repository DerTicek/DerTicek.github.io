// VIBEZ · token-utility.html: the loop. The four uses of the token stand as prints round a ring on the rose paper
// (Rewards = the points film, App = the shop, AI = the compass, Book travel = the flight), the VIBEZ pin at its centre.
// The film's coin drops on to Rewards when the page opens; as each chapter comes up, the coin hops round the ring to
// its station (one turn over in the air, the rattle as it lands), the pin turns to follow it, the station's print takes
// the coin with a small give and plays its film; the ring draws the stretch the coin just covered, so the direction of
// the loop is always visible. Only the active print's film plays.
import { initPage, reduced, loadCoins, coinScale, liftPx, drawCoin, drawShadow, shadowSheet, fitCanvas, COIN } from './token-pages.js';
import { COINS } from './token-coins-data.js';

initPage();
const { gsap, ScrollTrigger } = window;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
const D2R = Math.PI / 180;

const stage = document.querySelector('.ut-stage');
const stations = [...stage.querySelectorAll('.ut-st')];
const videos = stations.map((s) => s.querySelector('video'));
const ring = stage.querySelector('.ut-ring');
const [ringA, ringB] = ring.querySelectorAll('ellipse');
const trail = ring.querySelector('.ut-trail');
const shade = fitCanvas(stage.querySelector('.ut-shade'));
const front = fitCanvas(stage.querySelector('.ut-coin'));
const pinCv = stage.querySelector('.ut-pin');
const pinCtx = pinCv.getContext('2d');
const index = [...document.querySelectorAll('.ut-index a')];

// the stations round the ring, clockwise on screen from the left (angles on the paper, y towards the viewer): turned
// 20 degrees off the diagonals so no print stands behind another; the coin rests on the ring 28 degrees before each
// (on the side it arrives from), where nothing stands in front of it
const ANG = [155, 245, 335, 425];
const REST = [-28, 28, -38, -28];
const ELEV = 35;                                    // the ring's paper, seen from higher than the coins' camera
let G = null, im = null, shSheet = null, pinShSheet = null;

function layout() {
  shade.fit(); front.fit();
  const W = front.w, H = front.h, phone = innerWidth <= 900;
  const cx = W * 0.5, cy = phone ? H * 0.69 : H * 0.58;
  const RX = Math.min(W * 0.41, H * (phone ? 0.42 : 0.34));
  const RY = RX * Math.sin(ELEV * D2R);
  const pw = RX * 0.43;
  const coinW = pw * 0.42, s = coinScale(coinW);
  G = { W, H, cx, cy, RX, RY, pw, coinW, s, phone };
  for (const [el, k] of [[ringA, 1], [ringB, 1.24]]) {
    el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('rx', RX * k); el.setAttribute('ry', RY * k);
  }
  stations.forEach((st, i) => {
    const a = ANG[i] * D2R, x = cx + RX * Math.cos(a), y = cy + RY * Math.sin(a);
    const k = 1 + 0.08 * Math.sin(a), w = pw * k;
    st.style.width = `${w}px`;
    st.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - w * 16 / 9).toFixed(1)}px)`;
    st.style.zIndex = String(10 + Math.round((Math.sin(a) + 1) * 10));
    st._foot = { x, y, w };
  });
  // the pin at the centre, a little more than a third of a print tall
  const ph = pw * 0.78, ps = ph / COINS.pin.ppm;
  const pwid = COINS.pin.cw * ps, phgt = COINS.pin.ch * ps;
  const dpr = Math.min(2, devicePixelRatio || 1);
  pinCv.width = Math.round(pwid * dpr); pinCv.height = Math.round(phgt * dpr);
  pinCv.style.width = `${pwid}px`; pinCv.style.height = `${phgt}px`;
  pinCv.style.left = `${cx - COINS.pin.ax * ps}px`; pinCv.style.top = `${cy - COINS.pin.ay * ps}px`;
  G.ps = ps; G.pdpr = dpr;
  stage.classList.add('is-laid');   // (the audit: the prints show once they have their places; css .ut-stage:not(.is-laid))
}

// where the coin rests at station i (on the ring, just before the print), and any angle on the ring
const restAng = (i) => { const k = ((i % 4) + 4) % 4; return ANG[k] + REST[k] + 360 * Math.floor(i / 4); };
const arcTo = (a0, i) => { let a1 = restAng(i); while (a1 <= a0) a1 += 360; while (a1 - a0 > 360) a1 -= 360; return a1; };
const onRing = (deg) => ({ x: G.cx + G.RX * Math.cos(deg * D2R), y: G.cy + G.RY * Math.sin(deg * D2R) });
const rest = (i) => onRing(restAng(i));

// ------------------------------------------------------------------------------------------------ the coin's state
const coin = { from: 0, to: 0, t0: 0, dur: 0.72, landed: -1, yaw: 3, mode: 'idle', queue: [] };
let active = 0, pinFrame = 0, pinTarget = 0, lastPin = 0;
const PIN_LEFT = +(new URLSearchParams(location.search).get('pinleft') || 1);

function hop(to) {
  coin.queue = [];
  let cur = coin.mode === 'hop' ? coin.to : coin.from;
  if (to === cur) return;
  // always forwards round the loop (the loop has a direction); a jump back is the long way round, fast
  let steps = ((to - cur) % 4 + 4) % 4;
  if (steps === 0) return;
  for (let k = 1; k <= steps; k++) coin.queue.push(cur + k);
  if (coin.mode !== 'hop') next();
}
function next() {
  if (!coin.queue.length) return;
  const to = coin.queue.shift();
  coin.from = coin.mode === 'hop' ? coin.to : coin.from;
  coin.to = to; coin.t0 = performance.now(); coin.mode = 'hop';
  coin.dur = coin.queue.length ? 0.5 : 0.72;
  drawTrail(coin.from, coin.to, 0);
  pinTarget = pinFace(to);
}
function drop() {                                    // the first landing: out of the sky on to Rewards
  coin.mode = 'drop'; coin.t0 = performance.now(); coin.from = coin.to = 0; coin.dur = 0.8;
  pinTarget = pinFace(0);
}

// the pin turns a little (one 30 degree frame) towards the side of the ring the coin is going to
function pinFace(i) {
  const a = ANG[((i % 4) + 4) % 4] * D2R;
  return Math.cos(a) < -0.2 ? PIN_LEFT : Math.cos(a) > 0.2 ? (12 - PIN_LEFT) % 12 : 0;
}

function drawTrail(from, to, k) {
  if (!G) return;
  const a0 = restAng(((from % 4) + 4) % 4), a1 = arcTo(a0, ((to % 4) + 4) % 4);
  const n = 28, pts = [];
  for (let j = 0; j <= n; j++) {
    const a = (a0 + (a1 - a0) * (j / n) * k) * D2R;
    pts.push(`${(G.cx + G.RX * Math.cos(a)).toFixed(1)},${(G.cy + G.RY * Math.sin(a)).toFixed(1)}`);
  }
  trail.setAttribute('d', `M${pts.join('L')}`);
}

function landAt(i) {
  const st = stations[((i % 4) + 4) % 4];
  coin.landed = performance.now();
  coin.yaw = (coin.yaw + 3) % 8;
  if (!reduced) {
    st.animate([{ transform: st.style.transform + ' scale(1.014, .975)' }, { transform: st.style.transform }], { duration: 760, easing: 'cubic-bezier(.2, 1.35, .35, 1)' });
    const plate = st.querySelector('.plate');
    let rp = plate.querySelector('.paper-ripple');
    if (!rp) { rp = document.createElement('span'); rp.className = 'paper-ripple'; rp.setAttribute('aria-hidden', 'true'); plate.appendChild(rp); }
    rp.animate([{ opacity: 0.5, transform: 'scale(.25)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 1400, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }
  setPlaying(((i % 4) + 4) % 4);
}

function setPlaying(i) {
  stations.forEach((st, k) => st.classList.toggle('is-on', k === i));
  index.forEach((a, k) => a.classList.toggle('is-on', k === i));
  videos.forEach((v, k) => {
    if (k === i && visible) {
      if (!v.src) { v.src = window.VZ?.films?.enc ? window.VZ.films.enc(v, v.dataset.src) : v.dataset.src; v.preload = 'auto'; }
      v.play().catch(() => {});
    } else v.pause();
  });
}

// ------------------------------------------------------------------------------------------------ drawing
function draw(now) {
  if (!G || !im) return;
  const { s } = G;
  const sc = shade.ctx, fc = front.ctx;
  sc.clearRect(0, 0, shade.w, shade.h); fc.clearRect(0, 0, front.w, front.h);
  if (coin.mode === 'wait') { drawPin(); return; }             // before the drop: no coin yet
  const settle = (now - coin.landed) / 1000;
  let x, y, h = 0, frame = null;
  if (coin.mode === 'hop' || coin.mode === 'drop') {
    const k = clamp((now - coin.t0) / 1000 / coin.dur, 0, 1);
    const p1 = rest(coin.to);
    if (coin.mode === 'drop') {
      x = p1.x; y = p1.y;
      h = (1 - k * k) * (G.cy + 80);                              // falls (ever faster) from above the stage
      frame = Math.round((1 - k) * 24 * 1.25);
    } else {
      // round the ring, not across it
      const a0 = restAng(coin.from), a1 = arcTo(a0, coin.to), e = ease(k);
      const p0 = rest(coin.from), pa = onRing(a0 + (a1 - a0) * e);
      x = pa.x; y = pa.y;
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      h = Math.sin(Math.PI * k) * (G.pw * 0.55 + dist * 0.28);
      frame = Math.round(24 - k * 24);
      drawTrail(coin.from, coin.to, e);
    }
    if (k >= 1) {
      const done = coin.to;
      coin.from = coin.to; coin.mode = 'idle';
      landAt(done);
      if (coin.queue.length) next();
    }
  } else {
    const p = rest(coin.from); x = p.x; y = p.y;
  }
  // depth: the coin goes in front of or behind the prints by where it is on the paper
  const depth = clamp((y - G.cy) / G.RY, -1.4, 1.4);
  front.cv.style.zIndex = String(10 + Math.round((depth + 1) * 10) + 1);
  // its shadow: on the paper under it, falling right and back, fading as it rises
  const lift = liftPx(h / (COIN.flat.ppm * s * Math.cos(COIN.elev * D2R)), s);
  const fade = clamp(1 - h / (G.pw * 1.4), 0, 1);
  if (fade > 0) drawShadow(sc, shSheet, 1, x + h * 0.55, y - h * 0.12, s, 0.5 * fade);
  if (frame !== null) drawCoin(fc, im, 'tumble', frame, x, y - lift - liftPx(COIN.thick / 2, s), s);
  else if (settle < 0.3) drawCoin(fc, im, 'wobble', Math.min(5, Math.floor(settle / 0.3 * 6)), x, y, s);
  else drawCoin(fc, im, 'flat', coin.yaw, x, y, s);
  // the pin turns one frame at a time towards its target
  if (pinFrame !== pinTarget && now - lastPin > 55) {
    const d = ((pinTarget - pinFrame) % 12 + 12) % 12;
    pinFrame = (pinFrame + (d <= 6 ? 1 : 11)) % 12;
    lastPin = now;
  }
  drawPin();
  sc.globalAlpha = 1;
}
function drawPin() {
  const d = COINS.pin, ps = G.ps, dpr = G.pdpr;
  pinCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pinCtx.clearRect(0, 0, pinCv.width, pinCv.height);
  pinCtx.drawImage(im.pin, (pinFrame % d.cols) * d.cw, Math.floor(pinFrame / d.cols) * d.ch, d.cw, d.ch, 0, 0, d.cw * ps, d.ch * ps);
  // its shadow on the paper (drawn on the shade canvas)
  const sd = COINS.pinShadow, r = ps * COINS.pin.ppm / sd.ppm;
  shade.ctx.globalAlpha = 0.55;
  shade.ctx.drawImage(pinShSheet, 0, 0, sd.cw, sd.ch, G.cx - sd.ax * r, G.cy - sd.ay * r, sd.cw * r, sd.ch * r);
  shade.ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------------------------------------ the loop
let visible = true, running = false;
const tick = () => draw(performance.now());
function run(on) {
  if (on && !running) { gsap.ticker.add(tick); running = true; }
  if (!on && running) { gsap.ticker.remove(tick); running = false; }
}
new IntersectionObserver(([en]) => {
  visible = en.isIntersecting; run(visible);
  videos.forEach((v, k) => { if (!visible) v.pause(); else if (stations[k].classList.contains('is-on')) v.play().catch(() => {}); });
}, { rootMargin: '80px 0px' }).observe(stage);
document.addEventListener('visibilitychange', () => { if (document.hidden) videos.forEach((v) => v.pause()); });

function setActive(i) {
  if (i === active) return;
  active = i;
  if (reduced || !im) { coin.from = coin.to = i; coin.mode = 'idle'; pinFrame = pinTarget = pinFace(i); drawTrail(i - 1, i, 1); setPlaying(i); draw(performance.now()); return; }
  hop(i);
}

const chapters = [...document.querySelectorAll('.ut-ch')];
chapters.forEach((ch, i) => {
  ScrollTrigger.create({ trigger: ch, start: 'top 55%', end: 'bottom 55%', onEnter: () => setActive(i), onEnterBack: () => setActive(i) });
});
// above the first chapter (the head): Rewards
ScrollTrigger.create({ trigger: chapters[0], start: 'top 55%', onLeaveBack: () => setActive(0) });

loadCoins().then((sheets) => {
  const pinIm = new Image(); pinIm.src = COINS.pin.src;
  const pinSh = new Image(); pinSh.src = COINS.pinShadow.src;
  return Promise.all([pinIm.decode(), pinSh.decode()]).then(() => { im = { ...sheets, pin: pinIm }; shSheet = shadowSheet(sheets.shadow, '92,38,24'); pinShSheet = shadowSheet(pinSh, '92,38,24'); });
}).then(() => {
  layout();
  if (reduced) { coin.mode = 'idle'; coin.from = coin.to = active; pinFrame = pinTarget = pinFace(active); setPlaying(active); draw(performance.now()); return; }
  coin.mode = 'wait'; pinFrame = 0;
  coin.from = 0; draw(performance.now());
  gsap.delayedCall(scrollY < 40 ? 1.1 : 0.1, () => { drop(); setTimeout(() => { if (active !== 0) hop(active); }, 820); });
  run(visible);
});


let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (!im) return; layout(); drawTrail(coin.from - 1, coin.from, 1); draw(performance.now()); }); });
