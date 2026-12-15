// VIBEZ · Paper Studio · Cities: the model cities, in real time (cities.html; js/cities.js drives it)
//
// London, Dubai and Istanbul as architect's models in the film's clay (S15's city tile: a teal board, an ivory slab,
// white massing, and each city's landmarks crafted on it), built and lit in Blender with the film's own kit and
// window light (tools/cities3d): every surface carries the light Cycles baked for it (a lightmap of the diffuse light,
// multiplied here by each vertex's clay colour, then the film's PBR Neutral view transform), and every piece has its
// shadow and contact on the tile and the paper as a layer, laid down as the piece lands. Lacquer, brass, glass and
// water get their shine here (a soft studio window), so they still catch the light as the camera moves.
//
// One camera walks the strip: the cities stand along one line on the page's paper, spaced like their panels, so each
// moves with its own copy while nearer things pass a little faster (real parallax). The VIBEZ pin is the hero's own
// (extruded from the brand's paths, teal body, mint arc and dot, the same light): it carries us from city to city,
// landing on each one's square, and at the end hops onto the globe (js/cities3d-globe.js) and round the three cities.

import * as THREE from '../assets/vendor/three.module.min.js';
import { C3D } from './cities3d-data.js';
import { createGlobe } from './cities3d-globe.js';
import { settled } from './settle.js';
import { unpack } from './unpack.js';

const IMG = 'img/cities3d/';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// a damped spring from 0 to 1 (t in seconds)
const spring = (t, z = 0.42, w = 13) => {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
};

// the brand's pin (assets/brand/pin-teal.svg): teal body (the right arc and the V), mint arc and dot
const PIN_D = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
  'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
  'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z'];
const MINT_D = ['M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z',
  'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z'];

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

// The film's window light, in three.js axes: Blender's key travels (0.67, 0.50, -0.56) -> (x, z, -y)
const LIGHT = new THREE.Vector3(0.67, -0.56, -0.5).normalize();
const TO_LIGHT = LIGHT.clone().negate();
const G = 0.16;                                   // the tile's top (the streets) above the paper
const G_WORLD = G;                                // (the groups only slide sideways: the same height in the world)

// ------------------------------------------------------------------------------------------------ shaders
const VERT = /* glsl */`
  attribute vec4 aMat;
  uniform vec3 uQc; uniform vec3 uQs;
  uniform float uTime;
  varying vec2 vUv; varying vec3 vAlb; varying float vCls; varying vec3 vN; varying vec3 vW;
  #ifdef SCATTER
    attribute vec3 aPiv;
    uniform float uPop; uniform float uPopK; uniform vec3 uPopO; uniform float uSway; uniform float uHop;
    float spr(float t) { if (t <= 0.0) return 0.0; float z = 0.45, w = 13.0, wd = w * sqrt(1.0 - z * z);
      return 1.0 - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)); }
  #endif
  #ifdef TILE
    uniform vec4 uReg; varying vec2 vS;
  #endif
  void main() {
    vec3 p = uQc + position * uQs;
    #ifdef SCATTER
      vec3 pv = uQc + aPiv * uQs;
      float ph = pv.x * 3.1 + pv.z * 1.7;
      float h = max(p.y - pv.y, 0.0);
      p.x += sin(uTime * 1.3 + ph) * uSway * h * h;
      p.z += cos(uTime * 1.05 + ph) * uSway * 0.6 * h * h;
      p.y += uHop * pow(max(sin(uTime * 1.6 + ph * 2.3), 0.0), 14.0) * 0.035;
      float s = spr(uPop - length(pv.xz - uPopO.xz) * uPopK);
      p = pv + (p - pv) * s;
    #endif
    #ifdef TILE
      vS = vec2((p.x - uReg.x) * uReg.z, (-p.z - uReg.y) * uReg.w);
    #endif
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vUv = uv; vAlb = aMat.rgb; vCls = aMat.a * 255.0;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG_HEAD = /* glsl */`
  uniform sampler2D uLM; uniform float uLMax; uniform vec3 uToLight; uniform float uTime;
  varying vec2 vUv; varying vec3 vAlb; varying float vCls; varying vec3 vN; varying vec3 vW;
  #ifdef TILE
    varying vec2 vS;
  #endif
  vec3 s2l(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  // the studio round the models: the bone sweep, brighter above, and the big window up on the left
  vec3 envc(vec3 R) {
    vec3 bone = vec3(0.60, 0.56, 0.50);
    vec3 e = mix(bone * 0.42, bone * 1.05, smoothstep(-0.35, 0.75, R.y));
    float w = max(dot(R, uToLight), 0.0);
    return e + vec3(2.1, 2.05, 1.95) * pow(w, 12.0) + vec3(0.3) * pow(w, 3.0);
  }`;

const FRAG_MAIN = /* glsl */`
  void main() {
    vec3 lm = texture2D(uLM, vUv).rgb; lm = lm * lm * uLMax;
    #ifdef TILE
      lm *= shadowTerm(vS);
    #endif
    vec3 alb = s2l(vAlb);
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW);
    float lit = clamp(dot(lm, vec3(0.3, 0.59, 0.11)) / (uLMax * 0.5), 0.0, 1.0);
    vec3 col = alb * lm;
    float c = floor(vCls + 0.5);
    if (c > 3.5) {                       // water: slow ripples in its normal, two scales
      vec2 q = vW.xz * 5.0;
      vec3 r1 = vec3(sin(q.x + uTime * 1.1) * cos(q.y * 0.8 - uTime * 0.8), 0.0, cos(q.y * 1.1 + uTime * 0.9));
      vec2 q2 = vW.xz * 13.0 + vec2(uTime * 0.35, -uTime * 0.25);
      vec3 r2 = vec3(sin(q2.x + sin(q2.y)), 0.0, cos(q2.y + sin(q2.x * 0.7)));
      N = normalize(N + r1 * 0.06 + r2 * 0.035);
    }
    float NdV = clamp(dot(N, V), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - NdV, 5.0);
    vec3 R = reflect(-V, N);
    float hl = max(dot(R, uToLight), 0.0);
    if (c > 0.5 && c < 1.5) {            // satin lacquer
      col += envc(R) * F * 0.3 + vec3(1.0, 0.97, 0.92) * pow(hl, 28.0) * 0.1 * lit;
    } else if (c > 1.5 && c < 2.5) {     // brass
      col = alb * (lm * 0.3 + envc(R) * (0.6 + 0.4 * F) * mix(0.45, 1.0, lit));
    } else if (c > 2.5 && c < 3.5) {     // glass
      col = alb * lm * 0.6 + envc(R) * F * 0.85 + vec3(pow(hl, 60.0) * 0.45 * lit);
    } else if (c > 3.5) {                // water
      // the paper and the bright studio mirrored in it (sweep, window), a soft sheen towards the far side
      float sheen = smoothstep(0.25, 0.95, R.y) * 0.22;
      col = alb * lm * 0.72 + envc(R) * (F * 1.1 + sheen) + vec3(pow(hl, 70.0) * 1.4 * lit) + vec3(pow(hl, 12.0) * 0.08 * lit);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const PAPER_VERT = /* glsl */`
  uniform vec4 uReg; varying vec2 vS; varying vec2 vP;
  void main() { vS = vec2((position.x - uReg.x) * uReg.z, (-position.z - uReg.y) * uReg.w); vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// the pin's shadow (ring.js's: a soft V under a round head, cast along the light, softer as it rises)
const PSH_VERT = /* glsl */`
  attribute vec2 aUv; attribute float aH; varying vec2 vUv; varying float vH;
  void main() { vUv = aUv; vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PSH_FRAG = /* glsl */`
  uniform vec2 uSize; uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; varying float vH;
  void main() {
    float h = max(vH, 0.0);
    float pen = 0.02 + h * 0.075;
    float wf = mix(0.34, 1.0, smoothstep(0.0, 0.62, vUv.y));
    float halfW = 0.5 * wf * uSize.x;
    float dx = halfW - abs(vUv.x - 0.5) * uSize.x;
    float dy0 = vUv.y * uSize.y, dy1 = (1.0 - vUv.y) * uSize.y;
    float ax = smoothstep(-pen, pen, dx);
    float ay = smoothstep(-pen * 0.5, pen * 0.5, dy0) * smoothstep(-pen * 1.3, pen * 1.3, dy1);
    float castA = ax * ay * exp(-h * 0.5) * 0.34;
    float ao = exp(-h * 7.0) * smoothstep(-0.06, 0.05, dx) * smoothstep(-0.06, 0.04, dy0) * 0.5;
    gl_FragColor = vec4(uColor, (castA + ao) * uOpacity);
  }`;
const RIP_VERT = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RIP_FRAG = /* glsl */`
  uniform float uR; uniform float uW; uniform float uA; uniform vec3 uColor; varying vec2 vP;
  void main() { float d = length(vP); float ring = exp(-pow((d - uR) / uW, 2.0)); float inner = exp(-pow((d - uR * 0.7) / (uW * 1.6), 2.0)) * 0.35;
    gl_FragColor = vec4(uColor, (ring + inner) * uA); }`;

// the shadow layers' sampling, written for one city (its layers, which of them move)
function shadowCode(d, movers, skip = []) {
  const n = d.sh.length;
  let s = '';
  for (let t = 0; t < n; t++) s += `uniform sampler2D uSh${t}; uniform vec4 uW${t};\n`;
  for (const m of movers) s += `uniform vec2 uOff_${m};\n`;
  s += 'float shadowTerm(vec2 s) {\n  float k = 1.0;\n';
  const ch = 'rgb';
  for (let t = 0; t < n; t++) {
    const statics = d.layers.filter((l) => l.tex === t && !movers.includes(l.piece) && !skip.includes(l.piece));
    if (statics.length) {
      s += `  { vec4 a = texture2D(uSh${t}, s);\n`;
      for (const l of statics) s += `    k *= 1.0 - a.${ch[l.ch]} * uW${t}.${ch[l.ch]};\n`;
      s += '  }\n';
    }
  }
  for (const l of d.layers.filter((l) => movers.includes(l.piece) && !skip.includes(l.piece))) {
    s += `  k *= 1.0 - texture2D(uSh${l.tex}, s - uOff_${l.piece}).${ch[l.ch]} * uW${l.tex}.${ch[l.ch]};\n`;
  }
  return s + '  return k;\n}\n';
}

// ================================================================================================= the stage
export function createCities3D({ canvas, ids = ['london', 'dubai', 'istanbul', 'next'], initial, small = false, external = false, onReady = () => {}, onLanded = () => {} }) {
  // (11 Dec, the speed pass) the context is asked for here, with three's own attributes, and handed to three: where it is
  // refused (WebGL drawn in software: no GPU) the caller's fallback takes over quietly; three would log the refusal as an error
  const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no WebGL2 here (or only in software)');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 200);
  // the pin is lit like the hero's: a warm hemisphere and a sun from the upper left front (and nothing else is lit)
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd9ceb8, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.copy(TO_LIGHT).multiplyScalar(10); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff6ea, 0.55); scene.add(fill);       // a little light from the lens side (the V's face)
  const shared = { uTime: { value: 0 }, uToLight: { value: TO_LIGHT.clone() } };

  const EL = THREE.MathUtils.degToRad(C3D.london?.cam?.el ?? 28), YAW = THREE.MathUtils.degToRad(C3D.london?.cam?.yaw ?? -28);
  const RIGHT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));
  const offDir = (el, yaw) => new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  fill.position.copy(offDir(EL * 0.6, YAW)).multiplyScalar(10);

  const cities = {};
  const raycaster = new THREE.Raycaster();
  let ready = false, layoutInfo = null, k = 0.01, dist = 20;
  const T0 = new THREE.Vector3(0, 1.0, 0);       // the common target (set from the models' bounds)
  const union = new THREE.Box3();

  // ---------------------------------------------------------------------------------------------- loading
  const texLoader = new THREE.TextureLoader();
  const loadTex = (url) => new Promise((res, rej) => texLoader.load(url, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));

  function geometry(buf, e) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, e.pos, e.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, e.nrm, e.nv * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, e.uv, e.nv * 2), 2, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(buf, e.mat, e.nv * 4), 4, true));
    if (e.piv != null) g.setAttribute('aPiv', new THREE.BufferAttribute(new Int16Array(buf, e.piv, e.nv * 3), 3));
    g.setIndex(new THREE.BufferAttribute(e.i32 ? new Uint32Array(buf, e.idx, e.ni) : new Uint16Array(buf, e.idx, e.ni), 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...e.lo), new THREE.Vector3(...e.hi));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  }

  // the meshes come gzipped (.binz, about half) and are unpacked off the main thread; the plain .bin is the fallback
  async function fetchBin(d) {
    if (d.binz && typeof DecompressionStream === 'function') {
      try {
        const r = await fetch(IMG + d.binz);
        if (r.ok && r.body) return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      } catch (e) { /* the plain file below */ }
    }
    const r = await fetch(IMG + d.bin);
    if (!r.ok) throw new Error(d.bin + ' ' + r.status);
    return r.arrayBuffer();
  }

  async function loadCity(id) {
    const d = C3D[id];
    if (!d) return null;
    const lmKeys = Object.keys(d.lm);
    const [buf, lmTex, ...sh] = await Promise.all([
      fetchBin(d),
      Promise.all(lmKeys.map((g) => loadTex(IMG + (small ? d.lm[g].small : d.lm[g].file)))),
      ...d.sh.map((f) => loadTex(IMG + f))]);
    const LMS = Object.fromEntries(lmKeys.map((g, i) => [g, { tex: { value: lmTex[i] }, max: { value: d.lm[g].max } }]));
    sh.forEach((t) => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; });
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    const reg = d.region;
    const uReg = { value: new THREE.Vector4(reg.x0, reg.y0, 1 / (reg.x1 - reg.x0), 1 / (reg.y1 - reg.y0)) };
    const how = Object.fromEntries(d.order.map(([n, h]) => [n, h]));
    const movers = Object.keys(d.pieces).filter((n) => how[n] === 'drive' || how[n] === 'sail');
    const shU = {};
    sh.forEach((t, i) => { shU[`uSh${i}`] = { value: t }; shU[`uW${i}`] = { value: new THREE.Vector4(0, 0, 0, 0) }; });
    for (const m of movers) shU[`uOff_${m}`] = { value: new THREE.Vector2() };
    // the tile's own shadow on the paper is always there; the others arrive with their pieces
    const layerOf = Object.fromEntries(d.layers.map((l) => [l.piece, l]));
    const setW = (piece, w) => { const l = layerOf[piece]; if (l) shU[`uW${l.tex}`].value.setComponent(l.ch, w); };
    setW('tile', 1);
    const shCode = shadowCode(d, movers);
    const shCodeTile = shadowCode(d, movers, ['tile']);           // the tile's own shadow falls on the paper only
    const pieces = {};
    for (const [name, e] of Object.entries(d.pieces)) {
      if (e.live) continue;                                       // the globe: drawn by cities3d-globe.js
      const scatter = e.piv != null, tile = name === 'tile';
      const L = LMS[tile ? 'ground' : 'rest'] || LMS.all;
      const u = {
        uLM: L.tex, uLMax: L.max, uTime: shared.uTime, uToLight: shared.uToLight,
        uQc: { value: new THREE.Vector3(...e.c) }, uQs: { value: new THREE.Vector3(...e.h).multiplyScalar(1 / 32767) },
      };
      if (scatter) Object.assign(u, { uPop: { value: 0 }, uPopK: { value: 0.16 }, uPopO: { value: new THREE.Vector3() }, uSway: { value: 0 }, uHop: { value: 0 } });
      if (tile) Object.assign(u, { uReg }, shU);
      const mat = new THREE.ShaderMaterial({
        uniforms: u, vertexShader: VERT,
        fragmentShader: FRAG_HEAD + (tile ? shCodeTile : '') + FRAG_MAIN,
        defines: Object.assign({}, scatter ? { SCATTER: '' } : {}, tile ? { TILE: '' } : {}),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry(buf, e), mat);
      mesh.position.set(...e.foot);
      mesh.matrixAutoUpdate = true;
      mesh.visible = tile;
      group.add(mesh);
      pieces[name] = { mesh, e, mat, how: how[name] || (tile ? 'ground' : 'drop'), u, t0: -1, done: tile, home: mesh.position.clone() };
    }
    // the paper round the tile: its shadow and every piece's, laid down as they land
    const pw = reg.x1 - reg.x0, ph = reg.y1 - reg.y0;
    const pg = new THREE.PlaneGeometry(pw, ph); pg.rotateX(-Math.PI / 2); pg.translate((reg.x0 + reg.x1) / 2, 0.0015, -(reg.y0 + reg.y1) / 2);
    const paper = new THREE.Mesh(pg, new THREE.ShaderMaterial({
      uniforms: Object.assign({ uReg, uColor: { value: new THREE.Color(0x2a1d12) }, uHalf: { value: new THREE.Vector2((d.W || 7) / 2, (d.D || 4.4) / 2) } }, shU),
      vertexShader: PAPER_VERT,
      fragmentShader: `uniform vec3 uColor; uniform vec2 uHalf; varying vec2 vS; varying vec2 vP;\n${shCode}void main() {
        float a = 1.0 - shadowTerm(vS);
        vec2 o = max(abs(vP) - uHalf, 0.0);           // long shadows thin out away from the tile (no stray marks by the next city)
        a *= 1.0 - smoothstep(0.5, 2.6, length(o));
        gl_FragColor = vec4(uColor, a); }`,
      transparent: true, depthWrite: false, toneMapped: false,
    }));
    paper.renderOrder = -1;
    group.add(paper);
    // the globe (Worldwide): a piece of its own kind, built live
    let globe = null;
    if (d.globe) {
      globe = await createGlobe({ d, small, IMG, loadTex, shared });
      group.add(globe.root);
      globe.root.visible = false;
      pieces.globe = { mesh: globe.root, e: d.pieces.globe || {}, how: 'globe', u: {}, t0: -1, done: false, home: globe.root.position.clone(), G: globe };
    }
    // its bounds (for the camera's fit): the tile and everything standing on it
    const box = new THREE.Box3();
    for (const [name, p] of Object.entries(pieces)) {
      if (name === 'gulls') continue;
      if (!p.mesh.geometry) { if (p.G) box.union(p.G.box()); continue; }
      const b = p.mesh.geometry.boundingBox.clone().translate(p.mesh.position);
      box.union(b);
    }
    const c = { id, d, group, pieces, paper, setW, shU, box, landed: false, t0: -1, pin: new THREE.Vector3(...(d.pin || [0, G, 0])), life: 0, globe };
    // scattered things (trees, palms, people) pop up spreading out from where the pin lands
    for (const p of Object.values(pieces)) if (p.u.uPopO) p.u.uPopO.value.copy(c.pin).sub(p.home);
    cities[id] = c;
    union.union(box);
    return c;
  }

  // ---------------------------------------------------------------------------------------------- the pin
  const PIN_H = 0.95;
  const pin = new THREE.Group(); scene.add(pin);
  const pinBody = new THREE.Group(); pin.add(pinBody);
  const pinInner = new THREE.Group(); pinBody.add(pinInner);
  {
    const s = PIN_H / 242.229, ox = 82.2, oy = 242.229;
    const ex = { depth: 22 * s, bevelEnabled: true, bevelThickness: 5 * s, bevelSize: 3.2 * s, bevelSegments: 4, curveSegments: 20 };
    const teal = new THREE.MeshStandardMaterial({ color: 0x007981, roughness: 0.42, metalness: 0.0, toneMapped: false });
    const mint = new THREE.MeshStandardMaterial({ color: 0x00ffb2, roughness: 0.38, metalness: 0.0, emissive: 0x00ffb2, emissiveIntensity: 0.32, toneMapped: false });
    PIN_D.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, teal)); });
    MINT_D.forEach((d) => { const g = new THREE.ExtrudeGeometry(pathToShape(d, ox, oy, s), ex); g.translate(0, 0, -11 * s); pinInner.add(new THREE.Mesh(g, mint)); });
  }
  pin.visible = false;
  // its shadow: a quad on the ground, cast along the light (ring.js's)
  const SH_COLOR = new THREE.Color('#3a2a1a');
  const pinShadow = (() => {
    const g = new THREE.BufferGeometry();
    const m = 0.3, w = PIN_H * 0.62, h = PIN_H;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage));
    const mu = m / w, mv = m / h;
    g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array([-mu, -mv, 1 + mu, -mv, 1 + mu, 1 + mv, -mu, 1 + mv]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(w, h) }, uOpacity: { value: 1 }, uColor: { value: SH_COLOR } },
      vertexShader: PSH_VERT, fragmentShader: PSH_FRAG, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
    return { g, mat, mesh, w, h, local: [[-mu, -mv], [1 + mu, -mv], [1 + mu, 1 + mv], [-mu, 1 + mv]] };
  })();
  const ripple = (() => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uR: { value: 0 }, uW: { value: 0.08 }, uA: { value: 0 }, uColor: { value: new THREE.Color('#007981') } },
      vertexShader: RIP_VERT, fragmentShader: RIP_FRAG, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mat); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 2; scene.add(mesh);
    return { mesh, mat, t0: -9 };
  })();
  const pinState = { y: 0, vy: 0, squashT: -9, prevGround: false, lean: 0, yaw: 0.24, spin: 0, k: 1 };

  // ---------------------------------------------------------------------------------------------- layout
  // info: { W, H, rect: {x, y, w, h} (the .ct-life box of a city panel standing at home, px in the canvas),
  //         homes: {id: scroll px at which its panel stands at home} }
  const camBase = new THREE.Vector3();
  let viewOff = [0, 0];
  function layout(info) {
    layoutInfo = info;
    const { W, H } = info;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 0.9 ? 30 : 26;
    if (union.isEmpty()) return;
    const { rect } = info;
    // the points that must fit: every piece's bounds, in a city's own frame
    const pts = [];
    for (const c of Object.values(cities)) {
      for (const [name, p] of Object.entries(c.pieces)) {
        if (name === 'gulls' || !p.mesh.geometry) continue;
        const b = p.mesh.geometry.boundingBox.clone().translate(p.home);
        for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
      }
      break;                                       // all cities share the tile and nearly the same height: London's box
    }
    union.getCenter(T0);
    const off = offDir(EL, YAW);
    camera.clearViewOffset();
    let sx = 0, sy = 0;
    const v = new THREE.Vector3();
    for (let it = 0; it < 5; it++) {
      camera.position.copy(T0).addScaledVector(off, dist); camera.lookAt(T0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { v.copy(p).project(camera); const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
      const s = Math.max((x1 - x0) / rect.w, (y1 - y0) / rect.h);
      sx = (x0 + x1) / 2; sy = (y0 + y1) / 2;
      if (Math.abs(s - 1) < 0.002) break;
      dist *= s;
    }
    // shift the lens so the city's box sits in the rect (the perspective stays the camera's own)
    viewOff = [(sx - (rect.x + rect.w / 2)), (sy - (rect.y + rect.h / 2))];
    camera.setViewOffset(W, H, viewOff[0], viewOff[1], W, H);
    camBase.copy(T0).addScaledVector(off, dist);
    // world units per css px at the target's depth: the cities stand as far apart as their panels
    k = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / H;
    const h0 = info.homes[ids[0]] ?? 0;
    for (const id of ids) {
      const c = cities[id]; if (!c) continue;
      c.group.position.copy(RIGHT).multiplyScalar(((info.homes[id] ?? 0) - h0) * k);
      // the globe stands a size up on a phone held upright (its name is above it there, not beside it)
      if (c.globe) c.group.scale.setScalar(W / H < 0.9 ? 1.3 : 1);
      c.group.updateMatrixWorld(true);
    }
    pinState.k = 1;
    dirty = true;
  }

  // ---------------------------------------------------------------------------------------------- landing
  const H_DROP = 3.2;
  const pendingLandings = new Set();
  function land(id, now) {
    const c = cities[id];
    // A direct link or a fast swipe can reach a city before its model has even loaded.
    if (!c?.warm) { pendingLandings.add(id); return; }
    if (c.landed) return;
    c.landed = true; c.t0 = now;
    let t = 0.15;
    for (const [name, how] of c.d.order) {
      const p = c.pieces[name]; if (!p) continue;
      p.t0 = now + t; p.how = how;
      t += how === 'pop' ? 0.12 : how === 'drive' || how === 'sail' ? 0.18 : 0.16;
    }
    c.lifeAt = now + t + 0.6;
    dirty = true;
  }
  function landNow(id) {                           // everything standing (reduced motion, or coming back)
    const c = cities[id]; if (!c) return;
    c.landed = true; c.t0 = -99; c.lifeAt = -99;
    for (const p of Object.values(c.pieces)) p.t0 = -99;
  }

  function posePieces(c, now) {
    for (const [name, p] of Object.entries(c.pieces)) {
      if (name === 'tile') continue;
      const m = p.mesh;
      if (p.t0 < 0 && p.t0 !== -99) { m.visible = false; c.setW(name, 0); continue; }
      const t = now - p.t0;
      if (t < 0) { m.visible = false; c.setW(name, 0); continue; }
      m.visible = true;
      if (p.how === 'globe') {                                   // the globe poses itself (it turns, swells, presses up)
        const L = c.lifeAt != null ? smooth(clamp((now - c.lifeAt) / 2)) : 0;
        c.setW(name, p.G.pose(t, now, L));
        continue;
      }
      m.position.copy(p.home); m.scale.set(1, 1, 1); m.rotation.set(0, 0, 0);
      let w = 1;
      switch (p.how) {
        case 'drop': {
          const fall = 0.52;
          if (t < fall) { const u = t / fall; m.position.y += H_DROP * (1 - u * u); w = smooth(u) * 0.85; }
          else {
            const s = t - fall, a = Math.exp(-s * 7) * Math.sin(s * 22);
            m.scale.set(1 + 0.05 * a, 1 - 0.09 * a, 1 + 0.05 * a);
          }
          break;
        }
        case 'rise': {
          const sp = spring(t, 0.5, 11);
          m.scale.set(1, Math.max(0.001, sp), 1); w = clamp(sp);
          break;
        }
        case 'pop': {
          p.u.uPop.value = t; w = clamp(t / 1.4);
          break;
        }
        case 'drive': case 'sail': {
          const dur = p.how === 'drive' ? 1.7 : 2.6;
          const mv = c.d.move?.[name] || [p.how === 'drive' ? -3.2 : -2.4, 0, 0];
          const u = clamp(t / dur), e = 1 - Math.pow(1 - u, 3.2);
          const dx = mv[0] * (1 - e), dz = mv[2] * (1 - e);
          m.position.x += dx; m.position.z += dz;
          if (p.how === 'drive') { const s = t - dur * 0.82; if (s > 0) m.rotation.z = -0.03 * Math.exp(-s * 5) * Math.sin(s * 16); }
          const o = c.shU[`uOff_${name}`];
          if (o) o.value.set(dx / (c.d.region.x1 - c.d.region.x0), -dz / (c.d.region.y1 - c.d.region.y0));
          w = smooth(clamp(t / 0.4));
          break;
        }
      }
      c.setW(name, w);
    }
  }

  function life(c, now, dt) {
    const L = c.lifeAt != null ? smooth(clamp((now - c.lifeAt) / 2)) : 0;
    const P = c.pieces;
    if (P.wheel && P.wheel.t0 !== -1 && c.d.wheel_axis) {
      const ax = new THREE.Vector3(...c.d.wheel_axis).normalize();
      c.wheelA = (c.wheelA || 0) + 0.075 * L * dt;          // one turn in about a minute and a half
      if (P.wheel.how !== 'drop' || now - P.wheel.t0 > 0.6) P.wheel.mesh.quaternion.setFromAxisAngle(ax, c.wheelA);
    }
    for (const n of ['boat', 'dhow', 'ferry']) {
      const p = P[n]; if (!p || p.t0 === -1 || now < p.t0) continue;
      const tt = now - p.t0;
      p.mesh.position.y += Math.sin(tt * 1.7) * 0.006 * L;
      p.mesh.rotation.z += Math.sin(tt * 1.3 + 1) * 0.012 * L;
      p.mesh.rotation.x += Math.sin(tt * 1.1) * 0.01 * L;
    }
    if (P.gulls && now > P.gulls.t0 && P.gulls.t0 !== -1) P.gulls.mesh.rotation.y = (now - P.gulls.t0) * 0.07;
    for (const n of ['palms', 'trees']) if (P[n]) P[n].u.uSway.value = (n === 'palms' ? 0.07 : 0.03) * L;
    for (const n of ['people', 'fishers']) if (P[n]) P[n].u.uHop.value = L;
  }

  // ---------------------------------------------------------------------------------------------- the pin's way
  // f: where the strip stands, as a float (0 the intro, 1 London, 2 Dubai, 3 Istanbul, 4 Worldwide: the globe)
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), nrmG = new THREE.Vector3(), upB = new THREE.Vector3();
  const qUp = new THREE.Quaternion(), qLean = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), mBasis = new THREE.Matrix4();
  const globeOf = () => cities[ids[ids.length - 1]]?.globe || null;
  // on the globe it tours the route: London, Dubai, Istanbul (the strip's order), and round again, or to a city tapped
  const tour = { at: 0, to: -1, hop0: -9, stay0: 0, queued: -1, on: false };
  const HOP = 1.05, STAY = 2.7;
  function pinSpot(i, nrm) {
    const c = cities[ids[i]]; if (!c) return null;
    if (c.globe) return c.globe.cityWorld(tour.at, new THREE.Vector3(), nrm, !c.globe.built);
    if (nrm) nrm.copy(Y);
    return c.pin.clone().applyMatrix4(c.group.matrixWorld);
  }
  const fly = { y: 8, v: 0, settled: 0, lastF: 0 };
  function posePin(f, now, dt) {
    const n = ids.length;
    const G = globeOf();
    const spots = ids.map((_, i) => pinSpot(i, i === n - 1 ? nrmG : null));
    // A jump straight to the film cards can reach the last stop before its globe loads.
    if (!spots[0] || (f >= n && !spots[n - 1])) {
      pin.visible = pinShadow.mesh.visible = ripple.mesh.visible = false;
      return;
    }
    const pos = tmp.copy(spots[0]);
    let arc = 0, spin = 0, hoverW = 1;
    // it lands only once the strip rests on a city (on the globe once the globe has come to rest)
    const fi = Math.round(f), near = Math.abs(f - fi) < 0.004 && fi >= 1 && fi <= n && (fi < n || (G && G.built));
    const df = Math.abs(f - fly.lastF) / Math.max(dt, 1e-3); fly.lastF = f;
    fly.settled = near && df < 0.06 ? fly.settled + dt : 0;
    const landed = fly.settled > 0.07;
    // how much the globe holds it (it leans to the surface, a touch smaller, its shadow on the curve of the world)
    const gW = G ? smooth(clamp((f - (n - 1) - 0.62) / 0.33)) : 0;
    if (f <= 1) {                                      // the intro: it comes down out of the sky onto London
      const u = clamp((f - 0.45) / 0.55);
      if (u <= 0) { pin.visible = false; pinShadow.mesh.visible = false; fly.y = 8; fly.v = 0; return; }
      arc = 7.5 * (1 - smooth(u));
    } else if (f >= n) {
      pos.copy(spots[n - 1]);
    } else {
      const i = Math.floor(f), u = f - i;
      const a = spots[i - 1] || spots[0], b = spots[i] || a;
      const e = easeInOut(u);
      pos.copy(a).lerp(b, e);
      arc = Math.sin(Math.PI * u) * 2.4;
      spin = e * Math.PI * 2;
    }
    // on the globe, resting: the tour (hops along the route, a twirl each, a ripple where it lands)
    let hopImpact = 0;
    const onGlobe = G && G.built && landed && fi === n;
    if (onGlobe) {
      if (!tour.on) { tour.on = true; tour.to = -1; tour.stay0 = now; }
      const want = tour.queued >= 0 && tour.queued !== tour.at;
      if (tour.to < 0 && !G.st.grabbed && (now - tour.stay0 > STAY || want)) {
        tour.to = want ? tour.queued : (tour.at + 1) % 3; tour.queued = -1; tour.hop0 = now;
      }
      if (tour.to >= 0) {
        const u = clamp((now - tour.hop0) / HOP), e = easeInOut(u);
        G.routeWorld(tour.at, tour.to, e, pos, nrmG);
        pos.addScaledVector(nrmG, 0.2 * Math.sin(Math.PI * e));
        spin = e * Math.PI * 2;
        if (u >= 1) { tour.at = tour.to; tour.to = -1; tour.stay0 = now; hopImpact = 0.8; G.cityWorld(tour.at, pos, nrmG); }
      } else G.cityWorld(tour.at, pos, nrmG);
    } else if (tour.on && !(G && fi === n && Math.abs(f - n) < 0.02)) { tour.on = false; tour.to = -1; }
    const HOV = 0.55 + Math.sin(now * 2.1) * 0.06;
    const hover = !landed;
    const target = arc + (landed ? 0 : HOV * hoverW);
    // down: it falls (gravity), up: it springs
    let impact = hopImpact;
    if (target < fly.y) {
      fly.v -= 24 * dt; fly.y += fly.v * dt;
      if (fly.y <= target) { if (target < 0.01 && fly.v < -1.0) impact = Math.min(1, -fly.v / 5); fly.y = target; fly.v = 0; }
    } else {
      const K = 160, C = 2 * Math.sqrt(K) * 0.9;
      fly.v += (K * (target - fly.y) - C * fly.v) * dt; fly.y += fly.v * dt;
    }
    const lift = Math.max(0, fly.y);
    if (impact) {
      pinState.squashT = now; pinState.squashK = impact; onLanded(fi);
      if (G && gW > 0.5) { G.ripple(tour.at, now); ripple.t0 = -9; }
      else { ripple.t0 = now; ripple.mesh.position.set(pos.x, pos.y + 0.004, pos.z); }
    }
    pin.visible = true;
    const st = now - pinState.squashT;
    const sq = st < 1.2 ? Math.exp(-st * 6) * Math.sin(st * 20) * (pinState.squashK ?? 1) : 0;
    // upright on the cities; on the globe it leans half way to the surface (a pin stuck in a globe)
    upB.copy(Y).lerp(nrmG, 0.3 * gW).normalize();
    const scale = lerp(1, 0.74, gW);
    pin.position.copy(pos).addScaledVector(upB, lift);
    // it faces the lens (the strip's own direction, so it keeps its place as the camera walks), turned a touch so its
    // depth shows, and leans toward the pointer like the hero's; its frame stands on upB (upright, or leaning on the globe)
    pinState.yaw += ((0.24 + pointer.x * 0.25) - pinState.yaw) * Math.min(1, dt * 6);
    pinBody.rotation.set(0, pinState.yaw + spin, 0);
    pinBody.scale.set((1 + 0.12 * sq) * scale, (1 - 0.2 * sq) * scale, (1 + 0.12 * sq) * scale);
    fwd.set(Math.sin(YAW), 0, Math.cos(YAW)).addScaledVector(upB, -Math.sin(YAW) * upB.x - Math.cos(YAW) * upB.z).normalize();
    rgt.crossVectors(upB, fwd).normalize();
    qUp.setFromRotationMatrix(mBasis.makeBasis(rgt, upB, fwd));
    pin.quaternion.copy(qUp).multiply(qLean.setFromAxisAngle(Z, -pointer.x * 0.05 * (hover ? 1.6 : 1)));
    // its shadow on whatever is under it: the paper and the boards (a quad), the globe (in the globe's own light)
    const groundY = Math.min(pos.y, G ? G_WORLD : pos.y);
    const g = pinShadow.g, P = g.attributes.position.array, Hh = g.attributes.aH.array;
    const gd = tmp2.set(LIGHT.x, 0, LIGHT.z).normalize();
    const cot = Math.hypot(LIGHT.x, LIGHT.z) / -LIGHT.y;
    const side = new THREE.Vector3(-gd.z, 0, gd.x);
    const above = pos.y - groundY;
    for (let j = 0; j < 4; j++) {
      const [u, v] = pinShadow.local[j];
      const hgt = v * pinShadow.h * (1 - 0.2 * sq) * scale;
      P[j * 3] = pos.x + side.x * (u - 0.5) * pinShadow.w * scale + gd.x * (hgt + lift + above) * cot;
      P[j * 3 + 1] = groundY + 0.003;
      P[j * 3 + 2] = pos.z + side.z * (u - 0.5) * pinShadow.w * scale + gd.z * (hgt + lift + above) * cot;
      Hh[j] = hgt + lift + above;
    }
    g.attributes.position.needsUpdate = true; g.attributes.aH.needsUpdate = true;
    pinShadow.mat.uniforms.uOpacity.value = clamp(1.7 - (lift + above) * 0.22, 0, 1.7) * (1 - gW);
    pinShadow.mesh.visible = gW < 0.999;
    if (G) {
      const head = tmp2.copy(pin.position).addScaledVector(upB, 0.633 * scale * (1 - 0.2 * sq));
      G.setPinShadow(head, pin.position, 0.31 * scale, 0.07 * scale, gW);
      G.tick(now);
    }
    // the ripple on landing
    const rt = now - ripple.t0;
    ripple.mesh.visible = rt < 1.1;
    if (ripple.mesh.visible) { const e = easeOut(clamp(rt / 1.1)); ripple.mat.uniforms.uR.value = 0.12 + e * 0.9; ripple.mat.uniforms.uA.value = 0.32 * (1 - e); }
  }

  // ---------------------------------------------------------------------------------------------- frame
  let scrollPx = 0, fPos = 0, dirty = true, running = false, raf = 0, last = 0, clock = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const lean = { v: 0, prev: 0 };
  // a quiet governor: if a device cannot hold its frame rate at full density, it steps the pixel ratio down
  // (2 -> 1.6 -> 1.3), once per 2 s at most; hiccups (a hidden tab, a long task) are ignored
  let pr = dpr, govN = 0, govSum = 0;
  function govern(raw) {
    if (raw > 120) return;
    govN++; govSum += raw;
    if (govN < 120) return;
    const avg = govSum / govN; govN = 0; govSum = 0;
    if (avg > 23 && pr > 1.3) { pr = Math.max(1.3, pr - 0.4); renderer.setPixelRatio(pr); }
  }

  function frame(t, own = true) {
    if (own) raf = requestAnimationFrame(frame);
    if (!running) return;
    const raw = last ? t - last : 16.7;
    const dt = Math.min(0.05, raw / 1000); last = t;
    clock += dt;
    if (!ready || !layoutInfo) return;
    govern(raw);
    shared.uTime.value = clock;
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3.5);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3.5);
    // the camera: walked along the strip, leaning a hair into its motion, turning a little with the pointer
    const vel = (scrollPx - lean.prev) / Math.max(dt, 1e-3); lean.prev = scrollPx;
    lean.v += (clamp(vel / 4000, -1, 1) - lean.v) * Math.min(1, dt * 4);
    const h0 = layoutInfo.homes[ids[0]] ?? 0;
    const T = tmp.copy(T0).addScaledVector(RIGHT, (scrollPx - h0) * k);
    const yaw = YAW + pointer.x * 0.035 - lean.v * 0.03, el = EL - pointer.y * 0.025;
    camera.position.copy(T).addScaledVector(offDir(el, yaw), dist);
    camera.lookAt(T);
    for (const c of Object.values(cities)) {
      c.group.visible = !!c.warm;                             // never drawn before its shaders and pictures are ready
      posePieces(c, clock);
      life(c, clock, dt);
    }
    posePin(fPos, clock, dt);
    for (const c of Object.values(cities)) if (c.needPrime) { c.needPrime = false; prime(c); }
    renderer.render(scene, camera);
  }

  // external: the page calls tick() in its own frame, right after it has moved the strip (no lag between the copy
  // and the models); otherwise the stage runs its own frame loop
  function start() { if (!running) { running = true; last = 0; if (!external) raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // warm a city as soon as it has loaded: decode and upload its pictures and compile its shaders now, one at a time
  // in idle moments, so nothing is left to do on the frame the city first comes into view during a walk
  const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 16)));
  async function warm(c) {
    if (!c) return;
    const texs = new Set();
    for (const p of Object.values(c.pieces)) if (p.u.uLM) texs.add(p.u.uLM.value);
    if (c.globe) for (const t of c.globe.textures) texs.add(t);
    for (const [key, u] of Object.entries(c.shU)) if (key.startsWith('uSh')) texs.add(u.value);
    for (const t of texs) {
      // (15 Dec) from a bitmap made in a worker: an image is unpacked again as it is uploaded, decoded or not (2048 x
      // 2048, six of them). The texture keeps its image, for a context that is lost and comes back
      const im = t.image, flip = t.flipY;
      let bm = null;
      try { bm = await unpack(im.src, { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { /* the image itself, below */ }
      if (!bm) try { if (im && im.decode) await im.decode(); } catch (e) { /* decoded on upload instead */ }
      await idle();
      if (bm) { t.image = bm; t.flipY = false; }
      renderer.initTexture(t);
      if (bm) { t.image = im; t.flipY = flip; bm.close(); }
    }
    await idle();
    try { await renderer.compileAsync(scene, camera); } catch (e) { /* compiled on first draw instead */ }
    // its meshes' buffers and the GPU's pipelines come with a first real draw: it is drawn once, everything showing, into
    // a single pixel of the canvas (compiling uploads no geometry); while the strip is on screen that happens inside the
    // next frame, just before the frame's own draw, so nothing flashes
    if (running && ready) c.needPrime = true; else prime(c);
  }

  function prime(c) {
    const saved = [];
    c.group.traverse((o) => { saved.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
    renderer.render(c.group, camera);
    renderer.setScissorTest(false);
    for (const [o, v, f] of saved) { o.visible = v; o.frustumCulled = f; }
    c.warm = true;
    if (pendingLandings.delete(c.id)) land(c.id, clock);
  }

  // load the first city, then the rest
  // (11 Dec, the speed pass) once the page has settled (js/settle.js): London's model and maps are 1.6 MB, and fetched
  // with the page they held up its first screen (the intro, which is all there is to see until the strip moves)
  (async () => {
    try {
      // London sets the shared camera bounds. For a direct link, prepare its destination immediately after London.
      if (!initial) await settled;
      await warm(await loadCity(ids[0]));
      ready = true;
      if (layoutInfo) layout(layoutInfo);
      onReady();
      const rest = ids.slice(1);
      if (rest.includes(initial)) rest.unshift(...rest.splice(rest.indexOf(initial), 1));
      for (const id of rest) { const c = await loadCity(id); if (layoutInfo) layout(layoutInfo); await warm(c); }
    } catch (e) { console.warn('[cities3d]', e); }
  })();

  return {
    layout, start, stop, tick: (t) => frame(t, false),
    get ready() { return ready; },
    setScroll(px, f) { scrollPx = px; fPos = f; },
    land: (id) => land(id, clock), landNow,
    pointer(nx, ny) { pointer.tx = nx; pointer.ty = ny; },
    // the globe at the end: the pointer on it (normalised device coordinates over the canvas)
    globe: {
      ready: () => !!globeOf()?.built,
      hit(nx, ny) { const Gl = globeOf(); if (!Gl || !Gl.built) return { hit: false, city: -1 }; raycaster.setFromCamera({ x: nx, y: ny }, camera); return Gl.hit(raycaster); },
      grab() { globeOf()?.grab(); },
      turn(dPx) { globeOf()?.turn(dPx, k); },
      release(vPx) { globeOf()?.release(vPx, k); },
      hover(i) { globeOf()?.hover(i); },
      send(i) { if (i >= 0) tour.queued = i; },
    },
    renderer, scene, camera, cities,
    debug: () => ({ dist, k, T0: T0.toArray(), viewOff, clock, pr }),
  };
}
