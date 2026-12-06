/* VIBEZ · Paper Studio · the Vault (vault.html): the papers on the desk, and the reader they open into.

   The lead: the first three papers are dealt onto the rose paper one by one, then the pin drops on top (it hops and
   turns when you point at it). The desk: pointing at a paper lifts it and opens its cover a little on the page under
   it (css); a click opens it. The reader: the cover leaves its place on the desk and flies into the room, which dims to
   the film's night; the pages follow at 2x. Desktops scroll down the pages, zoom (buttons, + and -, ctrl/cmd + wheel,
   a trackpad's pinch) and drag to pan when zoomed; phones swipe from page to page, pinch or double-tap to zoom and pan.
   Each paper has its own link: vault.html#<id> opens it, vault.html#<id>/<page> opens it at that page; Back closes it.
   The papers' data (written by tools/vault/build.py from docs/manifest.toml) is the JSON in #vault-data. */

const DATA = JSON.parse(document.getElementById('vault-data')?.textContent || '{"docs":[]}');
const DOCS = new Map(DATA.docs.map((d) => [d.id, d]));
const R = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const phoneQ = matchMedia('(max-width: 760px)');
const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const img = (d, tier, i) => `${d.base}${tier}-${pad2(i + 1)}.webp?v=${d.v}`;
const EASE = 'cubic-bezier(.32, 0, .14, 1)';

// ---------------------------------------------------------------------------------------------------- the lead
const still = document.querySelector('.vt-still');
if (still) {
  if (reduced || !('IntersectionObserver' in window)) still.classList.add('is-still');
  else {
    const go = () => { still.classList.add('is-dealt'); setTimeout(() => still.classList.add('is-still'), 2200); };
    // the top paper's cover first, so they land as images, not as empty paper
    const top = still.querySelector('.vs-0 .vt-p1');
    const ready = top && !top.complete ? new Promise((r) => { top.addEventListener('load', r, { once: true }); top.addEventListener('error', r, { once: true }); setTimeout(r, 1500); }) : Promise.resolve();
    ready.then(() => requestAnimationFrame(go));
  }
  // the pin: point at it (or tap it) and it hops and turns once, as on the shop's roof in the film
  const pin = still.querySelector('.vs-pin'), pim = still.querySelector('.vs-pin-im');
  let spinning = false;
  const spin = () => {
    if (spinning || reduced) return; spinning = true;
    pin.classList.remove('is-boop'); void pin.offsetWidth; pin.classList.add('is-boop');
    let f = 0;
    const step = () => {
      f++; const k = f % 12;
      pim.style.backgroundPosition = `${(k % 6) * 20}% ${Math.floor(k / 6) * 100}%`;
      if (f < 12) setTimeout(step, 42); else { spinning = false; pim.style.backgroundPosition = ''; }
    };
    setTimeout(step, 60);
  };
  pin?.addEventListener('pointerenter', spin);
  pin?.addEventListener('click', spin);
}

// ---------------------------------------------------------------------------------------------------- the desk
// the whole card answers the pointer (cover, title and buttons together)
if (fine) {
  document.querySelectorAll('.vt-doc').forEach((li) => {
    li.addEventListener('pointerenter', () => li.classList.add('is-hover'));
    li.addEventListener('pointerleave', () => li.classList.remove('is-hover'));
  });
}

// ---------------------------------------------------------------------------------------------------- the reader
const vr = document.getElementById('vr');
// the page's smooth scroll (Lenis) is stopped while the reader is open, and a stopped Lenis swallows every wheel event:
// the reader's own scroll would not move (6 Dec). Wheels and touches inside the reader are left to the browser.
vr?.setAttribute('data-lenis-prevent', '');
const sc = vr.querySelector('.vr-scroll');
const pagesEl = vr.querySelector('.vr-pages');
const rail = vr.querySelector('.vr-rail ol');
const $ = (s) => vr.querySelector(s);
const pgOut = $('#vr-pg'), nOut = $('#vr-n'), zv = $('.vr-zv'), dl = $('.vr-dl'), hint = $('.vr-hint');
const prevB = $('.vr-prev'), nextB = $('.vr-next');
let doc = null, cur = 0, zoom = 1, pages = [], thumbs = [], fromEl = null, pushed = false, busy = false, lastFocus = null;
let mode = 'v';          // 'v': desktops, one column to scroll; 'h': phones, a page per screen to swipe
let pz = { s: 1, x: 0, y: 0 };   // phones: the zoom of the current page (scale and pan)
const Z_STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3];
const Z_MIN = 0.5, Z_MAX = 3;

const tiers = Object.entries(DATA.tiers || { m: 1000, l: 1800 }).filter(([t]) => t !== 't').sort((a, b) => a[1] - b[1]);
const tierFor = (cssW) => {
  const need = cssW * Math.min(3, devicePixelRatio || 1) * 0.92;
  return (tiers.find(([, w]) => w >= need) || tiers.at(-1))[0];
};

// which images to fetch: the pages near the one you are on, at the size they are shown
const want = (i) => Math.abs(i - cur) <= (mode === 'h' ? 1 : 2) || pages[i]?.dataset.seen;
const feed = () => {
  if (!doc) return;
  pages.forEach((p, i) => {
    if (!want(i)) return;
    const im = p.querySelector('img');
    const w = p.querySelector('.vr-sheet').getBoundingClientRect().width * (mode === 'h' && i === cur ? pz.s : 1);
    const src = img(doc, tierFor(w || 600), i);
    if (im.dataset.src === src) return;
    // never go down a size once a bigger one is in
    const had = tiers.findIndex(([t]) => im.dataset.tier === t), now = tiers.findIndex(([t]) => src.includes(`/${t}-`));
    if (had >= now && im.classList.contains('is-in')) return;
    const next = new Image(); next.decoding = 'async'; next.src = src;
    im.dataset.src = src;
    next.decode().catch(() => {}).then(() => {
      if (im.dataset.src !== src) return;
      im.src = src; im.dataset.tier = tiers[now][0]; im.classList.add('is-in');
    });
  });
};

const build = (d) => {
  pagesEl.innerHTML = d.pages.map((r, i) => `<figure class="vr-page" data-p="${i}" style="--r:${r}"><div class="vr-sheet"><img alt="Page ${i + 1} of ${d.pages.length}, ${d.title.replace(/"/g, '&quot;')}" draggable="false"></div></figure>`).join('');
  rail.innerHTML = d.pages.map((r, i) => `<li><button type="button" data-p="${i}" aria-label="Page ${i + 1}"><img src="${img(d, 't', i)}" alt="" width="200" height="${Math.round(200 * r)}" loading="lazy" decoding="async"><span>${pad2(i + 1)}</span></button></li>`).join('');
  pages = [...pagesEl.children]; thumbs = [...rail.querySelectorAll('button')];
  $('#vr-type').textContent = d.type;
  $('#vr-title').textContent = d.title;
  $('.vr-tag').hidden = !d.sample;
  nOut.textContent = d.pages.length;
  dl.href = d.pdf; dl.setAttribute('download', d.pdf.split('/').pop());
  dl.setAttribute('aria-label', `Download the ${d.title} (PDF, ${d.size})`);
  $('.vr-dl-z').textContent = `PDF · ${d.size}`;
};

// ---------- layout
const fitW = () => {
  const w = sc.clientWidth - 80;
  return Math.max(240, Math.min(880, w));
};
const layout = () => {
  mode = phoneQ.matches ? 'h' : 'v';
  vr.dataset.mode = mode;
  if (mode === 'v') pagesEl.style.setProperty('--pw', `${Math.round(fitW() * zoom)}px`);
  else { pagesEl.style.removeProperty('--pw'); sc.style.setProperty('--ph', `${sc.clientHeight}px`); pagesEl.style.setProperty('--ph', `${sc.clientHeight}px`); }
  vr.classList.toggle('is-zoomed', mode === 'v' ? fitW() * zoom > sc.clientWidth - 40 : pz.s > 1.01);
  zv.textContent = `${Math.round(zoom * 100)}%`;
  $('[data-z="-1"]').disabled = zoom <= Z_MIN + 0.001;
  $('[data-z="1"]').disabled = zoom >= Z_MAX - 0.001;
};

// ---------- where you are
const setCur = (i, { quiet = false } = {}) => {
  i = clamp(i, 0, pages.length - 1);
  if (i !== cur && mode === 'h') resetPinch(false);
  cur = i;
  pgOut.textContent = i + 1;
  thumbs.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
  const t = thumbs[i];
  if (t) {
    const rr = rail.parentElement.getBoundingClientRect(), tr = t.getBoundingClientRect();
    if (tr.top < rr.top || tr.bottom > rr.bottom || tr.left < rr.left || tr.right > rr.right) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }
  prevB.disabled = i === 0; nextB.disabled = i === pages.length - 1;
  pages[i].dataset.seen = '1';
  feed();
  if (!quiet && doc) {
    const h = `#${doc.id}${i ? `/${i + 1}` : ''}`;
    if (location.hash !== h) history.replaceState(history.state, '', h);
  }
};
const curFromScroll = () => {
  if (!pages.length) return 0;
  if (mode === 'h') return Math.round(sc.scrollLeft / sc.clientWidth);
  const mid = sc.getBoundingClientRect().top + sc.clientHeight * 0.4;
  let best = 0;
  pages.forEach((p, i) => { if (p.getBoundingClientRect().top <= mid) best = i; });
  return best;
};
let scT = 0;
sc.addEventListener('scroll', () => {
  if (!doc || busy) return;
  cancelAnimationFrame(scT);
  scT = requestAnimationFrame(() => { const i = curFromScroll(); if (i !== cur) setCur(i); else feed(); });
}, { passive: true });

const goTo = (i, smooth = !reduced) => {
  i = clamp(i, 0, pages.length - 1);
  const behavior = smooth ? 'smooth' : 'auto';
  if (mode === 'h') sc.scrollTo({ left: i * sc.clientWidth, behavior });
  else sc.scrollTo({ top: pages[i].offsetTop - 28, behavior });
  setCur(i);
};

// ---------- zoom (desktops: the column's width, kept under the pointer)
const zoomTo = (z, px = sc.clientWidth / 2, py = sc.clientHeight / 2) => {
  z = clamp(z, Z_MIN, Z_MAX);
  if (Math.abs(z - zoom) < 0.001 || mode !== 'v') return;
  const sr = sc.getBoundingClientRect();
  const ax = sr.left + px, ay = sr.top + py;
  let pg = pages[cur];
  for (const p of pages) { const r = p.getBoundingClientRect(); if (ay >= r.top && ay <= r.bottom) { pg = p; break; } }
  const r0 = pg.getBoundingClientRect();
  const fx = (ax - r0.left) / r0.width, fy = (ay - r0.top) / r0.height;
  zoom = z; layout();
  const r1 = pg.getBoundingClientRect();
  sc.scrollLeft += r1.left + fx * r1.width - ax;
  sc.scrollTop += r1.top + fy * r1.height - ay;
  feed();
};
const zoomStep = (dir) => {
  if (mode === 'h') { pinchTo(dir > 0 ? Math.min(4, pz.s * 1.6) : 1); return; }
  if (!dir) { zoomTo(1); return; }
  const next = dir > 0 ? Z_STEPS.find((s) => s > zoom + 0.01) : [...Z_STEPS].reverse().find((s) => s < zoom - 0.01);
  if (next) zoomTo(next);
};
vr.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => zoomStep(+b.dataset.z)));
// ctrl / cmd + wheel, and a trackpad's pinch (which arrives as ctrl + wheel): zoom, not the browser's
sc.addEventListener('wheel', (e) => {
  if (!(e.ctrlKey || e.metaKey) || mode !== 'v') return;
  e.preventDefault();
  const sr = sc.getBoundingClientRect();
  zoomTo(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0035)), e.clientX - sr.left, e.clientY - sr.top);
}, { passive: false });
// drag to pan, when the page is wider than the window (mouse only: touch scrolls by itself)
{
  let drag = null;
  sc.addEventListener('pointerdown', (e) => {
    if (mode !== 'v' || e.pointerType !== 'mouse' || e.button || !vr.classList.contains('is-zoomed')) return;
    drag = { x: e.clientX, y: e.clientY, l: sc.scrollLeft, t: sc.scrollTop, id: e.pointerId };
    sc.setPointerCapture(e.pointerId); vr.classList.add('is-grab');
  });
  sc.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) { sc.scrollLeft = drag.l - (e.clientX - drag.x); sc.scrollTop = drag.t - (e.clientY - drag.y); } });
  const end = () => { drag = null; vr.classList.remove('is-grab'); };
  sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
}

// ---------- phones: pinch, double-tap and pan the page you are on
const sheetOf = (i) => pages[i]?.querySelector('.vr-sheet');
const applyPinch = (anim = false) => {
  const s = sheetOf(cur); if (!s) return;
  s.style.transition = anim && !reduced ? 'transform .34s cubic-bezier(.2,.8,.2,1)' : 'none';
  s.style.transform = pz.s > 1.001 ? `translate3d(${pz.x}px, ${pz.y}px, 0) scale(${pz.s})` : '';
  vr.classList.toggle('is-zoomed', pz.s > 1.01);
};
// keep the zoomed page covering its slot: no empty paper-less gaps while you pan
const boundPinch = () => {
  const s = sheetOf(cur); if (!s) return;
  const w = s.offsetWidth, h = s.offsetHeight, W = w * pz.s, H = h * pz.s;
  const slot = pages[cur].getBoundingClientRect();
  const ox = s.offsetLeft, oy = s.offsetTop;   // the sheet's place in its slot, unzoomed
  const minX = Math.min(0, slot.width - ox - W), maxX = Math.max(0, -ox);
  const minY = Math.min(0, slot.height - oy - H), maxY = Math.max(0, -oy);
  if (W <= slot.width) pz.x = (w - W) / 2; else pz.x = clamp(pz.x, minX, maxX);
  if (H <= slot.height) pz.y = (h - H) / 2; else pz.y = clamp(pz.y, minY, maxY);
};
const pinchTo = (s, cx, cy) => {
  const sh = sheetOf(cur); if (!sh) return;
  const r = sh.getBoundingClientRect();
  if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
  // the point under (cx, cy) stays put
  const ux = (cx - r.left) / pz.s, uy = (cy - r.top) / pz.s;
  const ns = clamp(s, 1, 4);
  pz.x += (cx - r.left) - ux * ns; pz.y += (cy - r.top) - uy * ns; pz.s = ns;
  if (ns <= 1.001) pz = { s: 1, x: 0, y: 0 };
  boundPinch(); applyPinch(true); feed();
};
function resetPinch(anim = true) {
  if (pz.s === 1) return;
  pz = { s: 1, x: 0, y: 0 }; applyPinch(anim);
}
{
  let t0 = null, tap = null, lastTap = null;
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  sc.addEventListener('touchstart', (e) => {
    if (mode !== 'h') return;
    const r = sheetOf(cur)?.getBoundingClientRect();
    if (e.touches.length === 2) {
      tap = null;
      const [a, b] = e.touches;
      t0 = { pinch: true, d: dist(a, b), s: pz.s, x: pz.x, y: pz.y, cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2, r };
    } else if (e.touches.length === 1) {
      const a = e.touches[0];
      tap = { x: a.clientX, y: a.clientY, t: Date.now() };
      t0 = pz.s > 1.01 ? { pan: true, x0: a.clientX, y0: a.clientY, x: pz.x, y: pz.y } : null;
    }
  }, { passive: true });
  sc.addEventListener('touchmove', (e) => {
    if (mode !== 'h') return;
    if (tap && e.touches.length === 1 && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap = null;
    if (!t0) return;
    if (t0.pinch && e.touches.length === 2) {
      e.preventDefault();
      const [a, b] = e.touches;
      const ns = clamp(t0.s * dist(a, b) / t0.d, 0.85, 4.5);
      const cx = (a.clientX + b.clientX) / 2, cy = (a.clientY + b.clientY) / 2;
      // scale about the starting midpoint, and follow the fingers as they move
      const ux = (t0.cx - t0.r.left) / t0.s, uy = (t0.cy - t0.r.top) / t0.s;
      pz.s = ns;
      pz.x = t0.x + (t0.cx - t0.r.left) - ux * ns + (cx - t0.cx);
      pz.y = t0.y + (t0.cy - t0.r.top) - uy * ns + (cy - t0.cy);
      applyPinch(false);
    } else if (t0.pan && e.touches.length === 1) {
      e.preventDefault();
      const a = e.touches[0];
      pz.x = t0.x + a.clientX - t0.x0; pz.y = t0.y + a.clientY - t0.y0;
      boundPinch(); applyPinch(false);
    }
  }, { passive: false });
  sc.addEventListener('touchend', (e) => {
    if (mode !== 'h') return;
    if (t0?.pinch && e.touches.length < 2) {
      if (pz.s < 1.05) pz = { s: 1, x: 0, y: 0 };
      else if (pz.s > 4) pz.s = 4;
      boundPinch(); applyPinch(true); feed();
      t0 = null; tap = null; return;
    }
    // a tap (a touch that did not travel); two of them close together zoom in on that spot, or back out
    if (tap && !e.touches.length && Date.now() - tap.t < 280) {
      const t = tap;
      if (lastTap && t.t - lastTap.t < 320 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 30) {
        lastTap = null;
        if (pz.s > 1.01) resetPinch(true); else pinchTo(2.5, t.x, t.y);
        feed();
      } else lastTap = t;
    }
    tap = null; t0 = null;
  });
}

// ---------- open and close
const others = () => [...document.body.children].filter((n) => n !== vr && !['SCRIPT', 'STYLE'].includes(n.tagName) && !n.classList.contains('vr-fly'));
const lock = (on) => {
  others().forEach((n) => { if (on) { n.dataset.vrInert = n.inert ? '1' : ''; n.inert = true; } else if (n.dataset.vrInert !== undefined) { n.inert = n.dataset.vrInert === '1'; delete n.dataset.vrInert; } });
  R.classList.toggle('vr-lock', on);
  const l = window.__lenis; if (l) on ? l.stop() : l.start();
};
const coverOf = (id) => {
  // where the paper lies on the page right now: the card on the desk, or the lead's paper, whichever you can see
  const els = [...document.querySelectorAll(`[data-open="${id}"] .vt-book`)];
  const vis = els.filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; });
  return vis.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0] || null;
};
// the cover flies between its place on the page and the reader's page (FLIP, with its tilt)
const fly = (book, pageEl, out) => new Promise((done) => {
  const front = book.querySelector('.vt-front'), im = front.querySelector('img');
  const target = pageEl.querySelector('.vr-sheet').getBoundingClientRect();
  const w0 = front.offsetWidth, h0 = front.offsetHeight;
  const br = front.getBoundingClientRect();
  const cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const tilt = (() => { const m = getComputedStyle(book.closest('.vs-doc, .vt-cover')).transform; if (!m || m === 'none') return 0; const [a, b] = m.slice(7, -1).split(',').map(Number); return Math.atan2(b, a) * 180 / Math.PI; })();
  const f = document.createElement('div'); f.className = 'vr-fly'; f.setAttribute('aria-hidden', 'true');
  const src = (!out || cur === 0) ? (pageEl.querySelector('img.is-in')?.src || im.currentSrc || im.src) : pageEl.querySelector('img')?.src || im.currentSrc;
  f.innerHTML = `<img src="${src}" alt="">`;
  Object.assign(f.style, { width: `${target.width}px`, height: `${target.height}px`, transform: `translate(${target.left}px, ${target.top}px)` });
  document.body.appendChild(f);
  const s = w0 / target.width;
  const from = `translate(${cx - (w0 / 2)}px, ${cy - (h0 / 2)}px) rotate(${tilt}deg) scale(${s})`;
  const to = `translate(${target.left}px, ${target.top}px)`;
  // the cover turns open as it rises off the desk and lies flat in the reader
  const kf = [
    { transform: from + ' perspective(1800px) rotateY(0deg)', boxShadow: '0 4px 10px -4px rgba(0,0,0,.3)', borderRadius: '3px' },
    { transform: `translate(${(cx - w0 / 2) * 0.55 + target.left * 0.45}px, ${(cy - h0 / 2) * 0.55 + target.top * 0.45 - 30}px) rotate(${tilt * 0.4}deg) scale(${s + (1 - s) * 0.5}) perspective(1800px) rotateY(-14deg)`, offset: 0.45 },
    { transform: to + ' perspective(1800px) rotateY(0deg)', boxShadow: '0 30px 70px -20px rgba(0,0,0,.55)', borderRadius: '2px' },
  ];
  const a = f.animate(out ? kf.slice().reverse() : kf, { duration: out ? 620 : 760, easing: EASE, fill: 'both' });
  a.finished.then(() => done(f), () => done(f));
});

const open = async (id, { page = 0, from = null, push = true } = {}) => {
  const d = DOCS.get(id); if (!d || busy) return;
  if (window.VZ?.menu?.isOpen) window.VZ.menu.close(false);
  if (doc && doc.id === id) { goTo(page); return; }
  if (doc) shut(true);
  busy = true;
  doc = d; cur = page; zoom = 1; pz = { s: 1, x: 0, y: 0 };
  lastFocus = document.activeElement;
  build(d);
  vr.hidden = false;
  lock(true);
  layout();
  if (push) { history.pushState({ vault: id }, '', `#${id}${page ? `/${page + 1}` : ''}`); pushed = true; }
  // the page to land on, in place, before anything moves
  if (mode === 'h') sc.scrollLeft = page * sc.clientWidth; else sc.scrollTop = page ? pages[page].offsetTop - 28 : 0;
  setCur(page, { quiet: true });
  const book = !reduced && from ? from : null;
  vr.classList.remove('is-closing', 'is-fading');
  vr.classList.add('is-opening');
  if (book && page === 0) {
    fromEl = book;
    const pg = pages[0]; pg.classList.add('is-hold');
    book.classList.add('is-away');
    const f = await fly(book, pg, false);
    const im = pg.querySelector('img');
    // hold the flown cover until the page itself is drawn under it, so nothing blinks
    await new Promise((r) => { if (im.classList.contains('is-in')) r(); else { const t = setTimeout(r, 900); new MutationObserver((m, o) => { if (im.classList.contains('is-in')) { o.disconnect(); clearTimeout(t); r(); } }).observe(im, { attributes: true, attributeFilter: ['class'] }); } });
    pg.classList.remove('is-hold');
    f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'both' }).finished.then(() => f.remove());
  } else {
    fromEl = from;
    vr.classList.add('is-fading');
  }
  setTimeout(() => vr.classList.remove('is-opening', 'is-fading'), 900);
  busy = false;
  sc.focus({ preventScroll: true });
  if (!sessionStorage.getItem('vz-vault-hint')) {
    hint.textContent = mode === 'h' ? '' : 'Arrow keys turn the pages · + and − zoom · Esc closes';
    if (hint.textContent) { hint.classList.add('is-on'); setTimeout(() => hint.classList.remove('is-on'), 3600); }
    try { sessionStorage.setItem('vz-vault-hint', '1'); } catch (_) {}
  }
};

// close without ceremony (another paper replaces it, or the page is leaving)
const shut = (keepLock = false) => {
  vr.hidden = true; vr.classList.remove('is-opening', 'is-closing', 'is-fading', 'is-zoomed');
  document.querySelectorAll('.vt-book.is-away').forEach((b) => b.classList.remove('is-away'));
  pagesEl.innerHTML = ''; rail.innerHTML = ''; pages = []; thumbs = [];
  doc = null; fromEl = null;
  if (!keepLock) lock(false);
};

const close = async ({ fromHistory = false } = {}) => {
  if (!doc || busy) return;
  busy = true;
  const id = doc.id;
  const wasPushed = pushed; pushed = false;
  if (!fromHistory) {
    if (wasPushed) history.back();
    else history.replaceState(history.state, '', location.pathname + location.search);
  }
  // the paper goes back to its place on the desk if you can see it from here; otherwise the room simply lightens
  lock(false);
  const book = !reduced && (fromEl && document.contains(fromEl) ? fromEl : null);
  const visible = book && (() => { const r = book.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })();
  vr.classList.add('is-closing');
  if (visible && pages[cur]) {
    const pg = pages[cur];
    const f = await fly(book, pg, true);
    book.classList.remove('is-away');
    await f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).finished.catch(() => {});
    f.remove();
  } else await new Promise((r) => setTimeout(r, reduced ? 200 : 380));
  busy = false;
  shut();
  // focus goes back where it was, unless that was the cover itself (a mouse target, hidden from the keyboard): then the paper's title
  const ok = lastFocus && document.contains(lastFocus) && lastFocus !== document.body && !lastFocus.closest('[aria-hidden="true"]');
  const back = ok ? lastFocus : document.querySelector(`.vt-title [data-open="${id}"]`);
  back?.focus({ preventScroll: true });
};

// ---------- the controls
vr.querySelector('.vr-x').addEventListener('click', () => close());
prevB.addEventListener('click', () => goTo(cur - 1));
nextB.addEventListener('click', () => goTo(cur + 1));
rail.addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) goTo(+b.dataset.p); });
vr.addEventListener('keydown', (e) => {
  if (!doc) return;
  const k = e.key;
  if (k === 'Escape') { e.preventDefault(); if (mode === 'h' && pz.s > 1.01) resetPinch(true); else close(); return; }
  if (k === 'Tab') {
    const f = [...vr.querySelectorAll('a[href], button:not([disabled]):not([tabindex="-1"]), [tabindex="0"]')].filter((n) => n.offsetParent !== null);
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    return;
  }
  if (e.target.closest('.vr-rail') && (k === 'Enter' || k === ' ')) return;
  const vert = mode === 'v';
  if (k === 'ArrowRight' || k === 'PageDown' || (!vert && k === 'ArrowDown')) { e.preventDefault(); goTo(cur + 1); }
  else if (k === 'ArrowLeft' || k === 'PageUp' || (!vert && k === 'ArrowUp')) { e.preventDefault(); goTo(cur - 1); }
  else if (k === 'Home') { e.preventDefault(); goTo(0); }
  else if (k === 'End') { e.preventDefault(); goTo(pages.length - 1); }
  else if (k === '+' || k === '=') { e.preventDefault(); zoomStep(1); }
  else if (k === '-' || k === '_') { e.preventDefault(); zoomStep(-1); }
  else if (k === '0') { e.preventDefault(); zoomStep(0); }
  else if (vert && (k === 'ArrowDown' || k === 'ArrowUp') && e.target !== sc) { e.preventDefault(); sc.scrollBy({ top: k === 'ArrowDown' ? 90 : -90 }); }
});
// ctrl/cmd + plus or minus zoom the paper, not the page, while it is open
addEventListener('keydown', (e) => {
  if (!doc || !(e.ctrlKey || e.metaKey)) return;
  if (['+', '=', '-', '_', '0'].includes(e.key)) { e.preventDefault(); zoomStep(e.key === '0' ? 0 : (e.key === '-' || e.key === '_') ? -1 : 1); }
});
let rz = 0;
addEventListener('resize', () => {
  if (!doc) return;
  cancelAnimationFrame(rz);
  rz = requestAnimationFrame(() => { const i = cur; resetPinch(false); layout(); goTo(i, false); });
});
phoneQ.addEventListener('change', () => { if (doc) { const i = cur; zoom = 1; layout(); goTo(i, false); } });

// ---------- links: any [data-open], and the address (#id or #id/page)
const parse = (h) => {
  const m = /^#([a-z0-9-]+)(?:\/(\d+))?$/.exec(decodeURIComponent(h || ''));
  return m && DOCS.has(m[1]) ? { id: m[1], page: Math.max(0, (+m[2] || 1) - 1) } : null;
};
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('[data-open]'); if (!a) return;
  e.preventDefault();
  const id = a.dataset.open;
  const book = a.querySelector('.vt-book') || coverOf(id);
  open(id, { from: book });
}, true);
addEventListener('popstate', () => {
  const t = parse(location.hash);
  if (!t) { if (doc && !busy) close({ fromHistory: true }); return; }
  if (!doc) { pushed = false; open(t.id, { page: t.page, from: coverOf(t.id), push: false }); }
  else if (doc.id !== t.id) { shut(true); pushed = false; open(t.id, { page: t.page, push: false }); }
  else goTo(t.page);
});
// links from elsewhere on this page (the menu, the footer) to vault.html#<id>
addEventListener('hashchange', () => {
  const t = parse(location.hash);
  if (t && (!doc || doc.id !== t.id)) { if (doc) shut(true); pushed = false; open(t.id, { page: t.page, from: coverOf(t.id), push: false }); }
});
// arriving with a paper's link: open it once the page is up
const first = parse(location.hash);
if (first) {
  const go = () => open(first.id, { page: first.page, push: false });
  if (document.readyState === 'complete') requestAnimationFrame(go); else addEventListener('load', () => requestAnimationFrame(go), { once: true });
}
addEventListener('pagehide', () => { if (doc) shut(); });
