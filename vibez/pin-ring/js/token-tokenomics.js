// One mark or coin per percentage point. The dial and stacks share the same
// selection. The unpublished 55% is hatched on the dial and outlined on the table.
import { initPage, reduced, loadCoins, coinScale, coinStep, liftPx, drawCoin, drawShadow, shadowSheet, fitCanvas, rng, COIN } from './token-pages.js';

initPage();
const { gsap } = window;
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

const G = 3400;                 // px/s²: a coin falls from the top of the screen in about three quarters of a second
const SETTLE = 0.3;             // s: the rattle as a coin comes to rest (six tipped frames)
const SPAN = 1.65;               // s: from the first coin landing to the last (all three stacks finish together)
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
  if (countEl && !dialMode() && countEl.textContent!==String(landed)) countEl.textContent = landed;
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
let pinned = -1;
const meter = document.createElement('div');
meter.className = 'tk-measure'; meter.setAttribute('role', 'status');
meter.innerHTML = '<span class="mono"></span>';
stage.appendChild(meter);
function measure(j) {
  if(measured !== j) setDial(j);
  measured = j;
  items.forEach((li, k) => li.classList.toggle('is-measured', k === j));
  if (j < 0 || (!geo && !dialMode())) { meter.classList.remove('is-on'); meter.querySelector('span').textContent=''; return; }
  const n = +items[j].dataset.n;
  if (!dialMode()) {
    const cvr = coinCv.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const y = cvr.top - sr.top + geo.baseY - n * geo.step;
    meter.style.transform = `translateY(${y.toFixed(1)}px)`;
    meter.style.left = `${geo.x[j] + geo.coinW / 2 + 6}px`;
  }
  const label = meter.querySelector('span');
  const text = `${n}% · ${(n * 50000000).toLocaleString('en-GB')} VIBEZ`;
  if(label.textContent!==text)label.textContent=text;
  meter.classList.add('is-on');
}
items.forEach((li, j) => {
  const b = li.querySelector('button');
  b.setAttribute('aria-pressed','false');
  b.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse')measure(j); });
  b.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse')measure(pinned); });
  b.addEventListener('focus',()=>{ if(b.matches(':focus-visible'))measure(j); });
  b.addEventListener('blur',()=>measure(pinned));
  b.addEventListener('click',()=>{
    pinned = pinned===j ? -1 : j;
    items.forEach((item,i)=>item.querySelector('button').setAttribute('aria-pressed',String(i===pinned)));
    measure(pinned);
  });
});

function frame() {
  const t = t0 === null ? -1 : (performance.now() - t0) / 1000;
  draw(t);
  if (t > plan.end + 1.8 || dialMode()) {
    t0=performance.now()-1e7;
    gsap.ticker.remove(frame);
    running=false;
  }
}
function start() {
  if (t0 !== null) return;
  t0 = performance.now();
  if (!running) { running = true; gsap.ticker.add(frame); }
}

// The alternate view needs four sprite sheets. Keep them out of the
// opening request path until the reader actually chooses the stacks.
async function buildStacks() {
  if(im) return;
  const sheets=await loadCoins();
  im=sheets;
  shSheet=shadowSheet(sheets.shadow,'0,20,27');
  layout(); plan=makePlan();
  measure(pinned);
  if(reduced || dialMode()) { t0=performance.now()-1e7; draw(1e4); }
  else start();
}
let rz = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(rz);
  rz = requestAnimationFrame(() => {
    if (!im) return;
    layout(); plan = makePlan();
    measure(pinned);
    draw(t0 === null ? -1 : (performance.now() - t0) / 1000);
  });
});


// A watchmaker’s scale. One sector for each published allocation and one
// hatched sector for the unpublished balance. The legend is the data source.
const lead = stage.closest('.tk-lead');
const scale = stage.querySelector('.tk-scale');
const modes = [...lead.querySelectorAll('.tk-mode button')];
const dialMode = () => lead.dataset.view === 'dial';
const turn = Math.PI/50;
const pt = (r,a) => [r*Math.sin(a*turn),-r*Math.cos(a*turn)].map(t=>t.toFixed(3)).join(' ');
function arc(inner,outer,start,end){
  const large = +(end-start>50);
  return 'M'+pt(outer,start)+' A'+outer+' '+outer+' 0 '+large+' 1 '+pt(outer,end)+
         ' L'+pt(inner,end)+' A'+inner+' '+inner+' 0 '+large+' 0 '+pt(inner,start)+' Z';
}
let cells='<defs><pattern id="flute" width="5.6" height="5.6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M1 0v6" stroke="#96c7c1" stroke-width="1.5" opacity=".65"/></pattern>';
const palettes=[['#ffefcc','#e2a966','#ffce97'],['#dc704b','#ffd2ae','#c2674c'],['#54b7b4','#08777e','#61c2bd']];
palettes.forEach(([a,b,c],i)=>{
  cells+='<linearGradient id="arc'+i+'" x2="95%" y2="60%"><stop stop-color="'+a+'"/><stop offset=".54" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
});
cells+='</defs>';
for(let i=0;i<100;i++){
  cells+='<path d="M'+pt(i%5?275:266,i)+'L'+pt(282,i)+'" stroke="'+(i%5?'#b98c67':'#ffdbab')+'" stroke-width="'+(i%5?1.45:2.4)+'"/>';
}
let pct=0;
items.forEach((item,i)=>{
  const end=pct+Number(item.dataset.n);
  const path=arc(191,254,pct+.32,end-.32);
  cells+='<g data-wedge="'+i+'"><path d="'+path+'" stroke="#021f24" stroke-width="4" fill="#083e42"/><path d="'+path+'" fill="url(#'+(i===3?'flute':'arc'+i)+')" stroke="'+(i===3?'#aabbb0':'#ffe6c0')+'" stroke-width="1.35"/>';
  for(let n=pct+1;n<end && i<3;n++)cells+='<path d="M'+pt(192,n)+'L'+pt(253,n)+'" stroke="#063034" stroke-width="1.1" opacity=".56"/>';
  cells+='<path fill="none" stroke="#fff4cc" stroke-width="1.6" opacity=".7" d="M'+pt(249,pct+.53)+'A249 249 0 '+ +(end-pct>51)+' 1 '+pt(249,end-.53)+'"/>';
  cells+='<path fill="transparent" d="'+arc(171,290,pct,end)+'"/></g>';
  pct=end;
});
scale.innerHTML=cells;
const wedges=[...scale.querySelectorAll('g[data-wedge]')];
const shown=items.slice(0,-1).reduce((n,li)=>n+Number(li.dataset.n),0);
function setDial(j){
  const value = j<0 ? shown : Number(items[j].dataset.n);
  stage.querySelector('.tk-value').textContent=value+'%';
  stage.querySelector('.tk-name').textContent=j<0?'Published':items[j].querySelector('.nm').textContent;
  stage.querySelector('.tk-amount').textContent=(value*50000000).toLocaleString('en-GB')+' VIBEZ';
  wedges.forEach((w,i)=>{w.classList.toggle('is-muted',j!==-1 && i!==j);w.classList.toggle('is-lit',i===j);});
}
function selectView(mode){
  lead.dataset.view=mode;
  modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));
  countEl.textContent = dialMode()?shown:0;
  hint.textContent=dialMode()?'Select a share':'1 coin = 50M VIBEZ';
  if(!dialMode()) {
    if(!im)buildStacks().catch(()=>selectView('dial'));
    else {layout(); draw(1e4);}
  }
  measure(pinned);
}
modes.forEach(b=>b.addEventListener('click',()=>selectView(b.dataset.view)));
wedges.forEach((w,i)=>{
  w.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse')measure(i); });
  w.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse')measure(pinned); });
  w.addEventListener('click',()=>items[i].querySelector('button').click());
});
setDial(-1); selectView('dial');
