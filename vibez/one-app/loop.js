// VIBEZ hero "One app. Endless plans." (h-loop)
// A phone stands in the teal studio; the film's scenes ride an endless figure-8 around it.
// One card at a time peels off the loop and flows into the phone, where its full shot plays.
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

// ---------- textures ----------
const loader = new THREE.TextureLoader();
const appTex = loader.load(A + 'img/app/scr-home-clean.jpg');   // the app with its status bar, no notch (painted out)
appTex.colorSpace = THREE.SRGBColorSpace; appTex.anisotropy = 8;

function mkVideo(src, loop) {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.loop = loop; v.preload = 'auto';
  if (src) v.src = src;
  return v;
}
const atlasV = RM ? null : mkVideo(atlasSrc(A), true);
const atlasTex = RM ? loader.load(A + 'film/atlas.jpg') : filmTexture(THREE, atlasV);
atlasTex.generateMipmaps = true; atlasTex.minFilter = THREE.LinearMipmapLinearFilter; atlasTex.anisotropy = 4;   // small cards: mipmapped, so the tiles never shimmer
atlasTex.colorSpace = THREE.SRGBColorSpace;
const fullV = mkVideo('', false);
const fullTex = filmTexture(THREE, fullV); fullTex.colorSpace = THREE.SRGBColorSpace;
fullTex.generateMipmaps = true; fullTex.minFilter = THREE.LinearMipmapLinearFilter; fullTex.anisotropy = 4;   // mipmapped: the 1080 px film is shown far smaller

// ---------- the phone ----------
const PH = { w: 1.0, h: 2.08, r: 0.165, d: 0.07, bev: 0.028 };
const SCR = { w: 0.915, h: 1.99, r: 0.128 };
function rrShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
const phone = new THREE.Group(); scene.add(phone);
const phoneTilt = new THREE.Group(); phone.add(phoneTilt);
{
  const g = new THREE.ExtrudeGeometry(rrShape(PH.w - 2 * PH.bev, PH.h - 2 * PH.bev, PH.r - PH.bev), {
    depth: PH.d, bevelEnabled: true, bevelThickness: PH.bev, bevelSize: PH.bev, bevelSegments: 8, curveSegments: 28 });
  g.translate(0, 0, -PH.d / 2);
  const glass = new THREE.MeshStandardMaterial({ color: 0x06080a, roughness: 0.25, metalness: 0.0, envMapIntensity: 0.5 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xf2dfbf, roughness: 0.26, metalness: 1.0, envMapIntensity: 1.45 });
  phoneTilt.add(new THREE.Mesh(g, [glass, frame]));
  const btn = (len, y, side) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, len, 4, 10), frame); m.position.set(side * (PH.w / 2 + 0.004), y, 0); phoneTilt.add(m); };
  btn(0.2, 0.42, 1); btn(0.13, 0.5, -1); btn(0.13, 0.3, -1); btn(0.06, 0.66, -1);
}
// the screen: app <-> film. The film rises in under the arriving card; the app slides back down over it.
const scrMat = new THREE.ShaderMaterial({
  transparent: true, toneMapped: false,
  uniforms: {
    app: { value: appTex }, vid: { value: fullTex }, reveal: { value: 0 }, dir: { value: 1 },
    size: { value: new THREE.Vector2(SCR.w, SCR.h) }, radius: { value: SCR.r }, vidAspect: { value: 720 / 1280 }, dim: { value: 1 }, zoom: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D app, vid; uniform float reveal, dir, radius, vidAspect, dim, zoom; uniform vec2 size; varying vec2 vUv;
    float sdRR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){
      vec2 p=(vUv-.5)*size; float d=sdRR(p,size*.5,radius); float aa=fwidth(d)*1.2;
      float a=1.-smoothstep(-aa,aa,d); if(a<.002) discard;
      vec3 ca=texture2D(app,vUv).rgb;
      float sa=size.x/size.y; vec2 vu=vec2(.5+(vUv.x-.5)*(sa/vidAspect), vUv.y); vu=.5+(vu-.5)/zoom;   // the film's slow push-in
      vec3 cv=texture2D(vid,vu).rgb;
      float bow=.045*sin(vUv.x*3.14159);
      float e=reveal*1.3-.15;
      float y = dir>0. ? vUv.y-bow : 1.-vUv.y-bow;
      float m = 1.-smoothstep(e-.16, e, y);
      vec3 col=mix(ca,cv,m);
      col += .03*smoothstep(.85,.0,length((vUv-vec2(.0,1.05))*vec2(1.,.5)));   // faint glass sheen, top left
      gl_FragColor=vec4(col*dim,a);
      #include <colorspace_fragment>
    }`,
});
const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), scrMat);
screen.position.z = PH.d / 2 + PH.bev + 0.0015; screen.renderOrder = 2;
phoneTilt.add(screen);
// soft shadows on the studio floor
function blobTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const BLOB = blobTex();
const FLOOR_Y = -2.25;
const shadowMat = o => new THREE.MeshBasicMaterial({ map: BLOB, color: 0x012024, transparent: true, opacity: o, depthWrite: false, toneMapped: false });
const floor = new THREE.Group(); scene.add(floor);
const phoneShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), shadowMat(0.4));
phoneShadow.rotation.x = -Math.PI / 2; floor.add(phoneShadow);
const phoneShadowCore = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), shadowMat(0.3));
phoneShadowCore.rotation.x = -Math.PI / 2; phoneShadowCore.position.y = 0.001; floor.add(phoneShadowCore);

// ---------- the figure-8 ----------
// Seen from the camera it is an 8 crossing at the phone; seen from above it is a ring round it,
// so one crossing runs in front of the phone's foot and the other behind it.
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
function tAt(u) { // arc fraction -> curve parameter (cards keep an even spacing)
  u = ((u % 1) + 1) % 1; const s = u * LEN; let lo = 0, hi = NS;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ARC[m] < s) lo = m; else hi = m; }
  const f = (s - ARC[lo]) / Math.max(1e-6, ARC[hi] - ARC[lo]); return (lo + f) / NS * Math.PI * 2;
}
// the rail the cards stand on: a hairline, brighter in front, lost in the mist behind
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

const N = 16, CW = 0.4, CH = CW * 16 / 9, LIFT = 0.03;
const MIST = new THREE.Color('#0c6a6f'), RIM = new THREE.Color('#F2ECE0');
const cardVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const cardFS = `
  uniform sampler2D map; uniform vec2 tileOff, tileSize, size; uniform float radius, rim, mist, opacity, shade, tileAspect;
  uniform vec3 mistCol, rimCol; varying vec2 vUv;
  float sdRR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  void main(){
    vec2 p=(vUv-.5)*size; float d=sdRR(p,size*.5,radius); float aa=fwidth(d)*1.2;
    float a=1.-smoothstep(-aa,aa,d); if(a<.002) discard;
    vec2 inner=size-2.*rim; float di=sdRR(p,inner*.5,max(radius-rim,.002)); float ai=1.-smoothstep(-aa,aa,di);
    vec2 q=p/inner+.5; float ia=inner.x/inner.y;
    vec2 sc = ia>tileAspect ? vec2(1., tileAspect/ia) : vec2(ia/tileAspect, 1.);
    q=clamp(.5+(q-.5)*sc, .008, .992);
    vec2 uv=tileOff+q*tileSize;
    // four taps across the pixel footprint: the atlas is minified, this keeps the films calm
    vec2 dx=dFdx(uv)*.3, dy=dFdy(uv)*.3;
    vec3 film=(texture2D(map,uv+dx+dy).rgb+texture2D(map,uv+dx-dy).rgb+texture2D(map,uv-dx+dy).rgb+texture2D(map,uv-dx-dy).rgb)*.25;
    vec3 col=mix(rimCol, film, ai)*shade;
    col=mix(col, mistCol, mist);
    gl_FragColor=vec4(col, a*opacity);
    #include <colorspace_fragment>
  }`;
const cardGeo = new THREE.PlaneGeometry(1, 1);
const cards = [];
for (let i = 0; i < N; i++) {
  const tile = i % 8, col = tile % 4, row = Math.floor(tile / 4);
  const mat = new THREE.ShaderMaterial({
    transparent: true, toneMapped: false, side: THREE.DoubleSide, vertexShader: cardVS, fragmentShader: cardFS,
    uniforms: {
      map: { value: atlasTex }, tileOff: { value: new THREE.Vector2(col / 4, 1 - (row + 1) / 2) }, tileSize: { value: new THREE.Vector2(.25, .5) },
      tileAspect: { value: 360 / 640 }, size: { value: new THREE.Vector2(CW, CH) }, radius: { value: 0.04 }, rim: { value: 0.012 },
      mist: { value: 0 }, opacity: { value: 1 }, shade: { value: 1 }, mistCol: { value: MIST }, rimCol: { value: RIM },
    },
  });
  const m = new THREE.Mesh(cardGeo, mat); ribbon.add(m);
  const sh = new THREE.Mesh(cardGeo, shadowMat(0)); sh.rotation.x = -Math.PI / 2; floor.add(sh);
  cards.push({ i, tile, m, mat, sh, appear: 0, gone: false, back: 1, fly: null });
}

// ---------- layout: fit the composition into a target box on the page ----------
let W = 1, H = 1, mobile = false;
const box = { x: 0.62, y: 0.545, s: 1, ry: 0 };
function layout() {
  W = innerWidth; H = innerHeight; mobile = W < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75));
  renderer.setSize(W, H, false);
  const dist = CAM.distanceTo(LOOK);
  let ppu;   // css px per world unit at the phone
  if (mobile) {
    // phone: the phone is the hero, as big as the room between the headline and its caption allows (the caption
    // and the store badges sit under it); the loop is smaller and runs off both edges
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
    ppu = Math.min(halfW / (P8.a + CW * 0.62), (H * 0.80) / 3.35);
    box.x = (left + halfW) / W;
    box.y = (H * 0.15 + 1.1 * ppu) / H;                // phone centre: its top sits under the nav
  }
  const visH = H / ppu;
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(visH / 2 / dist));
  camera.aspect = W / H;
  // LOOK is 0.55 below the phone centre: put the phone centre at (box.x, box.y)
  const lookPx = 0.55 * ppu * Math.cos(Math.atan((CAM.y - LOOK.y) / CAM.z));
  camera.setViewOffset(W, H, -(box.x - 0.5) * W, -((box.y * H + lookPx) / H - 0.5) * H, W, H);
  camera.updateProjectionMatrix();
  ribbon.scale.setScalar(box.s); ribbon.position.y = box.ry;
  document.documentElement.style.setProperty('--px', (box.x * 100).toFixed(1) + '%');
}
addEventListener('resize', layout); layout();
document.fonts?.ready.then(layout);   // the headline's height decides the phone's size on a phone

// ---------- input: lean toward the pointer, scroll/drag spins the loop ----------
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
const CRUISE = 1 / 32;          // one lap every 32 s: a card crosses the phone every two bars
// start so that the first card to reach the phone is the stay (teal bed): the strongest first frame
let vel = CRUISE, phase = -0.173, drag = null, face = 1;
addEventListener('pointermove', e => { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; }, { passive: true });
// scrolling: up/down throws the loop; sideways it scrubs the loop under your fingers (smoothed, with the trackpad's
// momentum) and switches films: the one playing gives the screen back, and as the loop settles the next card flows in
let side = null, wantNext = false;
onSideScroll(window, {
  vertical(dy) { if (!RM) vel = clamp(vel + dy * 0.00011, -0.3, 0.3); },
  start() {
    if (RM || bigOpen || drag) return;
    side = { to: phase };
    if (show.state === 'play') { fullV.pause(); show.state = 'back'; show.t = 0; show.backDur = 0.5; capOut(); }
    if (show.state !== 'lift' && show.state !== 'land') wantNext = true;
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

// tap the phone: the playing film, large; while the app shows, it calls the next film in
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitPhone(x, y) {
  ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera);
  return ray.intersectObject(phoneTilt, true).length > 0;
}
canvas.addEventListener('mousemove', e => canvas.classList.toggle('on-phone', !drag && hitPhone(e.clientX, e.clientY)));
const big = $('#big'), bigC = $('#bigC'), bigX = $('#bigX'), bigCtx = bigC.getContext('2d');
let bigOpen = false, lastFocus = null;
function tap(e) {
  if (!hitPhone(e.clientX, e.clientY)) return;
  if (show.state === 'play') openBig(); else if (show.state === 'idle') show.wait = 0;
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
// the film on the screen grows into the player (assets/js/player.js): the launch film from this shot's line, with sound
function openBig() {
  const f = FEAT[show.feat];
  openPlayer({
    id: f.id, title: f.t, cover: fullV.readyState >= 2 ? fullV : null, solid: true, from: () => screenRect(screen),
    onOpen: () => { held = true; pause(); }, onClose: () => { held = false; if (!document.hidden) play(); },
  });
}
function closeBig() { bigOpen = false; big.classList.remove('open'); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
bigX.addEventListener('click', closeBig);
big.addEventListener('click', e => { if (e.target === big) closeBig(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && bigOpen) closeBig(); });

// ---------- the show: a card flows into the phone, its film plays, the app comes back ----------
const shownAt = new Array(8).fill(0); let turn = 0;   // when each film was last up (in turns)
const show = { state: 'idle', wait: 2.9, card: null, feat: 0, t: 0, ready: false, rest: 0, ft: 0 };   // ft: time since its film began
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
fullV.addEventListener('loadeddata', () => { if (FEAT[show.feat].in > 0) fullV.currentTime = FEAT[show.feat].in; else if (show.state === 'lift') show.ready = true; });
fullV.addEventListener('seeked', () => { if (show.state === 'lift') show.ready = true; });
if (window.gsap) gsap.set([capK, capT], { y: 0, yPercent: 110 });
fullV.addEventListener('ended', () => { if (bigOpen) { fullV.currentTime = FEAT[show.feat].in; fullV.play().catch(() => {}); } });

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
// pose of a card standing on the rail at arc fraction u (ribbon space)
function cardPose(u, pos, quat) {
  const t = tAt(u);
  p8(t, V1); p8(t + 0.004, V2); V2.sub(V1).normalize();
  // a riffled deck: each face turns a little into the direction of travel, and banks with the slope.
  // `face` eases between -1 and 1 when the loop is thrown backwards (a hard sign flipped every card at once), and the
  // bank fades through upright at the two outer tips of the 8, where the rail runs straight down and away from us
  // (Math.sign there flipped each passing card by 37 degrees in one frame, about once a second).
  const yaw = Math.atan2(0.5 * V2.x * face, 0.8 + 0.45 * V2.z * face);
  const roll = 0.32 * Math.atan(V2.y / (Math.abs(V2.x) + 0.45)) * (V2.x / Math.hypot(V2.x, 0.25));
  eul.set(-0.04, yaw, roll); quat.setFromEuler(eul);
  UP.set(0, 1, 0).applyQuaternion(quat);
  pos.copy(V1).addScaledVector(UP, CH / 2 + LIFT);
  return t;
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
const scrW = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
const cardW = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
function frame() {
  raf = requestAnimationFrame(frame);
  const now = performance.now();
  if (!started && gateOpen) { started = true; T0 = last = now; intro(); }
  if (!started) last = now;   // held at time 0 behind the loader
  const dt = clamp((now - last) / 1000, 0, 0.1) * TS; last = now; clock += dt;
  const T = clock;   // scene time: real time, but a stalled frame never skips the choreography

  // pointer lean (smoothed): the loop leans toward the pointer, the phone turns a little less
  const pk = 1 - Math.exp(-dt * 3);
  ptr.sx = lerp(ptr.sx, RM ? 0 : ptr.x, pk); ptr.sy = lerp(ptr.sy, RM ? 0 : ptr.y, pk);
  ribbon.rotation.set(0.07 * ptr.sy, 0.17 * ptr.sx, -0.025 * ptr.sx);

  // the loop cruises; scroll/drag throws it faster and it eases back to cruise
  if (side) { const np = lerp(phase, side.to, 1 - Math.exp(-dt * 14)); if (dt > 0) vel = lerp(vel, (np - phase) / dt, 0.35); phase = np; }
  else if (!RM && !drag) { vel = lerp(vel, CRUISE, 1 - Math.exp(-dt / 1.2)); phase += vel * dt; }
  if (RM) phase = 0.012;
  face = lerp(face, clamp((drag ? drag.v : vel) / CRUISE, -1, 1), 1 - Math.exp(-dt * 4));

  // phone: rises into place on a spring and then holds, breathing very slightly
  const rise = RM ? 1 : smooth(0.1, 1.4, T), pr = ease.back(rise);
  phone.position.set(0, lerp(-0.6, 0, pr) + (RM ? 0 : Math.sin(clock * Math.PI / 4) * 0.014), 0);
  phone.scale.setScalar(lerp(0.95, 1, pr));
  phoneTilt.rotation.set(-0.015 + 0.045 * ptr.sy, -0.12 + 0.13 * ptr.sx, 0);
  scrMat.uniforms.dim.value = lerp(0.25, 1, smooth(0.25, 1.5, T));
  // while a film is on the screen the camera moves in on it, slowly (its rest never reads as a still)
  const filmOn = show.state === 'land' || show.state === 'play' || show.state === 'back';
  show.ft = filmOn ? show.ft + dt : 0;
  scrMat.uniforms.zoom.value = 1 + 0.05 * (1 - Math.exp(-show.ft / 4));
  ribbon.userData.rail.uniforms.op.value = RM ? 1 : smooth(0.4, 1.8, T);
  floor.position.y = FLOOR_Y; floor.scale.setScalar(mobile ? 0.8 : 1);
  phoneShadow.material.opacity = 0.42 * rise; phoneShadowCore.material.opacity = 0.32 * rise;
  phone.updateMatrixWorld(true); ribbon.updateMatrixWorld(true);
  screen.matrixWorld.decompose(scrW.p, scrW.q, scrW.s);

  for (const c of cards) {
    const u = c.i / N + phase;
    // flowing into the screen: the card leaves the rail in world space and becomes the screen
    if (c.fly) { flyCard(c, dt); continue; }
    const t = cardPose(u, c.m.position, c.m.quaternion);
    const z = Math.cos(t);                    // +1 front crossing, -1 behind the phone
    // dealt from the phone at the start, the nearest first
    const order = Math.abs(((u % 1) + 1) % 1 - 0.5) * 2;      // 0 at the front crossing
    const dealAt = 0.6 + order * 1.0;
    c.appear = RM ? 1 : smooth(dealAt, dealAt + 0.5, T);
    // a card that went into the phone comes back out from behind it
    if (c.gone && show.card !== c && z < -0.7 && Math.abs(Math.sin(t)) < 0.25) { c.gone = false; c.back = 0; }
    if (!c.gone && c.back < 1) c.back = Math.min(1, c.back + dt * 1.4);
    const sc = c.gone ? 0 : ease.back(c.appear) * ease.back(c.back);
    c.m.visible = sc > 0.003;
    c.m.scale.set(CW * Math.max(sc, 1e-3), CH * Math.max(sc, 1e-3), 1);
    // keep its foot on the rail while it scales
    if (sc < 1) { UP.set(0, 1, 0).applyQuaternion(c.m.quaternion); c.m.position.addScaledVector(UP, -(CH / 2 + LIFT) * (1 - sc)); }
    const U = c.mat.uniforms;
    U.size.value.set(CW * Math.max(sc, .01), CH * Math.max(sc, .01)); U.radius.value = 0.04 * sc; U.rim.value = 0.012 * sc;
    U.mist.value = smooth(0.3, -1.0, z) * 0.55; U.shade.value = 1 - 0.06 * smooth(0.3, -1, z); U.opacity.value = 1;
    c.m.renderOrder = z > 0 ? 1 : 0;
    // its shadow on the floor: tighter and darker the lower it rides
    c.m.getWorldPosition(V1);
    const hgt = Math.max(0, V1.y - CH * sc * box.s / 2 - FLOOR_Y);
    c.sh.position.set(V1.x + 0.1 + hgt * 0.12, 0.002, V1.z - 0.06);
    const spread = 1 + hgt * 0.8;
    c.sh.scale.set(CW * 1.4 * sc * spread * box.s, CW * 0.5 * sc * spread * box.s, 1);
    c.sh.material.opacity = 0;
  }

  runShow(dt);
  placeCap();
  if (bigOpen && fullV.readyState >= 2) { try { bigCtx.drawImage(fullV, 0, 0, bigC.width, bigC.height); } catch (e) {} }
  renderer.render(scene, camera);
}

function flyCard(c, dt) {
  const f = c.fly; f.k = Math.min(1, f.k + dt / f.dur);
  const k = ease.inOut(f.k);
  // an arc: up and toward us, then home onto the glass
  V1.lerpVectors(f.p0, scrW.p, k);
  V1.z += Math.sin(Math.PI * k) * 0.7; V1.y += Math.sin(Math.PI * k) * 0.22;
  c.m.position.copy(V1);
  c.m.quaternion.slerpQuaternions(f.q0, scrW.q, ease.out(f.k));
  const sx = lerp(f.sx, SCR.w * scrW.s.x, k), sy = lerp(f.sy, SCR.h * scrW.s.y, k);
  c.m.scale.set(sx, sy, 1);
  const U = c.mat.uniforms;
  U.size.value.set(sx, sy); U.radius.value = lerp(0.04 * f.s, SCR.r * scrW.s.x, k); U.rim.value = lerp(0.012 * f.s, 0, ease.out(f.k));
  U.mist.value = lerp(f.mist, 0, k); U.shade.value = 1; U.opacity.value = f.fade;
  c.m.renderOrder = 3; c.sh.material.opacity = 0;
}

function runShow(dt) {
  if (RM) return;
  const S = show;
  if (S.state === 'idle') {
    S.wait -= dt;
    if (side || drag) return;
    if (wantNext) S.wait = Math.min(S.wait, 0);          // after a sideways swipe the next film comes in as soon as the loop settles
    if (S.wait > 0 || Math.abs(vel) > CRUISE * (wantNext ? 6 : 2.5)) return;
    let best = null, bd = Infinity;
    // of the cards about to cross in front of the phone, the film shown longest ago (the eight take turns), the
    // nearest of those
    for (const c of cards) {
      if (c.gone || c.fly || c.appear < 1 || c.back < 1) continue;
      const t = tAt(c.i / N + phase), st = Math.sin(t), ct = Math.cos(t);
      if (ct < 0.55) continue;
      const ahead = vel >= 0 ? -st : st;
      if (ahead < 0.05) continue;
      const sc = shownAt[c.tile] * 10 + ahead;
      if (sc < bd) { bd = sc; best = c; }
    }
    if (!best) return;
    const c = best; S.card = c; S.feat = c.tile; S.state = 'lift'; S.ready = false; wantNext = false; shownAt[c.tile] = ++turn;
    fullV.src = cutSrc(A, FEAT[c.tile].id); fullV.load();   // the best encode for this device
    c.m.matrixWorld.decompose(cardW.p, cardW.q, cardW.s);
    scene.attach(c.m);
    c.fly = { k: 0, dur: 1.2, p0: cardW.p.clone(), q0: cardW.q.clone(), sx: cardW.s.x, sy: cardW.s.y, s: box.s, mist: c.mat.uniforms.mist.value, fade: 1 };
    c.gone = true;
    scrMat.uniforms.reveal.value = 0; scrMat.uniforms.dir.value = 1;
  } else if (S.state === 'lift') {
    if (S.card.fly.k >= 1 && S.ready) {
      S.state = 'land'; S.t = 0;
      const p = fullV.play(); if (p && p.catch) p.catch(() => {});
      capIn(S.feat);
    }
  } else if (S.state === 'land') {
    // the card hands its film to the screen: the full shot rises under it as the card dissolves
    S.t += dt; const k = clamp(S.t / 0.55, 0, 1);
    scrMat.uniforms.dir.value = 1; scrMat.uniforms.reveal.value = ease.out(k);
    S.card.fly.fade = 1 - smooth(0.25, 1, k);
    if (k >= 1) { const c = S.card; c.fly = null; c.m.visible = false; ribbon.add(c.m); S.state = 'play'; S.t = 0; S.rest = 0; }
  } else if (S.state === 'play') {
    S.t += dt;
    const f = FEAT[S.feat];
    if (bigOpen) { if (fullV.currentTime >= f.out) fullV.currentTime = f.in; }
    else {
      // the cut stops on its rest pose; that holds a beat (a short cut longer: 2.2 s of film at least, the slow push-in
      // keeps it alive), then the app slides back over it
      const done = fullV.currentTime >= f.out - 0.05 || fullV.ended;
      if (done && !fullV.paused) fullV.pause();
      S.rest = done ? S.rest + dt : 0;
      if (done && S.rest >= Math.max(0.45, 2.2 - (f.out - f.in))) { S.state = 'back'; S.t = 0; capOut(); }
    }
  } else if (S.state === 'back') {
    // the app slides back down over the film
    S.t += dt; const k = clamp(S.t / (S.backDur || 0.85), 0, 1);
    scrMat.uniforms.dir.value = -1; scrMat.uniforms.reveal.value = 1 - ease.inOut(k);
    if (k >= 1) { S.state = 'idle'; S.wait = wantNext ? 0 : 1.5; S.backDur = 0.85; S.card = null; scrMat.uniforms.reveal.value = 0; scrMat.uniforms.dir.value = 1; }
  }
}

// the caption lives beside the phone's head (under it on a phone)
const capV = new THREE.Vector3();
function placeCap() {
  if (mobile) { capV.set(0, -PH.h / 2, 0); } else { capV.set(PH.w / 2, PH.h / 2 - 0.1, 0); }
  phoneTilt.localToWorld(capV); capV.project(camera);
  const x = (capV.x * 0.5 + 0.5) * W, y = (-capV.y * 0.5 + 0.5) * H;
  if (mobile) cap.style.transform = `translate(${x.toFixed(1)}px, ${(y + 14).toFixed(1)}px) translate(-50%,0)`;
  else {
    const cx = x + Math.min(56, W * 0.035);
    cap.style.transform = `translate(${cx.toFixed(1)}px, ${y.toFixed(1)}px)`;
    cap.style.maxWidth = Math.max(180, W - cx - Math.max(48, W * 0.044)).toFixed(0) + 'px';
  }
}

// ---------- run only when seen ----------
function play() { if (running || held) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); if (atlasV) atlasV.play().catch(() => {}); if (show.state === 'play') fullV.play().catch(() => {}); }
function pause() { running = false; cancelAnimationFrame(raf); if (atlasV) atlasV.pause(); fullV.pause(); }
document.addEventListener('visibilitychange', () => document.hidden ? pause() : play());
new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? play() : pause())).observe(document.getElementById('stage'));
if (atlasV) { const p = atlasV.play(); if (p && p.catch) p.catch(() => addEventListener('pointerdown', () => atlasV.play(), { once: true })); }
raf = requestAnimationFrame(frame);
window.__h = { playRect: () => (show.state === 'play' ? screenRect(screen) : null), cards, show, get T() { return (performance.now() - T0) / 1000; }, get phase() { return phase; }, get vel() { return vel; }, atlasV, fullV };
