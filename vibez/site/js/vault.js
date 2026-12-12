/* VIBEZ · Paper Studio · the Vault (vault.html): the papers on the desk, and the reader they open into.

   The lead: the first three papers are dealt onto the rose paper one by one. The desk: pointing at a paper lifts it and
   opens its cover a little on its contents page (css); a click opens it. The covers are live (the film's still with
   the title set on it), built with the papers by tools/vault/build.py.
   The reader (8 Dec: live documents, no PDFs): the cover leaves its place on the desk and flies into the room, which
   dims to the film's night; it lands as the head of the paper, and the paper reads on under it as one sheet of real
   text and figures (docs/live/<id>.html, fetched when you point at a paper; js/vault-live.js makes it move). The
   contents follow the reading: a rail on desktops, a sheet from the bar below 1100 px. Each paper has its own link:
   vault.html#<id> opens it, vault.html#<id>/<section> opens it at that section (and the address follows the section
   you are in; the old #<id>/<page> links land on the matching section); Back closes it. A link in one paper to another
   turns the reader to it. The papers' index (written by tools/vault/build.py) is the JSON in #vault-data. */

import { enhance } from './vault-live.js';

const DATA = JSON.parse(document.getElementById('vault-data')?.textContent || '{"docs":[]}');
const DOCS = new Map(DATA.docs.map((d) => [d.id, d]));
const R = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const wideQ = matchMedia('(min-width: 1100px)');
const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const EASE = 'cubic-bezier(.32, 0, .14, 1)';

// ---------------------------------------------------------------------------------------------------- the lead
const still = document.querySelector('.vt-still');
if (still) {
  if (reduced || !('IntersectionObserver' in window)) still.classList.add('is-still');
  else {
    const go = () => { still.classList.add('is-dealt'); setTimeout(() => still.classList.add('is-still'), 2200); };
    // the top paper's still first, so they land as covers, not as empty paper
    const top = still.querySelector('.vs-0 .vc-still');
    const ready = top && !top.complete ? new Promise((r) => { top.addEventListener('load', r, { once: true }); top.addEventListener('error', r, { once: true }); setTimeout(r, 1500); }) : Promise.resolve();
    ready.then(() => requestAnimationFrame(go));
  }
}

// Turn the covers already printed for the desk into a seven-paper carousel.
// Keep the original three on display until the first gesture. Only those
// currently on the desk can take focus or launch the reader.
const books = [...document.querySelectorAll('.vt-doc[data-id]')];
const stack = still.querySelector('.vs-stack');
const [before,after] = still.querySelectorAll('.vs-shuffle button');
const title = still.querySelector('.vs-shuffle a');
const order = [...books.map(li=>li.dataset.id).filter(id=>id!=='litepaper'),'litepaper'];
const covers = order.map(id=>{
  const original=stack.querySelector('[data-open="'+id+'"]');
  if(original)return original;
  const entry=books.find(li=>li.dataset.id===id);
  const a=entry.querySelector('.vt-cover').cloneNode(true);
  a.className='vs-doc';
  a.style.setProperty('--depth',entry.style.getPropertyValue('--depth'));
  a.removeAttribute('tabindex');
  a.removeAttribute('aria-hidden');
  a.setAttribute('aria-label','Read '+DOCS.get(id).title+' (sample)');
  a.inert=true;
  a.querySelectorAll('img').forEach(im=>im.draggable=false);
  stack.appendChild(a);
  return a;
});
let centre=0;
function shuffle(direction) {
  const count=covers.length;
  centre=(centre+direction+count)%count;
  still.classList.remove('is-dealt');
  still.classList.add('is-still','is-browsing');
  covers.forEach((a,i)=>{
    const place=(i-centre+count)%count;
    const slot = place===count-1?2:place<2?place:null;
    a.inert=slot===null;
    a.className='vs-doc'+(slot===null?'':' vs-'+slot);
  });
  const doc=DOCS.get(order[centre]);
  title.href='#'+doc.id;
  title.dataset.open=doc.id;
  title.querySelector('span').textContent=doc.title;
  title.querySelector('small').textContent=books.find(li=>li.dataset.id===doc.id).querySelector('.vt-facts span:nth-child(2)').textContent;
}
before.addEventListener('click',()=>shuffle(-1));
after.addEventListener('click',()=>shuffle(1));
still.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const onCover=stack.contains(e.target);
  shuffle(e.key==='ArrowRight'?1:-1);
  if(onCover)covers[centre].focus({preventScroll:true});
});
let down=null, suppressUntil=0;
stack.addEventListener('dragstart',e=>e.preventDefault());
stack.addEventListener('pointerdown',e=>{ if(e.isPrimary && !e.button) down=[e.clientX,e.clientY]; });
stack.addEventListener('pointercancel',()=>down=null);
stack.addEventListener('pointerup',e=>{
  if(!down)return;
  const dx=e.clientX-down[0], dy=e.clientY-down[1];
  down=null;
  if(Math.abs(dx)<32 || Math.abs(dy)>.66*Math.abs(dx))return;
  shuffle(-Math.sign(dx));
  suppressUntil=performance.now()+360;
});

// Search also indexes the chapter names inside the papers. Show a matching
// section link alongside the cover when a reader searches for one.
const finder = document.querySelector('.vt-find');
const query = finder.querySelector('input'), clear = finder.querySelector('button');
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const catalogue=books.map(li=>{
  const d=DOCS.get(li.dataset.id);
  const chapters=d.sections.map(([key,label])=>({key,label,text:normalize(label)}));
  const terms=normalize([d.title,d.type,li.querySelector('.vt-about').textContent,...chapters.map(c=>c.text)].join(' '));
  const jump=document.createElement('a');
  jump.className='vt-hit';jump.dataset.open=d.id;jump.hidden=true;
  li.querySelector('.vt-meta').appendChild(jump);
  return {li,d,chapters,terms,jump};
});
function findPapers(){
  const raw=query.value.trim(), words=normalize(raw).split(' ');
  const match=s=>words.every(w=>s.includes(w));
  let n=0;
  catalogue.forEach(({li,d,chapters,terms,jump})=>{
    li.hidden=!!raw && (!normalize(raw)||!match(terms));
    if(!li.hidden)n++;
    const hit=raw && !li.hidden && chapters.find(c=>match(c.text));
    jump.hidden=!hit;
    if(hit){
      jump.textContent='Read “'+hit.label+'” →';
      jump.href='#'+d.id+'/'+hit.key;
      jump.dataset.sec=hit.key;
    }
  });
  clear.hidden=!raw;
  finder.querySelector('output').textContent=n+(n===1?' paper':' papers');
  document.querySelector('.vt-empty').hidden=!!n;
  document.querySelector('.vt-docs').classList.toggle('is-filtered',!!raw);
  window.ScrollTrigger?.refresh();
}
query.addEventListener('input',findPapers);
clear.addEventListener('click',()=>{query.value='';findPapers();query.focus({preventScroll:true});});
if(query.value)findPapers();

// ---------------------------------------------------------------------------------------------------- the desk
// the whole card answers the pointer (cover, title and button together)
if (fine) {
  document.querySelectorAll('.vt-doc').forEach((li) => {
    li.addEventListener('pointerenter', () => li.classList.add('is-hover'));
    li.addEventListener('pointerleave', () => li.classList.remove('is-hover'));
  });
}

// ---------------------------------------------------------------------------------------------------- loading
// a paper is fetched the moment you point at it (or focus it, or touch it), so it is there when its cover lands; once
// the page is quiet, the rest are fetched too
const cache = new Map();
const load = (id) => {
  const d = DOCS.get(id);
  if (!d) return Promise.reject(new Error(`no paper ${id}`));
  if (!cache.has(id)) {
    cache.set(id, fetch(d.live).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.text(); })
      .catch((e) => { cache.delete(id); throw e; }));
  }
  return cache.get(id);
};
const warmed = new Set();
const intent = (e) => {
  const a = e.target.closest?.('[data-open]');
  if (!a) return;
  const d = DOCS.get(a.dataset.open);
  if (!d) return;
  load(d.id).catch(() => {});
  if (d.still && !warmed.has(d.still)) { warmed.add(d.still); const im = new Image(); im.decoding = 'async'; im.src = d.still; }
};
addEventListener('pointerover', intent, { passive: true });
addEventListener('focusin', intent);
addEventListener('touchstart', intent, { passive: true });
addEventListener('load', () => {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 400));
  setTimeout(() => idle(() => DATA.docs.forEach((d) => load(d.id).catch(() => {}))), 2500);
}, { once: true });

// ---------------------------------------------------------------------------------------------------- the reader
const vr = document.getElementById('vr');
// the page's smooth scroll (Lenis) is stopped while the reader is open, and a stopped Lenis swallows every wheel event;
// wheels and touches inside the reader are left to the browser (6 Dec)
vr.setAttribute('data-lenis-prevent', '');
const $ = (s) => vr.querySelector(s);
const sc = $('.vr-scroll'), paper = $('.vr-paper'), tocBox = $('.vr-toc'), tocOl = $('.vr-toc ol'), mark = $('.vr-toc-mark');
const where = $('.vr-where'), sn = $('.vr-sn'), st = $('.vr-st'), sname = $('.vr-sname'), prog = $('.vr-prog i'), hint = $('.vr-hint');
let doc = null, art = null, live = null, ac = null, secs = [], links = [], cur = -2;
let fromEl = null, pushed = false, busy = false, lastFocus = null;
let revision = 0;  // Ignore a late fetch or animation after the reader has been closed or replaced.

const dress = (d) => {
  $('#vr-type').textContent = d.type;
  $('#vr-title').textContent = d.title;
  $('.vr-tag').hidden = !d.sample;
  st.textContent = pad2(d.sections.length);
  sname.textContent = 'Contents';
  tocOl.innerHTML = d.sections.map(([s, t], i) => `<li><a href="#${d.id}/${s}" data-open="${d.id}" data-sec="${s}"><span class="n mono">${pad2(i + 1)}</span><span class="t">${esc(t)}</span></a></li>`).join('');
  links = [...tocOl.querySelectorAll('a')];
};

const FAIL = `<article class="vl vl--err"><section class="vl-sec"><h3 class="vl-h">This paper did not load<span class="stop">.</span></h3>
  <p>Check your connection, then try again.</p><p><button type="button" class="vl-retry">Try again</button></p></section></article>`;
const mount = async (d, turn = revision) => {
  let html;
  try { html = await load(d.id); } catch (_) { html = FAIL; }
  if (turn !== revision || doc !== d) return false;
  paper.innerHTML = html;
  art = paper.querySelector('.vl');
  secs = [...art.querySelectorAll('.vl-sec[data-sec]')];
  ac = new AbortController();
  live = enhance(art, { root: sc, reduced, signal: ac.signal });
  art.querySelector('.vl-retry')?.addEventListener('click', async () => { teardown(); if (await mount(d)) { live.start(); spy(); } }, { signal: ac.signal });
  return true;
};
const teardown = () => {
  ac?.abort(); live?.destroy();
  ac = null; live = null; art = null; secs = [];
  paper.innerHTML = '';
};

// ---------- where you are: the contents, the bar, the address
const topOf = (el) => el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
const spy = () => {
  if (!doc || !art) return;
  const max = sc.scrollHeight - sc.clientHeight;
  prog.style.transform = `scaleX(${max > 0 ? clamp(sc.scrollTop / max, 0, 1).toFixed(4) : 0})`;
  const top = sc.getBoundingClientRect().top, line = sc.clientHeight * 0.32;
  let i = -1;
  for (let k = 0; k < secs.length; k++) { if (secs[k].getBoundingClientRect().top - top <= line) i = k; else break; }
  // the end of the paper: the last section, even when it is too short to reach the line
  if (max > 0 && sc.scrollTop >= max - 4) i = secs.length - 1;
  if (i === cur) return;
  cur = i;
  links.forEach((a, k) => { a.setAttribute('aria-current', k === i ? 'true' : 'false'); a.classList.toggle('is-read', k < i); });
  const a = links[i];
  if (a) {
    mark.style.transform = `translateY(${a.parentElement.offsetTop}px)`;
    mark.style.height = `${a.parentElement.offsetHeight}px`;
    mark.classList.add('is-on');
    const box = tocBox.querySelector('.vr-toc-in');
    if (wideQ.matches && (a.offsetTop < box.scrollTop || a.offsetTop + a.offsetHeight > box.scrollTop + box.clientHeight)) a.scrollIntoView({ block: 'nearest' });
  } else mark.classList.remove('is-on');
  sn.textContent = i < 0 ? '00' : pad2(i + 1);
  sname.textContent = i < 0 ? 'Contents' : doc.sections[i][1];
  vr.classList.toggle('is-in-doc', i >= 0);
  const h = `#${doc.id}${i >= 0 ? `/${doc.sections[i][0]}` : ''}`;
  if (location.hash !== h && !busy) history.replaceState(history.state, '', h);
};
let spyRaf = 0;
sc.addEventListener('scroll', () => { cancelAnimationFrame(spyRaf); spyRaf = requestAnimationFrame(spy); }, { passive: true });

const goSec = (sid, smooth = !reduced) => {
  closeToc();
  const i = secs.findIndex((s) => s.dataset.sec === sid);
  if (i < 0) { sc.scrollTo({ top: 0, behavior: smooth && !reduced ? 'smooth' : 'auto' }); return; }
  sc.scrollTo({ top: Math.max(0, topOf(secs[i]) - 6), behavior: smooth && !reduced ? 'smooth' : 'auto' });
  // keyboard and screen readers go with it: the section's headline takes the focus (without a jump)
  const h = secs[i].querySelector('.vl-h');
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
};
const step = (dir) => {
  const i = clamp(cur + dir, -1, secs.length - 1);
  if (i < 0) sc.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  else goSec(secs[i].dataset.sec);
};

// ---------- the contents below 1100 px: a sheet that comes up from the bar
const openToc = () => {
  if (wideQ.matches) return;
  vr.classList.add('toc-open'); where.setAttribute('aria-expanded', 'true');
  (links[Math.max(0, cur)] || links[0])?.focus({ preventScroll: true });
};
function closeToc(refocus = false) {
  if (!vr.classList.contains('toc-open')) return;
  vr.classList.remove('toc-open'); where.setAttribute('aria-expanded', 'false');
  if (refocus) where.focus({ preventScroll: true });
}
where.addEventListener('click', () => (vr.classList.contains('toc-open') ? closeToc(true) : openToc()));
$('.vr-toc-veil').addEventListener('click', () => closeToc(true));
wideQ.addEventListener('change', () => { closeToc(); if (doc) { cur = -2; spy(); } });

// ---------- open and close
const others = () => [...document.body.children].filter((n) => n !== vr && !['SCRIPT', 'STYLE'].includes(n.tagName) && !n.classList.contains('vr-fly'));
const lock = (on) => {
  others().forEach((n) => { if (on) { n.dataset.vrInert = n.inert ? '1' : ''; n.inert = true; } else if (n.dataset.vrInert !== undefined) { n.inert = n.dataset.vrInert === '1'; delete n.dataset.vrInert; } });
  R.classList.toggle('vr-lock', on);
  const l = window.__lenis; if (l) on ? l.stop() : l.start();
};
const coverOf = (id) => {
  // where the paper lies on the page right now: the card on the desk, or the lead's paper, whichever you can see
  const els = [...document.querySelectorAll(`main [data-open="${id}"] .vt-book`)];
  const vis = els.filter((b) => { const r = b.getBoundingClientRect(); return !b.closest('[inert]') && r.bottom > 0 && r.top < innerHeight && r.width > 0; });
  return vis.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0] || null;
};
const ready = (im) => new Promise((r) => {
  if (!im || (im.complete && im.naturalWidth)) { (im?.decode?.() || Promise.resolve()).catch(() => {}).then(r); return; }
  const t = setTimeout(r, 900);
  im.addEventListener('load', () => { clearTimeout(t); im.decode().catch(() => {}).then(r); }, { once: true });
  im.addEventListener('error', () => { clearTimeout(t); r(); }, { once: true });
});

// the cover flies between its place on the page and the head of the paper (FLIP, with its tilt); it is the desk's own
// cover, drawn at the size it lands at (its type is set in the cover's own units, so it is crisp all the way)
const fly = (book, rect, out) => new Promise((done) => {
  const front = book.querySelector('.vt-front'), vc = front.querySelector('.vc');
  const w0 = front.offsetWidth, h0 = front.offsetHeight;
  const br = front.getBoundingClientRect();
  const cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const tilt = (() => {
    const m = getComputedStyle(book.closest('.vs-doc, .vt-cover')).transform;
    if (!m || m === 'none') return 0;
    const [a, b] = m.slice(7, -1).split(',').map(Number);
    return Math.atan2(b, a) * 180 / Math.PI;
  })();
  const f = document.createElement('div');
  f.className = 'vr-fly'; f.setAttribute('aria-hidden', 'true');
  const c = vc.cloneNode(true);
  const im = c.querySelector('img'), im0 = vc.querySelector('img');
  if (im && im0) { im.removeAttribute('srcset'); im.removeAttribute('loading'); im.src = im0.currentSrc || im0.src; }
  f.appendChild(c);
  Object.assign(f.style, { width: `${rect.width}px`, height: `${rect.height}px` });
  document.body.appendChild(f);
  if (!out) book.classList.add('is-away');
  const s = w0 / rect.width;
  const from = `translate(${cx - w0 / 2}px, ${cy - h0 / 2}px) rotate(${tilt}deg) scale(${s})`;
  const to = `translate(${rect.left}px, ${rect.top}px)`;
  // the cover turns as it rises off the desk and lies flat in the room
  const kf = [
    { transform: `${from} perspective(1800px) rotateY(0deg)`, boxShadow: '0 4px 10px -4px rgba(0,0,0,.3)' },
    { transform: `translate(${(cx - w0 / 2) * 0.55 + rect.left * 0.45}px, ${(cy - h0 / 2) * 0.55 + rect.top * 0.45 - 30}px) rotate(${tilt * 0.4}deg) scale(${s + (1 - s) * 0.5}) perspective(1800px) rotateY(-14deg)`, offset: 0.45 },
    { transform: `${to} perspective(1800px) rotateY(0deg)`, boxShadow: '0 30px 70px -20px rgba(0,0,0,.55)' },
  ];
  const a = f.animate(out ? kf.slice().reverse() : kf, { duration: out ? 640 : 780, easing: EASE, fill: 'both' });
  a.finished.then(() => done(f), () => done(f));
});

const open = async (id, { sec = '', from = null, push = true } = {}) => {
  const d = DOCS.get(id);
  if (!d || busy) return;
  if (window.VZ?.menu?.isOpen) window.VZ.menu.close(false);
  if (doc && doc.id === id) { goSec(sec); return; }
  if (doc) { swap(d, sec); return; }
  const turn = ++revision;
  busy = true;
  doc = d; cur = -2; lastFocus = document.activeElement;
  dress(d);
  vr.hidden = false;
  lock(true);
  sc.focus({ preventScroll: true });
  if (push) { history.pushState({ vault: id }, '', `#${id}${sec ? `/${sec}` : ''}`); pushed = true; }
  vr.classList.remove('is-closing', 'is-fading', 'is-in-doc');
  vr.classList.add('is-opening');
  const book = !reduced && from && !sec ? from : null;
  fromEl = from || coverOf(id);
  if (!(await mount(d, turn))) return;
  sc.scrollTop = 0;
  if (sec) goSec(sec, false);
  const cov = art.querySelector('.vl-cover');
  if (book && cov) {
    vr.classList.add('is-flying');
    const f = await fly(book, cov.getBoundingClientRect(), false);
    if (turn !== revision) return;
    await ready(cov.querySelector('img'));
    if (turn !== revision) return;
    // the paper comes up under the landed cover (the same cover, so nothing blinks), then the flown one goes
    vr.classList.remove('is-flying');
    setTimeout(() => f.remove(), reduced ? 0 : 460);
  } else vr.classList.add('is-fading');
  live?.start();
  busy = false;
  spy();
  setTimeout(() => { if (turn === revision) vr.classList.remove('is-opening', 'is-fading'); }, 900);
  if (!sec) sc.focus({ preventScroll: true });
  if (fine && hint && !sessionStorage.getItem('vz-vault-hint2')) {
    hint.textContent = '← → move between sections · Esc closes';
    hint.classList.add('is-on'); setTimeout(() => hint.classList.remove('is-on'), 3800);
    try { sessionStorage.setItem('vz-vault-hint2', '1'); } catch (_) {}
  }
};

// a link in one paper to another: the reader turns to it (the address is replaced, so Back still closes the reader)
const swap = async (d, sec) => {
  const turn = ++revision;
  busy = true;
  closeToc();
  if (!reduced) await paper.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
  if (turn !== revision) return;
  teardown();
  paper.getAnimations().forEach((a) => a.cancel());
  doc = d; cur = -2;
  dress(d);
  history.replaceState(history.state, '', `#${d.id}${sec ? `/${sec}` : ''}`);
  if (!(await mount(d, turn))) return;
  sc.scrollTop = 0;
  if (sec) goSec(sec, false);
  if (!reduced) paper.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
  live?.start();
  fromEl = coverOf(d.id);
  busy = false;
  spy();
  if (!sec) sc.focus({ preventScroll: true });
};

// close without ceremony (the page is leaving)
const shut = (keepLock = false) => {
  revision++;
  busy = false;
  vr.hidden = true;
  vr.classList.remove('is-opening', 'is-closing', 'is-fading', 'is-flying', 'is-in-doc', 'toc-open');
  document.querySelectorAll('.vr-fly').forEach(f => f.remove());
  document.querySelectorAll('.vt-book.is-away').forEach((b) => b.classList.remove('is-away'));
  teardown();
  tocOl.innerHTML = ''; links = [];
  doc = null; fromEl = null; cur = -2;
  if (!keepLock) lock(false);
};

const close = async ({ fromHistory = false } = {}) => {
  if (!doc || vr.classList.contains('is-closing')) return;
  const interrupted = busy;
  const turn = ++revision;
  busy = true;
  const id = doc.id;
  const wasPushed = pushed; pushed = false;
  if (!fromHistory) {
    if (wasPushed) history.back();
    else history.replaceState(history.state, '', location.pathname + location.search);
  }
  closeToc();
  lock(false);
  // the paper goes back to its place on the desk if you can see it from here; otherwise the room simply lightens. If you
  // have read on past the cover, the paper closes up into its cover at the top of the room first
  const book = reduced ? null : (fromEl && document.contains(fromEl) ? fromEl : coverOf(id));
  const vis = book && (() => { const r = book.getBoundingClientRect(); return !book.closest('[inert]') && r.bottom > 0 && r.top < innerHeight && r.width > 0; })();
  vr.classList.add('is-closing');
  // A tap on Close or browser Back can arrive before the cover lands.
  // Reverse the running flight from its current position, without jumping to the end first.
  const flight = vr.classList.contains('is-flying') && document.querySelector('.vr-fly')?.getAnimations()[0];
  if (flight) {
    flight.reverse();
    await flight.finished.catch(() => {});
  } else if (vis && art && !interrupted) {
    document.querySelectorAll('.vr-fly').forEach(f => f.remove());
    const cov = art.querySelector('.vl-cover'), sr = sc.getBoundingClientRect();
    let rect = cov?.getBoundingClientRect();
    if (!rect || rect.bottom < sr.top + 60) {
      const pr = paper.getBoundingClientRect();
      rect = { left: pr.left, top: sr.top + 18, width: pr.width, height: pr.width * 297 / 210 };
    }
    cov?.classList.add('is-hold');
    const f = await fly(book, rect, true);
    book.classList.remove('is-away');
    await f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).finished.catch(() => {});
    f.remove();
  } else await wait(reduced ? 200 : 380);
  if (turn !== revision) return;
  shut(true);
  // focus goes back where it was, unless that was the cover itself (a mouse target, hidden from the keyboard): then the paper's title
  const ok = lastFocus && document.contains(lastFocus) && lastFocus !== document.body && !lastFocus.closest('[aria-hidden="true"]');
  const back = ok ? lastFocus : document.querySelector(`.vt-title [data-open="${id}"]`);
  back?.focus({ preventScroll: true });
};

// ---------- the controls
$('.vr-x').addEventListener('click', () => close());
vr.addEventListener('keydown', (e) => {
  if (!doc) return;
  const k = e.key;
  if (k === 'Escape') { e.preventDefault(); if (vr.classList.contains('toc-open')) closeToc(true); else close(); return; }
  if (k === 'Tab') {
    const f = [...vr.querySelectorAll('a[href], button:not([disabled]):not([hidden]), input, [tabindex="0"], [contenteditable]:not([contenteditable="false"])')]
      .filter((n) => n.offsetParent !== null && !n.closest('[hidden], .is-shut .vl-cl-body') && getComputedStyle(n).visibility !== 'hidden');
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1)?.focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0]?.focus(); }
    return;
  }
  if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
  if (e.target.closest('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"], [role="slider"], .vr-toc')) return;
  if (k === 'ArrowRight') { e.preventDefault(); step(1); }
  else if (k === 'ArrowLeft') { e.preventDefault(); step(-1); }
});
addEventListener('resize', () => { if (doc) { cancelAnimationFrame(spyRaf); spyRaf = requestAnimationFrame(() => { cur = -2; spy(); }); } });

// ---------- links: any [data-open], and the address (#id, #id/section, or the old #id/page)
const parse = (h) => {
  const m = /^#([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(decodeURIComponent(h || ''));
  if (!m || !DOCS.has(m[1])) return null;
  const ss = DOCS.get(m[1]).sections;
  let sec = m[2] || '';
  if (/^\d+$/.test(sec)) { const n = +sec; sec = n <= 1 ? '' : (ss[Math.min(ss.length, n - 1) - 1]?.[0] || ''); }   // page 1 was the cover
  else if (sec && !ss.some(([s]) => s === sec)) sec = '';
  return { id: m[1], sec };
};
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (e.detail && performance.now()<suppressUntil && stack.contains(e.target)) {e.preventDefault();return;}
  const a = e.target.closest('[data-open]'); if (!a) return;
  e.preventDefault();
  const id = a.dataset.open;
  const book = a.querySelector('.vt-book') || coverOf(id);
  open(id, { sec: a.dataset.sec || '', from: book });
}, true);
addEventListener('popstate', () => {
  const t = parse(location.hash);
  if (!t) { if (doc) close({ fromHistory: true }); return; }
  if (!doc) { pushed = false; open(t.id, { sec: t.sec, from: coverOf(t.id), push: false }); }
  else if (doc.id !== t.id) { pushed = false; swap(DOCS.get(t.id), t.sec); }
  else goSec(t.sec);
});
// links from elsewhere on this page (the menu, the footer) to vault.html#<id>
addEventListener('hashchange', () => {
  const t = parse(location.hash);
  if (!t) return;
  if (!doc) { pushed = false; open(t.id, { sec: t.sec, from: coverOf(t.id), push: false }); }
  else if (doc.id !== t.id) swap(DOCS.get(t.id), t.sec);
});
// arriving with a paper's link: open it once the page is up
const first = parse(location.hash);
if (first) {
  load(first.id).catch(() => {});
  const go = () => open(first.id, { sec: first.sec, push: false });
  if (document.readyState === 'complete') requestAnimationFrame(go); else addEventListener('load', () => requestAnimationFrame(go), { once: true });
}
addEventListener('pagehide', () => { if (doc) shut(); });
