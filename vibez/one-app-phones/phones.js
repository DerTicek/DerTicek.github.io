// VIBEZ hero "One app. Endless plans." (h-loop-phones): the phones variation of h-loop
// Sixteen phones ride the endless figure-8, each playing its scene. One at a time leaves the loop and grows into the
// hero phone's place, where its full shot plays; then it shrinks back into its gap in the loop as the next one comes up.
import * as THREE from '../assets/vendor/three.module.min.js';
import { onSideScroll } from '../assets/js/hwheel.js';
import { CUTS, cutSrc, atlasSrc } from '../assets/film/cuts.js';   // each film's cut: its action, no morphs (tools/make_cuts.py)
import { filmTexture } from '../assets/js/filmtex.js';   // per-frame uploads (Chrome under-reports frames of off-page videos)
import { openPlayer } from '../assets/js/player.js';   // tap the playing phone: the launch film, big, with sound
await window.VZLoader?.idle;   // the loading screen's paper comes in first: the page's heavy start (WebGL, shaders) waits for a still moment (assets/loader/)

const Q = new URLSearchParams(location.search);
const TS = parseFloat(Q.get('ts') || '1');   // debug: slow motion for checking the choreography
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('still');
const A = '../assets/';

// atlas tile order: flight, stay, table, venues, favourites, friends, ticket, points
// in/out: each film plays its cut (assets/film/cuts/<id>.*, 1080x1920 at 60 fps) from 0 to its end, which is its rest pose
const FEAT = [
  { id: 'flight',     k: 'Flights',    t: 'Book your flight',          in: 0, out: CUTS.flight },
  { id: 'stay',       k: 'Stays',      t: 'And your stay',             in: 0, out: CUTS.stay },
  { id: 'table',      k: 'Tables',     t: 'Book a table',              in: 0, out: CUTS.table },
  { id: 'venues',     k: 'Nights out', t: 'Reserve the best venues',   in: 0, out: CUTS.venues },
  { id: 'favourites', k: 'Favourites', t: 'Find new favourites',       in: 0, out: CUTS.favourites },
  { id: 'friends',    k: 'Friends',    t: "See who's out",             in: 0, out: CUTS.friends },
  { id: 'ticket',     k: 'Tickets',    t: 'Your phone is your ticket', in: 0, out: CUTS.ticket },
  { id: 'points',     k: 'Rewards',    t: 'Earn points and cashback',  in: 0, out: CUTS.points },
];

// ---------- helpers ----------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = {
  inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
const $ = s => document.querySelector(s);

// ---------- renderer ----------
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(21, 1, 0.1, 60);
const CAM = new THREE.Vector3(0, 0.75, 11.5), LOOK = new THREE.Vector3(0, -0.55, 0);
camera.position.copy(CAM); camera.lookAt(LOOK);
// phones further back sink into the teal mist (the hero phone, nearer than 11.9, never does)
const MIST = new THREE.Color('#0c6a6f');
scene.fog = new THREE.Fog(MIST, 11.9, 17.5);

// a small studio for reflections: one soft window upper left, a warm strip right, teal room
function studioEnv() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0a4a4e');
  const soft = (w, h, col, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m); };
  soft(7, 5, new THREE.Color(3.0, 2.85, 2.6), new THREE.Vector3(-6, 6, 5));    // key window
  soft(1.6, 9, new THREE.Color(1.6, 1.45, 1.25), new THREE.Vector3(7, 1, 1.5));  // warm strip, right
  soft(1.2, 9, new THREE.Color(1.2, 1.1, 0.95), new THREE.Vector3(-7, 0, 1));    // warm strip, left
  soft(14, 3, new THREE.Color(0.10, 0.40, 0.42), new THREE.Vector3(0, -6, 3));  // teal floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
}
scene.environment = studioEnv();
const key = new THREE.DirectionalLight(0xfff2e0, 2.0); key.position.set(-4, 6, 6); scene.add(key);
scene.add(new THREE.HemisphereLight(0xd6efea, 0x0b4a4e, 0.8));

// ---------- films ----------
const loader = new THREE.TextureLoader();
function mkVideo(src, loop) {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.loop = loop; v.preload = 'auto';
  if (src) v.src = src;
  return v;
}
// every phone in the loop plays its scene from the atlas (one 4 x 2 video); the hero phone plays the full shot
const atlasV = RM ? null : mkVideo(atlasSrc(A), true);
const atlasTex = RM ? loader.load(A + 'film/atlas.jpg') : filmTexture(THREE, atlasV);
atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter; atlasTex.anisotropy = 4;   // small cards: mipmapped, so the tiles never shimmer
atlasTex.colorSpace = THREE.SRGBColorSpace;
// two players: the phone coming up loads its film while the one going back still shows its own
const players = [0, 1].map(() => {
  const v = mkVideo('', false), t = filmTexture(THREE, v); t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;   // mipmapped: the 1080 px film is shown far smaller
  const pl = { v, t, feat: -1, ready: false, ended: false };
  v.addEventListener('loadeddata', () => { if (FEAT[pl.feat].in > 0) v.currentTime = FEAT[pl.feat].in; else pl.ready = true; });
  v.addEventListener('seeked', () => { pl.ready = true; });
  v.addEventListener('ended', () => { pl.ended = true; });
  return pl;
});
function loadFilm(pl, f) {
  pl.feat = f; pl.ready = false; pl.ended = false;
  pl.v.src = cutSrc(A, FEAT[f].id); pl.v.load();   // the best encode for this device
}
const BLACK = new THREE.DataTexture(new Uint8Array([6, 8, 10, 255]), 1, 1); BLACK.needsUpdate = true;

// ---------- the phones ----------
const PH = { w: 1.0, h: 2.08, r: 0.165, d: 0.07, bev: 0.028 };
const SCR = { w: 0.915, h: 1.99, r: 0.128 };
const LS = 0.355;            // a phone in the loop, against the hero phone
function rrShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
const bodyGeo = new THREE.ExtrudeGeometry(rrShape(PH.w - 2 * PH.bev, PH.h - 2 * PH.bev, PH.r - PH.bev), {
  depth: PH.d, bevelEnabled: true, bevelThickness: PH.bev, bevelSize: PH.bev, bevelSegments: 8, curveSegments: 28 });
bodyGeo.translate(0, 0, -PH.d / 2);
const glass = new THREE.MeshStandardMaterial({ color: 0x06080a, roughness: 0.25, metalness: 0.0, envMapIntensity: 0.5 });
const metal = new THREE.MeshStandardMaterial({ color: 0xf2dfbf, roughness: 0.26, metalness: 1.0, envMapIntensity: 1.45 });
const BTN = [[0.2, 0.42, 1], [0.13, 0.5, -1], [0.13, 0.3, -1], [0.06, 0.66, -1]].map(([len, y, side]) => ({ g: new THREE.CapsuleGeometry(0.012, len, 4, 10), y, side }));
const screenGeo = new THREE.PlaneGeometry(SCR.w, SCR.h);
// the Dynamic Island, drawn into the screen itself (so it mists, scales and sorts with it): 199 x 61 of a 644 px wide screen
const pxU = SCR.w / 644;
const ISL = { size: new THREE.Vector2(199 * pxU, 61 * pxU), y: SCR.h / 2 - 47.5 * pxU, lens: 68.5 * pxU, lensR: 9.5 * pxU };
const screenVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const screenFS = `
  uniform sampler2D atlas, vid; uniform vec2 tileOff, tileSize, size, isl; uniform float radius, tileAspect, vidAspect, vmix, mist, dim, zoom, islY, lensX, lensR;
  uniform vec3 mistCol; varying vec2 vUv;
  float sdRR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  void main(){
    vec2 p=(vUv-.5)*size; float d=sdRR(p,size*.5,radius); float aa=fwidth(d)*1.2;
    float a=1.-smoothstep(-aa,aa,d); if(a<.002) discard;
    float sa=size.x/size.y;
    // the scene from the atlas, cropped to the screen (four taps: small phones minify it, this keeps them calm)
    vec2 zu=.5+(vUv-.5)/zoom;   // the hero film's slow push-in
    vec2 q=clamp(vec2(.5+(zu.x-.5)*(sa/tileAspect), zu.y), .006, .994);
    vec2 uv=tileOff+q*tileSize; vec2 dx=dFdx(uv)*.3, dy=dFdy(uv)*.3;
    vec3 col=(texture2D(atlas,uv+dx+dy).rgb+texture2D(atlas,uv+dx-dy).rgb+texture2D(atlas,uv-dx+dy).rgb+texture2D(atlas,uv-dx-dy).rgb)*.25;
    if(vmix>.001){ vec3 cv=texture2D(vid,vec2(.5+(zu.x-.5)*(sa/vidAspect), zu.y)).rgb; col=mix(col,cv,vmix); }
    col += .03*smoothstep(.85,.0,length((vUv-vec2(.0,1.05))*vec2(1.,.5)));   // faint glass sheen, top left
    col *= dim;
    // the island, with the camera behind it
    vec2 ip=p-vec2(0.,islY); float di=sdRR(ip,isl*.5,isl.y*.5); float ai=1.-smoothstep(-aa,aa,di);
    vec3 ic=vec3(.006,.007,.01);
    float l=length(ip-vec2(lensX,0.)); float la=1.-smoothstep(lensR-aa,lensR+aa,l);
    ic=mix(ic,vec3(.012,.018,.06),la*.9);
    ic+=vec3(.05,.07,.12)*(1.-smoothstep(0.,lensR*.45,length(ip-vec2(lensX,0.)-vec2(-.3,.3)*lensR)))*la;
    col=mix(col,ic,ai);
    col=mix(col,mistCol,mist);
    gl_FragColor=vec4(col,a);
    #include <colorspace_fragment>
  }`;

const N = 16;
const phones = [];
for (let i = 0; i < N; i++) {
  const tile = i % 8, col = tile % 4, row = Math.floor(tile / 4);
  const root = new THREE.Group();
  root.add(new THREE.Mesh(bodyGeo, [glass, metal]));
  for (const b of BTN) { const m = new THREE.Mesh(b.g, metal); m.position.set(b.side * (PH.w / 2 + 0.004), b.y, 0); root.add(m); }
  const mat = new THREE.ShaderMaterial({
    transparent: true, toneMapped: false, vertexShader: screenVS, fragmentShader: screenFS,
    uniforms: {
      atlas: { value: atlasTex }, vid: { value: BLACK }, tileOff: { value: new THREE.Vector2(col / 4, 1 - (row + 1) / 2) }, tileSize: { value: new THREE.Vector2(.25, .5) },
      tileAspect: { value: 360 / 640 }, vidAspect: { value: 720 / 1280 }, size: { value: new THREE.Vector2(SCR.w, SCR.h) }, radius: { value: SCR.r },
      vmix: { value: 0 }, mist: { value: 0 }, dim: { value: 1 }, zoom: { value: 1 }, mistCol: { value: MIST },
      isl: { value: ISL.size }, islY: { value: ISL.y }, lensX: { value: ISL.lens }, lensR: { value: ISL.lensR },
    },
  });
  const scr = new THREE.Mesh(screenGeo, mat);
  scr.position.z = PH.d / 2 + PH.bev + 0.0015; scr.renderOrder = 2;
  root.add(scr);
  phones.push({ i, tile, root, scr, mat, mode: 'loop', k: 0, dur: 1, appear: 0, mist: 0, m0: 0, vmix: 0, vt: 0, pl: null,
    p0: new THREE.Vector3(), q0: new THREE.Quaternion(), s0: 1 });
}

// the hero phone's place: it rises into it at the start, breathes, and turns a little toward the pointer
const center = new THREE.Group(); scene.add(center);
const centerTilt = new THREE.Group(); center.add(centerTilt);

// soft shadow on the studio floor under the hero phone
function blobTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const BLOB = blobTex();
const FLOOR_Y = -2.25;
const shadowMat = o => new THREE.MeshBasicMaterial({ map: BLOB, color: 0x012024, transparent: true, opacity: o, depthWrite: false, toneMapped: false, fog: false });
const floor = new THREE.Group(); scene.add(floor);
const phoneShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), shadowMat(0.4));
phoneShadow.rotation.x = -Math.PI / 2; floor.add(phoneShadow);
const phoneShadowCore = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), shadowMat(0.3));
phoneShadowCore.rotation.x = -Math.PI / 2; phoneShadowCore.position.y = 0.001; floor.add(phoneShadowCore);

// ---------- the figure-8 ----------
// Seen from the camera it is an 8 crossing at the hero phone; seen from above it is a ring round it,
// so one crossing runs in front of the hero phone's foot and the other behind it.
const P8 = { a: 1.92, b: 1.32, c: 1.35, y0: -1.2, k: 0.08 };
if (Q.get('p8')) Object.assign(P8, JSON.parse(Q.get('p8')));
const ribbon = new THREE.Group(); scene.add(ribbon);
function p8(t, out) {
  const s = Math.sin(t), c = Math.cos(t);
  return out.set(P8.a * s, P8.y0 + P8.b * s * c + P8.k * c, P8.c * c);
}
const NS = 1024, ARC = new Float32Array(NS + 1);
{ const a = new THREE.Vector3(), b = new THREE.Vector3(); p8(0, a);
  for (let i = 1; i <= NS; i++) { p8(i / NS * Math.PI * 2, b); ARC[i] = ARC[i - 1] + a.distanceTo(b); a.copy(b); } }
const LEN = ARC[NS];
function tAt(u) { // arc fraction -> curve parameter (phones keep an even spacing)
  u = ((u % 1) + 1) % 1; const s = u * LEN; let lo = 0, hi = NS;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ARC[m] < s) lo = m; else hi = m; }
  const f = (s - ARC[lo]) / Math.max(1e-6, ARC[hi] - ARC[lo]); return (lo + f) / NS * Math.PI * 2;
}
// the rail the phones stand on: a hairline, brighter in front, lost in the mist behind
{
  const pts = []; const v = new THREE.Vector3();
  for (let i = 0; i < 360; i++) pts.push(p8(i / 360 * Math.PI * 2, v).clone());
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { col: { value: new THREE.Color('#F2ECE0') }, depth: { value: P8.c }, op: { value: 0 } },
    vertexShader: `varying float vz; void main(){ vz=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 col; uniform float depth, op; varying float vz;
      void main(){ gl_FragColor=vec4(col, op*mix(.07,.34,smoothstep(-depth,depth,vz)));
      #include <colorspace_fragment>
      }`,
  });
  const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 600, 0.0055, 6, true), mat);
  rail.renderOrder = -1; ribbon.add(rail); ribbon.userData.rail = mat;
}
for (const ph of phones) ribbon.add(ph.root);
const ghost = new THREE.Object3D(); ribbon.add(ghost);   // where a phone going back will stand in the loop

// ---------- layout: fit the composition into a target box on the page ----------
let W = 1, H = 1, mobile = false;
const box = { x: 0.62, y: 0.545, s: 1, ry: 0 };
function layout() {
  W = innerWidth; H = innerHeight; mobile = W < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75));
  renderer.setSize(W, H, false);
  const dist = CAM.distanceTo(LOOK);
  let ppu;   // css px per world unit at the hero phone
  if (mobile) {
    // phone: the hero phone is as big as the room between the headline and its caption allows (the caption and the
    // store badges sit under it); the loop is smaller and runs off both edges
    box.s = 0.76; box.ry = 0.1;
    const copyB = document.querySelector('.copy')?.getBoundingClientRect().bottom ?? H * 0.27;
    const footT = document.querySelector('.foot')?.getBoundingClientRect().top ?? H - 84;
    const bottom = footT - 84, room = bottom - copyB - 18;
    ppu = Math.max(Math.min(H * 0.52, room) / PH.h, Math.min(H * 0.34, W * 0.75) / PH.h);
    ppu = Math.min(ppu, W * 0.6 / PH.w);
    box.x = 0.5; box.y = (bottom - PH.h / 2 * ppu) / H;
  } else {
    box.s = 1; box.ry = 0;
    const left = Math.max(W * 0.3, 450), right = W - Math.max(60, W * 0.055);
    const halfW = (right - left) / 2;
    ppu = Math.min(halfW / (P8.a + PH.w * LS * 0.7), (H * 0.80) / 3.35);
    box.x = (left + halfW) / W;
    box.y = (H * 0.15 + 1.1 * ppu) / H;                // hero phone centre: its top sits under the nav
  }
  const visH = H / ppu;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(visH / 2 / dist));
  camera.aspect = W / H;
  // LOOK is 0.55 below the hero phone's centre: put that centre at (box.x, box.y)
  const lookPx = 0.55 * ppu * Math.cos(Math.atan((CAM.y - LOOK.y) / CAM.z));
  camera.setViewOffset(W, H, -(box.x - 0.5) * W, -((box.y * H + lookPx) / H - 0.5) * H, W, H);
  camera.updateProjectionMatrix();
  ribbon.scale.setScalar(box.s); ribbon.position.y = box.ry;
  document.documentElement.style.setProperty('--px', (box.x * 100).toFixed(1) + '%');
}
addEventListener('resize', layout); layout();
document.fonts?.ready.then(layout);   // the headline's height decides the hero phone's size on a phone

// ---------- input: lean toward the pointer, scroll/drag spins the loop ----------
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
const CRUISE = 1 / 32;          // one lap every 32 s
// start so that the phone in the hero's place at the start is the stay (teal bed): the strongest first frame
let vel = CRUISE, phase = -0.173, drag = null, face = 1;
addEventListener('pointermove', e => { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; }, { passive: true });
// scrolling: up/down throws the loop; sideways it scrubs the loop under your fingers (smoothed, with the trackpad's
// momentum) and switches films: the hero phone goes back into the loop, and as the loop settles the next one comes up
let side = null, wantNext = false;
onSideScroll(window, {
  vertical(dy) { if (!RM) vel = clamp(vel + dy * 0.00011, -0.3, 0.3); },
  start() {
    if (RM || bigOpen || drag) return;
    side = { to: phase };
    if (show.state === 'play') sendBack();
    if (show.state !== 'lift') wantNext = true;
  },
  move(dx, { notch }) { if (side) side.to += notch ? Math.sign(dx) / N : dx / (W * 1.3); },
  end() { if (!side) return; side = null; vel = clamp(vel, -0.16, 0.16); },
});
canvas.addEventListener('pointerdown', e => {
  if (RM || side) return;
  drag = { x: e.clientX, t: performance.now(), v: 0, moved: 0, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, now = performance.now(), dt = Math.max(8, now - drag.t) / 1000;
  drag.moved += Math.abs(dx);
  if (drag.moved > 6) canvas.classList.add('dragging');
  const du = -dx / (W * 1.3);
  phase += du; drag.v = lerp(drag.v, du / dt, 0.4); drag.x = e.clientX; drag.t = now;
}, { passive: true });
const endDrag = e => {
  if (!drag) return;
  canvas.classList.remove('dragging');
  if (drag.moved > 6) vel = clamp(drag.v, -0.3, 0.3);
  else if (e && e.type === 'pointerup') tap(e);
  drag = null;
};
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

// tap the hero phone: its film, large; while none is up, it calls the next one
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitHero(x, y) {
  const ph = show.cur || show.next;
  if (!ph) return false;
  ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
  return ray.intersectObject(ph.root, true).length > 0;
}
canvas.addEventListener('mousemove', e => canvas.classList.toggle('on-phone', !drag && hitHero(e.clientX, e.clientY)));
const big = $('#big'), bigC = $('#bigC'), bigX = $('#bigX'), bigCtx = bigC.getContext('2d');
let bigOpen = false, lastFocus = null;
function tap(e) {
  if (show.state === 'play' && hitHero(e.clientX, e.clientY)) openBig();
  else if (show.state === 'idle') show.wait = 0;
}
// where a phone's screen is on the page (viewport px), for the player to grow out of and land back in
const scrV = new THREE.Vector3();
function screenRect(mesh) {
  const r = canvas.getBoundingClientRect(); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    scrV.set(sx * SCR.w / 2, sy * SCR.h / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera);
    const x = (scrV.x * 0.5 + 0.5) * r.width, y = (-scrV.y * 0.5 + 0.5) * r.height;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { left: r.left + x0, top: r.top + y0, width: x1 - x0, height: y1 - y0, radius: SCR.r * (x1 - x0) / SCR.w };
}
let held = false;   // the player is open: the scene holds still behind it
// the hero phone's film grows into the player (assets/js/player.js): the launch film from this shot's line, with sound
function openBig() {
  const ph = show.cur, f = FEAT[ph.tile], v = ph.pl && ph.pl.v;
  openPlayer({
    id: f.id, title: f.t, cover: v && v.readyState >= 2 ? v : null, solid: true, from: () => screenRect(ph.scr),
    onOpen: () => { held = true; pause(); }, onClose: () => { held = false; if (!document.hidden) play(); },
  });
}
function closeBig() { bigOpen = false; big.classList.remove('open'); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
bigX.addEventListener('click', closeBig);
big.addEventListener('click', e => { if (e.target === big) closeBig(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && bigOpen) closeBig(); });

// ---------- caption ----------
const cap = $('#cap'), capK = $('#capK'), capT = $('#capT');
function capIn(f) {
  capK.textContent = String(f + 1).padStart(2, '0') + ' / 08 · ' + FEAT[f].k.toUpperCase();
  capT.innerHTML = FEAT[f].t + '<span class="stop">.</span>';
  if (!window.gsap) return;
  gsap.killTweensOf([capK, capT]);
  gsap.fromTo(capK, { y: 0, yPercent: 110 }, { yPercent: 0, duration: .7, ease: 'expo.out' });
  gsap.fromTo(capT, { y: 0, yPercent: 110 }, { yPercent: 0, duration: .9, ease: 'expo.out', delay: .1 });
}
function capOut() {
  if (!window.gsap) return;
  gsap.to(capT, { yPercent: -110, duration: .45, ease: 'power3.in' });
  gsap.to(capK, { yPercent: -110, duration: .4, ease: 'power3.in', delay: .05 });
}
if (window.gsap) gsap.set([capK, capT], { y: 0, yPercent: 110 });

// ---------- poses ----------
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(), SV = new THREE.Vector3();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
const HALF = PH.h * LS / 2, LIFT = 0.03;
// pose of a phone standing on the rail at arc fraction u (ribbon space)
function slotPose(u, pos, quat) {
  const t = tAt(u);
  p8(t, V1); p8(t + 0.004, V2); V2.sub(V1).normalize();
  // a riffled deck: each phone turns a little into the direction of travel, and banks with the slope (`face` eases
  // between -1 and 1 when the loop is thrown backwards; the bank fades through upright at the 8's outer tips)
  const yaw = Math.atan2(0.5 * V2.x * face, 0.8 + 0.45 * V2.z * face);
  const roll = 0.32 * Math.atan(V2.y / (Math.abs(V2.x) + 0.45)) * (V2.x / Math.hypot(V2.x, 0.25));
  eul.set(-0.04, yaw, roll); quat.setFromEuler(eul);
  UP.set(0, 1, 0).applyQuaternion(quat);
  pos.copy(V1).addScaledVector(UP, HALF + LIFT);
  return t;
}
const mistAt = t => smooth(0.3, -1.0, Math.cos(t)) * 0.55;

// ---------- the show: a phone grows into the hero's place, plays its film, and goes back as the next comes up ----------
// state: start (the first one rises with the page) -> play -> idle (the next is picked) -> lift -> play ...
const shownAt = new Array(8).fill(0); let turn = 0;   // when each film was last up (in turns)
const show = { state: 'start', wait: 0, cur: null, next: null, pi: 0, rest: 0 };
const cW = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
const gW = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
function grab(ph) { ph.root.updateMatrixWorld(true); ph.root.matrixWorld.decompose(ph.p0, ph.q0, SV); ph.s0 = SV.x; ph.m0 = ph.mist; }
function bringUp(ph) {
  const pl = players[show.pi = 1 - show.pi];
  loadFilm(pl, ph.tile); ph.pl = pl; ph.mat.uniforms.vid.value = pl.t; ph.vt = 0;
  grab(ph); scene.attach(ph.root);
  ph.mode = 'lift'; ph.k = 0; ph.dur = 1.25;
  show.next = ph; show.state = 'lift'; wantNext = false;
}
function sendBack() {
  const ph = show.cur; if (!ph) return;
  ph.pl.v.pause(); capOut();
  grab(ph); ph.mode = 'drop'; ph.k = 0; ph.dur = 1.15; ph.vt = 0;
  show.cur = null; show.state = 'idle'; show.wait = 0.14;
}
// the first: it stands in the hero's place as the page opens (the stay, whose slot is just short of the front crossing)
{
  const ph = phones[1];
  scene.attach(ph.root); ph.mode = 'hold'; ph.appear = 1;
  show.cur = ph; show.pi = 0; shownAt[ph.tile] = ++turn;
  if (!RM) { loadFilm(players[0], ph.tile); ph.pl = players[0]; ph.mat.uniforms.vid.value = players[0].t; }
}

function runShow(dt, T) {
  if (RM) return;
  const S = show;
  if (S.state === 'start') {
    const ph = S.cur;
    if (T > 1.7 && ph.pl.ready) { ph.pl.v.play().catch(() => {}); ph.vt = 1; capIn(ph.tile); S.state = 'play'; S.rest = 0; }
  } else if (S.state === 'play') {
    const ph = S.cur, f = FEAT[ph.tile], v = ph.pl.v;
    if (bigOpen) { if (v.currentTime >= f.out || ph.pl.ended) { ph.pl.ended = false; v.currentTime = f.in; v.play().catch(() => {}); } }
    else {
      // the cut stops on its rest pose; that holds a beat (a short cut longer: 2.2 s of film at least, the slow push-in
      // keeps it alive), then the phone goes back into the loop
      const done = v.currentTime >= f.out - 0.05 || ph.pl.ended;
      if (done && !v.paused) v.pause();
      S.rest = done ? S.rest + dt : 0;
      if (done && S.rest >= Math.max(0.45, 2.2 - (f.out - f.in))) sendBack();
    }
  } else if (S.state === 'idle') {
    S.wait -= dt;
    if (side || drag) return;
    if (wantNext) S.wait = Math.min(S.wait, 0);          // after a sideways swipe the next one comes up as soon as the loop settles
    if (S.wait > 0 || Math.abs(vel) > CRUISE * (wantNext ? 6 : 2.5)) return;
    // the next one up: of the phones about to cross in front of the hero's place, the film shown longest ago (the
    // eight take turns), the nearest of those
    let best = null, bd = Infinity;
    for (const ph of phones) {
      if (ph.mode !== 'loop' || ph.appear < 1) continue;
      const t = tAt(ph.i / N + phase), st = Math.sin(t), ct = Math.cos(t);
      if (ct < 0.55) continue;
      const ahead = vel >= 0 ? -st : st;
      if (ahead < 0.05) continue;
      const sc = shownAt[ph.tile] * 10 + ahead;
      if (sc < bd) { bd = sc; best = ph; }
    }
    if (best) { shownAt[best.tile] = ++turn; bringUp(best); }
  } else if (S.state === 'lift') {
    const ph = S.next;
    if (ph.mode === 'hold' && ph.pl.ready) {
      ph.pl.v.play().catch(() => {}); ph.vt = 1; capIn(ph.tile);
      S.cur = ph; S.next = null; S.state = 'play'; S.rest = 0;
    }
  }
}

// ---------- intro ----------
let T0 = 0, clock = 0, started = false;
// the loading screen (assets/loader/): the scene renders behind it at time 0 and starts as its window opens onto the phone
const VZ = window.VZLoader;
let gateOpen = !VZ || !VZ.active;
if (VZ) {
  VZ.go.then(() => { gateOpen = true; });
  VZ.set({
    focus: () => ({ x: box.x * innerWidth, y: box.y * innerHeight }),
    lift: document.getElementById('stage'),
    ready: atlasV ? new Promise((r) => { if (atlasV.readyState >= 3) r(); atlasV.addEventListener('canplay', r, { once: true }); setTimeout(r, 4000); }) : null,
  });
}
if (window.gsap) { gsap.ticker.lagSmoothing(0); gsap.globalTimeline.timeScale(TS); }
const hl = $('#hl');
function intro() {
  const g = window.gsap;
  const lines = document.querySelectorAll('h1 .l > span');
  if (RM || !g) {
    hl.classList.add('done', 'landed');
    ['#nav', '.foot p', '.foot .row', '#meta'].forEach(s => { const el = $(s); if (el) el.style.opacity = 1; });
    lines.forEach(s => s.style.transform = 'none');
    return;
  }
  g.set(lines, { y: 0, yPercent: 108 });
  g.to('#nav', { opacity: 1, duration: 1.0, ease: 'power2.out', delay: .15 });
  // three beats on the film's 120 BPM: one line every half second, the dot lands on the third
  lines.forEach((l, i) => g.to(l, { yPercent: 0, duration: 1.05, ease: 'expo.out', delay: .5 + i * .5 }));
  g.delayedCall(1.5 + .3, () => hl.classList.add('landed'));
  g.delayedCall(1.5 + .65, () => hl.classList.add('done'));
  g.fromTo('.foot p', { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 1.1, ease: 'expo.out', delay: 2.05 });
  g.fromTo('.foot .row', { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 1.1, ease: 'expo.out', delay: 2.2 });
  g.to('#meta', { opacity: 1, duration: 1.2, ease: 'power2.out', delay: 2.5 });
}

// ---------- frame ----------
let last = 0, running = true, raf = 0;
renderer.compile(scene, camera);
function frame() {
  raf = requestAnimationFrame(frame);
  const now = performance.now();
  if (!started && gateOpen) { started = true; T0 = last = now; intro(); }
  if (!started) last = now;   // held at time 0 behind the loader
  const dt = clamp((now - last) / 1000, 0, 0.1) * TS; last = now; clock += dt;
  const T = clock;   // scene time: real time, but a stalled frame never skips the choreography

  // pointer lean (smoothed): the loop leans toward the pointer, the hero phone turns a little less
  const pk = 1 - Math.exp(-dt * 3);
  ptr.sx = lerp(ptr.sx, RM ? 0 : ptr.x, pk); ptr.sy = lerp(ptr.sy, RM ? 0 : ptr.y, pk);
  ribbon.rotation.set(0.07 * ptr.sy, 0.17 * ptr.sx, -0.025 * ptr.sx);

  // the loop cruises; scroll/drag throws it faster and it eases back to cruise
  if (side) { const np = lerp(phase, side.to, 1 - Math.exp(-dt * 14)); if (dt > 0) vel = lerp(vel, (np - phase) / dt, 0.35); phase = np; }
  else if (!RM && !drag) { vel = lerp(vel, CRUISE, 1 - Math.exp(-dt / 1.2)); phase += vel * dt; }
  if (RM) phase = 0.012;
  face = lerp(face, clamp((drag ? drag.v : vel) / CRUISE, -1, 1), 1 - Math.exp(-dt * 4));

  // the hero's place: the first phone rises into it on a spring, then it holds, breathing very slightly
  const rise = RM ? 1 : smooth(0.1, 1.4, T), pr = ease.back(rise);
  center.position.set(0, lerp(-0.6, 0, pr) + (RM ? 0 : Math.sin(clock * Math.PI / 4) * 0.014), 0);
  center.scale.setScalar(lerp(0.95, 1, pr));
  centerTilt.rotation.set(-0.015 + 0.045 * ptr.sy, -0.12 + 0.13 * ptr.sx, 0);
  ribbon.userData.rail.uniforms.op.value = RM ? 1 : smooth(0.4, 1.8, T);
  floor.position.y = FLOOR_Y; floor.scale.setScalar(mobile ? 0.8 : 1);
  center.updateMatrixWorld(true); ribbon.updateMatrixWorld(true);
  centerTilt.matrixWorld.decompose(cW.p, cW.q, cW.s);

  runShow(dt, T);

  let presence = 0;
  for (const ph of phones) {
    const R = ph.root, u = ph.i / N + phase;
    if (ph.mode === 'loop') {
      const t = slotPose(u, R.position, R.quaternion);
      // dealt along the loop at the start, the nearest first
      const order = Math.abs(((u % 1) + 1) % 1 - 0.5) * 2;      // 0 at the front crossing
      const dealAt = 0.6 + order * 1.0;
      ph.appear = RM ? 1 : smooth(dealAt, dealAt + 0.5, T);
      const sc = ease.back(ph.appear);
      R.visible = sc > 0.003;
      R.scale.setScalar(LS * Math.max(sc, 1e-3));
      if (sc < 1) { UP.set(0, 1, 0).applyQuaternion(R.quaternion); R.position.addScaledVector(UP, -(HALF + LIFT) * (1 - sc)); }   // foot on the rail
      ph.mist = mistAt(t);
    } else if (ph.mode === 'lift') {
      // up and toward us in an arc, turning to face us, growing into the hero's place
      ph.k = Math.min(1, ph.k + dt / ph.dur); const k = ease.inOut(ph.k);
      R.position.lerpVectors(ph.p0, cW.p, k);
      R.position.z += Math.sin(Math.PI * k) * 0.6; R.position.y += Math.sin(Math.PI * k) * 0.12;
      R.quaternion.slerpQuaternions(ph.q0, cW.q, ease.out(ph.k));
      R.scale.setScalar(lerp(ph.s0, cW.s.x, k));
      ph.mist = lerp(ph.m0, 0, ease.out(ph.k));
      presence = Math.max(presence, k);
      if (ph.k >= 1) ph.mode = 'hold';
    } else if (ph.mode === 'hold') {
      R.position.copy(cW.p); R.quaternion.copy(cW.q); R.scale.setScalar(cW.s.x);
      ph.mist = 0; presence = 1;
    } else if (ph.mode === 'drop') {
      // back down into its gap in the loop (which has moved on meanwhile), shrinking as it goes
      ph.k = Math.min(1, ph.k + dt / ph.dur); const k = ease.inOut(ph.k);
      const t = slotPose(u, ghost.position, ghost.quaternion); ghost.scale.setScalar(LS);
      ghost.updateMatrixWorld(true); ghost.matrixWorld.decompose(gW.p, gW.q, gW.s);
      R.position.lerpVectors(ph.p0, gW.p, k);
      R.position.z += Math.sin(Math.PI * k) * 0.2; R.position.y += Math.sin(Math.PI * k) * 0.06;
      R.quaternion.slerpQuaternions(ph.q0, gW.q, k);
      R.scale.setScalar(lerp(ph.s0, gW.s.x, k));
      ph.mist = lerp(0, mistAt(t), k);
      presence = Math.max(presence, 1 - k);
      if (ph.k >= 1) { ribbon.attach(R); ph.mode = 'loop'; }
    }
    // its screen: the scene from the atlas; the hero plays the full shot over it
    ph.vmix = lerp(ph.vmix, ph.vt, 1 - Math.exp(-dt * (ph.vt ? 7 : 9)));
    if (ph.vt === 0 && ph.vmix < 0.004) { ph.vmix = 0; if (ph.pl && ph !== show.cur && ph !== show.next) { ph.pl = null; ph.mat.uniforms.vid.value = BLACK; } }
    const U = ph.mat.uniforms;
    U.vmix.value = ph.vmix; U.mist.value = ph.mist;
    U.dim.value = ph === show.cur && show.state === 'start' ? lerp(0.25, 1, smooth(0.25, 1.5, T)) : 1;
    // the hero's film: the camera moves in on it, slowly, while it plays and rests; it eases back as the phone goes
    if (ph === show.cur && show.state === 'play') { ph.ft = (ph.ft || 0) + dt; ph.z = 1 + 0.05 * (1 - Math.exp(-ph.ft / 4)); }
    else { ph.ft = 0; ph.z = 1 + ((ph.z || 1) - 1) * Math.exp(-dt * 3); }
    U.zoom.value = ph.z;
  }
  phoneShadow.material.opacity = 0.42 * presence * rise; phoneShadowCore.material.opacity = 0.32 * presence * rise;

  placeCap();
  if (bigOpen && show.cur && show.cur.pl && show.cur.pl.v.readyState >= 2) { try { bigCtx.drawImage(show.cur.pl.v, 0, 0, bigC.width, bigC.height); } catch (e) {} }
  renderer.render(scene, camera);
}

// the caption lives beside the hero phone's head (under it on a phone)
const capV = new THREE.Vector3();
function placeCap() {
  if (mobile) { capV.set(0, -PH.h / 2, 0); } else { capV.set(PH.w / 2, PH.h / 2 - 0.1, 0); }
  centerTilt.localToWorld(capV); capV.project(camera);
  const x = (capV.x * 0.5 + 0.5) * W, y = (-capV.y * 0.5 + 0.5) * H;
  if (mobile) cap.style.transform = `translate(${x.toFixed(1)}px, ${(y + 14).toFixed(1)}px) translate(-50%,0)`;
  else {
    const cx = x + Math.min(56, W * 0.035);
    cap.style.transform = `translate(${cx.toFixed(1)}px, ${y.toFixed(1)}px)`;
    cap.style.maxWidth = Math.max(180, W - cx - Math.max(48, W * 0.044)).toFixed(0) + 'px';
  }
}

// ---------- run only when seen ----------
const heroVideo = () => (show.state === 'play' && show.cur && show.cur.pl ? show.cur.pl.v : null);
function play() { if (running || held) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); if (atlasV) atlasV.play().catch(() => {}); heroVideo()?.play().catch(() => {}); }
function pause() { running = false; cancelAnimationFrame(raf); if (atlasV) atlasV.pause(); players.forEach(p => p.v.pause()); }
document.addEventListener('visibilitychange', () => document.hidden ? pause() : play());
new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? play() : pause())).observe(document.getElementById('stage'));
if (atlasV) { const p = atlasV.play(); if (p && p.catch) p.catch(() => addEventListener('pointerdown', () => atlasV.play(), { once: true })); }
raf = requestAnimationFrame(frame);
window.__h = { playRect: () => (show.state === 'play' && show.cur ? screenRect(show.cur.scr) : null), phones, show, players, get T() { return (performance.now() - T0) / 1000; }, get phase() { return phase; }, get vel() { return vel; }, atlasV };
