// VIBEZ · Paper Studio · the app site's token page (token.html, css/app-token.css). The headline rises; the boarding pass
// leans to the pointer and slides in under the coin; its stub gives as you point at it. The coin is the rewards page's
// own medallion (js/stage-chapters.js, mounted by js/paper-stage.js; without WebGL its still picture stays).
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const h = $('.at-h1'), pass = $('.at-pass'), card = $('.at-pass-in'), lead = $('.at-lead');
if (RM) h.classList.add('is-set');
else {
  const lines = [...h.querySelectorAll('.line > span')];
  lines.forEach((s, i) => s.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }], { duration: 1150, delay: 100 + i * 120, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
  setTimeout(() => h.classList.add('is-set'), 100 + lines.length * 120 + 700);
  document.querySelectorAll('.at-lede, .at-act, .at-risk').forEach((el, i) => el.animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 1000, delay: 550 + i * 110, easing: 'ease-out', fill: 'backwards' }));
  pass.animate([{ transform: 'translate(-16%, 34%) rotate(-13deg)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], { duration: 1250, delay: 620, easing: 'cubic-bezier(.2, .95, .25, 1)', fill: 'backwards' });
  if (matchMedia('(pointer: fine)').matches) {
    const lim = (v) => Math.max(-1, Math.min(1, v));
    lead.addEventListener('pointermove', (e) => {
      const r = pass.getBoundingClientRect();
      card.style.setProperty('--ry', `${(lim((e.clientX - r.left) / r.width * 2 - 1) * 8 - 2).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(lim(1 - (e.clientY - r.top) / r.height * 2) * 7 + 4).toFixed(2)}deg`);
    }, { passive: true });
    lead.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
  }
}
