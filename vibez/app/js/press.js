// VIBEZ · Paper Studio · the press kit (press.html): the Vault's paper, read on the page itself (js/vault-live.js makes it
// move: the colours copy, the type can be tried). In the Vault a paper scrolls in its own box; here the window is that box
import { enhance } from './vault-live.js';
const art = document.querySelector('.pr-paper .vl');
if (art) enhance(art, { root: document, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }).start();
