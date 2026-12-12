// VIBEZ · Paper Studio · token-utility.html, the lead: the token rolls.
//
// The brass and teal enamel coin (matcaps rendered from the film’s materials under S19’s
// light, img/token/matcap-brass*.webp) stands on its edge on the rose paper, big. Round its rim, raised like a coin's
// legend, are the token's four uses: REWARDS at the top, APP, AI and BOOK TRAVEL a quarter turn apart. As the chapters
// are read the coin rolls along the paper, and a quarter turn of a coin of radius 1 is exactly pi/2 of paper: so each
// chapter rolls it one quarter turn, and the next use rolls up to the top as the coin reaches that use's mark. Its field
// is a window: the use's film is seen through it, the films lie side by side behind it like a strip, so the window
// passes from one to the next in step with the roll; when the coin stops, the film's action plays once (the shop
// stocks its shelves, the plane flies in), then its rest loops. Scrolling back rolls it back. Four turns make a whole
// turn: Book travel's "Turn trips into tokens" is Rewards again.
//
// Scroll moves a target; the coin follows it on a spring (it has weight: it overshoots a little and rolls back), and if
// the scroll stops half way between two uses it rolls on to the nearer one. When it arrives it rocks once on its edge.
// The camera follows it along the paper with a little lag, and the pencil marks on the paper pass under it.
//
// One WebGL2 canvas, no library. The shadow is worked out, not drawn: each point of the paper looks towards the window
// light (upper left, the film's kit.light 'day') and asks how far its ray passes from the coin's disc; the soft edge
// widens with the distance, so it is sharp at the foot and soft further off, falling right and back. Only one film
// decodes at a time; nothing is drawn while the coin is still and no film plays, or while the stage is off screen.
// Reduced motion: no roll; the coin turns to the use being read at once and shows its film's rest still.
// Without WebGL2: the four films as round stills (.ut-still). Test hooks: window.__ut.{state(), go(s)}, ?utfps=1.
import { initPage, reduced, embed } from './token-pages.js';
import DEPTH from './fx-depth-data.js';
import { compile } from './settle.js';

initPage();
const Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const D2R = Math.PI / 180;
const QUARTER = Math.PI / 2;          // a quarter turn rolls a coin of radius 1 this far

const section = document.querySelector('.ut');
const head = section.querySelector('.ut-head');
const stage = section.querySelector('.ut-stage');
const cv = stage.querySelector('.ut-gl');
const track = stage.querySelector('.ut-track');
const marks = [...stage.querySelectorAll('.ut-mark')];
const chapters = [...section.querySelectorAll('.ut-ch')];
const heads = chapters.map((c) => c.querySelector('h2'));
const index = [...section.querySelectorAll('.ut-index a')];
const SITE = new URL('../../assets/film/site/', import.meta.url).href;
const IMG = new URL('../img/token/', import.meta.url).href;

// the four films, and where each sits in the round field: cy = the height in the film (0 bottom, 1 top) at the field's
// centre, k = zoom (1: the film's width spans the field). Their subjects are not all in the middle of the frame.
const FILMS = [
  { id: 'points', cy: 0.37, k: 1.0 },
  { id: 'shop', cy: 0.52, k: 1.0 },
  { id: 'nearby', cy: 0.49, k: 1.08 },
  { id: 'flight', cy: 0.5, k: 1.0 },
];
const N = FILMS.length;
// five stops: the four uses, then Rewards again. Book travel's last item is "Turn trips into tokens": as it is read the
// coin rolls its fifth quarter turn, REWARDS comes back to the top and the coins land again (the loop closes).
const NS = N + 1;
const FI = (i) => ((i % N) + N) % N;   // the film (and use) at a stop
const lastItem = chapters[N - 1].querySelector('.ut-items li:last-child');
const anchors = [...heads, lastItem.querySelector('h3')];
const targets = [...chapters, lastItem];

// ------------------------------------------------------------------------------------------------ the coin's shape
// the film's coin is r 0.41, 0.1 thick (kit.vcoin); here r = 1. A lathe profile (r, z), z towards the camera.
const TH = 0.244, HZ = TH / 2;
const FIELD = 0.6;                    // the window (the film), recessed
const BAND = [0.675, 0.885];          // the flat band that carries the legend
const BANDZ = 0.44 * HZ;
// the band falls away a little towards the rim, as a coin's does, so the window light runs round it instead of lying flat
const BAND_FALL = 0.03;
const bandZ = (r) => BANDZ - BAND_FALL * ((r - BAND[0]) / (BAND[1] - BAND[0]));
const LEG_R = 0.782, LEG_H = 0.078;   // the legend's centre line and cap height
const ELEV = 11 * D2R, FOVY = 18 * D2R;
const LIGHT = norm([-0.666, 0.557, 0.497]);   // towards the window (the token home's, kit.light day)
const WORDS = [['REWARDS', 90], ['APP', 180], ['AI', 270], ['BOOK TRAVEL', 360]];
// the line the coin rolls along is turned a little on the paper, so the coin shows its edge and the marks recede
const YAW = (+(Q.get('utyaw') ?? 16)) * D2R;
const DIR = [Math.cos(YAW), 0, -Math.sin(YAW)], FACE = [Math.sin(YAW), 0, Math.cos(YAW)];
const along = (d, f = 0) => [DIR[0] * d + FACE[0] * f, 0, DIR[2] * d + FACE[2] * f];
// a word at local angle phi is at the top after the coin has rolled phi - 90 degrees clockwise, i.e. at station i

function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }
function smoothProfile(pts, n = 4) {   // Catmull-Rom through the points (the token home's smoothProfile, by the kit)
  const P = [pts[0], ...pts, pts[pts.length - 1]], out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function coinMesh(seg = 220) {
  const F = FIELD;
  // the front half, from the field's edge out over the bead, the band, the border and down the edge
  const front = [
    [F, 0.16 * HZ], [F + 0.008, 0.2 * HZ], [F + 0.022, 0.38 * HZ], [F + 0.04, 0.52 * HZ], [F + 0.062, 0.48 * HZ],
    ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [BAND[0] + (BAND[1] - BAND[0]) * k, bandZ(BAND[0] + (BAND[1] - BAND[0]) * k)]),
    [0.905, 0.48 * HZ], [0.925, 0.56 * HZ], [0.95, 0.57 * HZ], [0.978, 0.52 * HZ], [0.996, 0.36 * HZ], [1, 0.12 * HZ], [1, 0],
  ];
  const sm = smoothProfile(front, 4);
  // keep the band true (the smoothing bows it a hair)
  for (const p of sm) if (p[0] > BAND[0] + 0.004 && p[0] < BAND[1] - 0.004) p[1] = bandZ(p[0]);
  const prof = [...sm, ...sm.slice(0, -1).reverse().map(([r, z]) => [r, -z])];
  const np = prof.length;
  // normals in the (r, z) plane from the tangent: n = (-dz, dr) (outwards along the way the profile runs)
  const nr = prof.map((_, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(np - 1, i + 1)];
    const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1;
    return [-dz / l, dr / l];
  });
  const pos = new Float32Array(np * (seg + 1) * 3), nor = new Float32Array(np * (seg + 1) * 3);
  let k = 0;
  for (let s = 0; s <= seg; s++) {
    const a = (s / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    for (let i = 0; i < np; i++, k += 3) {
      pos[k] = prof[i][0] * c; pos[k + 1] = prof[i][0] * sn; pos[k + 2] = prof[i][1];
      nor[k] = nr[i][0] * c; nor[k + 1] = nr[i][0] * sn; nor[k + 2] = nr[i][1];
    }
  }
  const idx = new Uint32Array(seg * (np - 1) * 6);
  let j = 0;
  for (let s = 0; s < seg; s++) for (let i = 0; i < np - 1; i++) {
    const a = s * np + i, b = (s + 1) * np + i;
    idx[j++] = a; idx[j++] = a + 1; idx[j++] = b; idx[j++] = b; idx[j++] = a + 1; idx[j++] = b + 1;
  }
  return { pos, nor, idx };
}
function discMesh(r, seg = 128) {
  const pos = new Float32Array((seg + 2) * 2);
  for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2; pos[2 + s * 2] = r * Math.cos(a); pos[3 + s * 2] = r * Math.sin(a); }
  return pos;
}

// ------------------------------------------------------------------------------------------------ matrices (column major)
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  T: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
  RX: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  RY: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  RZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); },
  look(e, c, u) {
    const z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]);
    const x = norm([u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  },
  m3: (m) => new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]),
  apply(m, v) { return [0, 1, 2, 3].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]); },
};

// ------------------------------------------------------------------------------------------------ shaders
const VS_COIN = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uP, uV, uM;
out vec3 vLocal; out vec3 vNor; out vec3 vView;
void main() {
  vec4 v = uV * uM * vec4(aPos, 1.0);
  vView = v.xyz; vLocal = aPos;
  vNor = aNor;                       // (object space: the legend tilts it, then uNM takes it to the view)
  gl_Position = uP * v;
}`;
const FS_COIN = `#version 300 es
precision highp float;
in vec3 vLocal; in vec3 vNor; in vec3 vView;
uniform sampler2D uCap, uCapHi, uLeg;
uniform mat3 uNM;
uniform vec4 uBand;     // r0, r1, z above which the band is the front, the legend texture's half extent
uniform float uRelief, uTexel;
out vec4 o;
vec3 cap(sampler2D t, vec3 n) {
  vec3 vd = normalize(-vView);
  vec3 x = normalize(vec3(vd.z, 0.0, -vd.x)); vec3 y = cross(vd, x);
  return texture(t, vec2(dot(x, n), dot(y, n)) * 0.495 + 0.5).rgb;
}
void main() {
  vec3 nb = normalize(vNor);
  float hi = 0.0, ao = 1.0;
  float r = length(vLocal.xy);
  if (vLocal.z > uBand.z && r > uBand.x && r < uBand.y) {
    vec2 uv = vLocal.xy / (2.0 * uBand.w) + 0.5;
    vec2 e = vec2(uTexel, 0.0);
    vec4 L = texture(uLeg, uv);
    float hl = texture(uLeg, uv - e.xy).r, hr = texture(uLeg, uv + e.xy).r;
    float hd = texture(uLeg, uv - e.yx).r, hu = texture(uLeg, uv + e.yx).r;
    // the letters' tops are flat (the band's own slope), their shoulders lean out
    nb = normalize(nb + vec3(-(hr - hl) * uRelief, -(hu - hd) * uRelief, 0.0));
    hi = smoothstep(0.62, 0.98, L.r);
    ao = 1.0 - 0.36 * clamp(L.g - L.r * 1.4, 0.0, 1.0);
  }
  // a turned finish: faint concentric rings catch the light a little differently (the coin's satin)
  if (vLocal.z > 0.0 && r < 0.9) {
    float k = sin(r * 173.0) * 0.6 + sin(r * 61.0 + 1.7) * 0.4;
    nb = normalize(nb + vec3(vLocal.xy / max(r, 1e-3) * k * 0.018, 0.0));
  }
  vec3 n = normalize(uNM * nb);
  vec3 c = mix(cap(uCap, n), cap(uCapHi, n) * 1.04, hi) * ao;
  // A cut brass scale and gilded lettering surround the film. Evaluate the
  // engraving in the coin’s local coordinates so it rolls with the rim.
  if (vLocal.z > 0.0 && r > .653 && r < .917) {
    float a = atan(vLocal.y,vLocal.x);
    float wave = .5+.5*cos(a*128.+sin(r*96.)*1.6);
    float index = smoothstep(.47,.49,abs(fract(a*22.9183)-.5));
    float track = step(.867,r)*step(r,.901)*index;
    float gilt = 1.-smoothstep(.002,.005,min(abs(r-.67),abs(r-.906)));
    vec3 lacquer = vec3(.022,.268,.275)*(.75+.6*n.y+.54*c.g+.039*wave+.15*vLocal.y);
    lacquer += vec3(.045,.15,.142)*pow(max(0.,dot(n,normalize(vec3(.1,.45,1.)))),12.);
    vec3 letters = mix(vec3(1.,.79,.52),vec3(1.,.925,.76),c.g);
    c = mix(lacquer*ao,letters,max(hi,max(track,gilt)));
  }
  o = vec4(c, 1.0);
}`;
const VS_FIELD = `#version 300 es
layout(location=0) in vec2 aPos;
uniform mat4 uP, uV, uM;
out vec2 vXY;
void main() { vXY = aPos; gl_Position = uP * uV * uM * vec4(aPos, 0.0, 1.0); }`;
const FS_FIELD = `#version 300 es
precision highp float;
in vec2 vXY;
uniform sampler2D uA, uB;      // the two films' pictures (uploaded flipped: v = 0 at the bottom)
uniform sampler2D uDA, uDB;    // their depth (fx-depth's maps: one byte a pixel, rows from the top)
uniform vec3 uCA, uCB;         // cy, k, (unused)
uniform float uPush, uF, uGap;
uniform vec2 uL;               // towards the light, on the face
// the parallax, as js/fx-depth.js draws a print: per film, the two depth tiles (atlas uv: offset, size) and their
// blend, the turn point, the travel (picture uv per unit of depth - pivot), the overscan, the search's steps
uniform vec4 uTA0, uTA1, uTB0, uTB1;
uniform float uMA, uMB, uPvA, uPvB, uZA, uZB;
uniform vec2 uVA, uVB;
uniform int uSA, uSB;
out vec4 o;
float dep(sampler2D d, vec4 t0, vec4 t1, float m, vec2 p) {
  p = clamp(p, vec2(0.0), vec2(1.0));
  return mix(texture(d, t0.xy + p * t0.zw).r, texture(d, t1.xy + p * t1.zw).r, m);
}
// the picture at p (picture uv, (0, 0) at the top left), seen from the eye: fx-depth's search, from the nearest depth
// to the farthest along the eye's offset, the first surface met, then two secant steps (near things cover what is
// behind them; edges never stretch)
vec3 pom(sampler2D col, sampler2D d, vec4 t0, vec4 t1, float m, vec2 V, float pivot, int steps, vec2 p, vec2 gx, vec2 gy) {
  vec2 s = p;
  if (dot(V, V) > 1e-10) {
    float h0 = 1.0;
    vec2 s0 = p - (h0 - pivot) * V;
    float f0 = dep(d, t0, t1, m, s0) - h0;
    s = s0;
    if (f0 < 0.0) {
      for (int i = 1; i <= 24; i++) {
        if (i > steps) break;
        float h = 1.0 - float(i) / float(steps);
        vec2 si = p - (h - pivot) * V;
        float fi = dep(d, t0, t1, m, si) - h;
        if (fi >= 0.0) {
          float t = f0 / (f0 - fi);
          float hm = mix(h0, h, t);
          vec2 sm = p - (hm - pivot) * V;
          float fm = dep(d, t0, t1, m, sm) - hm;
          if (fm < 0.0) { h0 = hm; f0 = fm; } else { h = hm; fi = fm; }
          t = f0 / (f0 - fi);
          s = p - (mix(h0, h, t) - pivot) * V;
          break;
        }
        h0 = h; f0 = fi; s = si;
      }
    }
  }
  s = clamp(s, vec2(0.0), vec2(1.0));
  return textureGrad(col, vec2(s.x, 1.0 - s.y), vec2(gx.x, -gx.y), vec2(gy.x, -gy.y)).rgb;
}
// a point of the field (field units) -> that film's picture uv, (0, 0) at the top left; zoom: fx-depth's overscan,
// about the middle of what the field shows
vec2 pic(vec3 c, vec2 xy, float zoom) {
  float w = 2.0 * uF * c.y;
  vec2 p = vec2(0.5 + xy.x / w, 1.0 - (c.x + xy.y / (w * 16.0 / 9.0)));
  vec2 mid = vec2(0.5, 1.0 - c.x);
  return mid + (p - mid) * zoom;
}
void main() {
  // the films lie side by side behind the coin like prints on the paper, a strip of paper between them
  float D = 2.0 * uF + uGap;
  vec2 a = vXY + vec2(uPush * D, 0.0);
  vec2 pa = pic(uCA, a, uZA), pb = pic(uCB, a - vec2(D, 0.0), uZB);
  vec2 gxa = dFdx(pa), gya = dFdy(pa), gxb = dFdx(pb), gyb = dFdy(pb);   // (undisplaced footprints: no blurred seams)
  vec3 col;
  if (a.x < uF) col = pom(uA, uDA, uTA0, uTA1, uMA, uVA, uPvA, uSA, pa, gxa, gya);
  else if (a.x > uF + uGap) col = pom(uB, uDB, uTB0, uTB1, uMB, uVB, uPvB, uSB, pb, gxb, gyb);
  else {
    float t = (a.x - uF) / uGap;                  // the print on the left shades the paper beside it (the light is left)
    col = vec3(0.80, 0.52, 0.44) * (1.0 - 0.38 * exp(-t * 7.0)) * (1.0 + 0.05 * smoothstep(0.75, 1.0, t));
  }
  // the recess: the rim shades the field's edge, most where it stands between the field and the window
  float r = length(vXY), e = uF - r;
  vec2 dir = vXY / max(r, 1e-4);
  float toL = max(0.0, dot(dir, uL));
  float sh = (1.0 - smoothstep(0.0, 0.03 + 0.085 * toL, e)) * (0.14 + 0.46 * toL);
  float ao = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.05, e));
  o = vec4(col * (1.0 - sh) * ao, 1.0);
}`;
const VS_FLOOR = `#version 300 es
layout(location=0) in vec2 aPos;
uniform mat4 uP, uV; uniform vec4 uRect;
out vec3 vW;
void main() {
  vec3 w = vec3(mix(uRect.x, uRect.z, aPos.x * 0.5 + 0.5), 0.0, mix(uRect.y, uRect.w, aPos.y * 0.5 + 0.5));
  vW = w; gl_Position = uP * uV * vec4(w, 1.0);
}`;
const FS_FLOOR = `#version 300 es
precision highp float;
in vec3 vW;
uniform vec3 uC, uN, uLd, uFoot, uTint;
uniform vec2 uDir;
uniform float uR, uK;
out vec4 o;
void main() {
  float a = 0.0;
  float t = dot(uC - vW, uN) / dot(uLd, uN);
  if (t > 0.0) {
    vec3 q = vW + t * uLd;
    float d = length(q - uC) - uR;
    float w = 0.018 + t * 0.085;
    a = (1.0 - smoothstep(-w, w, d)) * mix(0.5, 0.16, clamp(t / 3.2, 0.0, 1.0));
  }
  vec2 f0 = vW.xz - uFoot.xz;
  vec2 f = vec2(dot(f0, uDir), dot(f0, vec2(-uDir.y, uDir.x)));
  float dc = length(vec2(max(abs(f.x) - 0.16, 0.0), f.y * 1.4));
  float c = exp(-dc * dc / 0.006) * 0.5 + exp(-dc * dc / 0.05) * 0.12;
  float al = (1.0 - (1.0 - a) * (1.0 - c)) * uK;
  o = vec4(uTint * al, al);
}`;

// ------------------------------------------------------------------------------------------------ state
const G = { W: 0, H: 0, dpr: 1, R: 200, cx: 0, cy: 0, phone: false };
const S = {
  s: 0, v: 0, goal: 0, target: 0,      // the coin's place in uses (0 Rewards ... 3 Book travel), its speed, where it is going
  camX: 0, lean: 0, wob: null, peak: 0, // the camera's x (world), the coin's lean towards the camera, the rock on arrival
  intro: null, lastScroll: 0, trace: null, drawT: 0, active: -1, visible: true, dirty: true, t: 0, hold: null,
};
const vids = [];
let gl = null, live = false;

// ------------------------------------------------------------------------------------------------ fallback
const still = [...stage.querySelectorAll('.ut-still li')];
function setStill(i) { still.forEach((li, k) => li.classList.toggle('is-on', k === i)); }
function setIndex(i) {                 // (i: the stop)
  index.forEach((a, k) => a.classList.toggle('is-on', k === FI(i)));
  marks.forEach((m, k) => m.classList.toggle('is-on', k === i));
}

// ------------------------------------------------------------------------------------------------ WebGL
function setupGL() {
  gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl || Q.get('utgl') === '0') return false;
  // (11 Dec, the speed pass) the three programs link off the main thread (KHR_parallel_shader_compile, js/settle.js):
  // asking for their status at once held the page's first task for the GPU (0.1-0.6 s measured). Nothing is drawn until
  // they are linked (G.linked), and the coin fades in only once they are, with its metal and its legend (start())
  const prog = (vs, fs) => compile(gl, vs, fs).then((p) => {
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  });
  G.linked = false;
  G.linking = Promise.all([prog(VS_COIN, FS_COIN), prog(VS_FIELD, FS_FIELD), prog(VS_FLOOR, FS_FLOOR)]).then(([c, f, l]) => {
    G.coin = c; G.field = f; G.floor = l; G.linked = true; S.dirty = true;
  });
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  // the coin
  const m = coinMesh();
  G.coinVao = gl.createVertexArray(); gl.bindVertexArray(G.coinVao);
  buf(m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  buf(m.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  buf(m.idx, gl.ELEMENT_ARRAY_BUFFER); G.coinN = m.idx.length;
  // the field (a disc a hair bigger than the window, under the rim's inner wall)
  G.discVao = gl.createVertexArray(); gl.bindVertexArray(G.discVao);
  const d = discMesh(FIELD + 0.006); buf(d); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); G.discN = d.length / 2;
  // the paper under it (a quad, placed by uRect)
  G.quadVao = gl.createVertexArray(); gl.bindVertexArray(G.quadVao);
  buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  // textures: a grey pixel until each picture arrives
  const blank = (rgb = [180, 120, 100]) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...rgb, 255])); return t; };
  G.cap = blank([214, 150, 124]); G.capHi = blank([232, 170, 146]); G.leg = blank([0, 0, 0]);
  G.posters = FILMS.map(() => blank());
  // Sampling state belongs to the texture and survives frame uploads.
  G.videoTex = FILMS.map(() => {
    const tex = blank();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  });
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  G.noDepth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.noDepth);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
  G.showing = FILMS.map(() => false);   // the video texture holds a frame of this visit (else the poster shows)
  G.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  return true;
}
function upload(t, src, mip = true) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}
const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });

// the legend, as a height map on the face: R the letters (with a soft shoulder, for their bevel), G a wide blur of
// them (the shade the band takes round their feet)
const LEG_S = 2048, LEG_E = 0.92, LEG_FONT = '650 80px "Red Hat Display"';
let legendInFont = false;
async function drawLegend() {
  try { await Promise.race([document.fonts.load(LEG_FONT), new Promise((r) => setTimeout(r, 2500))]); } catch (_) { /* the fallback face */ }
  legendInFont = document.fonts.check(LEG_FONT);
  const c = document.createElement('canvas'); c.width = c.height = LEG_S;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, LEG_S, LEG_S);
  const px = LEG_S / (2 * LEG_E), mid = LEG_S / 2, cap = LEG_H * px;
  x.font = `650 ${(cap / 0.7).toFixed(1)}px "Red Hat Display", "Helvetica Neue", Arial, sans-serif`;
  x.textBaseline = 'alphabetic';
  const track = 0.2 * cap / 0.7, rpx = LEG_R * px;
  const pass = (color, blur) => {
    x.fillStyle = color; x.shadowColor = color; x.shadowBlur = blur;
    for (const [word, deg] of WORDS) {
      const ws = [...word].map((ch) => x.measureText(ch).width);
      const L = ws.reduce((a, b) => a + b, 0) + track * (ws.length - 1);
      let a = deg * D2R + (L / 2) / rpx;         // the word's first letter, then clockwise
      [...word].forEach((ch, i) => {
        const ac = a - (ws[i] / 2) / rpx;
        x.save();
        x.translate(mid + rpx * Math.cos(ac), mid - rpx * Math.sin(ac));
        x.rotate(Math.PI / 2 - ac);
        x.fillText(ch, -ws[i] / 2, cap / 2);
        x.restore();
        a -= (ws[i] + track) / rpx;
      });
    }
    // a raised dot between the words
    for (const deg of [45, 135, 225, 315]) {
      const a = deg * D2R;
      x.beginPath(); x.arc(mid + rpx * Math.cos(a), mid - rpx * Math.sin(a), cap * 0.13, 0, Math.PI * 2); x.fill();
    }
  };
  pass('#f00', cap * 0.11);
  x.globalCompositeOperation = 'lighter';
  pass('#0f0', cap * 0.42);
  upload(G.leg, c);
  S.dirty = true;
}

// ------------------------------------------------------------------------------------------------ the films
function filmSrc(v, i, kind) {
  const url = `${SITE}${FILMS[i].id}-${kind}.mp4`;
  const enc = window.VZ?.films?.enc;
  if (!enc) return url;
  v.dataset.enc = '';
  return enc(v, url);
}
function makeVideos() {
  FILMS.forEach((f, i) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'none';
    v._i = i; v._kind = null;
    v.addEventListener('ended', () => { if (v._kind === 'act') setFilm(v, 'rest', true); });
    vids.push(v);
  });
}
// the 1080 cards where the field is drawn across more than 800 device pixels (as site.js decides for prints), never
// where only H.264 is decoded (the hd folder has AV1 and HEVC only)
function decideTier() {
  const probe = document.createElement('video'); probe._hd = false;
  const e = filmSrc(probe, 0, 'rest');
  const hdOk = /\.(av1|hevc)\.mp4$/.test(e);
  const need = 2 * FIELD * G.R * Math.min(2, devicePixelRatio || 1) > 800 && !navigator.connection?.saveData;
  vids.forEach((v) => { if (v._hd === undefined) v._hd = hdOk && need; });
}
// (site.js decides the encode within a moment of load; a film asked for before that waits for it, 1.6 s at most)
let encKnown = false;
const encReady = Promise.race([window.VZ?.films?.ready || Promise.resolve(), new Promise((r) => setTimeout(r, 1600))]).then(() => { encKnown = true; });
let tiered = false;
function setFilm(v, kind, play) {
  if (!encKnown) { encReady.then(() => setFilm(v, kind, play && S.active >= 0 && FI(S.active) === v._i)); return; }
  if (!tiered) { tiered = true; decideTier(); }
  if (v._kind !== kind) { v._kind = kind; v.loop = kind === 'rest'; v.src = filmSrc(v, v._i, kind); v.preload = 'auto'; }
  if (play && S.visible && S.active >= 0 && FI(S.active) === v._i) { const p = v.play(); if (p) p.catch(() => {}); }
}
function arrive(i) {
  if (S.active === i) return;
  S.active = i;
  setIndex(i); setStill(FI(i));
  vids.forEach((v, k) => { if (k !== FI(i) && !v.paused) v.pause(); });
  if (reduced || !live) return;
  PX.arrive(FI(i));
  const v = vids[FI(i)];
  // each arrival plays the use's action from its start (its first frame is the poster that was showing)
  if (v._kind !== 'act') setFilm(v, 'act', false);
  try { v.currentTime = 0; } catch (_) { /* not loaded yet */ }
  if (S.visible) setFilm(v, 'act', true);
}
function leave() {
  if (S.active < 0) return;
  const v = vids[FI(S.active)];
  if (!v.paused) v.pause();
  S.active = -1;
}
// a new frame of the playing film goes to its texture
function watchFrames(v) {
  if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return;
  const cb = (_, meta) => { v._fresh = true; v._mt = meta && meta.mediaTime; S.dirty = true; v.requestVideoFrameCallback(cb); };
  v.requestVideoFrameCallback(cb);
}

// ------------------------------------------------------------------------------------------------ the parallax
// (8 Dec, Adrian: "add the 3D parallax to those if it's not hard nor performance heavy".) The films in the coin move in
// 3D as the site's other film prints do (js/fx-depth.js): the same depth maps, rendered from the film's own Blender
// scenes (img/fx-depth/<id>-act|rest|loop.webp, js/fx-depth-data.js), the same turn point a little behind the subject,
// the same travel and overscan, the same search in the shader. fx-depth's constants are not exported, so they are
// mirrored here (AMP is main's of 7 Dec); its maps are decoded by its own worker (js/fx-depth-worker.js). Desktop: the
// pointer over the coin's field turns the film fully, anywhere else on the page two fifths as much, eased. Touch: the
// field's place on the screen and a slow drift, or the phone's tilt where the browser already sends it. During a
// film's action the depth eases out (things fly and morph); it comes back on the frame the action ends on. Not with
// reduced motion or ?embed (as fx-depth), nor with ?fxd=off or ?utpx=0.
const FXD = Q.get('fxd') || '';
const PX_ON = !reduced && !embed && FXD !== 'off' && Q.get('utpx') !== '0';
const AMP = 0.055 * (+FXD > 0 ? +FXD : 1), BEHIND = 0.12, COVER = 0.45, OFFPRINT = 0.4, LOOPF = 90, DTW = 360, DTH = 640, BANDR = 640;
const DIMG = new URL('../img/fx-depth/', import.meta.url).href;
const hoverPx = matchMedia('(hover: hover) and (pointer: fine)').matches;
const PX = (() => {
  const maps = new Map();        // url -> { t, w, h, row, px, ready, used }
  const filling = [];
  const st = FILMS.map(() => ({ url: null, t0: null, t1: null, mix: 0, action: false, amp: 0, video: false }));
  let worker = null, wid = 0;
  const waiting = new Map();
  const eye = { x: 0, y: 0, tx: 0, ty: 0 };
  let pxX = -1, pxY = -1, pIn = false, tilt = null, tb = 0, tg = 0, tiltAt = 0;
  const on = PX_ON && !!window.Worker && !!window.OffscreenCanvas;
  // (fx-depth's own worker decodes the maps, made when the first map is needed: never without WebGL)
  const getWorker = () => {
    if (worker !== null || !on) return worker;
    try {
      worker = new Worker(new URL('./fx-depth-worker.js', import.meta.url));
      worker.onmessage = (e) => { const m = waiting.get(e.data.id); waiting.delete(e.data.id); if (m) got(m, e.data); };
      worker.onerror = () => { worker = false; };
    } catch (_) { worker = false; }
    return worker;
  };
  if (on) {
    if (hoverPx) {
      addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; pxX = e.clientX; pxY = e.clientY; pIn = true; S.dirty = true; run(); }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { pIn = false; S.dirty = true; run(); });
      addEventListener('blur', () => { pIn = false; S.dirty = true; });
    } else {
      addEventListener('deviceorientation', (e) => {
        if (e.beta === null || e.gamma === null) return;
        const now = performance.now();
        if (!tilt) { tb = e.beta; tg = e.gamma; }
        const k = Math.min(1, (now - tiltAt) / 2500); tb += (e.beta - tb) * k * 0.5; tg += (e.gamma - tg) * k * 0.5;
        tilt = { x: clamp((e.gamma - tg) / 12, -1, 1), y: clamp((e.beta - tb) / 12, -1, 1) }; tiltAt = now;
      }, { passive: true });
    }
  }
  const got = (m, d) => {
    if (d.error || !d.px || !gl) { m.failed = true; return; }
    m.w = d.w; m.h = d.h; m.px = d.px; m.row = 0;
    m.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, m.w, m.h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    filling.push(m); S.dirty = true; run();
  };
  const need = (url) => {
    let m = maps.get(url);
    if (!m) { m = { ready: false, used: 0 }; maps.set(url, m); const wk = getWorker(); if (wk) { const id = ++wid; waiting.set(id, m); wk.postMessage({ id, url }); } else m.failed = true; }
    m.used = performance.now();
    return m.ready ? m : null;
  };
  // a band of rows a frame goes up (a whole atlas at once is 4-9 MB: a dropped frame)
  const fill = () => {
    const m = filling[0];
    if (!m) return false;
    const rows = Math.min(BANDR, m.h - m.row);
    gl.bindTexture(gl.TEXTURE_2D, m.t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.row, m.w, rows, gl.RED, gl.UNSIGNED_BYTE, m.px.subarray(m.row * m.w, (m.row + rows) * m.w));
    m.row += rows;
    if (m.row >= m.h) { m.ready = true; m.px = null; filling.shift(); }
    return true;
  };
  // the loops of films far from the coin are let go on a phone (the GPU's memory: 4-9 MB each)
  const sweep = () => {
    if (hoverPx) return;
    const near = new Set([FI(Math.floor(S.s)), FI(Math.ceil(S.s))].map((i) => FILMS[i].id));
    for (const [url, m] of maps) if (m.ready && url.endsWith('-loop.webp') && ![...near].some((id) => url.endsWith(`/${id}-loop.webp`)) && performance.now() - m.used > 4000) { gl.deleteTexture(m.t); maps.delete(url); }
  };
  const still = (i, kind) => `${DIMG}${FILMS[i].id}-${kind}.webp`;
  // what film i's picture in the field is now, as fx-depth's state(): its poster (the action's first frame), or the
  // video frame last uploaded: the action under way (no depth), the action ended (the rest's first frame), the rest
  // loop's frame on its eased clock (two tiles of the loop's map and their blend)
  const posterState = (i) => { const s = st[i], d = DEPTH[FILMS[i].id]; s.url = d && d.act ? still(i, 'act') : still(i, 'rest'); s.t0 = s.t1 = null; s.mix = 0; s.action = false; s.video = false; };
  const frame = (i, v) => {
    const s = st[i], d = DEPTH[FILMS[i].id];
    if (!d) return;
    s.t0 = s.t1 = null; s.mix = 0; s.action = false; s.video = true;
    if (v._kind === 'act') { if (v.ended) s.url = still(i, 'rest'); else { s.action = true; } return; }
    const t = typeof v._mt === 'number' ? v._mt : v.currentTime;
    const k = ((Math.round(t * 30) % LOOPF) + LOOPF) % LOOPF, n = d.n;
    if (k === 0 || n < 2) { s.url = still(i, 'rest'); return; }
    const x = (n - 1) * (1 - Math.cos(2 * Math.PI * k / LOOPF)) / 2, a = Math.min(Math.floor(x), n - 2);
    s.url = `${DIMG}${FILMS[i].id}-loop.webp`; s.t0 = a; s.t1 = a + 1; s.mix = x - a;
  };
  const tile = (m, i) => {
    if (i === null) return [0, 0, 1, 1];
    const cols = Math.round(m.w / DTW), tw = DTW / m.w, th = DTH / m.h;
    return [(i % cols) * tw, Math.floor(i / cols) * th, tw, th];
  };
  return {
    on,
    // the films' first pictures: each action's first frame (its map is small); a film the coin comes to: its rest and
    // its loop, fetched while its action plays
    start() { if (!on) return; FILMS.forEach((f, i) => { posterState(i); need(st[i].url); }); },
    arrive(i) { if (!on) return; const id = FILMS[i].id; need(still(i, 'rest')); if (DEPTH[id]) need(`${DIMG}${id}-loop.webp`); },
    frame(i, v) { if (on) frame(i, v); },
    // each frame: maps go up, the amplitudes and the eye ease; true while anything still moves
    step(dt, now) {
      if (!on || !gl) return false;
      let busy = fill();
      sweep();
      for (let i = 0; i < N; i++) {
        const s = st[i];
        if (!G.showing[i] && s.video) posterState(i);              // (back to its poster: the action's first frame)
        const m = s.url ? need(s.url) : null;
        const target = m && !s.action ? 1 : 0;
        s.amp += (target - s.amp) * Math.min(1, dt * (target > s.amp ? 1.6 : 12));
        if (Math.abs(target - s.amp) < 0.002) s.amp = target; else busy = true;
      }
      // the eye: where the pointer is from the field (its middle and radius on the screen), or the touch drift
      const r = stage.getBoundingClientRect(), d = S.s * QUARTER, p = along(d);
      const c = project([p[0], 1, p[2]]), e = project([p[0] + DIR[0], 1, p[2] + DIR[2]]);
      const fr = Math.abs(e[0] - c[0]) / Math.cos(YAW) * FIELD, cx = r.left + c[0], cy = r.top + c[1];
      const vw = innerWidth, vh = innerHeight;
      let tx = 0, ty = 0;
      if (hoverPx) {
        if (pIn) {
          const lx = (pxX - cx) / fr, ly = (pxY - cy) / fr;
          if (Math.abs(lx) <= 1 && Math.abs(ly) <= 1) { tx = lx; ty = ly; }
          else { tx = clamp((pxX - cx) / (vw * 0.5), -1, 1) * OFFPRINT; ty = clamp((pxY - cy) / (vh * 0.5), -1, 1) * OFFPRINT; }
        }
      } else {
        const sy = clamp((vh / 2 - cy) / (vh * 0.6), -1, 1), t = now / 1000;
        const tl = tilt && now - tiltAt < 1500 ? tilt : null;
        const dx = tl ? tl.x : 0.75 * Math.sin(t * 2 * Math.PI / 9.5 + 0.7);
        const dy = tl ? tl.y * 0.5 : 0.18 * Math.sin(t * 2 * Math.PI / 13.7 + 1.2);
        tx = clamp(dx, -1, 1); ty = clamp(-sy * 0.75 + dy, -1, 1);
      }
      const ek = Math.min(1, dt * (hoverPx ? 5.5 : 3.2));
      eye.x += (tx - eye.x) * ek; eye.y += (ty - eye.y) * ek;
      if (Math.abs(tx - eye.x) + Math.abs(ty - eye.y) < 0.0005) { eye.x = tx; eye.y = ty; } else busy = true;
      return busy;
    },
    // the uniforms for film i drawn as A or B, its depth on texture unit u
    bind(U, ab, i, u) {
      const s = st[i], d = DEPTH[FILMS[i].id], m = on && s.url ? maps.get(s.url) : null;
      const ready = m && m.ready && d;
      const amp = ready ? s.amp : 0;
      const pivot = Math.max(0.05, (d ? d.pivot : 0.5) - BEHIND);
      const a = AMP * amp, Vx = -a * eye.x, Vy = -a * eye.y * (9 / 16);
      gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, ready ? m.t : G.noDepth); gl.uniform1i(U[`uD${ab}`], u);
      const t0 = ready ? tile(m, s.t0) : [0, 0, 1, 1], t1 = ready && s.t1 !== null ? tile(m, s.t1) : t0;
      gl.uniform4f(U[`uT${ab}0`], ...t0); gl.uniform4f(U[`uT${ab}1`], ...t1);
      gl.uniform1f(U[`uM${ab}`], ready && s.t1 !== null ? s.mix : 0);
      gl.uniform1f(U[`uPv${ab}`], pivot);
      gl.uniform2f(U[`uV${ab}`], Vx, Vy);
      gl.uniform1f(U[`uZ${ab}`], 1 - 2 * AMP * Math.max(pivot, 1 - pivot) * COVER * amp);
      // steps: about one per 1.5 device pixels of the largest travel (the film's width in the field, on the screen)
      const wpx = 2 * FIELD * FILMS[i].k * G.R * G.dpr;
      gl.uniform1i(U[`uS${ab}`], amp > 0 ? Math.max(4, Math.min(24, Math.ceil(Math.hypot(Vx * wpx, Vy * wpx * 16 / 9) / 1.5))) : 0);
    },
    state: () => ({ eye: { ...eye }, films: st.map((s) => ({ url: s.url && s.url.split('/').pop(), amp: +s.amp.toFixed(3), tile: s.t0, action: s.action })), maps: [...maps.entries()].map(([u, m]) => `${u.split('/').pop()}:${m.ready ? 'ready' : m.failed ? 'failed' : 'loading'}`) }),
  };
})();

// ------------------------------------------------------------------------------------------------ layout
function layout() {
  const r = stage.getBoundingClientRect();
  G.phone = innerWidth <= 900;
  G.W = r.width; G.H = r.height;
  G.dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(G.W * G.dpr); cv.height = Math.round(G.H * G.dpr);
  // the coin as big as the stage holds, a little above the middle; the paper's marks under it
  G.R = G.phone ? Math.min(G.W * 0.326, G.H * 0.366) : Math.min(G.W * 0.337, G.H * 0.318, 376);
  G.cx = G.W * (G.phone ? 0.5 : 0.44);
  G.cy = G.phone ? G.H * 0.43 : G.H * 0.45;
  CAM = camera();
  measure();
  // desktop: the coin stands so that the paper's line under it runs on from the head's row of uses (the underline of
  // the use being read), as the page lies at the top; never under the masthead, never off the stage's foot
  let yMark = project(along(S.camX, MARK_Z))[1];
  if (!G.phone && index[0]) {
    const want = index[0].getBoundingClientRect().bottom - section.getBoundingClientRect().top;
    G.cy = clamp(G.cy + (want - yMark), G.R + 96, G.H - G.R - 70);
    CAM = camera();
    yMark = project(along(S.camX, MARK_Z))[1];
  }
  // the pencil line the coin rolls along (straight on screen too: the camera moves along it)
  const a = project(along(S.camX - 4.5, MARK_Z)), b = project(along(S.camX + 9, MARK_Z));
  track.style.left = `${a[0].toFixed(1)}px`; track.style.top = `${a[1].toFixed(1)}px`;
  track.style.width = `${Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1)}px`;
  track.style.transform = `rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]).toFixed(5)}rad)`;
  S.dirty = true;
}
const MARK_Z = 0.42;   // the marks stand this far in front of the coin's plane

function camera() {
  const dist = (G.H / 2) / (G.R * Math.tan(FOVY / 2));
  const c = along(S.camX);
  const eye = [c[0], 1 + dist * Math.sin(ELEV), c[2] + dist * Math.cos(ELEV)];
  const V = M4.look(eye, [c[0], 1, c[2]], [0, 1, 0]);
  const P = M4.persp(FOVY, G.W / G.H, dist * 0.6, dist * 1.6);
  const ox = (G.cx / G.W) * 2 - 1, oy = 1 - (G.cy / G.H) * 2;   // the coin's centre where the layout wants it
  for (let c = 0; c < 4; c++) { P[c * 4] += ox * P[c * 4 + 3]; P[c * 4 + 1] += oy * P[c * 4 + 3]; }
  return { V, P, VP: M4.mul(P, V) };
}
let CAM = null;
function project(w) {
  const { VP } = CAM || camera();
  const c = M4.apply(VP, [w[0], w[1], w[2], 1]);
  return [(c[0] / c[3] * 0.5 + 0.5) * G.W, (0.5 - c[1] / c[3] * 0.5) * G.H];
}

// ------------------------------------------------------------------------------------------------ drawing
function draw() {
  CAM = camera();
  const { V, P } = CAM;
  const x = S.s * QUARTER, roll = -x, pos = along(x);
  const base = M4.mul(M4.mul(M4.T(pos[0], 0, pos[2]), M4.RY(YAW)), M4.RX(S.lean));
  const fieldM = M4.mul(base, M4.T(0, 1, 0));
  const coinM = M4.mul(fieldM, M4.RZ(roll));
  if (live && G.linked) {   // (11 Dec: not before its programs are linked; the canvas is not shown before then either)
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // the shadow on the paper
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const F = G.floor; gl.useProgram(F.p);
    gl.uniformMatrix4fv(F.u.uP, false, P); gl.uniformMatrix4fv(F.u.uV, false, V);
    gl.uniform4f(F.u.uRect, pos[0] - 3, pos[2] - 6, pos[0] + 7.5, pos[2] + 1.6);
    const C = M4.apply(fieldM, [0, 0, 0, 1]), Nn = M4.apply(base, [0, 0, 1, 0]);
    gl.uniform3f(F.u.uC, C[0], C[1], C[2]); gl.uniform3f(F.u.uN, Nn[0], Nn[1], Nn[2]);
    gl.uniform3f(F.u.uLd, ...LIGHT); gl.uniform3f(F.u.uFoot, pos[0], 0, pos[2]); gl.uniform2f(F.u.uDir, DIR[0], DIR[2]);
    gl.uniform3f(F.u.uTint, 92 / 255, 38 / 255, 24 / 255); gl.uniform1f(F.u.uR, 0.985); gl.uniform1f(F.u.uK, 1);
    gl.bindVertexArray(G.quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // the coin
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const Cp = G.coin; gl.useProgram(Cp.p);
    gl.uniformMatrix4fv(Cp.u.uP, false, P); gl.uniformMatrix4fv(Cp.u.uV, false, V); gl.uniformMatrix4fv(Cp.u.uM, false, coinM);
    gl.uniformMatrix3fv(Cp.u.uNM, false, M4.m3(M4.mul(V, coinM)));
    gl.uniform4f(Cp.u.uBand, BAND[0], BAND[1], 0.0, LEG_E);
    gl.uniform1f(Cp.u.uRelief, 3.2); gl.uniform1f(Cp.u.uTexel, 1.5 / LEG_S);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.cap); gl.uniform1i(Cp.u.uCap, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.capHi); gl.uniform1i(Cp.u.uCapHi, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.leg); gl.uniform1i(Cp.u.uLeg, 2);
    gl.bindVertexArray(G.coinVao); gl.drawElements(gl.TRIANGLES, G.coinN, gl.UNSIGNED_INT, 0);
    // the field: the films behind the window
    const a = clamp(Math.floor(S.s), 0, NS - 1), b = clamp(a + 1, 0, NS - 1), p = S.s <= 0 ? 0 : S.s >= NS - 1 ? 0 : S.s - a;
    const fa = FI(a), fb = FI(b);
    const Fd = G.field; gl.useProgram(Fd.p);
    gl.uniformMatrix4fv(Fd.u.uP, false, P); gl.uniformMatrix4fv(Fd.u.uV, false, V);
    gl.uniformMatrix4fv(Fd.u.uM, false, M4.mul(fieldM, M4.T(0, 0, 0.16 * HZ)));
    gl.uniform1f(Fd.u.uPush, p); gl.uniform1f(Fd.u.uF, FIELD); gl.uniform1f(Fd.u.uGap, 0.1);
    const lx = -0.666, ly = 0.557, ll = Math.hypot(lx, ly); gl.uniform2f(Fd.u.uL, lx / ll, ly / ll);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.showing[fa] ? G.videoTex[fa] : G.posters[fa]); gl.uniform1i(Fd.u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.showing[fb] ? G.videoTex[fb] : G.posters[fb]); gl.uniform1i(Fd.u.uB, 1);
    gl.uniform3f(Fd.u.uCA, FILMS[fa].cy, FILMS[fa].k, 0); gl.uniform3f(Fd.u.uCB, FILMS[fb].cy, FILMS[fb].k, 0);
    PX.bind(Fd.u, 'A', fa, 2); PX.bind(Fd.u, 'B', fb, 3);
    gl.bindVertexArray(G.discVao); gl.drawArrays(gl.TRIANGLE_FAN, 0, G.discN);
    gl.bindVertexArray(null);
  }
  // (tests: __ut.trace(true) records where the coin's disc is drawn in its canvas, every frame)
  if (S.trace) {
    const c = project([pos[0], 1, pos[2]]), e = project([pos[0] + DIR[0], 1, pos[2] + DIR[2]]), tp = project([pos[0], 2, pos[2]]);
    const rx = Math.abs(e[0] - c[0]) / Math.cos(YAW) , ry = Math.abs(c[1] - tp[1]);
    S.trace.push({ t: performance.now(), s: +S.s.toFixed(4), v: +S.v.toFixed(3), lag: +(x - S.camX).toFixed(3), L: +(c[0] - rx).toFixed(1), R: +(G.W - c[0] - rx).toFixed(1), T: +(c[1] - ry).toFixed(1), B: +(G.H - c[1] - ry).toFixed(1), W: G.W, H: G.H });
  }
  // the pencil marks on the paper
  marks.forEach((m, i) => {
    const [mx, my] = project(along(i * QUARTER, MARK_Z));
    m.style.transform = `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px)`;
  });
}

// the most the camera may lag behind the coin, each way (world units along the line), so the whole disc stays PAD px
// inside its canvas: worked out from the projection itself (the coin's screen offset grows with the lag, near enough
// in proportion; two passes settle it)
function keepInFrame(x) {
  for (let pass = 0; pass < 2; pass++) {
    const d = x - S.camX;
    if (Math.abs(d) < 1e-4) return;
    CAM = camera();
    const p = along(x), c = project([p[0], 1, p[2]]), e = project([p[0] + DIR[0], 1, p[2] + DIR[2]]);
    const rx = Math.abs(e[0] - c[0]) / Math.cos(YAW);            // the disc's radius on screen
    const over = Math.max(PAD - (c[0] - rx), (c[0] + rx) - (G.W - PAD), 0);
    if (over <= 0) return;
    const per = Math.abs(c[0] - G.cx) / Math.abs(d);                // screen px per unit of lag
    if (per < 1e-3) return;
    S.camX = x - Math.sign(d) * Math.max(0, Math.abs(d) - over / per - 0.5 / per);
  }
}

// ------------------------------------------------------------------------------------------------ the scroll
// (the headings' places on the page are measured on layout and when the section changes size, not every frame)
let headY = [];
function measure() { const y = scrollY; headY = anchors.map((h) => h.getBoundingClientRect().top + y); }
function scrollTarget() {
  const vh = innerHeight, y = scrollY;
  const start = G.phone ? vh * 0.98 : vh * 0.9, span = G.phone ? vh * 0.4 : vh * 0.45;
  let s = 0;
  for (let i = 1; i < N; i++) s += clamp((start - (headY[i] - y)) / span);
  // the fifth turn, while "Turn trips into tokens" comes up (sooner, before the stage leaves with the section)
  s += clamp(((G.phone ? vh * 0.95 : vh * 0.98) - (headY[N] - y)) / (vh * 0.3));
  return s;
}

// ------------------------------------------------------------------------------------------------ the loop
const K = 64, DAMP = 2 * Math.sqrt(K) * 0.62;   // the coin's spring: a little under critical, so it overshoots and rolls back
// (8 Dec, Adrian: "the coin when rolling to left quickly is overflowing and gets cut off". A fling or a jump moved the
// scroll's target several uses at once; the spring then rolled the coin at up to 16 uses a second while the camera
// followed it with a lag, so the lag grew to over two radii and carried the coin out of its canvas: 170 px past the
// stage's left edge on a wheel fling, 495 px on a jump to the top. Now the coin rolls no faster than VMAX uses a second
// (a fast roll you can still read, the legend turning), and the camera never lets it come nearer than PAD px to any
// edge of its canvas.)
const VMAX = 3.2, PAD = 18;
let last = 0, fpsLog = Q.has('utfps') ? [] : null;
const cost = { frames: 0, draws: 0, ms: 0, msMax: 0 };   // (tests: __ut.cost(), the script's own time a frame)
function frame(now) {
  const c0 = performance.now();
  const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60); last = now;
  if (fpsLog && S.visible) fpsLog.push(now);
  S.t = now / 1000;
  // where the coin is going: the scroll's place, or (when the scroll has stopped between two uses) the nearer use
  const tg = scrollTarget();
  if (Math.abs(tg - S.target) > 1e-4) { S.target = tg; S.lastScroll = now; }
  let goal = S.target;
  const fr = S.target - Math.round(S.target);
  if (now - S.lastScroll > 320 && Math.abs(fr) > 1e-3) goal = Math.round(S.target);
  if (S.hold !== null) {
    if (S.s !== S.hold) { S.s = S.hold; S.v = 0; S.camX = S.hold * QUARTER; S.intro = null; S.dirty = true; }
  } else if (reduced) {
    const i = Math.round(S.target);
    if (i !== S.goal || S.active !== i) { S.goal = i; S.s = i; S.camX = i * QUARTER; S.dirty = true; arrive(i); }
  } else if (S.intro) {
    // the arrival: rolled in from the right, through the four uses, coming to rest on Rewards
    const k = clamp((now - S.intro.t0) / 1000 / S.intro.dur);
    const e = 1 - Math.pow(1 - k, 3.2);
    S.s = S.intro.from + (S.intro.to - S.intro.from) * e;
    S.v = (S.intro.to - S.intro.from) * 3.2 * Math.pow(1 - k, 2.2) / S.intro.dur;
    S.dirty = true;
    if (k >= 1) { S.intro = null; S.v = -0.55; }   // it carries on a little, and the spring brings it back
  } else {
    S.goal = goal;
    const acc = (goal - S.s) * K - S.v * DAMP;
    S.v = clamp(S.v + acc * dt, -VMAX, VMAX); S.s += S.v * dt;
    if (Math.abs(goal - S.s) < 2e-4 && Math.abs(S.v) < 2e-4) { S.s = goal; S.v = 0; }
    else S.dirty = true;
    // the camera keeps the coin in frame, a little behind it, and never so far behind that the coin leaves its canvas
    const cx = S.s * QUARTER;
    if (Math.abs(cx - S.camX) > 1e-4) { S.camX += (cx - S.camX) * (1 - Math.exp(-dt * 7)); keepInFrame(cx); S.dirty = true; }
  }
  // the films: the use the coin rests on plays; any it has rolled away from stops
  const near = Math.round(S.s);
  S.peak = Math.max(S.peak, Math.abs(S.v));
  if (!reduced && Math.abs(S.s - near) < 0.012 && Math.abs(S.v) < 0.08 && !S.intro && near >= 0 && near < NS) {
    if (S.active !== near) {
      arrive(near);
      // it rocks on its edge as it comes to rest (as hard as it came)
      const amp = clamp(S.peak * 1.3, 0.35, 2.2) * D2R;
      S.wob = { t0: S.t, amp }; S.peak = 0;
    }
  } else if (!reduced && S.active >= 0 && Math.abs(S.s - S.active) > 0.04) leave();
  if (S.wob) {
    const t = S.t - S.wob.t0;
    S.lean = S.wob.amp * Math.exp(-t / 0.5) * Math.sin(t * Math.PI * 2 * 1.55);
    if (t > 2.6) { S.wob = null; S.lean = 0; }
    S.dirty = true;
  }
  // films leave the field: their textures go back to the action's first frame for next time
  if (live) {
    const a = clamp(Math.floor(S.s), 0, NS - 1), b = clamp(a + 1, 0, NS - 1);
    const p = S.s - a, af = S.active >= 0 ? FI(S.active) : -1;
    for (let i = 0; i < N; i++) {
      const inView = i === FI(a) || (i === FI(b) && p > 0.002);
      if (!inView && G.showing[i] && i !== af) G.showing[i] = false;
    }
    // the playing film's new frame
    const v = af >= 0 ? vids[af] : null;
    if (v && v.readyState >= 2 && !v.paused && (v._fresh || !('requestVideoFrameCallback' in HTMLVideoElement.prototype))) {
      v._fresh = false;
      gl.bindTexture(gl.TEXTURE_2D, G.videoTex[af]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      G.showing[af] = true;
      PX.frame(af, v);
      S.dirty = true;
    }
    // the next use's action is fetched as the coin nears it
    const ahead = S.v >= 0 ? Math.ceil(S.s - 0.001) : Math.floor(S.s + 0.001);
    if (!S.intro && ahead >= 0 && ahead < NS && Math.abs(S.s - ahead) < 0.75 && !vids[FI(ahead)]._kind) setFilm(vids[FI(ahead)], 'act', false);
  }
  // the parallax: its maps go up a band a frame, its eye and amplitudes ease; a touch screen redraws at the film's
  // own 30 fps while the drift runs (as fx-depth), a desktop only while something moves
  if (live && PX.on) {
    const busy = PX.step(dt, now);
    if (busy && (hoverPx || now - S.drawT > 32)) S.dirty = true;
  }
  if (S.dirty) { S.dirty = false; S.drawT = now; draw(); cost.draws++; }
  const cm = performance.now() - c0; cost.frames++; cost.ms += cm; if (cm > cost.msMax) cost.msMax = cm;
  raf = S.visible ? requestAnimationFrame(frame) : 0;
}
let raf = 0;
function run() { if (!raf && S.visible) { last = 0; raf = requestAnimationFrame(frame); } }

// ------------------------------------------------------------------------------------------------ start
function start() {
  makeVideos();
  try { live = setupGL(); } catch (err) { console.warn('[utility] WebGL:', err.message); live = false; }
  stage.classList.toggle('is-gl', live);   // (set before the first paint by the inline script; taken off if WebGL2 fails)
  layout();
  S.target = S.goal = scrollTarget();
  const first = Math.round(S.target);
  S.s = first; S.camX = first * QUARTER;
  setIndex(first); setStill(first);
  if (live) {
    vids.forEach(watchFrames);
    // the posters: each action's first frame (reduced motion: the rest's, the film's whole scene); the metal; the legend
    FILMS.forEach((f, i) => loadImg(`${SITE}${f.id}-${reduced ? 'rest' : 'act'}.jpg`).then((im) => { upload(G.posters[i], im); S.dirty = true; }).catch(() => {}));
    // (the coin fades in once its metal and its legend are both there)
    // (11 Dec: and its programs linked; if they fail to link, the stills, as without WebGL2)
    G.linking.catch((err) => { console.warn('[utility] WebGL:', err.message); live = false; stage.classList.remove('is-gl'); });
    Promise.all([
      Promise.all([loadImg(`${IMG}matcap-brass.webp`), loadImg(`${IMG}matcap-brass-hi.webp`)]).then(([a, b]) => { upload(G.cap, a); upload(G.capHi, b); }),
      drawLegend(),
      G.linking,
    ]).catch(() => {}).then(() => { S.dirty = true; if (live) stage.classList.add('is-ready'); });
    PX.start();
    // the arrival: at the top of the page, the coin rolls in from the right through the four uses and stops on Rewards
    if (!reduced && first === 0 && scrollY < innerHeight * 0.5 && !Q.has('utstill')) {
      // (held off screen, to the right, until the headline has risen)
      S.s = 3.7; S.camX = 0;
      S.intro = { from: 3.7, to: 0, t0: Infinity, dur: 2.1 };
      setTimeout(() => { if (S.intro) S.intro.t0 = performance.now(); }, 450);
    }
  }
  run();
}

// off screen: nothing is drawn and the film stops; back on screen, it carries on
let near = true;
function syncStage() {
  S.visible = near && !document.hidden && !stage.closest('[inert]');
  if (S.visible) { S.dirty = true; run(); if (S.active >= 0 && !reduced) { const v = vids[FI(S.active)]; if (v.src) v.play().catch(() => {}); } }
  else {
    cancelAnimationFrame(raf); raf = 0;
    vids.forEach((v) => { if (!v.paused) v.pause(); });
  }
}
new IntersectionObserver(([en]) => { near = en.isIntersecting; syncStage(); }, { rootMargin: '60px 0px' }).observe(stage);
document.addEventListener('visibilitychange', syncStage);
document.addEventListener('vz:menu', syncStage);

// the coin itself: a click rolls it on to the next use (after Book travel, round to Rewards), by scrolling to its chapter
function overCoin(e) {
  if (!live || !G.W) return false;
  const r = stage.getBoundingClientRect(), d = S.s * QUARTER;
  const c = project([along(d)[0], 1, along(d)[2]]);
  return Math.hypot(e.clientX - r.left - c[0], e.clientY - r.top - c[1]) < G.R * 1.02;
}
// A phone has a sticky coin between the masthead and the article. Land its
// numbered heading below that coin, whether reached by the index, mark or URL.
function go(i) {
  const t=targets[i];
  const sticky=innerWidth<=900 && stage.classList.contains('is-gl');
  let offset=sticky ? -stage.offsetHeight-30+parseFloat(getComputedStyle(t).paddingTop) : -76;
  // Going back a chapter also brings the masthead back above the coin.
  if(sticky && t.getBoundingClientRect().top + offset < 0) offset-=document.querySelector('.mast').offsetHeight;
  if(window.VZ?.scrollTo)window.VZ.scrollTo(t,{offset});
  else t.scrollIntoView({behavior:reduced?'auto':'smooth'});
}
section.querySelectorAll('.ut-index a, .ut-pass').forEach(a=>a.addEventListener('click',e=>{
  if(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
  const i=chapters.findIndex(c=>'#'+c.id===a.hash);
  if(i<0)return;
  e.preventDefault();
  history.replaceState(null,'',a.hash);
  go(i);
}));
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stage.classList.toggle('is-over', overCoin(e)); });
cv.addEventListener('pointerleave', () => stage.classList.remove('is-over'));
cv.addEventListener('click', (e) => { if (overCoin(e)) go((Math.round(S.goal) + 1) % NS); });
// the marks on the paper take you to their chapter
marks.forEach((m, i) => m.addEventListener('click', (e) => { e.preventDefault(); go(i); }));

let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (G.W) { layout(); run(); } }); });
new ResizeObserver(() => { if (G.W) { measure(); S.dirty = true; } }).observe(section);
// (if the legend had to be printed in the fallback face, it is printed again once Red Hat Display arrives)
document.fonts?.addEventListener?.('loadingdone', () => { if (live && !legendInFont && document.fonts.check(LEG_FONT)) drawLegend(); });

// (the films' encode is asked for when the first film is needed, by which time site.js knows it)
start();

// test hooks
window.__ut = {
  state: () => ({ s: S.s, v: S.v, goal: S.goal, target: S.target, active: S.active, camX: S.camX, lean: S.lean, live, R: G.R, showing: G.showing?.slice() }),
  px: () => PX.state(),
  cost: (reset) => { const c = { ...cost, msAvg: cost.frames ? +(cost.ms / cost.frames).toFixed(3) : 0 }; if (reset) Object.assign(cost, { frames: 0, draws: 0, ms: 0, msMax: 0 }); return c; },
  go: (s) => { S.intro = null; S.s = s; S.v = 0; S.camX = s * QUARTER; S.dirty = true; },
  hold: (s) => { S.hold = s === undefined ? null : s; S.dirty = true; },
  trace: (on) => { const t = S.trace; S.trace = on ? [] : null; return t; },
  fps: () => fpsLog,
};

// The serving dome shuts over a change of object. A fast second selection
// reverses the lift from its current height, without queueing the old reveal.
const service = document.querySelector('.reward-service');
const choices = [...service.querySelectorAll('.us-choices button')];
const answers = [...service.querySelectorAll('.us-answers p')];
let chosen = 0, swap;
function choose(i) {
  if (chosen === i) return;
  chosen = i;
  choices.forEach((b,j) => {
    b.setAttribute('aria-pressed',String(i===j));
    answers[j].hidden = i!==j;
  });
  const lift = () => {
    service.dataset.choice = String(i);
    service.classList.remove('covered');
  };
  clearTimeout(swap);
  if (reduced) return lift();
  service.classList.add('covered');
  swap = setTimeout(lift,330);
}
choices.forEach((b,i) => {
  b.addEventListener('click',()=>choose(i));
  b.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    choose((i+(e.key==='ArrowRight'?1:2))%3);
    choices[chosen].focus();
  });
});
service.querySelector('.us-tray').addEventListener('click',()=>choose((chosen+1)%3));
if (!reduced) {
  service.classList.add('covered');
  const cover = new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting) { service.classList.remove('covered');cover.disconnect(); }
  },{threshold:.27});
  cover.observe(service);
}

// (12 Dec) phones: the coin's window sticks under the masthead; then its paper runs on up behind the masthead to the top of the screen
// (css: .ut-stage-wrap.is-stuck), so no strip of the page shows round it. Stuck = at (or past) its sticky top
{
  const el = document.querySelector('.ut-stage-wrap');
  if (el) {
    let q = 0;
    const check = () => {
      q = 0;
      const cs = getComputedStyle(el);
      el.classList.toggle('is-stuck', cs.position === 'sticky' && el.getBoundingClientRect().top <= (parseFloat(cs.top) || 0) + 1);
    };
    const queue = () => { if (!q) q = requestAnimationFrame(check); };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue, { passive: true });
    queue();
  }
}
