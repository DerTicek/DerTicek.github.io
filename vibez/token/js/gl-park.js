// VIBEZ · Paper Studio · gl-park (13 Dec 2026): on phones, a WebGL scene far off the screen gives its GPU memory back.
//
// (13 Dec, Adrian on his iPhone: "when i scroll down quickly on my iphone on the app page it crashes and says A problem
// repeatedly occurred". The phone's own log: Safari's page was ended for memory at 1554 MB. Measured on his phone: a
// fast scroll took the app page from 270 MB to over 2 GB in four seconds, because every scene passed stays alive: the
// favourites map alone added 245 MB.) A scene more than two and a half screens away loses its context on purpose
// (WEBGL_lose_context: the drawing buffers, the textures and the programs go); within a screen and a half it is given
// back, and three.js uploads its textures again from the pictures it kept (it handles the lost and restored events
// itself; the module only draws again). The gap between the two keeps a scroll that rests near the edge from flipping.
// Phones only (js/phone-gate.js): a desktop has the memory. ?glpark=0 turns it off (tests).

import { PHONE } from './phone-gate.js';

const OFF = new URLSearchParams(location.search).get('glpark') === '0';

export function glPark(gl, el, { onRestore } = {}) {
  if (!PHONE || OFF || !gl || !el) return;
  const ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) return;
  let parked = false;
  const away = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting && !parked && !gl.isContextLost()) { parked = true; ext.loseContext(); }
  }, { rootMargin: '250% 0px' });
  const back = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && parked) { parked = false; ext.restoreContext(); }
  }, { rootMargin: '150% 0px' });
  away.observe(el);
  back.observe(el);
  if (onRestore) gl.canvas.addEventListener('webglcontextrestored', () => onRestore());
}
