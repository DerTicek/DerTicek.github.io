// VIBEZ · Paper Studio · the site's shell: the masthead (pinned on the way back up, on the page's own paper), the phone
// menu (a sheet that opens out of its button through a round window), page transitions (the leaving half: the pin's dot
// drops where you clicked, or hops along the nav, and the next page opens out of it; the arriving half is inline in the
// header partial), film frames that play only on screen, reveal motion, smooth scroll, the footer, the help mascot.
//
// Every page loads it as a module, before its own scripts: <script type="module" src="js/site.js"></script>.
// It needs nothing from the page; GSAP and SplitText are loaded from assets/vendor if the page has not loaded them.
// window.VZ (see the end) is what a page can use. ?embed: no transitions, no smooth scroll, no mascot.
// Reduced motion: no transitions beyond a short fade (the browser's), nothing rises or lands, videos show posters
// until they are on screen, then play (they are the content).

import './edge-tint.js';   // Safari's bars (status bar, address bar) take the colour of the page's edges
import { PHONE } from './phone-gate.js';
import './film-pace.js';   // Chrome draws a page with two 30 fps films at 30 fps: the films' speed is set so that it does not

const Q = new URLSearchParams(location.search);
const R = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const embed = Q.has('embed');
const fine = matchMedia('(pointer: fine)').matches;
const VENDOR = new URL('../assets/vendor/', import.meta.url).href;
const FILM = 'assets/film/';
R.classList.add('js');

const loadScript = (src) => new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
});
let gsapP = null;
const needGsap = () => gsapP || (gsapP = (async () => {
  if (!window.gsap) await loadScript(VENDOR + 'gsap.min.js');
  if (!window.SplitText) await loadScript(VENDOR + 'SplitText.min.js');
  window.gsap.registerPlugin(window.SplitText);
  return window.gsap;
})());
const springEase = (zeta = 0.5, n = 36) => {   // a spring as a CSS easing (prints settle with it)
  if (!CSS.supports?.('animation-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.2, 1.35, .35, 1)';
  const w = 11, wd = w * Math.sqrt(1 - zeta * zeta), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(+(1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t))).toFixed(4)); }
  pts[n] = 1; return `linear(${pts.join(', ')})`;
};
const SPRING = springEase(0.42);
const ease = { out: 'cubic-bezier(.2, .8, .2, 1)', io: 'cubic-bezier(.65, 0, .35, 1)', expo: 'cubic-bezier(.16, 1, .3, 1)' };

// ------------------------------------------------------------------------------------------------ the mint full stop
// a line may break before an inline-block: keep the stop with its last word
document.querySelectorAll('.stop').forEach((stop) => {
  if (stop.parentElement?.dataset.keep) return;
  const prev = stop.previousSibling;
  if (!prev || prev.nodeType !== 3) return;
  const m = prev.textContent.match(/(\S+)$/);
  if (!m) return;
  prev.textContent = prev.textContent.slice(0, -m[1].length);
  const keep = document.createElement('span');
  keep.style.whiteSpace = 'nowrap'; keep.dataset.keep = '1';
  stop.before(keep); keep.append(m[1], stop);
});

// ------------------------------------------------------------------------------------------------ smooth scroll
let lenis = window.__lenis || null;
if (!lenis && !reduced && !embed && fine && window.Lenis !== undefined && document.body.dataset.smooth !== 'off') makeLenis();
function ownScroll(n) {
  return n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY);
}
window.__ownScroll = ownScroll;
async function makeLenis() {
  // prevent: a box with its own scroll (the help panel's answers and chat, any list that scrolls) keeps the wheel; a
  // running Lenis would otherwise take it for the page (6 Dec: the help panel would not scroll once a FAQ was open)
  lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 0.95, prevent: ownScroll });
  window.__lenis = lenis;
  lenis.on('scroll', () => window.ScrollTrigger?.update());
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
// (a page that does not load Lenis itself still gets it)
if (!lenis && !window.Lenis && !reduced && !embed && fine && document.body.dataset.smooth !== 'off') {
  loadScript(VENDOR + 'lenis.min.js').then(() => { if (!window.__lenis) makeLenis(); }).catch(() => {});
}
const scrollToEl = (target, { offset = -76 } = {}) => {
  const l = window.__lenis;
  if (l) l.scrollTo(target, { offset, duration: 1.3 });
  else if (typeof target === 'number') scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
  else { const y = target.getBoundingClientRect().top + scrollY + offset; scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }); }
};
// same-page anchors (a page's own handler, if it has one, runs first and wins)
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const a = e.target.closest?.('a[href*="#"]'); if (!a) return;
  const u = new URL(a.href, location.href);
  if (u.pathname !== location.pathname || u.search !== location.search || !u.hash) return;
  const t = u.hash.length > 1 && document.getElementById(decodeURIComponent(u.hash.slice(1)));
  if (!t) return;
  e.preventDefault();
  if (menu.isOpen) menu.close(false);
  scrollToEl(t);
  history.replaceState(null, '', u.hash);
});
// (the audit) the keyboard goes where the page goes. A same-page link (the skip link, "Get the app", the footer's and
// the menu's anchors) scrolled the page but left focus on the link, so the next Tab jumped back to where you came from
// and a screen reader carried on reading the header. Whoever does the scrolling (the handler above, or a page's own),
// focus now lands on the target; a target that cannot take focus is given tabindex -1 (no ring: css/site.css [data-af]).
document.addEventListener('click', (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const a = e.target.closest?.('a[href*="#"]'); if (!a || a.dataset.slot) return;
  const u = new URL(a.href, location.href);
  if (u.pathname !== location.pathname || u.search !== location.search || u.hash.length < 2) return;
  const t = document.getElementById(decodeURIComponent(u.hash.slice(1)));
  if (!t) return;
  if (!t.matches('a[href], button, input, select, textarea, summary, [tabindex]')) { t.setAttribute('tabindex', '-1'); t.dataset.af = ''; }
  t.focus({ preventScroll: true });
});

// ------------------------------------------------------------------------------------------------ the phone menu
// A sheet of the page's paper comes down behind the masthead (which stays on top, in the paper's ink, its menu button
// turned into the close button) and the menu sets itself on it (css/site.css: .msheet.is-open). Focus is held between
// the masthead's wordmark and button and the sheet; Esc closes; the page behind is inert and does not scroll.
// Closing, the page is given back at once (an anchor in the menu can scroll it while the paper lifts away).
let onMenuClosed = () => {};
const menu = (() => {
  const sheet = document.getElementById('msheet');
  const btn = document.querySelector('.mast-menu');
  const head = document.querySelector('.mast');
  const veil = document.querySelector('.msheet-veil');
  const api = { isOpen: false, open() {}, close() { return Promise.resolve(); } };
  if (!sheet || !btn || !head) return api;
  const inner = sheet.querySelector('.msheet-in');
  const tone = sheet.classList.contains('msheet--token') ? 'warm' : 'light';
  let lastFocus = null, closing = null, gen = 0, toneT = 0;
  const outside = () => [...document.body.children].filter((n) => n !== sheet && n !== veil && n !== head && !n.matches('script, .pt-dot, .pt-ripple'));
  const focusables = () => [...head.querySelectorAll('.brand, .mast-menu'), ...sheet.querySelectorAll('a[href], button')]
    .filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
  const settled = (el, prop, ms) => new Promise((res) => {
    let t = 0;
    const end = () => { clearTimeout(t); el.removeEventListener('transitionend', on); res(); };
    const on = (e) => { if (e.target === el && e.propertyName === prop) end(); };
    el.addEventListener('transitionend', on); t = setTimeout(end, ms);
  });
  const lock = (on) => {
    document.body.classList.toggle('ms-open', on);
    outside().forEach((n) => { n.inert = on; });
    document.dispatchEvent(new CustomEvent('vz:menu', { detail: on }));
    if (on) window.__lenis?.stop(); else window.__lenis?.start();
  };
  function open() {
    if (api.isOpen) return;
    api.isOpen = true; gen++;
    lastFocus = document.activeElement;
    btn.setAttribute('aria-expanded', 'true');
    sheet.hidden = false; if (veil) veil.hidden = false;
    sheet.classList.remove('is-closing');
    if (inner) inner.scrollTop = 0;
    head.classList.add('is-menu');
    // the masthead takes the paper's ink once the paper has come down over it (not before: dark on dark)
    clearTimeout(toneT); toneT = setTimeout(() => { if (api.isOpen) head.dataset.tone = tone; }, reduced ? 0 : 170);
    lock(true);
    void sheet.offsetWidth;                                  // start from the folded-away pose
    sheet.classList.add('is-open'); veil?.classList.add('is-on');
  }
  function close(focusBack = true) {
    if (!api.isOpen) return closing || Promise.resolve();
    api.isOpen = false;
    const g = gen;
    clearTimeout(toneT);
    btn.setAttribute('aria-expanded', 'false');
    sheet.classList.remove('is-open'); sheet.classList.add('is-closing'); veil?.classList.remove('is-on');
    lock(false);
    if (focusBack) (lastFocus && lastFocus.isConnected && !sheet.contains(lastFocus) ? lastFocus : btn).focus({ preventScroll: true });
    closing = settled(sheet, reduced ? 'opacity' : 'transform', reduced ? 320 : 950).then(() => {
      if (g !== gen || api.isOpen) return;
      sheet.hidden = true; if (veil) veil.hidden = true;
      sheet.classList.remove('is-closing');
      head.classList.remove('is-menu');
      closing = null;
      onMenuClosed();
    });
    return closing;
  }
  api.open = open; api.close = close;
  btn.addEventListener('click', () => (api.isOpen ? close() : open()));
  document.addEventListener('keydown', (e) => {
    if (!api.isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  });
  sheet.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a) return;
    if (a.hasAttribute('data-close-menu')) { close(false); return; }
    // the page you are on: the menu simply closes (and the page goes back to its top)
    const u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.search === location.search && !u.hash && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault(); close(false).then(() => scrollToEl(0, { offset: 0 }));
    }
  });
  matchMedia('(min-width: 1101px)').addEventListener('change', (m) => { if (m.matches) close(false); });
  return api;
})();

// ------------------------------------------------------------------------------------------------ the masthead
const mast = document.querySelector('.mast');
const ground = document.querySelector('.ground');
const toneOf = (rgb) => {
  const m = rgb.match(/[\d.]+/g); if (!m) return null;
  const [r, g, b] = m.map(Number), a = m[3] === undefined ? 1 : +m[3];
  if (a < 0.5) return null;
  const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (L > 0.62) return 'light';
  return r > b + 40 && L > 0.3 ? 'warm' : 'dark';
};
// the masthead reads the paper under it: whatever is right under it (a section's own ground, or the page's .ground
// sheet) sets its ink (light, warm or dark) and, once pinned, its own colour. A picture under it (the hero's films)
// tells it nothing: it keeps the page's declared tone (<body data-mast-tone>, or the partial's).
const groundColour = () => (ground ? getComputedStyle(ground).backgroundColor : getComputedStyle(document.body).backgroundColor);
function paperAt(y) {
  const xs = [innerWidth * 0.5, Math.max(4, innerWidth * 0.06), innerWidth * 0.94];
  for (const x of xs) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest('.mast, .msheet, .msheet-veil, #vz-help, .pt-dot, .pt-ripple, .pt-rim')) continue;
      if (/^(VIDEO|CANVAS|IMG|svg)$/i.test(el.tagName)) break;
      const c = (el === document.body || el === R) ? groundColour() : getComputedStyle(el).backgroundColor;
      const t = toneOf(c);
      if (t) return { c, t };
    }
  }
  return null;
}
if (mast) {
  const baseTone = document.body.dataset.mastTone || mast.dataset.tone || 'light';
  mast.dataset.tone = baseTone;
  let pinned = false, shown = false, lastY = scrollY, ticking = false, run = 0;
  // the ink dot under the link you point at: it drops in, glides from link to link (stretching as it travels, as the
  // pin does in the film), and hides under the mint dot on the page you are on
  const hov = (() => {
    const nav = mast.querySelector('.mast-nav'), dot = mast.querySelector('.mast-hov');
    const off = { away() {} };
    if (!nav || !dot || !fine || reduced) return off;
    let at = null, x = 0, y = 0, anim = null;
    const now = () => { const s = getComputedStyle(dot); return { transform: s.transform === 'none' ? `translate(${x}px, ${y}px) scale(0)` : s.transform, opacity: s.opacity }; };
    const run = (frames, o) => { const from = now(); anim?.cancel(); anim = dot.animate([from, ...frames], { fill: 'forwards', ...o }); };
    const where = (a) => { const m = mast.getBoundingClientRect(), r = a.getBoundingClientRect(); return [r.left - m.left + r.width / 2, r.bottom - m.top - 5.5]; };
    const go = (a) => {
      const [nx, ny] = where(a);
      const o = a.getAttribute('aria-current') === 'page' ? 0 : 1;
      if (!at) {
        x = nx; y = ny;
        run([{ transform: `translate(${nx}px, ${ny - 9}px) scale(.4, .6)`, opacity: 0, offset: 0.01 },
          { transform: `translate(${nx}px, ${ny}px) scale(1.35, .7)`, opacity: o, offset: 0.62 },
          { transform: `translate(${nx}px, ${ny}px) scale(1)`, opacity: o }], { duration: 420, easing: 'cubic-bezier(.3, 0, .2, 1)' });
      } else {
        const d = nx - x, s = 1 + Math.min(2.4, Math.abs(d) / 46);
        run([{ transform: `translate(${x + d * 0.52}px, ${ny}px) scale(${s.toFixed(2)}, ${(1 / Math.sqrt(s)).toFixed(2)})`, opacity: Math.max(o, 0.6), offset: 0.48 },
          { transform: `translate(${nx}px, ${ny}px) scale(.82, 1.14)`, opacity: o, offset: 0.8 },
          { transform: `translate(${nx}px, ${ny}px) scale(1)`, opacity: o }], { duration: 340 + Math.min(240, Math.abs(d) * 0.7), easing: 'cubic-bezier(.4, 0, .2, 1)' });
        x = nx; y = ny;
      }
      at = a;
    };
    const away = (instant) => {
      if (!at && !instant) return;
      at = null;
      if (instant) { anim?.cancel(); anim = null; return; }
      run([{ transform: `translate(${x}px, ${y}px) scale(0)`, opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.5, 0, .75, 0)' });
    };
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('pointerenter', () => go(a)));
    nav.addEventListener('pointerleave', () => away());
    nav.addEventListener('click', () => away());
    return { away };
  })();

  const reach = () => (shown ? mast.offsetTop + mast.offsetHeight : 0);   // (fixed: offsetTop is its top, --mp-top)
  const paint = () => {
    if (menu.isOpen || mast.classList.contains('is-menu')) return;      // (the menu's paper sets it while open)
    // A declared tone already determines the unpinned header. Avoid hit-testing
    // the whole stack and invalidating its styles again on every scroll event.
    let tone = document.body.dataset.mastTone;
    if (pinned) {
      const c = paperAt(mast.offsetTop + mast.offsetHeight * 0.5)?.c || groundColour();
      if (mast.style.getPropertyValue('--m-bg') !== c) mast.style.setProperty('--m-bg', c);
      tone = toneOf(c);
    } else if (!tone) tone = paperAt(mast.offsetHeight * 0.5)?.t;
    tone ||= baseTone;
    if (mast.dataset.tone !== tone) mast.dataset.tone = tone;
  };
  const show = (on) => {
    if (on === shown) return;
    shown = on; mast.classList.toggle('is-shown', on);
    if (!on) hov.away();
    R.style.setProperty('--mast-y', reach() + 'px');
  };
  const setPinned = (on) => {
    if (on === pinned) return;
    pinned = on;
    mast.classList.add('no-tr');
    mast.classList.toggle('is-pinned', on);
    if (!on) { mast.classList.remove('is-shown'); mast.style.removeProperty('--m-bg'); shown = false; R.style.setProperty('--mast-y', '0px'); }
    hov.away(true);
    void mast.offsetWidth; mast.classList.remove('no-tr');
  };
  const update = () => {
    ticking = false;
    const y = scrollY, h = mast.offsetHeight;
    if (menu.isOpen) return;
    if (y <= 2) setPinned(false);
    else if (!pinned && y > h * 2.2) setPinned(true);
    if (pinned) {
      const dy = y - lastY;
      // (11 Dec) a page part that scrolls the page itself to keep something under the finger (js/fx-accordion.js: a
      // row that opens) sets window.__vzQuiet: that scroll is not the visitor's, the masthead stays as it is
      if (performance.now() < (window.__vzQuiet || 0)) run = 0;
      else if (!fine) {
        // touch (9 Dec: "the six problems move weirdly on scroll, jittery"): a finger wobbles. Any back-step of 5 px
        // used to drop the masthead, and the story's bar (sticky under it, its top animates) slid down and up again with
        // it. Now the masthead comes on a real scroll up (48 px in one direction) and goes on a real scroll down (24 px).
        run = dy < 0 ? (run > 0 ? 0 : run) + dy : dy > 0 ? (run < 0 ? 0 : run) + dy : run;
        if (run < -48) { show(true); run = 0; }
        else if (run > 24 && !mast.contains(document.activeElement)) { show(false); run = 0; }
      } else if (dy < -4) show(true);
      else if (dy > 6 && !mast.contains(document.activeElement)) show(false);
      if (shown) paint();
    } else if (y < h * 3) paint();
    lastY = y;
  };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  // (11 Dec) the paper changes colour on its own clock too (a page's chapters, a film's light): read it again then, not
  // only on scroll. With reduced motion a jump to the top is one scroll event, read before the paper's tick turned it
  // back, and the token pages kept the bone page's teal ink on their rose paper
  const repaint = new MutationObserver(queue);
  if (ground) {
    repaint.observe(ground, { attributes: true, attributeFilter: ['style', 'class'] });
    // (and once its colour has eased there: read mid-fade, it still says the colour it left)
    ground.addEventListener('transitionend', (e) => { if (e.target === ground && !e.pseudoElement) queue(); });
  }
  repaint.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-tone', 'data-ground', 'data-mast-tone'] });
  mast.addEventListener('focusin', () => { if (pinned && !shown) { show(true); paint(); } });
  onMenuClosed = () => { lastY = scrollY; paint(); };
  requestAnimationFrame(update);
  addEventListener('load', () => requestAnimationFrame(update), { once: true });
  setTimeout(update, 1200);   // (a page that paints its ground from its script)

  // the button leans a little toward the pointer
  const cta = mast.querySelector('.mast-cta');
  if (cta && fine && !reduced) {
    cta.addEventListener('pointermove', (e) => {
      const r = cta.getBoundingClientRect();
      cta.style.translate = `${(((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(1)}px ${(((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(1)}px`;
    });
    cta.addEventListener('pointerleave', () => { cta.style.translate = ''; });
  }
}

// ------------------------------------------------------------------------------------------------ page transitions
// The leaving half. On a click to another page of the site, the pin's dot drops where you clicked (a nav link: the
// "you are here" dot hops along the nav to it) and waits there, pulsing, while the next page loads; the arriving half
// (inline in the header partial) opens the next page out of that point. Not for new tabs, downloads, other sites.
const PT = !embed && !reduced && 'CSSViewTransitionRule' in window;
let ptClean = null;
function ptLeave(e) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-no-pt')) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
  ptClean?.();
  const added = [];
  let x, y;
  const here = document.querySelector('.mast .here');
  const inNav = a.closest('.mast-nav');
  if (inNav && here && here.getClientRects().length) {
    // the dot hops from this page's link to the chosen one, along the nav
    const hr = here.getBoundingClientRect(), ar = a.getBoundingClientRect();
    x = ar.left + ar.width / 2; y = hr.top + hr.height / 2 + (ar.top - here.closest('a').getBoundingClientRect().top);
    const dx = x - (hr.left + hr.width / 2), dy = y - (hr.top + hr.height / 2);
    here.classList.add('pt-src');
    const hop = here.animate([
      { transform: 'translate(0, 0)' },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 11 - Math.min(16, Math.abs(dx) * 0.04)}px) scale(1.25)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(1.5, .62)`, offset: 0.86 },
      { transform: `translate(${dx}px, ${dy}px) scale(1.35)` },
    ], { duration: 440, easing: 'cubic-bezier(.45, 0, .25, 1)', fill: 'forwards' });
    added.push(() => { hop.cancel(); here.classList.remove('pt-src'); });
  } else {
    const fromPointer = e.detail > 0 && (e.clientX || e.clientY);
    const r = a.getBoundingClientRect();
    x = fromPointer ? e.clientX : r.left + Math.min(r.width / 2, 40); y = fromPointer ? e.clientY : r.top + r.height / 2;
    const dot = document.createElement('i'); dot.className = 'pt-dot pt-src is-wait'; dot.setAttribute('aria-hidden', 'true');
    dot.style.left = x + 'px'; dot.style.top = y + 'px';
    const rip = document.createElement('i'); rip.className = 'pt-ripple'; rip.setAttribute('aria-hidden', 'true');
    rip.style.left = x + 'px'; rip.style.top = y + 7 + 'px';
    document.body.append(rip, dot);
    added.push(() => { dot.remove(); rip.remove(); });
  }
  try { sessionStorage.setItem('vz-pt', JSON.stringify({ x: Math.round(x), y: Math.round(y), t: Date.now() })); } catch (_) {}
  // (no navigation after all: a 204, a stopped load) the dot goes after a while
  const timer = setTimeout(() => ptClean?.(), 9000);
  ptClean = () => { clearTimeout(timer); added.forEach((f) => f()); ptClean = null; };
}
if (PT) document.addEventListener('click', ptLeave);
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  ptClean?.();
  try { sessionStorage.removeItem('vz-pt'); } catch (_) {}
  if (menu.isOpen) menu.close(false);
});

// ------------------------------------------------------------------------------------------------ film frames
// <div class="plate" data-film="flight"></div> is filled with the print (poster first, the film when on screen);
// any video[data-src] plays only while it is on screen; no more than four play at once (the most visible win).
// The site's own film cards (assets/film/site/, made by tools/site_cuts/site_cuts.py; the films agent, 6 Dec):
//   data-src=".../site/<id>-rest.mp4"  the shot's rest: its calm stretch on an eased clock, a seamless loop (its first
//                                      frame is <id>-rest.jpg)
//   data-act=".../site/<id>-act.mp4"   (optional) the shot's action, played once each time the card comes on screen
//                                      (poster <id>-act.jpg, its first frame); its last frame is the rest's first, so
//                                      the rest takes over with no jump. Off screen the card goes back to its start.
//                                      Reduced motion: the rest only.
//   data-enc                           the ".mp4" is swapped for the encode this device decodes best (AV1, HEVC or
//                                      H.264: assets/film/cuts.js picks it for the hero's cuts too)
const filmSrc = (id, kind = 'loops') => `${FILM}${kind}/${id}.mp4`;
const SITE = `${FILM}site/`;
const SITE_IDS = ['trip', 'flight', 'stay', 'table', 'favourites', 'venues', 'offers', 'nearby', 'friends', 'plans', 'ticket', 'moments', 'points', 'spend', 'shop', 'invite', 'window'];
// (cuts.js decides within half a second for the hero and goes on deciding after that on a busy page: the cards wait up
// to 1.5 s for it, and each video asks for the decision as it loads)
let cutsMod = null;
const encReady = import('../assets/film/cuts.js').then((m) => Promise.race([m.cutFormat, new Promise((r) => setTimeout(r, 1500))]).then(() => { cutsMod = m; })).catch(() => {});
// The 1080 tier (the audit, 6 Dec; Adrian: "if this is an issue solve it whilst keeping everything optimized").
// assets/film/site/hd/ holds the same cards at 1080x1920 (tools/site_cuts/site_cuts.py --hd). A 720 card is crisp up to
// 400 css px on a 2x screen; the biggest prints on a wide 2x screen are drawn at up to 1150 device px and there 720 is
// visibly soft. So a print gets the hd file, and the hd poster, only where it is drawn across more than 800 device
// pixels (its width x the screen's density, counted to 2x at most: a phone's third x is past what the eye resolves at
// that size). In practice: a 2x desktop from about 1700 px wide, and the one or two biggest prints on a 2x laptop.
// Phones, 1x screens and data-saving browsers load exactly what they did. The hd files are AV1 and HEVC only: a machine
// that decodes neither in hardware (cuts.js gives it H.264) keeps the 720 card, which is also the lighter one to decode.
// Decided once per video, when it is first measured with a size and the encode is known, so a card's poster, action
// and rest are always the same tier. ?hd=0 / ?hd=1 force it (tests).
const HD_NEED = 800;
const hdForce = Q.get('hd');
const tier = (v) => {
  if (v._hd !== undefined) return v._hd;
  if (hdForce !== null) return (v._hd = hdForce !== '0');
  if (!cutsMod) return false;                                      // (the encode is not known yet: ask again later)
  if (cutsMod.cutSrc('', 'x').endsWith('x.mp4')) return (v._hd = false);   // H.264 only: 720
  const w = v.getBoundingClientRect().width;
  if (!w) return false;                                            // (not laid out yet: ask again later)
  return (v._hd = !navigator.connection?.saveData && w * Math.min(2, window.devicePixelRatio || 1) > HD_NEED);
};
const SITE_FILE = /\/film\/site\/([^/]+)$/;
const hd = (v, url) => (url && SITE_FILE.test(url) && tier(v) ? url.replace(SITE_FILE, '/film/site/hd/$1') : url);
// the poster follows the tier (loaded first, then swapped in, so the print is never empty)
const hdPoster = (v) => {
  const p = v.getAttribute('poster');
  if (!p || !SITE_FILE.test(p) || !tier(v)) return;
  const url = hd(v, p), im = new Image();
  im.onload = () => { if (v.getAttribute('poster') === p) v.poster = url; };
  im.src = url;
};
const enc = (v, url) => (v.dataset.enc !== undefined && cutsMod ? hd(v, url).replace(/\.mp4$/, cutsMod.cutSrc('', 'x').slice('film/cuts/x'.length)) : url);
function fillPlate(p) {
  if (p.querySelector('.print')) return;
  const id = p.dataset.film, label = p.dataset.alt ? ` aria-label="${p.dataset.alt.replace(/"/g, '&quot;')}"` : ' aria-hidden="true"';
  if (SITE_IDS.includes(id)) {
    const act = p.dataset.act !== undefined ? ` data-act="${SITE}${id}-act.mp4"` : '';
    p.innerHTML = `<div class="print"><video muted loop playsinline preload="none" poster="${SITE}${id}-${act ? 'act' : 'rest'}.jpg" data-src="${SITE}${id}-rest.mp4"${act} data-enc${label}></video></div><span class="cast"></span><span class="contact"></span>`;
    return;
  }
  const kind = p.dataset.play === 'once' ? 'full' : 'loops';
  p.innerHTML = `<div class="print"><video muted ${kind === 'loops' ? 'loop ' : ''}playsinline preload="none" poster="${FILM}posters/${id}.jpg" data-src="${filmSrc(id, kind)}"${label}></video></div><span class="cast"></span><span class="contact"></span>`;
}
document.querySelectorAll('.plate[data-film]').forEach(fillPlate);
// Changing the file a print is showing, with no flash (the audit, 6 Dec). A video element given a new file is empty
// until that file's first frame is decoded, and shows its poster meanwhile: the new poster if it has arrived, else the
// old one. On a real connection that was a flash at every hand-over: an action card that had just finished jumped back
// to its action's first frame (its old poster) for as long as the rest and its poster took to arrive, then popped to
// the rest. Now the next file and its first frame are fetched ahead (warm), the picture on screen stays until both are
// there (an ended action stands on its last frame, which is the rest's first), and that first frame also lies under the
// video as the element's own background for the instant the element is empty.
const warmFilm = (v, url, poster = url.replace(/\.mp4$/, '.jpg')) => {
  const src = enc(v, url), pic = hd(v, poster);
  const all = v._warm || (v._warm = {});
  if (all[src]) return all[src];
  const pre = document.createElement('video'); pre.muted = true; pre.playsInline = true; pre.preload = 'auto'; pre.src = src;
  // The first frame is held in memory (an object URL), not only in the browser's cache. Where the cache is not used
  // (DevTools' "Disable cache", some private modes), the element asked the network for its new poster again at the
  // swap, and showed the OLD poster until it came: the same flash, for those visitors.
  const im = new Image(), w = { src, pic, held: pic, pre };
  w.picReady = fetch(pic).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('poster')))).then((b) => { w.held = URL.createObjectURL(b); }).catch(() => {})
    .then(() => { im.src = w.held; return im.decode ? im.decode() : new Promise((r) => { im.onload = im.onerror = r; }); }).catch(() => {});
  w.vidReady = new Promise((r) => { if (pre.readyState >= 3) r(); else ['canplay', 'error'].forEach((t) => pre.addEventListener(t, r, { once: true })); });
  return (all[src] = w);
};
const swapFilm = (v, url, { loop = v.loop, poster, play = true, wait = 1600 } = {}) => {
  const w = warmFilm(v, url, poster), token = (v._swap = (v._swap || 0) + 1);
  // the picture is always waited for (4 s at most); the file itself for `wait` ms (a browser that will not fetch a
  // hidden video, like iOS's, just starts the rest that much later: nothing moves meanwhile)
  const cap = (pr, ms) => Promise.race([pr, new Promise((r) => setTimeout(r, ms))]);
  // The new first frame becomes the element's poster and background as soon as it is in memory, while the old file's
  // picture is still up (a poster is never drawn over a frame); two frames later the element has loaded it too.
  const pic = cap(w.picReady, 4000).then(() => {
    if (v._swap !== token) return null;
    v.style.background = `url("${w.held}") center / cover no-repeat`; v.poster = w.held;
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  return Promise.all([pic, cap(w.vidReady, wait)]).then(() => {
    if (v._swap !== token) return false;
    v.loop = loop; v.src = w.src;
    // Visibility may have changed while waiting for the poster and video.
    if (typeof play === 'function' ? play() : play) v.play().catch(() => {});
    // once the new file shows a frame, the poster goes back to its plain address
    v.addEventListener('loadeddata', () => { if (v._swap === token) { v.poster = w.pic; v.style.background = ''; } }, { once: true });
    setTimeout(() => {   // (the page's own element has the data now; the held picture is let go)
      w.pre.removeAttribute('src'); w.pre.load(); delete v._warm[w.src];
      if (w.held !== w.pic) URL.revokeObjectURL(w.held);
    }, 4000);
    return true;
  });
};
// a card with an action: 'act' (its first frame up, or playing it) -> 'rest' (looping its rest)
const actCard = (v, canPlay = () => !document.hidden) => {
  const rest = v.dataset.src, act = v.dataset.act;
  const toAct = () => { v._swap = (v._swap || 0) + 1; v.dataset.phase = 'act'; v.loop = false; v.style.background = ''; v.poster = hd(v, act.replace(/\.mp4$/, '.jpg')); v.src = enc(v, act); };
  // (the phase says 'rest' at once, as before, for the pages that read it; the picture changes when the rest is ready)
  const toRest = (play = !v.paused) => { v.dataset.phase = 'rest'; return swapFilm(v, rest, { loop: true, play: () => play && canPlay() }); };
  v.addEventListener('playing', () => { if (v.dataset.phase === 'act') warmFilm(v, rest); });   // the rest is fetched while the action plays
  v.addEventListener('ended', () => { if (v.dataset.phase === 'act') toRest(true); });
  return { toAct, toRest };
};
const films = (() => {
  const seen = new Map();   // video -> visible ratio
  const cards = new Map();  // video -> its action card (data-act)
  const MAX = 4;
  let active = new Set();
  const start = (v) => {
    if (!v.src && v.dataset.src) {
      const c = cards.get(v);
      if (c) c.toAct(); else v.src = enc(v, v.dataset.src);
      v.preload = 'auto';
    }
    // (an action that has ended and is waiting for its rest stands on its last frame: play() would run it again)
    if (v.paused && !(v.dataset.play === 'once' && v.ended) && !(v.ended && v.dataset.phase === 'rest')) v.play().catch(() => {});
  };
  const choose = () => {
    // (an action waits until half its card is on screen, so it is seen from its start; a rest starts as it comes in)
    const vis = [...seen].filter(([v, r]) => r > (cards.has(v) && v.dataset.phase !== 'rest' && v.paused ? 0.5 : 0.12)).sort((a, b) => b[1] - a[1]);
    active = new Set(document.hidden || menu.isOpen ? [] : vis.slice(0, MAX).map(([v]) => v));
    seen.forEach((r, v) => {
      if (active.has(v)) start(v);
      else {
        if (!v.paused) v.pause();
        // gone from the screen: an action card goes back to its first frame, to play it again when it comes back
        const c = cards.get(v);
        if (c && r === 0 && v.dataset.phase === 'rest') c.toAct();
        else if (c && r > 0 && !v.src && !document.hidden) { c.toAct(); v.preload = 'auto'; }   // coming in: load it, ready to play
      }
    });
  };
  const io = new IntersectionObserver((ens) => { ens.forEach((en) => seen.set(en.target, en.isIntersecting ? en.intersectionRatio : 0)); choose(); },
    { threshold: [0, 0.12, 0.3, 0.5, 0.6, 0.9], rootMargin: '60px 0px' });
  const watch = (root = document) => root.querySelectorAll('video[data-src], video[data-autoplay]').forEach((v) => {
    if (v.closest('.hero') || v.dataset.own !== undefined || seen.has(v)) return;
    const once = v.closest('[data-play="once"]'); if (once) v.dataset.play = 'once';
    if (v.dataset.act) {
      if (reduced) { v.poster = hd(v, v.dataset.src.replace(/\.mp4$/, '.jpg')); delete v.dataset.act; }
      else { v.loop = false; cards.set(v, actCard(v, () => active.has(v))); }
    }
    seen.set(v, 0);
  });
  document.addEventListener('visibilitychange', choose);
  document.addEventListener('vz:menu', choose);
  // every film print of the site's cards (the pages' own too): its poster takes the hd tier as it comes within a
  // screen and a half, if its print is that big
  const pio = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { pio.unobserve(en.target); hdPoster(en.target); } }), { rootMargin: '150% 0px' });
  const posters = (root = document) => root.querySelectorAll('video[poster*="/film/site/"]').forEach((v) => { if (!v._pio) { v._pio = 1; pio.observe(v); } });
  // (the encode is known within a few ms of load, never more than half a second: nothing is loaded before it)
  encReady.then(() => { watch(); seen.forEach((r, v) => io.observe(v)); posters(); });
  return { watch: (root) => encReady.then(() => { const before = new Set(seen.keys()); watch(root); seen.forEach((r, v) => { if (!before.has(v)) io.observe(v); }); posters(root); }), act: actCard, enc, hd, swap: swapFilm, warm: warmFilm, ready: encReady };
})();
// fx-depth (7 Dec): every film print moves in 3D with the eye, from the film's own depth (js/fx-depth.js)
if (!reduced && !embed) {
  const loadDepth = () => import('./fx-depth.js').catch(() => {});
  if (document.querySelector('video') || Q.has('fxdhud')) loadDepth();
  else document.addEventListener('loadstart', loadDepth, { once: true, capture: true });
}
// fx-echo (8 Dec): a print's film out of focus behind it (js/fx-echo.js): prints marked data-fx-echo, and the pages of
// its shortlist, on by default since 9 Dec (travel, going out, business and cities here; the home page's Cashback loads it
// itself, js/fx-cashback.js); ?fxecho=off: none
if (!embed && !/[?&]fxecho=off(&|$)/.test(location.search) && document.querySelector('[data-fx-echo], main[data-page="travel"], main[data-page="going-out"], main[data-page="business"], main[data-page="cities"]')) import('./fx-echo.js').catch(() => {});

// ------------------------------------------------------------------------------------------------ reveal motion
const onEnter = (els, fn, { margin = '0px 0px -12% 0px', threshold = 0 } = {}) => {
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); fn(en.target); } }), { rootMargin: margin, threshold });
  els.forEach((el) => io.observe(el));
  return io;
};
// headlines: the lines rise out of their own baseline, then the mint full stop lands
// (the audit, 6 Dec) A headline waiting to rise must stand exactly where its plain text will: once risen it goes back
// to plain text, and any difference between the two layouts is a hop at that moment (the home page's "What are you
// waiting for? Join VIBEZ today." grew 15 px and pushed its card's copy down: its small first line is a block with a
// margin in plain text, and loses both inside a split line). lineTops: where each line of text sits, from the element's
// top. seatLines: after the split, each masked line is moved (position: relative, so nothing else is pushed) to where
// that line sat before, and the element is held at its plain height until it is plain text again. A headline whose two layouts already agree is untouched.
const lineTops = (el) => {
  const top0 = el.getBoundingClientRect().top, rects = [], r = document.createRange();
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    if (!n.data.trim()) continue;
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 0.5 && b.height > 0.5) rects.push(b);
  }
  rects.sort((a, b) => a.top - b.top);
  const lines = [];
  for (const b of rects) {
    const L = lines[lines.length - 1], mid = (b.top + b.bottom) / 2;
    if (L && mid > L.top && mid < L.bottom) L.bottom = Math.max(L.bottom, b.bottom); else lines.push({ top: b.top, bottom: b.bottom });
  }
  return lines.map((L) => L.top - top0);
};
const seatLines = (el, lines, tops, h0) => {
  const now = lineTops(el);
  if (now.length === tops.length && now.length === lines.length) {
    lines.forEach((line, i) => {
      const d = tops[i] - now[i], mask = line.parentElement !== el ? line.parentElement : line;
      if (Math.abs(d) > 0.5) { mask.style.position = 'relative'; mask.style.top = `${d.toFixed(2)}px`; }
    });
  }
  if (Math.abs(h0 - el.getBoundingClientRect().height) > 0.5) el.style.height = `${h0.toFixed(2)}px`;
};
const heads = [...document.querySelectorAll('.reveal')].filter((el) => !el.dataset.rv && !el.closest('.hero'));
heads.forEach((el) => { el.dataset.rv = 'site'; });
if (reduced) heads.forEach((el) => el.classList.add('is-set'));
else if (heads.length) {
  needGsap().then(async (gsap) => {
    await document.fonts?.ready;
    // (the audit, 6 Dec) The lines are split for the rise only. Where the last word and its stop (the "keep" span above)
    // wrap on to a line of their own, SplitText leaves an empty copy of that span at the end of the line before, and
    // that empty copy took a line to itself: a blank line in the headline on phones ("Designed for real-world / /
    // use."). The empty copies are taken out; a headline still waiting is split again when the window's width
    // changes; and once a headline has risen it goes back to plain text, so it reflows like any other text.
    const waiting = new Set();
    // (13 Dec, Adrian on his phone: "Before you confirm." rose as two lines over the text under it, then settled on one)
    // SplitText breaks a line at every <br>, even one the page hides (token-buy: css .by-review br, phones): the headline
    // rose in two lines inside a box kept one line tall. A hidden <br> is taken out for the split (a space, and an empty
    // marker where it stood) and put back when the headline goes back to plain text
    const unhideBr = (el) => el.querySelectorAll('[data-vz-br]').forEach((m) => m.replaceWith(document.createElement('br')));
    const split = (el) => {
      el.style.height = '';
      el.querySelectorAll('br').forEach((br) => {
        if (getComputedStyle(br).display !== 'none') return;
        const m = document.createElement('span'); m.dataset.vzBr = '';
        br.replaceWith(document.createTextNode(' '), m);
      });
      const tops = lineTops(el), h0 = el.getBoundingClientRect().height;
      const s = new window.SplitText(el, { type: 'lines', linesClass: 'rl', mask: 'lines' });
      el.querySelectorAll('[data-keep]:empty').forEach((n) => n.remove());
      seatLines(el, s.lines, tops, h0);
      gsap.set(s.lines, { yPercent: 105 });
      return s;
    };
    heads.forEach((el) => {
      const it = { el, s: split(el) };
      waiting.add(it);
      onEnter([el], () => {
        waiting.delete(it);
        gsap.to(it.s.lines, { yPercent: 0, duration: 1.05, ease: 'expo.out', stagger: 0.1, onComplete: () => { it.s.revert(); unhideBr(el); el.style.height = ''; el.classList.add('is-set'); } });
      }, { margin: '0px 0px -16% 0px' });
    });
    let wSplit = innerWidth, tSplit = 0;
    addEventListener('resize', () => {
      if (innerWidth === wSplit || !waiting.size) return;
      clearTimeout(tSplit);
      tSplit = setTimeout(() => { wSplit = innerWidth; waiting.forEach((it) => { it.s.revert(); unhideBr(it.el); it.s = split(it.el); }); }, 160);
    });
  }).catch(() => heads.forEach((el) => el.classList.add('is-set')));
}
// prints land on the paper: inside a [data-land] group, each print falls a short way, squashes, settles; its shadow
// sharpens as it meets the paper and a faint teal ripple runs out from its foot
function land(p, k = 0) {
  const print = p.querySelector('.print'), cast = p.querySelector('.cast'), contact = p.querySelector('.contact');
  if (!print) return;
  const ripple = document.createElement('span'); ripple.className = 'paper-ripple'; ripple.setAttribute('aria-hidden', 'true'); p.appendChild(ripple);
  if (reduced) return;
  const d = k * 125;
  print.style.transformOrigin = '50% 100%';
  print.animate([{ transform: 'translateY(-48px)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 400, delay: d, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'backwards' });
  print.animate([{ transform: 'scale(1.016, .955)' }, { transform: 'none' }], { duration: 760, delay: d + 400, easing: SPRING, fill: 'backwards' });
  cast?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: d, easing: 'ease-in', fill: 'backwards' });
  contact?.animate([{ opacity: 0, transform: 'scaleX(1.8)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: d, easing: 'ease-in', fill: 'backwards' });
  ripple.animate([{ opacity: 0.5, transform: 'scale(.25)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 1400, delay: d + 400, easing: ease.out, fill: 'both' });
}
document.querySelectorAll('[data-land]').forEach((g) => {
  const plates = [...g.querySelectorAll('.plate')];
  if (!reduced) plates.forEach((p) => { const pr = p.querySelector('.print'); if (pr) pr.style.opacity = '0'; });
  onEnter([g], () => plates.forEach((p, k) => { const pr = p.querySelector('.print'); if (pr) pr.style.opacity = ''; land(p, k); }), { margin: '0px 0px -10% 0px' });
});
// quiet copy comes up in light, hairlines draw, real numbers count up
const fmt = (n, dec, sep) => { const s = n.toFixed(dec); return sep ? s.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : s; };
function count(el) {
  const txt = el.textContent, m = txt.match(/(\d[\d,.]*)/);
  if (!m || reduced) return;
  const raw = m[1], sep = raw.includes(',') ? ',' : '', dec = (raw.split('.')[1] || '').length;
  const to = parseFloat(raw.replace(/,/g, '')), pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length);
  el.style.fontVariantNumeric = 'tabular-nums';
  el.setAttribute('aria-label', txt.trim());
  // (the audit) the number keeps its final width while it counts. It used to grow from "0+" to "100,000+", and in a
  // row that wraps (the token Utility page's three figures at 1280 px) the last figure dropped to a second line
  // partway through the count and pushed the list under it down 79 px.
  const inline = getComputedStyle(el).display === 'inline';
  if (inline) el.style.display = 'inline-block';
  el.style.minWidth = el.getBoundingClientRect().width.toFixed(2) + 'px';
  const t0 = performance.now(), dur = 1400;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    el.textContent = pre + fmt(to * e, dec, sep) + post;
    if (k < 1) requestAnimationFrame(step); else { el.textContent = txt; el.style.minWidth = ''; if (inline) el.style.display = ''; }
  };
  requestAnimationFrame(step);
}
const rv = [...document.querySelectorAll('[data-reveal]')];
if (reduced) rv.forEach((el) => el.classList.add('is-in'));
else onEnter(rv, (el) => { el.classList.add('is-in'); if (el.dataset.reveal === 'count') count(el); });

// ------------------------------------------------------------------------------------------------ the footer
const foot = document.querySelector('.site-foot');
if (foot) {
  foot.querySelector('.sf-top')?.addEventListener('click', () => { scrollToEl(0, { offset: 0 }); mast?.querySelector('.brand')?.focus({ preventScroll: true }); });
  // the end card's objects rise into place as it comes in (the film: the laptop rises out of the paper)
  const set = foot.querySelector('.sf-film');
  if (set) { if (reduced) set.classList.add('is-in'); else onEnter([set], () => set.classList.add('is-in'), { margin: '0px 0px -14% 0px' }); }
  // fx-laptop (8 Dec): and the laptop's lid opens with the scroll (js/fx-laptop.js, loaded once the footer is near);
  // fx-invite (9 Dec): the token footer's envelope opens with it the same way (the same module)
  if (set?.querySelector('img[src*="end-devices"], img[src*="end-invite"]') && !reduced && !embed) onEnter([set], () => import('./fx-laptop.js').then((m) => m.default(set)).catch(() => {}), { margin: '0px 0px 200% 0px' });
  const mark = foot.querySelector('.sf-mark');
  if (mark) { if (reduced) mark.classList.add('is-set'); else onEnter([mark], () => mark.classList.add('is-set'), { margin: '0px 0px -8% 0px' }); }
  // the store links are slots until VIBEZ gives us the store pages: they stay where they are and say so
  foot.querySelectorAll('[data-slot]').forEach((a) => {
    a.title = `${a.dataset.slot} to come`;
    a.addEventListener('click', (e) => e.preventDefault());
  });
}

// ------------------------------------------------------------------------------------------------ the help mascot
// (js/helper.js, css/helper.css: the film's man in a porthole, bottom right). The home page mounts it itself.
if (!embed && !Q.has('nohelp') && !document.getElementById('vz-help') && document.body.dataset.help !== 'off') {
  if (![...document.styleSheets].some((s) => (s.href || s.ownerNode?.dataset?.href || '').endsWith('css/helper.css'))) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/helper.css', import.meta.url).href; document.head.appendChild(l);
  }
  const m = document.createElement('div'); m.id = 'vz-help'; m.className = 'vh'; m.hidden = true;
  document.body.appendChild(m);
  const go = () => import('./helper.js').catch((err) => console.warn('help unavailable', err));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

// ------------------------------------------------------------------------------------------------ for the pages
// The six problems, one shared set (names and order are the client's), with the films that carry each and the page
// that goes deepest. VZ.films.watch(root) picks up videos a page adds later; VZ.scrollTo(el|y) scrolls (Lenis-aware).
const PROBLEMS = [
  { n: '01', key: 'time', name: 'Time / Speed', answer: 'Book in a few taps.', films: ['sofa', 'night', 'flight', 'stay', 'box', 'shop'], href: 'https://adros.me/vibez/app/app.html#time' },
  { n: '02', key: 'clarity', name: 'Clarity', answer: 'See photos, ratings and local tips.', films: ['favourites', 'shop', 'nearby'], href: 'https://adros.me/vibez/app/app.html#clarity' },
  { n: '03', key: 'certainty', name: 'Certainty', answer: 'Check live availability and book.', films: ['venues', 'table', 'ticket'], href: 'https://adros.me/vibez/app/going-out.html#certainty' },
  { n: '04', key: 'connection', name: 'Connection', answer: 'Invite friends in one click.', films: ['friends', 'moments', 'invite'], href: 'https://adros.me/vibez/app/going-out.html#connection' },
  { n: '05', key: 'loyalty', name: 'Loyalty', answer: 'Earn points on every visit.', films: ['points', 'spend'], href: 'https://adros.me/vibez/app/rewards.html#loyalty' },
  { n: '06', key: 'cashback', name: 'Cashback', answer: 'Up to 10% back in tokens on eligible bookings.', films: ['points', 'spend'], href: 'https://adros.me/vibez/app/rewards.html#cashback' },
];
window.VZ = Object.assign(window.VZ || {}, {
  reduced, embed, problems: PROBLEMS, films, menu,
  get lenis() { return window.__lenis || null; },
  scrollTo: scrollToEl, land, needGsap, film: { loop: (id) => filmSrc(id), full: (id) => filmSrc(id, 'full'), poster: (id) => `${FILM}posters/${id}.jpg` },
});

// ------------------------------------------------------------------------------------------------ far sections, phones
// (13 Dec, Adrian on his iPhone: "when i scroll down quickly on my iphone on the app page it crashes and says A problem
// repeatedly occurred". The phone's own log: Safari's page was ended for memory, 1554 MB; measured on his phone, the app
// page rose from 270 MB to over 2 GB in four seconds of a fast scroll and was ended twice.) Most of that is pictures the
// phone keeps for the page's layers, three times the CSS size: every section passed keeps its own. On phones a section
// more than a screen and a half away is not drawn (visibility: hidden: its layout, size and scroll positions stay as
// they are, it just paints nothing, so the phone keeps no pictures for it); it is drawn again well before it comes on
// the screen. Off until the phone test passes (FAR_ON); ?farhide=1 turns it on, ?farhide=<percent of the screen> also
// moves the reach, ?farhide=0 keeps it off (tests).
const FAR_ON = false;
if (PHONE && !embed) {
  const FAR = new URLSearchParams(location.search).get('farhide');
  if (FAR ? FAR !== '0' : FAR_ON) {
    const reach = (+FAR > 0 ? +FAR : 150) + '%';
    const st = document.createElement('style');
    st.textContent = '[data-vz-far] { visibility: hidden !important; }';
    document.head.append(st);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) e.target.removeAttribute('data-vz-far'); else e.target.setAttribute('data-vz-far', '');
    }), { rootMargin: `${reach} 0px` });
    document.querySelectorAll('main > *').forEach((el) => io.observe(el));
  }
}

// ------------------------------------------------------------------------------------------------ the band behind the masthead, phones
// (13 Dec, Adrian on his iPhone, a screenshot of the home page scrolled a little: "here i still see a thin strip of
// unblurred website". On phones the pinned masthead floats 8 px under the screen's top and 8 px in from its sides, so a
// band of bare page showed between Safari's bar and the pill. In the six problems he liked it the other way: "the navbar
// bg also is blurred in this section so there's not like a thin unblurred strip": the story bar's frosted surface runs up
// behind the masthead.) The same surface now stands behind the pinned masthead everywhere on phones: the paper under
// the masthead (--m-bg, as the pill has it) at 82 %, frosted, from the screen's top to 26 px under the pill, fading out;
// it comes down and goes up with the pill. Where a bar already carries that surface behind the masthead (the story bar,
// the FAQ's index, the Utility coin's wrap), it gives way, so the two never stack.
if (mast) {
  const band = document.createElement('div');
  band.className = 'mast-band';
  band.setAttribute('aria-hidden', 'true');
  mast.after(band);
  const st = document.createElement('style');
  st.textContent = `
.mast-band { display: none; }
@media (max-width: 760px) {
  .mast.is-pinned + .mast-band {
    display: block; position: fixed; z-index: 39; left: 0; right: 0; top: 0; pointer-events: none;
    height: calc(var(--mp-top) + var(--mp-h) + 26px);
    background: linear-gradient(var(--m-bg, var(--bone)) calc(100% - 30px), transparent);
    transform: translate3d(0, calc(-100% - 28px), 0);
    transition: transform .46s cubic-bezier(.55, 0, .8, .25), opacity .5s var(--ease-out);
  }
  @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .mast.is-pinned + .mast-band {
      background: color-mix(in srgb, var(--m-bg, var(--bone)) 82%, transparent);
      -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      -webkit-mask-image: linear-gradient(#000 calc(100% - 30px), transparent);
      mask-image: linear-gradient(#000 calc(100% - 30px), transparent);
    }
  }
  .mast.is-pinned.is-shown + .mast-band { transform: none; transition: transform .95s var(--land), opacity .5s var(--ease-out); }
  .mast.no-tr + .mast-band { transition: none !important; }
  .mast.is-menu + .mast-band,
  html:has(.story.is-on) .mast-band, html:has(.fq-index.is-stuck) .mast-band, html:has(.ut-stage-wrap.is-stuck) .mast-band { opacity: 0; }
}`;
  document.head.append(st);
  // the pill's paper colour, as js/site.js paints it on the masthead (--m-bg), for the band too
  const sync = () => {
    const c = mast.style.getPropertyValue('--m-bg');
    if (c) band.style.setProperty('--m-bg', c); else band.style.removeProperty('--m-bg');
  };
  new MutationObserver(sync).observe(mast, { attributes: true, attributeFilter: ['style'] });
  sync();
}
