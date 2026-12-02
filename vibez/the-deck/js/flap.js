// Split-flap cells. Each cell is two static halves plus two leaves that rotate on a hinge
// (top leaf falls 0 -> -90deg, bottom leaf lands 90 -> 0deg with a small rebound).
// Web Animations only; no frame loop. Shared by index.html and token.html.

export const DRUM_UPPER = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789£+-.,:/&?—→';
export const DRUM_LOWER = ' abcdefghijklmnopqrstuvwxyz';

const FALL = 'cubic-bezier(.55,0,.95,.55)';   // gravity: slow off the top stop, quick through vertical
const DROP = 'cubic-bezier(.25,.45,.6,1)';     // keeps the speed it had, hits the bottom stop
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const show = c => (c === ' ' ? ' ' : c);

let clackHook = null;               // optional: called on every leaf landing (sound, counters)
export const onClack = fn => { clackHook = fn; };

export class Flap {
  constructor(ch = ' ', { drum = DRUM_UPPER } = {}) {
    this.drum = drum;
    this.cur = ch;
    this.token = 0;
    this.pending = null;
    const el = (this.el = document.createElement('span'));
    el.className = 'fl';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<span class="fl-h fl-t"><span class="fl-g"></span></span>' +
      '<span class="fl-h fl-b"><span class="fl-g"></span></span>' +
      '<span class="fl-h fl-t fl-leaf fl-lt"><span class="fl-g"></span><i></i></span>' +
      '<span class="fl-h fl-b fl-leaf fl-lb"><span class="fl-g"></span><i></i></span>';
    const [t, b, lt, lb] = el.children;
    Object.assign(this, { T: t.firstChild, B: b.firstChild, LT: lt, LB: lb, LTg: lt.firstChild, LBg: lb.firstChild, LTs: lt.lastChild, LBs: lb.lastChild });
    this.set(ch);
  }
  set(ch) {
    this.token++;
    this.cur = ch;
    this.T.textContent = this.B.textContent = show(ch);
    this.LT.style.visibility = this.LB.style.visibility = 'hidden';
  }
  // the characters the drum passes on its way to `to` (always forward, like the real thing);
  // long trips are shortened to their last few flaps so a board settles in under a second
  path(to, max) {
    const d = this.drum, a = d.indexOf(this.cur), b = d.indexOf(to);
    if (to === this.cur) return [];
    if (a < 0 || b < 0) return [to];
    const seq = [];
    for (let i = (a + 1) % d.length; ; i = (i + 1) % d.length) { seq.push(d[i]); if (i === b) break; }
    return seq.length > max ? seq.slice(-max) : seq;
  }
  async flipTo(to, { delay = 0, step = 62, steps = 6 } = {}) {
    const tok = ++this.token;
    if (delay) await wait(delay);
    await this.pending;                          // a leaf already in motion always lands first
    if (tok !== this.token) return;
    if (reduce.matches) { this.set(to); return; }
    const seq = this.path(to, steps);
    for (let i = 0; i < seq.length; i++) {
      if (tok !== this.token) return;
      const last = i === seq.length - 1;
      this.pending = this.step(seq[i], last ? step * 1.5 : step, last);
      await this.pending;
    }
  }
  step(ch, d, last) {
    return new Promise(res => {
      const a = this.cur, half = d / 2;
      this.T.textContent = show(ch);               // the new top is revealed as the leaf falls
      this.LTg.textContent = show(a);
      this.LBg.textContent = show(ch);
      this.LT.style.visibility = 'visible';
      this.LB.style.visibility = 'visible';
      this.LB.style.transform = 'rotateX(90deg)';
      const k1 = this.LT.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: half, easing: FALL, fill: 'forwards' });
      this.LTs.animate([{ opacity: 0 }, { opacity: 0.55 }], { duration: half, easing: FALL });
      k1.finished.then(() => {
        this.LT.style.visibility = 'hidden';
        k1.cancel();
        const k2 = this.LB.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: half, easing: DROP, fill: 'forwards' });
        this.LBs.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: half, easing: DROP });
        k2.finished.then(() => {
          this.B.textContent = show(ch);
          this.cur = ch;
          clackHook && clackHook(last);
          if (last) {
            // the leaf hits the stop and kicks back a few degrees before it settles
            const k3 = this.LB.animate(
              [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(14deg)', offset: 0.35 }, { transform: 'rotateX(0deg)', offset: 0.7 }, { transform: 'rotateX(3deg)', offset: 0.85 }, { transform: 'rotateX(0deg)' }],
              { duration: 210, easing: 'cubic-bezier(.3,.6,.4,1)' }
            );
            k3.finished.then(() => { this.LB.style.visibility = 'hidden'; k2.cancel(); res(); });
          } else { this.LB.style.visibility = 'hidden'; k2.cancel(); res(); }
        });
      });
    });
  }
}

// A row of cells that shows a string (padded/cut to `len`).
export class FlapLine {
  constructor(host, len, { drum = DRUM_UPPER, text = '' } = {}) {
    this.len = len;
    this.host = host;
    this.cells = Array.from({ length: len }, () => new Flap(' ', { drum }));
    this.cells.forEach(c => host.appendChild(c.el));
    if (text) this.set(text);
  }
  pad(s) { return (s + ' '.repeat(this.len)).slice(0, this.len); }
  set(s) { [...this.pad(s)].forEach((ch, i) => this.cells[i].set(ch)); this.text = s; }
  // stagger: left to right; jitter gives every cell its own number of flaps so the line settles unevenly
  flip(s, { stagger = 28, delay = 0, step = 62, minSteps = 3, maxSteps = 7, only = null } = {}) {
    this.text = s;
    const chars = [...this.pad(s)];
    const jobs = chars.map((ch, i) => {
      if (only && !only(i)) return null;
      const c = this.cells[i];
      const steps = minSteps + Math.floor(Math.random() * (maxSteps - minSteps + 1));
      return c.flipTo(ch, { delay: delay + i * stagger + Math.random() * 14, step: step * (0.85 + Math.random() * 0.3), steps });
    });
    return Promise.all(jobs.filter(Boolean));
  }
}
