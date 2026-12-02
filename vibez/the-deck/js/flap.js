// Split-flap cells, built like the real module. Two fixed half-cards sit on the axle; the flaps that move are
// two-sided leaves. A leaf carries the top half of the old character on its face and the bottom half of the new one
// on its back, and turns 180 degrees on the axle: slow off the top stop, fastest at the bottom, where the last one
// hits the stop and kicks back. A leaf has thickness (its edge shows as it passes horizontal), light and shadow
// follow its angle, and the next leaf is released before the one in front lands, like a drum turning.
// Web Animations only; no frame loop. Shared by index.html and token.html.

export const DRUM_UPPER = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789£+-.,:/&?—→';
export const DRUM_LOWER = ' abcdefghijklmnopqrstuvwxyz';

const FALL = 'cubic-bezier(.5,0,.86,.46)';     // gravity: leaves the stop slowly and accelerates all the way down
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const show = c => (c === ' ' ? ' ' : c);
const LEAF =
  '<span class="fl-h fl-t fl-fr"><span class="fl-g"></span><i></i></span>' +
  '<span class="fl-h fl-b fl-bk"><span class="fl-g"></span><i></i></span>' +
  '<span class="fl-ed"></span>';

let clackHook = null;               // optional: called on every leaf landing (sound, counters)
export const onClack = fn => { clackHook = fn; };

export class Flap {
  constructor(ch = ' ', { drum = DRUM_UPPER } = {}) {
    this.drum = drum;
    this.cur = ch;
    this.token = 0;
    this.z = 0;
    this.pool = [];                 // leaf elements, made on first use (a cell that never flips has none)
    this.flying = new Set();        // promises of the leaves in the air
    const el = (this.el = document.createElement('span'));
    el.className = 'fl';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<span class="fl-h fl-t"><span class="fl-g"></span><i></i></span>' +
      '<span class="fl-h fl-b"><span class="fl-g"></span><i></i></span>';
    const [t, b] = el.children;
    Object.assign(this, { T: t.firstChild, B: b.firstChild, Ts: t.lastChild, Bs: b.lastChild });
    this.set(ch);
  }
  set(ch) {
    this.token++;
    this.pool.forEach(L => this.park(L));
    this.flying.clear();
    [this.Ts, this.Bs].forEach(s => s.getAnimations().forEach(a => a.cancel()));
    this.cur = ch;
    this.T.textContent = this.B.textContent = show(ch);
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
  idle() { return Promise.all([...this.flying]); }
  // gap: when the next leaf is released, as a fraction of a leaf's fall
  async flipTo(to, { delay = 0, step = 62, steps = 6, gap = 0.55 } = {}) {
    const tok = ++this.token;
    if (delay) await wait(delay);
    await this.idle();                           // leaves already in the air always land first
    if (tok !== this.token) return;
    if (reduce.matches) { this.set(to); return; }
    const seq = this.path(to, steps);
    let from = this.cur;
    for (let i = 0; i < seq.length; i++) {
      if (tok !== this.token) return;
      const last = i === seq.length - 1;
      const landed = this.drop(from, seq[i], last ? step * 1.5 : step, last);
      from = seq[i];
      await (last ? landed : wait(step * gap));
    }
  }
  leaf() {
    let L = this.pool.find(l => !l.busy);
    if (!L) {
      const el = document.createElement('span');
      el.className = 'fl-leaf';
      el.innerHTML = LEAF;
      this.el.appendChild(el);
      const [fr, bk] = el.children;
      L = { el, F: fr.firstChild, K: bk.firstChild, Fs: fr.lastChild, Ks: bk.lastChild, anims: [], busy: false };
      this.pool.push(L);
    }
    L.busy = true;
    return L;
  }
  park(L) {
    L.anims.forEach(a => a.cancel());
    L.anims = [];
    L.el.classList.remove('on');
    L.busy = false;
  }
  // one leaf falls from `a` to `ch`; resolves when it has landed (and, for the last one, settled)
  drop(a, ch, d, last) {
    const L = this.leaf();
    L.F.textContent = show(a);
    L.K.textContent = show(ch);
    this.T.textContent = show(ch);               // the next card in the stack shows as this one falls away
    L.el.style.zIndex = 2 + (++this.z % 50);     // a later leaf lies on top of an earlier one
    L.el.classList.add('on');
    const o = { duration: d, easing: FALL, fill: 'forwards' };
    const spin = L.el.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-180deg)' }], o);
    L.anims = [
      spin,
      // the face tips up into the light; the back comes round out of shadow
      L.Fs.animate([{ opacity: 0 }, { opacity: 0.14, offset: 0.5 }, { opacity: 0.14 }], o),
      L.Ks.animate([{ opacity: 0.78 }, { opacity: 0.78, offset: 0.5 }, { opacity: 0.2, offset: 0.82 }, { opacity: 0 }], o),
    ];
    // the newly bared top starts in the leaf's shadow; the leaf's shadow grows over the bottom card before it lands
    const bs = parseFloat(getComputedStyle(this.Bs).opacity) || 0;
    this.Ts.animate([{ opacity: 0.5 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], { duration: d, easing: FALL });
    this.Bs.animate([{ opacity: bs }, { opacity: 0.4, offset: 0.5 }, { opacity: 0.66 }], { duration: d, easing: FALL });
    const p = spin.finished.then(() => {
      this.B.textContent = show(ch);
      this.cur = ch;
      clackHook && clackHook(last);
      if (!last) { this.park(L); return; }
      // the last leaf hits the stop and kicks back a few degrees before it settles
      const k = L.el.animate(
        [{ transform: 'rotateX(-180deg)' }, { transform: 'rotateX(-165deg)', offset: 0.32 }, { transform: 'rotateX(-180deg)', offset: 0.62 },
         { transform: 'rotateX(-176deg)', offset: 0.8 }, { transform: 'rotateX(-180deg)' }],
        { duration: 240, easing: 'cubic-bezier(.3,.6,.4,1)' }
      );
      L.anims.push(k);
      return k.finished.then(() => this.park(L));
    }).catch(() => {});                          // set() cancelled it mid-air
    this.flying.add(p);
    p.then(() => this.flying.delete(p));
    return p;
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
  flip(s, { stagger = 28, delay = 0, step = 62, minSteps = 3, maxSteps = 7, gap, only = null } = {}) {
    this.text = s;
    const chars = [...this.pad(s)];
    const jobs = chars.map((ch, i) => {
      if (only && !only(i)) return null;
      const c = this.cells[i];
      const steps = minSteps + Math.floor(Math.random() * (maxSteps - minSteps + 1));
      return c.flipTo(ch, { delay: delay + i * stagger + Math.random() * 14, step: step * (0.85 + Math.random() * 0.3), steps, gap });
    });
    return Promise.all(jobs.filter(Boolean));
  }
}
