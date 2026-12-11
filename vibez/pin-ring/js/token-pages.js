// VIBEZ · Paper Studio · the token site's four pages: what they share. The page's headline rises and its mint stop
// lands, the ground turns from the rose paper to the bone paper as the page's sections pass (paper.js groundChapters);
// the shell (js/site.js, loaded first) does the rest: smooth scroll, section headlines (.reveal), loops on screen only.
// And the film's coin (js/token-coins-data.js, rendered from the film's own model) is drawn
// on canvases: coins in front, their shadows multiplied into the paper.
import { groundChapters } from './paper.js';
import { COINS } from './token-coins-data.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const embed = new URLSearchParams(location.search).has('embed');
const { gsap, ScrollTrigger } = window;
document.documentElement.classList.add('js');
gsap.registerPlugin(ScrollTrigger);
if (window.SplitText) gsap.registerPlugin(window.SplitText);

export const GROUNDS = { rose: '#C77E69', bone: '#ECE6D9', teal: '#076D72' };

export function initPage() {
  // the page's head: lines rise out of their baselines, then the stop lands
  const h1 = document.querySelector('.tp-h1');
  if (h1) {
    const stop = h1.querySelector('.stop');
    const land = () => { if (stop) { stop.classList.remove('is-pending'); stop.classList.add('is-landed'); } h1.classList.add('is-set'); };
    if (reduced) land();
    else {
      if (stop) stop.classList.add('is-pending');
      gsap.from(h1.querySelectorAll('.line > span'), { yPercent: 110, duration: 1.15, ease: 'expo.out', stagger: 0.11, delay: 0.12 });
      gsap.delayedCall(0.95, land);
      // (11 Dec, the speed pass: from 1 %, not 0. Nothing to see, but the browser counts the copy as there from the first
      // paint; faded in from 0 it was first counted once its fade ended, and the headline's rise, Largest Contentful Paint)
      gsap.fromTo('.tp-head .tp-fade', { opacity: 0.01, y: 10 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out', stagger: 0.07, delay: 0.5 });
    }
  }
  const chapters = [...document.querySelectorAll('[data-ground]')].map((el) => ({ el, color: GROUNDS[el.dataset.ground] }));
  groundChapters(chapters, GROUNDS[document.body.dataset.ground || 'rose']);
  // while the paper turns from rose to bone, the rose sections' light type would be left on a light ground: past half
  // way it darkens with the paper (and lightens again on the way back up)
  const turn = chapters.find((c) => c.el.dataset.ground === 'bone');
  if (turn) {
    let light = null;
    const check = () => {
      const top = turn.el.getBoundingClientRect().top, vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.62 - top) / (vh * 0.42)));
      const on = p > 0.45;
      if (on !== light) { light = on; document.body.classList.toggle('is-paper', on); }
    };
    gsap.ticker.add(check); check();
  }
}

// ---------------------------------------------------------------------------------------------------- the coin
const load = (src) => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
let sheets = null;
export function loadCoins() {
  if (!sheets) {
    sheets = Promise.all(['flat', 'tumble', 'wobble', 'shadow'].map((k) => load(COINS[k].src))).then(([flat, tumble, wobble, shadow]) => ({ flat, tumble, wobble, shadow }));
  }
  return sheets;
}

// a coin's size on screen: s = CSS px per sheet px; w = the coin's width in CSS px
export const coinScale = (w) => w / (2 * COINS.r * COINS.flat.ppm);
// how far one coin raises a stack, in CSS px, at scale s
export const coinStep = (s) => COINS.thick * Math.cos(COINS.elev * Math.PI / 180) * COINS.flat.ppm * s;
// how far up the screen a point h metres above the paper is (for a coin in the air)
export const liftPx = (h, s) => h * Math.cos(COINS.elev * Math.PI / 180) * COINS.flat.ppm * s;

// draw frame i of a family ('flat', 'tumble', 'wobble') with its anchor at (x, y), at scale s
export function drawCoin(ctx, im, kind, i, x, y, s, alpha = 1) {
  const d = COINS[kind];
  const k = ((i % d.n) + d.n) % d.n;
  const sx = (k % d.cols) * d.cw, sy = Math.floor(k / d.cols) * d.ch;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(im[kind], sx, sy, d.cw, d.ch, x - d.ax * s, y - d.ay * s, d.cw * s, d.ch * s);
  if (alpha !== 1) ctx.globalAlpha = 1;
}

// the shadow sheet tinted with the ground's shadow colour (once per tint); drawn on a multiply canvas
const tinted = new Map();
export function shadowSheet(im, rgb) {
  if (tinted.has(rgb)) return tinted.get(rgb);
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${rgb})`; x.fillRect(0, 0, c.width, c.height);
  tinted.set(rgb, c);
  return c;
}
// the shadow of a stack of n coins (1 .. 25) standing at (x, y); the coin sheets are 300 px a metre, the shadows 120
export function drawShadow(ctx, sheet, n, x, y, s, alpha = 1) {
  const d = COINS.shadow;
  const k = Math.max(0, Math.min(d.n - 1, n - 1));
  const r = s * COINS.flat.ppm / d.ppm;
  const sx = (k % d.cols) * d.cw, sy = Math.floor(k / d.cols) * d.ch;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sheet, sx, sy, d.cw, d.ch, x - d.ax * r, y - d.ay * r, d.cw * r, d.ch * r);
  ctx.globalAlpha = 1;
}

// a canvas sized to its box at the screen's pixel density; returns { ctx, w, h, fit() }
export function fitCanvas(cv) {
  const o = { cv, ctx: cv.getContext('2d'), w: 0, h: 0 };
  o.fit = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    o.w = r.width; o.h = r.height;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    o.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.ctx.imageSmoothingQuality = 'high';
  };
  o.fit();
  return o;
}

export const COIN = COINS;
// a small, seeded random (the same stacks on every visit)
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
