// Sideways scrolling for the hero carousels: trackpad two-finger swipes (momentum included) and shift + mouse wheel,
// delivered as start / move(dx) / end.
// - The axis is locked for a whole gesture, so a vertical scroll never turns a carousel, and a sideways one never
//   scrolls the page, never reaches a smooth-scroll library, and never swipes the browser back a page.
// - A gesture ends after `idle` ms without events (a trackpad's momentum keeps it alive while it decays).
// - split: a fresh swipe that starts while the last one's momentum is still arriving becomes a new gesture
//   (momentum only ever decays; a new swipe makes the deltas grow again).
// - Mouse wheels move in notches: move() gets { notch: true } for those, one notch is one item.
export function onSideScroll(target, { start, move, end, vertical, idle = 140, split = false } = {}) {
  document.documentElement.style.overscrollBehaviorX = 'none';
  if (document.body) document.body.style.overscrollBehaviorX = 'none';
  let axis = null, active = false, last = 0, timer = 0, peak = 0, low = Infinity;
  const finish = () => {
    clearTimeout(timer);
    if (active) { active = false; end?.(); }
    axis = null; peak = 0; low = Infinity;
  };
  target.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;                                      // pinch to zoom
    const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerWidth : 1;
    let dx = e.deltaX * k, dy = e.deltaY * k;
    if (e.shiftKey && Math.abs(dx) < 0.5) { dx = dy; dy = 0; }  // shift + wheel where the system doesn't swap it
    const now = performance.now();
    if (now - last > idle) finish();
    last = now;
    if (!axis) {
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (axis === 'y') { vertical?.(dy, e); return; }
    e.preventDefault(); e.stopPropagation();
    const wd = e.wheelDeltaX || 0;
    const notch = e.deltaMode !== 0 || (wd !== 0 && wd % 120 === 0 && Math.abs(dx) >= 40);
    const a = Math.abs(dx);
    if (split && active && !notch) {
      if (a < peak * 0.45) low = Math.min(low, a);              // decaying: this is momentum
      else if (low < Infinity && a > Math.max(7, low * 3)) { active = false; end?.(); peak = 0; low = Infinity; }
    }
    if (!active) { active = true; start?.(e); }
    peak = Math.max(peak, a);
    move?.(dx, { notch, e });
    clearTimeout(timer); timer = setTimeout(finish, idle);
  }, { passive: false });
}
