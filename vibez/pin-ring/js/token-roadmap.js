// VIBEZ · token-roadmap.html: the film's desk calendar (the plans shot), one sheet a quarter. The section holds still
// while you read on, and each sheet turns up over the spiral (towards you, over the top, gone behind), the next
// quarter's label ringed in teal as it shows, the way the film rings its dates. The film's own calendar stands beside
// it. The quarters above the headline jump to their sheet. Reduced motion: the five sheets lie side by side, all ringed.
import { initPage, reduced } from './token-pages.js';

initPage();
const { ScrollTrigger } = window;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const sec = document.querySelector('.rm');
const cal = sec.querySelector('.rm-cal');
const sheets = [...sec.querySelectorAll('.rm-sheet')];
const links = [...sec.querySelectorAll('.rm-index a')];
const N = sheets.length - 1;

if (reduced) {
  sheets.forEach((s) => s.classList.add('is-on'));
} else {
  sec.classList.add('is-flip');
  sheets.forEach((s, i) => {
    s.querySelector('.rm-rings')?.remove();
    const face = document.createElement('div'); face.className = 'rm-face';
    while (s.firstChild) face.appendChild(s.firstChild);
    const back = document.createElement('div'); back.className = 'rm-back'; back.setAttribute('aria-hidden', 'true');
    s.append(face, back);
    s.style.zIndex = String(10 + N - i);
  });
  const rings = document.createElement('div'); rings.className = 'rm-rings'; rings.setAttribute('aria-hidden', 'true');
  rings.style.zIndex = '30';
  cal.appendChild(rings);

  let active = -1;
  const setActive = (a) => {
    if (a === active) return;
    active = a;
    sheets.forEach((s, i) => s.classList.toggle('is-on', i === a));
    links.forEach((l, i) => l.classList.toggle('is-on', i === a));
  };
  const update = (p) => {
    let up = 0;
    sheets.forEach((s, i) => {
      if (i === N) return;
      const k = smooth((p - i - 0.16) / 0.68);
      const ang = k * 212;                                   // up towards you, over the rings, and behind
      s.style.transform = ang ? `rotateX(${ang.toFixed(2)}deg)` : '';
      // which side shows is set by hand too (Safari does not always honour backface-visibility inside the turn)
      const f = s.firstElementChild, b = s.lastElementChild, over = ang > 90;
      if (f._over !== over) { f._over = over; f.style.visibility = over ? 'hidden' : ''; b.style.visibility = over ? 'visible' : 'hidden'; }
      s.style.opacity = String(1 - smooth((ang - 150) / 56));
      s.style.visibility = ang >= 206 ? 'hidden' : '';
      s.style.setProperty('--dim', (Math.sin(Math.min(ang, 180) * Math.PI / 180) * 0.1).toFixed(3));
      if (ang > 90) up = i + 1;
    });
    setActive(up);
  };
  const st = ScrollTrigger.create({
    trigger: sec, start: 'top top', end: () => `+=${Math.round(innerHeight * 0.8 * N)}`,
    pin: sec.querySelector('.rm-in'), anticipatePin: 1,
    onUpdate: (self) => update(self.progress * N),
  });
  update(0);
  // the quarters jump to their sheet (resting full on, mid-way between turns)
  links.forEach((l, i) => l.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    const y = st.start + (st.end - st.start) * (i / N);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.2 }); else scrollTo({ top: y, behavior: 'smooth' });
  }, true));
  // the first ring draws once the headline has landed
  setTimeout(() => sheets[0].classList.contains('is-on') || setActive(0), 900);
}
