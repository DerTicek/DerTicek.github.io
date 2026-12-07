// VIBEZ · Paper Studio · which device takes the home hero's phone paths (7 Dec, "Phone hero performance" in NOTES.md).
//
// A phone: a touch screen (coarse pointer, no hover) whose short side is under 760 css px, the width under which the
// home's layout is the phone's (ring.js, props.js: the hero narrower than 760). Landscape phones count (by their short
// side); tablets, touch laptops and every desktop do not. Decided once, at load.
//
// These paths draw the same picture more cheaply (no layout read after a style write in a frame, no work for things a
// phone never shows, a film tier sized for a phone's print); they never change what a desktop gets. On a phone there is
// no Lenis (paper.js, site.js: coarse pointers scroll natively), so the scroll position seen in a frame's scroll event
// is the one its animation frame would read.
export const PHONE = matchMedia('(pointer: coarse) and (hover: none)').matches && Math.min(screen.width, screen.height) < 760;

// the page's scroll position without asking the layout for it: kept from the scroll events (phones only; anywhere else
// it reads window.scrollY, as the page always did)
let sy = window.scrollY, sx = window.scrollX;
if (PHONE) addEventListener('scroll', () => { sy = window.scrollY; sx = window.scrollX; }, { passive: true });
export const scrollTop = PHONE ? () => sy : () => window.scrollY;
export const scrollLeft = PHONE ? () => sx : () => window.scrollX;
