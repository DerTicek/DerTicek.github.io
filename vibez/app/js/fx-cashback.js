// VIBEZ · Paper Studio · home · 06 Cashback: the film's things, out of focus behind its print (fx-cashback, 7 Dec 2026).
//
// Adrian: "create an effect where it seems like the objects currently on the video are behind the card but blurred and
// bigger/zoomed in". Since 8 Dec this is one use of fx-echo (js/fx-echo.js: the effect, made reusable for any print;
// NOTES-fx-echo.md), with the numbers measured for this film. index.html's wiring is unchanged.
//
// Variants (?fxcb=a|b|c, a is the default; ?fxcb=off for none):
//   a  soft focus      the things three times their size, evenly out of focus
//   b  depth of field  the same, but sharper near the print and softer further out (the plane drawn twice: the sharper
//                      copy masked close round the print over the softer one)
//   c  close-up        the things four and a half times their size: the cloche looms over the print, colour and light
// Hooks: window.__fxcb has the counters (tests); ?fxehud puts them on the page.

import { beat } from './fx-echo.js';

const Q = new URLSearchParams(location.search);
const MODE = (Q.get('fxcb') || 'a').toLowerCase();

// the planes, in print units (W: the print's width, H: its height): z how much bigger the film's things are, res the
// plane's canvas width, d the lens (how far out of focus, a fraction of W), ext how far past the print it reaches
// before it has faded into the paper ([left, right, up and down]: W, W, H), par how far it moves with the eye, a its
// strength
const VARIANTS = {
  a: { planes: [{ z: 3, res: 176, d: 0.045, ext: [0.95, 0.75, 0.34], par: 1, a: 1 }], push: 0.06 },
  b: { planes: [
    { z: 3, res: 160, d: 0.11, ext: [1.05, 0.8, 0.38], par: 1, a: 1 },
    { z: 3, res: 192, d: 0.014, ext: [0.34, 0.3, 0.1], par: 1, a: 1 },
  ], push: 0.06 },
  c: { planes: [{ z: 4.6, res: 160, d: 0.065, ext: [1.15, 0.8, 0.36], par: 1, a: 1 }], push: 0.08 },
};

const V = VARIANTS[MODE];
if (V) {
  // the film's things, measured on its frames (spend-act, spend-rest): their middle at 50 %, 60 % of the picture
  const E = beat('cashback', { ...V, focus: [0.5, 0.6], room: '#C77E69', flowDown: 0.12 },
    { mode: MODE, cls: `fxcb fxcb-${MODE}`, mcls: 'fxcb-m', ccls: 'fxcb-c' });
  if (E) window.__fxcb = E.stats;
}
