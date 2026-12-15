// VIBEZ mascot: the film's man (film/runs/man.py) as the help launcher, live in three.js.
//
// He lives in a porthole (the launcher's disc, drawn by the page under this canvas): his body is cropped by the
// disc's inner circle, his head breaks out over the top of the frame, and to gesture he puts his right arm out of the
// porthole, his shoulder leaning into it, and reaches out over the rim, the elbow bent (a fragment shader does the
// crop in screen space, so the cut always sits on the disc the page draws). Everything he does is procedural,
// the way film/runs/man_life.py layers life on the film's keys: springs on every channel (rise, lean, the look, the
// arm's joints), so a move overshoots and settles, and the head and the hands lag behind the body; breathing on a
// 3.6 s breath, a drift that never quite settles, blinks (the film's blink shape key) and glances. His arms are posed
// as joint angles (shoulder, elbow, forearm, wrist, fingers: see "the arms"), laid on the film's rig (rig.js).
//
//   const m = await createMascot({ canvas, reduced });
//   m.layout({ w, h, cx, cy, r });   canvas size and the disc's inner circle, CSS px in the canvas
//   m.enter();                       the entrance (pop up, look round, find you, wave)
//   m.hover(on) / m.focus(on) / m.pointer(x, y) / m.pause(on)
//   m.open(on, { x, y, above })      the panel opened or closed (its middle; above: it is over his head, not beside him)
//   m.armUp                          his arm is out of the porthole (the page keeps its greeting off his hand)
//   m.see(where, onSay)              he sees himself on the page (where: () => { x, y } CSS px in the canvas, or null):
//                                    a look, a double take, a lean in; onSay() when he says so (the page's bubble)
//
// The loop runs only while he is on screen and the tab is visible: every frame while something moves fast (an
// entrance, a gesture, a glance), 30 fps for the breath of a calm idle. Reduced motion: no entrance and no loop; a
// still, with a slow blink now and then.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader, MeshoptDecoder, RoomEnvironment } from './gltf.min.js';
import { Rig } from './rig.js';

const BASE = new URL('./', import.meta.url);
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------------------------- the stage (metres)
// He faces +Z; model y is his height (1.80 m). The disc's inner circle is HOLE_R across the hole's plane, centred at
// HOLE_Y on his centre line: his shoulders are in the porthole, his head above its rim.
const HOLE_Y = 1.35;
const HOLE_R = 0.205;
const CAM_DIST = 4.2;       // a long lens: the porthole stays a circle, his face is undistorted
const CAM_Y = 1.70;         // a hair above his eyes: he looks up at you
// where he stands: rise 0 = settled in the porthole; hidden = his head under the disc
const RISE_HIDDEN = -0.95;
// His right arm gestures out of the porthole the way you put an arm out of a round window narrower than your
// shoulders: it comes up in front of his chest and out through the opening, his right shoulder leaning into it, and
// once it is out it is in front of the wall (see "the arms"). For the crop that means: the arm's own skin (ARM_SKIN:
// a share of the right arm's bones in the skin weights at least this) may be anywhere while the arm is out. On its
// way up from his side, and down to it, the arm is behind the frame like the rest of him. Out, by two gates: the
// upper arm and the sleeve round it (uUp), and the forearm from OUT_FROM of the way down it and the hand (uOut). Both
// are open while the arm is on its way out of the porthole or out, and shut while it is on its way home or hanging
// (an elbow low and out to his side can be either, so it is the way the arm is going that says which, never where
// the elbow is), but a gate only turns over while what it lets out is inside the circle, where the porthole shows him
// anyway (HOLD_R: the upper arm's while its elbow is closer to the centre than the first; the forearm's and the
// hand's while the elbow is that close too and the forearm from OUT_FROM of the way down it, the wrist and the
// fingertips are closer than the second), and there where they are deepest in it: once they stop coming in, or when
// they are well in (the third). The arm passes the middle of the porthole on its way out and back (A_IN), so a move
// turned round anywhere still turns its gates over in there, and an arm coming home late through the side of the rim
// stays whole until it is in. (If an arm were somehow past turning out with a gate still shut, it opens at once;
// once the arm hangs again, below DOWN_EL degrees, both are shut.) The upper arm's gate opens and shuts over UP_EASE
// seconds, as the sliver of his shoulder that is always outside the rim comes and goes with it. The upper arm is let
// out as a whole sleeve
// (SLEEVE: a round sleeve about the posed bone from the shoulder joint to the elbow, this thick at the shoulder and
// at the elbow, metres from the bone, and rounded off past the shoulder joint like the shoulder itself, so the top of
// his shoulder passes over the rim in one curve and the rim never runs across it; until the seventh pass it ended
// square at the joint, a corner with the rim showing over it; of the skin in it, what hangs on the arm at least
// SLEEVE_SKIN): its underside
// where it meets his chest is the armpit's fold, which hangs half on his chest, so cut by its weights alone the
// underside would end in a notch at the rim and the arm would look thinner where it comes out than further along.
// The sleeve keeps its full width into the circle, and what it lets out of the fold is only the arm's own round,
// never the chest below it (any thicker and the fold's dark crease shows under it). It fills in as the elbow swings
// out over the rim (SLEEVE_R: none while the elbow is within the first radius, whole beyond the second), so while the
// arm is in front of his chest its gate opens and shuts with only the shoulder's cap outside the circle. (WINDOW_Z:
// of the rest of the arm, only what is in front of this, metres toward you from the porthole's plane, a little behind
// it: an arm out to his side is level with his chest, and further back it would be behind his body, which is not
// drawn outside the circle and so cannot hide it. The line turns with his chest, about the upright through this
// shoulder, as his body does: a forearm held in the plane of his chest stays in front of it while he turns to look
// at the panel.)
// FLANK: and never his flank under the armpit (skin that hangs on the arm less than FLANK[0] and was further than
// FLANK[1] metres from the upper arm's bone as he was modelled, arms at rest, round past the shoulder joint: the arm's
// own round, its underside with it, is 8 to 10 cm from the bone, the flank beside it 10 to 15), nor any triangle of
// skin that touches it, while the arm is low (FLANK_EL: elevation in degrees, from all of it below the first to none of
// it above the second, the line between let out and not moving smoothly over those triangles in between). Held low and
// out, as in the offer, the upper arm runs down beside his flank, the posed sleeve takes in the long thin triangles
// from the armpit down his side, and where they crossed the rim beside the arm's underside they showed as a thin dark
// spike over the white rim, the white of the rim between it and the arm (until the eighth pass); the flank hangs only
// half on the arm, so no share of the weights alone tells it from the arm's underside the sleeve is there to fill.
// Raised, as in the wave and on the phone, those same triangles are the underside of the arm going into the armpit, and
// without them the arm would narrow at the rim (round five's pinch), so they stay.
const ARM_SKIN = 0.8, OUT_FROM = 0.3, WINDOW_Z = -0.04;
// SLEEVE_PIT: raised as in the wave (above FLANK_EL, below PIT_EL), the sleeve's underside, the side toward his chest,
// is this thick at the shoulder instead of SLEEVE[0], easing back to it round toward the top of the arm. Round at 11 cm
// there, the sleeve's end reached a centimetre or two below the arm's own underside into the armpit's fold and let out
// a tooth of it that hung down past the arm and ended in a straight cut, its dark side showing (tenth pass, 8 Dec, the
// wave: "near his armpit the sweater is weirdly cut off"; at the launcher's size a few pixels, big in the reel). At
// 9.5 cm the fold's fill still keeps the arm its full width into the rim and ends on the arm's underside (path.py:
// the wave's dip 5 %), and the top of his shoulder keeps the 11 cm round that passes over the rim in one curve.
// The phone's offer, the arm upright beside his head (80 degrees), needs the whole round into the stretched armpit
// (trimmed, it narrowed 18 % at the rim), so the trim goes as the arm rises past PIT_EL (degrees: all of it below the
// first, none above the second).
const SLEEVE = [0.11, 0.09], SLEEVE_SKIN = 0.2, SLEEVE_R = [0.18, 0.3], FLANK = [0.6, 0.1], FLANK_EL = [40, 55], SLEEVE_PIT = 0.095, PIT_EL = [68, 76];
const HOLD_R = [0.16, 0.18, 0.14], UP_EASE = 0.05, DOWN_EL = 20;
// CLEAN: what is left of the arm at the rim is cleaned, every frame it is out, after the crop: anything drawn there
// thinner than five pixels of the screen is taken away (a grey opening of the frame's coverage by a square five pixels
// across: whatever no such square fits inside goes; edges, curves and their soft pixels stay as they are), and every
// other pixel is the frame as drawn. Where: from the circle out to CLEAN[0] metres beyond it, not over his head and
// neck (CLEAN[2] either side of his middle, above the centre line) nor his hand (within CLEAN[1] of the lines from his
// wrist to the last joints of his thumb and fingers: fingers are thin by nature). The crop decides skin by skin,
// between the vertices; where it meets skin seen edge on (his flank, the armpit's fold) it leaves single pixels and
// hairlines a triangle wide: grey specks below the arm's underside, a nub a pixel proud where the underside meets the
// rim (a step four pixels long: a smaller square fits over it), a ragged edge for a frame or two, a hairline over the
// shoulder as its gate eases. Adrian sees each of these at real size; until the ninth pass they stayed.
const CLEAN = [0.095, 0.065, 0.13];
// DQ_BONES: his right arm from the shoulder joint to the wrist is skinned by dual quaternions (skin that hangs on
// these bones only: not his shoulder, his flank or his fingers, which three skins as before). Three's skinning mixes
// the bones' matrices, and where a bone turns about its own length the mix shrinks the skin toward the bone: with his
// palm up in the offer the forearm's twist bone is turned 116 degrees from the forearm and his sleeve necked to half
// its girth above the wrist (until the ninth pass). Mixed as turns, the skin keeps its distance from the bone, and the
// elbow keeps its volume as it bends.
const DQ_BONES = /^Right(Arm|ForeArm|ForeArmTwist|Hand)$/;
// HINGE: the elbow folds about the hinge he was modelled with (his forearm hangs a little bent at rest; that bend's
// axis). The upper arm is laid along the elbow by the shortest swing from hanging, so it never turned about itself,
// and in every gesture the forearm folded 80 to 90 degrees off that hinge: sideways, the point of his elbow on the
// flank of the sleeve and the bend drawn in toward the joint (until the ninth pass: "kinda weird ... thin or rotated").
// Now the upper arm turns about itself until its hinge lies across the bend, more as the elbow bends (none below
// HINGE_BEND[0] degrees, all of it from HINGE_BEND[1]: at rest he is as he was), and the forearm is laid on from its
// place at rest. His skin takes that turn down the upper arm (HINGE_ALONG: none up to that fraction of the way from
// the shoulder joint, all of it from the second), and with it the turn about its own length that the forearm is
// laid on with (the upper arm's skin hangs a little on the forearm too: left in, that turn swung it out over the rim
// in a corner for a frame); so his shoulder and everything the crop decides there are as before. (Taken only over
// the last quarter of the upper arm, the turn left a dent beside the point of the elbow; ending at the elbow itself,
// the elbow's skin kept some of the old fold.) While the arm is low (the gate of FLANK_EL), the skin under it that
// lies further from the bone than the sleeve and hangs partly on his flank takes none of the turn (HINGE_WEB: from
// the sleeve's girth, in upper arms' lengths from the bone, to none from the second, the more of it that hangs on
// his body, none at all from the third's share), each point's share then evened with its neighbours' HINGE_WEB[3]
// times so the sleeve hands its turn on to it without a step in its outline: taking its share, that skin folded
// against his flank, a dark nick where the sleeve leaves the rim in the held offer. Raised, that skin is the arm's
// underside and turns with the sleeve (kept with his flank there too, the phone's offer narrowed 13 % at the rim),
// all but the armpit's own point, the skin of it that hangs on the arm at least HINGE_PIT's share (from none of it
// kept out at the first to all at the second): turning, that point folded into a lip where the underside meets the
// rim in the wave and the phone's offer, wider than the nub the eighth pass had there.
const HINGE_BEND = [25, 55], HINGE_ALONG = [0.3, 0.9], HINGE_WEB = [0.2, 0.3, 0.2, 4], HINGE_PIT = [0.6, 0.7];

// ---------------------------------------------------------------------------------------------- his hair in free fall
// (9 Dec, Adrian: "yk how we have the effect of free fall on coins when scrolling down with the sticky scroll coins - I
// wanna do something similar to the mascot's hair - when we scroll down his hair should go up literally like he's
// free falling"; then, of the first go, which stood his curls up as they were: "idk it looks kinda weird. maybe can we
// make the hair straighten when he falls?")
// He is fixed to the screen, so while you scroll down he goes down the page with you, as the rewards' coin tower
// does: a lift going down (rewards.js, "the pile in free fall"; the same scroll speeds make the same fall, so on the
// rewards page the coins and his hair agree). The scroll pulls the floor out from under him and the air rushing up
// past him pulls his hair straight: the curls let go, every strand stands up from its root, side by side, the hair a
// tall brush of straight strands with a ragged top, its tips flickering in the air; the tips lag the roots and
// overshoot. Stop, or scroll back up, and gravity is back: it falls onto his head and curls up again as it lands, is
// pressed down a little (the curls tighter) and bounces, the tips last. He floats up a little in the porthole as he
// goes weightless and lands with a dip (his arm at home only: the rim's crop is tuned to the arm's poses).
// (Later the same day: "could you detect where the horizontal scrolls are or the section where the scroll isnt moving
// the website up so his hair doesn't move there". Where a section is pinned over the screen the scroll moves things
// inside it, not the page: no fall. The page says where, hair.held; proto/d1-paper/js/helper.js, holds.)
// How: no new geometry. His hair is the head's own surface (Meshy's hair is one shell with the head), moved in the
// vertex shader (hairMove). At load, each point of the hair is given a place on its strand: where round his head
// (round his crown, its top) and how far along (from the hairline to the crown, by the two ways over the surface).
// Pulled straight, every point goes to one sheet laid over those two numbers: the hair's own surface there, as it lies
// nearest his head, smoothed, stood up (RISE, LIFT) and opened out (FLARE), with ridges where the strands bunch (CLUMP)
// and a ragged top (RAGGED). Curls, waves, a lock lying over the others: whatever lay at one place on the strands comes
// to one place on the sheet, so nothing of the curls is left standing in it, and the layers that meet there are drawn
// alike (their way out whole, the same strands painted over them). The hairline stays put; ROOT of hair comes free.
// The colour map's curls, its shadows and its bumps are let go as the hair straightens, for strands running up it
// (STRANDS, TONE, GROOVE) with the sheen straight hair has (SHEEN, GLOSS). Five numbers a frame (the lift at the roots
// and at the tips, the flutter, two phases); at rest every number is 0 and he is drawn exactly as before.
// The two layers (roots, tips) are bodies: the air lifts them toward a whole lift (AIR: hz, damping) while he falls;
// gravity (G, in lifts per s^2: a whole lift falls in about a quarter of a second) pulls them down otherwise, three
// times as hard while you scroll up; under their rest they are on his head's own spring (CUSHION: hz, damping: they
// land, are pressed in and bounce), with the air's drag (DRAG).
const HAIR = {
  DARK: 100,          // the colour map: hair is darker than this (luminance 0-255) and less red than his skin
  RED: 50,            // (red minus green, 0-255: the hair's browns are under 42, his sweater's reds far over it)
  SPECK: 12,          // pale pieces inside the hair of this many points or fewer are hair too (a highlight)
  ROOT: 0.04,         // metres from the hairline over which the hair comes free (the hairline itself stays put)
  CHART: [48, 16, 4, 0.006],  // the sheet: cells round his head, along the strands; evened this many times; metres
                      // over the hair nearest his head that a cell's hair counts for a third as much (a lock over others)
  BASE: 0.3,          // the lowest hair rises this share of the top's (it is pulled up with the rest)
  RISE: 0.45,         // and all of it the whole way from this far along its strands (the walls stand up straight)
  LIFT: 0.06,         // metres: the top of his hair at a whole lift
  FLARE: 0.2,         // it opens out toward the top, by this share of its distance from his crown's axis
  CLUMP: 0.05,        // the bunches' ridges: this share of that distance, in and out round his head
  RAGGED: 0.35,       // the tips round the top: this share of the lift, longer and shorter
  FLAP: 0.012,        // metres: the tips' flutter at its strongest
  SQUASH: 0.6,        // pressed down: this share of the lift's size (the curls a little tighter)
  STRAIGHT: 0.8,      // straight (its colour, shadows and bumps let go) by this much of a whole lift
  STRANDS: [23, 41, 67, 109],   // the strands round his head (each finer set let go before it is finer than a pixel)
  TONE: [0.45, 1.15], // a strand's colour, its hair's colour (all of it taken together) times this, darkest to lightest
  GROOVE: 0.35,       // how far the light turns across the strands
  GLOSS: 0.15,        // straight, this much less rough
  SHEEN: [0.08, 0.12, 160, 40, 0.03, 0.015],   // the sheen's two bands (along the strands, shifted to the tip and the
                      // root; their sharpness; how bright: the first white, the second the hair's colour)
  ROOTS: { AIR: [2.1, 0.62], G: 75, CUSHION: [5.2, 0.3], DRAG: 1.2 },
  TIPS: { AIR: [1.5, 0.4], G: 55, CUSHION: [3.7, 0.22], DRAG: 0.8 },
  HEAVY: 2,           // scrolling up, gravity is this much more
  FLOAT: 0.011,       // metres: he floats up this far in the porthole at a whole fall (and his shoulders rise)
  SINK: 0.004,        // and sinks this far while you scroll up
};

// ---------------------------------------------------------------------------------------------- springs
// x'' = w^2 (target - x) - 2 zeta w x', stepped at 240 Hz (stable for every rate we use)
// a target can also travel (tween): the spring then follows an eased path, so a move starts softly and the spring
// only adds the lag, the overshoot and the settle
export const EASE = {
  io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  out: (u) => 1 - (1 - u) ** 3,
  in: (u) => u * u * u,
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
};
class Spring {
  constructor(v = 0, hz = 2, zeta = 0.7) { this.x = v; this.v = 0; this.t = v; this.tw = null; this.set(hz, zeta); }
  set(hz, zeta) { this.w = TAU * hz; this.z = zeta; return this; }
  to(t) { this.t = t; this.tw = null; return this; }
  // (delay: the target holds where it is for that long first, so one joint can start a beat after another)
  tween(t, dur, ease = EASE.io, delay = 0) { this.tw = { a: this.t, b: t, u: -delay / Math.max(dur, 1e-3), dur: Math.max(dur, 1e-3), ease }; return this; }
  snap(v) { this.x = this.t = v; this.v = 0; this.tw = null; return this; }
  step(dt, push = 0) {
    if (this.tw) {
      const w = this.tw;
      w.u = Math.min(1, w.u + dt / w.dur);
      if (w.u <= 0) { w.a = this.t; }
      else this.t = w.a + (w.b - w.a) * w.ease(w.u);
      if (w.u >= 1) this.tw = null;
    }
    const a = this.w * this.w * (this.t - this.x) - 2 * this.z * this.w * this.v + push;
    this.v += a * dt; this.x += this.v * dt;
    this.acc = a;
  }
  calm(e = 1e-4) { return !this.tw && Math.abs(this.t - this.x) < e && Math.abs(this.v) < e * 10; }
}
// ---------------------------------------------------------------------------------------------- the arms
// Both arms are posed the way an arm turns, joint by joint, never dragged by a wrist target (degrees, in his chest's
// frame):
//   el      the upper arm lifted from hanging (0 = down, 90 = level)
//   pl      which way it lifts (0 = out to his side, 90 = straight ahead)
//   rot     the upper arm turned about itself (+ = outward: a bent forearm swings out and up; - = in across his chest)
//   bend    the elbow, a hinge (0 = straight)
//   pron    the forearm turned about itself (0 = the palm to his thigh when the arm hangs; + = the palm back or down,
//           - = the palm forward or up)
//   wx      the wrist bent back (+) or forward (-)        wd   tipped toward the thumb (+) or the little finger (-)
//   curl    the fingers (0 straight .. 1 a loose fist)    spread (degrees)    thumb (0 = out, an open hand .. 1 = in)
// The elbow and the wrist follow from the angles (armDirs), so every pose is one an arm can make and a move between
// two poses turns every joint on an arc. The hand's facing comes from the shoulder and the forearm as it does on a
// person: it rides up palm-in and opens to you as the upper arm turns out.
const ACH = ['el', 'pl', 'rot', 'bend', 'pron', 'wx', 'wd', 'curl', 'spread', 'thumb'];
const CARRY = 9;            // the carrying angle: a straight arm's forearm angles this far out from the upper arm
// hanging: a little out from his side (the sweater), the elbow soft, the palm to his thigh and a little back, the
// fingers loosely curled (more toward the little finger), the thumb beside the index
const A_REST = { el: 12, pl: 20, rot: 2, bend: 17, pron: 22, wx: -5, wd: -3, curl: 0.5, spread: 0, thumb: 0.55 };
// The gestures are made out of the porthole the way you would put an arm out of a round window narrower than your
// shoulders: the arm comes up in front of his chest and out through the opening, his right shoulder leaning into it
// (his chest turns a little toward his left and he leans out: REACH_TURN, REACH_LEAN), and once it is out in front of
// the wall it reaches out the way an arm does, the elbow bent, never stretched out long (sixth pass: "is it just me or
// is the mascot's arm a lil too long?").
// through: what the arm passes on its way out and back. The elbow is coming forward into the circle and across his
// chest, the forearm reaches toward you and a little up and in, so from where you look the hand is in the middle of
// the porthole, also while he looks far to the side at the panel (his chest turns a little with his look); the hand
// loose, its palm in.
const A_IN = { el: 76, pl: 136, rot: 14, bend: 70, pron: 10, wx: -3, wd: -3, curl: 0.28, spread: 0, thumb: 0.35 };
// The poses hold the arm out to his side, in the plane of the wall, not forward toward you: an upper arm that points
// at you is foreshortened, so next to its elbow (which comes toward you, bigger) it looks thin where it leaves the
// rim; out to the side it shows its whole width from the shoulder.
// The forearm and the hand lie in the plane of his chest too, never tipped toward you (seventh pass: "the 3d mascot's
// forearm is tilted forward too much which makes even his palm a bit too tilted forward - it should be parallel with
// his body"): a forearm that comes at you is foreshortened, and you look down into the palm.
// the wave, the way you wave from a window: the upper arm out to his side, the elbow bent so the forearm stands
// upright in the plane of his chest, the hand open beside his head (its fingertips about 0.4 m from the porthole's
// centre), the palm to you, the fingers loosely spread
const A_WAVE = { el: 60.7, pl: -0.3, rot: 92.4, bend: 125.2, pron: -41.5, wx: -8.4, wd: 13.7, curl: 0.08, spread: 8, thumb: 0.05 };
// (the wave's wag, see rightArm: the upper arm's turn and the wrist's bend for each degree of the elbow and of the
// wrist's tip, so the forearm and the hand swing across in front of you and not toward you)
const WAG_ROT = 0.45, WAG_WX = -1.3;
// 'here you go': the upper arm down from the rim and a little out, the elbow bent about a right angle, the forearm
// level toward the panel in the plane of his chest, the hand open and palm up, level, at the panel's empty lower
// corner, clear of its links. Its fingertips are about 0.64 m from the centre (the wrist 0.52): with the elbow out
// of the circle and the forearm in the plane of his chest, an open hand comes no nearer (nearer, the forearm points
// at you or the elbow folds shut)
const A_SHOW = { el: 28, pl: 60, rot: 79.9, bend: 97.1, pron: -85.8, wx: -19.9, wd: 16.9, curl: 0.14, spread: 5, thumb: 0.1 };
// the same when the panel is above him (phones): the upper arm out to his side, the forearm upright toward it in the
// plane of his chest, the hand open beside his head, the palm to you (its fingertips about 0.56 m from the centre)
const A_SHOW_UP = { el: 79.7, pl: 8.5, rot: 93.7, bend: 115.8, pron: -1.6, wx: 5.6, wd: -0.3, curl: 0.14, spread: 5, thumb: 0.1 };
// how his body goes with the arm as it lifts past his side (by the upper arm's own lift, so it holds while the arm is
// out however the move was turned round; REACH_EL: none below the first lift, all of it from the second, degrees, so
// it holds whole for the offer's arm, which hangs nearly down, lifted 28 degrees): his chest turns toward his left (degrees), so his right
// shoulder leans into the opening, and he leans out of it (metres)
const REACH_TURN = 12, REACH_LEAN = 0.015, REACH_EL = [15, 30];

// a phone (a touch screen whose short side is under 760 css px; proto/d1-paper/js/phone-gate.js decides the same way)
const PHONE = matchMedia('(pointer: coarse) and (hover: none)').matches && Math.min(screen.width, screen.height) < 760;
// (phones: his start-up runs as a few tasks, not one long one, so the hero's frames go on between them. Nothing of him
// is on screen until it is done, so it is the same start, spread out. NOTES.md, "Phone hero performance". 11 Dec, the
// speed pass: on every device, not only phones; on a desktop it was one task of 100-480 ms a few seconds after load)
const breathe = () => new Promise((r) => setTimeout(r, 0));

export async function createMascot({ canvas, reduced = false, onFirstFrame } = {}) {
  // (11 Dec, the speed pass) the context is asked for here, with three's own attributes, and handed to three: where it is
  // refused (WebGL drawn in software: no GPU) the caller's fallback takes over quietly; three would log the refusal as an error
  const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no WebGL2 here (or only in software)');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pm.dispose();

  const cam = new THREE.PerspectiveCamera(20, 1, 1.5, 9);
  cam.position.set(0, CAM_Y, CAM_DIST);

  // the page's light: one soft window from the upper left, warm; a cool rim from behind on his right (your left is
  // the page), so his hair and shoulder lift off the teal
  const key = new THREE.DirectionalLight(0xfff0de, 2.55);
  key.position.set(-1.5, 2.9, 2.3); key.target.position.set(0, 1.4, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.65, bottom: -0.55, near: 1.5, far: 6 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01; key.shadow.radius = 6; key.shadow.blurSamples = 12;
  key.shadow.intensity = 0.5;           // (a hand by his face shades it, it never blots it out)
  const hemi = new THREE.HemisphereLight(0xf7f1e6, 0x5a4a3e, 1.05);
  const rim = new THREE.DirectionalLight(0xdff3ef, 1.7);
  rim.position.set(1.7, 2.3, -1.5); rim.target.position.set(0, 1.4, 0);
  scene.add(key, key.target, hemi, rim, rim.target);

  // ------------------------------------------------------------------ him
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tl = new THREE.TextureLoader();
  // (11 Dec, the speed pass) decoded off the main thread (createImageBitmap) where the browser can: an image element is
  // decoded on the main thread at its upload, 15-55 ms a map. The bitmap is made with what the upload of the element
  // asked for (not flipped, alpha not premultiplied, colour converted only for the colour map), so his maps are the same
  // pixels; without createImageBitmap, as before
  const tex = (n, srgb) => {
    const url = new URL(n, BASE).href;
    const plain = () => tl.loadAsync(url).then((t) => {
      t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t;
    });
    if (typeof createImageBitmap !== 'function') return plain();
    return fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(n))))
      .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: srgb ? 'default' : 'none' }))
      .then((bm) => {
        const t = new THREE.Texture(bm);
        t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
        return t;
      }).catch(() => plain());
  };
  const [gltf, map, normalMap, aoMap] = await Promise.all([
    loader.loadAsync(new URL('man.glb', BASE).href), tex('man-color.webp', true), tex('man-normal.webp'), tex('man-ao.webp'),
  ]);
  let mesh = null;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const holder = new THREE.Group();
  holder.add(gltf.scene);
  scene.add(holder);

  // which parts may break out of the frame: his head and neck above the rim's centre line (aFree); and his right arm
  // while it is up (aArm: how much of the skin hangs on that arm's bones; aFore: the forearm from OUT_FROM of the way
  // down it, and the hand; see the crop below)
  {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const share = (re) => {
      const on = mesh.skeleton.bones.map((b) => re.test(b.name));
      const out = new Float32Array(si.count);
      for (let i = 0; i < si.count; i++) {
        let f = 0;
        for (let k = 0; k < 4; k++) if (on[si.getComponent(i, k)]) f += sw.getComponent(i, k);
        out[i] = f;
      }
      return out;
    };
    g.setAttribute('aFree', new THREE.BufferAttribute(share(/Neck|Head/), 1));
    const arm = share(/Right(Arm|ForeArm|Hand)/);
    g.setAttribute('aArm', new THREE.BufferAttribute(arm, 1));
    // (the forearm from OUT_FROM of the way down it, and the hand, measured on him as he was modelled)
    holder.updateMatrixWorld(true);
    const joint = (n) => mesh.skeleton.bones.find((b) => b.name.endsWith(n)).getWorldPosition(V3());
    const E = joint('RightForeArm'), ax = joint('RightHand').sub(E), len2 = ax.lengthSq(), v = V3();
    const fore = share(/Right(ForeArm|Hand)/);
    for (let i = 0; i < fore.length; i++) {
      fore[i] = fore[i] >= 0.5 && mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(E).dot(ax) / len2 >= OUT_FROM ? 1 : 0;
    }
    g.setAttribute('aFore', new THREE.BufferAttribute(fore, 1));
    // (his flank under the armpit: see FLANK. Measured here, on him as he was modelled)
    const A = joint('RightArm'), ua = joint('RightForeArm').sub(A), ul2 = ua.lengthSq(), flank = new Float32Array(fore.length);
    for (let i = 0; i < flank.length; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(A);
      const d = v.addScaledVector(ua, -clamp(v.dot(ua) / ul2)).length();
      flank[i] = arm[i] < FLANK[0] && d > FLANK[1] ? 1 : 0;
    }
    g.setAttribute('aFlank', new THREE.BufferAttribute(flank, 1));
  }
  await breathe();

  // (his right arm from the shoulder joint down, without his fingers: skin that hangs on nothing else is skinned by
  // dual quaternions, see DQ_BONES; and how far along his upper arm the skin is, see HINGE)
  const dqOn = mesh.skeleton.bones.map((b) => DQ_BONES.test(b.name.replace(/^mixamorig/, '')));
  const armI = mesh.skeleton.bones.findIndex((b) => b.name.endsWith('RightArm')), foreI = mesh.skeleton.bones.findIndex((b) => b.name.endsWith('RightForeArm'));
  // (the mesh's points as one surface: copies of one point along the texture's seams are one; and which touch which.
  // The hair uses them too)
  let ptOf = null, ptNb = null;
  {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, dq = new Float32Array(si.count), ut = new Float32Array(si.count), uw = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let ok = true;
      for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0 && !dqOn[si.getComponent(i, k)]) ok = false;
      dq[i] = ok ? 1 : 0;
    }
    g.setAttribute('aDq', new THREE.BufferAttribute(dq, 1));
    holder.updateMatrixWorld(true);
    const S = mesh.skeleton.bones[armI].getWorldPosition(V3()), ax = mesh.skeleton.bones[armI].children.find((c) => c.isBone).getWorldPosition(V3()).sub(S), l2 = ax.lengthSq(), v = V3(), arm = g.attributes.aArm;
    for (let i = 0; i < ut.length; i++) {
      const t = mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(S).dot(ax) / l2, d = v.addScaledVector(ax, -t).length() / Math.sqrt(l2);
      const a = arm.getX(i), r = smooth((t - HINGE_ALONG[0]) / (HINGE_ALONG[1] - HINGE_ALONG[0])), web = smooth((d - HINGE_WEB[0]) / (HINGE_WEB[1] - HINGE_WEB[0])) * smooth((1 - a) / HINGE_WEB[2]);
      ut[i] = r * (1 - web * smooth((a - HINGE_PIT[0]) / (HINGE_PIT[1] - HINGE_PIT[0])));
      uw[i] = r * (1 - web);
    }
    g.setAttribute('aUt', new THREE.BufferAttribute(ut, 1));
    // (with the arm low, evened with its neighbours' HINGE_WEB[3] times; copies of one point along the texture's seams
    // count as one)
    const P = g.attributes.position, ix = g.index.array, key = new Map(), grp = new Int32Array(ut.length);
    for (let i = 0; i < ut.length; i++) {
      const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
      if (!key.has(k)) key.set(k, key.size);
      grp[i] = key.get(k);
    }
    const nb = Array.from({ length: key.size }, () => new Set());
    for (let t = 0; t < ix.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) nb[grp[ix[t + a]]].add(grp[ix[t + b]]);
    let f = new Float32Array(key.size);
    for (let i = 0; i < ut.length; i++) f[grp[i]] = uw[i];
    for (let n = 0; n < HINGE_WEB[3]; n++) {
      const h = new Float32Array(f.length);
      nb.forEach((s, j) => { let m = 0; for (const k of s) m += f[k]; h[j] = s.size ? 0.5 * f[j] + 0.5 * m / s.size : f[j]; });
      f = h;
    }
    for (let i = 0; i < ut.length; i++) uw[i] = f[grp[i]];
    g.setAttribute('aUw', new THREE.BufferAttribute(uw, 1));
    ptOf = grp; ptNb = nb;
  }
  await breathe();

  // ------------------------------------------------------------------ his hair (see HAIR)
  // Measured once on him as he was modelled, point by point (copies along the seams as one, so the surface never
  // opens): which of him is hair, how far each point of it is from the hairline (its roots) and from his crown, and so
  // where it is on its strand; where that is on the sheet the hair makes pulled straight, and which way the sheet faces
  // there. Nothing of it moves until he falls.
  const headB = mesh.skeleton.bones.find((b) => /Head$/.test(b.name));
  const hairU = {
    uHairL: { value: new THREE.Vector4() },     // the lift at the roots, at the tips, the air's flutter, its sway's phase
    uHairP: { value: new THREE.Vector4(0, HAIR.LIFT, 0, HAIR.FLAP) },   // the shiver's phase; the sizes (m)
    uHairC: { value: V3() },                    // the middle of his hair now (on his crown's axis), in the mesh's space
    uHairR: { value: new THREE.Matrix3() },     // his head's turn since he was measured
    uHairCol: { value: new THREE.Color() },     // his hair's colour, all of it taken together
  };
  const hairRest = { qi: new THREE.Quaternion(), c: V3() };
  const hairDebug = {};
  await (async () => {
    const t0 = performance.now();
    const g = mesh.geometry, n = g.attributes.position.count, NP = ptNb.length;
    const uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = V3();
    holder.updateMatrixWorld(true);
    // the hair by its colour: dark and not red (the sweater), on his head's bones (his eyebrows, lashes and eyes are
    // dark too: they are not joined to it, see below). The colour map is read where it already is, on the GPU (drawn
    // into a 2D canvas it is decoded a second time on the page's thread: 60 ms on a slow phone): a point a vertex,
    // its colour at the vertex's UV two mip levels down (256 texels across: a lock is many texels wide), back to sRGB
    const TS = Math.ceil(Math.sqrt(n)), px = new Uint8Array(TS * TS * 4);
    {
      const rt = new THREE.WebGLRenderTarget(TS, TS, { depthBuffer: false });
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const uvs = new Float32Array(n * 2);                  // (stored quantized: read through the attribute)
      for (let i = 0; i < n; i++) { uvs[i * 2] = uv.getX(i); uvs[i * 2 + 1] = uv.getY(i); }
      pg.setAttribute('aUv', new THREE.BufferAttribute(uvs, 2));
      const pm = new THREE.ShaderMaterial({
        uniforms: { map: { value: map }, uN: { value: TS } },
        vertexShader: `uniform float uN; attribute vec2 aUv; varying vec2 vUv;
          void main() { float i = float(gl_VertexID); vUv = aUv; gl_PointSize = 1.0;
            gl_Position = vec4((mod(i, uN) + 0.5) / uN * 2.0 - 1.0, (floor(i / uN) + 0.5) / uN * 2.0 - 1.0, 0.0, 1.0); }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv;
          void main() { vec3 c = textureLod(map, vUv, 2.0).rgb; gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0); }`,
        depthTest: false, depthWrite: false, toneMapped: false,
      });
      const pts = new THREE.Points(pg, pm), sc = new THREE.Scene();
      pts.frustumCulled = false; sc.add(pts);
      const was = renderer.getRenderTarget();
      renderer.setRenderTarget(rt); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, TS, TS, px);
      renderer.setRenderTarget(was);
      rt.dispose(); pg.dispose(); pm.dispose();
    }
    const tm = [performance.now() - t0];
    // his head's points (on its bones at least half), where they are as he was modelled, and which are dark
    const onHead = mesh.skeleton.bones.map((b) => /Head/.test(b.name));
    const head = new Uint8Array(NP), dark = new Uint8Array(NP), pos = new Float32Array(NP * 3), hw = new Float32Array(NP).fill(1);
    for (let i = 0; i < n; i++) {
      let h = 0;
      for (let k = 0; k < 4; k++) if (onHead[si.getComponent(i, k)]) h += sw.getComponent(i, k);
      if (h < 0.5) continue;
      const j = ptOf[i];
      hw[j] = Math.min(hw[j], h);
      if (!head[j]) { head[j] = 1; mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z; }
      const o = i * 4;
      if (0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2] < HAIR.DARK && px[o] - px[o + 1] < HAIR.RED) dark[j] = 1;
    }
    // (which head points touch which, as flat arrays: the walks below are many)
    const HP = [];
    for (let j = 0; j < NP; j++) if (head[j]) HP.push(j);
    const off = new Int32Array(NP + 1), adjL = [];
    for (let j = 0; j < NP; j++) { off[j] = adjL.length; if (head[j]) for (const b of ptNb[j]) if (head[b]) adjL.push(b); }
    off[NP] = adjL.length;
    const adj = Int32Array.from(adjL);
    const d2AB = (a, b) => { const x = pos[a * 3] - pos[b * 3], y = pos[a * 3 + 1] - pos[b * 3 + 1], z = pos[a * 3 + 2] - pos[b * 3 + 2]; return x * x + y * y + z * z; };
    tm.push(performance.now() - t0);
    await breathe();
    // its pieces: the hair is the one big piece; small pale specks inside it (a highlight, a texel of scalp) are hair
    const pieces = (on) => {
      const id = new Int32Array(NP).fill(-1), size = [], st = new Int32Array(NP);
      for (const j of HP) {
        if (!on[j] || id[j] >= 0) continue;
        const k = size.length; let top = 0, cnt = 0;
        st[top++] = j; id[j] = k;
        while (top) { const a = st[--top]; cnt++; for (let e = off[a]; e < off[a + 1]; e++) { const b = adj[e]; if (on[b] && id[b] < 0) { id[b] = k; st[top++] = b; } } }
        size.push(cnt);
      }
      return { id, size };
    };
    const dk = pieces(dark);
    const big = dk.size.indexOf(Math.max(...dk.size));
    const hair = new Uint8Array(NP), notHair = new Uint8Array(NP);
    for (const j of HP) { hair[j] = dk.id[j] === big ? 1 : 0; notHair[j] = 1 - hair[j]; }
    const pale = pieces(notHair);
    for (const j of HP) if (notHair[j] && pale.size[pale.id[j]] <= HAIR.SPECK) hair[j] = 1;
    {
      const lin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      let r = 0, gg = 0, b = 0, k = 0;
      for (let i = 0; i < n; i++) {
        if (!hair[ptOf[i]] || !dark[ptOf[i]]) continue;
        r += lin(px[i * 4]); gg += lin(px[i * 4 + 1]); b += lin(px[i * 4 + 2]); k++;
      }
      hairU.uHairCol.value.setRGB(r / k, gg / k, b / k, THREE.LinearSRGBColorSpace);
    }
    // how far each point of it is from the hairline, over the surface (the hairline itself stays put: the roots)
    const hk = new Float32Array(adj.length + NP), hv = new Int32Array(adj.length + NP);
    let hn = 0;
    const push = (j, d) => {
      let i = hn++;
      while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= d) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
      hk[i] = d; hv[i] = j;
    };
    const pop = () => {
      const j = hv[0], d = hk[--hn], last = hv[hn];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1; if (l >= hn) break;
        const m = l + 1 < hn && hk[l + 1] < hk[l] ? l + 1 : l;
        if (hk[m] >= d) break;
        hk[i] = hk[m]; hv[i] = hv[m]; i = m;
      }
      hk[i] = d; hv[i] = last;
      return j;
    };
    const walk = (from) => {                  // over the hair from the points 'from' picks (0 there)
      const D = new Float32Array(NP).fill(Infinity);
      hn = 0;
      for (const j of HP) if (hair[j] && from(j)) { D[j] = 0; push(j, 0); }
      while (hn) {
        const d = hk[0], a = pop();
        if (d > D[a]) continue;
        for (let e = off[a]; e < off[a + 1]; e++) {
          const b = adj[e];
          if (!hair[b]) continue;
          const nd = d + Math.sqrt(d2AB(a, b));
          if (nd < D[b]) { D[b] = nd; push(b, nd); }
        }
      }
      return D;
    };
    const dist = walk((j) => { for (let e = off[j]; e < off[j + 1]; e++) if (!hair[adj[e]]) return true; return false; });
    tm.push(performance.now() - t0);
    await breathe();
    // his crown (the hair's top), and the axis up through it the strands stand round; the middle of the hair on it
    const ys = [];
    for (const j of HP) if (hair[j]) ys.push(pos[j * 3 + 1]);
    ys.sort((a, b) => a - b);
    const ylo = ys[Math.floor(ys.length * 0.05)], yhi = ys[ys.length - 1];
    let top = -1;
    for (const j of HP) if (hair[j] && (top < 0 || pos[j * 3 + 1] > pos[top * 3 + 1])) top = j;
    const C0 = V3(pos[top * 3], ylo + 0.4 * (yhi - ylo), pos[top * 3 + 2]);
    hairRest.c.copy(C0); headB.worldToLocal(hairRest.c);
    headB.getWorldQuaternion(hairRest.qi).invert();
    // its strands: each point of it by where round his head it is (th, round the axis) and how far along its strand
    // (sv: 0 at the hairline, 1 at his crown: its way from the hairline over that and its way on to the crown). Pulled
    // straight, the hair there goes to where the hair's own surface is, near his head, at that (th, sv): curls and
    // waves, a lock lying over the others, all of it at one (th, sv) comes to one place on one smooth sheet
    const [TB, VB, BLUR] = HAIR.CHART;
    const th = new Float32Array(NP), sv = new Float32Array(NP);
    const tAt = (a) => (a / TAU + 0.5) * TB - 0.5;                   // (bins' middles at whole numbers)
    const ring = (a) => ((a % TB) + TB) % TB;
    const fillBlur = (F, W, nt, nv, passes) => {                       // empty cells from their neighbours; then evened
      for (let left = 1, it = 0; left && it < 64; it++) {
        left = 0;
        const F0 = F.slice(), W0 = W.slice();
        for (let i = 0; i < nt; i++) for (let k = 0; k < nv; k++) {
          const o = k * nt + i;
          if (W0[o] > 0) continue;
          let f = 0, w = 0;
          for (const [di, dk] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const kk = k + dk; if (kk < 0 || kk >= nv) continue;
            const q = kk * nt + ring(i + di);
            if (W0[q] > 0) { f += F0[q]; w++; }
          }
          if (w) { F[o] = f / w; W[o] = 1; } else left++;
        }
      }
      for (let n = 0; n < passes; n++) {
        let A = F.slice();
        for (let k = 0; k < nv; k++) for (let i = 0; i < nt; i++) F[k * nt + i] = 0.25 * A[k * nt + ring(i - 1)] + 0.5 * A[k * nt + i] + 0.25 * A[k * nt + ring(i + 1)];
        if (nv < 2) continue;
        A = F.slice();
        for (let k = 0; k < nv; k++) for (let i = 0; i < nt; i++) F[k * nt + i] = 0.25 * A[Math.max(k - 1, 0) * nt + i] + 0.5 * A[k * nt + i] + 0.25 * A[Math.min(k + 1, nv - 1) * nt + i];
      }
    };
    const dTop = walk((j) => j === top);
    for (const j of HP) if (hair[j]) {
      th[j] = Math.atan2(pos[j * 3 + 2] - C0.z, pos[j * 3] - C0.x);
      sv[j] = isFinite(dTop[j]) && isFinite(dist[j]) ? dist[j] / Math.max(dist[j] + dTop[j], 1e-6) : 1;
    }
    const lerpT = (F, x, k = 0) => { const i = Math.floor(x), f = x - i; return F[k * TB + ring(i)] * (1 - f) + F[k * TB + ring(i + 1)] * f; };
    // the sheet: how far out from the axis and how high, by (th, sv) (evened, its gaps filled from its neighbours)
    const SR = new Float32Array(TB * VB), SY = new Float32Array(TB * VB), SW = new Float32Array(TB * VB), lo = new Float32Array(TB * VB).fill(1);
    const cell = (j) => Math.min(VB - 1, Math.round(sv[j] * (VB - 1))) * TB + ring(Math.round(tAt(th[j])));
    const rOf = (j) => Math.hypot(pos[j * 3] - C0.x, pos[j * 3 + 2] - C0.z);
    for (const j of HP) if (hair[j]) lo[cell(j)] = Math.min(lo[cell(j)], rOf(j));
    // (what lies over the hair there, a lock over the rest, counts for less: the sheet is the hair close to his head)
    for (const j of HP) {
      if (!hair[j]) continue;
      const o = cell(j), w = Math.exp(-(rOf(j) - lo[o]) / HAIR.CHART[3]);
      SR[o] += rOf(j) * w; SY[o] += pos[j * 3 + 1] * w; SW[o] += w;
    }
    for (let o = 0; o < SW.length; o++) if (SW[o] > 0) { SR[o] /= SW[o]; SY[o] /= SW[o]; }
    const SW2 = SW.slice();
    fillBlur(SR, SW, TB, VB, BLUR); fillBlur(SY, SW2, TB, VB, BLUR);
    const sheet = (a, u) => { const x = tAt(a), y = u * (VB - 1), k = Math.min(Math.floor(y), VB - 2), f = y - k; return [lerpT(SR, x, k) * (1 - f) + lerpT(SR, x, k + 1) * f, lerpT(SY, x, k) * (1 - f) + lerpT(SY, x, k + 1) * f]; };
    // the bunches (a ridge each, from halfway up) and the ragged top (the tips not all as long, a ring short of the
    // crown, where all of them meet), round the head; the rise (all of it the whole way from RISE along the strands)
    const wav = (a, F) => (Math.sin(F[0] * a + 1.3) + 0.6 * Math.sin(F[1] * a + 0.4) + 0.4 * Math.sin(F[2] * a + 2.2)) / 2;
    const tipAt = (u) => smooth((u - 0.35) / 0.35) * (1 - smooth((u - 0.8) / 0.2));
    const lift = (a, u, m) => m * (HAIR.BASE + (1 - HAIR.BASE) * smooth(u / HAIR.RISE)) * (1 + HAIR.RAGGED * wav(a, [5, 11, 17]) * tipAt(u));
    // where a strand's point stands at a whole lift: on the sheet, drawn in to the axis at the crown, the bunches,
    // opened out to the top, up
    const standAt = (a, u, out) => {
      const [r, h] = sheet(a, u), rr = r * (1 - smooth((u - 0.8) / 0.2) ** 2) * (1 + HAIR.CLUMP * wav(a, [9, 14, 23]) * smooth(u / 0.5)) * (1 + HAIR.FLARE * u * u);
      out[0] = C0.x + Math.cos(a) * rr; out[1] = h + HAIR.LIFT * lift(a, u, 1); out[2] = C0.z + Math.sin(a) * rr;
      return out;
    };
    const G = new Float32Array(NP), D = new Float32Array(NP * 3), pf = pos.slice(), nA = new Float32Array(NP * 3), mm = new Float32Array(NP), kk = new Float32Array(NP);
    const P0 = [0, 0, 0], P1 = [0, 0, 0], P2 = [0, 0, 0], e = 0.01;
    let done = 0;
    for (const j of HP) {
      if (!hair[j]) continue;
      if (++done % 900 === 0) await breathe();
      // (m: how free of the hairline, the hairline itself stays put; k: as free, and carried by his head alone, not his
      // neck: such points are taken to their place as his head carries it, so where layers meet they meet exactly)
      const o = j * 3, a = th[j], u = sv[j], m = mm[j] = smooth(dist[j] / HAIR.ROOT);
      kk[j] = m * smooth((hw[j] - 0.85) / 0.15);
      G[j] = lift(a, u, m);
      standAt(a, u, P0);
      for (let k = 0; k < 3; k++) { D[o + k] = m * (P0[k] - pos[o + k]); pf[o + k] = pos[o + k] + D[o + k]; }
      D[o + 1] -= HAIR.LIFT * G[j];                                  // (the rise itself is along up, apart)
      // the sheet's own way out there (across: round the head; along: up the strand)
      const ue = u < 1 - e ? e : -e;
      standAt(a + e, u, P1); standAt(a, u + ue, P2);
      const ax = P1[0] - P0[0], ay = P1[1] - P0[1], az = P1[2] - P0[2], bx = (P2[0] - P0[0]) * Math.sign(ue), by = (P2[1] - P0[1]) * Math.sign(ue), bz = (P2[2] - P0[2]) * Math.sign(ue);
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * Math.cos(a) + 0.5 * ny + nz * Math.sin(a) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1;
      nA[o] = nx / l; nA[o + 1] = ny / l; nA[o + 2] = nz / l;
    }
    tm.push(performance.now() - t0);
    await breathe();
    // how the surface turns on the way: by the sheet's own way out where the hair is free, by its triangles nearer the
    // hairline and beside it
    const near = new Uint8Array(NP);
    for (const j of HP) if (hair[j]) { near[j] = 1; for (let k = off[j]; k < off[j + 1]; k++) near[adj[k]] = 1; }
    const TR = [], ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ptOf[ix[t]], b = ptOf[ix[t + 1]], c2 = ptOf[ix[t + 2]];
      if ((near[a] || near[b] || near[c2]) && head[a] && head[b] && head[c2]) TR.push(a * 3, b * 3, c2 * 3);
    }
    const normals = (P) => {
      const out = new Float32Array(NP * 3);
      for (let t = 0; t < TR.length; t += 3) {
        const a = TR[t], b = TR[t + 1], c2 = TR[t + 2];
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c2] - P[a], vy = P[c2 + 1] - P[a + 1], vz = P[c2 + 2] - P[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const k of [a, b, c2]) { out[k] += x; out[k + 1] += y; out[k + 2] += z; }
      }
      for (let o = 0; o < out.length; o += 3) { const l = Math.hypot(out[o], out[o + 1], out[o + 2]); if (l > 0) { out[o] /= l; out[o + 1] /= l; out[o + 2] /= l; } }
      return out;
    };
    // (the free hair is given its way out whole, so where its layers meet they are lit alike; nearer the hairline the
    // surface turns by as much as its triangles do, from however it was lit: N, its way out at a whole lift, less what
    // it is taken from, his own normal by m, by its triangles' the rest)
    const nR = normals(pos), nF = normals(pf), dN = new Float32Array(NP * 3);
    for (const j of HP) {
      if (!near[j]) continue;
      const o = j * 3, m = mm[j];
      let x = (1 - m) * nF[o] + m * nA[o], y = (1 - m) * nF[o + 1] + m * nA[o + 1], z = (1 - m) * nF[o + 2] + m * nA[o + 2];
      const l = Math.hypot(x, y, z) || 1;
      dN[o] = x / l - (1 - kk[j]) * nR[o]; dN[o + 1] = y / l - (1 - kk[j]) * nR[o + 1]; dN[o + 2] = z / l - (1 - kk[j]) * nR[o + 2];
    }
    // onto the vertices: aHair (G, sv: < 0 not hair nor beside it, the shader leaves it alone; k; hair), aHairD (the
    // way to its place at a whole lift less the rise, and k of where it is from the middle of the hair), aHairN (its way
    // out there, less 1 - k of the way it was)
    const aH = new Float32Array(n * 4), aD = new Float32Array(n * 3), aN = new Float32Array(n * 3), C = [C0.x, C0.y, C0.z];
    for (let i = 0; i < n; i++) {
      const j = ptOf[i];
      aH[i * 4] = G[j]; aH[i * 4 + 1] = near[j] ? sv[j] : -1; aH[i * 4 + 2] = kk[j]; aH[i * 4 + 3] = hair[j];
      for (let k = 0; k < 3; k++) { aD[i * 3 + k] = D[j * 3 + k] + kk[j] * (pos[j * 3 + k] - C[k]); aN[i * 3 + k] = dN[j * 3 + k]; }
    }
    g.setAttribute('aHair', new THREE.BufferAttribute(aH, 4));
    g.setAttribute('aHairD', new THREE.BufferAttribute(aD, 3));
    g.setAttribute('aHairN', new THREE.BufferAttribute(aN, 3));
    Object.assign(hairDebug, { hair, head, dark, dist, dTop, G, sv, th, pos, pf, ptOf, SR, SY, points: ys.length, ms: performance.now() - t0, tm });
  })();
  await breathe();
  // the upper arm's roll (see HINGE), and the skin's share of it: all of it at the elbow, none at the shoulder; and the
  // forearm's own turn about its length that comes with it (uForeRoll), taken back off the same skin the same way, so
  // where the upper arm's skin takes none of it, it is drawn as it was, its small share of the forearm too; uArmWeb:
  // how low the arm is (crop.uFl), and with it how much of the skin under it stays with his flank (HINGE_WEB)
  const bindOf = (i) => mesh.skeleton.boneInverses[i].clone().invert();
  const armU = {
    uArmRoll: { value: 0 }, uArmIdx: { value: armI }, uArmBind: { value: bindOf(armI) }, uArmInv: { value: mesh.skeleton.boneInverses[armI].clone() },
    uForeRoll: { value: 0 }, uForeIdx: { value: foreI }, uForeBind: { value: bindOf(foreI) }, uForeInv: { value: mesh.skeleton.boneInverses[foreI].clone() },
    uArmWeb: { value: 1 },
  };
  // the same on the CPU, for the checks (tools/mascot/path.py): vertex i as drawn, in the mesh's own space
  const _dqL = V3(), _dqP = V3(), _dqM = new THREE.Matrix4(), _dqC = new THREE.Matrix4(), _dqY = new THREE.Matrix4(), _dqT = V3(), _dqS = V3(), _dqQ = new THREE.Quaternion(), _dqR = [0, 0, 0, 0], _dqE = [0, 0, 0, 0];
  const boneAt = (i, b, out) => {
    out.multiplyMatrices(mesh.skeleton.bones[b].matrixWorld, mesh.skeleton.boneInverses[b]);
    const k = 1 - THREE.MathUtils.lerp(mesh.geometry.attributes.aUt.getX(i), mesh.geometry.attributes.aUw.getX(i), armU.uArmWeb.value);
    if (b === armI && armU.uArmRoll.value * k) out.multiply(_dqC.copy(armU.uArmBind.value).multiply(_dqY.makeRotationY(-armU.uArmRoll.value * k)).multiply(armU.uArmInv.value));
    if (b === foreI && armU.uForeRoll.value * k) out.multiply(_dqC.copy(armU.uForeBind.value).multiply(_dqY.makeRotationY(-armU.uForeRoll.value * k)).multiply(armU.uForeInv.value));
    return out.premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix);
  };
  function vertexAt(i, out) {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, k = g.attributes.aDq.getX(i);
    let onArm = false;
    for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) > 0 && (si.getComponent(i, j) === armI || si.getComponent(i, j) === foreI)) onArm = true;
    if (!(k > 0) && !(onArm && armU.uArmRoll.value)) return mesh.getVertexPosition(i, out);
    // (his blink is on his eyelids only, never on the arm: no morph to add here)
    _dqP.fromBufferAttribute(g.attributes.position, i);
    _dqL.set(0, 0, 0); _dqR.fill(0); _dqE.fill(0);
    let q0 = null, sc = 0;
    for (let j = 0; j < 4; j++) {
      const w = sw.getComponent(i, j); if (!(w > 0)) continue;
      boneAt(i, si.getComponent(i, j), _dqM);
      _dqL.addScaledVector(_dqT.copy(_dqP).applyMatrix4(_dqM), w);
      if (!(k > 0)) continue;
      _dqM.decompose(_dqT, _dqQ, _dqS);
      const r = [_dqQ.x, _dqQ.y, _dqQ.z, _dqQ.w];
      if (!q0) q0 = r.slice();
      const sg = r[0] * q0[0] + r[1] * q0[1] + r[2] * q0[2] + r[3] * q0[3] < 0 ? -w : w;
      const t = _dqT, ew = -0.5 * (t.x * r[0] + t.y * r[1] + t.z * r[2]);
      const ex = 0.5 * (t.x * r[3] + t.y * r[2] - t.z * r[1]), ey = 0.5 * (t.y * r[3] + t.z * r[0] - t.x * r[2]), ez = 0.5 * (t.z * r[3] + t.x * r[1] - t.y * r[0]);
      for (let c = 0; c < 4; c++) _dqR[c] += sg * r[c];
      sc += w * _dqS.x;
      _dqE[0] += sg * ex; _dqE[1] += sg * ey; _dqE[2] += sg * ez; _dqE[3] += sg * ew;
    }
    if (!(k > 0)) return out.copy(_dqL);
    const n = Math.hypot(..._dqR);
    const [x, y, z, w] = _dqR.map((c) => c / n), [ex, ey, ez, ew] = _dqE.map((c) => c / n);
    const p = out.copy(_dqP).multiplyScalar(sc), cx = y * p.z - z * p.y + w * p.x, cy = z * p.x - x * p.z + w * p.y, cz = x * p.y - y * p.x + w * p.z;
    const tx = 2 * (w * ex - ew * x + (y * ez - z * ey)), ty = 2 * (w * ey - ew * y + (z * ex - x * ez)), tz = 2 * (w * ez - ew * z + (x * ey - y * ex));
    return p.set(p.x + 2 * (y * cz - z * cy) + tx, p.y + 2 * (z * cx - x * cz) + ty, p.z + 2 * (x * cy - y * cx) + tz).lerp(_dqL, 1 - k);
  }

  // the crop, in screen space: inside the disc's inner circle, or above its centre line for his head and neck. And
  // his right arm's own skin anywhere while that arm is up (uOut for the forearm and the hand, uUp for the rest of
  // the arm: see ARM_SKIN), in front of WINDOW_Z's line (uWin, turned with his chest); and his upper arm as a whole
  // sleeve, its end at the shoulder round (uSA, uSB: the posed shoulder joint and elbow; uSl: SLEEVE, SLEEVE_SKIN), not
  // his flank while the arm is low (vFlank, uFl: FLANK, FLANK_EL), while uUp is. The gates only change while what they
  // let out is inside the circle (see rightArm), and his shoulder leans into the opening while the arm is up: nothing
  // appears or goes at once, and what you see of the arm is never cut anywhere but where it passes behind the rim,
  // as his chest does, its underside running on into the circle at its full width. (The arm's share of the skin and
  // the sleeve are read as they fall between the vertices, so the arm's edge at the armpit is a smooth outline, not
  // the mesh's triangles.)
  const crop = { uHole: { value: new THREE.Vector3(0, 0, 1) }, uCut: { value: 0 }, uCropOn: { value: 1 }, uWin: { value: new THREE.Vector4(0, 0, 1, WINDOW_Z) }, uOut: { value: 0 }, uUp: { value: 0 }, uSA: { value: V3() }, uSB: { value: V3() }, uSl: { value: V3(SLEEVE[0], SLEEVE[1], SLEEVE_SKIN) }, uFl: { value: 1 }, uPit: { value: new THREE.Vector4(0, -1, 0, SLEEVE[0]) } };
  // dual quaternion skinning for what aDq marks (see DQ_BONES); the rest of him as three skins him
  const withDQ = (sh) => {
    Object.assign(sh.uniforms, armU, hairU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>
        #ifdef USE_SKINNING
        attribute vec4 aHair;
        attribute vec3 aHairD;
        attribute vec3 aHairN;
        uniform vec4 uHairL;
        uniform vec4 uHairP;
        uniform vec3 uHairC;
        uniform mat3 uHairR;
        vec3 hairQ = vec3(0.0);
        // his hair in free fall (see HAIR): the lift where this point is (the tips lag the roots); up when he falls,
        // pressed down a little when he lands or is pushed up the page
        float hairLift() {
          float L = mix(uHairL.x, uHairL.y, aHair.y * aHair.y);
          return L > 0.0 ? L : ${HAIR.SQUASH.toFixed(3)} * L;
        }
        // where this point of his hair goes (mesh space, metres), from where it is drawn now (p). hairQ: where it
        // stands at a whole lift, from the middle of his hair, his head as he was measured (a strand's place)
        vec3 hairMove(vec3 p) {
          float G = aHair.x, v = aHair.y, k = aHair.z, L = hairLift();
          vec3 rise = vec3(0.0, uHairP.y * G, 0.0);
          // pulled straight and up (all of it with the lift: pressed, the other way: the curls curl tighter). The free
          // hair is taken to its place as his head carries it (aHairD from his head's middle, k: so where its layers
          // meet they meet exactly); nearer the hairline, and where his neck has a share of it, by as much as that
          vec3 d = L * (uHairR * aHairD + k * (uHairC - p) + rise);
          // the air: the strands sway in sheets, the sway running round his head and up to the tips (the roots
          // still), a faster shiver through it, and the tips bob
          float E = uHairL.z;
          if (E > 0.0) {
            float th = atan(hairQ.z, hairQ.x);
            vec3 rd = uHairR * vec3(cos(th), 0.0, sin(th)), td = uHairR * vec3(-sin(th), 0.0, cos(th));
            float a1 = sin(uHairL.w + 3.0 * th - 4.0 * v), a2 = sin(uHairP.x + 7.0 * th - 9.0 * v), a3 = sin(uHairL.w * 1.7 - 11.0 * th + 3.0 * v);
            d += E * uHairP.w * G * v * v * (td * (a1 + 0.3 * a2) + rd * (0.45 * a2 + 0.25 * a3) + vec3(0.0, 0.35 * a3, 0.0));
          }
          return d;
        }
        attribute float aDq;
        attribute float aUt;
        attribute float aUw;
        uniform float uArmWeb;
        uniform float uArmRoll;
        uniform float uArmIdx;
        uniform mat4 uArmBind;
        uniform mat4 uArmInv;
        uniform float uForeRoll;
        uniform float uForeIdx;
        uniform mat4 uForeBind;
        uniform mat4 uForeInv;
        mat4 dqRollY(float a) { float c = cos(a), s = sin(a); return mat4(c, 0.0, -s, 0.0, 0.0, 1.0, 0.0, 0.0, s, 0.0, c, 0.0, 0.0, 0.0, 0.0, 1.0); }
        // a bone's turn and place in the mesh's own space, as a unit dual quaternion (r: the turn, e: the place)
        // (and its size: the skeleton is drawn a little smaller than the mesh was bound, the same for every bone)
        void dqOf(mat4 m, out vec4 r, out vec4 e, out float s) {
          mat4 b = bindMatrixInverse * m * bindMatrix;
          s = length(b[0].xyz);
          vec3 c0 = normalize(b[0].xyz), c1 = normalize(b[1].xyz), c2 = normalize(b[2].xyz), t = b[3].xyz;
          float tr = c0.x + c1.y + c2.z;
          if (tr > 0.0) { float k = sqrt(tr + 1.0) * 2.0; r = vec4((c1.z - c2.y) / k, (c2.x - c0.z) / k, (c0.y - c1.x) / k, 0.25 * k); }
          else if (c0.x > c1.y && c0.x > c2.z) { float k = sqrt(1.0 + c0.x - c1.y - c2.z) * 2.0; r = vec4(0.25 * k, (c1.x + c0.y) / k, (c2.x + c0.z) / k, (c1.z - c2.y) / k); }
          else if (c1.y > c2.z) { float k = sqrt(1.0 + c1.y - c0.x - c2.z) * 2.0; r = vec4((c1.x + c0.y) / k, 0.25 * k, (c2.y + c1.z) / k, (c2.x - c0.z) / k); }
          else { float k = sqrt(1.0 + c2.z - c0.x - c1.y) * 2.0; r = vec4((c2.x + c0.z) / k, (c2.y + c1.z) / k, 0.25 * k, (c0.y - c1.x) / k); }
          e = vec4(0.5 * (t * r.w + cross(t, r.xyz)), -0.5 * dot(t, r.xyz));
        }
        #endif`)
      .replace('#include <skinbase_vertex>', `#include <skinbase_vertex>
        #ifdef USE_SKINNING
        // (the upper arm's roll, taken back off the skin toward the shoulder: see HINGE)
        float ut = mix(aUt, aUw, uArmWeb);
        if (ut < 1.0 && (uArmRoll != 0.0 || uForeRoll != 0.0)) {
          mat4 ua = uArmBind * dqRollY(-uArmRoll * (1.0 - ut)) * uArmInv, uf = uForeBind * dqRollY(-uForeRoll * (1.0 - ut)) * uForeInv;
          if (abs(skinIndex.x - uArmIdx) < 0.5) boneMatX = boneMatX * ua; else if (abs(skinIndex.x - uForeIdx) < 0.5) boneMatX = boneMatX * uf;
          if (abs(skinIndex.y - uArmIdx) < 0.5) boneMatY = boneMatY * ua; else if (abs(skinIndex.y - uForeIdx) < 0.5) boneMatY = boneMatY * uf;
          if (abs(skinIndex.z - uArmIdx) < 0.5) boneMatZ = boneMatZ * ua; else if (abs(skinIndex.z - uForeIdx) < 0.5) boneMatZ = boneMatZ * uf;
          if (abs(skinIndex.w - uArmIdx) < 0.5) boneMatW = boneMatW * ua; else if (abs(skinIndex.w - uForeIdx) < 0.5) boneMatW = boneMatW * uf;
        }
        vec4 dqR = vec4(0.0), dqE = vec4(0.0); float dqS = 1.0;
        if (aDq > 0.0) {
          vec4 r0, e0, r, e; float s;
          dqOf(boneMatX, r0, e0, s); dqR = skinWeight.x * r0; dqE = skinWeight.x * e0; dqS = skinWeight.x * s;
          dqOf(boneMatY, r, e, s); float sy = dot(r, r0) < 0.0 ? -skinWeight.y : skinWeight.y; dqR += sy * r; dqE += sy * e; dqS += skinWeight.y * s;
          dqOf(boneMatZ, r, e, s); float sz = dot(r, r0) < 0.0 ? -skinWeight.z : skinWeight.z; dqR += sz * r; dqE += sz * e; dqS += skinWeight.z * s;
          dqOf(boneMatW, r, e, s); float sw = dot(r, r0) < 0.0 ? -skinWeight.w : skinWeight.w; dqR += sw * r; dqE += sw * e; dqS += skinWeight.w * s;
          float n = length(dqR); dqR /= n; dqE /= n;
        }
        #endif`)
      .replace('#include <skinnormal_vertex>', `#ifdef USE_SKINNING
        vec3 dqN = objectNormal;
        #ifdef USE_TANGENT
        vec3 dqT = objectTangent;
        #endif
        #endif
        #include <skinnormal_vertex>
        #ifdef USE_SKINNING
        if (aDq > 0.0) {
          objectNormal = mix(objectNormal, dqN + 2.0 * cross(dqR.xyz, cross(dqR.xyz, dqN) + dqR.w * dqN), aDq);
          #ifdef USE_TANGENT
          objectTangent = mix(objectTangent, dqT + 2.0 * cross(dqR.xyz, cross(dqR.xyz, dqT) + dqR.w * dqT), aDq);
          #endif
        }
        // (his hair: the light turns with the surface as it is pulled straight, to the sheet's own way out where the
        // hair is free; nearer the hairline by as much as its triangles turn)
        if (aHair.y >= 0.0 && uHairL.x + uHairL.y != 0.0) {
          objectNormal = normalize(objectNormal + hairLift() * (uHairR * aHairN - aHair.z * objectNormal));
          #ifdef USE_TANGENT
          objectTangent = objectTangent - objectNormal * dot(objectNormal, objectTangent);
          #endif
        }
        #endif`)
      .replace('#include <skinning_vertex>', `#ifdef USE_SKINNING
        vec3 dp = transformed * dqS;
        #endif
        #include <skinning_vertex>
        #ifdef USE_SKINNING
        if (aDq > 0.0) transformed = mix(transformed, dp + 2.0 * cross(dqR.xyz, cross(dqR.xyz, dp) + dqR.w * dp) + 2.0 * (dqR.w * dqE.xyz - dqE.w * dqR.xyz + cross(dqR.xyz, dqE.xyz)), aDq);
        if (aHair.y >= 0.0 && (uHairL.x != 0.0 || uHairL.y != 0.0 || uHairL.z != 0.0)) {
          // (where on its strand: where it stands at a whole lift, from the middle of his hair as he was measured)
          hairQ = transpose(uHairR) * (transformed - uHairC) * (1.0 - aHair.z) + aHairD + vec3(0.0, uHairP.y * aHair.x, 0.0);
          if (aHair.x > 0.0) transformed += hairMove(transformed);
        }
        #endif`);
  };
  // (straight: his hair as it is pulled straight, see HAIR: a second program for him, drawn only while his hair is
  // lifted; at rest he is drawn by the first, exactly as he was before his hair fell)
  const withCrop = (mat, freeExpr, anchor = '#include <dithering_fragment>', apply = 'gl_FragColor *= a;', straight = false) => {
    const man = freeExpr === 'vFree';
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, crop);
      if (man) {
        withDQ(sh);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aFree;\nattribute float aArm;\nattribute float aFore;\nattribute float aFlank;\nvarying float vFree;\nvarying float vArm;\nvarying float vFore;\nvarying float vFlank;\nvarying float vWz;\nvarying vec3 vWp;' + (straight ? '\nvarying float vHairK;\nvarying vec3 vHairQ;' : ''))
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vFree = aFree; vArm = aArm; vFore = aFore; vFlank = aFlank;${straight ? `
            // (his hair pulled straight: how straight here, see HAIR)
            vHairK = 0.0;
            if (aHair.w > 0.0 && uHairL.x + uHairL.y > 0.0) vHairK = smoothstep(0.0, ${HAIR.STRAIGHT.toFixed(3)}, hairLift());` : ''}`)
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWz = vWp.z;' + (straight ? ' vHairQ = hairQ;' : ''));
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>${straight ? `
          varying float vHairK;
          varying vec3 vHairQ;
          uniform vec3 uHairCol;
          // his hair pulled straight: strands round its middle, side by side (a few waves of them, each finer one let go
          // before it is finer than the pixels: no shimmer). x: how light this strand, y: how it tilts across
          vec2 hairStrands(vec3 q, float w) {
            float th = atan(q.z, q.x);
            th += 0.035 * sin(q.y * 47.0 + th * 3.0) + 0.02 * sin(q.y * 89.0 - th * 5.0);
            vec2 o = vec2(0.0);
            const vec4 F = vec4(${HAIR.STRANDS.join(', ')}), A = vec4(0.38, 0.27, 0.2, 0.15), P = vec4(0.3, 2.1, 4.4, 1.7);
            for (int i = 0; i < 4; i++) {
              float a = A[i] * (1.0 - smoothstep(0.6, 1.5, F[i] * w)), x = F[i] * th + P[i];
              o += a * vec2(sin(x), cos(x));
            }
            return vec2(0.5 + o.x, o.y);
          }
` : ''}\nuniform vec3 uHole;\nuniform float uCut;\nuniform float uCropOn;\nuniform vec4 uWin;\nuniform float uOut;\nuniform float uUp;\nuniform vec3 uSA;\nuniform vec3 uSB;\nuniform vec3 uSl;\nuniform float uFl;\nuniform vec4 uPit;\n${man ? 'varying float vFree;\nvarying float vArm;\nvarying float vFore;\nvarying float vFlank;\nvarying float vWz;\nvarying vec3 vWp;' : ''}`)
        .replace(anchor, `${anchor}
          if (uCropOn > 0.5) {
            float dC = length(gl_FragCoord.xy - uHole.xy);
            float inC = clamp(uHole.z - dC + 0.5, 0.0, 1.0);
            float up = clamp(gl_FragCoord.y - uCut + 0.5, 0.0, 1.0) * step(0.5, ${freeExpr});
            float a = max(inC, up);
            ${man ? `a = max(a, step(${ARM_SKIN.toFixed(3)}, vArm) * step(uWin.w, dot(vWp, uWin.xyz)) * (vFore > 0.5 ? uOut : uUp));
            vec3 sab = uSB - uSA; float st = dot(vWp - uSA, sab) / max(dot(sab, sab), 1e-6), sc = clamp(st, 0.0, 1.0);
            vec3 so = vWp - uSA - sab * sc; float sd = length(so);
            float sr = mix(uSl.x, uSl.y, sc), su = smoothstep(0.0, 0.6, dot(so, uPit.xyz) / max(sd, 1e-6));
            sr = mix(sr, min(sr, mix(uPit.w, uSl.y, sc)), su);
            a = max(a, uUp * step(uSl.z, vArm) * step(vFlank, 1.0 - uFl) * step(sd, sr));` : ''}
            if (a <= 0.0) discard;
            ${apply}
          }`);
      // his hair pulled straight (see HAIR): its curls' colour, shadows and bumps let go for strands running up it, with
      // the sheen straight hair has, a band across them
      if (straight) sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float hW = length(fwidth(vHairQ.xz)) / max(length(vHairQ.xz), 1e-3);
          vec2 hS = vec2(0.5, 0.0);
          if (vHairK > 0.0) {
            hS = hairStrands(vHairQ, hW);
            vec3 hc = uHairCol * mix(${HAIR.TONE[0].toFixed(3)}, ${HAIR.TONE[1].toFixed(3)}, hS.x);
            diffuseColor.rgb = mix(diffuseColor.rgb, hc, vHairK);
          }`)
        .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('float roughnessFactor = roughness;', `float roughnessFactor = roughness * (1.0 - ${HAIR.GLOSS.toFixed(3)} * vHairK);`))
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale;\n\tmapN = mix(mapN, vec3(0.0, 0.0, 1.0), vHairK);') + `
          vec3 hUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), hT = vec3(0.0);
          float hTl = 0.0;
          if (vHairK > 0.0) {
            hT = hUp - normal * dot(normal, hUp); hTl = length(hT);
            if (hTl > 1e-4) { hT /= hTl; normal = normalize(normal + cross(hT, normal) * hS.y * ${HAIR.GROOVE.toFixed(3)} * vHairK); }
          }`)
        .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('* aoMapIntensity + 1.0', '* aoMapIntensity * (1.0 - vHairK) + 1.0'))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          if (vHairK > 0.0 && hTl > 1e-4) {
            vec3 hT1 = normalize(hT + normal * ${HAIR.SHEEN[0].toFixed(3)}), hT2 = normalize(hT - normal * ${HAIR.SHEEN[1].toFixed(3)});
            for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
              vec3 Ld = directionalLights[i].direction, H = normalize(Ld + geometryViewDir);
              float nl = smoothstep(0.0, 0.35, dot(normal, Ld)), d1 = dot(hT1, H), d2 = dot(hT2, H);
              float s1 = pow(max(1.0 - d1 * d1, 0.0), ${(HAIR.SHEEN[2] / 2).toFixed(1)}), s2 = pow(max(1.0 - d2 * d2, 0.0), ${(HAIR.SHEEN[3] / 2).toFixed(1)});
              reflectedLight.directSpecular += directionalLights[i].color * nl * vHairK * smoothstep(0.0, 0.3, hTl) * (${HAIR.SHEEN[4].toFixed(3)} * s1 + ${HAIR.SHEEN[5].toFixed(3)} * s2 * uHairCol / max(max(uHairCol.r, uHairCol.g), 1e-3));
            }
          }
          #endif`);
    };
    mat.customProgramCacheKey = () => 'crop-' + freeExpr + (straight ? '-straight' : '');
    return mat;
  };

  const skin = () => new THREE.MeshStandardMaterial({ map, normalMap, aoMap, aoMapIntensity: 0.9, roughness: 0.72, metalness: 0, envMapIntensity: 1 });
  const restMat = mesh.material = withCrop(skin(), 'vFree');
  // (and his hair pulled straight: its program built now, off the page's thread where the browser can, so his first
  // fall draws at once; until it is ready his hair stands up as it is)
  const hairMat = withCrop(skin(), 'vFree', undefined, undefined, true);
  let hairReady = false;
  const buildHair = () => {
    mesh.material = hairMat;
    renderer.compileAsync(scene, cam).then(() => { renderer.properties.get(hairMat).currentProgram?.getUniforms(); hairReady = true; }, () => {});
    mesh.material = restMat;
  };
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mesh.customDepthMaterial.onBeforeCompile = withDQ;
  mesh.customDepthMaterial.customProgramCacheKey = () => 'dq-depth';
  mesh.frustumCulled = false;

  // his shadow on the teal behind him (inside the porthole only)
  const shadowMat = withCrop(new THREE.ShadowMaterial({ color: 0x3d2a1c, opacity: 0.26, depthWrite: false }), '0.0', '#include <fog_fragment>', 'gl_FragColor.a *= a;');
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), shadowMat);
  back.position.set(0, HOLE_Y, -0.32); back.receiveShadow = true;
  scene.add(back);

  // the clean-up after the crop (see CLEAN): the frame as drawn, copied, and drawn back over itself opened
  let cleanTex = new THREE.FramebufferTexture(1, 1);
  const cleanMat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: cleanTex }, uHole: crop.uHole, uHand: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uClean: { value: new THREE.Vector3() } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tMap;
      uniform vec3 uHole;
      uniform vec2 uHand[6];
      uniform vec3 uClean;
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy), hi = textureSize(tMap, 0) - 1;
        vec4 c = texelFetch(tMap, p, 0);
        float k = uHole.z / ${HOLE_R.toFixed(3)};
        vec2 m = (gl_FragCoord.xy - uHole.xy) / k;
        float r = length(m) * k, hand = 1e9;
        for (int f = 1; f < 6; f++) {
          vec2 ab = uHand[f] - uHand[0], am = m - uHand[0];
          hand = min(hand, length(am - ab * clamp(dot(am, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0)));
        }
        if (c.a > 0.0 && r > uHole.z && r < uHole.z + uClean.x * k && hand > uClean.y && !(m.y > 0.0 && m.x > -uClean.z)) {
          // the 9 x 9 around it; each row's minimum over five; each 5 x 5's minimum; the largest of those that cover it
          float t[81], w[45];
          for (int j = 0; j < 9; j++) for (int i = 0; i < 9; i++) t[j * 9 + i] = texelFetch(tMap, clamp(p + ivec2(i - 4, j - 4), ivec2(0), hi), 0).a;
          for (int j = 0; j < 9; j++) for (int i = 0; i < 5; i++) w[j * 5 + i] = min(min(min(t[j * 9 + i], t[j * 9 + i + 1]), min(t[j * 9 + i + 2], t[j * 9 + i + 3])), t[j * 9 + i + 4]);
          float o = 0.0;
          for (int j = 0; j < 5; j++) for (int i = 0; i < 5; i++) o = max(o, min(min(min(w[j * 5 + i], w[j * 5 + i + 5]), min(w[j * 5 + i + 10], w[j * 5 + i + 15])), w[j * 5 + i + 20]));
          if (o < c.a) c *= o / c.a;
        }
        gl_FragColor = c;
      }`,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  });
  const cleanScene = new THREE.Scene(), cleanCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), _db = new THREE.Vector2();
  const cleanQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cleanMat);
  cleanQuad.frustumCulled = false; cleanScene.add(cleanQuad);
  cleanMat.uniforms.uClean.value.set(CLEAN[0], CLEAN[1], CLEAN[2]);
  // a frame: drawn, then, while his arm is out, cleaned at the rim
  function draw() {
    renderer.render(scene, cam);
    if (crop.uCropOn.value < 0.5 || Math.max(crop.uUp.value, crop.uOut.value) <= 0) return;
    renderer.getDrawingBufferSize(_db);
    if (cleanTex.image.width !== _db.x || cleanTex.image.height !== _db.y) {
      cleanTex.dispose(); cleanTex = new THREE.FramebufferTexture(_db.x, _db.y); cleanMat.uniforms.tMap.value = cleanTex;
    }
    renderer.copyFramebufferToTexture(cleanTex);
    const ac = renderer.autoClear;
    renderer.autoClear = false; renderer.render(cleanScene, cleanCam); renderer.autoClear = ac;
  }

  const rig = new Rig(holder, mesh);

  // ------------------------------------------------------------------ the motion state
  const S = {
    rise: new Spring(RISE_HIDDEN, 2.1, 0.5),     // the whole of him up and down (metres)
    fwd: new Spring(-0.04, 2.4, 0.55),            // leaning out of the porthole (metres at the chest)
    sway: new Spring(0, 1.2, 0.6),                // his weight from side to side (metres)
    bow: new Spring(0, 2.6, 0.55),                // spine bow (degrees, + forward)
    side: new Spring(0, 1.8, 0.55),               // spine lean to his right (degrees)
    yaw: new Spring(-25, 2.6, 0.62),              // the look, relative to his chest (degrees, + = to his left)
    pitch: new Spring(8, 2.6, 0.62),              // (degrees, + = down)
    tilt: new Spring(0, 2.0, 0.45),               // head tipped (degrees, + = top to his right)
    turn: new Spring(0, 2.2, 0.7),                // his chest turned (degrees, + = to his left)
    shrug: new Spring(0, 4.5, 0.4),               // both shoulders up (degrees)
    shL: new Spring(0, 3, 0.6), shR: new Spring(0, 3, 0.6),
    float: new Spring(0, 1.5, 0.42),              // weightless, he floats up a little in the porthole (metres, see HAIR)
  };

  // ------------------------------------------------------------------ the hair's fall (see HAIR)
  // the scroll, read once a frame as rewards.js reads it: its speed (page px/s, + down), smoothed, gives w, how near
  // free fall he is (a crawl none, an ordinary scroll all of it), and up, how much heavier while you scroll back up
  const hs = { vs: 0, w: 0, up: 0, y: null, t: 0, force: null, held: null, E: 0, p1: 0, p2: 0 };
  const hBody = (P) => { const wc = TAU * P.CUSHION[0], rest = -P.G / (wc * wc); return { P, wa: TAU * P.AIR[0], wc, rest, x: rest, v: 0 }; };
  const hR = hBody(HAIR.ROOTS), hT = hBody(HAIR.TIPS);
  const hLift = (b) => (b.x - b.rest) / (1 - b.rest);          // 0 at rest, 1 a whole lift, < 0 pressed down
  function hairSense(dt) {
    if (!(dt > 0)) return;
    let v = 0;
    if (hs.force !== null) v = hs.force;
    else {
      const y = scrollY, t = performance.now();
      // (less what of it the page held still for: a section pinned over the screen, see hair.held)
      if (hs.y !== null && t - hs.t < 120) { const d = y - hs.y; if (Math.abs(d) < innerHeight * 0.45) v = (d - Math.sign(d) * Math.min(Math.abs(d), hs.held?.(hs.y, y) || 0)) / Math.max((t - hs.t) / 1000, 1 / 240); }
      hs.y = y; hs.t = t;
    }
    hs.vs += (v - hs.vs) * (1 - Math.exp(-dt / 0.06));
    if (Math.abs(hs.vs) < 0.5) hs.vs = 0;
    const V0 = innerHeight * 0.05, V1 = innerHeight * 0.75, at = (x) => smooth((x - V0) / (V1 - V0));
    const tw = at(hs.vs);
    hs.w += (tw - hs.w) * (1 - Math.exp(-dt / (tw > hs.w ? 0.05 : 0.09)));
    if (tw === 0 && hs.w < 2e-3) hs.w = 0;
    hs.up = 0.9 * at(-hs.vs);
  }
  // the two layers as bodies (see HAIR), the flutter, and his float; stepped with the springs
  function hairStep(dt) {
    const w = hs.w;
    for (const b of [hR, hT]) {
      const P = b.P;
      let a = -P.G * (1 - w) * (1 + HAIR.HEAVY * hs.up) - P.DRAG * b.v;
      if (w > 0) a += w * (b.wa * b.wa * (1 - b.x) - 2 * P.AIR[1] * b.wa * b.v);
      if (b.x < 0) a += b.wc * b.wc * -b.x - 2 * P.CUSHION[1] * b.wc * b.v;
      b.v += a * dt; b.x = clamp(b.x + b.v * dt, -0.6, 1.4);
    }
    // the flutter: the air rushing past (the faster the scroll, the harder), and the hair's own fall onto his head
    // (it dies away quickly once the air stops: the bounce is the landing's own)
    const tE = w * (0.6 + 0.4 * smooth(Math.abs(hs.vs) / (innerHeight * 3))) + 0.3 * smooth(-hT.v / 4);
    hs.E += (tE - hs.E) * (1 - Math.exp(-dt / (tE > hs.E ? 0.12 : 0.22)));
    hs.p1 = (hs.p1 + dt * TAU * (2.1 + 1.6 * hs.E)) % (TAU * 100);
    hs.p2 = (hs.p2 + dt * TAU * (7 + 5 * hs.E)) % (TAU * 100);
    // still again: exactly as he was (every number 0, the shader leaves him alone)
    if (!w && !hs.up && hs.E < 1e-4 && [hR, hT].every((b) => Math.abs(b.x - b.rest) < 2e-4 && Math.abs(b.v) < 2e-3)) {
      for (const b of [hR, hT]) { b.x = b.rest; b.v = 0; }
      hs.E = 0;
    }
    // his float: only with his arm at home in the porthole (out, the rim's crop is tuned to the arm's poses)
    const home = state !== 'hidden' && !gUp && gp.s <= 0.02;
    S.float.to(home ? HAIR.FLOAT * w - HAIR.SINK * hs.up : 0);
  }
  const hairBusy = () => hs.w > 0 || hs.up > 0 || hs.E > 0 || hR.x !== hR.rest || hT.x !== hT.rest || hR.v !== 0 || hT.v !== 0 || !S.float.calm(2e-5);
  // the frame's numbers into the shader, once the frame's bones are placed (the scene's matrices are updated first)
  const _hrq = new THREE.Quaternion(), _hrp = V3(), _hrs = V3(), _hrm = new THREE.Matrix4();
  scene.onBeforeRender = () => {
    const l = hairU.uHairL.value;
    l.set(hLift(hR), hLift(hT), hs.E, hs.p1);
    if (hR.x === hR.rest && hT.x === hT.rest) l.x = l.y = 0;
    hairU.uHairP.value.x = hs.p2;
    mesh.material = hairReady && (l.x > 0 || l.y > 0) ? hairMat : restMat;
    if (!l.x && !l.y && !l.z) return;
    headB.matrixWorld.decompose(_hrp, _hrq, _hrs);
    hairU.uHairR.value.setFromMatrix4(_hrm.makeRotationFromQuaternion(_hrq.multiply(hairRest.qi)));
    mesh.worldToLocal(hairU.uHairC.value.copy(hairRest.c).applyMatrix4(headB.matrixWorld));
  };
  // ------------------------------------------------------------------ the arms (see ACH above)
  // from joint angles to where the upper arm and the forearm point, where the fingers point and which way the palm
  // faces, in his chest's frame (his left is +X, up +Y, toward you +Z). Worked out for his right arm; his left is its
  // mirror image.
  const ARMO = { u: V3(), f: V3(), fingers: V3(), palm: V3() };
  const _ab = V3(), _am = V3(), _ag = V3(), _at = V3(), _aS = V3(), _aE = V3(), _aW = V3(), _au = V3(), _aD = V3();
  const _cq = new THREE.Quaternion(), _cI = new THREE.Quaternion(), _hq = new THREE.Quaternion();
  function armDirs(P, mirror, o) {
    const e = P.el * D2R, p = P.pl * D2R, se = Math.sin(e), ce = Math.cos(e), sp = Math.sin(p), cp = Math.cos(p);
    o.u.set(-se * cp, -ce, se * sp);
    // the way the elbow folds with the upper arm not turned (forward for a hanging arm, up for one held out ahead:
    // 'forward' carried along the shortest swing from hanging), then turned about the upper arm
    _ab.set(sp * cp * (1 - ce), sp * se, ce + cp * cp * (1 - ce)).applyAxisAngle(o.u, P.rot * D2R);
    _am.crossVectors(_ab, o.u);                               // the elbow's hinge axis, toward his body
    const b = P.bend * D2R;
    o.f.copy(o.u).multiplyScalar(Math.cos(b)).addScaledVector(_ab, Math.sin(b));
    o.f.addScaledVector(_am, -Math.sin(CARRY * D2R) * clamp(1 - P.bend / 70)).normalize();
    // the hand: its palm to the hinge's side, turned about the forearm; then bent and tipped at the wrist
    o.palm.copy(_am).addScaledVector(o.f, -_am.dot(o.f)).normalize().applyAxisAngle(o.f, -P.pron * D2R);
    const wx = P.wx * D2R, wd = P.wd * D2R;
    _ag.copy(o.f).multiplyScalar(Math.cos(wx)).addScaledVector(o.palm, -Math.sin(wx));
    o.palm.multiplyScalar(Math.cos(wx)).addScaledVector(o.f, Math.sin(wx));
    _at.crossVectors(_ag, o.palm);                            // toward the thumb
    o.fingers.copy(_ag).multiplyScalar(Math.cos(wd)).addScaledVector(_at, Math.sin(wd));
    if (mirror) { o.u.x = -o.u.x; o.f.x = -o.f.x; o.fingers.x = -o.fingers.x; o.palm.x = -o.palm.x; }
    return o;
  }
  // (the elbow's hinge as he was modelled, in his upper arm's own frame: his forearm at rest is bent a little, about it)
  const hingeRest = (() => {
    rig.reset(); holder.updateMatrixWorld(true);
    const S = rig.b.RightArm.getWorldPosition(V3()), E = rig.b.RightForeArm.getWorldPosition(V3()), W = rig.b.RightHand.getWorldPosition(V3());
    return V3().crossVectors(E.clone().sub(S), W.sub(E)).normalize().applyQuaternion(rig.b.RightArm.getWorldQuaternion(new THREE.Quaternion()).invert());
  })();
  const _hq2 = new THREE.Quaternion(), _hq3 = new THREE.Quaternion(), YV = new THREE.Vector3(0, 1, 0);
  const chestRest = (() => { rig.reset(); holder.updateMatrixWorld(true); return rig.b.Spine2.getWorldQuaternion(new THREE.Quaternion()).invert(); })();
  // an arm laid on the rig from its angles: from the shoulder as it is now (the clavicle has been turned already)
  function setArm(s, P) {
    const o = armDirs(P, s === 'L', ARMO);
    o.u.applyQuaternion(_cq); o.f.applyQuaternion(_cq); o.fingers.applyQuaternion(_cq); o.palm.applyQuaternion(_cq);
    rig.b[s === 'L' ? 'LeftArm' : 'RightArm'].getWorldPosition(_aS);
    const k = holder.matrixWorld.getMaxScaleOnAxis();
    _aE.copy(_aS).addScaledVector(o.u, rig.arm[s].L1 * k);
    _aW.copy(_aE).addScaledVector(o.f, rig.arm[s].L2 * k);
    rig.armTo(s, _aE, _aW);
    if (s === 'R') {
      // the elbow folds about its own hinge (HINGE): the upper arm turned about itself until the hinge it was made
      // with lies across the bend, then the forearm laid along the wrist again from its place at rest
      const up = rig.b.RightArm, fo = rig.b.RightForeArm;
      _ab.subVectors(_aE, _aS).normalize(); _am.subVectors(_aW, _aE).normalize();
      const bend = Math.acos(clamp(_ab.dot(_am), -1, 1)) / D2R;
      _ag.crossVectors(_ab, _am).normalize();
      _at.copy(hingeRest).applyQuaternion(up.getWorldQuaternion(_hq2)); _at.addScaledVector(_ab, -_at.dot(_ab)).normalize();
      const roll = Math.atan2(_au.crossVectors(_at, _ag).dot(_ab), _at.dot(_ag)) * smooth((bend - HINGE_BEND[0]) / (HINGE_BEND[1] - HINGE_BEND[0]));
      armU.uArmRoll.value = roll; armU.uForeRoll.value = 0;
      if (roll) {
        fo.getWorldQuaternion(_hq3);
        up.quaternion.multiply(_hq2.setFromAxisAngle(YV, roll)); up.updateWorldMatrix(false, true);
        fo.quaternion.copy(fo.userData.rest); fo.updateWorldMatrix(false, true);
        rig.aim(fo, _ag.subVectors(_aW, _aE));
        // (how far that leaves the forearm turned about its own length from where the shortest swing laid it)
        _hq3.invert().multiply(fo.getWorldQuaternion(_hq2));
        armU.uForeRoll.value = 2 * Math.atan2(_hq3.y, _hq3.w);
      }
    }
    rig.handTo(s, rig.handQ(s, o.fingers, o.palm, _hq));
    rig.twist(s, 0.9);
    rig.fingers(s, P.curl, P.spread, P.thumb);
  }

  // his right arm (the one on your left) gestures; his left arm hangs. A gesture is one path, there and back:
  //   0  hanging (A_REST)
  //   1  through (A_IN): the elbow up in the porthole in front of his chest, the hand inside it, reaching toward you
  //   2  turning out: the upper arm swinging out to his side and up to the pose's lift, the forearm turned some of
  //      the way, so the hand leaves over the rim to his side, clear of his face, and the elbow follows it out (MID:
  //      how far each joint is from A_IN to the pose there; the elbow already bent most of the way, so the arm never
  //      swings out long to fold up again)
  //   3  out (the gesture's pose, out over the rim)
  // gp.x is where the arm is along it. Every joint's angle is one smooth curve through the four poses; the wrist and
  // the fingers read it a little behind the arm (LAG), so they arrive last on the way out and go soft first on the
  // way back. A spring on every angle follows its curve (the lag, a little overshoot, the settle). Because it is one
  // path, the arm passes the rim the same way every time, also when a move is turned round half way: the hand comes
  // up inside the porthole, the arm unfolds out over the rim, and it all goes back the way it came.
  const GSPR = { el: [3.0, 0.78], pl: [3.0, 0.78], rot: [3.0, 0.76], bend: [3.0, 0.74], pron: [3.2, 0.68], wx: [3.6, 0.56], wd: [3.6, 0.56], curl: [4.2, 0.62], spread: [4.2, 0.62], thumb: [4.2, 0.62] };
  const GRP = { el: 0, pl: 0, rot: 1, bend: 2, pron: 3, wx: 3, wd: 3, curl: 4, spread: 4, thumb: 4 };
  const MID = { el: 1.0, pl: 0.9, rot: 0.85, bend: 0.9, pron: 0.4, wx: 0.3, wd: 0.3, curl: 0.2, spread: 0.2, thumb: 0.2 };
  const LAG = [0, 0, 0, 0.1, 0.22];
  const G_OUT = 3 + LAG[4];                // (the end of the path: the fingers have arrived too)
  const AHEAD = 0;
  const peak = [null, 2];                  // (the gesture whose elbow lift peaks where along the path, up to 2)

  const G = {};
  for (const c of ACH) G[c] = new Spring(A_REST[c], ...GSPR[c]);
  // (s: the move, 0 hanging .. 1 out, at an even pace; x: the place on the path)
  const gp = { s: 0, x: 0, a: 0, b: 0, u: 1, dur: 1, out: A_WAVE, held: null, free: true, dt: 0, open: [false, false], deep: [1, 1] };
  const hermite = (p0, p1, m0, m1, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * m1; };
  // (a curve through the four poses that does not stop on the way through and comes to rest in the pose; it leaves
  // the hanging arm already moving: the springs make that start soft, and going home the arm swings in and settles)
  const pathAt = (c, h, P) => {
    const p0 = A_REST[c], p1 = A_IN[c], p3 = P[c], p2 = p1 + (p3 - p1) * MID[c];
    const m0 = (p1 - p0) * 0.6, m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2;
    return h <= 1 ? hermite(p0, p1, m0, m1, h) : h <= 2 ? hermite(p1, p2, m1, m2, h - 1) : hermite(p2, p3, m2, 0, h - 2);
  };
  // when the arm passes each pose (shares of the move's time): the long way up from his side takes about half of
  // it, so the hand gathers speed below the porthole, comes into view already slowing, and keeps slowing as it
  // moves out over the rim and arrives (and the other way round going home). `place` is a smooth, ever rising curve
  // through those times (a monotone cubic), so the pace never jumps.
  const KT = [0, 0.52, 0.7, 0.94, 1], KX = [0, 1, 2, 3, G_OUT];
  const KM = KT.map((_, i) => {
    const d = (k) => (KX[k + 1] - KX[k]) / (KT[k + 1] - KT[k]);
    return i === 0 ? d(0) : i === KT.length - 1 ? d(i - 1) : 2 * d(i - 1) * d(i) / (d(i - 1) + d(i));
  });
  const place = (t) => {
    let i = 0;
    while (i < KT.length - 2 && t > KT[i + 1]) i++;
    const h = KT[i + 1] - KT[i];
    return hermite(KX[i], KX[i + 1], KM[i] * h, KM[i + 1] * h, clamp((t - KT[i]) / h));
  };
  // out (to 1) or home (to 0); dur: what the whole way takes, a part of it takes its share
  function gGo(to, dur) { gp.held = null; gp.a = gp.s; gp.b = to; gp.u = 0; gp.dur = Math.max(0.12, dur * Math.abs(to - gp.s)); }
  // (tests: a pose held still, off the path)
  const gSnap = (P) => { gp.held = P; gp.free = true; for (const c of ACH) G[c].snap(P[c]); };
  // the offer's last give toward the panel, on top of the pose (gN 0 .. 1)
  const gN = new Spring(0, 3.2, 0.8);
  const GIVE = { el: 3, bend: -5, wx: 3, spread: 2, curl: -0.04 };
  let gw = null;          // the wave on top: { t0, dur, hz, amp }
  let gUp = false;
  const gHome = () => { gp.held = null; gp.free = true; gp.s = gp.x = gp.a = gp.b = 0; gp.u = 1; for (const c of ACH) G[c].snap(A_REST[c]); gN.snap(0); gw = null; gUp = false; };
  function armStep(dt) {
    gp.dt = dt;
    if (gp.u < 1) { gp.u = Math.min(1, gp.u + dt / gp.dur); gp.s = gp.a + (gp.b - gp.a) * gp.u; gp.x = place(gp.s); }
    if (!gp.held) {
      // The forearm never gets ahead of the elbow on the way out until the elbow has come into the porthole: its
      // joints read the path no further along than where the elbow really is (found from the upper arm's lift, which
      // rises along the path up to its highest, peak) plus AHEAD, until the crop lets the forearm out (uOut) or the
      // elbow is nearly home. So the hand is still inside the circle when the forearm is let out, at any pace and
      // however a move was turned round (the panel opened again while the elbow is still swinging back).
      if (peak[0] !== gp.out) { let best = -1e9; peak[0] = gp.out; for (let h = 0; h <= 2.001; h += 0.02) { const e = pathAt('el', h, gp.out); if (e > best) { best = e; peak[1] = h; } } }
      let lo = 0, hi = peak[1];
      for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (pathAt('el', mid, gp.out) < G.el.x) lo = mid; else hi = mid; }
      const lead = lo + AHEAD + 3 * Math.max(smooth((lo - 1.3) / 0.5), crop.uOut.value ** 3);
      for (const c of ACH) {
        const h = clamp(gp.x - LAG[GRP[c]], 0, 3);
        G[c].to(pathAt(c, GRP[c] ? Math.min(h, lead) : h, gp.out) + (GIVE[c] || 0) * gN.x);
      }
    }
    for (const c of ACH) G[c].step(dt);
    gN.step(dt);
  }
  const AR = {};          // his right arm's angles this frame
  function rightArm() {
    for (const c of ACH) AR[c] = G[c].x;
    if (gw) {
      const u = (T - gw.t0) / gw.dur;
      if (u >= 1) gw = null;
      else {
        // the forearm wags from side to side in front of you, at the elbow (the upper arm out to his side stays
        // where it is, out over the rim; it turns about itself only as much as keeps the wag across, not toward
        // you: WAG_ROT), each swing a little smaller than the last; the hand trails it at the wrist and swings
        // through wider and later (the wrist tipped and bent together so the hand too swings across: WAG_WX), the
        // fingers later still
        const env = smooth(u / 0.14) * (1 - smooth((u - 0.7) / 0.3)) * (1 - 0.3 * u);
        const ph = TAU * gw.hz * (T - gw.t0);
        const rock = gw.amp * Math.sin(ph) * env;
        const wrist = gw.amp * (1.4 * Math.sin(ph - 0.7) - Math.sin(ph)) * env / 1.6;
        AR.bend += rock; AR.rot += WAG_ROT * rock;
        AR.wd += wrist; AR.wx += WAG_WX * wrist;
        AR.curl += 0.03 * Math.sin(ph - 1.7) * env;
        AR.spread += 2 * env;
      }
    }
    setArm('R', AR);
    // the arm is up: from its elbow, as you see it
    const seen = (p) => { const k = CAM_DIST / (CAM_DIST - p.z); return [p.x * k, CAM_Y + (p.y - CAM_Y) * k - HOLE_Y]; };
    rig.b.RightForeArm.getWorldPosition(_aE);
    const [ex, ey] = seen(_aE), re = Math.hypot(ex, ey);
    rig.b.RightArm.getWorldPosition(crop.uSA.value); crop.uSB.value.copy(_aE);
    // the line of WINDOW_Z turns with his chest (about the upright through this shoulder), as his body does
    rig.b.LeftArm.getWorldPosition(_ag); _at.copy(crop.uSA.value);
    _ag.sub(crop.uSA.value); _ag.y = 0; _ag.normalize();
    crop.uWin.value.set(-_ag.z, 0, _ag.x, 0); crop.uWin.value.w = _at.x * crop.uWin.value.x + _at.z * crop.uWin.value.z + WINDOW_Z - _at.z;
    // the gates, open or shut: open while the arm is on its way out or out, shut while it is on its way home or
    // down; each turns over only while what it lets out is inside the circle, where the porthole shows him anyway
    // (see HOLD_R, UP_EASE; at his side, both are shut)
    rig.b.RightHand.getWorldPosition(_aW);
    const fa = seen(_ab.copy(_aE).lerp(_aW, OUT_FROM)), wr = seen(_aW), tip = seen(rig.b.RightHandMiddle3.getWorldPosition(_am));
    const down = G.el.x < DOWN_EL, out = !down && (gp.held ? gp.held.el >= DOWN_EL : gp.b > 0.5);
    // (how deep in the circle what each lets out is: the elbow; the forearm and the hand, while the elbow is in too)
    const deep = [re, re < HOLD_R[0] ? Math.max(Math.hypot(...fa), Math.hypot(...wr), Math.hypot(...tip)) : 1];
    if (gp.free || down) { gp.open = [out, out]; crop.uUp.value = out ? 1 : 0; }
    else {
      for (let g = 0; g < 2; g++) {
        // on the way out a gate opens where what it lets out is deepest in the circle (once it stops coming in, or
        // when it is well in: HOLD_R[2]); and if the arm were somehow past turning out with it still shut, at once
        const d = deep[g], inside = d < HOLD_R[g];
        if (gp.open[g] !== out && ((inside && (g === 0 || d < HOLD_R[2] || d >= gp.deep[g])) || (out && gp.x > 2.2))) gp.open[g] = out;
      }
      crop.uUp.value = clamp(crop.uUp.value + (gp.open[0] ? 1 : -1) * gp.dt / UP_EASE);
    }
    gp.deep = deep;
    crop.uOut.value = gp.open[1] ? 1 : 0;
    // the sleeve, filling in as the elbow swings out over the rim (see SLEEVE_R)
    const k = smooth((re - SLEEVE_R[0]) / (SLEEVE_R[1] - SLEEVE_R[0]));
    crop.uSl.value.set(SLEEVE[0] * k, SLEEVE[1] * k, SLEEVE_SKIN);
    // not his flank while the arm is low (see FLANK_EL)
    crop.uFl.value = 1 - smooth((G.el.x - FLANK_EL[0]) / (FLANK_EL[1] - FLANK_EL[0]));
    // the sleeve's underside, raised (see SLEEVE_PIT): the way from the upper arm's bone toward his chest
    _ab.subVectors(crop.uSB.value, crop.uSA.value).normalize();
    rig.b.Spine2.getWorldPosition(_aD).sub(crop.uSA.value);
    _aD.addScaledVector(_ab, -_aD.dot(_ab)).normalize();
    const pit = (1 - crop.uFl.value) * (1 - smooth((G.el.x - PIT_EL[0]) / (PIT_EL[1] - PIT_EL[0])));
    crop.uPit.value.set(_aD.x, _aD.y, _aD.z, THREE.MathUtils.lerp(SLEEVE[0], SLEEVE_PIT, pit) * k);
    armU.uArmWeb.value = crop.uFl.value;
    // where his hand is, as you see it, for the clean-up at the rim (see CLEAN): the wrist and the middle fingertip
    ['', 'Thumb3', 'Index3', 'Middle3', 'Ring3', 'Pinky3'].forEach((f, i) => cleanMat.uniforms.uHand.value[i].set(...seen(rig.b[`RightHand${f}`].getWorldPosition(_au))));
    gp.free = false;
  }

  // the look: a point in model space (null = you, the camera)
  const look = { at: null, w: 1 };
  const you = () => V3(0.0, CAM_Y + 0.05, CAM_DIST);           // (the camera: he looks into the lens)
  let pointerAt = null, pointerT = -1e9;

  // ------------------------------------------------------------------ the clock, a cue list
  let T = 0;                      // seconds since start (the motion clock)
  let state = 'hidden';
  let cues = [];                  // [time, fn]
  const at = (dt, fn) => cues.push([T + dt, fn]);
  const clearCues = () => { cues = []; };
  let blinkAt = [], nextBlink = 2.5, nextGlance = 6;
  const blink = (delay = 0, depth = 1) => blinkAt.push({ t: T + delay, depth });
  let hovered = false, focused = false, opened = false, panelAt = null;

  const lookYou = () => { look.at = null; };
  const lookAt = (p) => { look.at = p.clone(); };

  // the screen <-> his world: CSS px in the canvas, at the hole's plane
  const L = { w: 100, h: 100, cx: 50, cy: 50, r: 30, dpr: 1, pxpm: 140 };
  const screenToWorld = (x, y, depth = 0.6) => V3((x - L.cx) / L.pxpm, HOLE_Y + (L.cy - y) / L.pxpm, depth);

  // ------------------------------------------------------------------ choreography
  function enter() {
    if (state !== 'hidden' && state !== 'idle-still') return;
    clearCues();
    state = 'enter';
    if (reduced) { settleStill(); return; }
    S.rise.snap(RISE_HIDDEN).set(2.3, 0.68); S.fwd.snap(-0.03); S.bow.snap(3); S.tilt.snap(0); S.turn.snap(0);
    gHome();
    // he comes up out of the porthole looking down at the page to your left (curious, not at you yet)
    const page = screenToWorld(L.cx - L.pxpm * 2.4, L.cy - L.pxpm * 0.15, 1.6);
    lookAt(page); S.yaw.snap(toLook(page).yaw); S.pitch.snap(toLook(page).pitch);
    S.rise.tween(0.0, 0.62, EASE.io);                                    // up (the spring carries him a little past the top)
    S.bow.tween(-2, 0.4);
    at(0.62, () => { S.rise.set(1.8, 0.62); });
    at(0.55, () => { S.fwd.set(2.2, 0.6).tween(0.05, 0.45, EASE.io); S.bow.tween(4, 0.5); });
    // ...and finds you: the head comes round (a blink on the turn), a tilt
    at(1.05, () => { blink(0.03); lookYou(); S.tilt.tween(5, 0.4); });
    // the wave: his shoulder dips first (anticipation); the hand comes up through the porthole and the arm swings out
    // over the rim and up, the elbow bent, his shoulder leaning into the opening (REACH_TURN), the hand opening to you
    // beside his head as it arrives, and the wave starts as it gets there; he leans a little away from it
    at(1.34, () => { S.shR.tween(-2.5, 0.12); });
    at(1.42, () => { S.shR.tween(1.5, 0.4); S.side.tween(-2.5, 0.6); raise(A_WAVE, 0.85); });
    at(2.04, () => { gw = { t0: T, dur: 1.36, hz: 2.05, amp: 12 }; S.shrug.tween(1, 0.3); });
    at(2.7, () => { S.tilt.tween(-2, 0.5); });
    // down again, the hand going soft on the way, and a nod
    at(3.36, () => { lower(0.85); S.shR.tween(0, 0.45); S.shrug.tween(0, 0.4); S.side.tween(0, 0.7); S.turn.tween(0, 0.75); S.tilt.tween(3, 0.5); });
    at(3.5, () => nod(7));
    at(4.2, () => { state = 'idle'; S.rise.set(1.6, 0.7); S.fwd.set(1.6, 0.7); nextGlance = T + 3.5; });
    wake();
  }

  // up into a gesture, in one move along the arm's path: the elbow folds and comes up into the porthole, the hand
  // rising in front of his chest; then the arm swings out over the rim and opens out, his shoulder leaning into
  // the opening, and the hand opens as it arrives (the fingers last)
  function raise(P, dur = 0.74) {
    gUp = true; gw = null; gp.out = P; gN.tween(0, 0.15);
    gGo(1, dur);
  }

  // down, the way it came: the hand goes soft, the arm folds back in over the rim, the elbow draws back down out of
  // the porthole and the hand sinks behind the rim's foot; the arm hangs again
  function lower(dur = 0.82) {
    if (!gUp) return;
    gUp = false; gw = null; gN.tween(0, 0.3);
    gGo(0, dur);
  }

  function settleStill() {
    S.rise.snap(0); S.fwd.snap(0.05); S.bow.snap(4); S.yaw.snap(0); S.pitch.snap(0); S.tilt.snap(4); S.side.snap(0); S.turn.snap(0);
    gHome();
    state = 'idle-still';
    frame(0);
  }

  let nodT = -1, nodDeg = 0;
  function nod(deg = 6) { nodT = T; nodDeg = deg; }

  function hover(on) {
    if (on === hovered) return;
    hovered = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    perk();
  }
  function focus(on) {
    if (on === focused) return;
    focused = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    perk();
  }
  // hover / focus: he perks up (a quick take in the shoulders), leans out a touch more, tips his head
  function perk() {
    const up = (hovered || focused) && !opened;
    if (up && state === 'self') endSelf();
    if (up) {
      lookYou(); look.pointer = false;
      S.shrug.v += 50; blink(0.03);
      S.rise.set(2.6, 0.5).tween(0.04, 0.16, EASE.out); S.fwd.set(2.6, 0.55).tween(0.08, 0.2, EASE.out); S.tilt.tween(-8, 0.25);
    } else if (!opened) {
      S.rise.set(1.8, 0.65).tween(0, 0.35); S.fwd.set(1.8, 0.65).tween(0.05, 0.4); S.tilt.tween(3, 0.4);
    }
    wake();
  }

  // the panel opens (where: its middle, CSS px in this canvas; where.above: it is over his head, not beside him): he
  // looks at it, his hand comes up through the porthole and his arm reaches out over the rim toward it, opening
  // palm up ('here you go'), and he leans a little toward it; he looks back at you with it held out; then the arm
  // comes home and he reads along. Closes: back to you.
  function open(on, where) {
    const was = opened;
    opened = on;
    panelAt = where ? screenToWorld(where.x, where.y, 1.2) : null;
    if (on && state === 'self') endSelf();
    if (reduced || state === 'hidden' || state === 'enter') return;
    if (on && was) return;                                     // (the panel only moved: a resize, a keyboard)
    clearCues(); gw = null;
    if (on) {
      const SHOW = where?.above ? A_SHOW_UP : A_SHOW;
      S.rise.set(2.6, 0.55).tween(-0.02, 0.1, EASE.out);       // anticipation: a small dip
      at(0.1, () => { S.rise.tween(0.03, 0.28); S.fwd.tween(0.075, 0.3); if (panelAt) lookAt(panelAt); blink(0.0); S.tilt.tween(-4, 0.3); });
      at(0.12, () => { raise(SHOW, 0.8); S.side.tween(-0.5, 0.4); });
      // the offer: as the arm comes out he leans a little toward the panel; as the hand arrives it gives a little more
      // toward it and settles; he looks back at you
      at(0.62, () => S.side.tween(where?.above ? 1 : 2, 0.6));
      at(0.98, () => gN.tween(1, 0.5, EASE.sine));
      at(1.1, () => { lookYou(); S.tilt.tween(4, 0.4); });
      at(1.95, () => { lower(0.85); S.turn.tween(0, 0.75); S.side.tween(0, 0.7); });
      at(2.32, () => nod(5));
      at(2.8, () => { if (opened && panelAt) lookAt(panelAt); S.tilt.tween(-2, 0.5); S.rise.set(1.6, 0.7).tween(0.012, 0.6); S.fwd.set(1.6, 0.7).tween(0.06, 0.6); });
      nextGlance = T + 5;
    } else {
      lower(0.75); S.turn.tween(0, 0.6); S.side.tween(0, 0.55);
      S.rise.set(2.2, 0.55).tween(0, 0.3); S.fwd.set(2.0, 0.6).tween(0.05, 0.35);
      lookYou(); blink(0.05); S.tilt.tween(3, 0.4);
      at(0.25, () => nod(6));
      nextGlance = T + 4;
    }
    wake();
  }

  // small reactions the page asks for: a nod (an answer opened, a reply came), a look at the panel (the chat opened)
  function react(kind) {
    if (reduced || state !== 'idle') return;
    if (kind === 'nod') { nod(5); if (Math.random() < 0.5) blink(0.05); }
    else if (kind === 'look-panel' && panelAt) {
      lookAt(panelAt); blink(0.02); S.tilt.tween(-4, 0.3);
      at(1.4, () => { if (state === 'idle') { lookYou(); S.tilt.tween(3, 0.4); } });
      nextGlance = T + 4.5;
    }
    wake();
  }

  // he sees himself: a print on the page shows the film's man (where: its middle, CSS px in this canvas, asked again
  // every frame so his eyes stay on it while the page scrolls). He looks at it; a double take (back to you, a blink,
  // a little start in the shoulders); a lean in for a better look, and he says so (onSay: the page's bubble) with a
  // nod; back to you, pleased; one last look at it. Reduced motion: only the words.
  let selfWhere = null;
  function see(where, onSay) {
    if (reduced) { onSay?.(); return true; }
    if (state !== 'idle' || opened || hovered || focused) return false;
    clearCues(); gw = null; lower(0.6);
    state = 'self'; selfWhere = where; look.pointer = false;
    const it = (on) => { look.self = on; if (!on) lookYou(); };
    it(true); blink(0.04); S.tilt.tween(-3, 0.3); S.side.tween(1, 0.6);
    at(0.62, () => { it(false); blink(0); S.tilt.tween(5, 0.16); S.shrug.v += 45; });
    at(0.98, () => {
      it(true); blink(0.05);
      S.rise.set(2.6, 0.5).tween(0.035, 0.22, EASE.out); S.fwd.set(2.6, 0.55).tween(0.1, 0.26, EASE.out);
      S.tilt.tween(-8, 0.3); S.side.tween(2.2, 0.5);
    });
    at(1.5, () => { onSay?.(); nod(7); });
    at(2.55, () => {
      it(false); S.tilt.tween(5, 0.4); S.side.tween(0, 0.7);
      S.rise.set(1.8, 0.65).tween(0, 0.4); S.fwd.set(1.8, 0.65).tween(0.05, 0.45);
    });
    at(2.8, () => nod(5));
    at(3.9, () => { it(true); S.tilt.tween(-3, 0.4); });
    at(4.9, () => { it(false); S.tilt.tween(3, 0.4); if (Math.random() < 0.6) blink(0.04); });
    at(5.3, () => endSelf(false));
    wake();
    return true;
  }
  function endSelf(cut = true) {
    if (state !== 'self') return;
    if (cut) clearCues();
    look.self = false; selfWhere = null;
    state = 'idle'; nextGlance = T + 4;
  }

  function pointer(x, y) {
    pointerAt = screenToWorld(x, y, 0.9);
    pointerT = T;
    // only near him does he follow the cursor (and then the loop runs); far away he glances at it now and then
    const d = Math.hypot(x - L.cx, y - L.cy) / L.pxpm;
    if (d < 2.6 || hovered) wake();
  }

  // ------------------------------------------------------------------ one frame
  const toLook = (p) => {
    // a model-space point -> yaw / pitch from his neck, in his own (model) frame
    const d = V3().subVectors(p, rig.pos('Neck'));
    return { yaw: Math.atan2(d.x, d.z) / D2R, pitch: -Math.atan2(d.y, Math.hypot(d.x, d.z)) / D2R };
  };

  function behave(dt) {
    // cues
    if (cues.length) {
      const due = cues.filter((c) => c[0] <= T);
      if (due.length) { cues = cues.filter((c) => c[0] > T); due.sort((a, b) => a[0] - b[0]).forEach((c) => c[1]()); }
    }
    const idle = state === 'idle';
    // blinks: every 2.2-5.5 s, now and then a double
    if (T >= nextBlink && state !== 'hidden') {
      blink(0);
      if (Math.random() < 0.16) blink(0.32);
      nextBlink = T + 2.2 + Math.random() * 3.3;
    }
    // where he looks
    const dP = pointerAt ? Math.hypot(pointerAt.x, pointerAt.y - HOLE_Y - 0.15) : 99;
    const near = pointerAt && T - pointerT < 2.5 && dP > 0.45 && dP < 2.6 && !hovered && !focused;
    if (idle) {
      if (near && !opened) { look.at = pointerAt.clone(); look.pointer = true; }
      else if (look.pointer) { look.pointer = false; lookYou(); }
      if (T >= nextGlance && !hovered) {
        // a glance: at the cursor if it moved lately, at the panel if it is open, or out at the page, then back
        let g;
        if (opened && panelAt) g = Math.random() < 0.55 ? null : panelAt;
        else if (pointerAt && T - pointerT < 6) g = pointerAt;
        else g = screenToWorld(L.cx - L.pxpm * (0.7 + Math.random() * 1.1), L.cy - L.pxpm * (0.2 + Math.random() * 0.7), 1.5);
        if (g) { lookAt(g); look.pointer = false; if (Math.random() < 0.6) blink(0.04); }
        else lookYou();
        const hold = 1.1 + Math.random() * 1.3;
        at(hold, () => { if (state === 'idle' && !hovered) { opened && panelAt && Math.random() < 0.5 ? lookAt(panelAt) : lookYou(); } });
        nextGlance = T + hold + 3.5 + Math.random() * 5;
      }
    }
    if (look.self && selfWhere) {
      const p = selfWhere();
      if (p) look.at = screenToWorld(p.x, p.y, 1.4);
    }
    const target = look.at ?? you();
    const lk = toLook(target);
    // within what a neck does easily (16 Nov, the film: "how uncanny and long his neck is when his head turns"):
    // never more than 10 degrees up, 48 to a side, and the chest takes a share of a big turn
    S.yaw.to(clamp(lk.yaw, -48, 48));
    S.pitch.to(clamp(lk.pitch, -10, 24));
  }

  function pose(dt) {
    // the body's springs; the root's acceleration pushes the head and the hands (they lag, then swing past)
    // (his float in a fall, see HAIR, pushes them the same way)
    const riseAcc = (S.rise.acc || 0) + (S.float.acc || 0);
    hairStep(dt);
    for (const k in S) S[k].step(dt, k === 'pitch' ? riseAcc * 9 : k === 'shrug' ? -riseAcc * 4 : 0);
    armStep(dt);

    // breathing (film: man_life.breathe) and drift (man_life.drift), on the motion clock
    const still = reduced;
    const ph = (T / 3.6) % 1;
    const br = still ? 0 : (ph < 0.4 ? smooth(ph / 0.4) : 1 - smooth((ph - 0.4) / 0.6));
    const s1 = still ? 0 : Math.sin(TAU * (T / 6.7 + 0.13)) + 0.45 * Math.sin(TAU * (T / 3.1 + 0.71));
    const s2 = still ? 0 : Math.sin(TAU * (T / 5.3 + 0.37)) + 0.35 * Math.sin(TAU * (T / 2.3 + 0.21));
    const s3 = still ? 0 : Math.sin(TAU * (T / 4.7 + 0.59));

    // his right shoulder leans into the opening as that arm lifts past his side (see REACH_TURN)
    const reach = smooth((G.el.x - REACH_EL[0]) / (REACH_EL[1] - REACH_EL[0]));
    const turn = S.turn.x + REACH_TURN * reach, fwd = S.fwd.x + REACH_LEAN * reach;

    // the root: up out of the porthole, a little sway
    holder.position.set(S.sway.x + 0.006 * s2, S.rise.x + S.float.x, fwd * 0.35);
    holder.rotation.set(0, 0, 0);

    rig.reset();
    // spine: the bow and the lean out of the porthole come from the waist up
    const lean = fwd * 120;                              // (m -> degrees of bow: 0.05 m ~ 6 deg)
    rig.rot('Spine', S.bow.x * 0.5 + lean * 0.45, 0.35 * s2, 0.7 * s1 + S.side.x * 0.5);
    rig.rot('Spine1', S.bow.x * 0.3 + lean * 0.35 - 0.45 * 1.3 * br, S.yaw.x * 0.09 + turn * 0.4, S.side.x * 0.3);
    rig.rot('Spine2', S.bow.x * 0.2 + lean * 0.2 - 0.55 * 1.3 * br, S.yaw.x * 0.15 + turn * 0.6, S.side.x * 0.2);
    // the shoulders: the breath, a shrug, and his right one rising and coming forward as that arm lifts (a shoulder
    // gives about a degree for every three the arm goes up, once it is past his side)
    // (weightless, his shoulders float up with him: see HAIR)
    const lift = Math.max(0, G.el.x - 22), fl = S.float.x * 260;
    rig.rot('LeftShoulder', 2.0 * br + S.shrug.x + S.shL.x + fl);
    rig.rot('RightShoulder', 2.0 * br + S.shrug.x + S.shR.x + fl + 0.3 * lift, 0, 0.2 * lift * Math.sin(G.pl.x * D2R));

    // the head: the look shared between the neck and the head (the film's look: half on the neck), the lean
    // taken back out so his face stays level, a nod, the tilt
    let nodA = 0;
    if (nodT >= 0) {
      const u = (T - nodT);
      nodA = u < 0.14 ? nodDeg * smooth(u / 0.14) : u < 0.62 ? nodDeg * (1 - smooth((u - 0.14) / 0.48)) : 0;
      if (u > 0.7) nodT = -1;
    }
    const bowAll = S.bow.x + lean;                         // (the spine's whole bow: his eyes stay on what he looks at)
    const yaw = S.yaw.x * 0.76 - turn, pitch = S.pitch.x + nodA - 0.85 * bowAll;      // (a turned chest is taken back out too)
    rig.rot('Neck', pitch * 0.4, yaw * 0.4, 0);
    rig.rot('Head', pitch * 0.6, yaw * 0.6, S.tilt.x + 1.2 * s3);

    // arms, in the chest's frame as it is now (three quarters of its turn since rest: a hanging arm also keeps to
    // gravity): his left hangs, his right gestures
    rig.b.Spine2.getWorldQuaternion(_cq).multiply(chestRest).slerp(_cI, 0.25);
    setArm('L', A_REST);
    rightArm();

    // blinks: shut in 0.07 s, held 0.04, open in 0.12 (man.Man.blink)
    let bl = 0;
    blinkAt = blinkAt.filter((b) => T - b.t < 0.3);
    for (const b of blinkAt) {
      const u = T - b.t;
      let v = 0;
      if (u >= 0 && u < 0.07) v = (u / 0.07) ** 2;
      else if (u >= 0.07 && u < 0.11) v = 1;
      else if (u >= 0.11 && u < 0.23) v = 1 - (1 - (1 - (u - 0.11) / 0.12) ** 2);
      bl = Math.max(bl, v * b.depth);
    }
    rig.blink(bl);
  }

  // ------------------------------------------------------------------ render + loop
  let raf = 0, last = 0, running = false, paused = false, calmAcc = 0, firstFrame = true;
  let visible = true;
  const busy = () => {
    // (a cue waiting more than a moment, like the end of a glance, is not motion: the calm loop still fires it)
    if (state === 'enter' || state === 'self' || cues.some((c) => c[0] - T < 0.12) || gp.u < 1 || gw || nodT >= 0 || blinkAt.length) return true;
    for (const c of ACH) if (!G[c].calm(GRP[c] === 4 ? 0.002 : 0.02)) return true;
    if (!gN.calm(0.01)) return true;
    if (!S.rise.calm(2e-4) || !S.fwd.calm(2e-4) || !S.yaw.calm(0.05) || !S.pitch.calm(0.05) || !S.tilt.calm(0.05) || !S.shrug.calm(0.05) || !S.turn.calm(0.05)) return true;
    if (hairBusy()) return true;
    return false;
  };
  function frame(dt) {
    // fixed 240 Hz steps for the springs
    let left = Math.min(dt, 0.1);
    const h = 1 / 240;
    if (left <= 1e-6) { behave(0); pose(0); }               // (a still frame: the pose as it is now)
    else if (!reduced) {
      while (left > 1e-6) {
        const st = Math.min(h, left);
        T += st; left -= st;
        behave(st);
        pose(st);
      }
    } else {
      T += left; behave(left); pose(1e-6);
    }
    draw();
    if (firstFrame) { firstFrame = false; onFirstFrame?.(); }
  }
  function tick(now) {
    raf = 0;
    if (!running) return;
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    hairSense(Math.min(dt, 0.1));
    const fast = busy();
    if (fast) { calmAcc = 0; frame(dt); }
    else {
      // a calm idle: his breath at 30 fps
      calmAcc += dt;
      if (calmAcc >= 1 / 30 - 1e-3) { frame(calmAcc); calmAcc = 0; }
    }
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (reduced || paused || !visible || running) return;
    running = true; last = 0;
    raf = requestAnimationFrame(tick);
  }
  function sleep() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; visible && state !== 'hidden' ? wake() : sleep(); });

  // reduced motion: a still; a slow blink every few seconds, drawn as single frames
  let stillTimer = 0;
  function stillBlinks() {
    if (!reduced) return;
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => {
      if (!document.hidden && !paused) {
        const t0 = performance.now();
        const step = () => {
          const u = (performance.now() - t0) / 1000;
          rig.blink(u < 0.12 ? u / 0.12 : u < 0.18 ? 1 : Math.max(0, 1 - (u - 0.18) / 0.2));
          renderer.render(scene, cam);
          if (u < 0.4) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
      stillBlinks();
    }, 4000 + Math.random() * 4000);
  }

  // ------------------------------------------------------------------ layout
  function layout({ w, h, cx, cy, r }) {
    // (phones, 7 Dec: the screen's own density, up to 3: his canvas is about 130 x 125 css px, and at 2x a 3x screen showed
    // him upscaled, soft beside the type; everything else keeps 2x. NOTES.md, "Phone hero performance")
    const dpr = Math.min(window.devicePixelRatio || 1, PHONE ? 3 : 2);
    Object.assign(L, { w, h, cx, cy, r, dpr, pxpm: r / HOLE_R });
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    // a long lens: the full frame is centred on the camera; a view offset puts the hole's centre at (cx, cy)
    const fullW = w * 6, fullH = h * 6;
    const dist = CAM_DIST;                                  // (the hole's plane is at z 0)
    cam.fov = 2 * Math.atan(fullH / L.pxpm / 2 / dist) / D2R;
    cam.aspect = fullW / fullH;
    const X = fullW / 2, Yf = fullH / 2 - (HOLE_Y - CAM_Y) * L.pxpm;
    cam.setViewOffset(fullW, fullH, X - cx, Yf - cy, w, h);
    cam.updateProjectionMatrix();
    crop.uHole.value.set(cx * dpr, (h - cy) * dpr, r * dpr);
    crop.uCut.value = (h - cy) * dpr;
    if (!running) frame(0);
  }

  // ------------------------------------------------------------------ first state: hidden under the rim
  await breathe();   // (his first draw: his maps decoded and uploaded, his shaders built)
  // (11 Dec, the speed pass) his programs link off the page's thread first (three's compileAsync, where the browser
  // can), so his first draw no longer waits on them in one long task; he is hidden under the rim until he enters anyway
  if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, cam).catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
  S.rise.snap(RISE_HIDDEN);
  frame(0);
  stillBlinks();
  // (his hair's second program, see hairMat: once he is up and the page is quiet)
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 400)))(buildHair, { timeout: 2500 });
  await breathe();   // (the page's layout() draws him again, at his size)

  return {
    enter, hover, focus, open, pointer, layout, react, see,
    pause(on) { paused = on; on ? sleep() : (state !== 'hidden' && wake()); },
    get state() { return state; },
    // his right arm is out of the porthole (or on its way out or back)
    get armUp() { return gUp || gp.s > 0.02; },
    // tests: run the motion clock forward by dt seconds in steps (deterministic frames for contact sheets)
    advance(dt, step = 1 / 60) { sleep(); for (let t = 0; t < dt - 1e-9; t += step) { hairSense(step); frame(step); } },
    render: draw,
    get busy() { return busy(); },
    // tests: the hair's fall (force(v): a scroll of v page px/s, down +, in place of the page's; null: the page again)
    // pin(lift, flutter): both layers held at that lift (for stills; the next step lets go)
    // held(a, b): how many px of a scroll from a to b the page holds still for (a section pinned over the screen): that
    // much is no fall (the page's to give: proto/d1-paper/js/helper.js, holds)
    hair: { set held(fn) { hs.held = fn; }, force(v) { hs.force = v; }, pin(l, e = 0) { for (const b of [hR, hT]) { b.x = b.rest + l * (1 - b.rest); b.v = 0; } hs.E = e; },
      get state() { return { ...hs, root: hLift(hR), tip: hLift(hT), float: S.float.x }; }, debug: hairDebug },
    _: { THREE, rig, scene, cam, renderer, S, holder, mesh, hairU, HAIR, key, hemi, rim, back, crop, L, G, gp, gSnap, LAG, G_OUT, WINDOW_Z, ARM_SKIN, FLANK, FLANK_EL, CLEAN, HOLD_R, vertexAt, pathPose: (g, P) => { const o = {}; for (const c of ACH) o[c] = pathAt(c, clamp(g - LAG[GRP[c]], 0, 3), P); return o; }, MID, A_REST, A_IN, A_WAVE, A_SHOW, A_SHOW_UP, startWave: (o) => { gw = { t0: T, dur: 1.36, hz: 2.05, amp: 12, ...o }; }, raise, lower,
      // (tests: back under the rim, so enter() plays again)
      rehide: () => { clearCues(); gHome(); state = 'hidden'; S.rise.snap(RISE_HIDDEN); frame(0); } },
    dispose() { sleep(); renderer.dispose(); },
  };
}
