// VIBEZ · Paper Studio · the help launcher: the film's man (assets/mascot/) in a porthole, bottom right. Once the hero
// has settled he comes up out of it, finds you and waves; then he breathes, blinks and glances about. Hover or focus:
// he perks up. Click: the help panel opens beside him (questions, a chat, links) and he holds it out to you.
//
// Self-contained: the page gives it a mount (<div id="vz-help" class="vh" hidden>) and this script; nothing else on the
// page is touched. The man is loaded lazily (three.js is the page's own copy; about 1 MB of mesh and maps), after
// the loader has opened and the ring has dealt. No WebGL, or a failed load: the same launcher with the pin in it.
// Reduced motion: no entrance and no idle loop (a still man, a slow blink now and then); the panel fades.
// ?embed and ?nohelp: no launcher. ?helpnoman: the fallback (no man), for tests.

const MASCOT = '../../assets/mascot/mascot.js';
const PIN = '../assets/brand/pin-teal.svg';
const PIN_WHITE = '../assets/brand/pin-white.svg';

const root = document.getElementById('vz-help');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
// (plausible, general and true to the page's own claims; no contact details: the chat is an in-panel demo)
const FAQ = [
  ['How do I earn and spend points?', 'You earn points when you book or check in at partner venues through VIBEZ. Spend them on free drinks, meals and other perks; your balance is under Rewards. Eligible bookings also earn up to 10% back in VIBEZ Tokens once they’re complete.'],
  ['Can I change or cancel a booking?', 'Open it in Plans. Tables and most venue bookings can be changed or cancelled up to the cut-off time shown on the booking. Flights and hotels follow the airline’s or the hotel’s own rules, shown before you pay.'],
  ['Which payment methods can I use?', 'Cards, Apple Pay and Google Pay. Some venues hold a table with a deposit; it comes off your bill on the night.'],
  ['Where are my tickets?', 'In Plans, on the event’s page. Show the QR code at the door. Once a ticket has been opened in the app it works offline too.'],
  ['How do I invite friends?', 'Open a plan and tap Invite. Your friends get a link, can say they’re in and see who else is coming.'],
  ['I run a venue. How do I join?', 'Go to For venues to list your place, manage live availability and reach locals and visitors in London, Dubai and Istanbul.'],
];
const TOPICS = [
  ['booking', 'A booking', 'Happy to help with a booking. Is it a table, an event, a flight or a stay? They’re all under Plans in the app, with what can still be changed.'],
  ['points', 'Points and cashback', 'Points land after each visit or booking through VIBEZ, and you can spend them under Rewards. Cashback in VIBEZ Tokens shows once a booking is complete.'],
  ['payments', 'Payments', 'You can pay by card, Apple Pay or Google Pay. If a venue holds your table with a deposit, it comes off your bill on the night.'],
  ['other', 'Something else', 'Sure. Tell us a bit more and someone from the team will pick it up here.'],
];

const ICON = {
  close: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
  arrow: '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M11 1l4 4-4 4M15 5H1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M5 1L1 5l4 4M1 5h14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  out: '<svg viewBox="0 0 9 9" aria-hidden="true"><path d="M2 7l5.5-5.5M3 1.5h4.5V6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chat: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h7A2.5 2.5 0 0 1 15 4.5v5a2.5 2.5 0 0 1-2.5 2.5H8l-3.5 3v-3A1.5 1.5 0 0 1 3 10.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  send: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

if (root && !params.has('embed') && !params.has('nohelp')) init();

function init() {
  // ------------------------------------------------------------------ the DOM
  root.innerHTML = `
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
          <p class="vh-sub">Quick answers below, or chat with the team.</p>
        </div>
        <button class="vh-x" type="button" aria-label="Close help">${ICON.close}</button>
      </div>
      <div class="vh-views">
        <div class="vh-view vh-home" data-view="home">
          <button class="vh-chatcard" type="button" data-go="chat">
            <span class="face">${ICON.chat}</span>
            <span><span class="t">Start a chat</span><span class="s">Bookings, points, payments. We usually reply in a few minutes.</span></span>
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
            <a href="#help">Help Centre ${ICON.out}</a>
            <a href="#venues">For venues ${ICON.out}</a>
            <a href="#terms">Terms and privacy</a>
          </div>
        </div>
        <div class="vh-view vh-chat" data-view="chat" hidden>
          <div class="vh-chathead">
            <button class="vh-back" type="button" data-go="home" aria-label="Back to help">${ICON.back}</button>
            <p class="vh-who"><b>The VIBEZ team</b><span><i></i>Usually replies in a few minutes</span></p>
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
  const px = (v) => parseFloat(getComputedStyle(root).getPropertyValue(v)) || 0;
  function layout() {
    const D = px('--vh-d'), rim = px('--vh-rim'), pad = px('--vh-pad');
    const w = Math.round(D * 2.9), h = Math.round(D * 2.05);          // (wide: room for his arm when he holds the panel out)
    root.style.setProperty('--vh-w', `${w}px`);
    root.style.setProperty('--vh-h', `${h}px`);
    layoutBox = { D, rim, pad, w, h, cx: w - pad - D / 2, cy: h - pad - D / 2, r: D / 2 - rim };
    man?.layout(layoutBox);
    avoid();
  }
  // the page's own controls near the bottom right (the hero's control row, or anything marked data-helper-avoid):
  // if one would sit under him on the first screen, he stands a step higher (the page's layout is never touched)
  function avoid() {
    if (!layoutBox) return;
    const { D } = layoutBox, W = innerWidth, H = innerHeight;
    const right = px('--vh-right'), bottom = px('--vh-bottom');
    const box = { l: W - right - D * 1.35, r: W - right, t: H - bottom - D * 1.85, b: H - bottom };
    let lift = 0;
    for (const el of document.querySelectorAll('.ring-index > *, [data-helper-avoid]')) {
      if (root.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const t = r.top + scrollY, b = r.bottom + scrollY;          // where it is with the page at its top
      if (t > H) continue;
      if (r.right > box.l - 8 && r.left < box.r + 8 && b > box.t - 8 && t < box.b + 8) lift = Math.max(lift, H - t + 12 - bottom);
    }
    root.style.setProperty('--vh-lift', `${Math.min(lift, 180)}px`);
  }
  addEventListener('resize', () => { layout(); if (isOpen) man?.open(true, panelTarget()); }, { passive: true });
  // anchored to what is on screen (the visual viewport): above an on-screen keyboard, in the corner of a phone even
  // if the page is wider than it. Not while pinch-zoomed (then it stays with the page like any fixed element).
  const vv = window.visualViewport;
  const anchor = () => {
    root.style.setProperty('--vh-vx', '0px'); root.style.setProperty('--vh-vy', '0px');
    if (!vv || Math.abs(vv.scale - 1) > 0.01 || root.hidden) return;
    // where the launcher is now, against where the visible corner is (measured: browsers disagree on the rest)
    const r = launch.getBoundingClientRect();
    const right = px('--vh-right') - px('--vh-pad'), bottom = px('--vh-bottom') - px('--vh-pad') + px('--vh-lift');
    const dx = r.right - (vv.offsetLeft + vv.width - right), dy = r.bottom - (vv.offsetTop + vv.height - bottom);
    root.style.setProperty('--vh-vx', `${Math.max(0, Math.round(dx))}px`);
    root.style.setProperty('--vh-vy', `${Math.max(0, Math.round(dy))}px`);
    root.style.setProperty('--vh-vw', `${Math.round(vv.width)}px`);
    root.style.setProperty('--vh-vh', `${Math.round(vv.height)}px`);
  };
  vv?.addEventListener('resize', anchor, { passive: true });
  vv?.addEventListener('scroll', anchor, { passive: true });

  // ------------------------------------------------------------------ the launcher
  const canvasPoint = (x, y) => { const r = canvas.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
  const panelTarget = () => {
    const r = panel.getBoundingClientRect();
    return canvasPoint(r.left + r.width * 0.45, r.top + Math.min(r.height * 0.38, 180));
  };
  let helloTimer = 0;
  const say = (text, ms = 0) => {
    helloMsg.textContent = text;
    root.classList.add('say');
    clearTimeout(helloTimer);
    if (ms) helloTimer = setTimeout(() => root.classList.remove('say'), ms);
  };
  const hush = () => { clearTimeout(helloTimer); root.classList.remove('say'); };

  btn.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    man?.hover(true);
    if (!isOpen) say('Help and support');
  });
  btn.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    man?.hover(false);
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
    const done = () => { if (!isOpen) panel.hidden = true; };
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
      if (animate) input.focus({ preventScroll: true });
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
    add('sys', 'Preview: messages here aren’t sent.');
    add('them', 'Hi! What can we help you with today?');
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
    const reply = TOPICS.find((t) => t[0] === topic)?.[2] ?? 'Thanks! Someone from the team will reply here shortly.';
    typingEl?.remove();
    typingEl = document.createElement('div');
    typingEl.className = 'vh-typing';
    typingEl.setAttribute('aria-label', 'The team is typing');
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
    await wait(withMan ? 2750 : 700);                          // (as his hand comes down from the wave, with the nod)
    if (!isOpen) say('Need a hand?', matchMedia('(hover: none)').matches ? 3800 : 5200);
  }

  async function start() {
    // after the loader has opened and the ring has dealt its prints (the hero's busy first seconds)
    await (window.VZLoader?.go ?? Promise.resolve());
    await wait(reduced ? 800 : 3200);
    await idle();
    let ok = false;
    try {
      if (params.has('helpnoman')) throw new Error('fallback asked for (?helpnoman)');
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) throw new Error('no webgl2');
      const { createMascot } = await import(MASCOT);
      layout();
      man = await Promise.race([
        createMascot({ canvas, reduced }),
        wait(15000).then(() => { throw new Error('mascot timeout'); }),
      ]);
      man.layout(layoutBox);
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
  new MutationObserver(() => man?.pause(!!document.querySelector('body > .vzp'))).observe(document.body, { childList: true });

  root.hidden = true;
  start();

  // tests
  window.__helper = { open, close: () => close(true), get man() { return man; }, get open_() { return isOpen; }, layout };
}
