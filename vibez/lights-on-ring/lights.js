// Lights: the site's signature transition. The page's ambient light (html[data-theme])
// switches from night to day by spreading out of one point, like the film's pin landing:
// a soft-edged circle of day grows from (x, y) with a band of warm light at its front.
// lights('night', ...) runs it backwards: the light retreats into the point.
// Uses the View Transitions API (one snapshot of the old page, the live new page);
// falls back to a short colour crossfade.
//
//   import { lights } from './lights.js'
//   await lights('day', { x: e.clientX, y: e.clientY })          // any element, any click
//   link.addEventListener('click', e => lightsLink(e, link.href)) // page to page

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let running = null;

export const theme = () => root.dataset.theme || 'night';

export function setTheme(t) {
  if (theme() === t) return;
  root.dataset.theme = t;
  root.dispatchEvent(new CustomEvent('themechange', { detail: t }));
}

if (window.CSS && CSS.registerProperty) {
  try { CSS.registerProperty({ name: '--lr', syntax: '<length>', inherits: true, initialValue: '0px' }); } catch (e) {}
}

export function lights(to, { x = innerWidth / 2, y = innerHeight / 2, duration = 820, band = 90, cover = false } = {}) {
  if (theme() === to && !running && !cover) return Promise.resolve();
  const go = () => {
    if (theme() === to && !cover) return Promise.resolve();
    const apply = () => { setTheme(to); if (cover) root.classList.add('lt-cover'); };
    if (reduced || !document.startViewTransition || document.hidden) {
      root.classList.add('lt-fade'); apply();
      return new Promise(r => setTimeout(() => { root.classList.remove('lt-fade'); r(); }, 420));
    }
    const max = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + band * 2 + 40;
    root.style.setProperty('--lx', x + 'px'); root.style.setProperty('--ly', y + 'px');
    root.style.setProperty('--lb', band + 'px');
    root.classList.add('lt-run', to === 'day' ? 'lt-on' : 'lt-off');
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => {
      const kf = to === 'day' ? [{ '--lr': '0px' }, { '--lr': max + 'px' }] : [{ '--lr': max + 'px' }, { '--lr': '0px' }];
      root.animate(kf, { duration, easing: to === 'day' ? 'cubic-bezier(.22,.7,.18,1)' : 'cubic-bezier(.55,0,.3,1)', fill: 'both', pseudoElement: '::view-transition-group(root)' });
    }).catch(() => {});
    return vt.finished.catch(() => {}).finally(() => root.classList.remove('lt-run', 'lt-on', 'lt-off'));
  };
  running = (running || Promise.resolve()).then(go).finally(() => { running = null; });
  return running;
}

// Page-to-page: the light spreads from (or retreats into) the click, then the browser navigates.
export function lightsLink(e, href, to = 'day') {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
  e.preventDefault();
  lights(to, { x: e.clientX, y: e.clientY, cover: true, duration: 760 }).then(() => { location.href = href; });
}
addEventListener('pageshow', () => root.classList.remove('lt-cover'));

// Text that switches on like a fluorescent tube: a few strikes, then light.
export function flick(el, delay = 0) {
  if (!el) return;
  el.classList.remove('is-flick'); void el.offsetWidth;
  el.style.animationDelay = delay + 's';
  el.classList.add('is-flick');
}
