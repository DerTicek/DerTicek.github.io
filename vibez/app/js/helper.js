// VIBEZ · Paper Studio · the help launcher: the film's man (assets/mascot/) in a porthole, bottom right. Once the hero
// has settled he comes up out of it, finds you and waves; then he breathes, blinks and glances about. Hover or focus:
// he perks up. Click: the help panel opens beside him (questions, a chat, links) and he holds it out to you.
//
// Self-contained: the page gives it a mount (<div id="vz-help" class="vh" hidden>) and this script; nothing else on the
// page is touched. The man is loaded lazily (three.js is the page's own copy; about 1 MB of mesh and maps), after
// the loader has opened and the ring has dealt. No WebGL, or a failed load: the same launcher with the pin in it.
// Reduced motion: no entrance and no idle loop (a still man, a slow blink now and then); the panel fades.
// ?embed and ?nohelp: no launcher. ?helpnoman: the fallback (no man), for tests.
// The first time the film's man is in a print on screen (the app's lead, home's Time, the window in Going out), he
// sees himself: "Hey, that's me!" Once a visit; ?helpme: every time (tests).

const MASCOT = '../assets/mascot/mascot.js';
const PIN = 'assets/brand/pin-teal.svg';
const PIN_WHITE = 'assets/brand/pin-white.svg';

const root = document.getElementById('vz-help');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none) and (pointer: coarse)');
const phone = matchMedia('(max-width: 760px)');        // (the phone layout in css/helper.css)
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const idle = (timeout = 1500) => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout }) : setTimeout(r, 200)));

// a spring as a CSS easing (linear() where the browser has it): the disc and the panel land with a little overshoot
const springEase = (zeta = 0.55, n = 40) => {
  if (!CSS.supports?.('animation-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.2, 1.35, .35, 1)';
  const w = 9.5, wd = w * Math.sqrt(1 - zeta * zeta), pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
    pts.push(+x.toFixed(4));
  }
  pts[n] = 1;
  return `linear(${pts.join(', ')})`;
};
const SPRING = springEase(0.55);
const SPRING_SOFT = springEase(0.72);

// ---------------------------------------------------------------------------------------------- copy
// (only what the two VIBEZ sites say; no contact details: the chat is an in-panel demo)
const FAQ = [
  ['How do I earn and spend points?', 'Earn points on every visit and spend them on drinks, meals and more. Eligible travel bookings earn up to 10% back in VIBEZ Tokens.'],
  ['Where does VIBEZ work?', 'London (1,000 locations), Dubai (500+) and Istanbul (2,000+ through partners). More cities are coming.'],
  ['What can I book?', 'Book tables, events, attractions, flights and hotels in VIBEZ.'],
  ['Where are my tickets?', 'In the app. Show your phone at the door.'],
  ['How do I invite friends?', 'Find friends on the map and send an invite in one click.'],
  ['I run a venue or an event. How do I join?', 'See For venues & events below. Partnership contacts are still to be confirmed.'],
];
const TOPICS = [
  ['booking', 'A booking', 'Check availability and book a table, event, flight or stay in the app.'],
  ['points', 'Points and cashback', 'Earn points on visits and cashback on eligible bookings. Use rewards for drinks, meals and more.'],
  ['payments', 'Payments', 'Pay securely in the app. Please keep payment details out of this preview.'],
  ['other', 'Something else', 'Go back to All questions for more topics.'],
];
// the token's own website (15 Dec 2026, the split): the same man, the token's questions. Which site this is: the masthead
const TOKEN = !!document.querySelector('.mast--token');
if (TOKEN) {
  FAQ.splice(0, FAQ.length,
    ['How do I earn tokens?', 'Book eligible stays, cruises and activities in the VIBEZ app. Members can earn up to 10% back in tokens.'],
    ['What can I use them for?', 'Future trips, experiences in the app and membership upgrades, subject to platform terms.'],
    ['How do I buy tokens?', 'Verify your identity, choose a card or crypto, then review the price and deadline. This preview can’t take orders.'],
    ['How many tokens are there?', 'Five billion. Allocations for 45% of them have been published.'],
    ['What are the risks?', 'Crypto-assets are high-risk and their value can go down as well as up. Not available in all countries. This is not financial advice.']);
  TOPICS.splice(0, TOPICS.length,
    ['earning', 'Earning tokens', 'Eligible bookings in the VIBEZ app earn tokens. The terms at the time of booking set the amount.'],
    ['buying', 'Buying tokens', 'See How to buy for the four steps. Please keep payment and wallet details out of this preview.'],
    ['documents', 'Documents', 'The whitepaper, token terms and other papers are in the Vault. They are samples for now.'],
    ['other', 'Something else', 'Go back to All questions for more topics.']);
}
const LINKS = TOKEN ? [['https://adros.me/vibez/token/faq.html', 'All questions', 1], ['https://adros.me/vibez/token/vault.html', 'The Vault', 1], ['https://adros.me/vibez/token/company.html#risk', 'Risk and terms', 0]]
  : [['faq.html', 'All questions', 1], ['business.html', 'For venues & events', 1], ['legal.html', 'Privacy and terms', 0]];
const ICON = {
  close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
  arrow: '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M11 1l4 4-4 4M15 5H1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M5 1L1 5l4 4M1 5h14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  out: '<svg viewBox="0 0 9 9" aria-hidden="true"><path d="M2 7l5.5-5.5M3 1.5h4.5V6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chat: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h7A2.5 2.5 0 0 1 15 4.5v5a2.5 2.5 0 0 1-2.5 2.5H8l-3.5 3v-3A1.5 1.5 0 0 1 3 10.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  send: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

// ------------------------------------------------------------------ where the page holds still under the scroll
// (9 Dec, Adrian: "could you detect where the horizontal scrolls are or the section where the scroll isnt moving the
// website up so his hair doesn't move there") His hair falls as the page goes up past him (mascot.js, HAIR). While a
// section is pinned over the screen (a sticky stage the scroll plays a film, a story or a sideways ride through; a GSAP
// pin), the scroll moves things inside it, not the page: for him there is no fall there, and his hair stays down.
// Measured while the page is quiet, never while it scrolls: every sticky box (the page's own style sheets say which)
// and every ScrollTrigger pin, the scroll positions over which it is held on the screen; kept if it covers the screen
// nearly edge to edge (HOLD.W of its width) and most of its height (HOLD.H): a column held beside text that scrolls past
// (the rewards tower, the utility coin) is not, as the page goes on moving beside it. held(a, b): how many px of a scroll
// from a to b the page held still for.
const HOLD = { W: 0.8, H: 0.6, QUIET: 600, EVERY: 1500, AGE: 20000 };
const holds = (() => {
  let spans = [], sels = null, key = '', at = -1e9, moved = 0, on = false;
  let known = new WeakMap();                   // a sticky box: [the page as it was measured on, its span or null]
  // (the selectors of the rules that make a box sticky, at any depth: media queries, supports, nesting; and inline)
  const stickyRules = () => {
    const out = new Set(['[style*="sticky"]']);
    const walk = (rules) => {
      for (const r of rules) {
        if (r.selectorText && /sticky/.test(r.style?.position || '')) out.add(r.selectorText);
        if (r.cssRules) try { walk(r.cssRules); } catch (e) {}
      }
    };
    for (const sh of document.styleSheets) try { walk(sh.cssRules); } catch (e) {}
    return [...out];
  };
  function measure() {
    at = performance.now();
    key = `${document.documentElement.scrollHeight}|${innerWidth}|${innerHeight}`;
    sels ??= stickyRules();
    const y = scrollY, vw = innerWidth, vh = innerHeight, found = [], els = new Set();
    for (const q of sels) try { document.querySelectorAll(q).forEach((e) => els.add(e)); } catch (e) {}
    const list = [...els].filter((e) => { const c = getComputedStyle(e); return /sticky/.test(c.position) && c.top !== 'auto' && e.getClientRects().length; });
    const covers = (l, r, t, h) => (Math.min(r, vw) - Math.max(l, 0)) / vw >= HOLD.W && (Math.min(t + h, vh) - Math.max(t, 0)) / vh >= HOLD.H;
    // a sticky box where it would be unstuck, held from the scroll that brings its top to its sticky top until its
    // parent's end pushes it on. One not reached yet is where it would be; one held now, or left behind at its parent's
    // end, is read static and put straight back (no frame is drawn between), once for as long as the page is the same
    const todo = list.filter((e) => known.get(e)?.[0] !== key), T = todo.map((e) => parseFloat(getComputedStyle(e).top));
    const flip = todo.filter((e, i) => e.getBoundingClientRect().top < T[i] + 1);
    const was = flip.map((e) => [e.style.getPropertyValue('position'), e.style.getPropertyPriority('position')]);
    flip.forEach((e) => e.style.setProperty('position', 'static', 'important'));
    const box = todo.map((e) => {
      const c = getComputedStyle(e), p = e.parentElement, pc = getComputedStyle(p);
      return { r: e.getBoundingClientRect(), end: p.getBoundingClientRect().bottom - parseFloat(pc.borderBottomWidth) - parseFloat(pc.paddingBottom) - parseFloat(c.marginBottom) };
    });
    flip.forEach((e, i) => (was[i][0] ? e.style.setProperty('position', was[i][0], was[i][1]) : e.style.removeProperty('position')));
    todo.forEach((e, i) => {
      const { r, end } = box[i], a = r.top + y - T[i], b = end + y - r.height - T[i];
      known.set(e, [key, b > a && covers(r.left, r.right, T[i], r.height) ? [a, b] : null]);
    });
    for (const e of list) { const sp = known.get(e)[1]; if (sp) found.push(sp.slice()); }
    for (const t of window.ScrollTrigger?.getAll?.() ?? []) {
      if (!t.pin || t.enabled === false || !(t.end > t.start)) continue;
      const r = t.pin.getBoundingClientRect();
      if (covers(r.left, r.right, 0, r.height)) found.push([t.start, t.end]);
    }
    found.sort((p, q) => p[0] - q[0]);
    spans = [];
    for (const [a, b] of found) { const l = spans[spans.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else spans.push([a, b]); }
  }
  const quiet = () => performance.now() - moved > HOLD.QUIET && !document.hidden;
  function start() {
    if (on) return;
    on = true;
    measure();
    addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
    let rs = 0;
    addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => quiet() && measure(), 300); }, { passive: true });
    window.ScrollTrigger?.addEventListener?.('refresh', () => setTimeout(measure, 0));
    // (and again whenever the page has changed under it: its height, the window; or now and then, while it is quiet)
    setInterval(() => {
      if (!quiet()) return;
      if (performance.now() - at > HOLD.AGE || key !== `${document.documentElement.scrollHeight}|${innerWidth}|${innerHeight}`) measure();
    }, HOLD.EVERY);
  }
  const held = (a, b) => {
    if (a > b) [a, b] = [b, a];
    let s = 0;
    for (const [p, q] of spans) s += Math.max(0, Math.min(b, q) - Math.max(a, p));
    return s;
  };
  return { start, measure, held, get spans() { return spans; }, forget() { known = new WeakMap(); } };   // (forget: tests)
})();

if (root && !params.has('embed') && !params.has('nohelp')) init();

function init() {
  // ------------------------------------------------------------------ the DOM
  root.innerHTML = `
    <div class="vh-veil" aria-hidden="true"></div>
    <div class="vh-launch">
      <span class="vh-disc"></span>
      <span class="vh-icon"><img src="${PIN_WHITE}" alt="" width="24" height="35"></span>
      <canvas class="vh-gl" aria-hidden="true"></canvas>
      <div class="vh-hello" aria-hidden="true"><span class="k">VIBEZ help</span><span class="m">Need a hand?</span></div>
      <button class="vh-btn" type="button" aria-label="Help and support" aria-haspopup="dialog" aria-expanded="false" aria-controls="vh-panel"></button>
    </div>
    <section class="vh-panel" id="vh-panel" role="dialog" aria-modal="true" aria-labelledby="vh-title" tabindex="-1" hidden>
      <div class="vh-head">
        <div>
          <p class="vh-k"><img src="${PIN}" alt="" width="9" height="13"> VIBEZ help</p>
          <h2 class="vh-title" id="vh-title">Hi. How can we help?</h2>
          <p class="vh-sub">Browse answers or try the chat preview.</p>
        </div>
        <button class="vh-x" type="button" aria-label="Close help">${ICON.close}</button>
      </div>
      <div class="vh-views">
        <div class="vh-view vh-home" data-view="home">
          <button class="vh-chatcard" type="button" data-go="chat">
            <span class="face">${ICON.chat}</span>
            <span><span class="t">Preview chat</span><span class="s">${TOKEN ? 'Earning, buying and documents.' : 'Bookings, rewards and payments.'}</span></span>
            <span class="ar">${ICON.arrow}</span>
          </button>
          <p class="vh-sec" id="vh-faq-h">Common questions</p>
          <ul class="vh-faq" aria-labelledby="vh-faq-h">
            ${FAQ.map(([q, a], i) => `
              <li>
                <h3><button class="vh-q" type="button" id="vh-q${i}" aria-expanded="false" aria-controls="vh-a${i}">${q}<span class="pm" aria-hidden="true"></span></button></h3>
                <div class="vh-a" id="vh-a${i}" role="region" aria-labelledby="vh-q${i}"><div><p>${a}</p></div></div>
              </li>`).join('')}
          </ul>
          <div class="vh-links">
            ${LINKS.map(([h, t, o]) => `<a href="${h}">${t}${o ? ' ' + ICON.out : ''}</a>`).join('')}
          </div>
        </div>
        <div class="vh-view vh-chat" data-view="chat" hidden>
          <div class="vh-chathead">
            <button class="vh-back" type="button" data-go="home" aria-label="Back to help">${ICON.back}</button>
            <p class="vh-who"><b>${TOKEN ? 'The token team' : 'The VIBEZ team'}</b><span><i></i>Demo replies only</span></p>
          </div>
          <div class="vh-log" role="log" aria-live="polite" aria-label="Chat messages"></div>
          <form class="vh-form" autocomplete="off">
            <label for="vh-input">Your message</label>
            <textarea id="vh-input" rows="1" placeholder="Write a message…"></textarea>
            <button class="vh-send" type="submit" aria-label="Send" disabled>${ICON.send}</button>
          </form>
        </div>
      </div>
    </section>`;

  const $ = (s) => root.querySelector(s);
  const launch = $('.vh-launch'), disc = $('.vh-disc'), canvas = $('.vh-gl'), btn = $('.vh-btn');
  const hello = $('.vh-hello'), helloMsg = hello.querySelector('.m');
  const panel = $('.vh-panel'), views = { home: $('[data-view="home"]'), chat: $('[data-view="chat"]') };
  const log = $('.vh-log'), form = $('.vh-form'), input = $('#vh-input'), send = $('.vh-send');
  let man = null, shown = false, isOpen = false, view = 'home', layoutBox = null;

  // ------------------------------------------------------------------ layout: the canvas round the disc
  // a custom property's length in px. One written as a plain px value is read as it stands; anything else (the phones'
  // --vh-bottom is a max() with the safe area in it) is measured on a probe, which needs the launcher to be shown.
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;left:0;top:0;width:0;visibility:hidden;pointer-events:none';
  root.append(probe);
  const px = (v) => {
    const raw = getComputedStyle(root).getPropertyValue(v).trim();
    if (/^-?[\d.]+(px)?$/.test(raw)) return parseFloat(raw);
    probe.style.height = `var(${v})`;
    return probe.getBoundingClientRect().height || 0;
  };
  function layout() {
    const D = px('--vh-d'), rim = px('--vh-rim'), pad = px('--vh-pad');
    // (room for his arm out of the porthole: his hand reaches 1.45 discs out to the left of its centre at most, his
    // hair 1.15 above it at rest and 1.4 when a fast scroll makes it stand up, see HAIR in mascot.js;
    // tools/mascot/README.md, the canvas)
    const w = Math.round(D * 2.2), h = Math.round(D * 2.05);
    root.style.setProperty('--vh-w', `${w}px`);
    root.style.setProperty('--vh-h', `${h}px`);
    avoid(D);
    // the canvas alone reaches on below the disc, to the foot of the screen (when he stands a step higher, that much
    // further): his elbow swings through there on its way out of the porthole and back, and must never meet the
    // canvas's edge
    // (from the highest step he may take, so the canvas need not change as he steps up and down, avoid())
    const drop = Math.max(0, Math.min(Math.round(D * 0.3), Math.round(px('--vh-bottom') + liftMax - pad)));
    root.style.setProperty('--vh-drop', `${drop}px`);
    layoutBox = { D, rim, pad, w, h: h + drop, cx: w - pad - D / 2, cy: h - pad - D / 2, r: D / 2 - rim };
    man?.layout(layoutBox);
  }
  // the page's own controls near the bottom right (the hero's control row, or anything marked data-helper-avoid):
  // if one would sit under him on the first screen, he stands a step higher (the page's layout is never touched)
  let under = [], liftMax = 0;
  function avoid(D) {
    const W = innerWidth, H = innerHeight;
    const right = px('--vh-right'), bottom = px('--vh-bottom');
    const box = { l: W - right - D * 1.35, r: W - right, t: H - bottom - D * 1.85, b: H - bottom };
    under = [];
    for (const el of document.querySelectorAll('.ring-index > *, [data-helper-avoid]')) {
      if (root.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const t = r.top + scrollY, b = r.bottom + scrollY;          // where it is with the page at its top
      if (t > H) continue;
      if (r.right > box.l - 8 && r.left < box.r + 8 && b > box.t - 8 && t < box.b + 8) under.push([el, Math.min(Math.round(H - t + 12 - bottom), 180)]);
    }
    liftMax = Math.max(0, ...under.map((u) => u[1]));
    step(D, bottom);
  }
  // (9 Dec, Adrian: "should he be lower on phones?") On a phone he stands up there only while that control is: once
  // it has scrolled up past where he stands he steps back down, and up again as it comes back (the step glides, CSS).
  // On a desktop he keeps the step for the whole page, as before.
  let lifted = -1, stepping = 0;
  function step(D = px('--vh-d'), bottom = px('--vh-bottom')) {
    stepping = 0;
    let lift = liftMax;
    if (phone.matches && liftMax) {
      lift = 0;
      for (const [el, l] of under) {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > innerHeight - bottom - l - D * 1.85 - 8) lift = Math.max(lift, l);
      }
    }
    if (lift === lifted) return;
    lifted = lift;
    root.style.setProperty('--vh-lift', `${lift}px`);
  }
  addEventListener('scroll', () => { if (liftMax && phone.matches && !stepping) stepping = requestAnimationFrame(() => step()); }, { passive: true });
  addEventListener('resize', () => { layout(); if (isOpen) man?.open(true, panelTarget()); }, { passive: true });
  // anchored to what is on screen (the visual viewport): above an on-screen keyboard, in the corner of a phone even
  // if the page is wider than it. Not while pinch-zoomed (then it stays with the page like any fixed element).
  const vv = window.visualViewport;
  const anchor = () => {
    const was = isOpen && !panel.hidden ? panel.getBoundingClientRect().top : null;    // (for keys(): where it was)
    let dx = 0, dy = 0;
    if (vv && Math.abs(vv.scale - 1) <= 0.01 && !root.hidden) {
      // where the corner fixed things are placed from is, against where the visible corner is (measured: browsers
      // disagree on the rest). The mount itself is that corner (fixed, right 0 and bottom 0, nothing in it in flow);
      // never the launcher, which may be on its way somewhere (9 Dec: read during its rise to --vh-lift, it put him
      // and the panel that much too high for good, the panel's head under an iPhone's status bar)
      const c = root.getBoundingClientRect();
      dx = Math.max(0, Math.round(c.right - (vv.offsetLeft + vv.width)));
      dy = Math.max(0, Math.round(c.bottom - (vv.offsetTop + vv.height)));
      root.style.setProperty('--vh-vw', `${Math.round(vv.width)}px`);
      root.style.setProperty('--vh-vh', `${Math.round(vv.height)}px`);
    }
    root.style.setProperty('--vh-vx', `${dx}px`);
    root.style.setProperty('--vh-vy', `${dy}px`);
    keys(was);
  };
  vv?.addEventListener('resize', anchor, { passive: true });
  vv?.addEventListener('scroll', anchor, { passive: true });

  // ------------------------------------------------------------------ phones: the on-screen keyboard
  // (9 Dec, Adrian: typing in the chat on a phone "looks ugly") With the keyboard up, what is left of the screen was
  // too short for the panel over him: it came out squeezed between the top of the screen and his head, the field cut
  // off at its foot, the page showing below. So while the chat's field has the keyboard up, the panel fills that space,
  // top to keys (8 px clear), the field just over them, the latest messages in view; he ducks under the keyboard (and
  // rests: no frames drawn) and comes back as it goes, holding the panel out again.
  // The keyboard is seen in the visual viewport: it shrinks for one (the layout viewport may not: Chrome on Android,
  // Safari); the tallest it has been at this width is the screen without one (the browser's bars are well under 120 px).
  let tallest = 0, wide = 0, kb = false, kbLate = 0;
  function keys(was = null) {
    if (!vv || (kb && !isOpen && !panel.hidden)) return;    // (closing: it stays where it is until it has gone, close())
    if (innerWidth !== wide) { wide = innerWidth; tallest = 0; }
    tallest = Math.max(tallest, innerHeight, vv.height);
    const on = isOpen && document.activeElement === input && phone.matches && Math.abs(vv.scale - 1) <= 0.01 && tallest - vv.height > 120;
    if (on) {
      const t = Math.round(vv.offsetTop + Math.max(8, px('--vh-st')));
      root.style.setProperty('--vh-kt', `${t}px`);
      root.style.setProperty('--vh-kh', `${Math.round(vv.offsetTop + vv.height - 8 - t)}px`);
    }
    if (on === kb) return;
    kb = on;
    if (was === null && isOpen) was = panel.getBoundingClientRect().top;
    root.classList.toggle('is-kb', kb);
    rest();
    log.scrollTop = log.scrollHeight;
    if (!isOpen) return;
    // it glides from where it was to its new place (its new size at once)
    const dy = was - panel.getBoundingClientRect().top;
    if (!reduced && Math.abs(dy) > 2) {
      panel.animate([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)', composite: 'add' });
    }
    if (!kb) requestAnimationFrame(() => man?.open(true, panelTarget()));
  }
  // (the field takes the focus before the keyboard is up, and loses it before it has gone: the visual viewport's resize
  // decides. A late look in case none comes, a keyboard that was not up, or one that stays as the focus moves on)
  input.addEventListener('focus', () => { clearTimeout(kbLate); kbLate = setTimeout(anchor, 700); });
  input.addEventListener('blur', () => { clearTimeout(kbLate); kbLate = setTimeout(anchor, 700); });
  // sending keeps the keyboard up: the send button never takes the focus from the field
  send.addEventListener('mousedown', (e) => { if (document.activeElement === input) e.preventDefault(); });
  // he rests while he is out of sight: under the keyboard, or under the film player (assets/js/player.js)
  const rest = () => man?.pause(kb || root.inert || !!document.querySelector('body > .vzp'));

  // ------------------------------------------------------------------ the launcher
  const canvasPoint = (x, y) => { const r = canvas.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
  // where the panel is for him: a point to look at, and whether it stands over his head (phones) or beside him
  const panelTarget = () => {
    const r = panel.getBoundingClientRect(), b = btn.getBoundingClientRect();
    return { ...canvasPoint(r.left + r.width * 0.45, r.top + Math.min(r.height * 0.38, 180)), above: r.bottom < b.top + b.height * 0.35 };
  };
  // (phones: he steps down to the foot of the screen as the panel opens, css/helper.css; where it is for him, again
  // once he is there)
  launch.addEventListener('transitionend', (e) => { if (e.target === launch && e.propertyName === 'bottom' && isOpen && !kb) man?.open(true, panelTarget()); });
  // the greeting stands beside his head, where his hand waves: it waits until his arm is back in the porthole
  let helloTimer = 0, helloWait = 0;
  const say = (text, ms = 0) => {
    clearTimeout(helloTimer); clearTimeout(helloWait);
    if (man?.armUp) { helloWait = setTimeout(() => say(text, ms), 120); return; }
    helloMsg.textContent = text;
    root.classList.add('say');
    if (ms) helloTimer = setTimeout(() => root.classList.remove('say'), ms);
  };
  const hush = () => { clearTimeout(helloTimer); clearTimeout(helloWait); root.classList.remove('say'); };

  btn.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    man?.hover(true);
    if (!isOpen) say('Help and support');
  });
  btn.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    man?.hover(false);
    clearTimeout(helloWait);
    if (!isOpen) helloTimer = setTimeout(hush, 400);
  });
  let quiet = false;   // (focus handed back on close: no greeting)
  btn.addEventListener('focus', () => {
    if (!btn.matches(':focus-visible')) return;
    root.classList.add('is-kbd');
    man?.focus(true);
    if (!isOpen && !quiet) say('Help and support');
    quiet = false;
  });
  btn.addEventListener('blur', () => { root.classList.remove('is-kbd'); man?.focus(false); if (!isOpen) hush(); });
  btn.addEventListener('click', () => (isOpen ? close(true) : open()));

  // he follows the cursor with his eyes when it is near (mouse only; a frame at most per display frame)
  let pend = null;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !man || !shown) return;
    if (!pend) requestAnimationFrame(() => { const p = canvasPoint(pend.x, pend.y); man.pointer(p.x, p.y); pend = null; });
    pend = { x: e.clientX, y: e.clientY };
  }, { passive: true });

  // ------------------------------------------------------------------ the panel
  let lastFocus = null;
  function open() {
    if (isOpen) return;
    isOpen = true;
    lastFocus = document.activeElement;
    hush();
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close help');
    root.classList.add('is-open');
    setView('home', false);
    panel.getAnimations().forEach((a) => a.cancel());
    if (reduced) panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
    else {
      panel.animate([
        { opacity: 0, transform: 'translate3d(14px, 10px, 0) scale(.94)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 620, easing: SPRING_SOFT });
      panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', composite: 'replace' });
      const items = panel.querySelectorAll('.vh-head > div > *, .vh-chatcard, .vh-sec, .vh-faq li, .vh-links');
      items.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
        { duration: 520, delay: 60 + i * 28, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
    }
    panel.focus({ preventScroll: true });
    views.home.scrollTop = 0;
    requestAnimationFrame(() => { more(); man?.open(true, panelTarget()); });
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onOutside, true);
  }
  function close(returnFocus) {
    if (!isOpen) return;
    isOpen = false;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Help and support');
    root.classList.remove('is-open');
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onOutside, true);
    man?.open(false);
    const done = () => { if (!isOpen) { panel.hidden = true; keys(); } };
    panel.getAnimations().forEach((a) => a.cancel());
    const a = panel.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: reduced ? 'none' : 'translate3d(10px, 8px, 0) scale(.96)' }],
      { duration: reduced ? 140 : 220, easing: 'cubic-bezier(.4, 0, .7, .2)' });
    a.onfinish = done;
    if (returnFocus || panel.contains(document.activeElement)) { quiet = true; btn.focus({ preventScroll: true }); quiet = false; }
  }
  panel.querySelector('.vh-x').addEventListener('click', () => close(true));

  // the focus stays in the panel while it is open; Escape closes it (and hands the focus back to the launcher)
  const focusables = () => [...panel.querySelectorAll('button, a[href], textarea, input, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.offsetParent !== null && !el.closest('[hidden]'));
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key !== 'Tab') return;
    const f = focusables();
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!panel.contains(a)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && (a === first || a === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
  function onOutside(e) {
    if (panel.contains(e.target) || btn.contains(e.target)) return;
    close(false);
  }

  // questions: one open at a time
  panel.querySelectorAll('.vh-q').forEach((q) => q.addEventListener('click', () => {
    const on = q.getAttribute('aria-expanded') !== 'true';
    panel.querySelectorAll('.vh-q[aria-expanded="true"]').forEach((o) => {
      o.setAttribute('aria-expanded', 'false');
      document.getElementById(o.getAttribute('aria-controls')).classList.remove('is-open');
    });
    q.setAttribute('aria-expanded', String(on));
    document.getElementById(q.getAttribute('aria-controls')).classList.toggle('is-open', on);
    if (on) man?.react('nod');
  }));
  // the links are the site's own pages (anchors in this prototype): following one closes the panel
  panel.querySelectorAll('.vh-links a').forEach((a) => a.addEventListener('click', () => close(false)));

  // ------------------------------------------------------------------ views: home <-> chat
  panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.go, true)));
  function setView(v, animate) {
    if (v === view && !animate) { views[v].hidden = false; return; }
    const from = views[view], to = views[v];
    const dir = v === 'chat' ? 1 : -1;
    view = v;
    Object.values(views).forEach((el) => { if (el !== to) el.hidden = true; });
    to.hidden = false;
    panel.classList.toggle('is-chat', v === 'chat');
    more();
    if (animate && !reduced) {
      to.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      from?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 1 });
    }
    if (v === 'chat') {
      startChat();
      // (touch screens: the field is not focused for you, or the keyboard would come up over the topics at once;
      // a tap on it brings it up, keys())
      if (animate) (touch.matches ? panel : input).focus({ preventScroll: true });
      man?.react('look-panel');
    } else if (animate) panel.querySelector('.vh-chatcard').focus({ preventScroll: true });
  }

  // a soft fade at the foot of the questions while there is more to scroll to
  const more = () => {
    const el = views.home;
    el.classList.toggle('has-more', !el.hidden && el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  };
  views.home.addEventListener('scroll', more, { passive: true });
  addEventListener('resize', more, { passive: true });

  // the chat: a demo of the in-app chat. Nothing is sent anywhere; the replies are canned.
  let chatStarted = false, typingEl = null;
  const add = (cls, text) => {
    const m = document.createElement('div');
    m.className = `vh-msg ${cls}`;
    m.textContent = text;
    log.append(m);
    log.scrollTop = log.scrollHeight;
    return m;
  };
  function startChat() {
    if (chatStarted) return;
    chatStarted = true;
    add('sys', 'Your messages stay in this preview.');
    add('them', 'What would you like to know?');
    const quick = document.createElement('div');
    quick.className = 'vh-quick';
    TOPICS.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.dataset.topic = id;
      b.addEventListener('click', () => { quick.remove(); ask(label, id); });
      quick.append(b);
    });
    log.append(quick);
  }
  function ask(text, topic) {
    add('me', text);
    const reply = TOPICS.find((t) => t[0] === topic)?.[2] ?? 'This is a demo. Go back to All questions to search for an answer.';
    typingEl?.remove();
    typingEl = document.createElement('div');
    typingEl.className = 'vh-typing';
    typingEl.setAttribute('aria-label', 'Preparing a demo reply');
    typingEl.innerHTML = '<i></i><i></i><i></i>';
    setTimeout(() => { log.append(typingEl); log.scrollTop = log.scrollHeight; }, 350);
    setTimeout(() => { typingEl?.remove(); typingEl = null; add('them', reply); man?.react('nod'); }, 1500);
  }
  input.addEventListener('input', () => {
    send.disabled = !input.value.trim();
    input.style.height = 'auto';
    input.style.height = `${Math.min(110, input.scrollHeight)}px`;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) return;
    input.value = ''; input.style.height = ''; send.disabled = true;
    panel.querySelector('.vh-quick')?.remove();
    ask(t, null);
  });

  // ------------------------------------------------------------------ the entrance
  async function show(withMan) {
    root.hidden = false;
    layout();
    anchor();
    shown = true;
    if (!withMan) root.classList.add('no-man');
    if (reduced) {
      launch.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
      man?.enter();
      root.classList.add('is-in');
      return;
    }
    disc.animate([
      { opacity: 0, transform: 'translate3d(0, 26px, 0) scale(.35)' },
      { opacity: 1, transform: 'none', offset: 0.25 },
      { opacity: 1, transform: 'none' },
    ], { duration: 760, easing: SPRING });
    if (!withMan) $('.vh-icon').animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 200, easing: SPRING, fill: 'backwards' });
    await wait(260);
    man?.enter();
    root.classList.add('is-in');
    await wait(withMan ? 3300 : 700);                          // (as his hand comes down from the wave, with the nod)
    // (he says it once a visit: on the next pages of the site he just comes up)
    let greeted = false;
    try { greeted = sessionStorage.getItem('vz-help-greeted') === '1'; sessionStorage.setItem('vz-help-greeted', '1'); } catch (e) {}
    const greet = matchMedia('(hover: none)').matches ? 3800 : 5200;
    if (!isOpen && !greeted) say('Need a hand?', greet);
    if (withMan) setTimeout(watchSelf, greeted ? 600 : greet + 1400);
  }

  // ------------------------------------------------------------------ "Hey, that's me!"
  // The prints that show him: the film's night on the sofa (the app's lead and its scrub, home's Time before and
  // after), the lights on, the window. When one has been on screen, mostly in view, for a moment while he is free (no
  // panel, no greeting, no hover), he sees himself (mascot.js see()) and says so. Once a visit.
  const ME = /\/assets\/film\/(?:[\w-]+\/)*(?:app-lead(?:-rest)?|app-scrub|lights-nod|window(?:-rest|-act)?|lightson|sofa)\.(?:\w+\.)?(?:mp4|jpg|webp|avif)/;
  const srcOf = (el) => [el.currentSrc, el.getAttribute('src'), el.getAttribute('data-src'), el.getAttribute('poster')].filter(Boolean).join(' ');
  function watchSelf() {
    let seen = false;
    try { seen = !params.has('helpme') && sessionStorage.getItem('vz-help-me') === '1'; } catch (e) {}
    if (seen || !man?.see) return;
    let last = null, hits = 0;
    // where the print is for him: the middle of the part of it on screen (null: gone)
    const spot = (el) => {
      const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      const l = Math.max(r.left, 0), rt = Math.min(r.right, W), t = Math.max(r.top, 0), b = Math.min(r.bottom, H);
      if (rt - l < 1 || b - t < 1) return null;
      return { x: (l + rt) / 2, y: (t + b) / 2, k: ((rt - l) * (b - t)) / (r.width * r.height), w: r.width };
    };
    const showsMe = (el) => {
      // (the app's lead scrub: he is in it until the pin's card flies out, 9.2 s in)
      if (el.tagName === 'VIDEO' && /app-scrub/.test(el.currentSrc) && el.currentTime > 9) return false;
      return el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.getClientRects().length > 0;
    };
    const timer = setInterval(() => {
      if (document.hidden || root.hidden || !shown) return;
      const home = launch.getBoundingClientRect();
      let best = null;
      for (const el of document.querySelectorAll('video, img')) {
        if (root.contains(el) || !ME.test(srcOf(el)) || !showsMe(el)) continue;
        const s = spot(el);
        // mostly in view, big enough to recognise himself in, and not behind his own porthole
        if (!s || s.k < 0.6 || s.w < 120) continue;
        if (s.x > home.left - 20 && s.y > home.top - 40) continue;
        if (!best || s.k > best.s.k) best = { el, s };
      }
      hits = best && best.el === last ? hits + 1 : best ? 1 : 0;
      last = best?.el ?? null;
      const free = man.state === 'idle' && !isOpen && !root.classList.contains('say') && !btn.matches(':hover') && !root.classList.contains('is-kbd');
      if (hits < 3 || !free) return;
      const el = last;
      const where = () => { const s = spot(el); return s && canvasPoint(s.x, s.y); };
      if (!man.see(where, () => { if (!isOpen) say('Hey, that’s me!', 2600); })) return;
      clearInterval(timer);
      try { sessionStorage.setItem('vz-help-me', '1'); } catch (e) {}
    }, 300);
  }

  async function start() {
    // after the loader has opened and the ring has dealt its prints (the hero's busy first seconds)
    await (window.VZLoader?.go ?? Promise.resolve());
    await wait(reduced ? 800 : 3200);
    await idle();
    let ok = false;
    try {
      if (params.has('helpnoman')) throw new Error('fallback asked for (?helpnoman)');
      // (11 Dec, the speed pass) no throwaway context: the mascot's own renderer is the test (caught below)
      if (!window.WebGL2RenderingContext) throw new Error('no webgl2');
      const { createMascot } = await import(MASCOT);
      layout();
      man = await Promise.race([
        createMascot({ canvas, reduced }),
        wait(15000).then(() => { throw new Error('mascot timeout'); }),
      ]);
      man.layout(layoutBox);
      rest();
      man.hair.held = holds.held;          // (his hair stays down where the page holds still, see holds)
      holds.start();
      ok = true;
    } catch (err) {
      console.warn('help mascot unavailable', err);
      man = null;
    }
    await wait(ok ? 300 : 0);
    await idle(800);
    show(ok);
  }
  // the film player (assets/js/player.js) covers the page: he rests under it
  new MutationObserver(rest).observe(document.body, { childList: true });
  document.addEventListener('vz:menu', rest);

  root.hidden = true;
  start();

  // tests
  window.__helper = { open, close: () => close(true), get man() { return man; }, get open_() { return isOpen; }, layout, holds };
}
