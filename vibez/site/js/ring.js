// VIBEZ · Paper Studio · the Pin Ring
// Eight prints stand in a ring on the bone paper. The mint pin directs them: it drops onto the deck, the deck
// unrolls into the ring, then the pin hops from print to print; the print it marks opens and plays its shot.
import * as THREE from '../../assets/vendor/three.module.min.js';
import { onSideScroll } from '../../assets/js/hwheel.js';
import { CUTS, cutSrc, atlasSrc } from '../../assets/film/cuts.js';   // each film's cut: its action, no morphs (tools/make_cuts.py)
import { filmTexture, seekTo } from '../../assets/js/filmtex.js';   // per-frame uploads (Chrome under-reports frames of off-page videos)
import { openPlayer } from '../../assets/js/player.js';   // tap the open print: the launch film, big, with sound
import { LIGHT, LIGHT_FPS } from '../../assets/film/light.js';   // each film's light, frame by frame (tools/make_light.py)
import { createRoomLight } from './roomlight.js';   // the paper under the grain: the room takes the film's colour
import { createStageLight, CUE } from './stagelight.js';   // over everything: each film's lighting cue, the type included
import { createProps } from './props.js';   // and the films' own things, carried out of the picture on to the page
import { PIN_D as pinD, MINT_D as mintD, paintBack, paintBackFx } from './backs.js';   // the prints' backs, one per film
import { Flip, touchTime } from './flip.js';   // how a print stands up and lies down: authored moves with weight
import { PHONE, scrollTop, scrollLeft } from './phone-gate.js';   // phones: the same picture, cheaper (NOTES.md, "Phone hero performance")
import { settled } from './settle.js';   // (soft: the prints' backs wait for the page to settle)

const ASSETS = '../assets/';
export const CLIPS = [
  { id: 'flight',     title: 'Book your flight',          line: '1,700+ airlines, at member prices.',            in: 0, out: CUTS.flight },
  { id: 'stay',       title: 'And your stay',             line: '3 million+ hotels, booked in the same app.',     in: 0, out: CUTS.stay },
  { id: 'table',      title: 'Book a table',              line: 'Find restaurants. Try something new.',           in: 0, out: CUTS.table },
  { id: 'venues',     title: 'Reserve in real time',      line: 'The best venues, with live availability.',       in: 0, out: CUTS.venues },
  { id: 'favourites', title: 'Find new favourites',       line: 'Tips from people who’ve been there.',            in: 0, out: CUTS.favourites },
  { id: 'friends',    title: 'See who’s out',             line: 'Friends and new faces nearby. Meet at 9?',       in: 0, out: CUTS.friends },
  { id: 'ticket',     title: 'Your phone is your ticket', line: 'Secure payment, the ticket in your pocket.',     in: 0, out: CUTS.ticket },
  { id: 'points',     title: 'Earn points and cashback',  line: 'Every visit brings bonuses and perks.',          in: 0, out: CUTS.points, light: true },
];
// Each film's room: the colour the studio takes while it plays, from the film's own world, and the ink the page's
// quiet type and the shadows take with it. Round the ring the rooms go in pairs, cool and warm, light and deep, and
// the last two warm up into the rose of the coins.
const TONES = {
  flight:     { room: '#E1E9E7', ink: '#1C5158' },   // morning sky over the clouds
  stay:       { room: '#CFE0DB', ink: '#0B4A4E' },   // the bed's teal velvet
  table:      { room: '#F1DCD3', ink: '#713B32' },   // rosé by candlelight
  venues:     { room: '#E8D4AE', ink: '#5E4420' },   // brass and the red carpet: the evening
  favourites: { room: '#D8E7E1', ink: '#1F524C' },   // sea glass, the map's water
  friends:    { room: '#BCD2CC', ink: '#0D3B3F' },   // dusk: friends heading out
  ticket:     { room: '#F2D8C6', ink: '#69402F' },   // stage light, peach: the warmth rising into the last
  points:     { room: '#E7C3B3', ink: '#723324' },   // rose clay, the coins' world
};
const PAPER = { room: '#ECE6D9', ink: '#0B3F44' };   // the bare studio
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
// the films' light tracks, unpacked: per frame 6 colours (lower half L M R, upper half L M R)
const TRACK = Object.fromEntries(Object.entries(LIGHT).map(([id, hex]) => [id, Float32Array.from({ length: hex.length / 2 }, (_, k) => parseInt(hex.slice(k * 2, k * 2 + 2), 16) / 255)]));

const FILM = { id: 'lightson', title: 'Lights on', line: 'The pin lands on the table and the night begins.', in: 0, out: CUTS.lightson, delay: 1.7 };   // its title once the lights are on (0.67 s in)

const N = 8, TAU = Math.PI * 2;
const R = 2.15, CW = 0.9, CH = 1.6, CR = 0.055, DEPTH = 0.016, BORDER = 0.022;
const PIN_H = 0.56;
const BONE = new THREE.Color('#EDE7DA');
const IVORY = new THREE.Color('#F7F3EA');
// light travels from the upper left (and a little in front) towards lower right and back
const L = new THREE.Vector3(0.55, -1.0, -0.38).normalize();
const TO_LIGHT = L.clone().negate();
const SHADOW = new THREE.Color('#5E4C38');   // (takes a deep tone of the room: roomFrame)
const SHADOW0 = [SHADOW.r, SHADOW.g, SHADOW.b];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const wrap = (x) => ((x % N) + N) % N;
const wrapPi = (a) => a - TAU * Math.round(a / TAU);
// standing, a print turns to present itself; lying, it points out along its spoke. The turn between the two goes the
// short way round (it used to lerp the raw spoke angle, so the prints left of the front spun nearly a full turn)
const presentYaw = (theta) => 0.46 * Math.sin(theta);
const turnAt = (theta) => presentYaw(theta) - wrapPi(theta);
// the intro's deal: the top print first, then pair by pair round both sides of the ring, 1/4 beat apart (the right of
// each pair a hair first); this is the deck's order too, top to bottom. A dealt print is flicked off the deck: fast,
// then friction brings it to a crisp stop (dealEase)
const DEAL = [0, 1, 7, 2, 6, 3, 5, 4], DEAL_RANK = DEAL.map((_, i) => DEAL.indexOf(i));
const DEAL_AT = DEAL_RANK.map((r) => Math.ceil(r / 2) * 0.125 + (r && r % 2 === 0 ? 0.03 : 0)), DEAL_T = 0.7;
const dealEase = (u) => 1 - Math.pow(1 - u, 2.2);

class Spring {
  constructor(x = 0, k = 170, c = 18) { this.x = x; this.v = 0; this.target = x; this.k = k; this.c = c; }
  step(dt) { const a = -this.k * (this.x - this.target) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; }
  get settled() { return Math.abs(this.x - this.target) < 1e-3 && Math.abs(this.v) < 1e-3; }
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
  varying vec2 vUv; varying vec3 vNo; varying vec3 vNw; varying vec3 vWp; varying vec3 vTw; varying vec3 vBw;
  void main() {
    vUv = vec2(position.x / uSize.x + 0.5, position.y / uSize.y);
    vNo = normal;
    vNw = normalize(mat3(modelMatrix) * normal);
    vTw = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); vBw = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
    vec4 wp = modelMatrix * vec4(position, 1.0); vWp = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const cardFrag = /* glsl */`
  uniform sampler2D uAtlas; uniform sampler2D uFull; uniform sampler2D uBack; uniform sampler2D uBackFx;
  uniform vec4 uTile; uniform float uZoom; uniform float uFullMix; uniform float uFog; uniform float uBlur; uniform float uLift;
  uniform vec3 uBg; uniform vec3 uAmb; uniform vec3 uIvory; uniform vec3 uToLight; uniform vec2 uSize; uniform float uR; uniform float uBorder;
  varying vec2 vUv; varying vec3 vNo; varying vec3 vNw; varying vec3 vWp; varying vec3 vTw; varying vec3 vBw;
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
    if (vNo.z > 0.5) {
      vec2 p = (vUv - 0.5) * uSize; p.y = (vUv.y - 0.5) * uSize.y;
      float d = sdRoundBox(p, uSize * 0.5 - uBorder, max(uR - uBorder * 0.7, 0.004));
      float aa = fwidth(d) * 0.9;
      float inside = 1.0 - smoothstep(-aa, aa, d);
      vec2 iuv = p / (uSize - 2.0 * uBorder) + 0.5;
      iuv = 0.5 + (iuv - 0.5) * 0.985;
      iuv = 0.5 + (iuv - 0.5) / uZoom;                 // the slow push-in while it is open
      vec3 img = atlas(iuv, uBlur * 1.6);
      if (uFullMix > 0.001) img = mix(img, texture2D(uFull, iuv).rgb, uFullMix);
      // a print: the image sits a hair inside its ivory edge, with the faintest inner line
      float rim = smoothstep(aa * 3.0, 0.0, abs(d + aa * 1.5)) * 0.06;
      col = mix(uIvory * uAmb, img * (1.0 - rim), inside);   // the ivory edge takes the room's light, the picture keeps its own
      col *= 0.95 + 0.06 * lit;
      col *= 1.0 + 0.022 * (vUv.y - 0.5) - 0.018 * (vUv.x - 0.5) + uLift * 0.02;
    } else if (vNo.z < -0.5) {
      // the back (backs.js): its art, and the foil map (r pearl foil, g mint, b the emboss's height)
      vec2 bu = vec2(1.0 - vUv.x, vUv.y);
      vec3 art = texture2D(uBack, bu).rgb;
      vec3 fx = texture2D(uBackFx, bu).rgb;
      // the emboss: the height's slope (read a little soft) tips the normal; the texture's u runs along -x on the back
      vec2 e = vec2(1.5 / 468.0, 1.5 / 832.0);
      float hx = texture2D(uBackFx, bu + vec2(e.x, 0.0), 0.8).b - texture2D(uBackFx, bu - vec2(e.x, 0.0), 0.8).b;
      float hy = texture2D(uBackFx, bu + vec2(0.0, e.y), 0.8).b - texture2D(uBackFx, bu - vec2(0.0, e.y), 0.8).b;
      vec3 n = normalize(normalize(vNw) - 1.1 * (hx * -vTw + hy * vBw));
      float litB = clamp(dot(n, uToLight), 0.0, 1.0);
      col = art * uAmb * (0.84 + 0.2 * litB);
      col *= 1.0 + 0.03 * (vUv.y - 0.5) + 0.025 * (vUv.x - 0.5);
      // the foil mirrors the studio: a bright band where the paper meets the far wall, the window up to the left
      vec3 vd = normalize(cameraPosition - vWp), rv = reflect(-vd, n);
      float band = exp(-pow((rv.y - 0.16) / 0.22, 2.0)) * (0.75 + 0.25 * sin(dot(rv.xz, vec2(7.0, 4.0)) + rv.y * 5.0));
      float win = pow(max(dot(rv, uToLight), 0.0), 10.0);
      float streak = 0.5 + 0.5 * sin(dot(rv, vec3(5.0, 3.0, -4.0)) + (vUv.x - vUv.y) * 7.0);   // a sheen that runs across as it moves
      float env = clamp(0.2 + 0.55 * band + 0.25 * streak * streak + 1.1 * win, 0.0, 1.5);
      vec3 foil = art * (0.86 + 0.3 * env) + vec3(1.0, 0.97, 0.9) * (0.3 * win + 0.1 * band * streak);
      col = mix(col, foil, fx.r);
      col = mix(col, art * 1.02, fx.g * 0.9);   // the mint is its own light
    } else {
      col = uIvory * uAmb * (0.84 + 0.15 * lit);
    }
    col = mix(col, uBg, uFog);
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
    float pen = 0.014 + h * (uShape > 0.5 ? 0.09 : 0.15);   // penumbra grows with distance from the caster
    float wf = 1.0;
    if (uShape > 0.5) wf = mix(0.34, 1.0, smoothstep(0.0, 0.62, vUv.y));   // the pin: a V under a round head
    float halfW = 0.5 * wf * uSize.x;
    float dx = halfW - abs(vUv.x - 0.5) * uSize.x;
    float dy0 = vUv.y * uSize.y, dy1 = (1.0 - vUv.y) * uSize.y;
    float ax = smoothstep(-pen, pen, dx);
    float ay = smoothstep(-pen * 0.5, pen * 0.5, dy0) * smoothstep(-pen * 1.3, pen * 1.3, dy1);
    float castA = ax * ay * exp(-h * 0.62) * 0.30;
    float ao = exp(-h * 10.0) * smoothstep(-0.04, 0.03, dx) * smoothstep(-0.035, 0.03, dy0) * 0.30;
    if (uShape > 0.5) ao = exp(-h * 7.0) * smoothstep(-0.05, 0.04, dx) * smoothstep(-0.05, 0.03, dy0) * 0.5;   // where its tip meets the paper
    float a = (castA + ao) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }`;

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
export function initRing(opts) {
  const { hero, canvas, stage, caption, index, reduced = false, soft = false, onLand = () => {}, onFront = () => {}, onRoom = () => {} } = opts;   // (soft: WebGL in software only, home.js)
  const FADE = soft ? 1e-3 : 0.6;   // (reduced motion: the room's colour comes in over 0.6 s; soft: at once, each frame of a fade being a whole redraw in software)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  canvas.dataset.edge = 'skip';   // (Safari's bars take the paper round the prints, not the prints: edge-tint.js)
  renderer.setClearColor(0x000000, 0);
  // phones: the ring at the screen's own density, up to 3 (at 2 a 3x screen showed the pin's and the prints' edges upscaled,
  // soft beside the type; the canvas now ends at the stage's foot, so 3x costs less than the old full-height 2x did).
  // Everything else keeps 2. Tests: ?ringdpr=N (phones), ?cuttier=720|1080.
  const TQ = new URLSearchParams(location.search);
  const RING_DPR = PHONE ? Math.min(+TQ.get('ringdpr') || window.devicePixelRatio || 1, 3) : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(RING_DPR);
  // the cuts' tier: 720 where the open print is at most ~760 device px wide on the canvas (phones at 2x), else 1080
  let cutTier;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  // phones: the canvas's drawing buffer ends at the stage's foot (cropH, css px from the hero's top); nothing of the ring is
  // ever drawn below it (measured through whole cycles, standing and lying down: the lowest pixel is the open print's foot,
  // 2 px above the stage's foot). The canvas element still covers the whole hero (it is the drag and tap surface): its
  // buffer is drawn at its top, at the same scale (object-fit: contain, object-position: top), and cropCam renders only
  // the frame's top rows. All the ring's maths (picking, the props, the light, the player) stays on `camera`.
  const cropCam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  let cropH = 0;
  const target = new THREE.Vector3(0, 0.95, 1.2);
  const ELEV = THREE.MathUtils.degToRad(17.5);

  // lights (only the pin uses them; the prints are shaded in their own shader)
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd9ceb8, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.copy(TO_LIGHT).multiplyScalar(10); scene.add(sun);

  // ----- videos -----
  const mkVideo = (src) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.crossOrigin = 'anonymous';
    v.preload = 'auto'; if (src) v.src = src; return v;
  };
  let atlasTex;
  const atlasVideo = reduced ? null : mkVideo(atlasSrc(ASSETS)); // the eight films' rest loops (tools/make_cuts.py)
  if (atlasVideo) {
    atlasVideo.loop = true;
    atlasTex = filmTexture(THREE, atlasVideo);
    atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  } else {
    atlasTex = new THREE.TextureLoader().load(ASSETS + 'film/atlas.jpg');
    atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  atlasTex.colorSpace = THREE.NoColorSpace; atlasTex.anisotropy = 4;
  // two full-shot players: one playing, one preloading the next
  const players = [0, 1].map(() => { const v = mkVideo(''); const t = filmTexture(THREE, v); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return { v, t, id: null }; });   // mipmapped: the 1080 px film is shown far smaller
  const blank = new THREE.DataTexture(new Uint8Array([236, 230, 217, 255]), 1, 1); blank.needsUpdate = true;

  // ----- print backs: one per film (backs.js), painted one at a time while the loader plays -----
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const backTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };

  // ----- cards -----
  const cardGeo = new THREE.ExtrudeGeometry(roundedRect(CW, CH, CR), { depth: DEPTH, bevelEnabled: false, curveSegments: 7 });
  cardGeo.translate(0, 0, -DEPTH / 2);
  const shadowGroup = new THREE.Group(); scene.add(shadowGroup);
  const cards = CLIPS.map((clip, i) => {
    const uniforms = {
      uAtlas: { value: atlasTex }, uFull: { value: blank }, uBack: { value: blank }, uBackFx: { value: black },
      uTile: { value: new THREE.Vector4((i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 2, 0.25, 0.5) },
      uFullMix: { value: 0 }, uZoom: { value: 1 }, uFog: { value: 0 }, uBlur: { value: 0 }, uLift: { value: 0 },
      uBg: { value: BONE.clone() }, uAmb: { value: new THREE.Color(1, 1, 1) }, uIvory: { value: IVORY }, uToLight: { value: TO_LIGHT },
      uSize: { value: new THREE.Vector2(CW, CH) }, uR: { value: CR }, uBorder: { value: BORDER },
    };
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: cardVert, fragmentShader: cardFrag });
    const mesh = new THREE.Mesh(cardGeo, mat);
    const hinge = new THREE.Group(); hinge.add(mesh);
    const pivot = new THREE.Group(); pivot.add(hinge); scene.add(pivot);
    mesh.userData.i = i;
    // its shadow on the paper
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
      i, clip, mesh, hinge, pivot, uniforms, smesh, sg, local: [[-mu, -mv], [1 + mu, -mv], [1 + mu, 1 + mv], [-mu, 1 + mv]],
      deal: reduced ? 1 : 0, flip: new Flip(reduced ? 1 : 0, turnAt(i * TAU / N)), open: new Spring(0, 125, 19),
      dip: new Spring(0, 320, 13), hover: new Spring(0, 200, 22), fullMix: 0, fullTarget: 0, openT: 0, zoom: 1, top: new THREE.Vector3(),
    };
  });
  {
    const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 300 }) : setTimeout(fn, 16));
    const fonts = document.fonts ? Promise.all(['500 20px "Red Hat Mono"', '500 40px "Red Hat Display"'].map((f) => document.fonts.load(f))).catch(() => {}) : Promise.resolve();
    // (11 Dec, the speed pass) soft (WebGL in software, home.js): the backs only show while the ring is turned, so they
    // are painted once the page has settled, and given to the prints all together: one redraw, not eight
    (soft ? fonts.then(() => settled) : fonts).then(() => {
      const fx = backTex(paintBackFx());
      renderer.initTexture(fx);
      let k = 0; const held = [];
      const next = () => {
        const c = cards[k++];
        if (!c) { held.forEach(([hc, ht]) => { hc.uniforms.uBack.value = ht; hc.uniforms.uBackFx.value = fx; }); if (held.length && !running) render(); return; }
        const t = backTex(paintBack(c.clip.id, c.i, N, c.clip.title, c.clip.line));
        renderer.initTexture(t);   // upload now, a print at a time, not all in one frame later
        if (soft) held.push([c, t]);
        else { c.uniforms.uBack.value = t; c.uniforms.uBackFx.value = fx; if (!running) render(); }
        idle(next);
      };
      idle(next);
    });
  }

  // ----- the pin -----
  const pin = new THREE.Group(); scene.add(pin);              // at the tip: leans toward the cursor
  const pinBody = new THREE.Group(); pin.add(pinBody);        // squash, turn, the lean of a hop
  const pinInner = new THREE.Group(); pinBody.add(pinInner);
  {
    const s = PIN_H / 242.229, ox = 82.2, oy = 242.229;
    const ex = { depth: 22 * s, bevelEnabled: true, bevelThickness: 5 * s, bevelSize: 3.2 * s, bevelSegments: 4, curveSegments: 20 };
    const teal = new THREE.MeshStandardMaterial({ color: 0x007981, roughness: 0.42, metalness: 0.0 });
    const mint = new THREE.MeshStandardMaterial({ color: 0x00ffb2, roughness: 0.38, metalness: 0.0, emissive: 0x00ffb2, emissiveIntensity: 0.32 });
    pinD.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, teal)); });
    mintD.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, mint)); });
  }
  const pinState = {
    pos: new THREE.Vector3(0, reduced ? 0 : 5.2, 0), squash: new Spring(1, 260, 10), yaw: new Spring(-0.32, 60, 9), lean: 0,
    tx: new Spring(0, 55, 8), tz: new Spring(0, 55, 8), ty: new Spring(0, 45, 9),
    k: 1,     // size (phones: grows with an open print)
    on: null, // null = on the paper; else card index it stands on
    motion: null, visible: !reduced,
  };
  // pin shadow (a soft V under a round head, cast to the right and back)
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

  // ----- ripples on the paper (teal, low) -----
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
  function ripple(x, z, size = 1, a = 0.16, ink = room.inkNow) {
    const r = ripples[rippleNext++ % ripples.length];
    r.mat.uniforms.uColor.value.setRGB(...ink);   // in the room's ink
    r.mesh.position.set(x, 0.001, z); r.t0 = clock; r.size = size; r.a = a; r.mesh.visible = true;
  }

  // ---------- clock, waits, cancellation ----------
  let clock = 0, run = 0, running = false;
  const waits = [];
  const wait = (s) => new Promise((res) => waits.push({ t: clock + s, res }));
  const alive = (my) => my === run;

  // ---------- ring state ----------
  const ring = { x: 0, v: 0, target: 0, mode: 'spring', k: 70, c: 13 };
  let openIdx = -1, fold = 0, folded = false, introDone = reduced, dragging = false, hovered = -1;
  let shot = null; // { card, player, t0, hold, clip }

  function frontIndex() { return wrap(Math.round(ring.target)); }

  // ---------- layout: the ring stands in the stage element; lens shift keeps perspective natural ----------
  // the open print: where it stands, how big it gets, how big the pin on it gets (phones: framed to fill the stage)
  let W = 1, H = 1, ppu = 100, labelAbs = true, openX = 0, openZ = R + 2.85, openS = 1.4, pinK = 1, stageTop = -Infinity, openW = 0;   // (openW: the open print's width on screen, phones, css px)
  const OPEN_TILT = -0.06;
  // ---------- the room's light (roomlight.js): the paper takes the colour of the film that plays ----------
  // A film's room blooms out across the paper from the print the pin lands on, like pigment on wet paper; the fog the
  // far prints melt into, their ivory edges, the shadows, the ripples and the page's quiet type follow it.
  const BLOOM_T = 2.7;                       // s until a bloom has reached the paper's far edge
  const bloomR = (t) => 2.4 * easeOutCubic(clamp(t / 0.75)) + 340 * Math.pow(smooth(clamp((t - 0.15) / (BLOOM_T - 0.15))), 4);
  const room = {
    light: opts.ground ? (() => { try { return createRoomLight(opts.ground); } catch (e) { console.warn('room light', e); return null; } })() : null,
    base: rgb(PAPER.room), ink: rgb(PAPER.ink), blooms: [], inkNow: rgb(PAPER.ink), hexNow: PAPER.room,
    invVP: new THREE.Matrix4(), heroTop: 0, heroLeft: 0, camKey: 0, cssInk: '', cols: new Float32Array(18),
  };
  // the pin lands, the print opens: its room spreads from where it stands (reduced motion: it fades in in place)
  function bloomTo(tone, x, z) {
    if (!tone) return;
    const col = rgb(tone.room), ink = rgb(tone.ink);
    const top = room.blooms[room.blooms.length - 1];
    if (top && top.col.every((v, k) => Math.abs(v - col[k]) < 1e-3)) return;   // already that room
    if (!top && room.base.every((v, k) => Math.abs(v - col[k]) < 1e-3)) return;
    if (room.blooms.length >= 2) { const b = room.blooms.shift(); room.base = b.col; room.ink = b.ink; }
    room.blooms.push({ col, ink, x, z, t0: clock, seed: Math.random() * 40 });
    if (!reduced) ripple(x, z, 1.05, 0.2, ink);   // the beat it starts on, in its own ink
    // the page's headline is the room's: it is reprinted as this front passes under it (js/headline.js)
    onRoom(tone === PAPER ? 'paper' : Object.keys(TONES).find((k) => TONES[k] === tone), { ink: tone.ink, from: scr(x, 0, z), reach: (px, py) => reachAt(x, z, px, py) });
  }
  // how long until a bloom that starts now at (x, z) reaches the paper under a hero pixel (s): the floor point the room
  // light draws there (roomlight.js, above the horizon the paper's far edge), its front without the ragged edge
  function reachAt(x, z, px, py) {
    if (reduced) return 0;
    const nx = px / W * 2 - 1, ny = 1 - py / H * 2;
    ray0.set(nx, ny, -1).unproject(camera); ray1.set(nx, ny, 1).unproject(camera);
    const dx = ray1.x - ray0.x, dy = ray1.y - ray0.y, dz = ray1.z - ray0.z;
    let qx, qz;
    if (dy < -1e-5) { const t = -ray0.y / dy; qx = ray0.x + dx * t; qz = ray0.z + dz * t; }
    else { const l = Math.hypot(dx, dz) || 1; qx = ray0.x + dx / l * 600; qz = ray0.z + dz / l * 600; }
    const d = Math.min(600, Math.hypot(qx - x, qz - z));
    if (bloomR(BLOOM_T) <= d) return BLOOM_T;
    let lo = 0, hi = BLOOM_T;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (bloomR(m) < d) lo = m; else hi = m; }
    return hi;
  }
  const roomAt = (x, z) => {
    let c = room.base;
    for (const b of room.blooms) {
      const t = clock - b.t0, r = reduced ? 1e4 : bloomR(t), soft = 0.018 * r + 0.012;
      const k = (reduced ? smooth(clamp(t / FADE)) : 1) * (1 - clamp((Math.hypot(x - b.x, z - b.z) - (r - soft)) / (2 * soft)));
      if (k > 0) c = c.map((v, i) => lerp(v, b.col[i], k));
    }
    return c;
  };
  const amb = (c) => [0, 1, 2].map((i) => lerp(1, c[i] / [0.925, 0.902, 0.851][i], 0.42));
  const NO_BLOOM = [0, 0, 0, 0], NO_COL = [0, 0, 0];
  // the hero scrolled away: the paper's light fades and the page's own ground (its chapters' colours) shows
  function roomFade() {
    if (!room.light) return 0;
    const fade = clamp((room.heroTop - scrollTop() + H) / (window.innerHeight * 0.6));   // (phones: from the scroll event; reading it here forced a layout every frame)
    if (room.fade !== fade) { room.fade = fade; room.light.canvas.style.opacity = fade.toFixed(3); }
    return fade;
  }
  if (room.light) window.addEventListener('scroll', roomFade, { passive: true });
  function roomFrame() {
    // a bloom that has reached the far edge becomes the room
    while (room.blooms.length && clock - room.blooms[0].t0 >= (reduced ? FADE : BLOOM_T)) { const b = room.blooms.shift(); room.base = b.col; room.ink = b.ink; }
    // the page's quiet type and the ripples: the newest room's ink, as it spreads
    const nb = room.blooms[room.blooms.length - 1];
    const prog = nb ? smooth(clamp((clock - nb.t0) / (reduced ? FADE : 1.5))) : 1;
    const ink0 = room.blooms.length > 1 ? room.blooms[0].ink : room.ink;
    room.inkNow = nb ? ink0.map((v, i) => lerp(v, nb.ink[i], prog)) : room.ink;
    const ink255 = room.inkNow.map((v) => Math.round(v * 255)).join(', ');
    if (ink255 !== room.cssInk) {
      room.cssInk = ink255;
      hero.style.setProperty('--fg-2', `rgba(${ink255}, .55)`);
      hero.style.setProperty('--rule', `rgba(${ink255}, .16)`);
      hero.style.setProperty('--film', `rgb(${ink255})`);
    }
    // the room the camera sees most of (for the browser's bar and the ground under the page)
    const mid = roomAt(0, 2.5); room.hexNow = toHex(mid);
    // the prints: fog and ivory in the room's light where each stands; the shadows a deep tone of it
    cards.forEach((c) => {
      const rc = roomAt(c.pivot.position.x, c.pivot.position.z);
      c.uniforms.uBg.value.setRGB(rc[0] * 1.004, rc[1] * 1.004, rc[2] * 1.004);
      c.uniforms.uAmb.value.setRGB(...amb(rc));
    });
    SHADOW.setRGB(...[0, 1, 2].map((i) => lerp(SHADOW0[i], mid[i] * 0.36, 0.45)));
    if (!room.light) return;
    // the paper
    const top = room.heroTop - scrollTop(), left = room.heroLeft - scrollLeft();   // (from layout: reading the DOM here would force a layout)
    if (roomFade() <= 0) return;
    const bl = room.blooms.map((b) => {
      const t = clock - b.t0;
      return { col: b.col, f: [b.x, b.z, reduced ? 1e4 : bloomR(t), reduced ? smooth(clamp(t / FADE)) : 1], s: [b.seed, 0.4 * (1 - smooth(clamp((t - 0.4) / 1.4)))] };
    });
    // the open print's light: its picture now (its cut's frame, else the rest pose its tile shows)
    let poolK = 0, foot = [0, 0, 1, 1], axes = [1, 0, 0, 1];
    if (openIdx >= 0) {
      const c = cards[openIdx], clip = shot && shot.c === c ? shot.clip : c.clip, tr = TRACK[clip.id];
      if (tr) {
        const n = tr.length / 18;
        const f = shot && shot.c === c && c.fullMix > 0.5 ? clamp(Math.floor(shot.pl.v.currentTime * LIGHT_FPS), 0, n - 1) : n - 1;
        for (let k = 0; k < 18; k++) room.cols[k] = tr[f * 18 + k];
        const e = c.mesh.matrixWorld.elements, sc = c.pivot.scale.x;
        const rl = Math.hypot(e[0], e[2]) || 1, fl = Math.hypot(e[8], e[10]) || 1;
        foot = [c.pivot.position.x, c.pivot.position.z, CW * 0.5 * sc, 0.75 * sc];
        axes = [e[0] / rl, e[2] / rl, e[8] / fl, e[10] / fl];
        poolK = smooth(clamp((c.open.x - 0.15) / 0.85)) * 0.8;
      }
    }
    room.light.render({
      hero: [left, top, W, H], invVP: room.invVP.elements, camKey: room.camKey + ':' + W + 'x' + H,
      base: room.base,
      b1: bl[0] ? bl[0].col : NO_COL, f1: bl[0] ? bl[0].f : NO_BLOOM, s1: bl[0] ? bl[0].s : [0, 0],
      b2: bl[1] ? bl[1].col : NO_COL, f2: bl[1] ? bl[1].f : NO_BLOOM, s2: bl[1] ? bl[1].s : [0, 0],
      foot, axes, poolK, cols: room.cols,
    });
  }

  // ---------- the stage light (stagelight.js): each film's lighting cue, over the whole hero ----------
  // A print opens: its film's cue comes up (0.7 s) and plays from that moment, timed to the film; it closes: the cue
  // goes (1.1 s) as the next one comes up. The light sources stand at the open place (where every open print stands).
  const lights = {
    light: !reduced && opts.ground && !new URLSearchParams(location.search).has('nostage')
      ? (() => { try { return createStageLight(hero); } catch (e) { console.warn('stage light', e); return null; } })() : null,
    head: [-4, 0, 1.5],   // the paper under the headline: x, z, and a radius that spans it (layout)
    left: -1e3,           // the paper's x left of which the copy stands, at the foot of the picture (layout; phones: none)
    cues: [], quad: new Float32Array(8), print: new Float32Array(4), film: [0.92, 0.9, 0.85], freeze: null,
  };
  lights.props = lights.light ? (() => { try { return createProps(hero); } catch (e) { console.warn('props', e); return null; } })() : null;
  function cueTo(id) {
    if (!lights.light || !(id in CUE)) return;
    lights.cues.forEach((q) => { q.target = 0; });
    lights.cues.push({ id: CUE[id], t0: clock, k: 0, target: 1, room: rgb(TONES[id].room) });
    measureHead();   // (the headline: where it is now)
    lights.props?.start(id, clock);
  }
  function cueOff() { lights.cues.forEach((q) => { q.target = 0; }); lights.props?.stop(clock); }
  const ON_FILM_CLOCK = new Set(['flight', 'venues', 'stay', 'table', 'ticket', 'favourites', 'points']);   // (see stageFrame)
  const NO_ROOM = [0.93, 0.9, 0.85];
  const sv = new THREE.Vector3();
  const scr = (x, y, z) => { sv.set(x, y, z).project(camera); return [(sv.x * 0.5 + 0.5) * W, (-sv.y * 0.5 + 0.5) * H]; };
  // the paper point under a hero pixel
  const ray0 = new THREE.Vector3(), ray1 = new THREE.Vector3();
  function floorAt(px, py) {
    const nx = px / W * 2 - 1, ny = 1 - py / H * 2;
    ray0.set(nx, ny, -1).unproject(camera); ray1.set(nx, ny, 1).unproject(camera);
    const t = ray0.y / (ray0.y - ray1.y);
    return [ray0.x + (ray1.x - ray0.x) * t, ray0.z + (ray1.z - ray0.z) * t];
  }
  function measureHead() {
    const h1 = hero.querySelector('.h1');
    if (!h1) return;
    const hr = hero.getBoundingClientRect(), r = h1.getBoundingClientRect();
    const cx = r.left - hr.left + r.width * 0.4, cy = r.top - hr.top + r.height * 0.4;
    const c = floorAt(cx, cy), l = floorAt(r.left - hr.left, cy), rr = floorAt(r.right - hr.left, cy);
    lights.head = [c[0], c[1], Math.max(0.6, Math.hypot(rr[0] - l[0], rr[1] - l[1]) * 0.55)];
    // the copy's right edge at the foot of the picture: the friends' city keeps to the right of it (desktop)
    const copy = hero.querySelector('.hero-copy');
    lights.left = W >= 760 && copy ? floorAt(copy.getBoundingClientRect().right - hr.left + 24, H * 0.97)[0] : -1e3;
  }
  function stageFrame(dt) {
    if (!lights.light) return;
    for (const q of lights.cues) q.k = q.target > q.k ? Math.min(1, q.k + dt / 0.7) : q.target < q.k ? Math.max(0, q.k - dt / 1.1) : q.k;   // (it used to dip and climb back every frame at full strength)
    lights.cues = lights.cues.filter((q, k, a) => q.k > 0 || q.target > 0 || k === a.length - 1);
    if (lights.cues.length > 2) {   // turned fast: the newest and the brightest of the ones going
      const last = lights.cues.pop();
      lights.cues = [lights.cues.reduce((m, q) => (q.k > m.k ? q : m)), last];
    }
    let A = lights.cues.length > 1 ? lights.cues[0] : null, B = lights.cues[lights.cues.length - 1] || null;
    if (lights.freeze) { A = null; B = { id: lights.freeze[0], k: lights.freeze[2] ?? 1, t0: clock - lights.freeze[1], room: rgb(TONES[Object.keys(CUE).find((n) => CUE[n] === lights.freeze[0])].room) }; }
    const fade = room.fade ?? 1;
    const cueV = (q) => (q ? [q.id, smooth(q.k), clock - q.t0] : [0, 0, 0]);
    // the open print's film as it plays: its own time and the picture's push-in (friends.js hands its figures to it)
    const sf = shot && openIdx >= 0 && shot.c === cards[openIdx] ? shot : null;
    const film = sf ? { id: sf.clip.id, t: sf.pl.v.currentTime, zoom: sf.c.zoom, mix: sf.c.fullMix } : null;
    // the films in ON_FILM_CLOCK run their cue on the film's own clock while it plays (the plane's shadow races off
    // with the plane; the page's ropes open with the film's, the door's warm floods the page on the film's warm frame);
    // after that the cue's clock carries on from there
    if (film && ON_FILM_CLOCK.has(film.id) && film.t > 0 && !sf.pl.v.paused && !sf.pl.v.ended && !lights.freeze) {
      for (const q of lights.cues) if (q.id === CUE[film.id] && q.target === 1) q.t0 = clock - film.t;
      lights.props?.sync(film.id, clock - film.t);
    }
    // the open place: where the open print's foot stands, its scale, its axes (it faces the camera, a hair tilted)
    const foot = [openX, openZ, CW * 0.5 * openS, openS];
    const axes = [1, 0, 0, 1];
    // the open print's picture on screen: the cue never touches it
    let qk = 0;
    if (openIdx >= 0) {
      const c = cards[openIdx];
      qk = clamp((c.open.x - 0.2) / 0.6);
      const pts = [[-1, BORDER], [1, BORDER], [1, CH - BORDER], [-1, CH - BORDER]].map(([sx, y]) => toScreen(corner.set(sx * (CW / 2 - BORDER), y, 0).applyMatrix4(c.mesh.matrixWorld)));
      // its picture's top centre, height and width on screen (the cues' things come out of it)
      const tx = (pts[2][0] + pts[3][0]) / 2, ty = (pts[2][1] + pts[3][1]) / 2, bx = (pts[0][0] + pts[1][0]) / 2, by = (pts[0][1] + pts[1][1]) / 2;
      lights.print.set([tx, ty, Math.hypot(tx - bx, ty - by), Math.hypot(pts[2][0] - pts[3][0], pts[2][1] - pts[3][1])]);
      let area = 0; for (let k = 0; k < 4; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % 4]; area += x0 * y1 - x1 * y0; }
      if (area < 0) pts.reverse();
      pts.forEach(([x, y], k) => { lights.quad[k * 2] = x; lights.quad[k * 2 + 1] = y; });
      const cl = room.cols; lights.film = [0, 1, 2].map((i) => (cl[i] + cl[i + 3] + cl[i + 6] + cl[i + 9] + cl[i + 12] + cl[i + 15]) / 6);
    }
    lights.light.render({
      time: clock, invVP: room.invVP.elements, a: cueV(A), b: cueV(B), roomA: A ? A.room : NO_ROOM, roomB: B ? B.room : NO_ROOM, foot, axes,
      quad: lights.quad, qk, film: lights.film, head: lights.head, print: lights.print, left: lights.left, fade,
      stay: lights.props?.stayShadow({ film, qk, quad: lights.quad, foot, project: scr }) || null,   // (stay.js: its shadows in the sun)
    });
    // the pin on the open print, on screen (things behind the print pass behind it too): its tip, head centre, radius
    const pp = pinState.pos, pk = pinState.k ?? 1;
    const tip = scr(pp.x, pp.y, pp.z), hd = scr(pp.x, pp.y + PIN_H * pk * 0.68, pp.z), hr = Math.abs(scr(pp.x, pp.y + PIN_H * pk, pp.z)[1] - hd[1]);
    lights.props?.frame({ clock, fade, W, H, foot, qk, quad: lights.quad, print: lights.print, pin: pin.visible ? [tip[0], tip[1], hd[0], hd[1], hr] : null, project: scr, floorAt, film });
  }

  // phones: the stage runs to the foot of the first screen (the smallest visible height, with the browser's bars
  // showing), so the print that comes forward is seen whole without scrolling, and the reel under it (its count and
  // arrows) is on the first screen too, REEL_GAP clear of its foot. (8 Dec: the reel was just under it, behind Safari's
  // bottom bar, which also covers the screen's last 4 px: iOS 26.5 simulator. home.css took the room from above the
  // headline.)
  const svh = document.createElement('div');
  svh.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(svh);
  const REEL_GAP = 10;
  function fitStage() {
    if (hero.clientWidth >= 760) { if (stage.style.height) stage.style.height = ''; return; }
    const vis = svh.offsetHeight || window.innerHeight;
    const top = stage.getBoundingClientRect().top + window.scrollY;
    const is = index && getComputedStyle(index);
    const under = is && is.position !== 'absolute' && is.display !== 'none' ? index.offsetHeight + (parseFloat(is.marginTop) || 0) + REEL_GAP : 10;
    const h = Math.round(clamp(vis - top - under, 340, 640));
    if (Math.abs(stage.offsetHeight - h) > 1) stage.style.height = h + 'px';
  }
  function layout() {
    fitStage();
    W = hero.clientWidth; H = hero.clientHeight;
    const phone = W < 760;
    // (phones: the label is placed beside the open print only where it is shown; it is hidden (home.css), and placing it
    // read its height back every frame, a forced layout. Desktop places it as before)
    { const ls = getComputedStyle(opts.label); labelAbs = ls.position === 'absolute' && !(PHONE && ls.display === 'none'); }
    const hr = hero.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    cropH = PHONE && phone ? Math.min(H, Math.ceil(sr.bottom - hr.top + 12)) : 0;
    if (cropH >= H) cropH = 0;
    renderer.setSize(W, cropH || H, false);
    canvas.style.objectFit = cropH ? 'contain' : ''; canvas.style.objectPosition = cropH ? '50% 0' : '';
    const sx = sr.left - hr.left + sr.width / 2, sy = sr.top - hr.top + sr.height * (phone ? 0.36 : 0.42);
    camera.aspect = W / H;
    const fovR = THREE.MathUtils.degToRad(camera.fov);
    ppu = Math.min(sr.width / (phone ? 5.0 : 5.0), sr.height / 3.6);
    openX = phone ? 0 : -0.22;
    const D = H / (2 * Math.tan(fovR / 2) * ppu);
    camera.position.set(target.x, target.y + Math.sin(ELEV) * D, target.z + Math.cos(ELEV) * D);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -(sx / W * 2 - 1);
    camera.projectionMatrix.elements[9] = (sy / H * 2 - 1);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    room.invVP.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    if (cropH) {   // the same view, its clip-space y stretched so the frame's top cropH rows fill the buffer
      cropCam.position.copy(camera.position); cropCam.quaternion.copy(camera.quaternion); cropCam.updateMatrixWorld();
      cropCam.projectionMatrix.copy(camera.projectionMatrix);
      const k = H / cropH, e = cropCam.projectionMatrix.elements;
      for (let c = 0; c < 4; c++) e[c * 4 + 1] = k * e[c * 4 + 1] + (1 - k) * e[c * 4 + 3];
      cropCam.projectionMatrixInverse.copy(cropCam.projectionMatrix).invert();
    }
    room.heroTop = hr.top + window.scrollY; room.heroLeft = hr.left + window.scrollX; room.camKey++;
    if (lights.light) measureHead();
    stageTop = phone ? sr.top - hr.top : -Infinity;
    if (phone) fitOpen(sr.top - hr.top, sr.bottom - hr.top);
    else { openZ = R + 2.85; openS = 1.4; pinK = 1; }
    { const q = +TQ.get('cuttier'); cutTier = PHONE && phone && (q ? q === 720 : openW * RING_DPR <= 760) ? 720 : undefined; }
    if (!running) render();
  }
  // phones: the open print comes further forward, until it fills most of the screen's width with its foot near the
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
    // the pin's head must stay inside the stage: a smaller print if it does not
    let wT = Math.min(W * 0.8, 360);
    for (let n = 0; n < 6; n++) {
      solve(wT);
      const base = P(0, y, z)[1];
      const head = P(0, y + (CH * s + PIN_H * k * 1.06) * ct, z + (CH * s + PIN_H * k) * st)[1];
      const room = base - head, want = yB - (top + 6);
      if (room <= want + 0.5) break;
      wT *= want / room;
    }
    openS = Math.max(1.4, s); openZ = z; pinK = k; openW = wT;
  }

  // ---------- pose ----------
  const tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), proj = new THREE.Vector3();
  function poseCard(c) {
    const theta = (c.i - ring.x) * TAU / N;
    const f = c.flip, st = clamp(f.x, 0, 1.2);   // (flip.js: never through the paper)
    const stS = smooth(clamp(f.x));
    // deal: from the deck at the centre (card centred on the pin) out to the ring; it twists a little on the way and
    // straightens as it stops
    const de = dealEase(c.deal);
    const d = lerp(-CH / 2, R, de) + f.slide;
    const py0 = presentYaw(theta);
    // while lying flat the print points outward along its spoke; standing up it turns to present itself (the move's
    // turn, from the spoke's angle nearest where it starts)
    const base = py0 - f.turn, along = base + wrapPi(theta - base);
    const twist = c.deal < 1 ? (Math.sin(theta) < -1e-3 ? -1 : 1) * 0.16 * Math.sin(Math.PI * de) * (1 - de) : 0;
    const yaw = lerp(along, py0, f.yawK) + twist;
    // lying, the prints stack (the deck, in the deal's order): a print keeps its height until it is off the deck,
    // gliding a hair over the paper; flip.js lifts the foot as it stands up
    const rank = DEAL_RANK[c.i];
    const stack = (N - 1 - rank) * DEPTH * 1.1 * (1 - smooth(clamp(de * 2.4))) + 0.012 * Math.sin(Math.PI * de);
    const flatLift = (1 - stS) * (DEPTH * 0.5 + stack + 0.0015 * rank) + f.lift;
    let px = Math.sin(theta) * d, pz = Math.cos(theta) * d, py = flatLift;
    let ryaw = yaw, scale = 1, tilt = (1 - st) * Math.PI / 2;
    // hover: lift a hair
    py += c.hover.x * 0.045;
    // the dip when the pin lands on it
    py += c.dip.x;
    // opening: rise and come toward the viewer
    const o = c.open.x;
    if (Math.abs(o) > 1e-4) {
      const oc = clamp(o, -0.1, 1.1);
      px = lerp(px, openX, oc); pz = lerp(pz, openZ, oc); py = lerp(py, 0.06, oc);
      ryaw = lerp(ryaw, 0, clamp(oc)); scale = lerp(1, openS, oc); tilt = lerp(tilt, OPEN_TILT, clamp(oc));
    }
    c.pivot.position.set(px, py, pz);
    c.pivot.rotation.set(0, ryaw, 0);
    c.pivot.scale.setScalar(scale);
    c.hinge.rotation.set(tilt, f.roll, 0);   // (the roll: a twist about its long axis as it turns)
    c.mesh.scale.set(1 + f.squash * 0.4, 1 - f.squash, 1);   // (about its foot: the squash at a touch)
    c.pivot.updateMatrixWorld(true);
    // top centre (where the pin stands)
    c.top.set(0, CH, 0).applyMatrix4(c.mesh.matrixWorld);
    // fog + softness from depth (back of the ring melts into the paper)
    const zf = clamp((R + 0.4 - pz) / (2 * R + 0.4));
    const others = openIdx >= 0 && openIdx !== c.i ? clamp(cards[openIdx].open.x) : 0;
    c.uniforms.uFog.value = Math.min(0.5, Math.pow(zf, 1.4) * 0.34 + others * 0.12);
    c.uniforms.uBlur.value = zf * 0.9 + others * 0.8;
    c.uniforms.uLift.value = c.hover.x;
    // while it is open the camera moves in on its film, slowly (its rest never reads as a still); it eases back as it closes
    if (openIdx === c.i && c.open.target === 1 && !reduced) { c.openT += frameDt; c.zoom = 1 + 0.05 * (1 - Math.exp(-c.openT / 4)); }
    else { c.openT = 0; c.zoom += (1 - c.zoom) * (1 - Math.exp(-frameDt * 5)); }
    c.uniforms.uZoom.value = c.zoom;
    // full-shot crossfade
    c.fullMix = soft ? c.fullTarget : c.fullMix + (c.fullTarget - c.fullMix) * (1 - Math.exp(-frameDt * 16));   // (soft: at once, see FADE)
    c.uniforms.uFullMix.value = c.fullMix;
    // shadow on the paper
    const pos = c.sg.attributes.position.array, hh = c.sg.attributes.aH.array;
    for (let k = 0; k < 4; k++) {
      const [u, v] = c.local[k];
      tmp.set((u - 0.5) * CW, v * CH, 0).applyMatrix4(c.mesh.matrixWorld);
      const h = tmp.y;
      const t = h / -L.y;
      pos[k * 3] = tmp.x + L.x * t; pos[k * 3 + 1] = 0.002; pos[k * 3 + 2] = tmp.z + L.z * t;
      hh[k] = Math.max(0, h) / -L.y;
    }
    c.sg.attributes.position.needsUpdate = true; c.sg.attributes.aH.needsUpdate = true;
    c.smesh.material.uniforms.uSize.value.set(CW * scale, CH * scale);
    c.smesh.material.uniforms.uOpacity.value = (1 - zf * 0.35) * (0.35 + 0.65 * c.deal);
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
    // (squash + yaw springs are integrated in the fixed substeps in tick)
    if (p.motion) p.motion(dt);
    else if (p.on != null) { const c = cards[p.on]; p.pos.set(c.top.x, c.top.y - 0.012, c.top.z); }
    const sy = clamp(p.squash.x, 0.55, 1.4), sx = 1 / Math.sqrt(sy);
    // phones: the pin grows a little with the print it stands on, and shrinks back on its way to the next
    const kT = p.on != null ? lerp(1, pinK, clamp(cards[p.on].open.x)) : 1;
    p.k = lerp(p.k, kT, 1 - Math.exp(-dt * (p.on != null ? 20 : 7)));
    const k = p.k;
    aimPin();
    pin.position.copy(p.pos); pin.rotation.set(p.tx.x, 0, p.tz.x); pin.scale.setScalar(k);
    pinBody.scale.set(sx, sy, sx); pinBody.rotation.set(0, p.yaw.x + p.ty.x, p.lean);
    pin.visible = p.visible;
    // shadow: treat the pin as a little upright card facing the light
    const g = pinShadow.g, pos = g.attributes.position.array, hh = g.attributes.aH.array;
    // (it faces the light, not the camera: a card turned with the pin goes edge-on to a side light and its shadow
    // thins to a streak; the pin is round enough that the light always sees its whole V and head)
    const right = new THREE.Vector3(-L.z, 0, L.x).normalize();
    tiltE.set(p.tx.x, 0, p.tz.x);                 // the shadow leans with the pin
    for (let j = 0; j < 4; j++) {   // (j, not k: k is the pin's size)
      const [u, v] = pinShadow.local[j];
      const lx = (u - 0.5) * pinShadow.w * sx * k, ly = v * pinShadow.h * sy * k;
      tmp.set(right.x * lx, ly, right.z * lx).applyEuler(tiltE).add(p.pos);
      const h = tmp.y, t = h / -L.y;
      pos[j * 3] = tmp.x + L.x * t; pos[j * 3 + 1] = 0.003; pos[j * 3 + 2] = tmp.z + L.z * t;
      hh[j] = Math.max(0, h) / -L.y;
    }
    g.attributes.position.needsUpdate = true; g.attributes.aH.needsUpdate = true;
    pinShadow.mat.uniforms.uSize.value.set(pinShadow.w * sx * k, pinShadow.h * sy * k);
    pinShadow.mat.uniforms.uOpacity.value = p.visible ? 1.25 : 0;
    pinShadow.mesh.visible = p.visible;
  }

  // ---------- pin motions ----------
  function cancelPinMotion() { if (pinState.motion) { const m = pinState.motion; pinState.motion = null; m.done?.(false); } }
  // hop: anticipation squash, ballistic arc to a (possibly moving) target, squash on landing
  // phones: the pin's head never rises above the stage (on its way back from a big open print it moves away from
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
      const p = pinState, from = p.pos.clone();
      // phones: off the top of a big open print the pin barely rises (it has a long way down, and the copy is above)
      const lowHop = W < 760 && from.y > CH * 1.5 ? 0.3 : 1;
      let t = -antic, landed = false;
      p.on = null;
      p.squash.target = 0.8; // anticipation
      const destPos = () => (typeof dest === 'number' ? tmp.set(cards[dest].top.x, cards[dest].top.y - 0.012, cards[dest].top.z) : tmp.copy(dest));
      const m = (dt) => {
        t += dt;
        if (t < 0) return;
        if (p.squash.target !== 1) { p.squash.target = 1; p.squash.x = 1.14; p.squash.v = 0; }
        const u = clamp(t / dur);
        const to = destPos();
        const e = lerp(u, easeInOutSine(u), 0.35);
        const top = Math.max(from.y, to.y) + peak * lowHop;
        // vertical: two parabolas meeting at the apex (sharper climb, gravity fall)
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
          p.squash.x = 0.7; p.squash.v = 0; p.squash.target = 1;
          p.yaw.v += 0.45;
          if (typeof dest === 'number') { p.on = dest; const c = cards[dest]; c.dip.x = -0.028; c.dip.v = -0.5; }
          else ripple(to.x, to.z, 0.7, 0.13);
          resolve(true);
        }
      };
      m.done = resolve;
      p.motion = m;
    });
  }
  // drop from above onto the deck, shadow growing as it falls
  function drop(to, dur = 0.72) {
    cancelPinMotion();
    return new Promise((resolve) => {
      const p = pinState, from = p.pos.clone();
      let t = 0; p.visible = true; p.squash.x = 1.12;
      const m = (dt) => {
        t += dt; const u = clamp(t / dur);
        p.pos.set(to.x, lerp(from.y, to.y, u * u), to.z);
        p.yaw.target = lerp(0.45, -0.32, u);
        if (u >= 1) {
          p.motion = null; p.squash.x = 0.62; p.squash.v = 0; p.squash.target = 1; p.yaw.target = -0.32; p.yaw.v -= 0.6;
          resolve(true);
        }
      };
      m.done = resolve; p.motion = m;
    });
  }

  // ---------- shots ----------
  // A cut may run on past its `out` into a coda (flight's: tools/flight_web/flight.py --coda; the video is longer than
  // CUTS says): the plane, gone off to the right at the end of the film, glides back in from the left and settles into
  // the film's own cruise, which is what its tile shows. The print holds on its film's end (the video waits at `out`)
  // and plays the coda as it goes back into the ring (closeCard), then hands over to its tile, the same picture. The
  // look-ahead preload waits for a player that is playing a coda.
  function codaFrame() {
    for (const c of cards) {
      const k = c.coda;
      if (!k) continue;
      const v = k.pl.v;
      if (k.pl.id !== k.id) { c.coda = null; c.fullTarget = 0; c.fullMix = 0; continue; }   // its player went to another film
      if (!k.going) { if (!v.paused && filmPin == null && v.currentTime >= k.at - 0.5 / 60) v.pause(); continue; }   // the hold: wait on the film's end
      if (k.fading) {   // handed over: once the tile has the picture, the player is free
        if (c.fullMix > 0.01 && clock - k.fading < 0.8) continue;
        c.fullMix = 0; c.coda = null;
        const pend = k.pl.pending; k.pl.pending = null;
        if (pend) preload(pend, players.indexOf(k.pl));
      } else if (v.ended || v.currentTime >= v.duration - 0.1 || clock - k.going > k.len + 1) { c.fullTarget = 0; k.fading = clock; }   // (its last 0.1 s is the tile's picture)
      else if (v.paused) v.play().catch(() => {});
    }
  }
  function preload(clip, playerIdx, ahead = false) {
    const pl = players[playerIdx];
    if (ahead && cards.some((c) => c.coda && c.coda.going && c.coda.pl === pl)) { pl.pending = clip; return; }
    pl.pending = null;
    if (pl.id === clip.id) { if (pl.v.readyState >= 1) seekTo(pl.v, clip.in); return; }   // back to its start now, not at play
    pl.id = clip.id; pl.ready = false;
    pl.v.src = cutSrc(ASSETS, clip.id, cutTier);   // the best encode for this device, in the tier the open print needs (layout)
    if (clip.in) pl.v.currentTime = clip.in;
    const onReady = () => { pl.ready = true; };
    pl.v.addEventListener('canplay', onReady, { once: true });
    pl.v.load?.();
  }
  let filmPin = null;   // tests: the open print's film held at a time (holdFilm), the ring waits on it
  const REST = 0.55, MIN_OPEN = 2.6;   // an open print: its cut, a beat of its rest, at least MIN_OPEN s
  let playerIdx = 0;
  async function playShot(c, my, clip = c.clip) {
    if (reduced) {
      c.uniforms.uFull.value = new THREE.TextureLoader().load(ASSETS + 'film/posters/' + clip.id + '.jpg', (t) => { t.colorSpace = THREE.NoColorSpace; if (soft) c.fullTarget = 1; });
      if (!soft) c.fullTarget = 1;   // (soft: once its still is in, as it shows at once)
      return true;
    }
    const pl = players[playerIdx];
    preload(clip, playerIdx);
    seekTo(pl.v, clip.in);   // a preloaded film is already there (a needless seek drops its first frames)
    const p = pl.v.play(); p?.catch?.(() => {});
    // wait until it can play, max 1.2 s (a preloaded film already can); the atlas tile keeps playing meanwhile. Its
    // texture shows the first frame from the start and every frame after it (filmTexture), so none of the cut is lost
    const t0 = clock;
    while (alive(my) && pl.v.readyState < 3 && clock - t0 < 1.2) await wait(0.02);
    if (!alive(my)) return false;
    const got = pl.v.readyState >= 3;
    if (got) { c.uniforms.uFull.value = pl.t; c.fullTarget = 1; }
    shot = { c, pl, clip, start: clock, hold: Math.max(clip.out - clip.in + REST, MIN_OPEN) };
    c.coda = got && pl.v.duration > clip.out + 0.1 ? { pl, id: clip.id, at: clip.out, len: pl.v.duration - clip.out, going: 0 } : null;
    const hold = shot.hold;
    // preload the next while this one plays
    const nextPlayer = 1 - playerIdx;
    preload(CLIPS[wrap(c.i + 1)], nextPlayer, true);
    // the cut plays to its end and stops on its rest pose (the picture its tile shows), which the print keeps until it
    // closes (closeCard hands it back to the tile as it goes)
    while (alive(my) && (clock - shot.start < hold || filmPin != null)) await wait(0.04);
    playerIdx = nextPlayer;
    if (!alive(my)) return false;
    if (!c.coda) setTimeout(() => pl.v.pause(), 400);   // (a coda plays on as the print closes)
    shot = null;
    return true;
  }

  // ---------- caption (inside the print, top left, like the film) + gallery label + index (DOM) ----------
  const label = opts.label;
  const capTitle = caption.querySelector('.cap-title');
  const labNum = label.querySelector('.num'), labLine = label.querySelector('.cap-line');
  let capFor = -1;
  function setCaption(c, clip = c.clip) {
    capFor = c.i;
    caption.classList.toggle('is-light', !!clip.light);
    capTitle.innerHTML = clip.title.split(' ').map((w, k, a) => `<span class="w"><span style="transition-delay:${(clip.delay || 0) + 0.05 + k * 0.055}s">${w}${k === a.length - 1 ? '<span class="stop">.</span>' : ''}</span></span>`).join(' ');
    capTitle.style.setProperty('--stop-delay', ((clip.delay || 0) + 0.35 + clip.title.split(' ').length * 0.055) + 's');
    if (labNum) labNum.textContent = clip === FILM ? 'The film' : `${String(c.i + 1).padStart(2, '0')} / 08`;   // (the home hero shows the count once, in its reel)
    labLine.textContent = clip.line;
    if (clip === FILM) idxText.textContent = 'The film · Lights on';
    caption.classList.remove('is-in', 'is-out'); label.classList.remove('is-in', 'is-out');
    capPending = true;
  }
  let capPending = false;
  function hideCaption() {
    capPending = false;
    caption.classList.remove('is-in'); caption.classList.add('is-out');
    label.classList.remove('is-in'); label.classList.add('is-out');
  }
  const idxText = index.querySelector('.idx-text'), idxBar = index.querySelector('.idx-bar i');
  // (phones: the reel's bar is written only while the reel is on screen or within 160 px of it, so a playing film does not
  // restyle, repaint and re-layer the page every frame for a bar nobody sees. Portrait phones show the reel's top edge at
  // the fold, so this counts in landscape, where the reel stands about 200 px under the first screen)
  let idxSeen = true;
  if (PHONE && window.IntersectionObserver) new IntersectionObserver((ens) => { idxSeen = ens[ens.length - 1].isIntersecting; }, { rootMargin: '0px 0px 160px 0px' }).observe(index);
  function setIndex(i) {
    idxText.textContent = `${String(i + 1).padStart(2, '0')} / 08 · ${CLIPS[i].title}`;
    idxBar.style.transform = 'scaleX(0)';
    onFront(i);
  }
  const corner = new THREE.Vector3(), corner2 = new THREE.Vector3();
  const toScreen = (v) => { v.project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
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
    if (capPending && c.open.x > 0.82) { capPending = false; caption.classList.add('is-in'); label.classList.add('is-in'); }
    if (labelAbs) {
      corner.set(CW / 2, 0.02, 0).applyMatrix4(c.mesh.matrixWorld);
      const [lx, ly] = toScreen(corner);
      const gx = lx + Math.max(24, W * 0.018), room = W - Math.max(16, W * 0.044) - gx;
      label.style.width = Math.max(150, Math.min(240, room)) + 'px';
      label.style.transform = `translate3d(${Math.round(gx)}px, calc(${Math.round(ly)}px - 100%), 0)`;
    }
  }

  // ---------- choreography ----------
  async function openCard(i, my, clip) {
    const c = cards[i];
    bloomTo(TONES[(clip || c.clip).id], c.pivot.position.x, c.pivot.position.z);   // its room spreads from where it stands
    cueTo((clip || c.clip).id);   // and its lighting cue comes up (stagelight.js)
    openIdx = i; c.open.target = 1;
    setCaption(c, clip);
    const ok = await playShot(c, my, clip);
    return ok;
  }
  function closeCard(i) {
    const c = cards[i]; c.open.target = 0; c.fullTarget = 0; hideCaption();
    const k = c.coda;   // its film ended and waits on its coda: play it as the print goes back (codaFrame hands over)
    if (k && k.going) c.fullTarget = k.fading ? 0 : 1;   // (closed again while it plays: let it)
    else if (k && k.pl.id === k.id && k.pl.v.currentTime >= k.at - 2 / 60) { k.going = clock; c.fullTarget = 1; k.pl.v.play().catch(() => {}); }
    else c.coda = null;
    cueOff();
    setTimeout(() => { if (openIdx === i && c.open.target === 0) openIdx = -1; }, 700);
    // it lands back in its slot: a small ripple at its foot
    setTimeout(() => { if (c.open.target === 0 && !folded) { ripple(c.pivot.position.x, c.pivot.position.z, 0.55, 0.09); } }, 520);
  }

  async function cycle(my, firstClip) {
    let F = frontIndex();
    setIndex(F);
    if (pinState.on !== F) { const ok = await hop(F, { dur: 0.6, peak: 0.7 }); if (!ok || !alive(my)) return; }
    await wait(0.12); if (!alive(my)) return;
    let clip = firstClip;
    while (alive(my)) {
      const ok = await openCard(F, my, clip || undefined); clip = null;
      if (!ok || !alive(my)) return;
      // lift off, put the print back, turn the ring one step, land on the next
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
      await wait(0.18);
    }
  }

  function interrupt({ home = true } = {}) {
    run++;
    if (openIdx >= 0) closeCard(openIdx);
    if (shot) { shot.pl.v.pause(); shot = null; }
    if (home && introDone && (pinState.on != null || pinState.motion)) hop(new THREE.Vector3(0, 0, 0), { dur: 0.55, peak: 0.5 });
  }
  let resumeTimer = 0;
  function scheduleResume(delay = 0.9, clip, tol = 0.02) {   // tol: how settled the ring must be (the pin's hop follows a moving print)
    clearTimeout(resumeTimer);
    const my = ++run;
    (async () => {
      await wait(delay);
      while (alive(my) && (dragging || ring.mode !== 'spring' || Math.abs(ring.x - ring.target) > tol)) await wait(0.05);
      if (!alive(my) || folded || reduced) return;
      cycle(my, clip);
    })();
  }

  async function intro() {
    const my = ++run;
    // the deck waits at the centre; the pin drops onto it
    pinState.pos.set(0, 5.2, 0); pinState.visible = true;
    await wait(0.35); if (!alive(my)) return;
    const deckTop = N * DEPTH * 1.1 + 0.004;
    await drop(new THREE.Vector3(0, deckTop, 0), 0.7);
    ripple(0, 0, 1.25, 0.17);
    onLand();
    const beat = clock;   // the pin's landing: the beat (0.5 s) the deal is counted from
    // the pin's impact deals the deck: the prints fly out as it lands, on its squash (6 Dec, Adrian: "it takes a while
    // before the cards fly from the middle"; they used to wait a beat, 0.5 s, for the ripple)
    const DEAL0 = 0.06;
    await wait(DEAL0); if (!alive(my)) return;
    // the deck is dealt out along the spokes (DEAL), and the prints stand up as it goes (flip.js, deal): the front
    // print's foot touches down on the fourth beat, each pair round both sides a quarter of a beat after the last, the
    // print at the back on the fifth beat
    cards.forEach((c) => {
      const r = DEAL_RANK[c.i], turn = turnAt((c.i - ring.x) * TAU / N);
      const touch = beat + DEAL0 + 1.0 + Math.ceil(r / 2) * 0.125 + (r && r % 2 === 0 ? 0.03 : 0);   // (a second after the deal starts, as before)
      c.flip.to(1, 'deal', { turn, delay: Math.max(0, touch - touchTime('deal', turn) - clock) });
    });
    const t0 = clock;
    await new Promise((res) => {
      const tick = () => {
        const t = clock - t0;
        cards.forEach((c) => { c.deal = clamp((t - DEAL_AT[c.i]) / DEAL_T); });
        // the pin settles down onto the paper as the deck leaves from under it
        const remaining = cards.filter((c) => c.deal < 0.25).length;
        if (!pinState.motion) pinState.pos.y += ((remaining * DEPTH * 1.1) - pinState.pos.y) * 0.25;
        if (cards.every((c) => c.deal >= 1)) { res(); return; }
        waits.push({ t: clock + 0.001, res: tick });
      };
      tick();
    });
    await wait(beat + DEAL0 + 1.7 - clock); if (!alive(my)) return;
    pinState.pos.y = 0;
    introDone = true;
    await wait(0.25); if (!alive(my)) return;
    cycle(my);
  }

  // ---------- input: drag turns the ring with inertia; click opens a print ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = cards.map((c) => c.mesh);
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.i : -1;
  }
  let down = null, lastX = 0, lastT = 0, velX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!introDone || folded) return;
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
      if (i >= 0 && i === openIdx && cards[i].open.x > 0.6) expand(i);   // the film playing: it grows into the player
      else if (i >= 0) bringToFront(i);
    }
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', (e) => { if (down && e.pointerId === down.id) { down.moved = true; up(e); } });
  canvas.addEventListener('pointerleave', () => { if (hovered >= 0) { hovered = -1; canvas.style.cursor = ''; } });

  // ---------- the player: the open print's picture grows into the launch film, from this shot's line ----------
  // where the picture is on screen (inside the print's ivory edge), for the player to grow out of and land back in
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
  const hold = (on) => {
    held = on;
    if (on) stop(); else if (!document.hidden && hero.getBoundingClientRect().bottom > 0) start();
  };
  function expand(i, clip) {
    const c = cards[i];
    clip = clip || (shot && shot.c === c ? shot.clip : c.clip);
    const v = shot && shot.c === c && c.fullTarget ? shot.pl.v : null;   // the cut on the print now (else its rest pose: the poster)
    if (hovered >= 0) { hovered = -1; canvas.style.cursor = ''; }
    openPlayer({ id: clip.id, title: clip.title, from: () => filmRect(c), cover: v, onOpen: () => hold(true), onClose: () => hold(false) });
  }

  function bringToFront(i, clip) {
    if (!introDone || folded) return;
    if (openIdx === i && pinState.on === i && !clip) return;
    interrupt({ home: false });
    // shortest way round
    const cur = ring.target; let d = wrap(i - wrap(Math.round(cur)));
    if (d > N / 2) d -= N;
    ring.target = Math.round(cur) + d; ring.mode = 'spring';
    setIndex(i);
    scheduleResume(0.05, clip);
  }
  function step(dir) { bringToFront(wrap(frontIndex() + dir)); }

  // ---------- sideways scroll (trackpad swipe, shift + wheel): turns the ring like a drag ----------
  // The ring follows the fingers (smoothed, so uneven event timing never shows), carries the trackpad's own momentum,
  // then settles on the nearest print; the pin hops onto it and it opens.
  let side = null, wheelX = 0;
  onSideScroll(hero, {
    start() {
      if (!introDone || folded || dragging) return;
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
      scheduleResume(0.12, undefined, 0.2);
    },
  });
  let sideShown = -1;

  // ---------- scroll away: the open print closes, the ring lies down ----------
  // The prints lie down from the back round both sides to the front as the page scrolls on, and stand up again front
  // first as it comes back (flip.js: lay, wake); on a fast scroll they keep a rhythm, a pair at most every 1/8 beat
  const FOLD_GAP = 0.0625;
  let foldNext = 0;
  const groupsFrom = (F) => [[F], [F + 1, F - 1], [F + 2, F - 2], [F + 3, F - 3], [F + 4]].map((g) => g.map(wrap));
  function flipGroup(g, target) {
    if (reduced) return;   // (reduced motion: the ring stays standing)
    const go = g.filter((i) => cards[i].flip.target !== target);
    if (!go.length) return;
    const start = Math.max(clock, foldNext);
    go.forEach((i, k) => cards[i].flip.to(target, target ? 'wake' : 'lay', { delay: start - clock + k * 0.025, turn: turnAt((i - ring.x) * TAU / N) }));
    foldNext = start + FOLD_GAP;
  }
  function setFold(p) {
    fold = p;
    if (p > 0.06 && !folded && introDone) {
      folded = true; interrupt();
      bloomTo(PAPER, 0, 0);   // the colour drains back into the bare paper as the ring lies down
      if (pinState.on != null || pinState.motion) hop(new THREE.Vector3(0, 0, 0), { dur: 0.5, peak: 0.45 });
    } else if (p < 0.02 && folded) {
      folded = false;
      groupsFrom(frontIndex()).forEach((g) => flipGroup(g, 1));
      scheduleResume(0.8);
    }
    if (folded) {
      const gs = groupsFrom(frontIndex()), down = (k) => p > 0.1 + (4 - k) * 0.07;   // (the back pair first)
      for (let k = 4; k >= 0; k--) if (down(k)) flipGroup(gs[k], 0);
      for (let k = 0; k <= 4; k++) if (!down(k)) flipGroup(gs[k], 1);
    }
  }

  // ---------- frame ----------
  let last = performance.now(), frameDt = 1 / 60;
  function tick(now) {
    let dt = (now - last) / 1000; last = now;
    dt = Math.min(dt, 0.1); frameDt = dt;
    clock += dt;
    for (let k = waits.length - 1; k >= 0; k--) if (clock >= waits[k].t) { const w = waits[k]; waits.splice(k, 1); w.res(); }
    // ring physics
    if (ring.mode === 'wheel') { const nx = lerp(ring.x, wheelX, 1 - Math.exp(-dt * 18)); ring.v = lerp(ring.v, (nx - ring.x) / Math.max(dt, 1e-3), 0.5); ring.x = nx; }
    else if (ring.mode === 'coast') {
      ring.x += ring.v * dt; ring.v *= Math.exp(-dt * 3.4);
      if (Math.abs(ring.v) < 0.55) { ring.mode = 'spring'; ring.target = Math.round(ring.x + ring.v * 0.18); setIndex(wrap(ring.target)); }
    }
    const subs = Math.max(2, Math.ceil(dt / 0.008)), sdt = dt / subs;
    for (let s = 0; s < subs; s++) {
      if (ring.mode === 'spring') { const a = -ring.k * (ring.x - ring.target) - ring.c * ring.v; ring.v += a * sdt; ring.x += ring.v * sdt; }
      cards.forEach((c) => { c.open.step(sdt); c.dip.step(sdt); c.hover.step(sdt); });
      pinState.squash.step(sdt); pinState.yaw.step(sdt); pinState.tx.step(sdt); pinState.tz.step(sdt); pinState.ty.step(sdt);
    }
    cards.forEach((c) => c.flip.step(dt));   // (flip.js: closed-form moves, no substeps)
    codaFrame();
    cards.forEach((c) => { c.hover.target = (c.i === hovered && openIdx !== c.i) ? 1 : 0; poseCard(c); });
    posePin(dt);
    // ripples
    ripples.forEach((r) => {
      if (!r.mesh.visible) return;
      const t = (clock - r.t0) / 1.5;
      if (t >= 1) { r.mesh.visible = false; return; }
      const e = 1 - Math.pow(1 - t, 2.4);
      r.mat.uniforms.uR.value = e * 2.3 * r.size;
      r.mat.uniforms.uW.value = (0.05 + 0.16 * t) * r.size;
      r.mat.uniforms.uA.value = r.a * Math.pow(1 - t, 1.6) * smooth(clamp(t * 8));
    });
    // index progress
    if (shot && idxSeen) idxBar.style.transform = `scaleX(${clamp((clock - shot.start) / shot.hold).toFixed(4)})`;
    if (soft) {   // (WebGL in software: the last frame stands while nothing in it changes, below)
      roomFrame();
      if (!glReady || !changed()) return;
      placeCaption(); stageFrame(dt); render(); return;
    }
    placeCaption();
    roomFrame();
    stageFrame(dt);
    render();
  }
  // (11 Dec, the speed pass) where WebGL is drawn in software (no GPU: home.js) every frame of the ring is a long stall of
  // the page, so it is drawn only when something in it has changed: a print's or the pin's place, a uniform, a picture
  // that has loaded, the canvas or the camera. The ring is in its reduced-motion form there, so it is still between
  // touches. (With a GPU every frame is drawn, as always.)
  let keyA = [], keyB = [];
  const pushV = (k, v) => {
    if (typeof v === 'number') k.push(v);
    else if (typeof v === 'boolean') k.push(+v);
    else if (!v) k.push(0);
    else if (v.isTexture) k.push(v.id, v.version);
    else if (v.isColor) k.push(v.r, v.g, v.b);
    else if (v.elements) for (const e of v.elements) k.push(e);
    else if (v.isVector2 || v.isVector3 || v.isVector4) k.push(v.x, v.y, v.z ?? 0, v.w ?? 0);
    else if (v.length !== undefined) for (const e of v) k.push(+e || 0);
  };
  function changed() {
    const k = keyA; k.length = 0;
    const cam = cropH ? cropCam : camera;
    scene.updateMatrixWorld(); cam.updateMatrixWorld();
    k.push(canvas.width, canvas.height, cropH); pushV(k, cam.matrixWorld); pushV(k, cam.projectionMatrix);
    scene.traverseVisible((o) => {
      k.push(o.id); pushV(k, o.matrixWorld);
      const m = o.material;
      if (!m) return;
      k.push(m.opacity ?? 1); if (m.color) pushV(k, m.color); if (m.map) pushV(k, m.map);
      if (m.uniforms) for (const n in m.uniforms) pushV(k, m.uniforms[n].value);
    });
    let same = k.length === keyB.length;
    for (let i = 0; same && i < k.length; i++) same = Math.abs(k[i] - keyB[i]) < 5e-4;   // (a tenth of a pixel; 1/500 of a colour step)
    keyA = keyB; keyB = k;
    return !same;
  }
  function render() { if (glReady) renderer.render(scene, cropH ? cropCam : camera); }   // (until the shaders are linked, the loop's start draws the first frame)

  let held = false;   // the player is open over the page: the show stands still behind it
  // (11 Dec, the speed pass) The ring's shaders link off the main thread while the loading screen is up (three's
  // compileAsync, KHR_parallel_shader_compile); the loop starts once they are done (at the latest 2.5 s on), so its first
  // frame no longer waits on them (a 100-2000 ms task measured on the page's first frame). The loader waits for it too
  // (ready, below), so nothing on screen is later.
  let glReady = false, wantRun = false;
  const compiled = ((reduced && !soft) || !renderer.compileAsync) ? Promise.resolve()   // (soft: its compile is a task of its own, not the first frame's)
    : Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  compiled.then(() => { glReady = true; if (wantRun) { wantRun = false; start(); } });
  function start() {
    if (!glReady) { wantRun = true; return; }
    if (running || held || hero.closest('[inert]')) return; running = true; last = performance.now();
    atlasVideo?.play().catch(() => {});
    if (shot) shot.pl.v.play().catch(() => {});
    renderer.setAnimationLoop(tick);
  }
  function stop() {
    wantRun = false;
    if (!running) return; running = false; renderer.setAnimationLoop(null);
    atlasVideo?.pause(); players.forEach((p) => p.v.pause());
  }

  // ---------- boot ----------
  new ResizeObserver(layout).observe(hero);
  layout();
  if (reduced) {
    // calm and still: the ring stands, the pin marks the front print, its still is shown large
    cards.forEach((c) => { c.deal = 1; c.flip.set(1); });
    pinState.visible = true; introDone = true;
    cards.forEach(poseCard);
    pinState.on = 0; openIdx = 0; cards[0].open.x = cards[0].open.target = 1;
    cards.forEach(poseCard);
    playShot(cards[0], run); setCaption(cards[0]); setIndex(0);
    bloomTo(TONES[cards[0].clip.id], 0, 0);
    posePin(0.016);
  } else {
    cards.forEach(poseCard); posePin(0);
    setIndex(0);
    preload(cards[frontIndex()].clip, 0);   // the first film loads behind the loading screen (assets/loader/)
    (window.VZLoader ? window.VZLoader.go : Promise.resolve()).then(intro);   // the pin drops as the loader opens onto the deck
  }
  const io = new IntersectionObserver(([en]) => { (en.isIntersecting && !document.hidden) ? start() : stop(); }, { threshold: 0.01 });
  io.observe(hero);
  document.addEventListener('vz:menu', ({ detail: open }) => {
    if (open) stop();
    else if (!document.hidden && hero.getBoundingClientRect().bottom > 0) start();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (hero.getBoundingClientRect().bottom > 0) start(); });
  if (reduced) { start(); }

  const api = {
    step, bringToFront, setFold, hold,
    get room() { return folded ? PAPER.room : room.hexNow; },   // the room the camera sees most of (scrolled away: bare paper, even once the ring sleeps)
    openRect: () => (openIdx >= 0 && cards[openIdx].open.x > 0.6 ? filmRect(cards[openIdx]) : null),   // the open print's picture (viewport px; tests)
    playFilm() { bringToFront(frontIndex(), FILM); },
    propsDebug() { return lights.props?.debug(); },
    reach: (x, z, px, py) => reachAt(x, z, px, py),   // tests: s until a bloom from (x, z) reaches a hero pixel
    get film() { return shot ? { id: shot.clip.id, t: shot.pl.v.currentTime, ended: shot.pl.v.ended || !!(shot.c.coda && shot.pl.v.paused && shot.pl.v.currentTime >= shot.c.coda.at - 1 / 60) } : null; },   // tests: the open print's film now (ended: at its end, or waiting there on its coda)
    get coda() { const c = cards.find((q) => q.coda); return c ? { i: c.i, t: c.coda.pl.v.currentTime, going: !!c.coda.going, fading: !!c.coda.fading, mix: c.fullMix, open: c.open.x } : null; },   // tests: a print's coda now (ring.js codaFrame)
    holdFilm(t) {   // tests: hold the open print's film at time t (null: let it go on)
      filmPin = t; const v = shot && shot.pl.v;
      if (!v) return false;
      if (t == null) { v.play().catch(() => {}); return true; }
      v.pause(); v.currentTime = t; return true;
    },
    stageCue(id, age, end, k) { lights.freeze = id == null ? null : [CUE[id] ?? id, age, k]; lights.props?.freeze(id, age, end); },   // tests: hold a cue at an age (its film closed at end; the light at k of the way up)
    // where the loader's dot lands: the top of the deck, where the pin drops (viewport px)
    focus() { const [x, y] = toScreen(new THREE.Vector3(0, N * DEPTH * 1.1, 0)); const r = canvas.getBoundingClientRect(); return { x: r.left + x, y: r.top + y }; },
    ready: Promise.all([compiled, ...[atlasVideo, reduced ? null : players[0].v].filter(Boolean).map((v) => new Promise((r) => { if (v.readyState >= 3) r(); v.addEventListener('canplay', r, { once: true }); setTimeout(r, 4000); }))]),   // the shaders, the atlas and the first film (for the loader)
    get state() { return { clock, openS: +openS.toFixed(3), openZ: +openZ.toFixed(3), pinK: +pinK.toFixed(3), pinSize: +pinState.k.toFixed(3), pinYaw: +pinState.yaw.x.toFixed(3), pinScale: [+pinBody.scale.x.toFixed(3), +pinBody.scale.y.toFixed(3)], tilt: [+pinState.tx.x.toFixed(3), +pinState.tz.x.toFixed(3)], ring: ring.x, open: openIdx, pin: pinState.on, folded, introDone, dpr: RING_DPR, cutTier: cutTier || 1080, cropH }; },
  };
  index.querySelector('.prev')?.addEventListener('click', () => step(-1));
  index.querySelector('.next')?.addEventListener('click', () => step(1));
  window.__ring = api;
  return api;
}
