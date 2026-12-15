/* VIBEZ · Paper Studio · the Vault: a paper, live (8 Dec 2026). The client: "do something totally different with the
   whitepaper, tokenomics and other documents ... live/interactive with great animations"; Adrian: "make the Vault docs
   interactive and turn off the PDF download".

   The reader (js/vault.js) puts a paper's document (docs/live/<id>.html, built by tools/vault/build.py from
   docs/papers/<id>.md) into the room and calls enhance(). Everything in the document is real text and works without
   this file; this file makes it move with the reading:
   - each section sets itself as it comes up: its rule draws, its headline rises and the pin's dot lands on its full
     stop (the site's own headline motion), then its blocks come up in light, one after another;
   - numbers count up to their published value when they arrive (the value as written is always what stays);
   - the figures build in place and answer the pointer, a tap and the keyboard: the allocation (coins, stacks, a bar),
     the roadmap's line (drawn by the reading, each quarter ringed in teal pen as on the token Roadmap's calendar), the
     quarters to scrub, the four steps, earn and spend, the findings by severity, the clauses that open and close, the
     colours to copy and the type to try.
   Reduced motion: everything is there at once, nothing counts or draws; the figures still answer. */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const fmt = (n, comma) => (comma ? Math.round(n).toLocaleString('en-GB') : String(Math.round(n)));

// ---------------------------------------------------------------------------------------------------- count-up
function countUp(el, reduced) {
  if (reduced || el.dataset.counted) return;
  el.dataset.counted = '1';
  const to = parseFloat(el.dataset.count), pre = el.dataset.pre || '', post = el.dataset.post || '', comma = el.dataset.comma === '1';
  const final = el.textContent;
  if (!(to > 0)) return;
  // hold the final width, so nothing beside it moves while the digits run
  el.style.display = 'inline-block'; el.style.minWidth = `${el.getBoundingClientRect().width}px`;
  const dur = to >= 1e6 ? 1500 : 1100, t0 = performance.now();
  const tick = (now) => {
    const t = clamp((now - t0) / dur, 0, 1);
    el.textContent = t < 1 ? pre + fmt(to * easeOut(t), comma) + post : final;
    if (t < 1) requestAnimationFrame(tick); else { el.style.minWidth = ''; el.style.display = ''; }
  };
  el.textContent = pre + '0' + post;
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------------------------------- the figures
const FIG = {};

// the allocation: a coin for every 1% (grid), four stacks, or one bar. Point at a share (its coins, its stack, its row
// or its key), tap it, or focus its button: it lifts, the rest steps back, and the readout measures it
FIG.coins = (el, { on, reduced }) => {
  const shares = [...el.querySelectorAll('.vl-share')];
  const all = [...el.querySelectorAll('[data-k]')].filter((n) => !n.matches('.vl-share'));
  const read = el.querySelector('.vl-coin-read');
  const base = read?.innerHTML;
  const total = +el.dataset.total || 0, unit = el.dataset.unit || '';
  let info = [];
  try { info = JSON.parse(el.dataset.shares); } catch (_) { return null; }
  let pinned = null, now = null;
  const pick = (k) => {
    if (k === now) return;
    now = k;
    el.classList.toggle('has-pick', k != null);
    all.forEach((n) => n.classList.toggle('is-pick', k != null && n.dataset.k === String(k)));
    shares.forEach((b) => b.setAttribute('aria-pressed', String(pinned != null && b.dataset.k === String(pinned))));
    if (!read) return;
    if (k == null) { read.innerHTML = base; return; }
    const s = info[k], tok = Math.round(total * s.pct / 100).toLocaleString('en-GB');
    if (read.classList.contains('sm')) read.textContent = `${s.name}: ${s.pct}% of the supply, ${tok} ${unit}.`;
    else read.innerHTML = `<p class="big"><span class="v">${s.pct}%</span> ${s.name}</p><p class="sm">${tok} ${unit}${s.about ? ` · ${s.about}` : ''}</p>`;
  };
  const kOf = (t) => { const n = t.closest?.('[data-k]'); return n && el.contains(n) ? +n.dataset.k : null; };
  on(el, 'pointerover', (e) => { if (e.pointerType === 'mouse') pick(kOf(e.target) ?? pinned); });
  on(el, 'pointerleave', (e) => { if (e.pointerType === 'mouse') pick(pinned); });
  on(el, 'click', (e) => {
    const k = kOf(e.target);
    if (k == null || (e.target.closest('.vl-table') && !e.target.closest('.vl-share'))) return;
    pinned = pinned === k ? null : k;
    now = undefined; pick(pinned);
  });
  shares.forEach((b) => {
    on(b, 'focus', () => pick(+b.dataset.k));
    on(b, 'blur', () => pick(pinned));
  });
  // the stacks' coins rise one after another, bottom first
  // (each a hair off true, the way a real stack stands)
  el.querySelectorAll('.vl-stack-coins').forEach((st) => [...st.children].forEach((c, j) => {
    c.style.setProperty('--j', j);
    c.style.setProperty('--x', `${(((j * 7919) % 11) / 10 - .5) * 3.2}px`);
  }));
  return {
    build: () => {
      el.classList.add('is-built');
      el.querySelectorAll('.vl-coin-read .v').forEach((v) => { v.dataset.count = v.textContent.replace('%', ''); v.dataset.post = '%'; countUp(v, reduced); });
    },
  };
};

// the roadmap: the line is drawn by the reading (it reaches as far as you have read), each quarter is ringed in teal pen
// as the line reaches it, and its milestones are set down on the paper one by one
FIG.timeline = (el, { root }) => {
  const line = el.querySelector('.vl-tl-line'), fill = line?.firstElementChild;
  const qs = [...el.querySelectorAll('.vl-tl-q')];
  return {
    scroll: () => {
      if (!line) return;
      const rr = root.getBoundingClientRect(), lr = line.getBoundingClientRect();
      if (lr.bottom < rr.top - 200 || lr.top > rr.bottom + 200) return;
      const at = rr.top + rr.height * 0.62;
      fill.style.transform = `scaleY(${clamp((at - lr.top) / Math.max(1, lr.height), 0, 1).toFixed(4)})`;
      qs.forEach((q) => { if (!q.classList.contains('is-on') && q.querySelector('.vl-tl-dot').getBoundingClientRect().top < at) q.classList.add('is-on'); });
    },
    still: () => { if (fill) fill.style.transform = 'none'; qs.forEach((q) => q.classList.add('is-on')); },
  };
};

// the quarters to scrub: drag the handle (or the rail, or tap a quarter; arrow keys on the handle); the quarter under it
// shows its milestones, and the release lane under the rail waits for the schedule
FIG.release = (el, { on, reduced }) => {
  let data;
  try { data = JSON.parse(el.dataset.q); } catch { return null; }
  const N = data.length;
  const track = el.querySelector('.vl-rel-track'), rail = el.querySelector('.vl-rel-rail'), handle = el.querySelector('.vl-rel-handle');
  const fillEl = el.querySelector('.vl-rel-fill'), ticks = [...el.querySelectorAll('.vl-rel-tick')];
  const when = el.querySelector('.vl-rel-read .when'), items = el.querySelector('.vl-rel-items');
  track.hidden = false;
  el.classList.add('is-live');
  let p = 0, cur = -1, anim = 0, goal = 0;   // goal: where the handle is going (keys step on from there)
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const show = (i) => {
    if (i === cur) return;
    cur = i;
    const [label, its] = data[i];
    const [q, y] = label.split(' ');
    when.innerHTML = `<span class="q">${esc(q)}</span> <span class="y">${esc(y)}</span>`;
    items.innerHTML = its.map((t, j) => `<li style="--j:${j}">${esc(t)}</li>`).join('');
    items.classList.remove('is-in'); void items.offsetWidth; items.classList.add('is-in');
    handle.setAttribute('aria-valuenow', i);
    handle.setAttribute('aria-valuetext', `${label}: ${its.join(', ')}`);
    ticks.forEach((t, k) => { t.classList.toggle('is-cur', k === i); t.classList.toggle('is-past', k < i); });
  };
  const set = (v) => {
    p = clamp(v, 0, N - 1);
    const x = N > 1 ? p / (N - 1) : 0;
    el.style.setProperty('--p', x.toFixed(4));
    show(Math.round(p));
  };
  const glide = (to) => {
    cancelAnimationFrame(anim);
    goal = to;
    if (reduced) { set(to); return; }
    const from = p, t0 = performance.now(), d = 260 + Math.abs(to - from) * 120;
    const step = (now) => { const t = clamp((now - t0) / d, 0, 1); set(from + (to - from) * easeOut(t)); if (t < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };
  const fromX = (x) => { const r = rail.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * (N - 1); };
  let drag = null;
  const down = (e) => {
    if (e.button) return;
    cancelAnimationFrame(anim);
    drag = e.pointerId; handle.setPointerCapture(e.pointerId);
    el.classList.add('is-drag', 'is-used');
    set(fromX(e.clientX));
    handle.focus({ preventScroll: true });
    e.preventDefault();
  };
  on(handle, 'pointerdown', down);
  on(rail, 'pointerdown', down);
  on(handle, 'pointermove', (e) => { if (drag === e.pointerId) set(fromX(e.clientX)); });
  const up = (e) => { if (drag !== e.pointerId) return; drag = null; el.classList.remove('is-drag'); glide(Math.round(p)); };
  on(handle, 'focus', () => { goal = Math.round(p); });
  on(handle, 'pointerup', up); on(handle, 'pointercancel', up);
  on(handle, 'keydown', (e) => {
    const k = e.key; let to = null;
    if (k === 'ArrowRight' || k === 'ArrowUp') to = goal + 1;
    else if (k === 'ArrowLeft' || k === 'ArrowDown') to = goal - 1;
    else if (k === 'Home' || k === 'PageDown') to = 0;
    else if (k === 'End' || k === 'PageUp') to = N - 1;
    if (to == null) return;
    e.preventDefault(); e.stopPropagation(); el.classList.add('is-used'); glide(clamp(to, 0, N - 1));
  });
  ticks.forEach((t) => on(t, 'click', () => { el.classList.add('is-used'); glide(+t.dataset.i); }));
  set(0);
  return { build: () => el.classList.add('is-built') };
};

FIG.steps = (el) => ({ build: () => el.classList.add('is-built') });
FIG.stats = (el, { reduced }) => ({ build: () => el.querySelectorAll('[data-count]').forEach((n) => countUp(n, reduced)) });
FIG.lockups = (el) => ({ build: () => el.classList.add('is-built') });
FIG.stills = (el) => ({ build: () => el.classList.add('is-built') });

// earn and spend: each way a token comes in is drawn to the coin, and from the coin to each way it is spent; point at one
// and its line comes forward
FIG.flow = (el, { on, reduced }) => {
  const svg = el.querySelector('.vl-flow-svg'), coin = el.querySelector('.vl-flow-coin');
  const earn = [...el.querySelectorAll('.vl-flow-earn li')], spend = [...el.querySelectorAll('.vl-flow-spend li')];
  const NS = 'http://www.w3.org/2000/svg';
  let paths = [];
  const draw = () => {
    const fr = el.getBoundingClientRect(), cr = coin.getBoundingClientRect();
    const side = cr.left > (earn[0]?.getBoundingClientRect().right ?? 0) + 8;   // three columns: lines; one column: none
    svg.innerHTML = ''; paths = [];
    el.classList.toggle('is-wide', side);
    if (!side || !fr.width) return;
    svg.setAttribute('viewBox', `0 0 ${fr.width} ${fr.height}`);
    const cy = cr.top + cr.height / 2 - fr.top;
    const mk = (li, k, d) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.style.setProperty('--k', k);
      svg.appendChild(p); paths.push([li, p]);
    };
    earn.forEach((li, k) => {
      const r = li.getBoundingClientRect(), x0 = r.right - fr.left + 6, y0 = r.top + r.height / 2 - fr.top, x1 = cr.left - fr.left - 8;
      mk(li, k, `M${x0} ${y0}C${x0 + (x1 - x0) * .55} ${y0} ${x1 - (x1 - x0) * .45} ${cy} ${x1} ${cy}`);
    });
    spend.forEach((li, k) => {
      const r = li.getBoundingClientRect(), x1 = r.left - fr.left - 6, y1 = r.top + r.height / 2 - fr.top, x0 = cr.right - fr.left + 8;
      mk(li, earn.length + k, `M${x0} ${cy}C${x0 + (x1 - x0) * .45} ${cy} ${x1 - (x1 - x0) * .55} ${y1} ${x1} ${y1}`);
    });
  };
  const hl = (li) => {
    el.classList.toggle('has-pick', !!li);
    paths.forEach(([l, p]) => p.classList.toggle('is-pick', l === li));
    [...earn, ...spend].forEach((l) => l.classList.toggle('is-pick', l === li));
  };
  [...earn, ...spend].forEach((li) => {
    on(li, 'pointerenter', () => hl(li));
    on(li, 'pointerleave', () => hl(null));
  });
  return { build: () => { draw(); el.classList.add('is-built'); }, layout: draw, still: draw };
};

// the findings: the counts by severity and the cards, filtered by severity. Until the report is published there is
// nothing to count: every filter says so, and the template cards show only under All
FIG.findings = (el, { on, reduced }) => {
  const chips = [...el.querySelectorAll('.vl-chip-f')], cards = [...el.querySelectorAll('.vl-find')];
  const say = el.querySelector('.vl-finds-say'), have = el.dataset.have === '1';
  const empty = say.textContent;
  on(el.querySelector('.vl-chips-f'), 'click', (e) => {
    const b = e.target.closest('.vl-chip-f'); if (!b) return;
    const s = b.dataset.s;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    let n = 0;
    cards.forEach((c) => {
      const show = have ? (s === 'all' || c.dataset.s === s) : s === 'all';
      c.hidden = !show; if (show) n++;
      if (show && !reduced) { c.classList.remove('is-in'); void c.offsetWidth; c.classList.add('is-in'); }
    });
    const name = b.firstChild.textContent.trim();
    say.textContent = have ? `${n} ${n === 1 ? 'finding' : 'findings'}${s === 'all' ? '' : ` rated ${name}`}.` : (s === 'all' ? empty : `No ${name.toLowerCase()} findings: none have been published.`);
  });
  return { build: () => { el.classList.add('is-built'); el.querySelectorAll('[data-count]').forEach((n) => countUp(n, reduced)); } };
};

// the clauses: closed to their plain words, each opens to its full text (and closes); one button opens them all.
// A closed clause stays findable with the browser's find (hidden="until-found", where the browser has it)
FIG.clauses = (el, { on, reduced }) => {
  const items = [...el.querySelectorAll('.vl-clause')];
  const all = el.querySelector('.vl-cl-all');
  const setOne = (li, open, quick) => {
    const btn = li.querySelector('.vl-cl-btn'), body = li.querySelector('.vl-cl-body');
    btn.setAttribute('aria-expanded', String(open));
    clearTimeout(li._t);
    if (open) {
      body.removeAttribute('hidden');
      if (quick || reduced) li.classList.remove('is-shut');
      else requestAnimationFrame(() => requestAnimationFrame(() => li.classList.remove('is-shut')));
    } else {
      li.classList.add('is-shut');
      li._t = setTimeout(() => body.setAttribute('hidden', 'until-found'), quick || reduced ? 0 : 520);
    }
  };
  const sync = () => {
    const n = items.filter((li) => !li.classList.contains('is-shut')).length;
    all.setAttribute('aria-pressed', String(n === items.length));
  };
  items.forEach((li) => {
    const btn = li.querySelector('.vl-cl-btn'), body = li.querySelector('.vl-cl-body');
    btn.hidden = false;
    setOne(li, false, true);
    on(btn, 'click', () => { setOne(li, btn.getAttribute('aria-expanded') !== 'true'); sync(); });
    on(body, 'beforematch', () => { setOne(li, true, true); sync(); });
  });
  all.hidden = false;
  on(all, 'click', () => {
    const open = all.getAttribute('aria-pressed') !== 'true';
    items.forEach((li) => setOne(li, open));
    all.setAttribute('aria-pressed', String(open));
  });
  return { build: () => el.classList.add('is-built') };
};

// the colours: a tap copies the hex code (and says so)
FIG.swatches = (el, { on }) => {
  const live = el.querySelector('[aria-live]');
  const copy = async (hex) => {
    try { await navigator.clipboard.writeText(hex); return true; } catch (_) {}
    try {
      const t = document.createElement('textarea'); t.value = hex; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      el.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (_) { return false; }
  };
  on(el, 'click', async (e) => {
    const b = e.target.closest('.vl-sw'); if (!b) return;
    const ok = await copy(b.dataset.hex);
    el.querySelectorAll('.vl-sw.is-copied').forEach((x) => x !== b && x.classList.remove('is-copied'));
    b.classList.add('is-copied');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('is-copied'), 1800);
    live.textContent = ok ? `Copied ${b.dataset.hex}` : `${b.dataset.hex}: select it and copy it by hand`;
  });
  return { build: () => el.classList.add('is-built') };
};

// the type: each line is set in its face, live; type into it to try the face, and the slider sets its weight
FIG.type = (el, { on }) => {
  el.querySelectorAll('.vl-face').forEach((f) => {
    const r = f.querySelector('input[type=range]'), out = f.querySelector('output'), spec = f.querySelector('.vl-spec');
    on(r, 'input', () => { f.style.setProperty('--fw', r.value); out.value = r.value; });
    on(spec, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); spec.blur(); } e.stopPropagation(); });
    on(spec, 'paste', (e) => {
      if (spec.getAttribute('contenteditable') === 'plaintext-only' && spec.contentEditable === 'plaintext-only') return;
      e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') || '').replace(/\s+/g, ' '));
    });
  });
  // where contenteditable="plaintext-only" is not known, plain true (the paste above keeps it plain)
  el.querySelectorAll('.vl-spec').forEach((s) => { if (s.contentEditable !== 'plaintext-only') s.contentEditable = 'true'; });
  return { build: () => el.classList.add('is-built') };
};

// ---------------------------------------------------------------------------------------------------- the document
/* enhance(article, { root, reduced, signal }) -> { start, scroll, layout, destroy }
   root: the reader's scrolling box. start(): begin revealing (the reader calls it once the cover has landed). */
export function enhance(art, { root, reduced = false, signal }) {
  const on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, { signal, ...o });
  const ctx = { root, reduced, on };
  const figs = [];
  art.querySelectorAll('[data-fig]').forEach((el) => {
    const api = FIG[el.dataset.fig]?.(el, ctx);
    if (api) { el._fig = api; figs.push(api); }
  });
  // the blocks that come up in light: everything in a section after its headline (and the note under the cover)
  const blocks = [];
  art.querySelectorAll('.vl-sec, .vl-pre').forEach((sec) => {
    [...sec.children].forEach((c) => { if (!c.matches('.vl-k, .vl-h')) { c.classList.add('vl-r'); blocks.push(c); } });
  });
  const heads = [...art.querySelectorAll('.vl-sec')];
  const built = (b) => {
    const list = b.matches('[data-fig]') ? [b] : [...b.querySelectorAll('[data-fig]')];
    list.forEach((f) => f._fig?.build?.());
    b.querySelectorAll(':scope > p [data-count], .vl-stat [data-count], .vl-fact [data-count]').forEach((n) => countUp(n, reduced));
  };
  const show = (el, delay = 0) => {
    if (el.classList.contains('vl-sec')) {
      el.classList.add('is-in');
      el.querySelector('.vl-h')?.classList.add('is-set');
      return;
    }
    el.style.setProperty('--rd', `${delay}s`);
    el.classList.add('is-in');
    if (delay && !reduced) setTimeout(() => built(el), delay * 1000); else built(el);
  };
  const totop = art.querySelector('.vl-top');
  if (totop) on(totop, 'click', () => { root.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); root.focus({ preventScroll: true }); });

  let io = null, started = false;
  const start = () => {
    if (started) return;
    started = true;
    if (reduced || !('IntersectionObserver' in window)) {
      heads.forEach((h) => show(h));
      blocks.forEach((b) => show(b));
      figs.forEach((f) => (f.still || f.scroll)?.());
      return;
    }
    art.classList.add('vl-on');
    const bio = new IntersectionObserver((ents) => {
      let k = 0;
      ents.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top).forEach((e) => {
        show(e.target, Math.min(0.5, 0.1 + k++ * 0.09));
        bio.unobserve(e.target);
      });
    }, { root, rootMargin: '0px 0px -7% 0px', threshold: 0 });
    // a section's headline sets when its top is in view (the observer sees the headline itself, through its section)
    heads.forEach((h) => { const hh = h.querySelector('.vl-h'); if (hh) { hh._sec = h; } });
    const hio = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { show(e.target._sec); hio.unobserve(e.target); } }), { root, rootMargin: '0px 0px -6% 0px' });
    heads.forEach((h) => { const hh = h.querySelector('.vl-h'); if (hh) hio.observe(hh); else show(h); });
    blocks.forEach((b) => bio.observe(b));
    io = { disconnect: () => { bio.disconnect(); hio.disconnect(); } };
    scroll();
  };
  let raf = 0;
  const scroll = () => {
    if (reduced) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => figs.forEach((f) => f.scroll?.()));
  };
  on(root, 'scroll', scroll, { passive: true });
  let rz = 0;
  const layout = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { figs.forEach((f) => f.layout?.()); scroll(); }); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
  ro?.observe(art);
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (!signal?.aborted) layout(); });
  return {
    start, scroll, layout,
    destroy: () => { io?.disconnect(); ro?.disconnect(); cancelAnimationFrame(raf); cancelAnimationFrame(rz); },
  };
}
