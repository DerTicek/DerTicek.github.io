// VIBEZ · token-roadmap.html: the film's desk calendar (S16's, stood up as a tent on the rose paper), one sheet a
// quarter. The section holds still while you read on, and each sheet is turned over the coil (it lifts from the bottom,
// arcs over towards you, falls behind and settles), the next quarter's label ringed in teal pen as it shows, the way the
// film rings its dates. The controls under the headline turn the
// calendar to their sheet (the sheets in between riffle over); so does a click or tap on the sheet (the next one), and
// a hovered sheet lifts its corner. The calendar itself is js/token-roadmap-cal.js (one WebGL2 canvas).
// Reduced motion, no WebGL2 or no script: the five sheets lie side by side, every ring drawn.
import { initPage, reduced } from './token-pages.js';
import { createCalendar } from './token-roadmap-cal.js';

initPage();
const { ScrollTrigger } = window;

const sec = document.querySelector('.rm');
const inner = sec.querySelector('.rm-in');
const box = sec.querySelector('.rm-cal');
const sheets = [...sec.querySelectorAll('.rm-sheet')];
const links = [...sec.querySelectorAll('.rm-index a')];
const N = sheets.length;
const TURNS = N - 1;
const SPAN = TURNS + 0.5;                 // scroll progress -> p in [-0.25, TURNS + 0.25]; sheet i rests at p = i

const schedule= document.querySelector('.rm-schedule');
const register=schedule.querySelector('.rm-register');
const [prev,next]=sec.querySelectorAll('.rm-turns button');
const [range,caption]=sec.querySelectorAll('.rm-selected p');
const labels=['Launch plans','Member benefits','Marketplace and events','Bridge and governance','New markets'];
function still() {
  sec.classList.remove('is-gl','is-ready');
  sec.classList.add('is-still');
  schedule.hidden=true;
  sheets.forEach(s=>s.classList.add('is-on'));
  links.forEach(l=>{l.removeAttribute('aria-current');l.classList.remove('is-on');});
}

// what each sheet prints, read from the page (the list stays the content)
const data = sheets.map((s, i) => {
  const qq = s.querySelector('.rm-qq');
  const q = [...qq.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  const year = s.querySelector('.rm-y').textContent.trim();
  const qn = parseInt(q.slice(1), 10);
  return {
    q, year, scene:i, y: parseInt(year, 10),
    months: s.querySelector('.rm-m').textContent.trim(),
    mi: [0, 1, 2].map((j) => (qn - 1) * 3 + j),
    items: [...s.querySelectorAll('.rm-items li')].map((li) => li.textContent.trim()),
    pg: s.querySelector('.rm-pg')?.textContent.trim() || `${i + 1} / ${N}`,
  };
});
const logoPaths = [...document.querySelectorAll('.mast .brand svg path')].map((p) => [p.getAttribute('d'), p.getAttribute('fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero']);

let current=0;
function activeQuarter(a) {
  current=a;
  sheets.forEach((s, i) => s.classList.toggle('is-on', i === a));
  links.forEach((l,i)=>{
    l.classList.toggle('is-on',i===a);
    if(i===a) l.setAttribute('aria-current','step');
    else l.removeAttribute('aria-current');
  });
  const d=data[a], months=d.months.split(' · ');
  range.textContent=months[0]+' – '+months[2]+' '+d.year;
  caption.textContent=labels[a];
  prev.disabled=a===0; next.disabled=a===N-1;
}
let cal = null;
if (!reduced && !(window.__rmGL && !window.__rmGL.gl)) {   // (refused by the inline script: WebGL in software only, js/token-roadmap-cal.js)
  sec.classList.add('is-gl');                           // (the inline script in the page has set it already, before the first paint)
  try {
    cal = createCalendar({
      host: inner, box, sheets: data, logoPaths,
      onActive: activeQuarter,
      onPick: (i) => go(i),
      onReady: () => sec.classList.add('is-ready'),
      // (its programs link after this returns: one that fails leaves the page as a calendar that never could start did)
      onFail: () => { st?.kill(true); st = null; cal = null; window.__roadmap = null; still(); ScrollTrigger.refresh(); },
    });
  } catch (e) { console.warn('[roadmap]', e); cal = null; }
}

let st = null, navUntil = 0;
const yOf = (i) => st.start + (st.end - st.start) * ((i + 0.25) / SPAN);
function go(i, instant) {
  if (!st) return;
  const y = yOf(i);
  const from = cal ? cal.active : 0;
  const lenis = window.__lenis;
  if (instant) { lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); return; }
  const duration = 0.9 + 0.22 * Math.abs(i - from);
  navUntil = performance.now() + duration * 1000 + 250;
  if (lenis) lenis.scrollTo(y, { duration, easing: (t) => 1 - Math.pow(1 - t, 3) });
  else scrollTo({ top: y, behavior: 'smooth' });
}

if (!cal) still();
else {
  activeQuarter(0);
  prev.addEventListener('click',()=>go(Math.max(0,current-1)));
  next.addEventListener('click',()=>go(Math.min(current+1,N-1)));
  // A single list of planned items feeds the print and the flat index.
  data.forEach((d,i)=>{
    const row=document.createElement('li');
    const a=document.createElement('a');
    a.href='#'+sheets[i].id;
    const when=document.createElement('span');
    when.className='mono';when.textContent=d.q+' · '+d.year;
    const what=document.createElement('b');what.textContent=labels[i];
    const plans=document.createElement('span');plans.textContent=d.items.join(' · ');
    a.append(when,what,plans);
    a.addEventListener('click',e=>{
      if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||!st)return;
      e.preventDefault();e.stopPropagation();go(i);
      links[i].focus({preventScroll:true});
    });
    row.appendChild(a);register.appendChild(row);
  });
  schedule.hidden=false;
  // Leave native vertical scrolling entirely to the browser.
  let start=null;
  box.addEventListener('pointerdown',e=>{ if(e.isPrimary && e.pointerType!=='mouse') start=[e.clientX,e.clientY]; });
  box.addEventListener('pointercancel',()=>start=null);
  box.addEventListener('pointerup',e=>{
    if(!start)return;
    const dx=e.clientX-start[0],dy=e.clientY-start[1];
    start=null;
    if(Math.abs(dx)<38 || Math.abs(dy)>.66*Math.abs(dx))return;
    go(Math.max(0,Math.min(N-1,current-Math.sign(dx))));
    const suppress=e=>{e.preventDefault();e.stopImmediatePropagation();};
    box.addEventListener('click',suppress,{once:true,capture:true});
    setTimeout(()=>box.removeEventListener('click',suppress,true),360);
  });
  sec.querySelector('.rm-index').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const i=Math.max(0,Math.min(N-1,links.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)));
    links[i].focus({preventScroll:true});go(i);
  });
  st = ScrollTrigger.create({
    trigger: sec, start: 'top top', end: () => `+=${Math.round(innerHeight * 0.75 * SPAN)}`,
    pin: inner, anticipatePin: 1,
    onUpdate: (self) => cal.setProgress(self.progress * SPAN - 0.25),
    onRefresh: (self) => { cal.setProgress(self.progress * SPAN - 0.25); cal.layout(); },
  });
  cal.setProgress(st.progress * SPAN - 0.25);
  links.forEach((l, i) => l.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(i); }, true));
  // arriving on #rm-q3 etc.: the calendar opens at that quarter
  const at = sheets.findIndex((s) => '#' + s.id === location.hash);
  if (location.hash==='#schedule') requestAnimationFrame(()=>schedule.scrollIntoView());
  if (at > 0) {
    // (after the browser's own jump to the anchor, and once the smooth scroller is up: it keeps its own position)
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const t0 = performance.now();
    const land = () => {
      if (!window.__lenis && performance.now() - t0 < 1500) { requestAnimationFrame(land); return; }
      go(at, true); requestAnimationFrame(() => go(at, true));
    };
    setTimeout(land, 60);
  }
  addEventListener('hashchange', () => {
    const i = sheets.findIndex((s) => '#' + s.id === location.hash);
    if (i >= 0) go(i);
  });
  // stopped half way through a turn: the sheet goes on over (or falls back), the way paper does past its balance
  let snapping = false;
  ScrollTrigger.addEventListener('scrollEnd', () => {
    if (snapping) { snapping = false; return; }
    if (!st?.isActive || /[?&]rmsnap=0/.test(location.search)) return;          // (test hook: ?rmsnap=0)
    if (performance.now() < navUntil || window.__lenis?.isScrolling === 'smooth') return;   // a quarter link is on its way
    const p = st.progress * SPAN - 0.25, i = Math.floor(p), f = p - i;
    if (f < 0.24 || f > 0.76 || i < 0 || i >= TURNS) return;
    snapping = true;
    const to = f > 0.5 ? i + 1 : i, y = yOf(to), lenis = window.__lenis;
    if (lenis) lenis.scrollTo(y, { duration: 0.75, easing: (t) => 1 - Math.pow(1 - t, 2.4) });
    else scrollTo({ top: y, behavior: 'smooth' });
  });
  (window.VZLoader?.go ?? Promise.resolve()).then(() => cal?.start());
  window.__roadmap = cal;
}
