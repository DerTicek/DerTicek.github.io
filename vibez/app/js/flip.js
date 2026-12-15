// VIBEZ · Paper Studio · how a print flips between lying face down on the paper (0) and standing (1)
//
// Adrian, 5 Dec: "the cards flipping up and down look kinda weird i want it to look delightful and satisfying to look
// at". A print is a light, stiff card. Each flip is now an authored move (a function of its own time) instead of one
// spring for everything, so it can have weight, lead and follow-through:
// - deal (the intro) and wake (scrolling back): the print is picked up by its top edge. It peels up on its foot, then
//   the foot leaves the paper too and the print swings up through the air; the prints at the back, which lie with
//   their tops away from you, turn round to face you on the way, the turn a little behind the swing and done in the
//   air. It sets its foot down as it passes upright, rocks back a few degrees once, comes forward a hair and is still,
//   with a small squash at the touch. wake is the same move, quicker and lower.
// - lay (scrolling away): it leans back a hair, turns its back to you first if it has to, then topples forward, slowly
//   and then fast, its foot kicking back under it; the top edge slaps down, bounces once (never through the paper),
//   and the print skids forward into its place.
// A move that starts while another still runs picks up where the print is (at the phase of the new move with the
// same tilt; the rest blends in over 0.18 s), so a scroll reversed halfway turns it round without a jump.
// Channels (ring.js poseCard reads them): x (0 lying .. 1 standing; a little over 1 while it rocks), lift (the foot's
// height off the paper), slide (the foot along its spoke, outwards +), yawK (0 along its spoke .. 1 presenting), roll
// (a twist about its long axis, rad), squash (of its height, a fraction).

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => t * t * (3 - 2 * t);
// 0 -> 1 over u, leaving at rest and arriving with slope v (per unit of u): a cubic Hermite
const herm = (u, v) => (v - 2) * u * u * u + (3 - v) * u * u;
// 0 -> 1 over u: a quick take-off (even acceleration over the first a of it), then a steady turn (a card in the air
// turns at a steady rate), arriving with slope 1 / (1 - a / 2)
const flick = (u, a) => (u < a ? (u * u) / (2 * a) : u - a / 2) / (1 - a / 2);
// a swing 0 -> 1 between t0 and t1 that arrives with slope v and rings out after it (angular frequency w, decay k)
function swing(t, t0, t1, v, w, k) {
  if (t <= t0) return 0;
  if (t < t1) return herm((t - t0) / (t1 - t0), v);
  const s = t - t1;
  return 1 + (v / (t1 - t0) / w) * Math.exp(-k * s) * Math.sin(w * s);
}

// T: s to the touch (rise: the foot down, upright; lay: the top edge down), plus Tt for half a turn; H, Ht: the foot's
// lift (world units; a print is 1.6 tall), plus Ht for half a turn; peel: the share of T the foot stays down; v, w, k:
// how it arrives upright and rocks; sq: the squash at the touch
const MOVES = {
  deal: { T: 0.44, Tt: 0.16, H: 0.11, Ht: 0.13, peel: 0.12, a: 0.22, w: 19, k: 11, sq: 0.03 },
  wake: { T: 0.34, Tt: 0.12, H: 0.06, Ht: 0.12, peel: 0.1, a: 0.2, w: 21, k: 13, sq: 0.022 },
  lay: { T: 0.42, Tt: 0.12, lean: 0.035, S: 0.05 },
};
function params(kind, turn) {
  const m = MOVES[kind], f = Math.min(1, Math.abs(turn) / Math.PI);   // how far round it turns: 0 .. 1 (half a turn)
  return { ...m, f, sg: Math.sign(turn) || 1, T: m.T + m.Tt * f, H: (m.H || 0) + (m.Ht || 0) * f };
}
// the touch time of a move (ring.js lines the touches up on the beat)
export function touchTime(kind, turn) { return params(kind, turn).T; }

function rise(t, P) {
  const T = P.T, o = { x: 0, lift: 0, slide: 0, yawK: 0, roll: 0, squash: 0 };
  const v = 1 / (1 - P.a / 2) / T;   // (per s) as it arrives upright
  o.x = t < T ? flick(t / T, P.a) : 1 + (v / P.w) * Math.exp(-P.k * (t - T)) * Math.sin(P.w * (t - T));
  // the foot leaves the paper just after the top edge; the lift peaks a little after half way and lands with speed
  const t0 = P.peel * T;
  if (t > t0 && t < T) { const q = (t - t0) / (T - t0); o.lift = P.H * 4.83 * Math.pow(q, 1.3) * (1 - q); }
  if (t > T) { const s = t - T; o.squash = P.sq * Math.exp(-17 * s) * Math.sin(36 * s); }
  // the turn: a little behind the swing; a big one (the back prints) is done in the air, a small one lands with it
  const ty0 = 0.2 * T, ty1 = T * (1.12 - 0.22 * P.f);
  o.yawK = swing(t, ty0, ty1, 1.35, 16, 10);
  o.roll = P.sg * (0.04 + 0.06 * Math.sqrt(P.f)) * Math.sin(Math.PI * clamp((t - ty0) / (ty1 - ty0)));
  o.end = Math.max(T, ty1) + 0.45;
  return o;
}

function lay(t, P) {
  const T = P.T, ta = 0.22 * T, o = { x: 1, lift: 0, slide: 0, yawK: 1, roll: 0, squash: 0 };
  if (t < ta) o.x = 1 + P.lean * smooth(t / ta);   // the lean back
  else if (t < T) { const w = (t - ta) / (T - ta); o.x = (1 + P.lean) * (1 - Math.pow(w, 2.3)); }   // the fall
  else { const s = t - T; o.x = 0.085 * Math.exp(-12 * s) * Math.abs(Math.sin(Math.PI * s / 0.13)); }   // the slap
  o.slide = t < T ? -P.S * smooth(clamp((t - ta) / (T - ta))) : -P.S * Math.exp(-11 * (t - T));
  // it turns its back to you first (the back prints), while it still stands
  const ty1 = T * (0.45 + 0.35 * P.f);
  o.yawK = 1 - swing(t, 0, ty1, 0.6, 14, 12);
  o.roll = -P.sg * (0.03 + 0.08 * Math.sqrt(P.f)) * Math.sin(Math.PI * clamp(t / ty1));
  o.end = T + 0.5;
  return o;
}

const KEYS = ['x', 'lift', 'slide', 'yawK', 'roll', 'squash'];
export class Flip {
  constructor(x = 0, turn = 0) { this.turn = turn; this.set(x); }
  set(x) { this.x = this.target = this.yawK = x; this.lift = this.slide = this.roll = this.squash = 0; this.mv = this.pend = null; }
  get moving() { return !!(this.mv || this.pend); }
  // go to 1 (stand) or 0 (lie) with a move of this kind after a delay (s); turn: the yaw it turns on the way (rad)
  to(target, kind, { delay = 0, turn = 0 } = {}) {
    if (target === this.target) return false;
    this.target = target;
    if (!this.mv && this.x === target) { this.pend = null; return false; }   // (it had not left yet)
    this.pend = { kind, delay, turn };
    return true;
  }
  step(dt) {
    if (this.pend) {
      this.pend.delay -= dt;
      if (this.pend.delay > 0) return;
      this.begin(this.pend); this.pend = null;
    }
    const m = this.mv;
    if (!m) return;
    m.t += dt;
    const o = m.fn(m.t, m.P);
    const b = m.res ? 1 - smooth(clamp((m.t - m.t0) / 0.18)) : 0;
    for (const k of KEYS) this[k] = o[k] + (b ? m.res[k] * b : 0);
    if (m.t >= o.end) this.set(this.target);
  }
  begin({ kind, turn }) {
    const P = params(kind, turn), fn = kind === 'lay' ? lay : rise;
    this.turn = turn;
    let t0 = 0, res = null;
    if (this.mv || this.x !== (kind === 'lay' ? 1 : 0)) {
      // it is on its way somewhere else: start at the phase with its tilt, blend the rest in
      let best = 1e9;
      for (let n = 0; n <= 48; n++) { const t = (P.T * n) / 48, d = Math.abs(fn(t, P).x - this.x); if (d < best) { best = d; t0 = t; } }
      const o = fn(t0, P); res = {};
      for (const k of KEYS) res[k] = this[k] - o[k];
    }
    this.mv = { fn, P, t: t0, t0, res };
  }
}
