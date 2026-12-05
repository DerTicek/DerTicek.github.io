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
//   table       a sunny lunch: balloons drift up out of the picture (props.js), their stripes throwing teal light;
//               when the glasses meet, the rosé's light rings out from them
//   venues      (on the film's own clock) 19:00 to 19:30: each turn of the clock drops the light a step; at 19:30 the
//               red carpet rolls out of the picture towards you, brass posts come up along it, their ropes swinging
//               on (props.js), and the flashbulbs go; the ropes open with the film's, the doors' light pours out
//               across the page, and as the camera rushes in the door's warm floods the whole page; it stays while
//               the print holds the film's warm last frame and draws back into the door as the print closes
//   favourites  the film's map unfolds out of the picture across the paper; its pins drop on to it and paper palms
//               come up (props.js)
//   friends     a warm evening light; the film's white city rises out of the paper round the print and the friends
//               walk out of its streets and hop up into the picture, where the film carries on with them (friends.js)
//   ticket      the scanner's line runs down the page as the ticket comes up; then the house lights dip, three soft
//               beams sweep the haze from behind the print (the stage), a crowd in front of it holds phones up
//               (props.js) and a follow spot finds the headline
//   points      the film's own coins fall past at every depth, tumbling, the near ones out of focus (props.js)
// The open print is the one thing the cue never touches: it is the screen, and in a dark room it glows.
//
// Two full-hero canvases over the page, each a small WebGL context rendering the same shader: the shade (multiply,
// <= 1) and the light (colour dodge: the page's colour times >= 1, so a lit patch of paper brightens and type in it
// stays type). Between them they can also paint any colour on the page (paint(): the page's colour is known, the
// film's room), which is how the carpet and the map are drawn (the friends' city is drawn crisp by friends.js).
// Rendered at most 3/4 of a css pixel, only while a cue is on.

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
    // the plane: comes in from the left as it flies into the picture
    float e = clamp((a - 0.05) / 2.3, 0.0, 1.0);
    e = e * e * (3.0 - 2.0 * e) * 0.3 + e * 0.7;
    vec2 hd = normalize(vec2(1.0, -0.32)), pr = vec2(-hd.y, hd.x);
    vec2 P = vec2(-13.0, uFoot.y - 1.2) + hd * (32.0 * e);
    vec2 lp = vec2(dot(q - P, hd), dot(q - P, pr)) / 1.9;
    float sh = planeSh(lp, 0.07 + px * 0.9) * band(a, 0.05, 2.5, 0.05);
    M *= mix(vec3(1.0), vec3(0.62, 0.69, 0.78), sh * 0.5);
    // and as it flies off the picture and across the page (the website's cut, 2.3 s on), its shadow races off to the
    // right ahead of it, growing and softening as the plane comes nearer and climbs
    float e2 = clamp((a - 2.3) / 1.1, 0.0, 1.0); e2 = e2 * e2;
    vec2 hd2 = normalize(vec2(1.0, 0.1)), pr2 = vec2(-hd2.y, hd2.x);
    vec2 P2 = vec2(uFoot.x + 0.9 + 17.0 * e2, uFoot.y - 0.7 + 1.6 * e2);
    vec2 lp2 = vec2(dot(q - P2, hd2), dot(q - P2, pr2)) / (1.9 + 1.2 * e2);
    float sh2 = planeSh(lp2, 0.08 + 0.12 * e2 + px * 0.9) * band(a, 2.32, 3.4, 0.08);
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
    // ---- table: a sunny lunch. Balloons drift up out of the picture (props.js) and the sun through their stripes
    // throws teal light on the page; when the glasses meet, the rosé's light rings out from them ----
    float on = smooth01(a / 0.6);
    F *= 1.0 + vec3(0.06, 0.045, 0.015) * on;
    float tc = a - 1.32;
    if (tc > 0.0 && uQK > 0.01) {
      // the clink: a soft rosé glow rings out from the glasses, a few glints on it
      vec2 C = uPrint.xy + vec2(-0.04 * uPrint.w, uPrint.z * 0.24);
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
    // turns: each flap that falls drops the light a step, its shadow falling down the page; at 19:30 the red carpet
    // rolls out of the picture towards you and brass posts come up along it, their ropes swinging on (props.js);
    // flashbulbs while it waits. "In real time": the clasp lifts (2.13), the page's ropes swing open with the film's,
    // the doors open (2.40) and their warm light pours out across the paper towards you; the camera rushes in (2.57)
    // and the warm floods out of the door over the whole page, full on the film's warm frame (2.93); under it all
    // goes back to rest, and it draws back into the door as the film clears on to its rest (2.97). These are the
    // film's own times: the cut first holds its first frame 0.25 s while the print fades in (the rope resting out past
    // the picture's edge, tools/venues_web/assemble.py) ----
    a -= 0.25;
    float lv = 0.0, flap = 0.0;
    for (int k = 0; k < 3; k++) {
      float T = k == 0 ? 0.04 : (k == 1 ? 0.28 : 0.5);   // each flap starts to fall (it lands 0.13 s later)
      float yf = (a - T) / 0.22 * 1.25 - 0.12;
      lv += 1.0 - smoothstep(yf - 0.05, yf + 0.01, uv.y);
      flap += exp(-sq((uv.y - yf - 0.05) / 0.06)) * band(a - T, 0.0, 0.3, 0.02);
    }
    vec3 eve = vec3(0.70, 0.60, 0.66) * (1.0 - 0.28 * smoothstep(0.25, 1.0, vig));
    vec3 c1 = vec3(0.97, 0.94, 0.90), c2 = vec3(0.87, 0.79, 0.75);
    vec3 tone = lv < 1.0 ? mix(vec3(1.0), c1, lv) : (lv < 2.0 ? mix(c1, c2, lv - 1.0) : mix(c2, eve, lv - 2.0));
    M *= tone * (1.0 - 0.2 * clamp(flap, 0.0, 1.0));
    F *= 1.0 + vec3(0.07, 0.04, 0.0) * smoothstep(0.0, 1.0, lv) * (1.0 - smoothstep(2.0, 3.0, lv));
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
    paint(M, F, room, rug, inC);
    float ahead = exp(-sq((cp.y - L - 0.05) / 0.05)) * across * step(0.001, ro) * (1.0 - step(0.999, ro));
    M *= 1.0 - 0.3 * ahead;   // and its shadow just ahead of it
    // the door's warm light on the paper either side of the carpet
    float spill = exp(-sq(cp.x / (hwC * 2.2))) * exp(-max(cp.y, 0.0) / 1.3) * smoothstep(-0.3, 0.1, cp.y) * ro;
    F *= 1.0 + vec3(0.2, 0.12, 0.03) * spill * (1.0 - inC);
    // the flashbulbs while it waits: the photographers along the rope
    for (int k = 0; k < 6; k++) {
      float T = k == 0 ? 0.95 : k == 1 ? 1.18 : k == 2 ? 1.36 : k == 3 ? 1.6 : k == 4 ? 1.78 : 1.96;
      float t = a - T;
      if (t < 0.0 || t > 0.7) continue;
      float sd = mod(float(k), 2.0) * 2.0 - 1.0;
      vec2 P = vec2(uPrint.x + sd * mix(0.22, 0.4, h1(float(k) * 3.7)) * uSize.x, mix(0.7, 1.02, h1(float(k) * 5.1 + 2.0)) * uSize.y);
      float e = smoothstep(0.0, 0.016, t) * exp(-t / 0.08);
      float dd = length(css - P) / uSize.y;
      float lit = e * (0.16 + 0.84 * exp(-dd / 0.3));
      F *= 1.0 + vec3(0.55, 0.6, 0.68) * lit + vec3(0.9, 0.95, 1.0) * star(css - P, uSize.y * 0.16) * e;
      M = mix(M, vec3(1.0), clamp(lit, 0.0, 1.0) * 0.85);
    }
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
      float lit = fan * dO * rays;
      M = mix(M, vec3(1.0), lit * 0.7);
      F *= 1.0 + (WARM * 0.9 - vec3(0.12, 0.2, 0.3)) * lit;
    }
    // the rush: the warm floods out of the door over the whole page, full on the film's warm frame, where the film
    // ends; it stays while the print holds that frame, and draws back into the door as the print closes (the print's
    // picture fading back to its door at rest as it goes: Adrian, 5 Dec, the reset "as the video is being unhighlighted")
    vec2 Dp = uPrint.xy + vec2(-0.03 * uPrint.w, 0.6 * uPrint.z);
    float dist = length(css - Dp) / uSize.y, Rmax = length(uSize) / uSize.y * 1.08;
    float g = clamp((a - 2.57) / 0.36, 0.0, 1.0), shut = 1.0 - smooth01(gK);
    float R = mix(mix(0.1, Rmax, pow(g, 2.2)), 0.02, shut), ew = 0.16 + 0.3 * (1.0 - g) + 0.3 * shut;
    float fl = (1.0 - smoothstep(R - ew, R, dist)) * smooth01(g * 2.5) * step(2.57, a);
    if (fl > 0.0) {
      paint(M, F, room, WARM, fl * 0.93);
      F *= 1.0 + vec3(0.18, 0.12, 0.04) * fl * exp(-sq((dist - R + ew * 0.4) / (ew * 0.5)));   // a brighter rim as it goes
    }
    dark = max(dark, smoothstep(1.5, 3.0, lv) * 0.8) * (1.0 - fl);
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
    // ---- ticket: the scanner reads the ticket as it comes up out of the phone (its line runs down the page); then
    // the house goes down and the show starts: moving heads through the haze, pumping on the beat, a crowd in front
    // with their phones up, and a follow spot finds the headline ----
    float ts = (a - 0.12) / 0.8;
    if (ts > -0.1 && ts < 1.2) {
      float ys = mix(-0.04, 1.04, ts) * uSize.y, dy = css.y - ys;
      float line = exp(-dy * dy / (uSize.y * uSize.y * 0.000008));
      float glow = exp(-abs(dy) / (uSize.y * 0.025));
      float k = band(ts, 0.0, 1.0, 0.03);
      F *= 1.0 + vec3(0.2, 0.62, 0.5) * (line * 0.8 + glow * 0.16) * k;
      M = mix(M, vec3(1.0), line * k * 0.6);
    }
    float ok = a - 0.98;
    F *= 1.0 + vec3(0.04, 0.14, 0.1) * (ok > 0.0 ? exp(-ok / 0.25) * smoothstep(0.0, 0.05, ok) : 0.0);
    // the house lights dip (a little: it stays the page), the haze takes three soft beams from behind the stage
    float low = smooth01((a - 1.05) / 0.7);
    vec3 house = mix(vec3(0.80, 0.76, 0.85), vec3(0.88, 0.85, 0.89), uv.y) * (1.0 - 0.1 * smoothstep(0.3, 1.0, vig));
    M *= mix(vec3(1.0), house, low);
    float show = smooth01((a - 1.3) / 0.7);
    float bt = max(a - 1.3, 0.0) / 0.5;
    float pump = 0.82 + 0.18 * exp(-fract(bt) * 3.5);
    float smoke = 0.6 + 0.4 * fbm(vec3(css / (uSize.y * 0.25) + vec2(uTime * 0.05, -uTime * 0.08), uTime * 0.12));
    vec3 beams = vec3(0.0);
    vec2 stage = vec2(uPrint.x, uPrint.y + uPrint.z * 0.5);
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec3 col = k == 0 ? vec3(0.1, 0.6, 0.55) : k == 1 ? vec3(0.72, 0.36, 0.5) : vec3(0.42, 0.34, 0.68);
      vec2 src = vec2(stage.x + (fk - 1.0) * uPrint.w * 0.9, -0.04 * uSize.y);
      float ang = 0.3 * sin(a * (0.55 + 0.1 * fk) + fk * 2.1) + (fk - 1.0) * 0.22;
      vec2 dir = vec2(sin(ang), cos(ang)), v = css - src;
      float al = dot(v, dir), ac = abs(v.x * dir.y - v.y * dir.x);
      float hw = al * 0.055;
      float cone = (1.0 - smoothstep(hw * 0.35, hw * 1.2, ac)) * smoothstep(0.0, uSize.y * 0.05, al);
      beams += col * cone * exp(-al / (uSize.y * 1.1)) * smoke;
    }
    F *= 1.0 + beams * 0.38 * show * pump;
    // a follow spot finds the headline
    float fs = smooth01((a - 2.3) / 0.6);
    float dh = length(q - uHead.xy) / uHead.z;
    float pool = (1.0 - smoothstep(0.75, 1.15, dh)) * fs;
    M = mix(M, vec3(1.0), pool * 0.7);
    F *= 1.0 + vec3(0.08, 0.07, 0.05) * pool;
    // (the crowd in front of the stage is props.js: crisp, at the screen's resolution)
    dark = max(dark, low * 0.4);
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
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(prog, 0, 'aP'); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['uRes', 'uScale', 'uSize', 'uInvVP', 'uTime', 'uMode', 'uCueA', 'uCueB', 'uFoot', 'uAxes', 'uQ0', 'uQ1', 'uQ2', 'uQ3', 'uQK', 'uFilm',
    'uRoomA', 'uRoomB', 'uHead', 'uPrint', 'uLeft', 'uKeyA', 'uKeyB', 'uKeyK', 'uCloudSh'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1f(U.uMode, mode);
  hero.appendChild(canvas);
  return { canvas, gl, U };
}

export const CUE = { flight: 0, stay: 1, table: 2, venues: 3, favourites: 4, friends: 5, ticket: 6, points: 7 };
const NO_STAY = { key: [0, 0, 0, 0, 0, 0, 0, 0], kk: [0, 1], cloud: [0, 0, 1, 0] };   // stay: no shadows

export function createStageLight(hero) {
  const shade = layer(hero, 0);
  if (!shade) return null;
  const light = layer(hero, 1);
  if (!light) { shade.canvas.remove(); return null; }
  const layers = [shade, light];
  let w = 0, h = 0, scale = 1, cw = 1, ch = 1, shown = false;
  const resize = () => {
    cw = hero.clientWidth; ch = hero.clientHeight;
    const k = Math.min((window.devicePixelRatio || 1) * 0.5, cw < 760 ? 0.9 : 0.75);   // it is all soft: at most 3/4 of a css pixel
    const nw = Math.max(1, Math.round(cw * k)), nh = Math.max(1, Math.round(ch * k));
    if (nw !== w || nh !== h) { w = nw; h = nh; layers.forEach((L) => { L.canvas.width = w; L.canvas.height = h; }); }
    scale = w / Math.max(1, cw);
  };
  new ResizeObserver(resize).observe(hero);
  resize();
  const show = (on) => { if (on === shown) return; shown = on; layers.forEach((L) => { L.canvas.style.visibility = on ? 'visible' : 'hidden'; }); };
  show(false);
  return {
    // s: { time, invVP, a: [id, k, age], b: [id, k, age], roomA: [3], roomB: [3], foot, axes, quad: [8], qk, film: [3], head: [3], print: [4], left, fade,
    //      stay: { key: [8] css quad, kk: [strength, softness], cloud: [x, z, r, strength] } (stay.js) }
    render(s) {
      const on = (s.a[1] > 0.001 || s.b[1] > 0.001) && s.fade > 0.001;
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
      }
    },
  };
}
