// VIBEZ · Lights On · the ring of windows
// The Pin Ring's ring, after dark. Eight windows stand in a ring on the night street, a film in each; lamps come
// on in some of them and spill warm light on the ground in front. The pin drops onto a dark window and the light
// spreads from it, across the page and round the ring, each window switching on with its own flicker. Then the
// pin hops from window to window, and the window it lands on opens at once and plays its shot.
import * as THREE from '../assets/vendor/three.module.min.js';
import { onSideScroll } from '../assets/js/hwheel.js';
import { CUTS, cutSrc, atlasSrc } from '../assets/film/cuts.js';   // each film's cut: its action, no morphs (tools/make_cuts.py)
import { filmTexture, seekTo } from '../assets/js/filmtex.js';   // per-frame uploads (Chrome under-reports frames of off-page videos)
import { openPlayer } from '../assets/js/player.js';   // tap the open window: the launch film, big, with sound

const ASSETS = '../assets/';
export const CLIPS = [
  { id: 'flight',     title: 'Book your flight',          door: 'Travel',          line: '1,700+ airlines, at member prices.',         in: 0, out: CUTS.flight },
  { id: 'stay',       title: 'And your stay',             door: 'Travel',          line: '3 million+ hotels, booked in the same app.',  in: 0, out: CUTS.stay },
  { id: 'table',      title: 'Book a table',              door: 'Book',            line: 'Find restaurants. Try something new.',        in: 0, out: CUTS.table },
  { id: 'venues',     title: 'Reserve in real time',      door: 'Book',            line: 'The best venues, with live availability.',    in: 0, out: CUTS.venues },
  { id: 'favourites', title: 'Find new favourites',       door: 'Discover',        line: 'Tips from people who’ve been there.',         in: 0, out: CUTS.favourites },
  { id: 'friends',    title: 'See who’s out',             door: 'Go out together', line: 'Friends and new faces nearby. Meet at 9?',    in: 0, out: CUTS.friends },
  { id: 'ticket',     title: 'Your phone is your ticket', door: 'Book',            line: 'Secure payment, the ticket in your pocket.',  in: 0, out: CUTS.ticket },
  { id: 'points',     title: 'Earn points and cashback',  door: 'Earn',            line: 'Every visit brings bonuses and perks.',       in: 0, out: CUTS.points, light: true },
];
export const LAND = 2;               // the film's pin lands on the table: the first window, and the order starts there

const N = 8, TAU = Math.PI * 2;
const R = 2.15, CW = 0.9, CH = 1.6, CR = 0.12, DEPTH = 0.032, BORDER = 0.04;
const SILL = { w: CW + 0.1, h: BORDER + 0.008, d: 0.13 };
const PIN_H = 0.56;
const OPEN_AFTER = 0.04;             // a window opens this long after the pin lands on it
// colours are written to the screen as given (no colour management in the window shader)
const raw = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
const IVORY = raw(0xF5F0E6), BONE = raw(0xECE6D9), NIGHT_BG = raw(0x04323A), FRAME_N = raw(0x0F3F45), WARM = raw(0xF2C46D);
// light travels from the upper left (and a little in front) towards lower right and back
const L = new THREE.Vector3(0.55, -1.0, -0.38).normalize();
const TO_LIGHT = L.clone().negate();
const SHADOW = new THREE.Color('#5E4C38');
// a light switching on is a few strikes, not a fade
const ON = [[0, 0], [0.03, 0.72], [0.065, 0.05], [0.11, 0.88], [0.15, 0.18], [0.2, 1.02], [0.27, 0.58], [0.33, 1.1], [0.52, 1]];
const OFF = [[0, 1], [0.05, 0.25], [0.09, 0.86], [0.14, 0.04], [0.21, 0.4], [0.27, 0]];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap = (x) => ((x % N) + N) % N;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Spring {
  constructor(x = 0, k = 170, c = 18) { this.x = x; this.v = 0; this.target = x; this.k = k; this.c = c; }
  step(dt) { const a = -this.k * (this.x - this.target) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; }
}

// ---------- tiny SVG path parser (M L H V C Z, absolute) -> THREE.Shape, y flipped, tip at origin ----------
function pathToShape(d, ox, oy, s) {
  const shape = new THREE.Shape();
  const tok = d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi);
  let i = 0, cmd = '', x = 0, y = 0;
  const P = (px, py) => [(px - ox) * s, (oy - py) * s];
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[A-Z]/i.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { x = num(); y = num(); shape.moveTo(...P(x, y)); cmd = 'L'; }
    else if (cmd === 'L') { x = num(); y = num(); shape.lineTo(...P(x, y)); }
    else if (cmd === 'H') { x = num(); shape.lineTo(...P(x, y)); }
    else if (cmd === 'V') { y = num(); shape.lineTo(...P(x, y)); }
    else if (cmd === 'C') { const a = P(num(), num()), b = P(num(), num()); x = num(); y = num(); shape.bezierCurveTo(...a, ...b, ...P(x, y)); }
    else if (cmd === 'Z' || cmd === 'z') { cmd = ''; }
    else i++;
  }
  return shape;
}
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = 0;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- shaders ----------
const cardVert = /* glsl */`
  uniform vec2 uSize;
  varying vec2 vUv; varying vec3 vNo; varying vec3 vNw;
  void main() {
    vUv = vec2(position.x / uSize.x + 0.5, position.y / uSize.y);
    vNo = normal;
    vNw = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
// a window: by day an ivory frame round the room in full colour; at night a dark frame round a dark room, or a
// lamplit one (warm, a glow on the frame's inner edge and a brass line); uDay mixes them per window
const cardFrag = /* glsl */`
  uniform sampler2D uAtlas; uniform sampler2D uFull; uniform sampler2D uBack;
  uniform vec4 uTile; uniform float uZoom; uniform float uFullMix; uniform float uFog; uniform float uBlur; uniform float uLift;
  uniform float uDay; uniform float uLamp; uniform float uFlash;
  uniform vec3 uBgDay; uniform vec3 uBgNight; uniform vec3 uIvory; uniform vec3 uFrameN; uniform vec3 uWarm; uniform vec3 uToLight;
  uniform vec2 uSize; uniform float uR; uniform float uBorder;
  varying vec2 vUv; varying vec3 vNo; varying vec3 vNw;
  float sdRoundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  vec3 atlas(vec2 iuv, float bias) {
    vec2 lo = uTile.xy + vec2(0.004, 0.004), hi = uTile.xy + uTile.zw - vec2(0.004, 0.004);
    vec2 uv = clamp(uTile.xy + iuv * uTile.zw, lo, hi);
    vec3 c = texture2D(uAtlas, uv, bias).rgb;
    if (uBlur > 0.02) {
      vec2 o = uTile.zw * 0.012 * uBlur;
      c = c * 0.36
        + texture2D(uAtlas, clamp(uv + vec2(o.x, o.y * 0.6), lo, hi), bias).rgb * 0.16
        + texture2D(uAtlas, clamp(uv + vec2(-o.x, -o.y * 0.6), lo, hi), bias).rgb * 0.16
        + texture2D(uAtlas, clamp(uv + vec2(-o.x * 0.7, o.y), lo, hi), bias).rgb * 0.16
        + texture2D(uAtlas, clamp(uv + vec2(o.x * 0.7, -o.y), lo, hi), bias).rgb * 0.16;
    }
    return c;
  }
  void main() {
    vec3 col;
    float lit = clamp(dot(normalize(vNw), uToLight), 0.0, 1.0);
    float lamp = clamp(uLamp, 0.0, 1.5), on = clamp(uLamp, 0.0, 1.0);
    if (vNo.z > 0.5) {
      vec2 p = (vUv - 0.5) * uSize;
      float d = sdRoundBox(p, uSize * 0.5 - uBorder, max(uR - uBorder * 0.7, 0.004));
      float aa = fwidth(d) * 0.9;
      float inside = 1.0 - smoothstep(-aa, aa, d);
      vec2 iuv = p / (uSize - 2.0 * uBorder) + 0.5;
      iuv = 0.5 + (iuv - 0.5) * 0.985;
      iuv = 0.5 + (iuv - 0.5) / uZoom;                 // the slow push-in while it is open
      vec3 img = atlas(iuv, uBlur * 1.6);
      if (uFullMix > 0.001) img = mix(img, texture2D(uFull, iuv).rgb, uFullMix);
      float edgeIn = smoothstep(0.16, 0.0, -d) * inside;           // the room near its frame
      float edgeOut = smoothstep(uBorder, 0.0, d) * (1.0 - inside); // the frame near the opening
      float line = smoothstep(aa * 2.6, 0.0, abs(d + aa * 1.3));     // the brass line where frame meets glass
      // day
      vec3 dayCol = mix(uIvory * (0.95 + 0.06 * lit), img * (1.0 - edgeIn * 0.07), inside);
      dayCol = mix(dayCol, uWarm * 0.95, line * 0.45);
      // night
      vec3 room = pow(img, vec3(1.45)) * vec3(1.1, 0.86, 0.56) * (0.62 + 0.42 * on) + uWarm * 0.22 * on * edgeIn;   // lamplight: warmer, deeper
      vec3 dark = img * 0.05 + vec3(0.004, 0.02, 0.024);
      vec3 glass = mix(dark, room, on) + uWarm * max(lamp - 1.0, 0.0) * 0.55;
      float sheen = smoothstep(0.045, 0.0, abs((iuv.x - 0.5) + (iuv.y - 0.62) * 0.42 - 0.16));
      glass += vec3(0.5, 0.68, 0.72) * sheen * 0.05 * (1.0 - on * 0.85);
      vec3 frameN = uFrameN * (0.78 + 0.3 * lit) + uWarm * on * (0.06 + 0.32 * edgeOut);
      vec3 nightCol = mix(frameN, glass, inside);
      nightCol = mix(nightCol, uWarm, line * 0.7 * on);
      col = mix(nightCol, dayCol, uDay);
      col *= 1.0 + 0.022 * (vUv.y - 0.5) - 0.018 * (vUv.x - 0.5) + uLift * 0.02;
    } else if (vNo.z < -0.5) {
      vec4 s = texture2D(uBack, vec2(1.0 - vUv.x, vUv.y));
      vec3 dayB = mix(uIvory * vec3(0.985, 0.975, 0.955), s.rgb, s.a) * (0.9 + 0.1 * lit);
      col = mix(uFrameN * (0.62 + 0.2 * lit), dayB, uDay);
    } else {
      col = mix(uFrameN * (0.74 + 0.28 * lit) + uWarm * 0.1 * on, uIvory * (0.84 + 0.15 * lit), uDay);
    }
    col += uWarm * uFlash * 0.55;
    col = mix(col, mix(uBgNight, uBgDay, uDay), uFog);
    gl_FragColor = vec4(col, 1.0);
  }`;

const shadowVert = /* glsl */`
  attribute vec2 aUv; attribute float aH;
  varying vec2 vUv; varying float vH;
  void main() { vUv = aUv; vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const shadowFrag = /* glsl */`
  uniform vec2 uSize; uniform float uOpacity; uniform vec3 uColor; uniform float uShape;
  varying vec2 vUv; varying float vH;
  void main() {
    float h = max(vH, 0.0);
    float pen = 0.014 + h * 0.15;
    float wf = 1.0;
    if (uShape > 0.5) wf = mix(0.18, 1.0, smoothstep(0.0, 0.62, vUv.y));
    float halfW = 0.5 * wf * uSize.x;
    float dx = halfW - abs(vUv.x - 0.5) * uSize.x;
    float dy0 = vUv.y * uSize.y, dy1 = (1.0 - vUv.y) * uSize.y;
    float ax = smoothstep(-pen, pen, dx);
    float ay = smoothstep(-pen * 0.5, pen * 0.5, dy0) * smoothstep(-pen * 1.3, pen * 1.3, dy1);
    float castA = ax * ay * exp(-h * 0.62) * 0.30;
    float ao = exp(-h * 10.0) * smoothstep(-0.04, 0.03, dx) * smoothstep(-0.035, 0.03, dy0) * 0.30;
    gl_FragColor = vec4(uColor, (castA + ao) * uOpacity);
  }`;
// a lit window's light on the street: a soft trapezoid that widens and fades as it leaves the window
const poolFrag = /* glsl */`
  uniform float uA; uniform vec3 uColor; varying vec2 vUv;
  void main() {
    float v = vUv.y, x = abs(vUv.x - 0.5) * 2.0;
    float w = mix(0.46, 0.98, v);
    float a = smoothstep(w, w * 0.4, x) * pow(1.0 - v, 1.7) * smoothstep(0.0, 0.05, v);
    gl_FragColor = vec4(uColor, a * uA);
  }`;
const poolVert = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const rippleFrag = /* glsl */`
  uniform float uR; uniform float uW; uniform float uA; uniform vec3 uColor;
  varying vec2 vP;
  void main() {
    float d = length(vP);
    float ring = exp(-pow((d - uR) / uW, 2.0));
    float inner = exp(-pow((d - uR * 0.72) / (uW * 1.6), 2.0)) * 0.35;
    gl_FragColor = vec4(uColor, (ring + inner) * uA);
  }`;
const rippleVert = /* glsl */`
  varying vec2 vP;
  void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---------- the ring ----------
export function initLightsRing(opts) {
  const { hero, canvas, stage, caption, label, index, reduced = false, lit: startLit = false, freeze = NaN, hold = false,
    onDay = () => {}, onNight = () => {} } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const target = new THREE.Vector3(0, 0.95, 1.2);
  const ELEV = THREE.MathUtils.degToRad(17.5);
  const rand = rng(23);

  // lights (the pin and the sills use them; the windows shade themselves). Night: a dim teal sky and the warm
  // light of the window the pin stands on; day: the studio's soft sun.
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd9ceb8, 1.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.copy(TO_LIGHT).multiplyScalar(10); scene.add(sun);
  const lamp = new THREE.PointLight(0xF2C46D, 0, 4.5, 1.6); scene.add(lamp);
  const SKY_DAY = new THREE.Color(0xfffaf0), SKY_NIGHT = new THREE.Color(0x3f7f86), GRD_DAY = new THREE.Color(0xd9ceb8), GRD_NIGHT = new THREE.Color(0x05262a);

  // ----- videos -----
  const mkVideo = (src) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.crossOrigin = 'anonymous';
    v.preload = 'auto'; if (src) v.src = src; return v;
  };
  let atlasTex;
  const atlasVideo = reduced ? null : mkVideo(atlasSrc(ASSETS));
  if (atlasVideo) { atlasVideo.loop = true; atlasTex = filmTexture(THREE, atlasVideo); atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter; atlasTex.anisotropy = 4; }
  else atlasTex = new THREE.TextureLoader().load(ASSETS + 'film/atlas.jpg');
  atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  atlasTex.colorSpace = THREE.NoColorSpace; atlasTex.anisotropy = 4;
  const players = [0, 1].map(() => { const v = mkVideo(''); const t = filmTexture(THREE, v); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return { v, t, id: null }; });   // mipmapped: the 1080 px film is shown far smaller
  const blank = new THREE.DataTexture(new Uint8Array([236, 230, 217, 255]), 1, 1); blank.needsUpdate = true;

  // ----- window backs: ivory with a debossed pin and the film's name -----
  const pinD = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
    'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
    'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z'];
  const mintD = ['M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z',
    'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z'];
  const num = (i) => String(wrap(i - LAND) + 1).padStart(2, '0');
  function backTexture(i) {
    const c = document.createElement('canvas'); c.width = 288; c.height = 512;
    const g = c.getContext('2d');
    g.save(); g.translate(144 - 20, 210); g.scale(40 / 164, 40 / 164);
    g.fillStyle = 'rgba(0,121,129,.30)'; [...pinD, ...mintD].forEach((d) => g.fill(new Path2D(d)));
    g.restore();
    g.fillStyle = 'rgba(11,63,68,.42)'; g.font = '500 15px "Red Hat Mono", monospace'; g.textAlign = 'center';
    g.fillText(num(i) + ' / 08', 144, 302);
    g.fillStyle = 'rgba(11,63,68,.28)'; g.font = '400 13px "Red Hat Mono", monospace';
    g.fillText(CLIPS[i].title.toUpperCase(), 144, 326);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
  }

  // ----- windows -----
  const cardGeo = new THREE.ExtrudeGeometry(roundedRect(CW, CH, CR), { depth: DEPTH, bevelEnabled: false, curveSegments: 9 });
  cardGeo.translate(0, 0, -DEPTH / 2);
  const sillGeo = new THREE.BoxGeometry(SILL.w, SILL.h, SILL.d);
  sillGeo.translate(0, SILL.h / 2, DEPTH / 2 + SILL.d / 2 - 0.035);
  const poolGeo = new THREE.PlaneGeometry(1.9, 1.7); poolGeo.translate(0, 0.85, 0);
  const shadowGroup = new THREE.Group(); scene.add(shadowGroup);
  const cards = CLIPS.map((clip, i) => {
    const uniforms = {
      uAtlas: { value: atlasTex }, uFull: { value: blank }, uBack: { value: blank },
      uTile: { value: new THREE.Vector4((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 2, 0.25, 0.5) },
      uFullMix: { value: 0 }, uZoom: { value: 1 }, uFog: { value: 0 }, uBlur: { value: 0 }, uLift: { value: 0 },
      uDay: { value: 0 }, uLamp: { value: 0 }, uFlash: { value: 0 },
      uBgDay: { value: BONE }, uBgNight: { value: NIGHT_BG }, uIvory: { value: IVORY }, uFrameN: { value: FRAME_N }, uWarm: { value: WARM },
      uToLight: { value: TO_LIGHT }, uSize: { value: new THREE.Vector2(CW, CH) }, uR: { value: CR }, uBorder: { value: BORDER },
    };
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: cardVert, fragmentShader: cardFrag });
    const mesh = new THREE.Mesh(cardGeo, mat);
    const sillMat = new THREE.MeshStandardMaterial({ color: 0xF2EDE2, roughness: 0.55, metalness: 0, emissive: 0xF2C46D, emissiveIntensity: 0 });
    const sill = new THREE.Mesh(sillGeo, sillMat);
    const hinge = new THREE.Group(); hinge.add(mesh, sill);
    const pivot = new THREE.Group(); pivot.add(hinge); scene.add(pivot);
    mesh.userData.i = i; sill.userData.i = i;
    // its light on the street at night
    const pmat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 }, uColor: { value: WARM } }, vertexShader: poolVert, fragmentShader: poolFrag,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const pool = new THREE.Group(); const pm = new THREE.Mesh(poolGeo, pmat); pm.rotation.x = Math.PI / 2; pm.position.y = 0.004; pm.renderOrder = 1;
    pool.add(pm); scene.add(pool);
    // its shadow by day
    const sg = new THREE.BufferGeometry();
    const m = 0.36;
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage));
    const mu = m / CW, mv = m / CH;
    sg.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array([-mu, -mv, 1 + mu, -mv, 1 + mu, 1 + mv, -mu, 1 + mv]), 2));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    const smat = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(CW, CH) }, uOpacity: { value: 1 }, uColor: { value: SHADOW }, uShape: { value: 0 } },
      vertexShader: shadowVert, fragmentShader: shadowFrag, transparent: true, depthWrite: false,
    });
    const smesh = new THREE.Mesh(sg, smat); smesh.frustumCulled = false; smesh.renderOrder = 2; shadowGroup.add(smesh);
    return {
      i, clip, mesh, sill, sillMat, hinge, pivot, uniforms, pool, pmat, smesh, sg, local: [[-mu, -mv], [1 + mu, -mv], [1 + mu, 1 + mv], [-mu, 1 + mv]],
      deal: 1, stand: new Spring(1, 210, 15), open: new Spring(0, 125, 19),
      dip: new Spring(0, 320, 13), hover: new Spring(0, 200, 22), fullMix: 0, fullTarget: 0, openT: 0, zoom: 1, top: new THREE.Vector3(), mid: new THREE.Vector3(),
      day: 0, dayOn: false, lamp: 0, flash: 0, flk: {}, sx: 0, sy: 0,
    };
  });
  document.fonts?.load('500 15px "Red Hat Mono"').finally(() => cards.forEach((c) => { c.uniforms.uBack.value = backTexture(c.i); }));

  // ----- the pin -----
  const pin = new THREE.Group(); scene.add(pin);              // at the tip: leans toward the cursor
  const pinBody = new THREE.Group(); pin.add(pinBody);        // squash, turn, the lean of a hop
  const pinInner = new THREE.Group(); pinBody.add(pinInner);
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x00ffb2, roughness: 0.38, metalness: 0.0, emissive: 0x00ffb2, emissiveIntensity: 0.32 });
  {
    const s = PIN_H / 242.229, ox = 82.2, oy = 242.229;
    const ex = { depth: 22 * s, bevelEnabled: true, bevelThickness: 5 * s, bevelSize: 3.2 * s, bevelSegments: 4, curveSegments: 20 };
    const teal = new THREE.MeshStandardMaterial({ color: 0x007981, roughness: 0.42, metalness: 0.0 });
    pinD.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, teal)); });
    mintD.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, mintMat)); });
  }
  const pinState = { pos: new THREE.Vector3(0, 6, 0), squash: new Spring(1, 260, 10), yaw: new Spring(-0.32, 60, 9), lean: 0, tx: new Spring(0, 55, 8), tz: new Spring(0, 55, 8), ty: new Spring(0, 45, 9), k: 1, on: null, motion: null, visible: false };
  const pinShadow = (() => {
    const g = new THREE.BufferGeometry();
    const m = 0.3, w = PIN_H * 0.62, h = PIN_H;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage));
    const mu = m / w, mv = m / h;
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array([-mu, -mv, 1 + mu, -mv, 1 + mu, 1 + mv, -mu, 1 + mv]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(w, h) }, uOpacity: { value: 1 }, uColor: { value: SHADOW }, uShape: { value: 1 } },
      vertexShader: shadowVert, fragmentShader: shadowFrag, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
    return { g, mat, mesh, w, h, local: [[-mu, -mv], [1 + mu, -mv], [1 + mu, 1 + mv], [-mu, 1 + mv]] };
  })();

  // ----- ripples on the ground -----
  const ripples = [0, 1, 2, 3].map(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uR: { value: 0 }, uW: { value: 0.1 }, uA: { value: 0 }, uColor: { value: new THREE.Color('#007981') } },
      vertexShader: rippleVert, fragmentShader: rippleFrag, transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.001; mesh.renderOrder = 1; mesh.visible = false; scene.add(mesh);
    return { mesh, mat, t0: -1, size: 1, a: 0.16 };
  });
  let rippleNext = 0;
  function ripple(x, z, size = 1, a = 0.16, color = '#007981') {
    const r = ripples[rippleNext++ % ripples.length];
    r.mesh.position.set(x, 0.001, z); r.t0 = clock; r.size = size; r.a = a; r.mat.uniforms.uColor.value.set(color); r.mesh.visible = true;
  }

  // ---------- clock, waits, cancellation ----------
  let clock = 0, run = 0, running = false, frozen = false;
  const waits = [];
  const wait = (s) => new Promise((res) => waits.push({ t: clock + s, res }));
  const alive = (my) => my === run;

  // ---------- state ----------
  const ring = { x: LAND, v: 0, target: LAND, mode: 'spring', k: 70, c: 13, glide: null };
  let openIdx = -1, folded = false, introDone = reduced, dragging = false, hovered = -1, busy = true;
  let mode = 'night', G = 0, Gt = 0;  // G: daylight in the scene (sun, shadows), eased toward Gt
  let shot = null;
  const wave = { x: 0, y: 0, r: -400, soft: 160, glow: 0, anim: null };
  function frontIndex() { return wrap(Math.round(ring.target)); }

  // ---------- flicker ----------
  function flick(c, key, seq, delay = 0) {
    const j = 0.75 + rand() * 0.5;
    c.flk[key] = { t0: clock + delay, seq: seq.map(([t, v]) => [t * j, v]) };
  }
  function evalFlicks(c) {
    for (const key in c.flk) {
      const f = c.flk[key], dt = clock - f.t0;
      if (dt < 0) continue;
      const s = f.seq, end = s[s.length - 1];
      if (dt >= end[0]) { c[key] = end[1]; delete c.flk[key]; continue; }
      for (let k = s.length - 1; k >= 0; k--) if (dt >= s[k][0]) { c[key] = s[k][1]; break; }
    }
  }

  // ---------- layout: the ring stands in the stage element; lens shift keeps perspective natural ----------
  // the open window: where it stands, how big it gets, how big the pin on it gets (phones: framed to fill the stage)
  let W = 1, H = 1, ppu = 100, labelAbs = true, openX = 0, openZ = R + 2.85, openS = 1.4, pinK = 1, stageTop = -Infinity;
  const OPEN_TILT = -0.06;
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    const phone = W < 760;
    labelAbs = getComputedStyle(label).position === 'absolute';
    renderer.setSize(W, H, false);
    const hr = hero.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const sx = sr.left - hr.left + sr.width / 2, sy = sr.top - hr.top + sr.height * (hr.width < 760 ? 0.47 : 0.42);
    camera.aspect = W / H;
    const fovR = THREE.MathUtils.degToRad(camera.fov);
    ppu = Math.min(sr.width / 5.0, sr.height / 3.6);
    openX = W < 760 ? 0 : -0.22;
    const D = H / (2 * Math.tan(fovR / 2) * ppu);
    camera.position.set(target.x, target.y + Math.sin(ELEV) * D, target.z + Math.cos(ELEV) * D);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -(sx / W * 2 - 1);
    camera.projectionMatrix.elements[9] = (sy / H * 2 - 1);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    stageTop = phone ? sr.top - hr.top : -Infinity;
    if (phone) fitOpen(sr.top - hr.top, sr.bottom - hr.top);
    else { openZ = R + 2.85; openS = 1.4; pinK = 1; }
    wave.soft = W < 760 ? 90 : 150;
    if (!running) render();
  }
  // phones: the open window comes further forward, until it fills most of the screen's width with its foot near the
  // stage's foot, and the pin on it (which grows a little with it) still inside the stage
  function fitOpen(top, bottom) {
    const v = new THREE.Vector3();
    const P = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
    const ct = Math.cos(OPEN_TILT), st = Math.sin(OPEN_TILT), y = 0.06;
    const camZ = camera.position.z, yB = bottom - 8;
    let s = 3, z = R + 2.85, k = 1;
    const solve = (wT) => {       // size for the width, distance for the foot (each moves the other a little)
      for (let n = 0; n < 8; n++) {
        const mid = y + CH * s * 0.5 * ct, mz = z + CH * s * 0.5 * st;
        s *= wT / (P(CW * s / 2, mid, mz)[0] - P(-CW * s / 2, mid, mz)[0]);
        const b0 = P(0, y, z)[1], b1 = P(0, y, z + 0.05)[1];     // nearer the camera = lower on the screen
        z = clamp(z + 0.05 * (yB - b0) / (b1 - b0), R + 1, camZ - 6);
      }
      k = clamp(Math.sqrt(s / 1.4), 1, 1.9);
    };
    // the pin's head must stay inside the stage: a smaller window if it does not
    let wT = Math.min(W * 0.8, 360);
    for (let n = 0; n < 6; n++) {
      solve(wT);
      const base = P(0, y, z)[1];
      const head = P(0, y + (CH * s + PIN_H * k * 1.06) * ct, z + (CH * s + PIN_H * k) * st)[1];
      const room = base - head, want = yB - (top + 6);
      if (room <= want + 0.5) break;
      wT *= want / room;
    }
    openS = Math.max(1.4, s); openZ = z; pinK = k;
  }

  const proj = new THREE.Vector3();
  const toScreen = (v) => { proj.copy(v).project(camera); return [(proj.x * 0.5 + 0.5) * W, (-proj.y * 0.5 + 0.5) * H]; };

  // ---------- pose ----------
  const tmp = new THREE.Vector3();
  let frameDt = 1 / 60;
  function poseCard(c) {
    const theta = (c.i - ring.x) * TAU / N;
    const st = clamp(c.stand.x, -0.2, 1.2), stS = smooth(clamp(c.stand.x));
    const d = R;
    const presentYaw = 0.46 * Math.sin(theta);
    const yaw = lerp(theta, presentYaw, stS);
    let px = Math.sin(theta) * d, pz = Math.cos(theta) * d, py = (1 - stS) * (DEPTH * 0.5 + 0.0015 * c.i);
    let ryaw = yaw, scale = 1, tilt = (1 - st) * Math.PI / 2;
    py += c.hover.x * 0.045 + c.dip.x;
    const o = c.open.x;
    if (Math.abs(o) > 1e-4) {
      const oc = clamp(o, -0.1, 1.1);
      px = lerp(px, openX, oc); pz = lerp(pz, openZ, oc); py = lerp(py, 0.06, oc);
      ryaw = lerp(ryaw, 0, clamp(oc)); scale = lerp(1, openS, oc); tilt = lerp(tilt, OPEN_TILT, clamp(oc));
    }
    c.pivot.position.set(px, py, pz); c.pivot.rotation.set(0, ryaw, 0); c.pivot.scale.setScalar(scale);
    c.hinge.rotation.x = tilt;
    c.pivot.updateMatrixWorld(true);
    c.top.set(0, CH, 0).applyMatrix4(c.mesh.matrixWorld);
    c.mid.set(0, CH * 0.5, 0).applyMatrix4(c.mesh.matrixWorld);
    [c.sx, c.sy] = toScreen(c.mid);
    // back of the ring: fog and softness
    const zf = clamp((R + 0.4 - pz) / (2 * R + 0.4));
    const others = openIdx >= 0 && openIdx !== c.i ? clamp(cards[openIdx].open.x) : 0;
    const U = c.uniforms, day = clamp(c.day);
    U.uFog.value = Math.min(0.55, Math.pow(zf, 1.4) * 0.36 + others * 0.12);
    U.uBlur.value = zf * 0.9 + others * 0.8;
    U.uLift.value = c.hover.x;
    // while it is open the camera moves in on its film, slowly (its rest never reads as a still); it eases back as it closes
    if (openIdx === c.i && c.open.target === 1 && !reduced) { c.openT += frameDt; c.zoom = 1 + 0.05 * (1 - Math.exp(-c.openT / 4)); }
    else { c.openT = 0; c.zoom += (1 - c.zoom) * (1 - Math.exp(-frameDt * 5)); }
    U.uZoom.value = c.zoom;
    U.uDay.value = day; U.uLamp.value = c.lamp; U.uFlash.value = c.flash;
    c.fullMix += (c.fullTarget - c.fullMix) * (1 - Math.exp(-frameDt * 16));
    U.uFullMix.value = c.fullMix;
    // the sill: ivory by day, dark at night, lit by its own lamp
    c.sillMat.color.setRGB(lerp(0.075, 0.95, day), lerp(0.25, 0.93, day), lerp(0.27, 0.885, day), THREE.SRGBColorSpace);
    c.sillMat.emissiveIntensity = clamp(c.lamp) * (1 - day) * 0.5;
    // its light on the street (night) and its shadow (day)
    c.pool.position.set(c.pivot.position.x, 0, c.pivot.position.z); c.pool.rotation.set(0, ryaw, 0);
    c.pmat.uniforms.uA.value = clamp(c.lamp, 0, 1.3) * (1 - day) * stS * (1 - clamp(o)) * (1 - zf * 0.5) * 0.5;
    c.pool.visible = c.pmat.uniforms.uA.value > 0.002;
    const pos = c.sg.attributes.position.array, hh = c.sg.attributes.aH.array;
    for (let k = 0; k < 4; k++) {
      const [u, v] = c.local[k];
      tmp.set((u - 0.5) * CW, v * CH, 0).applyMatrix4(c.mesh.matrixWorld);
      const h = tmp.y, t = h / -L.y;
      pos[k * 3] = tmp.x + L.x * t; pos[k * 3 + 1] = 0.002; pos[k * 3 + 2] = tmp.z + L.z * t;
      hh[k] = Math.max(0, h) / -L.y;
    }
    c.sg.attributes.position.needsUpdate = true; c.sg.attributes.aH.needsUpdate = true;
    c.smesh.material.uniforms.uSize.value.set(CW * scale, CH * scale);
    c.smesh.material.uniforms.uOpacity.value = (1 - zf * 0.35) * day * G;
  }

  // the pin leans toward the cursor from its tip, like a pin stuck in the ground, and turns its face a little to it
  // (springs, so it follows with a soft wobble; mouse only; it stands up straight again when the cursor leaves)
  const cursor = { x: 0, y: 0, on: false }, head = new THREE.Vector3(), tiltE = new THREE.Euler();
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect(); cursor.x = e.clientX - r.left; cursor.y = e.clientY - r.top; cursor.on = true;
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { cursor.on = false; });
  function aimPin() {
    const p = pinState;
    let tx = 0, tz = 0, ty = 0;
    if (cursor.on && p.visible && !reduced) {
      head.set(p.pos.x, p.pos.y + PIN_H * 0.62 * p.k, p.pos.z).project(camera);
      const dx = cursor.x - (head.x * 0.5 + 0.5) * W, dy = cursor.y - (-head.y * 0.5 + 0.5) * H;
      const R = Math.max(160, W * 0.14);
      tz = -0.15 * Math.tanh(dx / R); tx = 0.1 * Math.tanh(dy / R); ty = 0.2 * Math.tanh(dx / (R * 1.6));   // a gentle lean: at most ~9 degrees
    }
    p.tx.target = tx; p.tz.target = tz; p.ty.target = ty;
  }
  function posePin(dt) {
    const p = pinState;
    if (p.motion) p.motion(dt);
    else if (p.on != null) { const c = cards[p.on]; p.pos.set(c.top.x, c.top.y - 0.012, c.top.z); }
    const sy = clamp(p.squash.x, 0.55, 1.4), sx = 1 / Math.sqrt(sy);
    // phones: the pin grows a little with the window it stands on, and shrinks back on its way to the next
    const kT = p.on != null ? lerp(1, pinK, clamp(cards[p.on].open.x)) : 1;
    p.k = lerp(p.k, kT, 1 - Math.exp(-dt * (p.on != null ? 20 : 7)));
    const k = p.k;
    aimPin();
    pin.position.copy(p.pos); pin.rotation.set(p.tx.x, 0, p.tz.x); pin.scale.setScalar(k);
    pinBody.scale.set(sx, sy, sx); pinBody.rotation.set(0, p.yaw.x + p.ty.x, p.lean);
    pin.visible = p.visible;
    const g = pinShadow.g, pos = g.attributes.position.array, hh = g.attributes.aH.array;
    const yw = p.yaw.x + p.ty.x, right = new THREE.Vector3(Math.cos(yw), 0, -Math.sin(yw));
    tiltE.set(p.tx.x, 0, p.tz.x);                 // the shadow leans with the pin
    for (let k = 0; k < 4; k++) {
      const [u, v] = pinShadow.local[k];
      const lx = (u - 0.5) * pinShadow.w * sx * k, ly = v * pinShadow.h * sy * k;
      tmp.set(right.x * lx, ly, right.z * lx).applyEuler(tiltE).add(p.pos);
      const h = tmp.y, t = h / -L.y;
      pos[k * 3] = tmp.x + L.x * t; pos[k * 3 + 1] = 0.003; pos[k * 3 + 2] = tmp.z + L.z * t;
      hh[k] = Math.max(0, h) / -L.y;
    }
    g.attributes.position.needsUpdate = true; g.attributes.aH.needsUpdate = true;
    pinShadow.mat.uniforms.uSize.value.set(pinShadow.w * sx * k, pinShadow.h * sy * k);
    pinShadow.mat.uniforms.uOpacity.value = p.visible ? 1.25 * G : 0;
    pinShadow.mesh.visible = p.visible && G > 0.01;
    // at night the pin is lit by the window under it, and its mint glows
    mintMat.emissiveIntensity = lerp(0.85, 0.32, G);
    lamp.position.set(p.pos.x, p.pos.y + 0.35, p.pos.z + 0.55);
    lamp.intensity = (1 - G) * (p.visible ? 2.2 : 0);
  }

  // ---------- pin motions ----------
  function cancelPinMotion() { if (pinState.motion) { const m = pinState.motion; pinState.motion = null; m.done?.(false); } }
  const cardTop = (i, out) => out.set(cards[i].top.x, cards[i].top.y - 0.012, cards[i].top.z);
  // phones: the pin's head never rises above the stage (on its way back from a big open window it moves away from
  // the camera, which alone would carry it up the screen and behind the copy)
  const hv = new THREE.Vector3();
  function underStageTop(pos, k) {
    if (stageTop === -Infinity) return;
    const sy = (y) => { hv.set(pos.x, y, pos.z).project(camera); return (-hv.y * 0.5 + 0.5) * H; };
    const head = pos.y + PIN_H * k * 1.04, y0 = sy(head), lim = stageTop + 6;
    if (y0 < lim) pos.y -= (lim - y0) / (sy(head - 1) - y0);
  }
  function hop(dest, { dur = 0.62, peak = 0.75, antic = 0.13 } = {}) {
    cancelPinMotion();
    return new Promise((resolve) => {
      const p = pinState, from = p.pos.clone(), to = new THREE.Vector3();
      // phones: off the top of a big open window the pin barely rises (it has a long way down, and the copy is above)
      const lowHop = W < 760 && from.y > CH * 1.5 ? 0.3 : 1;
      let t = -antic, landed = false;
      p.on = null; p.squash.target = 0.8;
      const m = (dt) => {
        t += dt;
        if (t < 0) return;
        if (p.squash.target !== 1) { p.squash.target = 1; p.squash.x = 1.14; p.squash.v = 0; }
        const u = clamp(t / dur);
        if (typeof dest === 'number') cardTop(dest, to); else to.copy(dest);
        const e = lerp(u, easeInOutSine(u), 0.35);
        const top = Math.max(from.y, to.y) + peak * lowHop;
        const a = 0.42;
        let y;
        if (u < a) { const k = u / a; y = lerp(from.y, top, 1 - (1 - k) * (1 - k)); }
        else { const k = (u - a) / (1 - a); y = lerp(top, to.y, k * k); }
        p.pos.set(lerp(from.x, to.x, e), y, lerp(from.z, to.z, e));
        if (lowHop < 1) underStageTop(p.pos, p.k);
        p.lean = -(to.x - from.x) * 0.16 * Math.sin(Math.PI * u);
        if (u > 0.82 && p.squash.x > 1.02) p.squash.target = 1.06;
        if (u >= 1 && !landed) {
          landed = true; p.lean = 0; p.motion = null;
          p.squash.x = 0.7; p.squash.v = 0; p.squash.target = 1; p.yaw.v += 0.45;
          if (typeof dest === 'number') { p.on = dest; const c = cards[dest]; c.dip.x = -0.028; c.dip.v = -0.5; }
          else ripple(to.x, to.z, 0.7, 0.13);
          resolve(true);
        }
      };
      m.done = resolve; p.motion = m;
    });
  }
  // from the night sky onto a window's top edge, gravity all the way
  function drop(i, dur = 0.72) {
    cancelPinMotion();
    return new Promise((resolve) => {
      const p = pinState, to = new THREE.Vector3(), top = 5.4;
      let t = 0; p.visible = true; p.on = null; p.squash.x = 1.12; p.lean = 0;
      const m = (dt) => {
        t += dt; const u = clamp(t / dur);
        cardTop(i, to);
        p.pos.set(to.x, lerp(top, to.y, u * u), to.z);
        p.yaw.target = lerp(0.45, -0.32, u);
        if (u >= 1) {
          p.motion = null; p.on = i; p.squash.x = 0.6; p.squash.v = 0; p.squash.target = 1; p.yaw.target = -0.32; p.yaw.v -= 0.6;
          const c = cards[i]; c.dip.x = -0.04; c.dip.v = -0.7;
          resolve(true);
        }
      };
      m.done = resolve; p.motion = m;
    });
  }
  function liftOff(dur = 0.6) {
    cancelPinMotion();
    return new Promise((resolve) => {
      const p = pinState, from = p.pos.clone();
      let t = -0.12; p.on = null; p.squash.target = 0.8;
      const m = (dt) => {
        t += dt; if (t < 0) return;
        if (p.squash.target !== 1) { p.squash.target = 1; p.squash.x = 1.16; p.squash.v = 0; }
        const u = clamp(t / dur);
        p.pos.set(from.x, lerp(from.y, 6, u * u), from.z);
        if (u >= 1) { p.motion = null; p.visible = false; resolve(true); }
      };
      m.done = resolve; p.motion = m;
    });
  }

  // ---------- the light: a circle of day spreading from a point on the screen (CSS draws the ground) ----------
  function waveTo(r, dur, ease, glow) {
    wave.anim = { from: wave.r, to: r, t0: clock, dur: Math.max(0.01, dur), ease, glow };
  }
  function stepWave() {
    const a = wave.anim;
    if (a) {
      const u = clamp((clock - a.t0) / a.dur);
      wave.r = lerp(a.from, a.to, a.ease(u));
      wave.glow = a.glow ? a.glow(u) : 0;
      if (u >= 1) wave.anim = null;
    }
    hero.style.setProperty('--wx', wave.x.toFixed(1) + 'px'); hero.style.setProperty('--wy', wave.y.toFixed(1) + 'px');
    hero.style.setProperty('--wr', wave.r.toFixed(1) + 'px'); hero.style.setProperty('--ws', wave.soft + 'px');
    hero.style.setProperty('--wglow', wave.glow.toFixed(3));
    // each window switches as the front passes it
    for (const c of cards) {
      const inside = Math.hypot(c.sx - wave.x, c.sy - wave.y) < wave.r - wave.soft * 0.3;
      if (inside && !c.dayOn) { c.dayOn = true; flick(c, 'day', ON); }
      else if (!inside && c.dayOn) { c.dayOn = false; flick(c, 'day', OFF); c.lamp = c.i === pinState.on || rand() < 0.55 ? 1 : 0; }   // the pin's window stays lit until it leaves
    }
  }
  const farFrom = (x, y) => Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
  function lightsOn(i) {
    const c = cards[i];
    [wave.x, wave.y] = toScreen(tmp.copy(c.top));
    wave.r = 0; waveTo(farFrom(wave.x, wave.y) + wave.soft + 40, reduced ? 0.01 : 0.95, easeOutCubic, (u) => Math.pow(1 - u, 1.4));
    delete c.flk.lamp; c.lamp = 1.4; c.flash = 1;
    mode = 'day'; Gt = 1;
    ripple(c.pivot.position.x, c.pivot.position.z + 0.15, 1.1, 0.22, '#F2C46D');
    if (!isNaN(freeze)) setTimeout(() => { frozen = true; }, freeze * 1000);
    onDay({ x: wave.x, y: wave.y });
  }

  // ---------- shots ----------
  function preload(clip, playerIdx) {
    const pl = players[playerIdx];
    if (pl.id === clip.id) { if (pl.v.readyState >= 1) seekTo(pl.v, clip.in); return; }   // back to its start now, not at play
    pl.id = clip.id;
    pl.v.src = cutSrc(ASSETS, clip.id);   // the best encode for this device
    if (clip.in) pl.v.currentTime = clip.in;
    pl.v.load?.();
  }
  const REST = 0.55, MIN_OPEN = 2.6;   // an open print: its cut, a beat of its rest, at least MIN_OPEN s
  let playerIdx = 0, firstShot = true;
  async function playShot(c, my, clip = c.clip) {
    if (reduced) {
      c.uniforms.uFull.value = new THREE.TextureLoader().load(ASSETS + 'film/posters/' + clip.id + '.jpg', (t) => { t.colorSpace = THREE.NoColorSpace; });
      c.fullTarget = 1; return true;
    }
    const pl = players[playerIdx];
    preload(clip, playerIdx);
    seekTo(pl.v, clip.in);   // a preloaded film is already there (a needless seek drops its first frames)
    pl.v.play()?.catch?.(() => {});
    // until it can play, max 1.2 s; its texture shows the first frame from the start and every frame after (filmTexture)
    const t0 = clock;
    while (alive(my) && pl.v.readyState < 3 && clock - t0 < 1.2) await wait(0.02);
    if (!alive(my)) return false;
    const got = pl.v.readyState >= 3;
    if (got) { c.uniforms.uFull.value = pl.t; c.fullTarget = 1; }
    shot = { c, pl, clip, start: clock, hold: Math.max(clip.out - clip.in + REST, MIN_OPEN) };
    const hold = hold_ && firstShot ? Infinity : Math.max(clip.out - clip.in, 3.6);
    firstShot = false;
    const nextPlayer = 1 - playerIdx;
    preload(CLIPS[wrap(c.i + 1)], nextPlayer);
    while (alive(my) && clock - shot.start < hold) {
      if (got && pl.v.currentTime >= clip.out - 0.04 && !pl.v.paused) pl.v.pause();   // hold its last good frame
      await wait(0.04);
    }
    playerIdx = nextPlayer;
    if (!alive(my)) return false;
    c.fullTarget = 0;
    setTimeout(() => pl.v.pause(), 400);
    shot = null;
    return true;
  }
  const hold_ = hold;

  // ---------- caption (inside the window, top left, like the film) + label + index (DOM) ----------
  const capTitle = caption.querySelector('.cap-title');
  const labNum = label.querySelector('.num'), labLine = label.querySelector('.cap-line');
  let capFor = -1, capPending = false;
  function setCaption(c) {
    capFor = c.i;
    caption.classList.toggle('is-light', !!c.clip.light);
    capTitle.innerHTML = `${c.clip.title}<i class="dot"></i>`;
    capTitle.classList.remove('is-flick');
    labNum.textContent = `${num(c.i)} / 08 · ${c.clip.door}`;
    labLine.textContent = c.clip.line;
    caption.classList.remove('is-in'); label.classList.remove('is-in');
    capPending = true;
  }
  function hideCaption() { capPending = false; capTitle.classList.remove('is-flick'); caption.classList.remove('is-in'); label.classList.remove('is-in'); }
  const idxText = index.querySelector('.idx-text'), idxBar = index.querySelector('.idx-bar i');
  function setIndex(i) { idxText.textContent = `${num(i)} / 08 · ${CLIPS[i].title}`; idxBar.style.transform = 'scaleX(0)'; }
  const corner = new THREE.Vector3(), corner2 = new THREE.Vector3();
  function placeCaption() {
    const i = openIdx >= 0 ? openIdx : capFor;
    if (i < 0) return;
    const c = cards[i];
    const inset = BORDER + CW * 0.075;
    corner.set(-CW / 2 + inset, CH - inset * 0.95, 0).applyMatrix4(c.mesh.matrixWorld);
    corner2.set(CW / 2 - inset, CH - inset * 0.95, 0).applyMatrix4(c.mesh.matrixWorld);
    const [x0, y0] = toScreen(corner), [x1] = toScreen(corner2);
    const w = Math.max(60, x1 - x0);
    caption.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
    caption.style.width = w.toFixed(1) + 'px';
    caption.style.fontSize = (w * 0.128).toFixed(2) + 'px';
    if (capPending && c.open.x > 0.8) {
      capPending = false;
      void capTitle.offsetWidth; capTitle.classList.add('is-flick');
      caption.classList.add('is-in'); label.classList.add('is-in');
    }
    if (labelAbs) {
      corner.set(CW / 2, 0.02, 0).applyMatrix4(c.mesh.matrixWorld);
      const [lx, ly] = toScreen(corner);
      const gx = lx + Math.max(24, W * 0.018), room = W - Math.max(16, W * 0.044) - gx;
      label.style.width = Math.max(150, Math.min(240, room)) + 'px';
      label.style.transform = `translate3d(${Math.round(gx)}px, ${Math.round(ly - label.offsetHeight)}px, 0)`;
    }
  }

  // ---------- choreography ----------
  async function openCard(i, my) {
    const c = cards[i];
    openIdx = i; c.open.target = 1;
    setCaption(c);
    return playShot(c, my);
  }
  function closeCard(i) {
    const c = cards[i]; c.open.target = 0; c.fullTarget = 0; hideCaption();
    setTimeout(() => { if (openIdx === i && c.open.target === 0) openIdx = -1; }, 700);
    setTimeout(() => { if (c.open.target === 0 && !folded && mode === 'day') ripple(c.pivot.position.x, c.pivot.position.z, 0.55, 0.09); }, 520);
  }
  // the pin directs the films: the window it lands on opens at once; when the shot ends it hops to the next
  async function cycle(my) {
    let F = frontIndex();
    setIndex(F);
    if (pinState.on !== F) { const ok = await hop(F, { dur: 0.6, peak: 0.7 }); if (!ok || !alive(my)) return; }
    await wait(OPEN_AFTER); if (!alive(my)) return;
    while (alive(my)) {
      const ok = await openCard(F, my);
      if (!ok || !alive(my)) return;
      const next = wrap(F + 1);
      hideCaption();
      const h = hop(next, { dur: 0.84, peak: 0.42, antic: 0.14 });
      await wait(0.16); if (!alive(my)) return;
      closeCard(F);
      await wait(0.12); if (!alive(my)) return;
      ring.target += 1; ring.mode = 'spring';
      setIndex(next);
      const landed = await h; if (!landed || !alive(my)) return;
      F = next;
      await wait(OPEN_AFTER);
    }
  }
  function interrupt({ home = true } = {}) {
    run++;
    if (openIdx >= 0) closeCard(openIdx);
    if (shot) { shot.pl.v.pause(); shot = null; }
    if (home && introDone && mode === 'day' && (pinState.on != null || pinState.motion)) hop(new THREE.Vector3(0, 0, 0), { dur: 0.55, peak: 0.5 });
  }
  function scheduleResume(delay = 0.9, tol = 0.02) {   // tol: how settled the ring must be (the pin's hop follows a moving window)
    const my = ++run;
    (async () => {
      await wait(delay);
      while (alive(my) && (dragging || ring.mode !== 'spring' || Math.abs(ring.x - ring.target) > tol)) await wait(0.05);
      if (!alive(my) || folded || reduced) return;
      if (mode === 'night') { await dropAndLight(frontIndex(), my); return; }
      cycle(my);
    })();
  }
  // the pin drops onto window i (dark), the light spreads from it, and the window opens right away
  async function dropAndLight(i, my) {
    busy = true;
    const c = cards[i];
    if (c.lamp > 0.5) { flick(c, 'lamp', OFF); await wait(0.35); if (!alive(my)) { busy = false; return; } }
    pinState.pos.set(c.top.x, 5.4, c.top.z);
    await drop(i, 0.7);
    if (!alive(my)) { busy = false; return; }
    lightsOn(i);
    introDone = true; busy = false;
    hero.classList.add('is-lit');
    await wait(0.2); if (!alive(my)) return;     // the flash reads, then the window opens
    cycle(my);
  }
  async function nightIntro() {
    const my = ++run;
    busy = true; mode = 'night'; G = Gt = 0;
    // the ring turns slowly in the dark until the table's window comes round to the front
    ring.x = LAND - 0.85; ring.target = LAND; ring.mode = 'glide'; ring.glide = { from: ring.x, to: LAND, t0: clock, dur: 2.5 };
    // lamps come on, one window at a time (never the one the pin will land in)
    const order = [1, 3, 5, 0, 6, 4, 7];
    order.forEach((i, k) => { if (k < 5 || rand() < 0.5) flick(cards[i], 'lamp', ON, 0.2 + k * 0.24 + rand() * 0.08); });
    await wait(2.15); if (!alive(my)) return;
    await dropAndLight(LAND, my);
  }
  // the night switch: the light retreats into the pin, the pin lifts off, the night settles, the pin drops again
  async function nightAgain() {
    if (busy || mode !== 'day' || folded) return;
    busy = true;
    const my = ++run;
    if (openIdx >= 0) closeCard(openIdx);
    if (shot) { shot.pl.v.pause(); shot = null; }
    await wait(0.35); if (!alive(my)) { busy = false; return; }
    const F = pinState.on != null ? pinState.on : frontIndex();
    [wave.x, wave.y] = toScreen(tmp.copy(cards[F].top));
    wave.r = farFrom(wave.x, wave.y) + wave.soft + 40;
    waveTo(-wave.soft, reduced ? 0.01 : 1.05, easeInOutCubic, (u) => 0.7 * Math.sin(Math.PI * u));
    cards[F].lamp = 1;
    mode = 'night'; Gt = 0; hero.classList.remove('is-lit');
    onNight();
    await wait(1.0); if (!alive(my)) { busy = false; return; }
    flick(cards[F], 'lamp', OFF, 0.25);
    await liftOff(0.6);
    busy = false;
    await wait(1.5); if (!alive(my) || mode !== 'night') return;
    await dropAndLight(frontIndex(), my);
  }
  function lightUp() { if (busy || mode !== 'night') return; const my = ++run; dropAndLight(frontIndex(), my); }

  // ---------- input: drag turns the ring with inertia; click opens a window ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = cards.flatMap((c) => [c.mesh, c.sill]);
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.i : -1;
  }
  let down = null, lastX = 0, lastT = 0, velX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!introDone || folded || busy) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), ringX: ring.x, moved: false, id: e.pointerId };
    lastX = e.clientX; lastT = performance.now(); velX = 0;
  });
  window.addEventListener('pointermove', (e) => {
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
        down.moved = true; dragging = true; ring.mode = 'drag'; interrupt();
        canvas.setPointerCapture?.(e.pointerId); hero.classList.add('is-dragging');
      }
      if (down.moved) {
        const pxPerCard = Math.max(120, ppu * 1.7);
        ring.x = down.ringX - dx / pxPerCard;
        const now = performance.now(), dt = Math.max(1, now - lastT) / 1000;
        velX = lerp(velX, -(e.clientX - lastX) / pxPerCard / dt, 0.4); lastX = e.clientX; lastT = now;
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.target === canvas && introDone) {
      const i = pick(e);
      if (i !== hovered) { hovered = i; canvas.style.cursor = i >= 0 ? (i === openIdx ? 'zoom-in' : 'pointer') : ''; }
    }
  }, { passive: true });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const was = down; down = null;
    if (was.moved) {
      dragging = false; hero.classList.remove('is-dragging');
      ring.v = clamp(velX, -6, 6); ring.mode = 'coast';
      scheduleResume(0.7);
      return;
    }
    if (performance.now() - was.t < 450) {
      const i = pick(e);
      if (i >= 0 && i === openIdx && shot && shot.c.i === i && cards[i].open.x > 0.6) expand(i);   // the film playing: it grows into the player
      else if (i >= 0) bringToFront(i);
    }
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', (e) => { if (down && e.pointerId === down.id) { down.moved = true; up(e); } });
  canvas.addEventListener('pointerleave', () => { if (hovered >= 0) { hovered = -1; canvas.style.cursor = ''; } });

  // ---------- the player: the open window's picture grows into the launch film, from this shot's line ----------
  // where the picture is on screen (inside the window's frame), for the player to grow out of and land back in
  const filmRect = (c) => {
    const r = canvas.getBoundingClientRect();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    [[-1, BORDER], [1, BORDER], [1, CH - BORDER], [-1, CH - BORDER]].forEach(([sx, y]) => {
      const [x, yy] = toScreen(corner.set(sx * (CW / 2 - BORDER), y, 0).applyMatrix4(c.mesh.matrixWorld));
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy);
    });
    const width = x1 - x0;
    return { left: r.left + x0, top: r.top + y0, width, height: y1 - y0, radius: Math.max(2, (CR - BORDER * 0.7) * width / (CW - 2 * BORDER)) };
  };
  let held = false;   // the player is open over the page: the show stands still behind it
  const holdShow = (on) => {
    held = on;
    if (on) stop(); else if (!document.hidden && hero.getBoundingClientRect().bottom > 0) start();
  };
  function expand(i) {
    const c = cards[i], clip = shot && shot.c === c ? shot.clip : c.clip;
    const v = shot && shot.c === c && c.fullTarget ? shot.pl.v : null;   // the cut in the window now (else its rest pose: the poster)
    if (hovered >= 0) { hovered = -1; canvas.style.cursor = ''; }
    openPlayer({ id: clip.id, title: clip.title, from: () => filmRect(c), cover: v, onOpen: () => holdShow(true), onClose: () => holdShow(false) });
  }

  function bringToFront(i) {
    if (!introDone || folded || busy) return;
    if (mode === 'day' && openIdx === i && pinState.on === i) return;
    interrupt({ home: false });
    const cur = ring.target; let d = wrap(i - wrap(Math.round(cur)));
    if (d > N / 2) d -= N;
    ring.target = Math.round(cur) + d; ring.mode = 'spring';
    setIndex(i);
    scheduleResume(0.05);
  }
  function step(dir) { bringToFront(wrap(frontIndex() + dir)); }

  // ---------- sideways scroll (trackpad swipe, shift + wheel): turns the ring like a drag ----------
  // The ring follows the fingers (smoothed, so uneven event timing never shows), carries the trackpad's own momentum,
  // then settles on the nearest window; the pin hops onto it and it opens (at night: the pin drops in and the lights come on).
  let side = null, wheelX = 0, sideShown = -1;
  onSideScroll(hero, {
    start() {
      if (!introDone || folded || dragging || busy) return;
      side = { x0: ring.x, engaged: false }; wheelX = ring.x;
    },
    move(dx, { notch }) {
      if (!side) return;
      wheelX = notch ? Math.round(wheelX) + Math.sign(dx) : wheelX + dx / Math.max(150, ppu * 1.9);
      // a nudge leaves the open film alone; past an eighth of a step the ring is yours
      if (!side.engaged) { if (!notch && Math.abs(wheelX - side.x0) < 0.12) return; side.engaged = true; interrupt(); ring.mode = 'wheel'; }
      const f = wrap(Math.round(wheelX));
      if (f !== sideShown) { sideShown = f; setIndex(f); }
    },
    end() {
      if (!side) return;
      const engaged = side.engaged; side = null; sideShown = -1;
      if (!engaged) return;
      ring.target = Math.round(wheelX); ring.mode = 'spring';
      scheduleResume(0.12, 0.2);
    },
  });

  // ---------- scroll away: the open window closes, the ring lies down ----------
  function setFold(p) {
    if (p > 0.06 && !folded && introDone && !busy) {
      folded = true; interrupt();
      if (pinState.on != null || pinState.motion) hop(new THREE.Vector3(0, 0, 0), { dur: 0.5, peak: 0.45 });
    } else if (p < 0.02 && folded) {
      folded = false;
      cards.forEach((c) => { c.stand.target = 1; });
      scheduleResume(0.8);
    }
    if (folded) {
      const sweep = [4, 3, 5, 2, 6, 1, 7, 0];
      sweep.forEach((i, k) => { cards[i].stand.target = p > 0.1 + k * 0.045 ? 0 : 1; });
    }
  }

  // ---------- frame ----------
  let last = performance.now(), lastLife = 0;
  function tick(now) {
    let dt = (now - last) / 1000; last = now;
    dt = Math.min(dt, 0.1);
    if (frozen) dt = 0;
    frameDt = Math.max(dt, 1e-4);
    clock += dt;
    for (let k = waits.length - 1; k >= 0; k--) if (clock >= waits[k].t) { const w = waits[k]; waits.splice(k, 1); w.res(); }
    // ring physics
    if (ring.mode === 'glide') {
      const g = ring.glide, u = clamp((clock - g.t0) / g.dur);
      ring.x = lerp(g.from, g.to, easeInOutSine(u)); ring.v = 0;
      if (u >= 1) ring.mode = 'spring';
    } else if (ring.mode === 'wheel') {
      const nx = lerp(ring.x, wheelX, 1 - Math.exp(-dt * 18)); ring.v = lerp(ring.v, (nx - ring.x) / Math.max(dt, 1e-3), 0.5); ring.x = nx;
    } else if (ring.mode === 'coast') {
      ring.x += ring.v * dt; ring.v *= Math.exp(-dt * 3.4);
      if (Math.abs(ring.v) < 0.55) { ring.mode = 'spring'; ring.target = Math.round(ring.x + ring.v * 0.18); setIndex(wrap(ring.target)); }
    }
    const subs = Math.max(2, Math.ceil(dt / 0.008)), sdt = dt / subs;
    for (let s = 0; s < subs; s++) {
      if (ring.mode === 'spring') { const a = -ring.k * (ring.x - ring.target) - ring.c * ring.v; ring.v += a * sdt; ring.x += ring.v * sdt; }
      cards.forEach((c) => { c.stand.step(sdt); c.open.step(sdt); c.dip.step(sdt); c.hover.step(sdt); });
      pinState.squash.step(sdt); pinState.yaw.step(sdt); pinState.tx.step(sdt); pinState.tz.step(sdt); pinState.ty.step(sdt);
    }
    // daylight in the scene, the lamps, a flash where the pin landed
    G += (Gt - G) * (1 - Math.exp(-dt * 2.6));
    hemi.intensity = lerp(0.5, 1.9, G); sun.intensity = lerp(0.2, 2.3, G);
    hemi.color.copy(SKY_NIGHT).lerp(SKY_DAY, G); hemi.groundColor.copy(GRD_NIGHT).lerp(GRD_DAY, G);
    cards.forEach((c) => {
      evalFlicks(c);
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 2.2);
      if (c.lamp > 1 && !c.flk.lamp) c.lamp = Math.max(1, c.lamp - dt * 0.5);
    });
    // night life: now and then someone switches a light, somewhere in the ring
    if (mode === 'night' && !busy && clock - lastLife > 1.6) {
      lastLife = clock + rand() * 1.4;
      const pool = cards.filter((c) => !c.flk.lamp && c.i !== frontIndex());
      const c = pool[Math.floor(rand() * pool.length)]; if (c) flick(c, 'lamp', c.lamp < 0.5 ? ON : OFF);
    }
    cards.forEach((c) => { c.hover.target = (c.i === hovered && openIdx !== c.i) ? 1 : 0; poseCard(c); });
    posePin(dt);
    stepWave();
    ripples.forEach((r) => {
      if (!r.mesh.visible) return;
      const t = (clock - r.t0) / 1.5;
      if (t >= 1) { r.mesh.visible = false; return; }
      const e = 1 - Math.pow(1 - t, 2.4);
      r.mat.uniforms.uR.value = e * 2.3 * r.size;
      r.mat.uniforms.uW.value = (0.05 + 0.16 * t) * r.size;
      r.mat.uniforms.uA.value = r.a * Math.pow(1 - t, 1.6) * smooth(clamp(t * 8));
    });
    if (shot) idxBar.style.transform = `scaleX(${clamp((clock - shot.start) / shot.hold).toFixed(4)})`;
    placeCaption();
    render();
  }
  function render() { renderer.render(scene, camera); }
  function start() {
    if (running || held) return; running = true; last = performance.now();
    atlasVideo?.play().catch(() => {});
    if (shot) shot.pl.v.play().catch(() => {});
    renderer.setAnimationLoop(tick);
  }
  function stop() {
    if (!running) return; running = false; renderer.setAnimationLoop(null);
    atlasVideo?.pause(); players.forEach((p) => p.v.pause());
  }

  // ---------- boot ----------
  const gate = window.VZLoader ? window.VZLoader.go : Promise.resolve();
  new ResizeObserver(layout).observe(hero);
  layout();
  const allDay = () => { cards.forEach((c) => { c.day = 1; c.dayOn = true; c.lamp = 1; }); mode = 'day'; G = Gt = 1; wave.r = 99999; hero.classList.add('is-lit'); };
  cards.forEach(poseCard);
  if (reduced) {
    allDay(); introDone = true; busy = false;
    pinState.visible = true; pinState.on = LAND; openIdx = LAND; cards[LAND].open.x = cards[LAND].open.target = 1;
    cards.forEach(poseCard);
    playShot(cards[LAND], run); setCaption(cards[LAND]); setIndex(LAND);
    posePin(0.016); stepWave(); onDay(null);
  } else if (startLit) {
    // arrived from a lit page: the lights are on; the pin still drops in and starts the films
    allDay(); stepWave(); onDay(null); setIndex(LAND);
    preload(cards[LAND].clip, 0);   // the first film loads behind the loading screen (assets/loader/)
    (async () => {
      await gate;
      const my = ++run; await wait(0.5); if (!alive(my)) return;
      await drop(LAND, 0.7); if (!alive(my)) return;
      introDone = true; busy = false;
      await wait(0.26); if (alive(my)) cycle(my);
    })();
  } else {
    setIndex(LAND); stepWave();
    preload(cards[LAND].clip, 0);   // the first film loads behind the loading screen (assets/loader/)
    gate.then(nightIntro);          // the night starts as the loader opens onto the ring
  }
  const io = new IntersectionObserver(([en]) => { (en.isIntersecting && !document.hidden) ? start() : stop(); }, { threshold: 0.01 });
  io.observe(hero);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (hero.getBoundingClientRect().bottom > 0) start(); });
  if (reduced) start();

  const api = {
    step, bringToFront, setFold, nightAgain, lightUp, hold: holdShow,
    openRect: () => (openIdx >= 0 && cards[openIdx].open.x > 0.6 ? filmRect(cards[openIdx]) : null),   // the open window's picture (viewport px; tests)
    get mode() { return mode; }, get busy() { return busy; },
    // where the loader's dot lands: the middle of the front window, where the pin comes down and the light starts
    focus() { const c = cards[frontIndex()]; const [x, y] = toScreen(c.mid); const r = canvas.getBoundingClientRect(); return { x: r.left + x, y: r.top + y }; },
    ready: Promise.all([atlasVideo, reduced ? null : players[0].v].filter(Boolean).map((v) => new Promise((r) => { if (v.readyState >= 3) r(); v.addEventListener('canplay', r, { once: true }); setTimeout(r, 4000); }))),   // the atlas and the first film (for the loader)
    get state() { return { clock, openS: +openS.toFixed(3), openZ: +openZ.toFixed(3), pinK: +pinK.toFixed(3), tilt: [+pinState.tx.x.toFixed(3), +pinState.tz.x.toFixed(3)], ring: +ring.x.toFixed(3), open: openIdx, pin: pinState.on, mode, busy, folded, introDone, G: +G.toFixed(2), wave: Math.round(wave.r), days: cards.map((c) => +c.day.toFixed(2)), lamps: cards.map((c) => +c.lamp.toFixed(2)) }; },
  };
  index.querySelector('.prev')?.addEventListener('click', () => step(-1));
  index.querySelector('.next')?.addEventListener('click', () => step(1));
  window.__ring = api;
  return api;
}
