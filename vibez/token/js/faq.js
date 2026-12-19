// VIBEZ · Paper Studio · faq.html: the headline rises; answers open like a folded card (height and a little lift);
// the index marks the section you are reading with the pin's dot; the search keeps only the questions that match and
// marks the words; "Open help" opens the help panel (the film's man, js/helper.js).
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = document.querySelector('.fq-h');
if (reduced) h.classList.add('is-set');
else {
  const spans = [...h.querySelectorAll('.line > span')];
  spans.forEach((s, i) => s.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }], { duration: 1150, delay: 100 + i * 120, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
  setTimeout(() => h.classList.add('is-set'), 100 + spans.length * 120 + 700);
  // (11 Dec, the speed pass: from 1 %, not 0. Nothing to see, but the browser counts the lede from the first paint; faded
  // in from 0 it was counted once its fade began, 0.55 s on, Largest Contentful Paint)
  document.querySelectorAll('.fq-lede, .fq-act').forEach((el, i) => el.animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 1000, delay: 550 + i * 120, easing: 'ease-out', fill: 'backwards' }));
}

// ---------- answers open and close with their height
const qas = [...document.querySelectorAll('.qa')];
qas.forEach((d) => {
  const sum = d.querySelector('summary'), a = d.querySelector('.qa-a'), inner = a.firstElementChild;
  let anim = null;
  sum.addEventListener('click', (e) => {
    if (reduced) return;
    e.preventDefault();
    anim?.cancel();
    const open = !d.open;
    if (open) d.open = true;
    const h0 = open ? 0 : a.offsetHeight, h1 = open ? a.scrollHeight : 0;
    anim = a.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: open ? 560 : 380, easing: open ? 'cubic-bezier(.2, .8, .2, 1)' : 'cubic-bezier(.5, 0, .75, 0)' });
    if (open) inner.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 80, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' });
    anim.onfinish = () => { if (!open) d.open = false; anim = null; };
  });
});
// a link to a question (#q12) opens it
const openHash = () => { const t = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; if (t?.matches('.qa')) t.open = true; };
openHash(); addEventListener('hashchange', openHash);

// ---------- the index: the section you are reading
const links = [...document.querySelectorAll('.fq-index a')];
const secs = [...document.querySelectorAll('.fq-sec')];
const mark = () => {
  const y = innerHeight * 0.32;
  let cur = secs.find((s) => !s.hidden && s.getBoundingClientRect().bottom > y) || secs.filter(s=>!s.hidden).at(-1);
  links.forEach((l) => l.classList.toggle('is-here', l.dataset.sec === cur?.id));
  const on = links.find((l) => l.classList.contains('is-here'));
  if (on && matchMedia('(max-width: 760px)').matches) {
    const ol = on.parentElement.parentElement, r = on.getBoundingClientRect(), orr = ol.getBoundingClientRect();
    if (r.left < orr.left + 10 || r.right > orr.right - 10) ol.scrollTo({ left: ol.scrollLeft + r.left - orr.left - 24, behavior: reduced ? 'auto' : 'smooth' });
  }
};
let tk = false;
addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; mark(); }); } }, { passive: true });
mark();

// ---------- search
const input = document.querySelector('.fq-find input');
const none = document.querySelector('.fq-none');
const resultCount = document.querySelector('.fq-index .label');
resultCount.setAttribute('aria-live', 'polite');
// Keep searches for "cafes" and "cafés" equivalent. Highlight the original spelling.
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'");
const src = qas.map((d) => ({
  d,
  text: fold(d.querySelector('.qa-q').textContent + ' ' + d.querySelector('.qa-a').textContent),
  fields: [...d.querySelectorAll('.qa-q, .qa-a p')].map((el) => ({ el, copy: el.textContent, folded: fold(el.textContent) })),
}));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function highlight({ el, copy, folded }, re) {
  const parts = [];
  let at = 0;
  if (re) for (const match of folded.matchAll(re)) {
    const mark = document.createElement('mark');
    parts.push(copy.slice(at, match.index), mark);
    at = match.index + match[0].length;
    mark.textContent = copy.slice(match.index, at);
  }
  if (at || el.firstElementChild) el.replaceChildren(...parts, copy.slice(at));
}
let beforeSearch = null;
let timer = 0;
input.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const words = fold(input.value).trim().split(/\s+/).filter((w) => w.length > 1);
    const re = words.length ? new RegExp(words.map(esc).join('|'), 'g') : null;
    if (re && !beforeSearch) beforeSearch = new Set(qas.filter((d) => d.open));
    let shown = 0;
    src.forEach(({ d, text, fields }) => {
      const hit = !words.length || words.every((w) => text.includes(w));
      d.hidden = !hit; if (hit) shown++;
      fields.forEach((field) => highlight(field, re));
      if (beforeSearch) d.open = beforeSearch.has(d) || (!!re && hit && shown <= 2);
    });
    if (!re) beforeSearch = null;
    secs.forEach((s) => { s.hidden = !s.querySelector('.qa:not([hidden])'); });
    resultCount.textContent = shown + (shown === 1 ? ' question' : ' questions');
    links.forEach((l) => {
      const n = document.getElementById(l.dataset.sec).querySelectorAll('.qa:not([hidden])').length;
      l.classList.toggle('is-empty', !n);
      l.querySelector('.fq-n').textContent = String(n).padStart(2, '0');
    });
    none.hidden = shown > 0;
    mark();
  }, 120);
});

// ---------- the help panel
// (the launcher shows itself a few seconds after the page opens; asked sooner, the panel opens as soon as it is there)
const help = () => document.getElementById('vz-help');
document.querySelectorAll('.fq-ask').forEach((b) => b.addEventListener('click', () => {
  const go = () => { if (window.__helper?.open && !help()?.hidden) { window.__helper.open(); return true; } return false; };
  if (go()) return;
  if (!help()) { location.href = document.querySelector('.mast--token') ? 'company.html#contact' : 'https://adros.me/vibez/app/about.html#contact'; return; }
  b.setAttribute('aria-busy', 'true');
  const t0 = Date.now();
  const iv = setInterval(() => { if (go() || Date.now() - t0 > 8000) { clearInterval(iv); b.removeAttribute('aria-busy'); } }, 150);
}));

// (12 Dec) phones: the index (a row of chips) sticks under the masthead; then its paper runs on up behind the masthead to the top of the screen
// (css: .fq-index.is-stuck), so no strip of the page shows round it. Stuck = at (or past) its sticky top
{
  const el = document.querySelector('.fq-index');
  if (el) {
    let q = 0;
    const check = () => {
      q = 0;
      const cs = getComputedStyle(el);
      el.classList.toggle('is-stuck', cs.position === 'sticky' && el.getBoundingClientRect().top <= (parseFloat(cs.top) || 0) + 1);
    };
    const queue = () => { if (!q) q = requestAnimationFrame(check); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue, { passive: true });
    queue();
  }
}
