// VIBEZ · Paper Studio · the stage light: every film re-lights the whole studio, the type included, and its world
// runs on out of the picture across the page.
//
// The room's light (roomlight.js) gives the paper each film's colour. This is the next layer: each film brings its own
// lighting cue into the studio, the way a set is re-lit for every scene, and the film's set carries on past the
// print's edges on to the paper (as motionwisp's films run on into their page), timed to what happens in the film:
//   flight      (on the film's own clock) morning sky: cloud shadows drift over the paper, and the plane's shadow
//               sweeps across the page as the plane flies into the picture, and races off ahead of it as it leaves
//   stay        (on the film's own clock) morning sun through the window up to the left: a cool half-light, then the
//               curtains swish open and the sun lands hard, a four-paned patch of it across the paper, a sheer curtain
//               stirring in it and a palm outside swaying its fronds' shadow through it; the film's clouds and its key
//               come in from the page (stay.js) and their shadows cross the patch, seen only where the sun falls
//   table       (on the film's own clock) a sunny lunch: the three glasses of rosé come down out of the page's air
//               into the picture (table.js); when they meet in the toast, the rosé's light rings out from them
//   venues      (on the film's own clock) 19:00 to 19:30: the light goes down a little as the clock turns; at 19:30
//               the red carpet rolls out of the picture towards you, brass posts come up along it, their ropes
//               swinging on (props.js); the ropes open with the film's, the doors' light pours out across the page,
//               and as the camera rushes in the door's warm floods the whole page; it stays while the print holds the
//               film's warm last frame and draws back into the door as the print closes, leaving the bare page
//   favourites  the film's map unfolds out of the picture across the paper; its pins drop on to it and paper palms
//               come up (props.js)
//   friends     a warm evening light; the film's white city rises out of the paper round the print and the friends
//               walk out of its streets and hop up into the picture, where the film carries on with them (friends.js)
//   ticket      (on the film's own clock) the room stays the warm peach: S16's calendar lies on the paper and its
//               16th flies into the picture as the ticket (props.js, ticket.js); only a soft warmth comes up with it
//   points      the film's own coins fall past at every depth, tumbling, the near ones out of focus (props.js)
// The open print is the one thing the cue never touches: it is the screen, and in a dark room it glows.
//
// Two full-hero canvases over the page, each a small WebGL context rendering the same shader: the shade (multiply,
// <= 1) and the light (colour dodge: the page's colour times >= 1, so a lit patch of paper brightens and type in it
// stays type). Between them they can also paint any colour on the page (paint(): the page's colour is known, the
// film's room), which is how the carpet and the map are drawn (the friends' city is drawn crisp by friends.js).
// Rendered at most 3/4 of a css pixel, only while a cue is on.

import { EDGES } from './edge-tint.js';
import { compile } from './settle.js';   // (11 Dec, the speed pass) the shaders link off the main thread   // Safari's bars read these layers at the page's edges (their buffers are kept for them)

const VS = `attribute vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform vec2 uRes; uniform float uScale; uniform vec2 uSize;   // canvas px, canvas px per css px, the hero (css px)
uniform mat4 uInvVP;                                           // the ring camera's inverse view-projection
uniform float uTime, uMode;                                    // s; 0 the shade, 1 the light
uniform vec4 uCueA, uCueB;                                     // id, strength, age (s) (A fading out, B the newest)
uniform vec4 uFoot, uAxes;                                     // the open place: foot x z, half width, scale; across, out of its face
uniform vec2 uQ0, uQ1, uQ2, uQ3; uniform float uQK;            // the open print's picture on screen (css px), how open
uniform vec3 uFilm;                                            // its picture's light now
uniform vec3 uRoomA, uRoomB;                                   // the page's colour under each cue (its film's room)
uniform vec3 uHead;                                            // the paper under the headline: x z, a radius that spans it
uniform vec4 uPrint;                                           // the open print's picture: top centre (css px), height, width
uniform float uLeft;                                           // the paper's x left of which the copy stands
uniform vec4 uKeyA, uKeyB; uniform vec2 uKeyK;                 // stay: the key's shadow on the paper (a quad, css px), its strength, softness
uniform vec4 uCloudSh;                                         // stay: the left cloud's shadow on the paper: x z, radius, strength
float gSolid = 0.0;                                            // a cue drew something solid in front of the print here
float gK = 1.0;                                                // the cue being drawn: how far up it is (1 on, falling to 0 as its print closes)

float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.07 + 5.3) + 0.2 * vnoise(p * 4.13 + 1.7); }
vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float sq(float x) { return x * x; }
float smooth01(float t) { t = clamp(t, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }

// the paper point under a css pixel (the ring's floor); its distance from the camera in z
vec3 floorAt(vec2 css) {
  vec2 ndc = vec2(css.x / uSize.x * 2.0 - 1.0, 1.0 - css.y / uSize.y * 2.0);
  vec4 a = uInvVP * vec4(ndc, -1.0, 1.0), b = uInvVP * vec4(ndc, 1.0, 1.0);
  vec3 p0 = a.xyz / a.w, p1 = b.xyz / b.w, d = p1 - p0;
  if (d.y < -1e-5) {
    vec3 h = p0 + d * (-p0.y / d.y);
    vec2 r = h.xz - p0.xz; float L = length(r);
    if (L > 160.0) { h.xz = p0.xz + r * (160.0 / L); L = 160.0; }
    return vec3(h.xz, L);
  }
  return vec3(p0.xz + normalize(d.xz + 1e-5) * 160.0, 160.0);
}

float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float sdRBox(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }

// paint a colour on the page: the shade takes it down, the light takes it up (room: the page's colour under it)
void paint(inout vec3 M, inout vec3 F, vec3 room, vec3 T, float k) {
  vec3 r = T / max(room, vec3(0.03));
  M = mix(M, min(r, vec3(1.0)), k); F = mix(F, max(r, vec3(1.0)), k);
}

// the camera's ray through a css pixel (the ring's world)
void viewRay(vec2 css, out vec3 o, out vec3 d) {
  vec2 ndc = vec2(css.x / uSize.x * 2.0 - 1.0, 1.0 - css.y / uSize.y * 2.0);
  vec4 a = uInvVP * vec4(ndc, -1.0, 1.0), b = uInvVP * vec4(ndc, 1.0, 1.0);
  o = a.xyz / a.w; d = normalize(b.xyz / b.w - o);
}

float capIntersect(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float ra) {
  vec3 ba = pb - pa, oa = ro - pa;
  float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
  float a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - ra * ra * baba;
  float h = b * b - a * c;
  if (h >= 0.0) {
    float t = (-b - sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0.0 && y < baba) return t;
    vec3 oc = y <= 0.0 ? oa : ro - pb;
    b = dot(rd, oc); c = dot(oc, oc) - ra * ra; h = b * b - c;
    if (h > 0.0) return -b - sqrt(h);
  }
  return -1.0;
}

float boxHit(vec3 o, vec3 d, vec3 b0, vec3 b1, out vec3 n) {
  vec3 inv = 1.0 / d;
  vec3 t0 = (b0 - o) * inv, t1 = (b1 - o) * inv, tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(tn.x, tn.y), tn.z), tF = min(min(tf.x, tf.y), tf.z);
  n = vec3(0.0, 1.0, 0.0);
  if (tN > tF || tF < 0.0) return -1.0;
  n = tN == tn.x ? vec3(-sign(d.x), 0.0, 0.0) : (tN == tn.y ? vec3(0.0, -sign(d.y), 0.0) : vec3(0.0, 0.0, -sign(d.z)));
  return tN;
}

// (friends: its city is drawn crisp, at full pixel density, by friends.js on the props canvases)
// light through moving water or wine: cell walls of drifting points, warped, sharpened
float cells(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), o = h22(i + g);
    o = 0.5 + 0.4 * sin(t * (0.6 + 0.5 * o.yx) + 6.2831 * o);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
float caustic(vec2 p, float t, float px) {   // px: one screen pixel in p's units (fades out what the pixels can't hold)
  vec2 w = vec2(vnoise(vec3(p * 0.55, t * 0.35)), vnoise(vec3(p * 0.55 + 7.3, t * 0.35))) - 0.5;
  p += w * 1.1;
  float e1 = cells(p, t), e2 = cells(p * 1.63 + 3.1, t * 1.21);
  float w1 = 0.05 + px * 1.2, w2 = 0.045 + px * 1.6;
  float c = exp(-e1 * e1 / (w1 * w1)) * 0.8 + exp(-e2 * e2 / (w2 * w2)) * 0.5;
  return c * (1.0 - smoothstep(0.05, 0.16, px));
}

// the plane's shadow (u along its heading, v across; span ~2.7)
float planeSh(vec2 p, float soft) {
  float u = p.x, v = abs(p.y);
  float fus = length(vec2(max(abs(u + 0.02) - 1.08, 0.0), v)) - 0.135 * (1.0 - 0.55 * smoothstep(0.65, 1.12, u));
  float t = clamp(v / 1.36, 0.0, 1.0), le = 0.30 - 0.44 * t, ch = 0.48 - 0.28 * t;
  float wing = max(max(u - le, (le - ch) - u), v - 1.36);
  float t2 = clamp(v / 0.52, 0.0, 1.0), le2 = -0.80 - 0.20 * t2, ch2 = 0.25 - 0.09 * t2;
  float tail = max(max(u - le2, (le2 - ch2) - u), v - 0.52);
  float eng = length((vec2(u, v) - vec2(0.12, 0.52)) * vec2(0.55, 1.0)) - 0.09;
  float d = min(min(fus, eng), min(wing, tail));
  return 1.0 - smoothstep(-soft, soft, d);
}

// stay: a palm outside the window, its fronds' shadow in the patch of sun, swaying in the morning breeze
// (p in the patch's own frame: along the light, across it; the crown sits just past its edge)
float palmSh(vec2 p, float t, float soft) {
  vec2 c = vec2(0.6, -1.75);
  vec2 v0 = p - c;
  if (dot(v0, v0) > 16.0) return 0.0;
  float sh = 0.0;
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    float th = 0.12 + fk * 0.48 + 0.07 * sin(t * 0.9 + fk * 1.3) + 0.03 * sin(t * 2.1 + fk * 2.9);
    vec2 dir = vec2(cos(th), sin(th)), nrm = vec2(-dir.y, dir.x);
    float L = 2.6 + 0.5 * sin(fk * 2.7 + 1.0);
    float s = dot(v0, dir), u = s / L;
    if (u < -0.05 || u > 1.05) continue;
    float d = dot(v0, nrm) - (0.16 + 0.1 * sin(fk * 1.9)) * L * u * u;   // each frond arches over
    float w = 0.5 * pow(sin(3.14159 * clamp(u * 1.04, 0.0, 1.0)), 0.7) * (1.0 - 0.3 * u);
    if (abs(d) > w + soft + 0.02) continue;
    float lf = fract(s * 6.0 - abs(d) * 3.4 + fk * 0.37);                // the leaflets, swept back from the rib
    float comb = 1.0 - smoothstep(0.3 - soft * 3.0, 0.42 + soft * 3.0, abs(lf - 0.5));
    float band = 1.0 - smoothstep(w - soft, w + soft, abs(d));
    float rib = 1.0 - smoothstep(0.012, 0.012 + soft, abs(d));
    sh = max(sh, max(band * comb, rib) * step(0.0, u) * (1.0 - smoothstep(0.96, 1.04, u)));
  }
  float crown = 1.0 - smoothstep(0.1, 0.1 + soft * 2.0, length(v0));
  return max(sh, crown);
}

// a convex quad's signed distance (css px, negative inside), any winding
float quadSd(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) {
  float s = sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  vec2 e0 = b - a, e1 = c - b, e2 = d - c, e3 = a - d;
  float d0 = s * (e0.x * (p.y - a.y) - e0.y * (p.x - a.x)) / max(length(e0), 1e-3);
  float d1 = s * (e1.x * (p.y - b.y) - e1.y * (p.x - b.x)) / max(length(e1), 1e-3);
  float d2 = s * (e2.x * (p.y - c.y) - e2.y * (p.x - c.x)) / max(length(e2), 1e-3);
  float d3 = s * (e3.x * (p.y - d.y) - e3.y * (p.x - d.x)) / max(length(e3), 1e-3);
  return -min(min(d0, d1), min(d2, d3));
}

// a soft star of light (a glint)
float star(vec2 d, float r) {
  float l = length(d);
  float core = exp(-l * l / (r * r * 0.08));
  float rays = exp(-abs(d.x) / (r * 0.05)) * exp(-abs(d.y) / r) + exp(-abs(d.y) / (r * 0.05)) * exp(-abs(d.x) / r);
  return core + rays * 0.6;
}

// one cue: the shade it casts (M, multiply) and the light it adds (F, >= 1)
void cue(float id, float a, vec2 css, vec2 uv, vec3 fq, float px, vec3 room, inout vec3 M, inout vec3 F, inout float dark) {
  vec2 q = fq.xy;
  float far = smoothstep(70.0, 18.0, fq.z);    // the far paper (towards the top) holds less detail
  float sc = uFoot.w;
  vec2 rel = (q - uFoot.xy) / sc;
  float s = dot(rel, uAxes.xy), f = dot(rel, uAxes.zw);   // across the open place, out of its face (towards you)
  float vig = length((uv - vec2(0.62, 0.62)) * vec2(1.0, 1.15));
  if (id < 0.5) {
    // ---- flight: the morning sky. Cloud shadows drift over the paper; the plane's shadow sweeps across ----
    vec3 skyShade = vec3(0.80, 0.86, 0.93);
    float n = fbm(vec3(q * 0.12 + vec2(-uTime * 0.12, uTime * 0.025), uTime * 0.02));
    float cl = smoothstep(0.46, 0.64 + px * 1.5, n) * (0.55 + 0.45 * far);
    M *= mix(vec3(1.0), skyShade, cl * 0.42);
    F *= 1.0 + vec3(0.06, 0.05, 0.025) * (1.0 - cl);   // the sun between them
    // the plane: comes in from the left as it flies into the picture (on the film's plane: its cut holds its first
    // frame 0.25 s while the print opens, plane.js PLANE_HOLD)
    float ap = a - 0.25;
    float e = clamp((ap - 0.05) / 2.3, 0.0, 1.0);
    e = e * e * (3.0 - 2.0 * e) * 0.3 + e * 0.7;
    vec2 hd = normalize(vec2(1.0, -0.32)), pr = vec2(-hd.y, hd.x);
    vec2 P = vec2(-13.0, uFoot.y - 1.2) + hd * (32.0 * e);
    vec2 lp = vec2(dot(q - P, hd), dot(q - P, pr)) / 1.9;
    float sh = planeSh(lp, 0.07 + px * 0.9) * band(ap, 0.05, 2.5, 0.05);
    M *= mix(vec3(1.0), vec3(0.62, 0.69, 0.78), sh * 0.5);
    // and as it flies off the picture and across the page (the website's cut, 2.3 s on), its shadow races off to the
    // right ahead of it, growing and softening as the plane comes nearer and climbs
    float e2 = clamp((ap - 2.3) / 1.1, 0.0, 1.0); e2 = e2 * e2;
    vec2 hd2 = normalize(vec2(1.0, 0.1)), pr2 = vec2(-hd2.y, hd2.x);
    vec2 P2 = vec2(uFoot.x + 0.9 + 17.0 * e2, uFoot.y - 0.7 + 1.6 * e2);
    vec2 lp2 = vec2(dot(q - P2, hd2), dot(q - P2, pr2)) / (1.9 + 1.2 * e2);
    float sh2 = planeSh(lp2, 0.08 + 0.12 * e2 + px * 0.9) * band(ap, 2.32, 3.4, 0.08);
    M *= mix(vec3(1.0), vec3(0.62, 0.69, 0.78), sh2 * (0.5 - 0.2 * e2));
  } else if (id < 1.5) {
    // ---- stay: the morning sun through the window (on the film's clock). A cool half-light while the curtains are
    // drawn (a crack of sun between them; the cue's light is up by then); they swish open from the middle (0.28 - 0.88 s,
    // bunching with a small overshoot) and the sun lands hard. The left cloud's shadow and the key's (stay.js) take the sun away as they
    // pass, so they are seen only in it. As the print closes the curtains draw shut again (gK) ----
    M *= mix(vec3(0.84, 0.88, 0.925), vec3(0.905, 0.935, 0.955), smooth01((a - 0.35) / 0.9));
    vec2 dl = vec2(0.823, -0.568), pl = vec2(0.568, 0.823);
    vec2 r = q - vec2(uFoot.x - 2.1, uFoot.y - 2.3);
    float al = dot(r, dl), ac = dot(r, pl) + 0.42 * al;
    float soft = 0.05 + 0.035 * max(al + 3.0, 0.0) + px;
    float oc = clamp((a - 0.28) / 0.6, 0.0, 1.0) - 1.0;
    float open = (1.0 + 1.9 * oc * oc * oc + 0.9 * oc * oc) * (a < 0.8 ? 1.0 : smooth01((gK - 0.12) / 0.7));
    float patch = band(al, -3.4, 3.4, soft) * band(ac, -1.6, 1.6, soft);
    float cur = 1.0 - smoothstep(open * 1.75 - 0.3, open * 1.75 + 0.3, abs(ac));   // drawn from the middle out
    float bars = (1.0 - exp(-sq(ac / (0.055 + soft * 0.6)))) * (1.0 - exp(-sq((al + 0.2) / (0.07 + soft * 0.6))));
    float sheer = 0.8 + 0.2 * sin(ac * 6.5 + 1.4 * sin(uTime * 0.8 + al * 0.7));
    float lit = patch * cur * bars * sheer;
    if (lit > 0.003) lit *= 1.0 - 0.72 * palmSh(vec2(al, ac), uTime, soft * 0.9 + 0.02) * smooth01((a - 0.5) / 0.8);   // the palm outside
    if (lit > 0.003) {
      float ksh = 0.0;
      if (uKeyK.x > 0.001) ksh = (1.0 - smoothstep(-uKeyK.y, uKeyK.y, quadSd(css, uKeyA.xy, uKeyA.zw, uKeyB.xy, uKeyB.zw))) * uKeyK.x;
      if (uCloudSh.w > 0.001) ksh = max(ksh, (1.0 - smoothstep(0.3, 1.0, length((q - uCloudSh.xy) / uCloudSh.z))) * uCloudSh.w);
      lit *= 1.0 - ksh;
    }
    M = mix(M, vec3(1.0), lit);
    F *= 1.0 + vec3(0.32, 0.21, 0.07) * lit;
    // dust in the sunbeam
    vec2 g = css / 46.0; vec2 gi = floor(g);
    vec2 o = h22(gi); vec2 dp = (fract(g) - 0.5 - (o - 0.5) * 0.7) * 46.0;
    dp += vec2(sin(uTime * 0.4 + o.x * 6.0), cos(uTime * 0.33 + o.y * 6.0)) * 9.0;
    float mote = exp(-dot(dp, dp) / 3.0) * step(0.72, o.x) * (0.5 + 0.5 * sin(uTime * 1.7 + o.y * 9.0));
    F *= 1.0 + vec3(0.35, 0.3, 0.2) * mote * lit;
  } else if (id < 2.5) {
    // ---- table, on the film's own clock (ring.js): a sunny lunch. The three glasses come down out of the page's
    // air into the picture (table.js, the website's cut: tools/table_web); when their rims kiss over the card
    // (2.27 s), the rosé's light rings out from them ----
    float on = smooth01(a / 0.6);
    F *= 1.0 + vec3(0.06, 0.045, 0.015) * on;
    float tc = a - 2.267;
    if (tc > 0.0 && uQK > 0.01) {
      // the clink: a soft rosé glow rings out from the rims, a few glints on it
      vec2 C = uPrint.xy + vec2(-0.08 * uPrint.w, uPrint.z * 0.31);
      vec2 dv = css - C; float r = length(dv) / uSize.y, R = tc * 0.7;
      float ring = exp(-sq((r - R) / (0.05 + R * 0.25))) * exp(-tc / 0.7) * smoothstep(0.0, 0.08, tc);
      float ang = atan(dv.y, dv.x), gl = 0.0;
      for (int k = 0; k < 7; k++) {
        float a0 = float(k) * 0.8976 + 0.3 * h1(float(k) + 4.0);
        vec2 gp = C + vec2(cos(a0), sin(a0)) * R * uSize.y * (0.92 + 0.16 * h1(float(k) + 9.0));
        gl += star(css - gp, uSize.y * 0.05) * exp(-tc / 0.5);
      }
      float sp = star(dv, uSize.y * 0.14) * exp(-tc / 0.22) * smoothstep(0.0, 0.03, tc);
      F *= 1.0 + vec3(0.36, 0.16, 0.18) * ring + vec3(0.7, 0.5, 0.52) * (sp + gl * 0.6);
      M = mix(M, vec3(1.0), clamp(ring * 0.5 + sp * 0.5, 0.0, 1.0));
    }
  } else if (id < 3.5) {
    // ---- venues, on the film's own clock (ring.js). The rope swings on to its post (0 - 0.62 s) while the clock
    // turns to 19:30 and the light goes down a little with it; at 19:30 the red carpet rolls out of the picture
    // towards you and brass posts come up along it, their ropes swinging on (props.js). "In real time": the clasp
    // lifts (2.13), the page's ropes swing open with the film's, the doors open (2.40) and their warm light pours out
    // across the paper towards you; the camera rushes in (2.57) and the warm floods out of the door over the whole
    // page, full on the film's warm frame (2.93). Wherever it has been, the evening, the carpet and the door's light
    // are gone (under it all goes back to rest, as in the film), so as the print closes and it draws back into the
    // door it leaves the bare page. These are the film's own times: the cut first holds its first frame 0.25 s while
    // the print fades in (the rope resting out past the picture's edge, tools/venues_web/assemble.py).
    // Round two (Adrian, 5 Dec: "the whole website darkening and the flashing of cameras is too bold make it more
    // subtle, simple"; "as this card is exiting the carrousel highlight there's like a bug where the website scene is
    // beginning to being built again - the ribbons and stuff but then stops"): the evening is a gentle dip (it was
    // three steps down to a dusky mauve, each clock flap's shadow sweeping down the page, the print glowing in it),
    // the flashbulbs are gone, and the page's scene stops where the print closed and goes: nothing new starts, and
    // nothing comes back from under the warm as it draws back (before, the evening, the carpet, the door's light and
    // the posts and ropes came back under it, then faded) ----
    a -= 0.25;
    // the scene's clock stops where its print closed: ring.js fades a closing cue linearly over 1.1 s (gK is that
    // fall, eased), so un-easing gK says how long ago it closed. (A cue at full has its k go 1, 1 - dt/1.1, 1, ...
    // frame to frame: under 0.04 of a fall is read as none. Before 1 s, gK may still be the cue coming up.)
    float kf = 0.5 - sin(asin(clamp(1.0 - 2.0 * gK, -1.0, 1.0)) / 3.0);
    a = min(a, max(1.0, a - 1.1 * max(0.0, 1.0 - kf - 0.04)));
    // the door's warm (below): where it has been by now (as it grows, before it draws back)
    vec2 Dp = uPrint.xy + vec2(-0.03 * uPrint.w, 0.6 * uPrint.z);
    float dist = length(css - Dp) / uSize.y, Rmax = length(uSize) / uSize.y * 1.08;
    float g = clamp((a - 2.57) / 0.36, 0.0, 1.0), flOn = smooth01(g * 2.5) * step(2.57, a);
    float R0 = mix(0.1, Rmax, pow(g, 2.2)), ew0 = 0.16 + 0.3 * (1.0 - g);
    float under = 1.0 - (1.0 - smoothstep(R0 - ew0, R0, dist)) * flOn;   // 1 where it has not been
    // the evening: as the clock's three flaps fall (0.04 - 0.63 s) the light goes down a little, a touch more
    // towards the page's edges
    float ev = smooth01((a - 0.04) / 0.6);
    vec3 tone = mix(vec3(1.0), vec3(0.955, 0.93, 0.925) * (1.0 - 0.05 * smoothstep(0.25, 1.0, vig)), ev);
    M *= mix(vec3(1.0), tone, under);
    // the carpet: out of the print's foot, towards you
    vec2 cp = q - uFoot.xy;
    float hwC = 0.7 * uFoot.z;
    float zb = floorAt(vec2(uSize.x * 0.5, uSize.y)).y - uFoot.y + 0.8;
    float ro = smooth01((a - 0.62) / 1.0), L = 0.03 + zb * ro;
    float soft = px * 1.3 + 0.004;
    float across = 1.0 - smoothstep(hwC - soft, hwC + soft, abs(cp.x));
    float inC = across * smoothstep(0.0, soft, cp.y) * (1.0 - smoothstep(L - soft, L + soft, cp.y)) * step(0.001, ro);
    float nap = 0.95 + 0.05 * vnoise(vec3(cp * vec2(60.0, 30.0), 0.0)) * (1.0 - smoothstep(0.004, 0.02, px));
    float bind = smoothstep(hwC - 0.07, hwC - 0.04, abs(cp.x));
    float door = exp(-cp.y / 1.6);
    vec3 rug = vec3(0.80, 0.40, 0.36) * nap * (1.0 - 0.16 * bind) * mix(vec3(1.0), tone, 0.75) * (1.0 + vec3(0.3, 0.2, 0.08) * door * ro);
    float lip = exp(-sq((cp.y - L + 0.035) / 0.03)) * (1.0 - step(0.999, ro));   // the roll's lit top
    rug *= 1.0 + 0.3 * lip;
    paint(M, F, room, rug, inC * under);
    float ahead = exp(-sq((cp.y - L - 0.05) / 0.05)) * across * step(0.001, ro) * (1.0 - step(0.999, ro));
    M *= 1.0 - 0.3 * ahead * under;   // and its shadow just ahead of it
    // the door's warm light on the paper either side of the carpet
    float spill = exp(-sq(cp.x / (hwC * 2.2))) * exp(-max(cp.y, 0.0) / 1.3) * smoothstep(-0.3, 0.1, cp.y) * ro;
    F *= 1.0 + vec3(0.2, 0.12, 0.03) * spill * (1.0 - inC) * under;
    // the doors swing in: the doorway's light pours out across the paper towards you, a fan from the print's foot
    // that widens as they open (the carpet in it too), its rays turning a little as the camera comes up the runner
    const vec3 WARM = vec3(0.976, 0.878, 0.73);   // the film's warm frame (the doorway's light, its veil #FFE2B8 at 1.7)
    float dO = smooth01((a - 2.40) / 0.41);
    if (dO > 0.0) {
      float wy = max(cp.y, 0.0);
      float hwD = hwC * (0.3 + 0.9 * dO) + wy * 0.36 * dO;
      float fan = (1.0 - smoothstep(hwD * 0.75, hwD * 1.08 + px, abs(cp.x))) * smoothstep(-0.06, 0.1, cp.y) * exp(-wy / (2.4 + 2.0 * dO));
      float ang = atan(cp.x, cp.y + 1.5);
      float rays = 0.72 + 0.28 * (0.5 + 0.5 * sin(ang * 34.0 + 0.6 * sin(ang * 9.0) + a * 1.2)) * (0.6 + 0.4 * vnoise(vec3(ang * 22.0, 0.0, a * 0.7)));
      float lit = fan * dO * rays * under;
      M = mix(M, vec3(1.0), lit * 0.7);
      F *= 1.0 + (WARM * 0.9 - vec3(0.12, 0.2, 0.3)) * lit;
    }
    // the rush: the warm floods out of the door over the whole page, full on the film's warm frame, where the film
    // ends; it stays while the print holds that frame, and draws back into the door as the print closes (the print's
    // picture fading back to its door at rest as it goes: Adrian, 5 Dec, the reset "as the video is being unhighlighted")
    float shut = 1.0 - smooth01(gK);
    float R = mix(R0, 0.02, shut), ew = ew0 + 0.3 * shut;
    float fl = (1.0 - smoothstep(R - ew, R, dist)) * flOn;
    if (fl > 0.0) {
      paint(M, F, room, WARM, fl * 0.93);
      F *= 1.0 + vec3(0.18, 0.12, 0.04) * fl * exp(-sq((dist - R + ew * 0.4) / (ew * 0.5)));   // a brighter rim as it goes
    }
    dark = max(dark, 0.2 * ev * under);   // (the print glows a little in the evening)
  } else if (id < 4.5) {
    // ---- favourites: the film's map unfolds out of the picture across the paper, panel by panel; its pins drop on
    // to it as they do in the film, and paper palms come up (props.js) ----
    vec2 m = q - uFoot.xy;
    float zBack = max(-2.3, 2.8 - uFoot.y);
    float oz = smooth01((a - 0.02) / 0.25);
    float inZ = smoothstep(zBack * oz - px, zBack * oz + px, m.y) * (1.0 - smoothstep(1.15 * oz - px, 1.15 * oz + px, m.y));
    float Pw = 0.9, ax = abs(m.x + 0.3), n = floor(ax / Pw), fx = ax / Pw - n;
    float tn = 0.18 + 0.1 * n, op = smooth01((a - tn) / 0.22);
    // on the left it stops at the fold before the copy (desktop), so the page's actions stay on bare paper
    float nL = floor((uFoot.x - 0.3 - uLeft) / Pw);
    float side = m.x + 0.3 < 0.0 ? step(n + 0.5, nL) : 1.0;   // the panels there are (none past that fold)
    float inX = step(fx, op) * step(n, 5.0) * step(0.001, oz) * side;
    float inM = inZ * inX;
    // the paper: cream, the panels tilted as they open, creases between them
    float shade = mix(0.82, 1.0, op) * (mod(n, 2.0) < 0.5 ? 1.0 : 0.96);
    float crease = exp(-sq(min(fx, 1.0 - fx) * Pw / 0.014)) * 0.1 + exp(-sq((m.y - 0.3) / 0.016)) * 0.06;
    vec3 paper = vec3(0.975, 0.962, 0.93) * shade * (1.0 - crease);
    // the sea (left), its shore lines
    float shore = m.x - max(-2.6, -0.3 - min(nL, 6.0) * Pw + 0.5) + 0.45 * sin(m.y * 1.4 + 0.6) + 0.15 * sin(m.y * 3.7);
    float sea = 1.0 - smoothstep(-px, px, shore);
    vec3 col = mix(paper, vec3(0.80, 0.93, 0.89) * shade, sea);
    float lw = max(0.008, px * 0.9), la = 0.008 / lw;
    float wav = sea * exp(-sq(abs(fract(shore * 4.0) - 0.5) * 0.25 / lw)) * la * smoothstep(-1.0, -0.2, shore);
    // streets: a loose grid, three main roads
    vec2 g = m * vec2(1.0, 1.0) + vec2(0.13 * sin(m.y * 0.9), 0.1 * sin(m.x * 0.7));
    vec2 gd = abs(fract(g / 0.34) - 0.5) * 0.34;
    float st = exp(-sq(min(gd.x, gd.y) / lw)) * la * (1.0 - sea);
    float r1 = abs(m.y - 0.55 * sin(m.x * 0.45 + 1.0) - 0.25);
    float r2 = abs(m.x - 1.4 - 0.5 * sin(m.y * 0.9));
    float r3 = abs(m.y + m.x * 0.35 - 1.6);
    float lw2 = max(0.02, px * 1.2);
    float road = exp(-sq(min(min(r1, r2), r3) / lw2)) * (0.02 / lw2) * (1.0 - sea);
    col = mix(col, vec3(0.13, 0.55, 0.52) * shade, clamp(st * 0.7 + road * 0.95 + wav * 0.6, 0.0, 1.0));
    paint(M, F, room, col, inM);
    // a soft shadow under the panels still lifting (only where there is a panel: none past the fold on the left)
    M *= 1.0 - 0.18 * inZ * step(n, 5.0) * side * (1.0 - op) * step(op, fx) * step(fx, op + 0.25) * step(0.001, op);
    F *= 1.0 + vec3(0.06, 0.05, 0.02) * smooth01(a / 0.6);   // the sunny shore
  } else if (id < 5.5) {
    // ---- friends: a warm evening light while the film's white city rises out of the paper round the print and the
    // friends walk off the page into the film (the city, the friends and the hand-off: friends.js) ----
    F *= 1.0 + vec3(0.04, 0.035, 0.02) * smooth01(a / 0.5);
  } else if (id < 6.5) {
    // ---- ticket: the room stays the page's warm peach (Adrian, 5 Dec, on the old show of beams and a crowd: "pls
    // completely remake this"). S16's calendar, the ticket's flight into the picture, the card, the padlock, the
    // click's teal ripple and the gate's flash on close are the film's own things: props.js (ticket.js) ----
    F *= 1.0 + vec3(0.03, 0.025, 0.015) * smooth01(a / 0.6);
  } else {
    // ---- points: the film's coins fall past at every depth (props.js); the room takes a jeweller's light ----
    float on = smooth01(a / 0.5);
    float key = exp(-length((uv - vec2(0.12, -0.1)) * vec2(uSize.x / uSize.y, 1.0)) / 0.9);
    M *= mix(vec3(1.0), vec3(0.95, 0.91, 0.9) * (1.0 - 0.14 * smoothstep(0.3, 1.1, vig)), on);
    float glow = exp(-length(vec2(s, f)) / 1.6);
    F *= 1.0 + (vec3(0.12, 0.08, 0.05) * key + vec3(0.08, 0.05, 0.02) * glow) * on;
    dark = max(dark, 0.2 * on);
  }
}

float edge(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; return dot(p - a, normalize(vec2(e.y, -e.x) + 1e-6)); }

void main() {
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  vec2 uv = css / uSize;
  vec3 fq = floorAt(css);
  float px = length(floorAt(css + vec2(0.0, 1.0)).xy - fq.xy);   // one css pixel on the paper here
  vec3 M = vec3(1.0), F = vec3(1.0);
  float dark = 0.0;
  if (uCueA.y > 0.001) {
    vec3 m = vec3(1.0), l = vec3(1.0); float dk = 0.0;
    gK = uCueA.y; cue(uCueA.x, uCueA.z, css, uv, fq, px, uRoomA, m, l, dk);
    M *= mix(vec3(1.0), m, uCueA.y); F *= mix(vec3(1.0), l, uCueA.y); dark = max(dark, dk * uCueA.y);
  }
  if (uCueB.y > 0.001) {
    vec3 m = vec3(1.0), l = vec3(1.0); float dk = 0.0;
    gK = uCueB.y; cue(uCueB.x, uCueB.z, css, uv, fq, px, uRoomB, m, l, dk);
    M *= mix(vec3(1.0), m, uCueB.y); F *= mix(vec3(1.0), l, uCueB.y); dark = max(dark, dk * uCueB.y);
  }
  // the open print is the screen: untouched by the cue, and in a dark room it glows
  if (uQK > 0.001) {
    float sd = max(max(edge(css, uQ0, uQ1), edge(css, uQ1, uQ2)), max(edge(css, uQ2, uQ3), edge(css, uQ3, uQ0)));
    float inside = (1.0 - smoothstep(-1.5, 1.0, sd)) * uQK * (1.0 - gSolid);
    M = mix(M, vec3(1.0), inside); F = mix(F, vec3(1.0), inside);
    float glow = exp(-max(sd, 0.0) / (uSize.y * 0.085)) * (1.0 - inside) * uQK;
    vec3 fc = uFilm / max(max(uFilm.r, max(uFilm.g, uFilm.b)), 0.2);
    M = mix(M, vec3(1.0), glow * dark * 0.7);
    F *= 1.0 + mix(vec3(0.16), fc * 0.2, 0.6) * glow * dark;
  }
  float dz = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  vec3 o = uMode < 0.5 ? M : 1.0 - 1.0 / F;   // colour dodge: the page / (1 - o) = the page times F
  float mag = uMode < 0.5 ? 1.0 - min(M.r, min(M.g, M.b)) : max(o.r, max(o.g, o.b));
  o += dz * step(0.004, mag);
  gl_FragColor = vec4(clamp(o, 0.0, 1.0), 1.0);
}`;

function layer(hero, mode) {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage-light ' + (mode ? 'is-light' : 'is-shade');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power', preserveDrawingBuffer: EDGES });
  if (!gl) return null;
  if (EDGES) canvas.dataset.edge = 'gl';
  // (11 Dec, the speed pass) the program links off the main thread (KHR_parallel_shader_compile, js/settle.js); the
  // layers stay hidden and undrawn until both are linked (their first cue is seconds after this, once a film opens)
  const U = {}, L = { canvas, gl, U, ready: false, failed: false, done: null };
  L.done = compile(gl, VS, FS, { aP: 0 }).then((prog) => {
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uScale', 'uSize', 'uInvVP', 'uTime', 'uMode', 'uCueA', 'uCueB', 'uFoot', 'uAxes', 'uQ0', 'uQ1', 'uQ2', 'uQ3', 'uQK', 'uFilm',
      'uRoomA', 'uRoomB', 'uHead', 'uPrint', 'uLeft', 'uKeyA', 'uKeyB', 'uKeyK', 'uCloudSh'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1f(U.uMode, mode);
    L.ready = true;
  }, (e) => { console.warn('stage light', e); L.failed = true; });
  hero.appendChild(canvas);
  return L;
}

export const CUE = { flight: 0, stay: 1, table: 2, venues: 3, favourites: 4, friends: 5, ticket: 6, points: 7 };
const NO_STAY = { key: [0, 0, 0, 0, 0, 0, 0, 0], kk: [0, 1], cloud: [0, 0, 1, 0] };   // stay: no shadows

export function createStageLight(hero) {
  const shade = layer(hero, 0);
  if (!shade) return null;
  const light = layer(hero, 1);
  if (!light) { shade.canvas.remove(); return null; }
  const layers = [shade, light];
  // (8 Dec) A new size clears both layers, and the shade cleared is black multiplied over the hero: the last frame is
  // drawn again at once, before this frame is painted, as the room light's paper is (roomlight.js)
  let w = 0, h = 0, scale = 1, cw = 1, ch = 1, shown = false, prev = null, api = null;
  const resize = () => {
    cw = hero.clientWidth; ch = hero.clientHeight;
    const k = Math.min((window.devicePixelRatio || 1) * 0.5, cw < 760 ? 0.9 : 0.75);   // it is all soft: at most 3/4 of a css pixel
    const nw = Math.max(1, Math.round(cw * k)), nh = Math.max(1, Math.round(ch * k));
    const grew = nw !== w || nh !== h;
    if (grew) { w = nw; h = nh; layers.forEach((L) => { L.canvas.width = w; L.canvas.height = h; }); }
    scale = w / Math.max(1, cw);
    if (grew && shown && prev && api) api.render(prev);
  };
  new ResizeObserver(resize).observe(hero);
  resize();
  const show = (on) => { if (on === shown) return; shown = on; layers.forEach((L) => { L.canvas.style.visibility = on ? 'visible' : 'hidden'; }); };
  show(false);
  // (both linked: the cue that asked meanwhile is drawn; one failed: the layers stay hidden, as with no stage light)
  Promise.all(layers.map((L) => L.done)).then(() => { if (layers.some((L) => L.failed)) layers.forEach((L) => L.canvas.remove()); else if (prev && api) api.render(prev); });
  return api = {
    // s: { time, invVP, a: [id, k, age], b: [id, k, age], roomA: [3], roomB: [3], foot, axes, quad: [8], qk, film: [3], head: [3], print: [4], left, fade,
    //      stay: { key: [8] css quad, kk: [strength, softness], cloud: [x, z, r, strength] } (stay.js) }
    render(s) {
      const on = (s.a[1] > 0.001 || s.b[1] > 0.001) && s.fade > 0.001;
      prev = s;
      if (!shade.ready || !light.ready) { show(false); return; }   // (still linking, or failed)
      show(on);
      if (!on) return;
      const op = s.fade.toFixed(3);
      for (const L of layers) {
        const { gl, U } = L;
        if (L.canvas.style.opacity !== op) L.canvas.style.opacity = op;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uScale, scale); gl.uniform2f(U.uSize, cw, ch);
        gl.uniformMatrix4fv(U.uInvVP, false, s.invVP);
        gl.uniform1f(U.uTime, s.time);
        gl.uniform4f(U.uCueA, s.a[0], s.a[1], s.a[2], 0); gl.uniform4f(U.uCueB, s.b[0], s.b[1], s.b[2], 0);
        gl.uniform4fv(U.uFoot, s.foot); gl.uniform4fv(U.uAxes, s.axes);
        gl.uniform2f(U.uQ0, s.quad[0], s.quad[1]); gl.uniform2f(U.uQ1, s.quad[2], s.quad[3]);
        gl.uniform2f(U.uQ2, s.quad[4], s.quad[5]); gl.uniform2f(U.uQ3, s.quad[6], s.quad[7]);
        gl.uniform1f(U.uQK, s.qk); gl.uniform3fv(U.uFilm, s.film);
        gl.uniform3fv(U.uRoomA, s.roomA); gl.uniform3fv(U.uRoomB, s.roomB);
        gl.uniform3fv(U.uHead, s.head); gl.uniform4fv(U.uPrint, s.print); gl.uniform1f(U.uLeft, s.left);
        const st = s.stay || NO_STAY;
        gl.uniform4f(U.uKeyA, st.key[0], st.key[1], st.key[2], st.key[3]); gl.uniform4f(U.uKeyB, st.key[4], st.key[5], st.key[6], st.key[7]);
        gl.uniform2f(U.uKeyK, st.kk[0], st.kk[1]); gl.uniform4fv(U.uCloudSh, st.cloud);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        L.canvas.vzDrawn = (L.canvas.vzDrawn | 0) + 1;
      }
    },
  };
}
