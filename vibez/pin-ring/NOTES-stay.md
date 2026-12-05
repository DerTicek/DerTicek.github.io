**And your stay: the clouds come in from the page and are the pillows; the key comes in through the sun (5 Dec).**
Adrian: "And your stay is cool but it needs something extra it's too subtle compared to others". Built from the two
ideas pages (ideas/crossing stay 1, ideas/remakes stay 1), the lead's choice:
- A website cut of S09 (tools/stay_web/stay.py: the film's R2 copied, changes marked WEB, rendered with --part d): on
  S09's camera and light from the start, S08 never seen. It starts on bare paper at film 946 (the film's own cut
  started at 979) and ends on film 1033, the S09 still: this run's 1024 - 1033 differ from the film's frames by
  0.001 - 0.004 (mean), so the loop, poster and tile stay the film's (make_cuts.py keeps CUTS stay and only gains
  WEB_CUTS stay). 175 frames, 2.917 s (was 1.18 s): the print is open about 3.5 s.
- The clouds (film 952/955 - 996/999, cut 0.20 - 1.77 s): the film's two carrier clouds (the pillow meshes wearing
  the clouds' shape, as in the film) sail in from outside the picture, about three times their size at rest, near the
  lens, at an even pace, shrinking as they come down and in; on desktops the left one comes down from above the page
  between the headline and the print, the right one in from the right edge (on the page 0.27 - 0.95 s); the film's
  own melt (20.02 - 20.80), breath and piping take them into the pillows as they settle, while the bed rises under
  them, the headboard plumps and the throw unrolls (all the film's).
- The key (film 962 - 1014.5, cut 0.53 - 2.28 s; its spring back ends at 2.57 s): the teal room key comes in from the
  page on the window's side, big and near: on desktops from above the page's top left, across the paper over the
  headline and down past its end (on the page 0.55 - 1.5 s); one lazy half-turn (its back first, "Rove at the park"
  coming round) and a bank; it slows over the bed as the film's own fall (1.5 m, 0.26 s, tipped 17 deg) takes it, and
  lands with the film's spring back, in the S09 hold, on the film's clock (stay.py film_add: the move keyed on every
  film frame through the re-time hold).
- The page (js/stay.js, plane.js's pattern): cells of the clouds and the key, each alone, rendered by the film's camera
  over a frame ten times the film's wherever they are outside the picture and a screen sees them
  (img/props/stay-cells.webp, 180 cells, 1.3 MB; js/stay-data.js), on the cut's own clock, mapped through the picture
  and clipped at its edge. Phones, where the headline stands above the print, have their own (stay-cells-phone.webp,
  102 cells, 0.45 MB): the left cloud and the key come in from the left edge under the headline; the two versions are
  one curve from just outside the picture on (stay.py: the same tangent there), so the cut is the same. The sheet
  loads while flight plays (stay follows it on the ring) and is decoded and uploaded before its first frame. If the
  print closes while they are still out on the page, they drift out, swell a little and dissolve (0.7 s).
- The morning, bolder (stagelight.js stay, on the film's clock: ring.js already had stay in ON_FILM_CLOCK): a cool
  half-light with a crack of sun between the curtains; the curtains swish open 0.28 - 0.88 s (bunching with a small
  overshoot) and the sun lands hard: the patch brighter and warmer, the room outside it cooler; the panes, the sheer,
  the palm and the dust as before. The key's shadow (its card, narrow as it turns edge-on) and the left cloud's cross
  the patch: they take the sun away, so they are seen only where it falls (stay.js shadow(): the thing stands in the
  picture's own plane, as the cells are drawn; a sun 45 deg up from behind you and a little right lays it on the
  patch's bright near end beside the print's foot; each shadow comes as its thing comes on to the screen and goes as
  it goes into the picture). As the print closes the curtains draw shut (the patch narrows to a slit) and the
  half-light lifts with the cue.
- Re-make: blend -b -P stay.py -- --part d --probe [--variant phone] (the paths in film px, and the track the shadows
  follow), --cut, --cells [--variant phone]; then python3 -I pack.py and python3 -I assemble.py (--check compares its
  frames with the film's). Tests: __ring.stageCue('stay', t) with __ring.holdFilm(t); window.__stayShadow.
