// The wallet opens the guide. A pin follows the reading position through
// four film prints and eight coins land beside the final wallet step.
import { initPage, reduced, loadCoins, coinScale, coinStep, liftPx, drawCoin, drawShadow, shadowSheet, fitCanvas, COIN } from './token-pages.js';
import { COINS } from './token-coins-data.js';

initPage();
const { gsap } = window;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const sec = document.querySelector('.by');
const svg = sec.querySelector('.by-route');
const path = svg.querySelector('.by-path'), walked = svg.querySelector('.by-walked');
const pinCv = sec.querySelector('.by-pin'), shCv = sec.querySelector('.by-pin-sh');
const head = sec.querySelector('.by-intro');
const prints = [...sec.querySelectorAll('.by-print')];
const index = [...sec.querySelectorAll('.by-index a')];
let G = null, im = null, pinIm = null, pinSh = null, Lshow = 0, vel = 0, lastStop = -1, dropT = null;

function layout() {
  const sr = sec.getBoundingClientRect(), W = sec.offsetWidth, H = sec.offsetHeight;
  const phone = innerWidth <= 760;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const plates = prints.map((p) => p.querySelector('.plate').getBoundingClientRect());
  const pw = plates[0].width;
  // the stop: beside the print's foot on the side the text is (desktop); under it, past its caption (phone: the pin
  // walks behind the prints there, so it never covers the text)
  const stops = plates.map((r) => (phone ? { x: r.left - sr.left + r.width * .32, y: r.bottom - sr.top + 64 } : { x: r.left - sr.left - 40, y: r.bottom - sr.top - 2 }));
  const hr = head.getBoundingClientRect();
  const start = { x: phone ? stops[0].x : W*.595, y: hr.bottom - sr.top + (phone ? 69 : 142) };
  const P = [start, ...stops];
  let d = `M${P[0].x.toFixed(1)},${P[0].y.toFixed(1)}`;
  const Ls = [0];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], dy = b.y - a.y;
    d += ` C${a.x.toFixed(1)},${(a.y + dy * 0.55).toFixed(1)} ${b.x.toFixed(1)},${(b.y - dy * 0.55).toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
    path.setAttribute('d', d);
    Ls.push(path.getTotalLength());
  }
  walked.setAttribute('d', d);
  const len = Ls[Ls.length - 1];
  const top = sr.top + scrollY;
  const ph = phone ? 53 : clamp(pw * 0.5, 80, 118), ps = ph / COINS.pin.ppm;
  G = { P, Ls, len, top, ps, phone, Y: P.map((p) => top + p.y) };
  // the pin's canvases
  const dpr = Math.min(2, devicePixelRatio || 1), d_ = COINS.pin;
  pinCv.width = Math.round(d_.cw * ps * dpr); pinCv.height = Math.round(d_.ch * ps * dpr);
  pinCv.style.width = `${d_.cw * ps}px`; pinCv.style.height = `${d_.ch * ps}px`;
  pinCv.style.transformOrigin = `${d_.ax * ps}px ${d_.ay * ps}px`;
  const sd = COINS.pinShadow, r = ps * d_.ppm / sd.ppm;
  shCv.width = Math.round(sd.cw * r * dpr); shCv.height = Math.round(sd.ch * r * dpr);
  shCv.style.width = `${sd.cw * r}px`; shCv.style.height = `${sd.ch * r}px`;
  G.dpr = dpr; G.r = r;
  if (pinIm) { paintPin(); wake(); }
}

function paintPin() {
  const d = COINS.pin, ps = G.ps, x = pinCv.getContext('2d');
  x.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); x.clearRect(0, 0, pinCv.width, pinCv.height);
  x.drawImage(pinIm, 0, 0, d.cw, d.ch, 0, 0, d.cw * ps, d.ch * ps);
  const sd = COINS.pinShadow, s = shCv.getContext('2d');
  s.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); s.clearRect(0, 0, shCv.width, shCv.height);
  s.drawImage(pinSh, 0, 0, sd.cw, sd.ch, 0, 0, sd.cw * G.r, sd.ch * G.r);
}

// the reading line (60 % down the screen) mapped on to the route: the pin rests at a stop while the line is near it
function targetL() {
  const y = scrollY + innerHeight * 0.66, { Y, Ls } = G;
  if (y <= Y[1]) {                                    // from the start to the first stop: walks as the page leaves the head
    const f = (y - Y[0]) / (Y[1] - Y[0]);
    return Ls[1] * smooth((f - 0.05) / 0.85);
  }
  for (let i = 1; i < Y.length - 1; i++) {
    if (y <= Y[i + 1]) {
      const f = (y - Y[i]) / (Y[i + 1] - Y[i]);
      return Ls[i] + (Ls[i + 1] - Ls[i]) * smooth((f - 0.3) / 0.6);
    }
  }
  return G.len;
}

function stopAt(L) { for (let i = 0; i < G.Ls.length; i++) if (Math.abs(L - G.Ls[i]) < 24) return i; return -1; }

function arrive(i) {
  index.forEach((a, k) => a.classList.toggle('is-on', k === i - 1));
  if (i < 1 || reduced) { if (i === 4) coins.start(); return; }
  const p = prints[i - 1], pl = p.querySelector('.plate'), pr = pl.querySelector('.print');
  pr.animate([{ transform: 'scale(1.014, .975)' }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.2, 1.35, .35, 1)' });
  let rp = pl.querySelector('.paper-ripple');
  if (!rp) { rp = document.createElement('span'); rp.className = 'paper-ripple'; rp.setAttribute('aria-hidden', 'true'); pl.appendChild(rp); }
  rp.animate([{ opacity: 0.5, transform: 'scale(.25)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 1400, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  if (i === 4) coins.start();
}

let raf=0;
function wake() {
  if(!raf && G && !document.hidden) raf=requestAnimationFrame(frame);
}
function frame() {
  raf=0;
  if (!G || !pinIm) return;
  const T = targetL();
  if (reduced) Lshow = T;
  else {                                              // a soft spring towards the reading line (walks, never jumps)
    const a = (T - Lshow) * 0.06 - vel * 0.32;
    vel += a; vel = clamp(vel, -26, 26); Lshow += vel;
    if (Math.abs(T - Lshow) < 0.3 && Math.abs(vel) < 0.05) { Lshow = T; vel = 0; }
  }
  const p = path.getPointAtLength(clamp(Lshow, 0, G.len));
  // little hops while walking: one per ~70 px of route, none at rest
  const hopLen = G.phone ? 46 : 70, speed = Math.abs(vel);
  const bob = reduced ? 0 : Math.abs(Math.sin(Math.PI * Lshow / hopLen)) * Math.min(1, speed / 2.5) * (G.phone ? 9 : 14) * (speed > 16 ? 16 / speed : 1);
  // the drop at the start
  let dy = 0, sx = 1, sy = 1;
  if (dropT !== null) {
    const t = (performance.now() - dropT) / 1000;
    if (t < 0.62) { const k = t / 0.62; dy = -(1 - k * k) * (p.y + 200); }
    else if (t < 1.6) { const k = (t - 0.62) / 0.98; const sq = Math.exp(-5 * k) * Math.cos(k * 14); sy = 1 - 0.22 * sq; sx = 1 + 0.16 * sq; }
    else dropT = null;
    if (t >= 0.62 && !frame.rippled) { frame.rippled = true; ripple(p.x, p.y); }
  }
  const d = COINS.pin, ps = G.ps, lean = clamp(vel * 1.4, -9, 9);
  pinCv.style.transform = `translate(${(p.x - d.ax * ps).toFixed(1)}px, ${(p.y - d.ay * ps - bob + dy).toFixed(1)}px) rotate(${lean.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  const sd = COINS.pinShadow, up = bob - dy;
  shCv.style.transform = `translate(${(p.x - sd.ax * G.r + up * 0.5).toFixed(1)}px, ${(p.y - sd.ay * G.r - up * 0.1).toFixed(1)}px)`;
  shCv.style.opacity = String(clamp(0.6 - up / 260, 0, 0.6));
  walked.style.strokeDasharray = `${Math.max(0, Lshow).toFixed(1)} ${G.len + 10}`;
  const s = stopAt(Lshow);
  if (s >= 0 && s !== lastStop && Math.abs(vel) < 0.8) { lastStop = s; arrive(s); }
  if (s < 0 && Math.abs(Lshow - (G.Ls[lastStop] ?? -99)) > 60) lastStop = -1;
  if(vel || T!==Lshow || dropT!==null) wake();
}

function ripple(x, y) {
  if (reduced) return;
  const r = document.createElement('span');
  r.className = 'by-ripple'; r.setAttribute('aria-hidden', 'true');
  r.style.cssText = `position:absolute;left:${x - 120}px;top:${y - 20}px;width:240px;height:40px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,121,129,.45);pointer-events:none;z-index:1`;
  sec.appendChild(r);
  r.animate([{ opacity: 0.6, transform: 'scale(.15)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 1500, easing: 'cubic-bezier(.2, .8, .2, 1)' }).onfinish = () => r.remove();
}

// ------------------------------------------------------------------------------------------------ the coins at the end
const coins = (() => {
  const fig = prints[3];
  const [shC, coC] = fig.querySelectorAll('.by-coins');
  const sh = fitCanvas(shC), co = fitCanvas(coC);
  const N = 8, o = {};
  let t0 = null, live = false, yaw = [3, 6, 1, 4, 7, 2, 5, 0];
  o.draw = () => {
    if (!im) return;
    sh.fit(); co.fit();
    const t = t0 === null ? (reduced ? 99 : -1) : (performance.now() - t0) / 1000;
    const w = co.w, h = co.h, coinW = clamp(w * 0.3, 30, 60), s = coinScale(coinW), step = coinStep(s);
    const x = G && G.phone ? w * 0.36 : w * 0.42, base = h - coinW * 0.2;
    sh.ctx.clearRect(0, 0, sh.w, sh.h); co.ctx.clearRect(0, 0, co.w, co.h);
    let n = 0;
    for (let i = 0; i < N; i++) {
      const land = 0.25 + i * 0.16, a = t - land;
      if (a >= 0) n++;
    }
    if (n) drawShadow(sh.ctx, o.shSheet, n, x, base, s, 0.5);
    for (let i = 0; i < N; i++) {
      const land = 0.25 + i * 0.16, a = t - land, y = base - i * step;
      if (a >= 0.3) drawCoin(co.ctx, im, 'flat', yaw[i], x, y, s);
      else if (a >= 0) drawCoin(co.ctx, im, 'wobble', Math.floor(a / 0.3 * 6), x, y, s);
      else if (a > -0.45) {
        const left = -a, yc = y - liftPx(COIN.thick / 2, s) - 0.5 * 2600 * left * left;
        drawCoin(co.ctx, im, 'tumble', Math.round(left / 0.45 * 30), x, yc, s, clamp(1 - left * 1.2, 0, 1) + 0.3);
      }
    }
    if (live && t > 2.2) { live = false; gsap.ticker.remove(o.draw); }
  };
  o.start = () => { if (t0 !== null) return; t0 = performance.now(); if (!reduced) { live = true; gsap.ticker.add(o.draw); } else o.draw(); };
  return o;
})();

Promise.all([loadCoins(), new Promise((res) => { const a = new Image(); a.src = COINS.pin.src; a.decode().then(() => res(a)); }), new Promise((res) => { const a = new Image(); a.src = COINS.pinShadow.src; a.decode().then(() => res(a)); })])
  .then(([sheets, p, ps]) => {
    im = sheets; pinIm = p; pinSh = shadowSheet(ps, '92,38,24');
    coins.shSheet = shadowSheet(sheets.shadow, '92,38,24');
    layout(); paintPin();
    if (reduced) { coins.start(); }
    else if (scrollY < 40) {
      pinCv.style.visibility=shCv.style.visibility='hidden';
      new IntersectionObserver(([entry],observer)=>{
        if (!entry.isIntersecting) return;
        observer.disconnect();
        pinCv.style.visibility=shCv.style.visibility='';
        if(scrollY < innerHeight*.67) dropT=performance.now();
        wake();
      },{rootMargin:'0px 0px -15% 0px'}).observe(sec.querySelector('.by-steps'));
    }
    Lshow = targetL();
    addEventListener('scroll',wake,{passive:true});
    document.addEventListener('visibilitychange',wake);
    wake();
    coins.draw();
  });

let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (G) { layout(); coins.draw(); } }); });
// the steps' heights settle once the fonts and the reveal have run: measure again
document.fonts?.ready.then(() => setTimeout(() => { if (G) layout(); }, 300));
new ResizeObserver(() => { if(G) layout(); }).observe(sec);
// test hook: the route's state
window.__buy = { get L() { return Lshow; }, get stops() { return G && G.Ls; }, get last() { return lastStop; }, coins };

const receipt = document.querySelector('.by-receipt');
receipt.addEventListener('change',()=>{
  const n=receipt.querySelectorAll('input:checked').length;
  receipt.querySelector('output').value=n+' / 4';
  receipt.classList.toggle('is-read',n===4);
});

// Mouse position catches the light on the hot foil. A press stows the
// inserts, and a second press deals them out again. The two stills offer
// the same interaction without WebGL or when reduced motion is requested.
const wallet = document.querySelector('.by-wallet');
const toggle = document.querySelector('.by-toggle');
const canvas = wallet.querySelector('canvas'), photo=wallet.querySelector('img');
let model=null, opened=1, active=false, ready=false;
let pos=1, spin=0, angle=0, pitch=0, tx=0, ty=0, tick=0, last=0;
const media=matchMedia('(prefers-reduced-motion: reduce)');
function queue(){
  if(!tick && model && active && !media.matches && !document.hidden) tick=requestAnimationFrame(update);
}
function update(now){
  tick=0;
  if(!active || media.matches || document.hidden)return;
  const dt=Math.min(.034,(now-last)/1000); last=now;
  const approach = 1-Math.exp(-11*dt);
  spin += (opened-pos)*204*dt;
  spin *= Math.exp(-19*dt);
  pos += spin*dt;
  angle += (tx-angle)*approach;
  pitch += (ty-pitch)*approach;
  const moving = Math.abs(pos-opened)+Math.abs(spin)+Math.abs(tx-angle)+Math.abs(ty-pitch)>.001;
  if (!moving) { pos=opened; spin=0; angle=tx; pitch=ty; }
  model.draw(pos,angle,pitch,-.55+pos*2.35);
  wallet.classList.add('on-stage');
  if(moving) queue();
}
wallet.addEventListener('click',()=>{
  opened=1-opened;
  wallet.setAttribute('aria-expanded',String(!!opened));
  wallet.setAttribute('aria-label',opened?'Close the wallet':'Open the wallet');
  toggle.setAttribute('aria-expanded',String(!!opened));
  toggle.textContent=opened?'Close wallet':'Open wallet';
  photo.src='img/token-pages/wallet-'+opened+'.webp';
  queue();
});
toggle.addEventListener('click',()=>wallet.click());
wallet.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  const r=wallet.getBoundingClientRect();
  tx=2*(e.clientX-r.left)/r.width-1; ty=2*(e.clientY-r.top)/r.height-1; queue();
});
wallet.addEventListener('pointerleave',()=>{tx=ty=0;queue();});
async function mount(){
  if(media.matches){wallet.classList.remove('on-stage');return;}
  if(ready){queue();return;}
  ready=true;
  try {
    const {makeWallet}=await import('./token-wallet.js');
    model=await makeWallet(canvas);
    if(!model)return;
    const size=()=>{model.resize(Math.min(1480,Math.round(wallet.clientWidth*Math.min(devicePixelRatio,2))));queue();};
    size();
    new ResizeObserver(size).observe(wallet);
    new IntersectionObserver(([entry])=>{active=entry.isIntersecting;queue();}).observe(wallet);
    canvas.addEventListener('webglcontextlost',()=>{active=false;wallet.classList.remove('on-stage');});
    canvas.addEventListener('webglcontextrestored',()=>{active=true;size();});
    document.addEventListener('visibilitychange',queue);
  } catch { wallet.classList.remove('on-stage'); }
}
media.addEventListener('change',mount);
mount();
