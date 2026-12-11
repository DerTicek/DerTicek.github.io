// VIBEZ · Paper Studio · the token home's hero: the token itself.
//
// The film's rose-gold VIBEZ coin, as big as the page can hold, stands on its edge on the rose paper. Its two faces are
// the film's two rewards shots, seen through the coin's recessed field: heads is "Earn points and cashback." (S19, the
// Pin Ring's points cut: the coins fall down the page and land on the stacks, the brass pound drops into the jar),
// tails is "Spend them." (S20: the coupe, the cloche, the gift box on three coins). The coin spins on its edge from one
// to the other, as a coin spun on a table does, and settles with a rattle; you can spin it yourself.
//
// The page is the film's extension: the coins that land on the stacks fall out of the page's sky first, down past the
// copy, and pass behind the coin's rim into the film; the cloche and the gift box drop from above the coin into it.
// They are the film's own renders (js/token-hero-cells.js, img/token/cells.webp: the points run's cells, and cells keyed
// from the rendered frames; tools/token_web/pack_cells.py), drawn on the film's clock (the video's currentTime) through
// the face's plane, wherever they are outside the coin. The coin's metal is the film's: matcaps rendered from the
// film's materials under S19's light (tools/token_web/matcaps.py). Its shadow, and the props' at its foot (a short
// stack, a coin lying flat, a brass pound), are soft shadows ray-marched through the same objects towards the film's
// window light, upper left (kit.light('day')): they fall to the right and back, sharp at the foot, soft further off.
//
// Layout is CSS: the coin fills .tk-slot (its box) and the canvases cover the whole hero. One WebGL context; one film
// decodes at a time; nothing renders while the hero is off screen. Reduced motion: the coin stands still showing the
// earn film's last frame; the buttons turn it at once. Test hooks: window.__token.{state, face(i), hold(t)}.

import * as THREE from '../../assets/vendor/three.module.min.js';
import { cutSrc } from '../../assets/film/cuts.js';
import { CELLS } from './token-hero-cells.js';

const IMG = new URL('../img/token/', import.meta.url).href;
const Q = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

// ---------- the coin (the film's vcoin: radius 0.41, 0.1 thick; here radius 1) ----------
const TH = 0.244;                      // thickness
const FIELD = 0.8;                     // the recessed field (the picture), of the radius
const FZ = 0.36 * TH;                  // the field's depth from the centre plane
const ELEV = 11 * Math.PI / 180;       // S19's camera: 3.5 m up, 14 m off, at 0.74 m: 11 degrees down
const FOV = 20;
const LIGHT = new THREE.Vector3(-0.666, 0.557, 0.497).normalize();   // towards the window (kit.light day: kdir 0.67, 0.50, -0.56)
const SMALL = 0.184;                   // the props' coins: the film's coins at the face's scale (a fifth of the field)
// the pin on a coin's face (assets/brand/pin-ink.svg: the V's three parts, the arc, the dot; viewBox 164.413 x 242.229)
const PIN = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
  'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
  'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z',
  'M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z',
  'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z'];

// a coarse (r, z) profile resampled with Catmull-Rom, as the storyboard kit's smooth_profile does
function smoothProfile(pts, n = 4) {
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
// the coin's body as a lathe about its own axis (local z after the turn): the rim, the lip, and (closed) the faces
function coinGeometry(r, h, { closed = false, seg = 160 } = {}) {
  const pts = [[FIELD * r, -0.36 * h], [0.82 * r, -h / 2], [0.9 * r, -h / 2], [r, -0.32 * h], [r, 0.32 * h], [0.9 * r, h / 2], [0.82 * r, h / 2], [FIELD * r, 0.36 * h]];
  let prof = smoothProfile(pts, 4);
  if (closed) prof = [[0, -0.36 * h], ...prof, [0, 0.36 * h]];
  const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  g.rotateX(Math.PI / 2);   // the lathe's y (the coin's axis) becomes z: the face looks at the camera
  return g;
}
function pathToShape(d, ox, oy, s) {   // (ring.js's parser) M L H V C Z, absolute -> THREE.Shape, y up, about (ox, oy)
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
// the pin embossed on a face (kit.vcoin: 1.25 of the radius tall, centred on its box, raised 0.22 of the thickness)
function pinEmboss(r, h, mat) {
  const s = (r * 1.25) / 242.229, g = new THREE.Group();
  const ex = { depth: h * 0.2, bevelEnabled: true, bevelThickness: h * 0.05, bevelSize: h * 0.05, bevelSegments: 2, curveSegments: 10 };
  PIN.forEach((d) => g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(pathToShape(d, 82.2065, 121.1145, s), ex), mat)));
  return g;
}

// ---------- the homography of the face's picture on screen (points.js's) ----------
function homography(q) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;   // the unit square's (0,0) (1,0) (1,1) (0,1) on screen
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  let a, b, c, d, e, f, g, h;
  if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) { a = x1 - x0; b = x3 - x0; c = x0; d = y1 - y0; e = y3 - y0; f = y0; g = 0; h = 0; }
  else {
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
    g = (sx * dy2 - dx2 * sy) / den; h = (dx1 * sy - sx * dy1) / den;
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0; d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
  }
  return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; };
}

export function createTokenHero(hero) {
  const slot = hero.querySelector('.tk-slot');
  const stage = hero.querySelector('.tk-stage');
  const glC = document.createElement('canvas'); glC.className = 'tk-gl'; glC.setAttribute('aria-hidden', 'true');
  const fxC = document.createElement('canvas'); fxC.className = 'tk-fx'; fxC.setAttribute('aria-hidden', 'true');
  stage.append(glC, fxC);
  let renderer;
  try {
    // (11 Dec, the speed pass) the context is asked for here, with three's own attributes, and handed to three: where it is
    // refused (WebGL drawn in software: no GPU) the hero shows its still quietly; three would log the refusal as an error
    const gl = glC.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('no WebGL2 here (or only in software)');
    renderer = new THREE.WebGLRenderer({ canvas: glC, context: gl, alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  } catch (err) {
    hero.classList.add('no-gl');
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const fx = fxC.getContext('2d');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80);

  // ---- textures ----
  const loader = new THREE.TextureLoader();
  const tex = (name, srgb = true) => new Promise((ok) => loader.load(IMG + name, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; ok(t); }, undefined, () => ok(null)));
  const matcap = { rose: new THREE.MeshMatcapMaterial({ color: 0xffffff }), roseHi: new THREE.MeshMatcapMaterial({ color: 0xffffff }), brass: new THREE.MeshMatcapMaterial({ color: 0xffffff }), brassHi: new THREE.MeshMatcapMaterial({ color: 0xffffff }) };
  const stills = {};

  // ---- the token ----
  const base = new THREE.Group(); scene.add(base);          // at the foot: the drop, the rattle's rock
  const coin = new THREE.Group(); coin.position.y = 1; base.add(coin);   // at the centre: the spin
  coin.add(new THREE.Mesh(coinGeometry(1, TH), matcap.rose));
  const faceMat = (cy) => new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec2 vP; void main(){ vUv = uv; vP = position.xy / ' + FIELD.toFixed(3) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // the film, unlit (it is a picture), sitting in the recess: the lip's shade along its upper left edge, where the
    // window light cannot reach, and a little all round
    fragmentShader: `uniform sampler2D uMap; uniform float uOn; varying vec2 vUv; varying vec2 vP;
      void main(){
        vec3 c = mix(vec3(0.83, 0.53, 0.45), texture2D(uMap, vUv).rgb, uOn);
        float r = length(vP);
        float lip = smoothstep(0.84, 1.0, r);
        float side = clamp(dot(vP / max(r, 1e-3), vec2(-0.72, 0.69)), 0.0, 1.0);
        c *= 1.0 - lip * (0.07 + 0.2 * side * side);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  // the field's disc, its uv the film's 1080 px width about (540, cy) of the 1080 x 1920 picture
  function faceDisc(cy) {
    const g = new THREE.CircleGeometry(FIELD, 128);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / FIELD, y = p.getY(i) / FIELD;
      uv.setXY(i, 0.5 + x * 0.5, 1 - (cy - y * 540) / 1920);
    }
    uv.needsUpdate = true;
    const m = new THREE.Mesh(g, faceMat(cy));
    m.position.z = FZ;
    return m;
  }
  const faces = [faceDisc(CELLS.geom.earnCy), faceDisc(CELLS.geom.spendCy)];
  coin.add(faces[0]);
  const back = new THREE.Group(); back.rotation.y = Math.PI; back.add(faces[1]); coin.add(back);

  // ---- the props at its foot: a short stack, a coin lying flat, the brass pound ----
  const props = new THREE.Group(); scene.add(props);
  const smallGeo = coinGeometry(SMALL, SMALL * TH, { closed: true, seg: 72 });
  const flat = (o, yaw) => { o.rotation.set(-Math.PI / 2, 0, yaw); return o; };   // lying on the paper, the face up
  const PROPS = [];   // for the shadows: [x, z, height, radius]
  function stack(x, z, n, seed) {
    let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const t = SMALL * TH;
    for (let i = 0; i < n; i++) {
      const c = flat(new THREE.Mesh(smallGeo, matcap.rose), rnd() * TAU);
      const j = i === n - 1 ? 0.012 : 0.007;
      c.position.set(x + (rnd() - 0.5) * j * 2, t / 2 + i * t * 1.002, z + (rnd() - 0.5) * j * 2);
      props.add(c);
      if (i === n - 1) { const e = pinEmboss(SMALL, t, matcap.roseHi); e.position.copy(c.position); e.position.y += 0.36 * t; e.rotation.set(-Math.PI / 2, 0, rnd() * 0.6 - 0.3); props.add(e); }
    }
    PROPS.push([x, z, n * t, SMALL]);
  }
  stack(-1.16, 0.44, 6, 7);
  const stackStart = 0, stackEnd = props.children.length;
  {
    const t = SMALL * TH, c = flat(new THREE.Mesh(smallGeo, matcap.rose), 2.2); c.position.set(-0.26, t / 2, 0.84); props.add(c);
    const e = pinEmboss(SMALL, t, matcap.roseHi); e.position.set(-0.26, t * 0.86, 0.84); e.rotation.set(-Math.PI / 2, 0, 0.5); props.add(e);
    PROPS.push([-0.26, 0.84, t, SMALL]);
    const pr = SMALL * 0.32, pt = pr * 0.46, pg = coinGeometry(pr, pt, { closed: true, seg: 48 });
    const p = flat(new THREE.Mesh(pg, matcap.brass), 0.4); p.position.set(-0.72, pt / 2, 0.62); props.add(p);
    PROPS.push([-0.72, 0.62, pt, pr]);
  }
  // the props' places: beside and before the coin's foot on the left (wide: the bottom right corner is the help
  // mascot's), or in front of its rim when a screen's edge is near (tight)
  const PLACES = { wide: [[-1.16, 0.44], [-0.26, 0.84], [-0.72, 0.62]], tight: [[-0.86, 0.74], [0.78, 0.86], [-0.42, 1.0]] };
  const groups = [props.children.slice(stackStart, stackEnd), props.children.slice(stackEnd, stackEnd + 2), props.children.slice(stackEnd + 2)];
  const home = groups.map((g) => g.map((o) => o.position.clone()));
  let placed = 'wide';
  function place(which) {
    if (which === placed) return;
    placed = which;
    groups.forEach((g, k) => {
      const [x0, z0] = PLACES.wide[k], [x1, z1] = PLACES[which][k];
      g.forEach((o, j) => { o.position.x = home[k][j].x - x0 + x1; o.position.z = home[k][j].z - z0 + z1; });
      PROPS[k][0] = x1; PROPS[k][1] = z1;
      shadowMat.uniforms.uProps.value[k].set(x1, z1, PROPS[k][2], PROPS[k][3]);
    });
  }

  // ---- the shadows on the paper ----
  // A floor quad round the coin. Each pixel marches towards the window light through the coin, the stack, the flat
  // coins (signed distances; the soft-shadow estimate k h / t: a 12 degree sun, as the film's key), and adds the
  // contact darkening where a thing stands on the paper. Pixels whose ray passes nowhere near anything leave early.
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uL: { value: LIGHT }, uTok: { value: new THREE.Matrix4() }, uTokC: { value: new THREE.Vector3(0, 1, 0) },
      uProps: { value: PROPS.map(([x, z, h, r]) => new THREE.Vector4(x, z, h, r)) }, uK: { value: 1 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uL; uniform mat4 uTok; uniform vec3 uTokC; uniform vec4 uProps[${PROPS.length}]; uniform float uK; varying vec3 vW;
      float cyl(vec2 rq, float r, float h){ vec2 d = vec2(rq.x - r, abs(rq.y) - h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
      float tok(vec3 p){ vec3 q = (uTok * vec4(p, 1.0)).xyz; return cyl(vec2(length(q.xy), q.z), 0.985, ${(TH / 2 * 0.8).toFixed(4)}) - 0.015; }
      float prop(vec3 p, vec4 s){ vec3 q = p - vec3(s.x, s.z * 0.5, s.y); return cyl(vec2(length(q.xz), q.y), s.w, s.z * 0.5); }
      float scene(vec3 p){ float d = tok(p); for (int i = 0; i < ${PROPS.length}; i++) d = min(d, prop(p, uProps[i])); return d; }
      bool near(vec3 p, vec3 c, float r){ vec3 w = c - p; float t = dot(w, uL); if (t < -r) return false; float d2 = dot(w, w) - t * t; float m = r + max(t, 0.0) * 0.22 + 0.06; return d2 < m * m; }
      void main(){
        vec3 p = vec3(vW.x, 0.0, vW.z);
        bool any = near(p, uTokC, 1.03);
        for (int i = 0; i < ${PROPS.length}; i++) any = any || near(p, vec3(uProps[i].x, uProps[i].z * 0.5, uProps[i].y), uProps[i].w + uProps[i].z);
        float d0 = scene(p + vec3(0.0, 0.006, 0.0));
        if (!any && d0 > 0.5) discard;
        float res = 1.0, t = 0.012;
        if (any) for (int i = 0; i < 44; i++) {
          float h = scene(p + uL * t);
          res = min(res, 9.5 * h / t);
          t += clamp(h, 0.008, 0.3);
          if (res < 0.001 || t > 7.0) break;
        }
        res = clamp(res, 0.0, 1.0); res = res * res * (3.0 - 2.0 * res);
        float ao = exp(-max(d0, 0.0) * 14.0);
        float a = (1.0 - res) * 0.36 + ao * 0.3;
        a *= uK;
        gl_FragColor = vec4(0.40, 0.15, 0.09, clamp(a, 0.0, 0.62));
      }`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), shadowMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(2.6, 0, -1.6); floor.renderOrder = -1;
  scene.add(floor);

  // ---- the films ----
  const ext = cutSrc('', 'x').slice('film/cuts/x'.length);
  const mkVideo = (src) => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'none'; v.crossOrigin = 'anonymous'; v.dataset.src = src; v.setAttribute('aria-hidden', 'true'); return v; };
  const films = [
    { id: 'earn', video: mkVideo(cutSrc('../assets/', 'points')), fps: 60, cells: CELLS.earn.cells, hold: 1.7, first: null, last: null, vt: null },
    { id: 'spend', video: mkVideo(IMG + 'spend' + ext), fps: 30, cells: CELLS.spend.cells, hold: 2.3, first: null, last: null, vt: null },
  ];
  const wantVideo = (f) => { const v = f.video; if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; v.load(); } };
  films.forEach((f, i) => {
    f.vt = new THREE.VideoTexture(f.video); f.vt.colorSpace = THREE.NoColorSpace;
    f.vt.generateMipmaps = true; f.vt.minFilter = THREE.LinearMipmapLinearFilter;
    f.video.addEventListener('ended', () => { if (S.phase === 'play' && S.face === i) toHold(); });
  });
  // what a face shows: its film's first frame (waiting to play), the film (playing or stopped on a frame), its last
  const show = (i, what) => {
    const f = films[i], m = faces[i].material;
    f.showing = what;
    const t = what === 'film' ? f.vt : what === 'last' ? f.last : f.first;
    if (t) { m.uniforms.uMap.value = t; m.uniforms.uOn.value = 1; }
  };

  // ---- the cells: the film's things outside the coin ----
  let sheet = null, sheetSh = null;
  const loadSheets = () => {
    const urls = ['cells.webp', 'cells-sh.webp'].map((u) => IMG + u);
    const viaImg = () => Promise.all(urls.map((u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; })));
    const viaBlob = () => Promise.all(urls.map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }).then((b) => createImageBitmap(b))));
    return (window.createImageBitmap ? viaBlob().catch(viaImg) : viaImg()).then(([a, b]) => {
      sheet = a; sheetSh = b;
      fx.save(); fx.globalAlpha = 0.01; fx.drawImage(a, 0, 0, 1, 1, 0, 0, 1, 1); fx.drawImage(b, 0, 0, 1, 1, 0, 0, 1, 1); fx.restore();
    }).catch(() => {});
  };

  // ---- layout: the coin fills .tk-slot ----
  let W = 1, H = 1, dpr = 1, D = 1, cx = 0, cy = 0;
  function layout() {
    const hr = hero.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    W = Math.max(1, hr.width); H = Math.max(1, hr.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    D = Math.max(40, Math.min(sr.width, sr.height));
    cx = sr.left - hr.left + sr.width / 2; cy = sr.top - hr.top + sr.height / 2;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    fxC.width = Math.round(W * dpr); fxC.height = Math.round(H * dpr);
    // the camera looks at the coin's centre, 11 degrees down, from where the coin is D px across; the picture's
    // centre is moved to the slot's centre (an off-axis frustum)
    const dist = H / (D * Math.tan((FOV * Math.PI / 180) / 2));
    camera.aspect = W / H; camera.fov = FOV;
    camera.position.set(0, 1 + Math.sin(ELEV) * dist, Math.cos(ELEV) * dist);
    camera.lookAt(0, 1, 0);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    camera.updateProjectionMatrix();
    place((W - cx) / (D / 2) < 1.26 || cx / (D / 2) < 1.42 ? 'tight' : 'wide');
    draw();
  }
  new ResizeObserver(layout).observe(hero);
  new ResizeObserver(layout).observe(slot);

  // ---- the state: the phases of the show ----
  // intro (the coin drops on to its edge) -> play (its face's film) -> hold -> spin (to the other face) -> play ...
  // drag: the visitor turns it; settle: it finds the nearest face (a spring), then plays it if it was away
  const S = { phase: 'wait', face: 0, t: 0, yaw: 0, yv: 0, target: 0, from: 0, T: 1, drop: 0, roll: 0, rollV: 0, wob: 0, wobV: 0, lean: 0, leanT: 0, held: null };
  const faceOf = (yaw) => (((Math.round(yaw / Math.PI) % 2) + 2) % 2);
  const nearestFace = (yaw) => Math.round(yaw / Math.PI) * Math.PI;
  function setFace(i) {
    S.face = i;
    hero.querySelectorAll('.tk-face').forEach((b) => { const on = +b.dataset.face === i; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function toPlay() {
    const f = films[S.face];
    films.forEach((g, i) => { if (i !== S.face && !g.video.paused) g.video.pause(); });
    wantVideo(f);
    f.away = false;
    S.phase = 'play'; S.t = 0;
    try { f.video.currentTime = 0; } catch (_) {}
    const go = () => f.video.play().then(() => show(S.face, 'film')).catch(() => { show(S.face, 'last'); toHold(); });
    if (f.video.readyState >= 2) go(); else f.video.addEventListener('canplay', go, { once: true });
    // the other film loads behind it
    const o = films[1 - S.face]; setTimeout(() => wantVideo(o), 1200);
  }
  function toHold() { S.phase = 'hold'; S.t = 0; }
  function spin(dir = 1, turns = 1.5) {
    films[S.face].video.pause();
    S.phase = 'spin'; S.t = 0;
    S.from = S.yaw;
    S.target = nearestFace(S.yaw) + dir * Math.PI * Math.round(turns * 2);
    S.T = 0.62 + 0.36 * Math.abs(S.target - S.from) / Math.PI * 0.95;   // half a turn 0.95 s, a turn and a half 1.65 s
  }
  const flipTo = (i) => {
    if (reduced) { S.yaw = S.target = i * Math.PI; setFace(i); show(i, 'last'); draw(); return; }
    if (i === faceOf(S.target) && S.phase !== 'drag') return;
    spin(1, i === faceOf(S.yaw) ? 1 : 0.5);
  };

  // ---- input ----
  let drag = null;
  slot.addEventListener('pointerdown', (e) => {
    if (reduced || S.phase === 'wait' || S.phase === 'intro') return;
    const dx = e.clientX - (hero.getBoundingClientRect().left + cx), dy = e.clientY - (hero.getBoundingClientRect().top + cy);
    if (Math.hypot(dx, dy) > D * 0.52) return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false, v: 0, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, now = performance.now();
      if (!drag.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) {
        drag.moved = true; S.phase = 'drag'; films[S.face].video.pause();
        try { slot.setPointerCapture(drag.id); } catch (_) {}
      }
      if (drag.moved) {
        const k = Math.PI / (D * 0.9);
        const dy = dx * k; S.yaw += dy;
        const dt = Math.max(1, now - drag.t) / 1000;
        drag.v = drag.v * 0.6 + (dy / dt) * 0.4;
        drag.x = e.clientX; drag.t = now;
      }
    }
    if (fine) { const r = hero.getBoundingClientRect(); S.leanT = clamp((e.clientX - r.left - cx) / Math.max(300, W * 0.5), -1, 1) * 0.16; }
  }, { passive: true });
  const release = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    if (!d.moved) { flipTo(1 - S.face); return; }
    // flung: carry the spin on; it settles on the face nearest where its momentum would take it
    const v = clamp(d.v, -24, 24);
    S.phase = 'settle'; S.t = 0; S.yv = v;
    S.target = nearestFace(S.yaw + v * 0.22);
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  hero.addEventListener('pointerleave', () => { S.leanT = 0; });
  hero.querySelectorAll('.tk-face').forEach((b) => b.addEventListener('click', () => flipTo(+b.dataset.face)));

  // ---- the clock ----
  let running = false, raf = 0, last = 0, visible = true, ready = false;
  function step(dt) {
    S.t += dt;
    const f = films[S.face];
    if (S.phase === 'intro') {
      // it drops on to its edge from above the slot: falls (gravity), meets the paper, bounces once, rocks and stands
      const g = 22, T0 = Math.sqrt(2 * 2.6 / g);
      if (S.t < T0) S.drop = 2.6 - 0.5 * g * S.t * S.t;
      else {
        const u = S.t - T0, b = 0.16 * Math.exp(-u * 7) * Math.abs(Math.sin(u * 13));
        S.drop = b;
        if (!S.landed) { S.landed = true; S.rollV = 0.3; hero.dispatchEvent(new CustomEvent('tk:landed')); }
        if (u > 1.0) { S.drop = 0; S.phase = 'play-wait'; S.t = 0; }
      }
    } else if (S.phase === 'play-wait') {
      if (S.t > 0.35) toPlay();
    } else if (S.phase === 'play') {
      if (f.video.ended || (f.video.duration && f.video.currentTime >= f.video.duration - 0.03)) toHold();
      if (S.t > 9) toHold();   // (a film that never starts does not stop the show)
    } else if (S.phase === 'hold') {
      if (S.held === null && S.t > f.hold) spin(1, 1.5);
    } else if (S.phase === 'spin') {
      // spun with a flick: fastest at once, slowing all the way to its face (an ease out), then a small rattle
      const u = clamp(S.t / S.T), e = 1 - Math.pow(1 - u, 3);
      S.yaw = S.from + (S.target - S.from) * e;
      if (u >= 1) land(0.034, 0.12);
    } else if (S.phase === 'settle') {
      // flung by hand: a spring to the nearest face in the direction it was going
      const a = -30 * (S.yaw - S.target) - 9 * S.yv;
      S.yv += a * dt; S.yaw += S.yv * dt;
      if (Math.abs(S.yaw - S.target) < 0.002 && Math.abs(S.yv) < 0.03) land(0.012, 0.05);
    } else if (S.phase === 'drag') {
      S.yv = 0;
    }
    // the faces that turn away from the camera wait on their first frame, ready to play from the start
    const yawN = ((S.yaw % TAU) + TAU) % TAU;
    const frontAway = Math.cos(yawN) < -0.05, backAway = Math.cos(yawN) > 0.05;
    if (frontAway && films[0].showing !== 'first') { films[0].video.pause(); show(0, 'first'); films[0].away = true; }
    if (backAway && films[1].showing !== 'first') { films[1].video.pause(); show(1, 'first'); films[1].away = true; }
    // the rock (about the foot, side to side), as a coin standing on its edge settles; the lean towards the cursor
    const ra = -60 * S.roll - 5.5 * S.rollV; S.rollV += ra * dt; S.roll += S.rollV * dt;
    const wa = -260 * S.wob - 11 * S.wobV; S.wobV += wa * dt; S.wob += S.wobV * dt;
    S.lean += (S.leanT * (S.phase === 'play' || S.phase === 'hold' ? 1 : 0) - S.lean) * (1 - Math.exp(-dt * 3.2));
  }
  // on its face: the last of the spin rattles out (a small twist and a rock), and its film plays if it was away
  function land(wob, rock) {
    S.yaw = S.target = ((S.target % TAU) + TAU) % TAU; S.yv = 0;
    S.wobV += wob * 16 * Math.sign(S.yv || 1); S.rollV += rock * (Math.random() < 0.5 ? -1 : 1);
    const was = S.face, i = faceOf(S.yaw);
    setFace(i);
    if (films[i].away || i !== was || films[i].showing !== 'last') toPlay(); else toHold();
  }
  const tmpM = new THREE.Matrix4();
  function apply() {
    base.position.y = S.drop;
    base.rotation.z = S.roll;
    coin.rotation.y = S.yaw + S.lean + S.wob;
    scene.updateMatrixWorld();
    tmpM.copy(coin.matrixWorld).invert();
    shadowMat.uniforms.uTok.value.copy(tmpM);
    shadowMat.uniforms.uTokC.value.setFromMatrixPosition(coin.matrixWorld);
  }

  // the film's things outside the coin, on the film's clock, through the face's plane
  const v3 = new THREE.Vector3();
  const toScreen = (x, y, z, m) => { v3.set(x, y, z).applyMatrix4(m).project(camera); return [(v3.x + 1) * 0.5 * W, (1 - v3.y) * 0.5 * H]; };
  function drawCells() {
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, fxC.width, fxC.height);
    if (!sheet || reduced || !ready) return;
    if (S.phase !== 'play' && S.phase !== 'hold') return;
    const yawN = ((coin.rotation.y % TAU) + TAU) % TAU, off = Math.min(Math.abs(yawN - S.face * Math.PI), TAU - Math.abs(yawN - S.face * Math.PI));
    if (off > 0.03 || Math.abs(S.roll) > 0.05 || S.drop > 0.01) return;
    const f = films[S.face];
    if (f.showing !== 'film') return;
    const t = S.held !== null ? S.held : f.video.currentTime;
    const list = f.cells[Math.floor(t * f.fps + 1e-4)];
    if (!list) return;
    // the face's picture: film px (X, Y) -> the field's plane -> screen
    const m = faces[S.face].matrixWorld, cyF = S.face ? CELLS.geom.spendCy : CELLS.geom.earnCy;
    const sgn = 1;
    const P = (X, Y) => toScreen(sgn * (X - 540) / 540 * FIELD, (cyF - Y) / 540 * FIELD, 0, m);
    const q = [...P(0, 1920), ...P(1080, 1920), ...P(1080, 0), ...P(0, 0)];
    const Hm = homography(q);
    const f2s = (X, Y) => Hm(X / 1080, 1 - Y / 1920);
    // outside the coin's edge (its rim hides the seam: a coin passes behind it into the picture)
    fx.save();
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.beginPath(); fx.rect(-20, -20, W + 40, H + 40);
    const cm = coin.matrixWorld;
    for (let k = 0; k <= 64; k++) { const a = k / 64 * TAU, [x, y] = toScreen(Math.cos(a) * 1.004, Math.sin(a) * 1.004, 0, cm); k ? fx.lineTo(x, y) : fx.moveTo(x, y); }
    fx.closePath(); fx.clip('evenodd');
    const unit = Math.hypot(...[0, 1].map((j) => f2s(1080, 0)[j] - f2s(0, 0)[j])) / 1080;
    const blit = (im, sx, sy, sw, sh, X, Y, fw, fh, ox = 0, oy = 0) => {
      const p0 = f2s(X, Y), p1 = f2s(X + fw, Y), p2 = f2s(X, Y + fh);
      fx.setTransform((p1[0] - p0[0]) / sw * dpr, (p1[1] - p0[1]) / sw * dpr, (p2[0] - p0[0]) / sh * dpr, (p2[1] - p0[1]) / sh * dpr, (p0[0] + ox) * dpr, (p0[1] + oy) * dpr);
      fx.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh);
    };
    const pad = CELLS.pad, off2 = 120 * unit;
    fx.globalAlpha = 0.2;
    for (const [, , , , X, Y, k, u, v, sw, sh] of list) blit(sheetSh, u, v, sw, sh, X - 2 * pad * k, Y - 2 * pad * k, sw * 2 * k, sh * 2 * k, off2 * 0.6, off2);
    fx.globalAlpha = 1;
    for (const [x, y, w, h, X, Y, k] of list) blit(sheet, x, y, w, h, X, Y, w * k, h * k);
    fx.restore();
  }
  function draw() {
    if (!ready) return;
    apply();
    renderer.render(scene, camera);
    drawCells();
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }
  const start = () => { if (running || !ready || reduced) return; running = true; last = 0; raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; films.forEach((f) => f.video.pause()); };
  const resume = () => {
    if (!visible || document.hidden) return;
    start();
    const f = films[S.face];
    if (S.phase === 'play' && f.video.paused && !f.video.ended) f.video.play().catch(() => {});
  };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) resume(); else stop(); }, { threshold: 0.02 }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else resume(); });

  // ---- load, then the coin drops in ----
  Promise.all([tex('matcap-rosegold.webp'), tex('matcap-rosegold-hi.webp'), tex('matcap-brass.webp'),
    tex('earn-first.webp', false), tex('earn-last.webp', false), tex('spend-first.webp', false), tex('spend-last.webp', false)])
    .then(async ([mr, mh, mb, e0, e1, s0, s1]) => {
      matcap.rose.matcap = mr; matcap.roseHi.matcap = mh; matcap.brass.matcap = mb;
      Object.values(matcap).forEach((m) => { m.needsUpdate = true; });
      matcap.brassHi.matcap = mb;
      films[0].first = e0; films[0].last = e1; films[1].first = s0; films[1].last = s1;
      // (11 Dec, the speed pass) the programs link off the main thread first (three's compileAsync), so the coin's first
      // frame no longer waits on them in one long task (0.7 s measured on the page's load); nothing is drawn before it
      if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
      ready = true;
      hero.classList.add('is-ready');
      layout();
      if (reduced) { show(0, 'last'); show(1, 'last'); setFace(0); S.phase = 'still'; draw(); hero.dispatchEvent(new CustomEvent('tk:landed')); return; }
      show(0, 'first'); show(1, 'first'); setFace(0);
      S.phase = 'intro'; S.t = 0; S.drop = 2.6;
      wantVideo(films[0]);
      loadSheets();
      start();
    });

  window.__token = {
    get state() { return { ...S, film: films[S.face].video.currentTime }; },
    face: flipTo,
    // hold the open face's film at t (cells and picture), or let go (null)
    hold(t) { S.held = t; const f = films[S.face]; if (t === null) { f.video.play().catch(() => {}); return; } f.video.pause(); f.video.currentTime = t; S.phase = 'hold'; S.t = 0; show(S.face, 'film'); },
  };
  return { layout };
}
