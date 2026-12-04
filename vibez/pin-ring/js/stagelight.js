// VIBEZ · Paper Studio · the stage light: every film re-lights the whole studio, the type included.
//
// The room's light (roomlight.js) gives the paper each film's colour. This is the next layer: each film brings its own
// lighting cue into the studio, the way a set is re-lit for every scene, and it falls on everything in the hero (the
// paper, the prints, the pin, the headline, the buttons, the nav), timed to what happens in the film:
//   flight      morning sky: cloud shadows drift over the paper, and the plane's shadow sweeps across the page as
//               the plane flies into the picture
//   stay        morning sun through the window up to the left: the curtains open, a four-paned patch of sun lies
//               across the paper, a sheer curtain stirring in it
//   table       candlelight: the room goes low and warm, the candle flickers, rosé caustics play on the cloth in
//               front of the print
//   venues      the evening: the lights go down as the clock turns to 19:30 and the door's light unrolls along the
//               paper towards you
//   favourites  the sea: light off the water plays across everything
//   friends     dusk in the city: two cars pass outside and their headlights sweep through the blinds
//   ticket      the show: the house goes dark, three spotlights hunt across the paper and find the print
//   points      the coins: coins tumble down past the light, glinting, and a ring of gold runs out from the print
// The open print is the one thing the cue never touches: it is the screen, and in a dark room it glows.
//
// Two full-hero canvases over the page, each a small WebGL context rendering the same shader: the shade (multiply,
// <= 1) and the light (colour dodge: the page's colour times >= 1, so a lit patch of paper brightens and type in it
// stays type). Rendered at most 3/4 of a css pixel (it is all soft), only while a cue is on.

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
uniform vec4 uSpot0, uSpot1, uSpot2;                           // ticket: pools on the paper (x z radius strength)
uniform vec2 uSpotS0, uSpotS1, uSpotS2;                        // and where they are on screen (css px)

float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.07 + 5.3) + 0.2 * vnoise(p * 4.13 + 1.7); }
vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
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

// a soft star of light (a glint)
float star(vec2 d, float r) {
  float l = length(d);
  float core = exp(-l * l / (r * r * 0.08));
  float rays = exp(-abs(d.x) / (r * 0.05)) * exp(-abs(d.y) / r) + exp(-abs(d.y) / (r * 0.05)) * exp(-abs(d.x) / r);
  return core + rays * 0.6;
}

// one cue: the shade it casts (M, multiply) and the light it adds (F, >= 1)
void cue(float id, float a, vec2 css, vec2 uv, vec3 fq, float px, vec2 sl, inout vec3 M, inout vec3 F, inout float dark) {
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
  } else if (id < 1.5) {
    // ---- stay: the morning sun through the window, the curtains drawing open ----
    M *= vec3(0.93, 0.955, 0.965);
    vec2 dl = vec2(0.823, -0.568), pl = vec2(0.568, 0.823);
    vec2 r = q - vec2(uFoot.x - 2.1, uFoot.y - 2.3);
    float al = dot(r, dl), ac = dot(r, pl) + 0.42 * al;
    float soft = 0.05 + 0.035 * max(al + 3.0, 0.0) + px;
    float open = smooth01((a - 0.1) / 1.25);
    float patch = band(al, -3.4, 3.4, soft) * band(ac, -1.6, 1.6, soft);
    float cur = 1.0 - smoothstep(open * 1.75 - 0.3, open * 1.75 + 0.3, abs(ac));   // drawn from the middle out
    float bars = (1.0 - exp(-pow(ac / (0.055 + soft * 0.6), 2.0))) * (1.0 - exp(-pow((al + 0.2) / (0.07 + soft * 0.6), 2.0)));
    float sheer = 0.8 + 0.2 * sin(ac * 6.5 + 1.4 * sin(uTime * 0.8 + al * 0.7));
    float lit = patch * cur * bars * sheer;
    M = mix(M, vec3(1.0), lit);
    F *= 1.0 + vec3(0.22, 0.15, 0.05) * lit;
    // dust in the sunbeam
    vec2 g = css / 46.0; vec2 gi = floor(g);
    vec2 o = h22(gi); vec2 dp = (fract(g) - 0.5 - (o - 0.5) * 0.7) * 46.0;
    dp += vec2(sin(uTime * 0.4 + o.x * 6.0), cos(uTime * 0.33 + o.y * 6.0)) * 9.0;
    float mote = exp(-dot(dp, dp) / 3.0) * step(0.72, o.x) * (0.5 + 0.5 * sin(uTime * 1.7 + o.y * 9.0));
    F *= 1.0 + vec3(0.35, 0.3, 0.2) * mote * lit;
  } else if (id < 2.5) {
    // ---- table: candlelight and rosé ----
    float low = smooth01(a / 0.9);
    vec3 dimC = vec3(0.82, 0.68, 0.62) * (1.0 - 0.24 * smoothstep(0.25, 1.0, vig));
    float pool = exp(-dot(vec2(s * 0.75, f + 0.4), vec2(s * 0.75, f + 0.4)) / 5.5);
    float flick = 0.9 + 0.06 * vnoise(vec3(uTime * 7.0, 0.0, 0.0)) + 0.04 * vnoise(vec3(uTime * 13.0, 2.0, 0.0));
    M *= mix(vec3(1.0), mix(dimC, vec3(1.0), pool * flick), low);
    F *= 1.0 + vec3(0.16, 0.08, 0.02) * pool * flick * low;
    // the glasses arrive, then the rosé's light plays on the cloth
    float wine = smooth01((a - 0.35) / 0.9);
    float reg = exp(-pow(s / 1.35, 2.0)) * exp(-pow((f + 0.5) / 1.1, 2.0));
    float c = caustic(vec2(s, f) * 3.4, uTime * 1.3, px / sc * 3.4);
    F *= 1.0 + vec3(0.42, 0.14, 0.16) * c * reg * wine;
    M = mix(M, vec3(1.0), c * reg * wine * 0.6);
    dark = max(dark, 0.6 * low);
  } else if (id < 3.5) {
    // ---- venues: the evening. The lights go down with the clock; the door's light runs out across the paper ----
    float low = smooth01((a - 0.05) / 1.1);
    vec3 eve = vec3(0.70, 0.61, 0.64) * (1.0 - 0.26 * smoothstep(0.25, 1.0, vig));
    vec2 dd = normalize(vec2(-1.0, -0.42)), dp = vec2(-dd.y, dd.x);
    vec2 rr = rel + vec2(0.0, 0.25);
    float al = dot(rr, dd), ac = dot(rr, dp);
    float L = 8.5 * smooth01((a - 0.25) / 1.15);
    float aa = max(al, 0.0);
    float w = 0.2 + 0.24 * aa;
    float soft = 0.06 + 0.1 * aa + px / sc;
    float side = 1.0 - smoothstep(w - soft, w + soft, abs(ac));
    float endA = L - (w - sqrt(max(w * w - ac * ac, 0.0))) * 1.6;
    float spill = side * (1.0 - smoothstep(endA - soft * 2.0, endA + soft * 2.0, al)) * smoothstep(-0.1, 0.25, al) * step(0.01, L);
    spill *= 1.0 - 0.55 * clamp(al / 8.5, 0.0, 1.0);
    float carpet = exp(-pow(ac / (0.05 + 0.05 * aa), 2.0));
    float glow = exp(-length(vec2(s, f)) / 1.3);
    M *= mix(vec3(1.0), mix(eve, vec3(1.0), clamp(spill + glow * 0.55, 0.0, 1.0)), low);
    F *= 1.0 + (vec3(0.34, 0.23, 0.08) * spill * smoothstep(0.0, 1.6, al) + vec3(0.08, -0.02, -0.02) * carpet * spill + vec3(0.08, 0.05, 0.02) * glow) * low;
    dark = max(dark, low);
  } else if (id < 4.5) {
    // ---- favourites: light off the sea plays across everything ----
    float on = smooth01(a / 0.8) * (1.0 - 0.35 * smooth01((a - 2.5) / 2.5));   // (its film is the longest: it settles)
    float c = caustic(q * 0.85 + vec2(uTime * 0.05, 0.0), uTime * 0.55, px * 0.85) * (0.3 + 0.7 * far);
    float c2 = caustic(css / 210.0 + 4.0, uTime * 0.5, 1.0 / 210.0) * (1.0 - far) * 0.6;   // up the page, where the paper is too far
    float cc = max(c, c2);
    M *= mix(vec3(1.0), mix(vec3(0.91, 0.96, 0.955), vec3(1.0), cc), on);
    F *= 1.0 + vec3(0.03, 0.095, 0.08) * cc * on;
  } else if (id < 5.5) {
    // ---- friends: dusk in the city; headlights sweep through the blinds as cars pass ----
    float low = smooth01(a / 1.0);
    vec3 dusk = mix(vec3(0.80, 0.85, 0.88), vec3(0.70, 0.77, 0.84), smoothstep(0.9, 0.0, uv.y));
    dusk *= 1.0 - 0.2 * smoothstep(0.3, 1.0, vig);
    M *= mix(vec3(1.0), dusk, low);
    float sweep = 0.0;
    for (int k = 0; k < 2; k++) {
      float t0 = k == 0 ? 0.55 : 2.55, dir = k == 0 ? 1.0 : -1.0, amp = k == 0 ? 1.0 : 0.75;
      float e = clamp((a - t0) / 1.7, 0.0, 1.0);
      float xc = dir > 0.0 ? mix(-0.5, 1.5, e) : mix(1.5, -0.5, e);
      float u = (uv.x - xc) * (uSize.x / uSize.y) + (uv.y - 0.5) * 0.55 * dir;
      sweep += exp(-u * u / 0.11) * amp * band(e, 0.0, 1.0, 0.02) * (1.0 - 0.6 * abs(e - 0.5));
    }
    float per = uSize.y / 22.0;
    float slats = 0.25 + 0.75 * smoothstep(0.2, 0.8, 0.5 + 0.5 * sin((css.y + css.x * 0.18) / per * 6.2831));
    float lit = clamp(sweep, 0.0, 1.0) * slats;
    M = mix(M, vec3(1.0), lit * low);
    F *= 1.0 + vec3(0.2, 0.17, 0.11) * lit * low;
    dark = max(dark, 0.75 * low);
  } else if (id < 6.5) {
    // ---- ticket: the show. The house goes dark; spotlights hunt across the paper and find the print ----
    float low = smooth01(a / 0.8);
    vec3 house = mix(vec3(0.58, 0.47, 0.60), vec3(0.64, 0.52, 0.56), uv.y) * (1.0 - 0.32 * smoothstep(0.25, 1.0, vig));
    float pools = 0.0; vec3 pc = vec3(0.0);
    vec3 cols[3]; cols[0] = vec3(0.09, 0.06, 0.02); cols[1] = vec3(0.10, 0.03, 0.03); cols[2] = vec3(0.07, 0.06, 0.06);
    vec4 sp[3]; sp[0] = uSpot0; sp[1] = uSpot1; sp[2] = uSpot2;
    vec2 ss[3]; ss[0] = uSpotS0; ss[1] = uSpotS1; ss[2] = uSpotS2;
    float haze = 0.0;
    for (int k = 0; k < 3; k++) {
      float d = length(q - sp[k].xy) / sp[k].z;
      float soft = 0.16 + px / sp[k].z;
      float p = ((1.0 - smoothstep(1.0 - soft, 1.0 + soft, d)) * (0.8 + 0.2 * exp(-d * d * 2.0)) + 0.25 * exp(-max(d - 1.0, 0.0) * 3.0)) * sp[k].w;
      pools = max(pools, p) + 0.15 * min(pools, p); pc = max(pc, cols[k] * p);
      // its beam in the haze, from the rig above the page
      vec2 src = vec2(mix(uSize.x * 0.5, ss[k].x, 0.55) + (float(k) - 1.0) * uSize.x * 0.18, -uSize.y * 0.35);
      vec2 ab = ss[k] - src, ap = css - src;
      float t = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0);
      float wd = mix(uSize.y * 0.012, uSize.y * 0.11, t);
      float dd = length(ap - ab * t);
      haze += exp(-dd * dd / (wd * wd)) * t * sp[k].w;
    }
    pools = clamp(pools, 0.0, 1.0);
    float smoke = 0.6 + 0.4 * fbm(vec3(css / 160.0 + vec2(uTime * 0.05, -uTime * 0.08), uTime * 0.1));
    haze = min(haze, 1.1);
    M *= mix(vec3(1.0), mix(house, vec3(1.0), clamp(pools * 0.95 + haze * 0.2, 0.0, 1.0)), low);
    F *= 1.0 + (pc + vec3(0.13, 0.11, 0.10) * haze * smoke) * low;
    dark = max(dark, low);
  } else {
    // ---- points: the coins. They tumble down past the light, glinting; a ring of gold runs out from the print ----
    float on = smooth01(a / 0.6);
    M *= mix(vec3(1.0), vec3(0.93, 0.88, 0.86) * (1.0 - 0.12 * smoothstep(0.3, 1.0, vig)), on);
    float sh = 0.0, gl = 0.0;
    for (int n = 0; n < 2; n++) {
      float cols = n == 0 ? 9.0 : 14.0;
      float cw = uSize.x / cols;
      float ci = floor(css.x / cw);
      float hh = h1(ci * 1.37 + float(n) * 17.1);
      if (hh < 0.25) continue;
      float r = cw * (n == 0 ? 0.2 : 0.14);
      float speed = uSize.y * (0.55 + 0.45 * h1(ci + 3.3 + float(n)));
      float t = a - 0.05 - h1(ci * 2.1 + float(n)) * 0.9;
      float y = -r * 3.0 + speed * t + 0.5 * uSize.y * 0.6 * t * t;
      vec2 cpos = vec2((ci + 0.5 + (h1(ci * 5.3 + float(n)) - 0.5) * 0.5) * cw, y);
      float spin = t * (7.0 + 5.0 * hh) + hh * 6.0;
      float ry = r * (0.12 + 0.88 * abs(cos(spin)));
      vec2 d = css - cpos;
      float e = length(d / vec2(r, ry));
      float live = step(0.0, t) * (1.0 - step(uSize.y + r * 4.0, y));
      float disc = (1.0 - smoothstep(0.8, 1.15, e)) * live * (n == 0 ? 1.0 : 0.75);
      float catchL = pow(max(cos(spin), 0.0), 4.0);
      sh += disc * (1.0 - catchL) * 0.5;
      gl += disc * (0.35 + 0.65 * catchL) * 0.9 + star(d - vec2(-r * 0.3, -ry * 0.35), r * 2.6) * catchL * live;
    }
    M *= mix(vec3(1.0), vec3(0.66, 0.54, 0.5), clamp(sh, 0.0, 1.0) * 0.5 * on);
    M = mix(M, vec3(1.0), clamp(gl, 0.0, 1.0));
    float ring = 0.0;
    float rr = max(a - 1.35, 0.0) * 5.5;
    float dd = length(vec2(s, f) * sc);
    ring = exp(-pow((dd - rr) / (0.45 + rr * 0.1), 2.0)) * smoothstep(1.35, 1.6, a) * exp(-max(a - 1.6, 0.0) * 0.7);
    float glow = exp(-length(vec2(s, f)) / 1.6);
    M = mix(M, vec3(1.0), glow * 0.6 * on);
    F *= 1.0 + vec3(0.7, 0.52, 0.26) * clamp(gl, 0.0, 2.0) + vec3(0.3, 0.2, 0.08) * ring + vec3(0.1, 0.06, 0.02) * glow * on;
    dark = max(dark, 0.25 * on);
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
    cue(uCueA.x, uCueA.z, css, uv, fq, px, vec2(0.0), m, l, dk);
    M *= mix(vec3(1.0), m, uCueA.y); F *= mix(vec3(1.0), l, uCueA.y); dark = max(dark, dk * uCueA.y);
  }
  if (uCueB.y > 0.001) {
    vec3 m = vec3(1.0), l = vec3(1.0); float dk = 0.0;
    cue(uCueB.x, uCueB.z, css, uv, fq, px, vec2(0.0), m, l, dk);
    M *= mix(vec3(1.0), m, uCueB.y); F *= mix(vec3(1.0), l, uCueB.y); dark = max(dark, dk * uCueB.y);
  }
  // the open print is the screen: untouched by the cue, and in a dark room it glows
  if (uQK > 0.001) {
    float sd = max(max(edge(css, uQ0, uQ1), edge(css, uQ1, uQ2)), max(edge(css, uQ2, uQ3), edge(css, uQ3, uQ0)));
    float inside = (1.0 - smoothstep(-1.5, 1.0, sd)) * uQK;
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
    'uSpot0', 'uSpot1', 'uSpot2', 'uSpotS0', 'uSpotS1', 'uSpotS2'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1f(U.uMode, mode);
  hero.appendChild(canvas);
  return { canvas, gl, U };
}

export const CUE = { flight: 0, stay: 1, table: 2, venues: 3, favourites: 4, friends: 5, ticket: 6, points: 7 };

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
    // s: { time, invVP, a: [id, k, age], b: [id, k, age], foot, axes, quad: [8], qk, film: [3], spots: [12], spotsS: [6], fade }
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
        gl.uniform4f(U.uSpot0, ...s.spots.slice(0, 4)); gl.uniform4f(U.uSpot1, ...s.spots.slice(4, 8)); gl.uniform4f(U.uSpot2, ...s.spots.slice(8, 12));
        gl.uniform2f(U.uSpotS0, s.spotsS[0], s.spotsS[1]); gl.uniform2f(U.uSpotS1, s.spotsS[2], s.spotsS[3]); gl.uniform2f(U.uSpotS2, s.spotsS[4], s.spotsS[5]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
  };
}
