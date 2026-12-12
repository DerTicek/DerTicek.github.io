// The same three controls work with the live model and the still edition.
// One clock owns the turn, the ambient motion and the pause button's progress.

const descriptions = [
  'A minted VIBEZ pin surrounded by a jet, a concert ticket, a gift and coins.',
  'A VIBEZ jet takes off over a boarding pass as tokens stack up on the coin.',
  'A gift opens to reveal a token and a ticket to a night out.'
];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const duration = [7, 5.5, 5.5];
const mod = i => (i % 3 + 3) % 3;

export function createTokenHero(hero) {
  const show = hero.querySelector('.tk-show'), stage = show.querySelector('.tk-stage');
  const poster = stage.querySelector('img'), controls = show.querySelector('.tk-controls');
  const buttons = [...controls.querySelectorAll('.tk-scenes button')];
  const toggle = controls.querySelector('.tk-play'), ring = toggle.querySelector('.tk-progress');
  const description = show.querySelector('.tk-description');
  const canvas = document.createElement('canvas');
  stage.append(canvas);
  controls.hidden = false;
  let live = null, inView = false, paused = false, lost = false;
  let raf = 0, last = 0, clock = 0, elapsed = 0, target = 0, position = 0, speed = 0;
  let age = 5, x = 0, y = 0, aimX = 0, aimY = 0, drag = null;
  let frames = 0, slow = 0, quality = 1;
  const resize = () => live?.resize(stage.clientWidth, quality);

  function select(index) {
    // When scrubbing by hand the pile tracks the finger. Only a fresh
    // automatic/button arrival gets the additional falling coins.
    if (index !== target && mod(index) === 1) {
      age = paused || !live || Math.abs(position - index) < .68 ? 5 : 0;
    }
    target = index;
    elapsed = 0;
    const i = mod(index);
    buttons.forEach((b,k) => b.setAttribute('aria-pressed',String(k===i)));
    description.textContent = descriptions[i];
    if (!live || motion.matches || lost) {
      position = index; speed = 0;
      poster.src = 'img/token/orbit-'+i+'.webp';
    }
    wake();
  }
  function togglePlay() {
    paused = !paused;
    toggle.classList.toggle('is-paused',paused);
    toggle.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    wake();
  }
  buttons.forEach((button,index) => {
    button.addEventListener('click', () => select(target + mod(index-mod(target)+1)-1));
    button.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      select(target + (e.key==='ArrowRight' ? 1 : -1));
      buttons[mod(target)].focus({preventScroll:true});
    });
  });
  toggle.addEventListener('click',togglePlay);

  function wake() {
    if (!inView || document.hidden || !live || motion.matches || lost || hero.closest('[inert]')) return;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function resetClock() {
    cancelAnimationFrame(raf); last = raf = frames = slow = 0;
    wake();
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now-last)*.001,.05) : 0;
    last = now;
    // Leave text and controls at native resolution. If most frames across a
    // full second are late, ease the fill cost of the 3D canvas alone. Never
    // reallocate the buffer during a gesture or for an isolated slow frame.
    if (!paused && !drag && quality > .65 && dt > 0) {
      if (dt > .023) slow++;
      if (++frames === 48) {
        if (slow > 24) {
          quality *= .8;
          resize();
        }
        frames = slow = 0;
      }
    }
    if (!paused && !drag) {
      clock += dt;
      age += dt;
      elapsed += dt;
      if (elapsed >= duration[mod(target)]) select(target+1);
    }
    if (!drag && position!==target) {
      // Analytic critically damped spring. Same settling time at 30, 60 or 120 Hz.
      const offset = position-target, k = 5.65;
      const b = speed+k*offset, e = Math.exp(-k*dt);
      position = target+(offset+b*dt)*e;
      speed = (speed-b*k*dt)*e;
      if (Math.abs(position-target)<.0002 && Math.abs(speed)<.002) { position=target; speed=0; }
    }
    x += (aimX-x)*(1-Math.exp(-7*dt));
    y += (aimY-y)*(1-Math.exp(-7*dt));
    const arrival = Math.sin(clock*4.6)*Math.exp(-clock*3.1);
    live.draw(position,clock,x,y,arrival,age);
    ring.style.strokeDashoffset = String(1-elapsed/duration[mod(target)]);
    if (!paused || position!==target || drag) wake();
    else last = 0;
  }

  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button!==0 || !live || motion.matches || lost) return;
    stage.setPointerCapture(e.pointerId);
    drag = { id:e.pointerId, x:e.clientX, start:position, width:stage.clientWidth, moved:false };
    speed = 0;
  });
  stage.addEventListener('pointermove', e => {
    if (!drag || drag.id!==e.pointerId) return;
    const dx = drag.x-e.clientX;
    if (Math.abs(dx)>5) drag.moved = true;
    if (!drag.moved) return;
    position = drag.start + Math.max(-1, Math.min(1,dx/(drag.width*.56)));
    wake();
  });
  function release(e) {
    if (!drag || drag.id!==e.pointerId) return;
    const {x:start, start:dragOrigin, moved, width} = drag;
    drag = null;
    const dx = start-e.clientX;
    if (e.type==='pointerup' && !moved) select(target+1);
    else if (e.type==='pointerup' && Math.abs(dx) > width*.09) select(Math.round(dragOrigin)+Math.sign(dx));
    else select(target);
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('lostpointercapture', release);
  stage.addEventListener('pointercancel', release);
  hero.addEventListener('pointermove', e => {
    if (e.pointerType!=='mouse' || drag || paused) return;
    aimX = e.clientX/innerWidth*2-1;
    aimY = e.clientY/innerHeight*2-1;
  });
  hero.addEventListener('pointerleave', () => { aimX=aimY=0; });

  function edition() {
    const active = live && !motion.matches && !lost;
    show.classList.toggle('is-live',!!active);
    show.classList.toggle('is-still',!active);
    toggle.hidden = !active;
    if (!active) { drag=null; select(target); }
    resetClock();
  }
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    show.classList.toggle('in-view', inView);
    resetClock();
  }).observe(stage);
  new ResizeObserver(() => { resize(); wake(); }).observe(stage);
  new MutationObserver(resetClock).observe(hero.closest('main'),{attributes:true,attributeFilter:['inert']});
  document.addEventListener('visibilitychange', resetClock);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost=true; edition(); });
  canvas.addEventListener('webglcontextrestored', () => { lost=false; edition(); });
  let loading = false;
  async function start() {
    if (!motion.matches && !live && !loading) {
      loading = true;
      try {
        const { makeOrbit } = await import('./token-orbit.js');
        live = await makeOrbit(canvas);
        resize();
        live?.draw(position,clock,x,y,0);
      } catch (error) {
        console.warn('Using the still VIBEZ Token artwork.', error);
        live = null;
      } finally {
        loading = false;
      }
    }
    edition();
  }
  motion.addEventListener('change',start);
  start();
}
