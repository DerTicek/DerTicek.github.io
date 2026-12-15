// VIBEZ · Paper Studio · film-pace (15 Dec 2026, Adrian on the organisers' ticket roll: "a bit laggy"): the page keeps the
// screen's own frame rate while films play.
//
// Chromium takes a page with two or more films of 30 pictures a second on the screen for a video call, and then draws
// ALL of it 30 times a second (the display compositor's begin frames go to 33.3 ms; so do requestAnimationFrame, CSS
// and the scroll's glide), until somebody touches the page. One film alone does not do it, nor do films that are off
// the screen. Measured in Chrome 159 on an empty page: 2 films at 1x: 32 fps; 2 films of which one runs at 1.02x or
// faster: 63 fps; at 1.015x: 33 fps (it asks for a picture every 33.3 ms, give or take half a millisecond).
//
// So a film that loops (the films' rests) runs two parts in a hundred faster: 90 frames in 2.94 s instead of 3. A film
// that plays once keeps its speed, as the page moves with some of them, unless another one is already playing beside it.
// Nothing reads the clock but by a film's own currentTime, so whatever follows a film still does. The hero's films are
// left alone (js/ring.js cuts between them to the frame), and so is anything with sound. ?filmpace=off: none of this.
const CHROMIUM = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
const QUICK = 1.02;

if (CHROMIUM && !/[?&]filmpace=off(&|$)/.test(location.search)) {
  const plain = new Set();   // films playing once, at their own speed
  const pace = (v, rate) => {   // (both: a film that loads another file goes back to its default)
    if (v.defaultPlaybackRate !== rate) v.defaultPlaybackRate = rate;
    if (v.playbackRate !== rate) v.playbackRate = rate;
  };
  const ours = (v) => v.tagName === 'VIDEO' && v.muted && !v.closest('.hero');
  // before its first picture: two films at the same speed for a moment are enough for the page to stay at 30
  const early = (e) => { if (ours(e.target)) pace(e.target, e.target.loop ? QUICK : 1); };
  const playing = (e) => {
    const v = e.target;
    if (!ours(v)) return;
    plain.delete(v);
    for (const o of plain) if (o.paused || o.ended || !o.isConnected) plain.delete(o);
    const rate = v.loop || plain.size ? QUICK : 1;
    if (rate === 1) plain.add(v);
    pace(v, rate);
  };
  for (const t of ['loadstart', 'loadedmetadata']) document.addEventListener(t, early, true);
  for (const t of ['play', 'playing']) document.addEventListener(t, playing, true);
  document.querySelectorAll('video').forEach((v) => (v.paused ? early : playing)({ target: v }));
}
