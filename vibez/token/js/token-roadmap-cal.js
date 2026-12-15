// VIBEZ · token-roadmap.html: the film's desk calendar, live. S16's calendar (ivory sheets on a teal board, a teal
// wire coil along the top, dates ringed in teal pen) stood up as a tent on the rose paper: one sheet a quarter, turned
// over the coil as you read. Drawn in one small WebGL2 canvas, no library and no images: every sheet is printed from the
// page's own text (the DOM list stays the real content, for screen readers, search and reduced motion).
//
// The world is in centimetres: x right, y up, z towards you; the paper is y = 0. The coil's centre line runs along x at
// (Cy, 0); both legs of the tent lean ALPHA off vertical. A sheet is a strip hung from the coil: its shape is a profile
// (33 points from the hole line to the bottom edge) that bends with two springs, the hinge and the free end, so it
// lifts from the bottom, arcs over the coil with weight, falls behind and settles; it works the same both ways.
// The pen ring is a stroke of its own on the sheet, sized from the label exactly as the canvas drew it (measureText of
// the font that was really used), so it always closes round the whole quarter, whatever the font, size or width.
//
// createCalendar(opts) returns null when WebGL2 is missing (the page then lays the sheets out, all ringed).

import { compile as linkAsync } from './settle.js';

const DEG = Math.PI / 180;
const W = 20, L = 22, A = 0.45;                 // sheet: width, hole line -> bottom edge, top edge above the hole line
const RW = 0.55;                                // the coil's radius (the hole line sits on it)
const AL = 17 * DEG;                            // each leg of the tent leans this far back from vertical
const FRONT = AL, BACK = 2 * Math.PI - AL;      // a sheet's angle round the coil: lying on the front / on the back
const T_S = 0.03, T_PAD = 0.18, T_B = 0.28;     // a sheet, the pad under the last sheet, the board
const MS = 0.8, MBOT = 1.0, BTOP = 0.42;        // board margins round the pad (sides, bottom) and its top (under the slots)
const PITCH = W / 16;                           // 16 loops
const Cy = (RW + L + MBOT) * Math.cos(AL) + T_B * Math.sin(AL);
const NP = 33;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ------------------------------------------------------------------------------------------------ 4x4 (column-major)
const M = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    return o;
  },
  look(e, c, up) {
    const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  },
  apply(m, p) {
    const [x, y, z] = p;
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
  },
  id() { const o = new Float32Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; },
};

// a point of the rigid frame hung at angle psi round the coil: u across, v down the sheet from the hole line, h off
// its face (towards you on the front)
const framePt = (u, v, h, psi) => [-W / 2 + u, Cy - (RW + v) * Math.cos(psi) + h * Math.sin(psi), (RW + v) * Math.sin(psi) + h * Math.cos(psi)];

// ------------------------------------------------------------------------------------------------------- shaders
const SHEET_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;      // u, v (cm), h (fraction of the thickness; cm for ink)
layout(location=1) in vec4 aK;      // kind (0 face, 1 back, 2 edge, 3 ink), edge: outward u, v / ink: t, side
uniform mat4 uVP;
uniform mat4 uM;
uniform vec4 uProf[33];             // y, z, angle at s = i / 32 * L
uniform vec4 uSh;                   // world x of the left edge, L, offset of the face along the normal, thickness
uniform vec4 uCurl;                 // corner curl: reach, radius, direction (towards the corner)
out vec3 vW; out vec3 vN; out vec2 vQ; out vec2 vI; out float vK;
const float SW = 20.0;
vec3 sheetPos(vec2 q, float h) {
  if (uCurl.x > 0.001) {
    vec2 d = uCurl.zw;
    float x = dot(q - vec2(SW, uSh.y), d) + uCurl.x;
    if (x > 0.0) {
      float R = uCurl.y, a = x / R, xn, hn;
      if (a < 3.14159265) { xn = (R - h) * sin(a); hn = R - (R - h) * cos(a); }
      else { xn = -(x - 3.14159265 * R); hn = 2.0 * R - h; }
      q -= d * (x - xn); h = hn;
    }
  }
  float s = q.y, Ls = uSh.y, ph; vec2 yz;
  if (s <= 0.0) { vec4 a = uProf[0]; ph = a.z; yz = a.xy + s * vec2(-cos(ph), sin(ph)); }
  else if (s >= Ls) { vec4 a = uProf[32]; ph = a.z; yz = a.xy + (s - Ls) * vec2(-cos(ph), sin(ph)); }
  else {
    float f = s / Ls * 32.0, fi = floor(f), fr = f - fi; int i = int(fi);
    vec4 a = uProf[i], b = uProf[i + 1];
    yz = mix(a.xy, b.xy, fr); ph = mix(a.z, b.z, fr);
  }
  return vec3(uSh.x + q.x, yz + (h + uSh.z) * vec2(sin(ph), cos(ph)));
}
void main() {
  float k = aK.x;
  vec2 q = aP.xy;
  float h = k > 2.5 ? aP.z : aP.z * uSh.w;
  vec3 P = sheetPos(q, h);
  vec3 tu = sheetPos(q + vec2(0.05, 0.0), h) - P, tv = sheetPos(q + vec2(0.0, 0.05), h) - P;
  vec3 n = normalize(cross(tv, tu));
  if (k > 0.5 && k < 1.5) n = -n;
  else if (k > 1.5 && k < 2.5) n = normalize(normalize(tu) * aK.y + normalize(tv) * aK.z);
  vec4 w = uM * vec4(P, 1.0);
  vW = w.xyz; vN = mat3(uM) * n; vQ = q; vK = k; vI = aK.yz;
  gl_Position = uVP * w;
}`;

const LIGHT_GLSL = `
uniform vec3 uL;        // towards the window light (upper left, in front)
uniform vec3 uEye;
uniform float uExpo;
// the room's light at a point: the window's soft key, its pool brighter towards the upper left, the rose paper's bounce
vec3 roomAt(vec3 alb, vec3 n, float sh, float gloss, float spec, vec3 P) {
  float ndl = dot(n, uL);
  float dif = max(0.0, (ndl + 0.22) / 1.22);
  float pool = 1.0 + 0.075 * clamp(dot(P, vec3(-0.042, 0.03, 0.012)), -1.2, 1.2);
  vec3 sky = vec3(1.0, 0.972, 0.935), gnd = vec3(0.86, 0.56, 0.47);
  vec3 amb = mix(gnd, sky, 0.5 + 0.5 * n.y);
  vec3 c = alb * (amb * 0.5 + vec3(1.0, 0.955, 0.89) * 0.6 * dif * pool * (1.0 - sh));
  if (spec > 0.0) {
    vec3 v = normalize(uEye - P);
    vec3 hv = normalize(uL + v);
    c += vec3(1.0, 0.97, 0.93) * spec * pow(max(dot(n, hv), 0.0), gloss) * (1.0 - sh);
  }
  return c * uExpo;
}
vec3 toS(vec3 c) { return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
`;

const SHEET_FS = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec2 vQ; in vec2 vI; in float vK;
uniform sampler2D uTex;
uniform vec4 uSh;
uniform float uSlot;        // the slots' centre, cm from the hole line
uniform float uSlotDark;    // the pad: its slots are seen into (shade), not through
uniform vec4 uOccP[17];     // the turning sheet: y, z of its profile
uniform vec4 uOcc;          // strength, x0, x1, (unused)
uniform vec4 uUnder;        // a curled corner above: reach, direction, amount
uniform vec4 uInk;          // reveal, ink colour
uniform float uEdgeAO;      // covered sheet: its bottom edge sits in the shade of the sheet over it
${LIGHT_GLSL}
out vec4 o;
const float SW = 20.0, SA = ${A.toFixed(3)}, PITCH = ${PITCH.toFixed(4)};
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cr(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
// the shade of the sheet that is turning, cast by the window light on the sheets still lying in the stack: how close
// the ray from this point towards the light passes to the sheet's profile (0 = through it), softened with distance
float occShade(vec3 P) {
  if (uOcc.x <= 0.0) return 0.0;
  vec2 p = P.yz, l = normalize(uL.yz);
  float lx = uL.x / length(uL.yz);
  float best = 0.0, tb = 0.0, ao = 1e3;
  vec2 a = uOccP[0].xy; float da = cr(l, a - p), ta = dot(a - p, l);
  for (int i = 1; i < 17; i++) {
    vec2 b = uOccP[i].xy; float db = cr(l, b - p), tbb = dot(b - p, l);
    float dist, tau;
    if (da * db <= 0.0) {
      float f = da / (da - db + 1e-6); tau = mix(ta, tbb, f);
      dist = tau > 0.0 ? 0.0 : length(mix(a, b, f) - p);
    } else {
      float ea = ta > 0.0 ? abs(da) : length(a - p), eb = tbb > 0.0 ? abs(db) : length(b - p);
      dist = min(ea, eb); tau = max(0.0, ea < eb ? ta : tbb);
    }
    float s = 1.0 - smoothstep(0.0, 0.1 + 0.075 * tau, dist);
    if (s > best) { best = s; tb = tau; }
    ao = min(ao, length(b - p));
    a = b; da = db; ta = tbb;
  }
  float xh = P.x + lx * tb, we = 0.12 + 0.07 * tb;
  best *= smoothstep(uOcc.y - we, uOcc.y + we, xh) * (1.0 - smoothstep(uOcc.z - we, uOcc.z + we, xh));
  return uOcc.x * clamp(0.6 * best + 0.28 * exp(-ao / 1.3), 0.0, 0.78);
}
void main() {
  int k = int(vK + 0.5);
  float slotIn = 0.0;
  if (k != 2 && k != 3) {
    vec2 sp = vec2(mod(vQ.x, PITCH) - PITCH * 0.5, vQ.y - uSlot);
    vec2 dd = abs(sp) - vec2(0.15 - 0.07, 0.22 - 0.07);
    float sd = length(max(dd, 0.0)) - 0.07;
    if (sd < 0.0) { if (uSlotDark < 0.5) discard; slotIn = 1.0 - smoothstep(-0.03, 0.0, sd); }   // the coil's slots
  }
  vec3 n = normalize(vN);
  float sh = occShade(vW);
  if (uUnder.w > 0.0) {                                                      // under a lifted corner
    float x = dot(vQ - vec2(SW, uSh.y), uUnder.yz) + uUnder.x;
    if (x > 0.0) sh = max(sh, uUnder.w * (0.34 - 0.16 * smoothstep(0.0, uUnder.x, x)) * smoothstep(0.0, 0.25, x));
  }
  if (uEdgeAO > 0.0) sh = max(sh, uEdgeAO * smoothstep(uSh.y - 0.9, uSh.y, vQ.y));
  float fib = 1.0 + 0.022 * (vnoise(vQ * 2.6) - 0.5) + 0.016 * (vnoise(vQ * 19.0) - 0.5);
  vec2 uv = vec2(vQ.x / SW, (vQ.y + SA) / (uSh.y + SA));
  vec3 alb;
  if (k == 3) {
    if (vI.x > uInk.x) discard;
    float e = fwidth(vI.y);
    float cov = 1.0 - smoothstep(1.0 - 1.6 * e, 1.0 + 0.4 * e, abs(vI.y));
    vec3 c = toS(roomAt(uInk.yzw, n, sh * 0.85, 1.0, 0.0, vW));
    float a = 0.94 * cov;
    o = vec4(c * a, a);
    return;
  } else if (k == 0) {
    alb = texture(uTex, uv).rgb * fib;
  } else if (k == 1) {
    vec3 t = texture(uTex, uv).rgb;
    alb = vec3(0.905, 0.862, 0.79) * mix(vec3(1.0), t / vec3(0.93, 0.89, 0.82), 0.045) * fib;  // the print shows through
  } else {
    alb = vec3(0.80, 0.765, 0.69) * (0.97 + 0.03 * vnoise(vQ * 9.0));
  }
  // thin paper lets the window through when the light is behind it
  float back = max(0.0, -dot(n, uL)) * (k == 1 ? 0.36 : 0.22);
  if (slotIn > 0.0) alb = mix(alb, vec3(0.16, 0.115, 0.09), slotIn);
  vec3 c = roomAt(alb, n, sh, 6.0, k == 2 ? 0.0 : 0.025, vW) + alb * vec3(1.0, 0.86, 0.7) * back * uExpo;
  o = vec4(toS(c), 1.0);
}`;

const SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in float aC;     // 0 board face, 1 board edge, 2 board inside, 3 wire
uniform mat4 uVP; uniform mat4 uM;
out vec3 vN; out vec3 vW; out float vC;
void main() { vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = mat3(uM) * aN; vC = aC; gl_Position = uVP * w; }`;

const SOLID_FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in float vC;
${LIGHT_GLSL}
out vec4 o;
void main() {
  vec3 n = normalize(vN);
  int c = int(vC + 0.5);
  vec3 alb; float gl = 40.0, sp = 0.2, sh = 0.0;
  if (c == 0) { alb = vec3(0.0, 0.205, 0.225); }                          // the board's teal lacquer
  else if (c == 1) { alb = vec3(0.02, 0.26, 0.28); sp = 0.14; }          // its cut edge, a little lighter
  else if (c == 2) { alb = vec3(0.0, 0.16, 0.18); sh = 0.55; sp = 0.04; } // inside the tent
  else { alb = vec3(0.018, 0.13, 0.14); gl = 70.0; sp = 0.6; }          // the wire
  vec3 col = roomAt(alb, n, sh, gl, sp, vW);
  // the lacquer's soft sheen of the window, stronger at a grazing look
  vec3 v = normalize(uEye - vW);
  float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  col += vec3(0.95, 0.9, 0.86) * fr * (c == 3 ? 0.12 : 0.08) * uExpo;
  o = vec4(toS(col), 1.0);
}`;

const GROUND_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
uniform mat4 uVP;
out vec2 vG;
void main() { vG = aP.xz; gl_Position = uVP * vec4(aP, 1.0); }`;

const GROUND_FS = `#version 300 es
precision highp float;
in vec2 vG;
uniform vec2 uHull[8];
uniform int uHN;
uniform vec4 uFeet;        // x0, x1, front z, back z
uniform vec4 uOff;         // apex shadow offset (x, z), its length, lift (0 = standing)
uniform vec3 uShCol;
uniform float uShA;
out vec4 o;
float sdPoly(vec2 p) {
  float d = 1e9, s = 1.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uHN) break;
    int j = i == 0 ? uHN - 1 : i - 1;
    vec2 vi = uHull[i], vj = uHull[j], e = vj - vi, w = p - vi;
    vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= vi.y, p.y < vj.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s *= -1.0;
  }
  return s * sqrt(d);
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
void main() {
  float lift = uOff.w;
  vec2 mid = vec2(0.5 * (uFeet.x + uFeet.y), 0.5 * (uFeet.z + uFeet.w));
  float hf = clamp(dot(vG - mid, uOff.xy) / (uOff.z * uOff.z), 0.0, 1.0);
  float blur = 0.45 + 3.6 * hf + lift * 0.6;
  float sd = sdPoly(vG);
  float castS = (0.5 - 0.22 * hf) * (1.0 - smoothstep(-blur, blur, sd));
  float cf = seg(vG, vec2(uFeet.x, uFeet.z), vec2(uFeet.y, uFeet.z));
  float cb = seg(vG, vec2(uFeet.x, uFeet.w), vec2(uFeet.y, uFeet.w));
  float sc = 0.42 + lift * 1.2, sw = 2.4 + lift * 2.0;
  float contact = (0.8 * (exp(-pow(cf / sc, 2.0)) + 0.6 * exp(-pow(cb / sc, 2.0)))
                 + 0.2 * (exp(-pow(cf / sw, 2.0)) + exp(-pow(cb / sw, 2.0)))) / (1.0 + lift * 2.5);
  float a = 1.0 - (1.0 - castS * 0.8 / (1.0 + lift * 0.4)) * (1.0 - min(contact, 0.85));
  a *= uShA;
  o = vec4(uShCol * a, a);
}`;

// --------------------------------------------------------------------------------------------------- geometry
function sheetMesh(nu, nv, top) {
  // face (kind 0) and back (kind 1) grids over u in [0, W], v in [-top, L]; edges (kind 2) round the rim
  const P = [], K = [], I = [];
  const vs = (j) => -top + (L + top) * j / nv, us = (i) => W * i / nu;
  const grid = (kind, h) => {
    const base = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(us(i), vs(j), h); K.push(kind, 0, 0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      // front faces are counter-clockwise seen from +h
      if (kind === 0) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c);
    }
  };
  grid(0, 0); grid(1, -1);
  const rim = (pts, ou, ov) => {
    const base = P.length / 3;
    pts.forEach(([u, v]) => { P.push(u, v, 0); K.push(2, ou, ov, 0); P.push(u, v, -1); K.push(2, ou, ov, 0); });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
      I.push(a, c, b, b, c, d, a, b, c, b, d, c);           // both windings: the rim is one cell thick, cheap
    }
  };
  const row = (v) => Array.from({ length: nu + 1 }, (_, i) => [us(i), v]);
  const col = (u) => Array.from({ length: nv + 1 }, (_, j) => [u, vs(j)]);
  rim(row(L), 0, 1); rim(row(-top), 0, -1); rim(col(0), -1, 0); rim(col(W), 1, 0);
  return { P: new Float32Array(P), K: new Float32Array(K), I: new Uint16Array(I) };
}

function boardMesh() {
  const P = [], N = [], C = [], I = [];
  const quad = (a, b, c, d, n, kind) => {
    const base = P.length / 3;
    [a, b, c, d].forEach((p) => { P.push(...p); N.push(...n); C.push(kind); });
    if (dot(cross(sub(b, a), sub(c, a)), n) >= 0) I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else I.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  const box = (psi, h0, h1, inside) => {
    const u0 = -MS, u1 = W + MS, v0 = BTOP, v1 = L + MBOT;
    const p = (u, v, h) => framePt(u, v, h, psi);
    const X = [1, 0, 0], D = [0, -Math.cos(psi), Math.sin(psi)], Nn = [0, Math.sin(psi), Math.cos(psi)];
    const neg = (a) => [-a[0], -a[1], -a[2]];
    // outer and inner faces: which one looks into the tent depends on the leg
    const kOut = inside === 'h0' ? 0 : 2, kIn = inside === 'h0' ? 2 : 0;
    quad(p(u0, v0, h1), p(u0, v1, h1), p(u1, v1, h1), p(u1, v0, h1), Nn, kOut);
    quad(p(u0, v0, h0), p(u1, v0, h0), p(u1, v1, h0), p(u0, v1, h0), neg(Nn), kIn);
    quad(p(u0, v1, h0), p(u1, v1, h0), p(u1, v1, h1), p(u0, v1, h1), D, 1);
    quad(p(u0, v0, h0), p(u0, v0, h1), p(u1, v0, h1), p(u1, v0, h0), neg(D), 1);
    quad(p(u1, v0, h0), p(u1, v0, h1), p(u1, v1, h1), p(u1, v1, h0), X, 1);
    quad(p(u0, v0, h0), p(u0, v1, h0), p(u0, v1, h1), p(u0, v0, h1), neg(X), 1);
  };
  box(FRONT, -T_B, 0, 'h0');                    // the front leg, behind the pad
  box(BACK, 0, T_B, 'h1');                      // the back leg (its +h side looks into the tent)
  // the loops of the coil: each a near-closed circle round the coil's axis, a hair of helix so its ends pass
  const SEG = 44, RAD = 8, r = 0.062;
  for (let k = 0; k < 16; k++) {
    const x0 = -W / 2 + PITCH * (k + 0.5);
    const base = P.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const a = 0.28 + (2 * Math.PI - 0.56) * i / SEG;           // the gap is low inside the tent
      const cx = x0 + 0.11 * (a / (2 * Math.PI) - 0.5);
      const cyz = [Cy - RW * Math.cos(a), RW * Math.sin(a)];
      const rad = [0, -Math.cos(a), Math.sin(a)];                 // out from the axis
      for (let j = 0; j <= RAD; j++) {
        const b = 2 * Math.PI * j / RAD;
        const nn = norm([Math.cos(b), rad[1] * Math.sin(b), rad[2] * Math.sin(b)]);
        P.push(cx + r * nn[0], cyz[0] + r * nn[1], cyz[1] + r * nn[2]); N.push(...nn); C.push(3);
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
      const a = base + i * (RAD + 1) + j, b = a + 1, c = a + RAD + 1, d = c + 1;
      I.push(a, c, b, b, c, d);
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), I: new Uint16Array(I) };
}

// the corner points of the calendar standing still (for fitting it to its box on the page)
function restPoints() {
  const pts = [];
  for (const psi of [FRONT, BACK]) for (const u of [-MS, W + MS]) for (const v of [BTOP, L + MBOT]) for (const h of [-T_B, T_B]) pts.push(framePt(u, v, h, psi));
  for (const u of [0, W]) for (const v of [-A, L]) pts.push(framePt(u, v, T_PAD + 5 * T_S, FRONT));
  pts.push([0, Cy + RW + 0.1, 0]);
  return pts;
}

// --------------------------------------------------------------------------------------------- the printed sheet
const PAPER = '#FAF6EE', TEAL = '#007981', INK = '#0B3F44';
const DISPLAY = '"Red Hat Display", system-ui, sans-serif', MONO = '"Red Hat Mono", ui-monospace, monospace';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// text with tracking: ctx.letterSpacing where the browser has it, else glyph by glyph. Returns its ink box.
function spaced(g, text, x, y, track) {
  const ls = 'letterSpacing' in g;
  if (ls) g.letterSpacing = `${track}px`;
  let box;
  if (ls || !track) {
    const m = g.measureText(text);
    g.fillText(text, x, y);
    box = { l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent, w: m.width };
  } else {
    let cx = x; box = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
    for (const ch of text) {
      const m = g.measureText(ch);
      g.fillText(ch, cx, y);
      box.l = Math.min(box.l, cx - m.actualBoundingBoxLeft); box.r = Math.max(box.r, cx + m.actualBoundingBoxRight);
      box.t = Math.min(box.t, y - m.actualBoundingBoxAscent); box.b = Math.max(box.b, y + m.actualBoundingBoxDescent);
      cx += m.width + track;
    }
    box.w = cx - x - track;
  }
  if (ls) g.letterSpacing = '0px';
  return box;
}

// Two-colour calendar illustrations. Draw into the paper itself, before
// upload, so the ink bends, catches the light and shows through on the back.
function vignette(g,x,y,w,i) {
  g.save(); g.translate(x,y); g.scale(w/100,w/100);
  const teal='#086b70', sea='#8ac1bc', sunset='#d77b52', paper='#fff1db', ink='#0b4345';
  const path=(p,fill,stroke,width=1.65)=>{
    const q=new Path2D(p);
    if(fill){g.fillStyle=fill;g.fill(q);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(q);}
  };
  const circle=(a,b,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fill();};
  const rect=(a,b,w,h,col)=>{g.fillStyle=col;g.fillRect(a,b,w,h);};
  g.lineCap='round';g.lineJoin='round';
  circle(50,49,44,'#f8d7af');
  for(let n=0;n<16;n++){
    const v=n*5-37, b=Math.sqrt(44*44-v*v);
    rect(50-b,49+v,b*2,1.3,paper);
  }
  circle(68,31,15,sunset);
  if(i===0) {
    // Dubai and Istanbul
    path('M7 72H93M10 80H90M25 86H76',null,teal,2);
    path('M16 70V54H20V43L23 34L26 43V54H30Q40 30 50 54H55V69ZM59 70V53H62V38H66V25H69V14L72 25V35H76V47H80V70Z',teal,ink);
    for(let n=0;n<4;n++)rect(65,49+n*5,10,1.4,'#fee2ba');
    for(let n=0;n<3;n++)rect(32+6*n,57,3,11,paper);
  } else if(i===1) {
    g.translate(48,52);g.rotate(-.29);
    path('M-42 -24H42V-6Q29 0 42 6V24H-42V6Q-29 0 -42 -6Z',teal,ink);
    for(let n=-20;n<22;n+=6)rect(17,n,1.5,3,paper);
    path('M-10 -15L-6 -5L5 -5L-4 2L-1 13L-10 6L-19 13L-16 2L-25 -5L-14 -5Z',paper);
    for(let n=0;n<4;n++)rect(23+n*3,-15,1.5,30,paper);
  } else if(i===2) {
    rect(18,43,64,35,teal);rect(21,46,58,27,paper);
    rect(54,48,18,30,ink);rect(26,49,22,17,sea);
    for(let j=0;j<7;j++){
      const left=10+j*11.4;
      path('M'+left+' 41h11.4v4a5.7 5.7 0 0 1 -11.4 0Z',j%2?paper:teal);
      path('M'+left+' 41h11.4L'+(21.4+j*9.5+5)+' 26h-9.5Z',j%2?paper:teal);
    }
    path('M9 79H92M23 84H76',null,ink);
  } else if(i===3) {
    path('M8 62H92M15 73H85M26 80H74M6 48Q24 47 28 24Q49 70 72 24Q76 47 94 48',null,teal,3);
    for(const a of [25,69])rect(a,21,6,51,ink);
    for(let j=0;j<7;j++){
      const h=14+.94*(j-3)**2;
      rect(32+6*j,62-h,1.7,h,teal);
    }
  } else {
    circle(48,51,35,teal);
    path('M13 51H83M18 34H78M18 68H78M48 16V86M48 16C22 23 22 80 48 86C74 80 74 23 48 16Z',null,paper);
    path('M12 61C-13 104 85 48 91 29M73 33L98 21L86 46L83 35Z',null,sunset,3.8);
  }
  g.restore();
}

function drawSheet(cv, d, logo, big) {
  const g = cv.getContext('2d');
  const k = cv.width / W;                           // px a cm
  const X = (u) => u * k, Y = (v) => (v + A) * k;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = PAPER; g.fillRect(0, 0, cv.width, cv.height);
  g.textBaseline = 'alphabetic';
  // the loops' soft shadows on the paper, just under the slots (the window is up and to the left)
  g.fillStyle = 'rgba(70, 44, 26, .085)';
  g.filter = `blur(${(0.09 * k).toFixed(1)}px)`;
  for (let i = 0; i < 16; i++) {
    const x = PITCH * (i + 0.5);
    g.beginPath(); g.ellipse(X(x + 0.12), Y(d.slot + 0.36), 0.17 * k, 0.26 * k, 0, 0, Math.PI * 2); g.fill();
  }
  g.filter = 'none';
  const ML = 1.7, MR = W - 1.7;
  // page number, top right
  g.font = `500 ${0.4 * k}px ${MONO}`; g.fillStyle = 'rgba(11, 63, 68, .44)'; g.textAlign = 'right';
  g.fillText(d.pg, X(MR), Y(1.62));
  g.textAlign = 'left';
  // the quarter, in the film's teal display type (as "March" is on the film's sheet)
  const fs = 4.7 * k;
  g.font = `500 ${fs}px ${DISPLAY}`; g.fillStyle = TEAL;
  const qb = spaced(g, d.q, X(1.48), Y(6.05), -0.05 * fs);
  // the label's ink, read back from the print: each row's first and last inked pixel, in cm (the ring is fitted to
  // these, so it closes round the glyphs actually drawn, in whatever font the browser used)
  const ink = [];
  {
    const x0 = Math.max(0, Math.floor(qb.l) - 3), y0 = Math.max(0, Math.floor(qb.t) - 3);
    const w = Math.ceil(qb.r - qb.l) + 6, h = Math.ceil(qb.b - qb.t) + 6;
    const lc = document.createElement('canvas'); lc.width = w; lc.height = h;
    const lg = lc.getContext('2d', { willReadFrequently: true });
    lg.font = g.font; lg.textBaseline = 'alphabetic'; lg.fillStyle = '#000';
    spaced(lg, d.q, X(1.48) - x0, Y(6.05) - y0, -0.05 * fs);
    const px = lg.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) {
      let l = -1, r = -1;
      for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 85) { if (l < 0) l = x; r = x; }
      if (l >= 0) ink.push([(x0 + l) / k, (y0 + y + 0.5) / k - A], [(x0 + r + 1) / k, (y0 + y + 0.5) / k - A]);
    }
  }
  // the year beside it, clear of the ring
  g.font = `500 ${0.64 * k}px ${MONO}`; g.fillStyle = INK;
  spaced(g, d.year, qb.r + 1.08 * k, Y(6.05), 0.04 * 0.64 * k);
  vignette(g,X(13),Y(1.75),5.65*k,d.scene);
  // the months
  g.font = `500 ${0.42 * k}px ${MONO}`; g.fillStyle = 'rgba(11, 63, 68, .55)';
  spaced(g, d.months.toUpperCase(), X(ML), Y(7.55), 0.1 * 0.42 * k);
  // the rule and the items
  const lw = Math.max(1, 0.028 * k);
  const rule = (v, a) => { g.fillStyle = `rgba(11, 63, 68, ${a})`; g.fillRect(X(ML), Y(v) - lw / 2, X(MR) - X(ML), lw); };
  rule(8.45, 0.16);
  const RH = (big ? 1.78 : 1.55) * (d.items.length > 4 ? 0.86 : 1);
  d.items.forEach((t, i) => {
    const top = 8.45 + RH * i;
    g.strokeStyle = TEAL; g.lineWidth = 0.05 * k;
    g.beginPath(); g.arc(X(ML + 0.19), Y(top + RH * 0.5), (big ? 0.2 : 0.165) * k, 0, Math.PI * 2); g.stroke();
    let size = big ? 0.96 : 0.82;
    g.font = `500 ${size * k}px ${DISPLAY}`;
    const room = X(MR) - X(ML + (big ? 0.98 : 0.88));
    const w = g.measureText(t).width;
    if (w > room) { size *= room / w; g.font = `500 ${size * k}px ${DISPLAY}`; }
    g.fillStyle = INK;
    spaced(g, t, X(ML + (big ? 0.98 : 0.88)), Y(top + RH * 0.5 + size * 0.36), -0.012 * size * k);
    rule(top + RH, 0.1);
  });
  // the quarter's three months, as a real quarter page has them (Sunday first, like the film's March)
  const gw = (MR - ML - 2 * 0.75) / 3, cw = gw / 7, top = 16.05;
  d.mi.forEach((m, j) => {
    const x0 = ML + j * (gw + 0.75);
    g.font = `500 ${0.33 * k}px ${MONO}`; g.fillStyle = TEAL;
    spaced(g, MONTHS[m].toUpperCase(), X(x0), Y(top + 0.33), 0.08 * 0.33 * k);
    g.font = `500 ${0.24 * k}px ${MONO}`; g.textAlign = 'center';
    'SMTWTFS'.split('').forEach((c, i) => {
      g.fillStyle = i === 0 || i === 6 ? 'rgba(214, 104, 80, .85)' : 'rgba(11, 63, 68, .5)';
      g.fillText(c, X(x0 + cw * (i + 0.5)), Y(top + 0.98));
    });
    const first = new Date(d.y, m, 1).getDay(), days = new Date(d.y, m + 1, 0).getDate();
    g.font = `500 ${0.265 * k}px ${MONO}`; g.fillStyle = 'rgba(11, 63, 68, .66)';
    for (let n = 1; n <= days; n++) {
      const c = (first + n - 1) % 7, r = Math.floor((first + n - 1) / 7);
      g.fillText(String(n), X(x0 + cw * (c + 0.5)), Y(top + 1.55 + r * 0.53));
    }
    g.textAlign = 'left';
  });
  // the wordmark at the foot, as on the film's sheet
  if (logo) {
    const lh = 0.46, s = lh * k / 245;
    g.save(); g.translate(X(W / 2) - 565 * s / 2, Y(L - 0.62) - lh * k); g.scale(s, s);
    g.fillStyle = TEAL;
    logo.forEach(([p, rule]) => g.fill(p, rule));
    g.restore();
  }
  // ring box in cm (the ink of the label exactly as drawn)
  return { x0: qb.l / k, x1: qb.r / k, y0: qb.t / k - A, y1: qb.b / k - A, ink };
}

// the pen's ring round the label: a little more than one turn, a hand's wobble, pressure in the stroke
function ringStrip(b, seed) {
  const cx = (b.x0 + b.x1) / 2 + 0.04, cy = (b.y0 + b.y1) / 2 - 0.03;
  const hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2;
  const ink = b.ink && b.ink.length ? b.ink : [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]];
  // the smallest ellipse in the label's proportions round every inked point, then air for the pen
  let sc = 0;
  for (const [x, y] of ink) sc = Math.max(sc, Math.hypot((x - cx) / hw, (y - cy) / hh));
  const tilt = (-4 + 3 * Math.sin(seed * 3.1)) * DEG, ct = Math.cos(tilt), st = Math.sin(tilt);
  const W0 = 0.105 * clamp(hh / 1.6, 0.75, 1.3);
  const N = 180, turns = 1.11, a0 = -100 * DEG + 0.2 * Math.sin(seed * 7.3);
  const build = (rx, ry) => {
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, th = a0 - turns * 2 * Math.PI * t;
      const r = 1 + 0.022 * Math.sin(2 * th + seed) + 0.014 * Math.sin(3 * th + seed * 2.3)
        - 0.02 * (1 - smooth(t / 0.2)) + 0.06 * smooth((t - 0.72) / 0.28);
      const ex = rx * r * Math.cos(th), ey = ry * r * Math.sin(th);
      pts.push([cx + ex * ct - ey * st, cy + ex * st + ey * ct, t, th]);
    }
    // how far the ink stays inside the stroke's inner edge (cm): the first whole turn is the ring's inside
    const loop = pts.filter((q) => q[2] <= 1 / turns + 1e-6);
    const inside = (x, y) => {
      let w = 0, dmin = 1e9;
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        if ((p[1] <= y) !== (q[1] <= y) && x < p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])) w ^= 1;
      }
      for (const p of pts) dmin = Math.min(dmin, Math.hypot(p[0] - x, p[1] - y));
      return w ? dmin - W0 * 0.6 : -dmin;
    };
    let fit = 1e9;
    for (const [x, y] of ink) fit = Math.min(fit, inside(x, y));
    return { pts, fit };
  };
  let rx = hw * sc + 0.46, ry = hh * sc + 0.4, R = build(rx, ry);
  for (let i = 0; i < 4 && R.fit < 0.16; i++) { rx += 0.2 - R.fit; ry += 0.16 - R.fit; R = build(rx, ry); }   // never short
  const pts = R.pts;
  const P = [], K = [];
  for (let i = 0; i <= N; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(N, i + 1)];
    let tx = c[0] - a[0], ty = c[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const t = p[2];
    const w = W0 * (0.42 + 0.58 * smooth(t / 0.05)) * (1 - 0.62 * smooth((t - 0.86) / 0.14)) * (1.1 + 0.1 * Math.cos(p[3] - Math.PI));
    const hwid = w / 2 + 0.03;                       // a little room for the soft edge
    for (const sd of [-1, 1]) {
      P.push(p[0] - ty * hwid * sd, p[1] + tx * hwid * sd, 0.008);
      K.push(3, t, sd * (hwid / (w / 2)), 0);
    }
  }
  return { P: new Float32Array(P), K: new Float32Array(K), n: (N + 1) * 2, fit: R.fit, rx, ry };
}

// ------------------------------------------------------------------------------------------------- the calendar
export function createCalendar({ host, box, sheets, logoPaths, onActive, onPick, onReady, onFail, camera = {} }) {
  // (11 Dec, the speed pass) the page's inline script asks for the context before the first paint (token-roadmap.html),
  // with these same attributes, so that where it is refused (WebGL drawn in software: no GPU) the sheets are laid out from
  // the first paint; it is taken here
  const pre = window.__rmGL; window.__rmGL = null;
  const cv = pre?.cv || document.createElement('canvas');
  cv.className = 'rm-gl'; cv.setAttribute('aria-hidden', 'true');
  const ctxOpts = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true };
  let gl = null;
  if (pre) gl = pre.gl;
  else try { gl = cv.getContext('webgl2', ctxOpts); } catch (_) { gl = null; }
  if (!gl) return null;
  host.appendChild(cv);

  const N = sheets.length;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  // (11 Dec, the speed pass) the three programs link off the main thread where the browser can (KHR_parallel_shader_
  // compile, js/settle.js): 60-440 ms of a slow phone's first second was spent waiting on them here. The calendar is
  // first drawn once they are in and its sheets are printed (after the fonts), as it always waited for the print.
  let pS, pO, pG, linked = false, readied = false;
  const named = (p) => {
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  };
  const readyNow = () => { if (linked && printed && !readied) { readied = true; onReady && onReady(); } };
  Promise.all([linkAsync(gl, SHEET_VS, SHEET_FS), linkAsync(gl, SOLID_VS, SOLID_FS), linkAsync(gl, GROUND_VS, GROUND_FS)]).then(([a, b, c]) => {
    pS = named(a); pO = named(b); pG = named(c); linked = true;
    readyNow(); kick();
  }, (e) => { console.warn('[roadmap] calendar shaders:', e.message); visible = false; cv.remove(); onFail && onFail(); });

  const vao = (attrs, idx) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v);
    attrs.forEach(([data, size], loc) => {
      if (!data) return;
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    });
    if (idx) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    return v;
  };
  const sm = sheetMesh(20, 44, A);
  const sheetVAO = vao([[sm.P, 3], [sm.K, 4]], sm.I), sheetCount = sm.I.length;
  const bm = boardMesh();
  const boardVAO = vao([[bm.P, 3], [bm.N, 3], [bm.C, 1]], bm.I), boardCount = bm.I.length;
  const GX0 = -40, GX1 = 48, GZ0 = -40, GZ1 = 20;
  const groundVAO = vao([[new Float32Array([GX0, 0, GZ0, GX1, 0, GZ0, GX1, 0, GZ1, GX0, 0, GZ1]), 3]], new Uint16Array([0, 1, 2, 0, 2, 3]));
  const inkVAO = [], inkN = [];

  // textures: one printed face per sheet, and plain paper for the pad
  const texs = sheets.map(() => gl.createTexture());
  const padTex = gl.createTexture();
  const upload = (t, src) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  };
  { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 4, 4); upload(padTex, c); }

  // per-sheet state: angles round the coil (hinge and free end), their speeds, how far its turn has been scrolled
  const S = sheets.map((d, i) => ({
    d, i, h0f: T_PAD + (N - i) * T_S, h0b: -i * T_S,
    pH: FRONT, vH: 0, pE: FRONT, vE: 0, k: 0, kPrev: 0, dir: 1, dirT: 1,
    curl: (3.2 + 1.6 * Math.sin(i * 2.7)) * DEG,
    slot: Math.sqrt(RW * RW - (T_PAD + (N - i) * T_S) ** 2) - RW + 0.02,
    prof: new Float32Array(NP * 4), ring: null, reveal: 0, revealT: 0, h0: T_PAD + (N - i) * T_S,
  }));
  const pad = { prof: new Float32Array(NP * 4), slot: Math.sqrt(RW * RW - T_PAD * T_PAD) - RW + 0.02 };

  function profile(out, psiH, psiE, curl) {
    let y = Cy - RW * Math.cos(psiH), z = RW * Math.sin(psiH);
    const ds = L / 32, dp = psiE - psiH;
    const ang = (s) => { const f = s / L; return psiH + dp * Math.pow(f, 1.1) + curl * Math.pow(smooth((f - 0.74) / 0.26), 1.5); };
    out[0] = y; out[1] = z; out[2] = psiH;
    for (let i = 1; i <= 32; i++) {
      const pm = ang((i - 0.5) * ds);
      y -= Math.cos(pm) * ds; z += Math.sin(pm) * ds;
      out[i * 4] = y; out[i * 4 + 1] = z; out[i * 4 + 2] = ang(i * ds);
    }
  }
  profile(pad.prof, FRONT, FRONT, 0.6 * DEG);

  // ---------------------------------------------------------------------------------- printing (after the fonts)
  let texW = 0, printed = false, printedBig = null;
  const logo = logoPaths ? logoPaths.map(([d, r]) => [new Path2D(d), r || 'nonzero']) : null;
  function print(w) {
    texW = w; printedBig = isPhone();
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(w * (L + A) / W);
    S.forEach((s, i) => {
      s.d.slot = s.slot;
      const b = drawSheet(c, s.d, logo, printedBig);
      upload(texs[i], c);
      const r = ringStrip(b, 1.7 + i * 2.31);
      if (inkVAO[i]) gl.deleteVertexArray(inkVAO[i]);
      inkVAO[i] = vao([[r.P, 3], [r.K, 4]]); inkN[i] = r.n;
      s.ring = b; s.ringFit = r.fit;
    });
    printed = true;
    c.width = c.height = 1;
    readyNow();
  }

  // -------------------------------------------------------------------------------------------------- camera
  const isPhone = () => innerWidth < 761;
  let cw = 1, ch = 1, dpr = 1, FIT = M.id(), VP = M.id(), VP0 = M.id(), eye = [0, 0, 0];
  let par = { x: 0, y: 0, tx: 0, ty: 0 };
  const cam = () => {
    const phone = isPhone();
    const yaw = (camera.yaw ?? (phone ? 14 : 24)) * DEG + par.x * 2.6 * DEG;
    const pitch = (camera.pitch ?? (phone ? 16 : 15)) * DEG - par.y * 1.6 * DEG;
    const D = 92, tgt = [0.6, Cy * 0.5, 0.4];
    const e = [tgt[0] + D * Math.cos(pitch) * Math.sin(yaw), tgt[1] + D * Math.sin(pitch), tgt[2] + D * Math.cos(pitch) * Math.cos(yaw)];
    return { e, view: M.look(e, tgt, [0, 1, 0]), proj: M.persp(24 * DEG, cw / ch, 8, 400) };
  };
  function layout() {
    const hr = host.getBoundingClientRect(), br = box.getBoundingClientRect();
    const phone = isPhone();
    // the canvas: the calendar's column, full height (the turning sheet rises above the calendar)
    const vw = document.documentElement.clientWidth;
    const left = phone ? -hr.left : Math.max(0, br.left - hr.left - br.width * 0.42);
    cv.style.left = left + 'px';
    const W2 = Math.max(1, vw - hr.left - left), H2 = Math.max(1, hr.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.round(W2 * dpr), nh = Math.round(H2 * dpr);
    if (cv.width !== nw || cv.height !== nh) { cv.width = nw; cv.height = nh; }
    cv.style.width = W2 + 'px'; cv.style.height = H2 + 'px';
    cw = W2; ch = H2;
    // fit the standing calendar into its box on the page: bottom centred, contained
    const c = cam();
    const vp = M.mul(c.proj, c.view);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    restPoints().forEach((p) => { const q = M.apply(vp, p); const x = q[0] / q[3], y = q[1] / q[3]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const tx0 = ((br.left - hr.left - left) / W2) * 2 - 1, tx1 = ((br.right - hr.left - left) / W2) * 2 - 1;
    const ty0 = 1 - ((br.bottom - hr.top) / H2) * 2, ty1 = 1 - ((br.top - hr.top) / H2) * 2;
    const s = Math.min((tx1 - tx0) / (x1 - x0), (ty1 - ty0) / (y1 - y0));
    const ox = (tx0 + tx1) / 2 - s * (x0 + x1) / 2, oy = ty0 - s * y0;
    FIT = M.id(); FIT[0] = s; FIT[5] = s; FIT[12] = ox; FIT[13] = oy;
    // print the sheets at the size they show (crisp at the screen's density, not more)
    const sheetPx = (s * (x1 - x0) * W2 / 2) * (W / (W + 2 * MS)) * dpr;
    const want = Math.round(clamp(sheetPx * 1.2, 512, 2048) / 8) * 8;
    if (fontsReady && (!printed || printedBig !== phone || Math.abs(want - texW) / texW > 0.22)) print(want);
    kick();
  }

  // ------------------------------------------------------------------------------------------------- state
  let p = 0, active = 0, lastT = 0, raf = 0, visible = true, intro = 0, introT = -1, hintAt = 0;
  let curl = { x: 0, v: 0, t: 0 }, hover = false, hint = 0, armed = false;
  const LIGHT = norm([-0.45, 0.86, 0.42]);

  function setProgress(np) {
    p = np;
    S.forEach((s) => {
      s.k = clamp((p - s.i - 0.2) / 0.6, 0, 1);
      if (s.i === N - 1) s.k = 0;
      const dk = s.k - s.kPrev;
      if (Math.abs(dk) > 1e-5) s.dirT = Math.sign(dk);
      s.kPrev = s.k;
    });
    kick();
  }

  // the springs: the hinge follows the scroll with weight; the free end leads it up and lags it down
  const KH = (2 * Math.PI * 1.45) ** 2, DH = 2 * 0.78 * 2 * Math.PI * 1.45;
  const KE = (2 * Math.PI * 2.0) ** 2, DE = 2 * 0.4 * 2 * Math.PI * 2.0;
  const PHI = BACK - FRONT, LEAD = 140 * DEG;
  function step(dt) {
    let moving = false;
    S.forEach((s) => {
      s.dir += (s.dirT - s.dir) * Math.min(1, dt * 7);
      const k = s.k, base = FRONT + PHI * (k * k * (3 - 2 * k)), lead = LEAD * Math.pow(Math.sin(Math.PI * k), 1.1) * s.dir;
      const tH = base - lead * 0.5, tE = base + lead * 0.5;
      s.vH += (KH * (tH - s.pH) - DH * s.vH) * dt; s.pH += s.vH * dt;
      s.vE += (KE * (tE - s.pE) - DE * s.vE) * dt; s.pE += s.vE * dt;
      // the stack and the board stop it: paper taps down with a small bounce
      if (s.pH < FRONT) { s.pH = FRONT; if (s.vH < 0) s.vH *= -0.15; }
      if (s.pH > BACK) { s.pH = BACK; if (s.vH > 0) s.vH *= -0.15; }
      if (s.pE < FRONT) { s.pE = FRONT; if (s.vE < 0) s.vE *= -0.3; }
      if (s.pE > BACK) { s.pE = BACK; if (s.vE > 0) s.vE *= -0.3; }
      const md = 150 * DEG;
      if (s.pE - s.pH > md) s.pE = s.pH + md; else if (s.pH - s.pE > md) s.pE = s.pH - md;
      if (Math.abs(s.vH) > 2e-3 || Math.abs(s.vE) > 2e-3 || Math.abs(tH - s.pH) > 5e-4 || Math.abs(tE - s.pE) > 5e-4) moving = true;
    });
    // a sheet never passes through the one turned before it
    for (let i = 1; i < N; i++) {
      const a = S[i - 1], b = S[i];
      const capH = a.pH >= BACK - 1e-4 ? BACK : Math.max(FRONT, a.pH - 1.2 * DEG);
      const capE = a.pE >= BACK - 1e-4 ? BACK : Math.max(FRONT, a.pE - 1.2 * DEG);
      if (b.pH > capH && b.pH > FRONT + 1e-4) { b.pH = capH; b.vH = Math.min(b.vH, a.vH); }
      if (b.pE > capE && b.pE > FRONT + 1e-4) { b.pE = capE; b.vE = Math.min(b.vE, a.vE); }
    }
    // the corner under the pointer (or the one-time hint) lifts; paper flicks back down
    const ct = Math.max(curl.t, hint);
    curl.v += (300 * (ct - curl.x) - 15 * curl.v) * dt; curl.x += curl.v * dt;
    if (curl.x < 0) { curl.x = 0; if (curl.v < 0) curl.v *= -0.25; }
    if (Math.abs(curl.v) > 1e-3 || Math.abs(ct - curl.x) > 1e-3) moving = true;
    return moving;
  }

  // ------------------------------------------------------------------------------------------------- drawing
  const occP = new Float32Array(17 * 4);
  function frame(now) {
    raf = 0;
    if (!visible || !printed || !linked || document.hidden || host.closest('[inert]')) return;
    const t = now / 1000, dt = Math.min(1 / 30, lastT ? t - lastT : 1 / 60);
    lastT = t;
    let busy = false;
    // two substeps keep the stiff springs steady at 30 fps too
    for (let i = 0; i < 2; i++) busy = step(dt / 2) || busy;

    // the intro: the calendar is set down on the paper, the sheets' ends lift with the jolt and settle
    let lift = 0, tilt = 0;
    if (introT === -2) introT = t;
    if (introT >= 0) {
      const u = t - introT;
      if (u < 0.5) { const f = u / 0.5; lift = 7 * (1 - f * f); tilt = 5 * (1 - f); busy = true; }
      else if (u < 0.74) { lift = 0.45 * Math.sin(Math.PI * (u - 0.5) / 0.24); busy = true; }
      if (u >= 0.5 && intro === 0) { intro = 1; S.forEach((s) => { if (s.pH < FRONT + 0.01) s.vE += 1.6 + 0.4 * Math.random(); }); busy = true; }
      if (u >= 0.74) introT = -1;
    }

    // which sheet is up: the first not yet over the top
    let a = 0;
    while (a < N - 1 && S[a].pH > Math.PI) a++;
    if (a !== active) { active = a; onActive && onActive(a); }
    // rings: the sheet that is up gets its ring drawn once the sheet before it is out of the way
    S.forEach((s, i) => {
      if (i === active) {
        const prev = S[i - 1];
        const clear = !prev || prev.pH > 230 * DEG;
        if (clear && introT < 0 && intro) s.revealT = 1;
      } else {
        const hidden = i > active ? S[active].pH < 100 * DEG : s.pH > 300 * DEG;
        if (hidden) { s.revealT = 0; s.reveal = 0; }
      }
      if (s.reveal < s.revealT) { s.reveal = Math.min(1, s.reveal + dt / 0.78); busy = true; if (s.reveal >= 1 && !armed) { armed = true; hintAt = t + 0.5; } }
    });
    if (hintAt && t > hintAt) { hintAt = 0; hint = 2.3; setTimeout(() => { hint = 0; kick(); }, 360); busy = true; }

    // camera (a breath of parallax with the pointer)
    par.x += (par.tx - par.x) * Math.min(1, dt * 4); par.y += (par.ty - par.y) * Math.min(1, dt * 4);
    if (Math.abs(par.tx - par.x) > 1e-3 || Math.abs(par.ty - par.y) > 1e-3) busy = true;
    const c = cam(); eye = c.e;
    VP = M.mul(FIT, M.mul(c.proj, c.view));
    const Mm = M.id();
    if (lift || tilt) {
      const r = tilt * DEG, cs = Math.cos(r), sn = Math.sin(r);
      // tipped forward a little about the front feet as it comes down
      const zf = (RW + L + MBOT) * Math.sin(AL);
      Mm[5] = cs; Mm[6] = sn; Mm[9] = -sn; Mm[10] = cs;
      Mm[13] = lift + sn * zf; Mm[14] = zf * (1 - cs);
    }

    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // the shadow on the paper
    gl.depthMask(false);
    gl.useProgram(pG.p);
    gl.uniformMatrix4fv(pG.u.uVP, false, VP);
    groundUniforms(lift);
    gl.bindVertexArray(groundVAO); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);

    // board and coil
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.useProgram(pO.p);
    gl.uniformMatrix4fv(pO.u.uVP, false, VP); gl.uniformMatrix4fv(pO.u.uM, false, Mm);
    gl.uniform3fv(pO.u.uL, LIGHT); gl.uniform3fv(pO.u.uEye, eye); gl.uniform1f(pO.u.uExpo, 1.12);
    gl.bindVertexArray(boardVAO); gl.drawElements(gl.TRIANGLES, boardCount, gl.UNSIGNED_SHORT, 0);

    // the sheets: the pad, then the stack (last first), turning sheets last
    gl.useProgram(pS.p);
    gl.uniformMatrix4fv(pS.u.uVP, false, VP); gl.uniformMatrix4fv(pS.u.uM, false, Mm);
    gl.uniform3fv(pS.u.uL, LIGHT); gl.uniform3fv(pS.u.uEye, eye); gl.uniform1f(pS.u.uExpo, 1.12);
    gl.uniform1i(pS.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    // every sheet's shape this frame
    let top = N - 1;                                          // the first sheet still lying on the stack
    for (let i = N - 1; i >= 0; i--) {
      const s = S[i];
      const tf = smooth(((s.pH - FRONT) / PHI - 0.35) / 0.3);
      s.h0 = s.h0f + (s.h0b - s.h0f) * tf;
      const atRest = Math.min(s.pH - FRONT, BACK - s.pH) / (10 * DEG);
      const restCurl = s.curl * (1 - clamp(atRest, 0, 1)) * (s.pH < Math.PI ? 1 : -1);
      profile(s.prof, s.pH, s.pE, restCurl);
      s.onStack = s.pH < FRONT + 0.3 * DEG && s.pE < FRONT + 1.5 * DEG;
      if (s.onStack) top = i;
    }
    // the turning sheet nearest the stack shades the stack
    let occ = null;
    for (let i = 0; i < N; i++) { const s = S[i]; if (!s.onStack && s.pH < BACK - 2 * DEG) occ = s; }
    let occStrength = 0;
    if (occ) {
      for (let j = 0; j < 17; j++) {
        const q = j * 2, ph = occ.prof[q * 4 + 2];
        occP[j * 4] = occ.prof[q * 4] + occ.h0 * Math.sin(ph); occP[j * 4 + 1] = occ.prof[q * 4 + 1] + occ.h0 * Math.cos(ph);
      }
      occStrength = smooth((occ.pE - FRONT) / (4 * DEG)) * (1 - smooth((occ.pH - 200 * DEG) / (60 * DEG)));
      gl.uniform4fv(pS.u.uOccP, occP);
    }
    const drawSheetMesh = (prof, h0, th, tex, slot, occOn, curlV, under, edgeAO, dark = 0) => {
      gl.uniform4fv(pS.u.uProf, prof);
      gl.uniform1f(pS.u.uSlotDark, dark);
      gl.uniform4f(pS.u.uSh, -W / 2, L, h0, th);
      gl.uniform1f(pS.u.uSlot, slot);
      gl.uniform4f(pS.u.uOcc, occOn ? occStrength : 0, -W / 2, W / 2, 0);
      gl.uniform4fv(pS.u.uCurl, curlV);
      gl.uniform4fv(pS.u.uUnder, under);
      gl.uniform1f(pS.u.uEdgeAO, edgeAO);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.bindVertexArray(sheetVAO); gl.drawElements(gl.TRIANGLES, sheetCount, gl.UNSIGNED_SHORT, 0);
    };
    const NOCURL = [0, 1, 0.672, 0.74], d0 = norm([1, 1.1, 0]), NONE = [0, 0, 0, 0];
    const cr = curl.x, curlV = cr > 0.002 ? [cr, Math.max(0.55, cr * 0.5), d0[0], d0[1]] : NOCURL;
    const underV = cr > 0.002 ? [cr, d0[0], d0[1], smooth(cr / 1.2)] : NONE;
    drawSheetMesh(pad.prof, T_PAD, T_PAD, padTex, pad.slot, !!occ, NOCURL, top === N - 1 ? underV : NONE, 0, 1);
    for (let i = N - 1; i >= 0; i--) {
      const s = S[i];
      if (s.onStack && i > top + 1) continue;                 // buried under two sheets: nothing of it shows
      const lift = i === top && !occ;                         // the corner lifts on the sheet that is up, at rest
      drawSheetMesh(s.prof, s.h0, T_S, texs[i], s.slot, s.onStack, lift ? curlV : NOCURL,
        i === top + 1 && !occ ? underV : NONE, s.onStack && i > top ? 0.22 : 0);
    }
    // the pen rings, on top of their sheets
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    for (let i = 0; i < N; i++) {
      const s = S[i];
      if (!inkVAO[i] || s.reveal <= 0) continue;
      if (s.onStack && i > top) continue;
      gl.uniform4fv(pS.u.uProf, s.prof);
      gl.uniform4f(pS.u.uSh, -W / 2, L, s.h0, T_S);
      gl.uniform4fv(pS.u.uCurl, i === top && !occ ? curlV : NOCURL);
      gl.uniform4f(pS.u.uOcc, 0, 0, 0, 0);
      gl.uniform4f(pS.u.uUnder, 0, 0, 0, 0);
      gl.uniform1f(pS.u.uEdgeAO, 0);
      const e = s.reveal, ease = e < 1 ? 1 - Math.pow(1 - e, 2.2) * (1 - 0.15 * e) : 1;
      gl.uniform4f(pS.u.uInk, ease, 0.0, 0.198, 0.215);
      gl.bindVertexArray(inkVAO[i]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, inkN[i]);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    if (busy) kick();
  }

  // the tent's shadow on the paper: its feet's contact, and the soft cast of the whole tent towards the back right
  const groundUniforms = (lift) => {
    const xl = -W / 2 - MS, xr = W / 2 + MS;
    const zf = (RW + L + MBOT) * Math.sin(AL), zb = -zf;
    const k = Cy / LIGHT[1], ox = -LIGHT[0] * k, oz = -LIGHT[2] * k;
    const pts = [[xl, zf], [xr, zf], [xr, zb], [xl, zb], [xl + ox, oz], [xr + ox, oz]];
    const hull = convexHull(pts);
    const arr = new Float32Array(16); hull.forEach((q, i) => { arr[i * 2] = q[0]; arr[i * 2 + 1] = q[1]; });
    gl.uniform2fv(pG.u.uHull, arr); gl.uniform1i(pG.u.uHN, hull.length);
    gl.uniform4f(pG.u.uFeet, xl, xr, zf, zb);
    gl.uniform4f(pG.u.uOff, ox, oz, Math.hypot(ox, oz), lift / 7);
    gl.uniform3f(pG.u.uShCol, 0.3, 0.12, 0.07);
    gl.uniform1f(pG.u.uShA, 0.78);
  };

  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  // ------------------------------------------------------------------------------------- pointer: lift a corner
  const corners = () => {
    const s = S[active];
    const q = [[0, -A], [W, -A], [W, L], [0, L]].map(([u, v]) => framePt(u, v, s.h0 ?? s.h0f, FRONT));
    const hr = cv.getBoundingClientRect();
    return q.map((pt) => { const c = M.apply(VP, pt); return [hr.left + (c[0] / c[3] * 0.5 + 0.5) * hr.width, hr.top + (0.5 - c[1] / c[3] * 0.5) * hr.height]; });
  };
  const inside = (x, y, q) => {
    let s = 0;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; const c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c !== 0) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } }
    return true;
  };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  function pointer(e) {
    if (e.pointerType === 'touch') return;
    const hr = host.getBoundingClientRect();
    par.tx = clamp((e.clientX - hr.left) / hr.width * 2 - 1, -1, 1); par.ty = clamp((e.clientY - hr.top) / hr.height * 2 - 1, -1, 1);
    const turning = S.some((s) => s.pH > FRONT + 2 * DEG && s.pH < BACK - 2 * DEG);
    const q = corners();
    hover = !turning && inside(e.clientX, e.clientY, q);
    if (hover) {
      const c = q[2], sw = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
      const near = 1 - clamp(Math.hypot(e.clientX - c[0], e.clientY - c[1]) / (sw * 0.55), 0, 1);
      curl.t = 0.9 + 2.6 * smooth(near);
    } else curl.t = 0;
    host.classList.toggle('rm-hover', hover);
    kick();
  }
  if (fine) {
    host.addEventListener('pointermove', pointer, { passive: true });
    host.addEventListener('pointerleave', () => { par.tx = par.ty = 0; curl.t = 0; hover = false; host.classList.remove('rm-hover'); kick(); });
  }
  host.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    if (!inside(e.clientX, e.clientY, corners())) return;
    if (active < N - 1) { curl.t = 0; onPick && onPick(active + 1); }
    else { curl.v += 18; kick(); }                       // the last sheet: the corner flicks, nothing is left to turn
  });

  // ------------------------------------------------------------------------------------------------- lifecycle
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) { lastT = 0; kick(); } }, { rootMargin: '10% 0px' });
  io.observe(host);
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('vz:menu', kick);
  const ro = new ResizeObserver(() => layout());
  ro.observe(host); ro.observe(box);
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); visible = false; }, false);
  cv.addEventListener('webglcontextrestored', () => location.reload(), false);

  // fonts: print once the page's two faces are in (or after a wait, in whatever the browser has; and print again the
  // moment they do come: the rings are refitted to the new ink). document.fonts.check() is not trusted for this:
  // WebKit answers true for faces it has not loaded yet.
  let fontsReady = false, fontsIn = false;
  const faces = [`500 64px "Red Hat Display"`, `500 64px "Red Hat Mono"`];
  const fontLoads = Promise.all(faces.map((f) => document.fonts.load(f))).then((r) => { fontsIn = r.every((x) => x.length > 0); }, () => {});
  Promise.race([fontLoads, new Promise((r) => setTimeout(r, 2200))]).then(() => {
    const early = fontsIn;
    fontsReady = true; printed = false; layout();
    if (!early) fontLoads.then(() => { if (fontsIn) { printed = false; texW = 0; layout(); } });
  });

  return {
    canvas: cv,
    setProgress,
    layout,
    start() { introT = -2; intro = 0; kick(); },
    get active() { return active; },
    get printed() { return printed; },
    corners: () => corners(),
    debug: () => ({ S: S.map((s) => ({ pH: s.pH / DEG, pE: s.pE / DEG, k: s.k, reveal: s.reveal, ring: s.ring, ringFit: s.ringFit })), active, texW, fontsIn, curl: curl.x, fit: FIT[0] }),
  };
}

function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop();
  return lo.concat(up);
}
