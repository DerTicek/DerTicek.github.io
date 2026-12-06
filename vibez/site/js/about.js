// VIBEZ · Paper Studio · about.html: the lead. The film's box opens (its full shot, played once); as each compartment
// fills in the film, a leader runs from it down out of the print to what that part of VIBEZ is (Social, Entertainment,
// Travel). The box is held open before the shot would close it. A click on the print plays it again.
// Reduced motion: the open box, still, with the three lines.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const h = document.querySelector('.ab-h');
const video = document.querySelector('.ab-box-video');
const lines = [...document.querySelectorAll('.ab-lead-line')];
const parts = [...document.querySelectorAll('.ab-parts p')];
const AT = [1.0, 1.62, 2.38];   // (s) when each compartment's things have landed in the film
const HOLD = 4.15;              // (s) the box is fully open; after this the shot closes it

// the leaders: down from the compartment, out under the print, across to the line's centre, down to it
const fig = document.querySelector('.ab-box'), plate = fig.querySelector('.plate');
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg'); svg.classList.add('ab-leads'); svg.setAttribute('aria-hidden', 'true');
const paths = lines.map(() => svg.appendChild(document.createElementNS(NS, 'path')));
fig.appendChild(svg);
let K = 0;
function layout() {
  const fr = fig.getBoundingClientRect(), pr = plate.getBoundingClientRect();
  svg.setAttribute('width', fr.width); svg.setAttribute('height', fr.height); svg.setAttribute('viewBox', `0 0 ${fr.width} ${fr.height}`);
  const yb = pr.bottom - fr.top + 20;
  lines.forEach((l, i) => {
    const x = pr.left - fr.left + pr.width * parseFloat(l.style.getPropertyValue('--x')) / 100, y = pr.top - fr.top + pr.height * 0.62;
    const cr = parts[i].getBoundingClientRect(), cxx = cr.left - fr.left + cr.width / 2, cy = parts[0].parentElement.getBoundingClientRect().top - fr.top - 8;
    const d = `M${x.toFixed(1)} ${y.toFixed(1)} V${yb.toFixed(1)} H${cxx.toFixed(1)} V${cy.toFixed(1)}`;
    const p = paths[i]; p.setAttribute('d', d);
    const len = p.getTotalLength(); p.style.strokeDasharray = `${len}`; p.style.strokeDashoffset = i < K ? '0' : `${len}`;
    p.dataset.len = len;
  });
}
const setK = (k) => {
  K = k;
  lines.forEach((l, i) => l.classList.toggle('is-on', i < k));
  parts.forEach((p, i) => p.classList.toggle('is-on', i < k));
  paths.forEach((p, i) => { p.style.strokeDashoffset = i < k ? '0' : (p.dataset.len || 999); });
};
layout();
addEventListener('resize', layout, { passive: true });
document.fonts?.ready.then(layout);

// the headline: its lines rise out of their baseline, then the stop lands
if (reduced) h.classList.add('is-set');
else {
  const spans = [...h.querySelectorAll('.line > span')];
  spans.forEach((s, i) => s.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }],
    { duration: 1150, delay: 120 + i * 120, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
  setTimeout(() => h.classList.add('is-set'), 120 + spans.length * 120 + 700);
  document.querySelectorAll('.ab-lede, .ab-where').forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, delay: 600 + i * 120, easing: 'ease-out', fill: 'backwards' }));
}

if (reduced) {
  video.poster = 'img/shell/box-open.jpg'; video.removeAttribute('src'); video.load(); setK(3);
} else {
  let raf = 0, held = false;
  const tick = () => {
    const t = video.currentTime;
    setK(AT.filter((a) => t >= a).length);
    if (t >= HOLD && !held) { held = true; video.pause(); }
    if (!video.paused) raf = requestAnimationFrame(tick);
  };
  video.addEventListener('play', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); });
  // the shot, re-encoded tagged (assets/film/site/box-full, the same frames as before: films agent), in this device's
  // best encode (site.js decides it within a moment of load)
  const ready = (window.VZ?.films?.ready || Promise.resolve()).then(() => {
    if (!video.src) { video.src = window.VZ?.films?.enc ? window.VZ.films.enc(video, video.dataset.src) : video.dataset.src; video.preload = 'auto'; }
  });
  const play = (from = null) => ready.then(() => { if (from !== null) { video.currentTime = from; held = false; } if (!held) video.play().catch(() => setK(3)); });
  // starts once the headline is up; pauses off screen, carries on when back
  let seen = false;
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting) { if (!seen) { seen = true; setTimeout(() => play(), 700); } else play(); }
    else video.pause();
  }, { threshold: 0.35 }).observe(video);
  video.closest('.plate').addEventListener('click', () => { setK(0); play(0); });
  video.addEventListener('error', () => setK(3));
}
