// VIBEZ mascot: the film's man (film/runs/man.py) as the help launcher, live in three.js.
//
// He lives in a porthole (the launcher's disc, drawn by the page under this canvas): his body is cropped by the
// disc's inner circle, and his head and his forearms break out over the top of the frame (a fragment shader does
// the crop in screen space, so the cut always sits on the disc the page draws). Everything he does is procedural,
// the way film/runs/man_life.py layers life on the film's keys: springs on every channel (rise, lean, the look, the
// wrists), so a move overshoots and settles, and the head and the hands lag behind the body; breathing on a 3.6 s
// breath, a drift that never quite settles, blinks (the film's blink shape key) and glances. Poses use the film's
// conventions (rig.js): IK arms from wrist targets and elbow poles, the hand turned from where its fingers point
// and which way its palm faces.
//
//   const m = await createMascot({ canvas, reduced });
//   m.layout({ w, h, cx, cy, r });   canvas size and the disc's inner circle, CSS px in the canvas
//   m.enter();                       the entrance (pop up, look round, find you, wave)
//   m.hover(on) / m.focus(on) / m.open(on, {x, y}) / m.pointer(x, y) / m.pause(on)
//
// The loop runs only while he is on screen and the tab is visible: every frame while something moves fast (an
// entrance, a gesture, a glance), 30 fps for the breath of a calm idle. Reduced motion: no entrance and no loop; a
// still, with a slow blink now and then.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader, MeshoptDecoder, RoomEnvironment } from './gltf.min.js';
import { Rig } from './rig.js';

const BASE = new URL('./', import.meta.url);
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------------------------- the stage (metres)
// He faces +Z; model y is his height (1.80 m). The disc's inner circle is HOLE_R across the hole's plane, centred at
// HOLE_Y on his centre line: his shoulders are in the porthole, his head above its rim.
const HOLE_Y = 1.35;
const HOLE_R = 0.205;
const CAM_DIST = 4.2;       // a long lens: the porthole stays a circle, his face is undistorted
const CAM_Y = 1.70;         // a hair above his eyes: he looks up at you
// where he stands: rise 0 = settled in the porthole; hidden = his head under the disc
const RISE_HIDDEN = -0.95;

// ---------------------------------------------------------------------------------------------- springs
// x'' = w^2 (target - x) - 2 zeta w x', stepped at 240 Hz (stable for every rate we use)
// a target can also travel (tween): the spring then follows an eased path, so a move starts softly and the spring
// only adds the lag, the overshoot and the settle
export const EASE = {
  io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  out: (u) => 1 - (1 - u) ** 3,
  in: (u) => u * u * u,
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
};
class Spring {
  constructor(v = 0, hz = 2, zeta = 0.7) { this.x = v; this.v = 0; this.t = v; this.tw = null; this.set(hz, zeta); }
  set(hz, zeta) { this.w = TAU * hz; this.z = zeta; return this; }
  to(t) { this.t = t; this.tw = null; return this; }
  // (delay: the target holds where it is for that long first, so one joint can start a beat after another)
  tween(t, dur, ease = EASE.io, delay = 0) { this.tw = { a: this.t, b: t, u: -delay / Math.max(dur, 1e-3), dur: Math.max(dur, 1e-3), ease }; return this; }
  snap(v) { this.x = this.t = v; this.v = 0; this.tw = null; return this; }
  step(dt, push = 0) {
    if (this.tw) {
      const w = this.tw;
      w.u = Math.min(1, w.u + dt / w.dur);
      if (w.u <= 0) { w.a = this.t; }
      else this.t = w.a + (w.b - w.a) * w.ease(w.u);
      if (w.u >= 1) this.tw = null;
    }
    const a = this.w * this.w * (this.t - this.x) - 2 * this.z * this.w * this.v + push;
    this.v += a * dt; this.x += this.v * dt;
    this.acc = a;
  }
  calm(e = 1e-4) { return !this.tw && Math.abs(this.t - this.x) < e && Math.abs(this.v) < e * 10; }
}
class Spring3 {
  constructor(v, hz = 2, zeta = 0.7) { this.c = [0, 1, 2].map((i) => new Spring(v.getComponent(i), hz, zeta)); this.out = v.clone(); }
  set(hz, zeta) { this.c.forEach((s) => s.set(hz, zeta)); return this; }
  to(v) { this.c.forEach((s, i) => s.to(v.getComponent(i))); return this; }
  tween(v, dur, ease, delay = 0) { this.c.forEach((s, i) => s.tween(v.getComponent(i), dur, ease, delay)); return this; }
  snap(v) { this.c.forEach((s, i) => s.snap(v.getComponent(i))); this.out.copy(v); return this; }
  step(dt, push) { this.c.forEach((s, i) => s.step(dt, push ? push.getComponent(i) : 0)); this.out.set(this.c[0].x, this.c[1].x, this.c[2].x); }
  calm(e) { return this.c.every((s) => s.calm(e)); }
}

// a rotation spring (a hand's orientation): the error as an axis-angle vector, a damped spring on it, stepped
// like the others; a tween slerps the target
const _qe = new THREE.Quaternion(), _ve = new THREE.Vector3(), _qd = new THREE.Quaternion();
class QSpring {
  constructor(q, hz = 3, zeta = 0.7) { this.q = q.clone(); this.t = q.clone(); this.w = new THREE.Vector3(); this.tw = null; this.set(hz, zeta); }
  set(hz, zeta) { this.om = TAU * hz; this.z = zeta; return this; }
  to(q) { this.t.copy(q); this.tw = null; return this; }
  tween(q, dur, ease = EASE.io) { this.tw = { a: this.t.clone(), b: q.clone(), u: 0, dur: Math.max(dur, 1e-3), ease }; return this; }
  snap(q) { this.q.copy(q); this.t.copy(q); this.w.set(0, 0, 0); this.tw = null; return this; }
  step(dt) {
    if (this.tw) {
      const w = this.tw;
      w.u = Math.min(1, w.u + dt / w.dur);
      this.t.slerpQuaternions(w.a, w.b, w.ease(w.u));
      if (w.u >= 1) this.tw = null;
    }
    _qe.copy(this.t).multiply(_qd.copy(this.q).invert());
    if (_qe.w < 0) { _qe.x = -_qe.x; _qe.y = -_qe.y; _qe.z = -_qe.z; _qe.w = -_qe.w; }
    const s = Math.sqrt(1 - Math.min(1, _qe.w * _qe.w));
    const ang = 2 * Math.acos(Math.min(1, _qe.w));
    _ve.set(_qe.x, _qe.y, _qe.z);
    if (s > 1e-6) _ve.multiplyScalar(ang / s); else _ve.set(0, 0, 0);
    this.w.addScaledVector(_ve, this.om * this.om * dt).addScaledVector(this.w, -2 * this.z * this.om * dt);
    const wl = this.w.length() * dt;
    if (wl > 1e-9) { _qd.setFromAxisAngle(_ve.copy(this.w).normalize(), wl); this.q.premultiply(_qd).normalize(); }
    this.err = ang;
  }
  calm(e = 2e-3) { return !this.tw && (this.err ?? 0) < e && this.w.length() < e * 10; }
}

// ---------------------------------------------------------------------------------------------- poses (model space)
// wrists hang by his sides (inside the porthole, under its rim); elbows back and out
const REST = {
  L: { wrist: V3(0.215, 0.93, 0.0), pole: V3(0.55, 1.05, -0.45), fingers: V3(0.05, -1, 0.12), palm: V3(-1, 0, 0.12), curl: 0.42 },
  R: { wrist: V3(-0.215, 0.93, 0.0), pole: V3(-0.55, 1.05, -0.45), fingers: V3(-0.05, -1, 0.12), palm: V3(1, 0, 0.12), curl: 0.42 },
};
// ---------------------------------------------------------------------------------------------- the gesturing arm
// His right arm (the one on your left) gestures, and it is posed joint by joint, the way an animator keys an arm (not
// dragged by its wrist): the upper arm swings from the shoulder, the forearm turns about the elbow, the hand about the
// wrist, the fingers last. Every channel is a spring on an eased tween and each joint starts a beat after the one above
// it, so every point of the arm travels on an arc, the hand trails the forearm and the fingers trail the hand.
// Poses are written as angles (degrees, in his chest's frame); the upper arm's and the forearm's directions travel
// between poses as vectors (along the arc between them, never through odd in-between angles):
//   ux    upper arm forward (0 hanging, 90 level in front)      uz  upper arm out to his side
//   fp    forearm pitch (0 hanging, 90 pointing at you, 180 up)  ft  forearm tilt across (+ = its top out to his side)
//   fy    forearm yaw (+ = out to his side)
//   roll  the palm about the forearm (0 = toward his body; 90 = toward you when the forearm is up)
//   wx    wrist extension (+ = the back of the hand toward the forearm)     wd  wrist deviation (+ = toward the thumb)
//   curl  fingers (0 straight .. 1 curled)   spread  (degrees)   thumb  (0 out .. 1 in)   index  (1 = straight)
// The porthole crops his body to the disc and lets his head, forearms and hands out only above its centre line: so in
// every pose the forearm crosses that line inside the circle (the elbow stays in front of his chest).
const HCH = ['roll', 'wx', 'wd', 'curl', 'spread', 'thumb', 'index'];          // the hand's channels (single springs)
// the wave: hand up beside his face, palm to you, the elbow low in front of his chest
const G_WAVE = { ux: 53, uz: -40, fp: 172, ft: 19, fy: 0, roll: 86, wx: 4, wd: 0, curl: -0.18, spread: 16, thumb: -0.6, index: 0 };
// on the way up the hand is loose (palm in, fingers soft) and only opens to you as it arrives
const G_UP = { ux: 40, uz: -8, fp: 118, ft: 4, fy: 0, roll: 30, wx: -14, wd: 0, curl: 0.42, spread: 0, thumb: 0.5, index: 0 };
// 'here you go': the panel opens to your left; his arm goes straight out from the shoulder toward it, at shoulder
// height and a little toward you, the elbow all but straight, the hand open and palm up
const G_SHOW = { ux: 37, uz: 103, fp: 106, ft: 0, fy: 50, roll: -33, wx: -3, wd: 0, curl: -0.04, spread: 11, thumb: -0.4, index: 0 };
// on the way out (and back in) the hand comes up first, beside his face, the elbow forward at shoulder height; from
// there the arm sweeps out level through the rim and unfolds (the way a hand goes up, then out: 'ta-da')
const G_SHOW_IN = { ux: 75, uz: -30, fp: 168, ft: 12, fy: 0, roll: 20, wx: 0, wd: 0, curl: 0.2, spread: 2, thumb: 0.15, index: 0 };

export async function createMascot({ canvas, reduced = false, onFirstFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pm.dispose();

  const cam = new THREE.PerspectiveCamera(20, 1, 1.5, 9);
  cam.position.set(0, CAM_Y, CAM_DIST);

  // the page's light: one soft window from the upper left, warm; a cool rim from behind on his right (your left is
  // the page), so his hair and shoulder lift off the teal
  const key = new THREE.DirectionalLight(0xfff0de, 2.55);
  key.position.set(-1.5, 2.9, 2.3); key.target.position.set(0, 1.4, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.65, bottom: -0.55, near: 1.5, far: 6 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01; key.shadow.radius = 6; key.shadow.blurSamples = 12;
  key.shadow.intensity = 0.5;           // (a hand by his face shades it, it never blots it out)
  const hemi = new THREE.HemisphereLight(0xf7f1e6, 0x5a4a3e, 1.05);
  const rim = new THREE.DirectionalLight(0xdff3ef, 1.7);
  rim.position.set(1.7, 2.3, -1.5); rim.target.position.set(0, 1.4, 0);
  scene.add(key, key.target, hemi, rim, rim.target);

  // ------------------------------------------------------------------ him
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tl = new THREE.TextureLoader();
  const tex = (n, srgb) => tl.loadAsync(new URL(n, BASE).href).then((t) => {
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t;
  });
  const [gltf, map, normalMap, aoMap] = await Promise.all([
    loader.loadAsync(new URL('man.glb', BASE).href), tex('man-color.webp', true), tex('man-normal.webp'), tex('man-ao.webp'),
  ]);
  let mesh = null;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  const holder = new THREE.Group();
  holder.add(gltf.scene);
  scene.add(holder);

  // which parts may break out of the frame: his head and neck, forearms and hands above the rim's centre line (aFree);
  // and, while he holds the panel out to you, his whole right arm from the shoulder (aArm, see the crop below)
  {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const weight = (re) => {
      const on = mesh.skeleton.bones.map((b) => re.test(b.name) && !/^mixamorigHips/.test(b.name));
      const out = new Float32Array(si.count);
      for (let i = 0; i < si.count; i++) {
        let f = 0;
        for (let k = 0; k < 4; k++) if (on[si.getComponent(i, k)]) f += sw.getComponent(i, k);
        out[i] = f;
      }
      return out;
    };
    g.setAttribute('aFree', new THREE.BufferAttribute(weight(/Neck|Head|ForeArm|Hand/), 1));
    g.setAttribute('aArm', new THREE.BufferAttribute(weight(/RightArm|RightForeArm|RightHand/), 1));
  }

  // the crop, in screen space: inside the disc's inner circle, or above its centre line for the free parts. And while
  // his arm is out (the offer, uArmOut 1), his right arm wherever it has come out in front of the porthole: in front
  // of the wall's plane at shoulder height (so the arm comes straight out of the porthole from the shoulder, never cut
  // at the rim), and only far in front of it lower down (so a hand passing in front of his chest on its way down never
  // shows under the porthole)
  const crop = { uHole: { value: new THREE.Vector3(0, 0, 1) }, uCut: { value: 0 }, uCropOn: { value: 1 }, uArmOut: { value: 0 },
    uWall: { value: new THREE.Vector4(0.04, 0.6, HOLE_Y - 0.15, HOLE_Y - 0.04) } };
  const withCrop = (mat, freeExpr, anchor = '#include <dithering_fragment>', apply = 'gl_FragColor *= a;') => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, crop);
      if (freeExpr === 'vFree') {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aFree;\nattribute float aArm;\nvarying float vFree;\nvarying float vArm;\nvarying vec2 vW;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFree = aFree; vArm = aArm;')
          .replace('#include <project_vertex>', 'vW = (modelMatrix * vec4(transformed, 1.0)).yz;\n#include <project_vertex>');
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec3 uHole;\nuniform float uCut;\nuniform float uCropOn;\nuniform float uArmOut;\nuniform vec4 uWall;\n${freeExpr === 'vFree' ? 'varying float vFree;\nvarying float vArm;\nvarying vec2 vW;' : ''}`)
        .replace(anchor, `${anchor}
          if (uCropOn > 0.5) {
            float inC = clamp(uHole.z - length(gl_FragCoord.xy - uHole.xy) + 0.5, 0.0, 1.0);
            float up = clamp(gl_FragCoord.y - uCut + 0.5, 0.0, 1.0) * step(0.5, ${freeExpr});
            float a = max(inC, up);
            ${freeExpr === 'vFree' ? 'if (uArmOut > 0.5) { float zw = mix(uWall.y, uWall.x, smoothstep(uWall.z, uWall.w, vW.x)); a = max(a, step(0.5, vArm) * clamp((vW.y - zw) / 0.02, 0.0, 1.0)); }' : ''}
            if (a <= 0.0) discard;
            ${apply}
          }`);
    };
    mat.customProgramCacheKey = () => 'crop-' + freeExpr;
    return mat;
  };

  mesh.material = withCrop(new THREE.MeshStandardMaterial({
    map, normalMap, aoMap, aoMapIntensity: 0.9, roughness: 0.72, metalness: 0, envMapIntensity: 1,
  }), 'vFree');
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // his shadow on the teal behind him (inside the porthole only)
  const shadowMat = withCrop(new THREE.ShadowMaterial({ color: 0x3d2a1c, opacity: 0.26, depthWrite: false }), '0.0', '#include <fog_fragment>', 'gl_FragColor.a *= a;');
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), shadowMat);
  back.position.set(0, HOLE_Y, -0.32); back.receiveShadow = true;
  scene.add(back);

  const rig = new Rig(holder, mesh);

  // ------------------------------------------------------------------ the motion state
  const S = {
    rise: new Spring(RISE_HIDDEN, 2.1, 0.5),     // the whole of him up and down (metres)
    fwd: new Spring(-0.04, 2.4, 0.55),            // leaning out of the porthole (metres at the chest)
    sway: new Spring(0, 1.2, 0.6),                // his weight from side to side (metres)
    bow: new Spring(0, 2.6, 0.55),                // spine bow (degrees, + forward)
    side: new Spring(0, 1.8, 0.55),               // spine lean to his right (degrees)
    yaw: new Spring(-25, 2.6, 0.62),              // the look, relative to his chest (degrees, + = to his left)
    pitch: new Spring(8, 2.6, 0.62),              // (degrees, + = down)
    tilt: new Spring(0, 2.0, 0.45),               // head tipped (degrees, + = top to his right)
    shrug: new Spring(0, 4.5, 0.4),               // both shoulders up (degrees)
    shL: new Spring(0, 3, 0.6), shR: new Spring(0, 3, 0.6),
  };
  const ARM = {};
  const HQ = (s, P) => rig.handQ(s, P.fingers, P.palm, new THREE.Quaternion());
  for (const s of ['L', 'R']) {
    ARM[s] = {
      wrist: new Spring3(REST[s].wrist, 2.6, 0.72),
      pole: new Spring3(REST[s].pole, 2.0, 0.8),
      hand: new QSpring(HQ(s, REST[s]), 3.0, 0.62),
      curl: new Spring(REST[s].curl, 3.5, 0.6),
      spread: new Spring(0, 3.5, 0.6),
      index: new Spring(0, 4, 0.7),               // 1 = the index finger straight (pointing)
    };
  }
  const snapArm = (s, P) => {
    const A = ARM[s];
    A.wrist.snap(P.wrist); A.pole.snap(P.pole); A.hand.snap(HQ(s, P)); A.curl.snap(P.curl); A.spread.snap(0); A.index.snap(0);
  };

  // ------------------------------------------------------------------ the gesturing arm (his right: see HCH above)
  // directions in his chest's frame (sg: his left is +X, so 'out' for his right arm is -X)
  const GS = -1;
  const _gu = V3(), _gf = V3(), _gE = V3(), _gW = V3(), _gS = V3(), _gp = V3(), _gn = V3(), _ga = V3();
  const _gq = new THREE.Quaternion(), _gq2 = new THREE.Quaternion(), _gI = new THREE.Quaternion();
  const upperDir = (ux, uz, out) => {
    const a = ux * D2R, z = GS * uz * D2R;             // down, swung forward, then out (about the Z axis)
    const y0 = -Math.cos(a), z0 = Math.sin(a);
    return out.set(-y0 * Math.sin(z), y0 * Math.cos(z), z0);
  };
  const foreDir = (fp, ft, fy, out) => {
    const p = fp * D2R, f = -GS * ft * D2R, w = GS * fy * D2R;
    const y0 = -Math.cos(p), z0 = Math.sin(p);
    const x1 = -y0 * Math.sin(f), y1 = y0 * Math.cos(f);  // tilted across (about Z)
    return out.set(x1 * Math.cos(w) + z0 * Math.sin(w), y1, -x1 * Math.sin(w) + z0 * Math.cos(w));  // yawed (about Y)
  };
  const Z_AXIS = V3(0, 0, 1);
  const rotAbout = (v, axis, deg) => v.applyQuaternion(_gq2.setFromAxisAngle(axis, deg * D2R));
  // the hand from the forearm: palm toward his body, rolled about the forearm, bent at the wrist
  const handDirs = (f, roll, wx, wd, fingers, palm) => {
    palm.set(-GS, 0, 0);
    palm.addScaledVector(f, -palm.dot(f)).normalize();
    rotAbout(palm, f, GS * roll);
    fingers.copy(f);
    _ga.crossVectors(f, palm).normalize();            // across the back of the wrist
    rotAbout(fingers, _ga, -wx); rotAbout(palm, _ga, -wx);
    _gn.copy(palm);
    rotAbout(fingers, _gn, GS * wd);
  };
  const G = { U: new Spring3(V3(0, -1, 0), 2.6, 0.74), F: new Spring3(V3(0, -1, 0), 3.0, 0.68) };
  const GSPR = { roll: [3.4, 0.66], wx: [3.6, 0.6], wd: [3.6, 0.6], curl: [4.2, 0.62], spread: [4.2, 0.62], thumb: [4.2, 0.62], index: [5, 0.7] };
  for (const c of HCH) G[c] = new Spring(0, ...GSPR[c]);
  const uOf = (P) => upperDir(P.ux, P.uz, V3()), fOf = (P) => foreDir(P.fp, P.ft, P.fy, V3());
  // rest: what the old wrist rest gives (the arm hanging, palm to his thigh)
  const G_REST = (() => {
    rig.reset(); holder.updateMatrixWorld(true);
    const E = rig.ik('R', REST.R.wrist, REST.R.pole).clone();
    const Sm = rig.arm.R.S0, Wm = REST.R.wrist;
    const u = V3().subVectors(E, Sm).normalize(), f = V3().subVectors(Wm, E).normalize();
    const ux = Math.asin(u.z) / D2R, uz = Math.atan2(u.x, -u.y) / D2R * GS;
    const fp = Math.asin(f.z) / D2R, ft = Math.atan2(f.x, -f.y) / D2R * -GS;
    return { ux, uz, fp, ft, fy: 0, roll: 0, wx: -4, wd: 0, curl: REST.R.curl, spread: 0, thumb: REST.R.curl, index: 0 };
  })();
  const chestRest = (() => { rig.reset(); holder.updateMatrixWorld(true); return rig.b.Spine2.getWorldQuaternion(new THREE.Quaternion()).invert(); })();
  const gSnap = (P) => { G.U.snap(uOf(P)); G.F.snap(fOf(P)); for (const c of HCH) if (P[c] !== undefined) G[c].snap(P[c]); };
  gSnap(G_REST);
  // to a pose: the upper arm first, the forearm a beat later, the hand later still, the fingers last
  // (delays and durations per joint group, as fractions of dur: upper arm, forearm, hand, fingers)
  function gTo(P, dur, { ease = EASE.io, delays = [0, 0.07, 0.15, 0.24], durs = [1, 0.97, 0.92, 0.85] } = {}) {
    G.U.tween(uOf(P), dur * durs[0], ease, dur * delays[0]);
    G.F.tween(fOf(P), dur * durs[1], ease, dur * delays[1]);
    for (const c of HCH) {
      if (P[c] === undefined) continue;
      const grp = (c === 'roll' || c[0] === 'w') ? 2 : 3;
      G[c].tween(P[c], dur * durs[grp], ease, dur * delays[grp]);
    }
  }
  let gw = null;          // the wave on top: { t0, dur, hz, amp }
  function gArm() {
    // the chest's turn since rest (three quarters of it: a hanging arm also keeps to gravity)
    rig.b.Spine2.getWorldQuaternion(_gq).multiply(chestRest);
    _gq.slerp(_gI, 0.25);
    let wd = G.wd.x, curl = G.curl.x, spread = G.spread.x;
    _gu.copy(G.U.out).normalize(); _gf.copy(G.F.out).normalize();
    if (gw) {
      const u = (T - gw.t0) / gw.dur;
      if (u >= 1) gw = null;
      else {
        // the forearm rocks about the elbow; the hand trails it a little and whips through (overlap), the fingers
        // a touch after that; all inside an envelope that eases in and out
        const env = smooth(u / 0.16) * (1 - smooth((u - 0.7) / 0.3));
        const ph = TAU * gw.hz * (T - gw.t0);
        const fo = gw.amp * Math.sin(ph) * env;
        const hd = gw.amp * 1.25 * Math.sin(ph - 0.75) * env;
        rotAbout(_gf, Z_AXIS, -GS * fo); wd += fo - hd; rotAbout(_gu, Z_AXIS, GS * -0.12 * fo);
        curl += 0.04 * Math.sin(ph - 1.5) * env;
        spread += 4 * env;
      }
    }
    const S0 = rig.b.RightArm.getWorldPosition(_gS);
    const k = holder.matrixWorld.getMaxScaleOnAxis();
    _gu.applyQuaternion(_gq); _gf.applyQuaternion(_gq);
    _gE.copy(S0).addScaledVector(_gu, rig.arm.R.L1 * k);
    armOut = armWant && (armOut || _gE.y > HOLE_Y - 0.06);
    _gW.copy(_gE).addScaledVector(_gf, rig.arm.R.L2 * k);
    rig.ikWorld('R', _gW, _gE);
    const fingers = V3(), palm = V3();
    handDirs(_gf, G.roll.x, G.wx.x, wd, fingers, palm);
    rig.handTo('R', rig.handQ('R', fingers, palm));
    rig.twist('R', 0.9);
    rig.fingers('R', curl, spread, G.thumb.x);
    if (G.index.x > 0.01) {
      const kk = G.index.x;
      rig.rot('RightHandIndex1', -curl * 22 * kk);
      rig.rot('RightHandIndex2', -curl * 42 * kk * 0.95);
      rig.rot('RightHandIndex3', -curl * 24 * kk * 0.9);
    }
  }

  // the look: a point in model space (null = you, the camera)
  const look = { at: null, w: 1 };
  const you = () => V3(0.0, CAM_Y + 0.05, CAM_DIST);           // (the camera: he looks into the lens)
  let pointerAt = null, pointerT = -1e9;

  // ------------------------------------------------------------------ the clock, a cue list
  let T = 0;                      // seconds since start (the motion clock)
  let state = 'hidden';
  let cues = [];                  // [time, fn]
  const at = (dt, fn) => cues.push([T + dt, fn]);
  const clearCues = () => { cues = []; };
  let armCues = [];               // the arm's own steps (a raise or a lowering in two parts): never cleared by the page
  const atA = (dt, fn) => armCues.push([T + dt, fn]);
  let blinkAt = [], nextBlink = 2.5, nextGlance = 6;
  const blink = (delay = 0, depth = 1) => blinkAt.push({ t: T + delay, depth });
  let hovered = false, focused = false, opened = false, panelAt = null;

  const lookYou = () => { look.at = null; };
  const lookAt = (p) => { look.at = p.clone(); };

  // the screen <-> his world: CSS px in the canvas, at the hole's plane
  const L = { w: 100, h: 100, cx: 50, cy: 50, r: 30, dpr: 1, pxpm: 140 };
  const screenToWorld = (x, y, depth = 0.6) => V3((x - L.cx) / L.pxpm, HOLE_Y + (L.cy - y) / L.pxpm, depth);

  // ------------------------------------------------------------------ choreography
  function enter() {
    if (state !== 'hidden' && state !== 'idle-still') return;
    clearCues();
    state = 'enter';
    if (reduced) { settleStill(); return; }
    S.rise.snap(RISE_HIDDEN).set(2.3, 0.68); S.fwd.snap(-0.03); S.bow.snap(3); S.tilt.snap(0);
    for (const s of ['L', 'R']) snapArm(s, REST[s]);
    gSnap(G_REST); gw = null; gUp = false; armOut = armWant = false; armCues = [];
    // he comes up out of the porthole looking down at the page to your left (curious, not at you yet)
    const page = screenToWorld(L.cx - L.pxpm * 2.4, L.cy - L.pxpm * 0.15, 1.6);
    lookAt(page); S.yaw.snap(toLook(page).yaw); S.pitch.snap(toLook(page).pitch);
    S.rise.tween(0.0, 0.62, EASE.io);                                    // up (the spring carries him a little past the top)
    S.bow.tween(-2, 0.4);
    at(0.62, () => { S.rise.set(1.8, 0.62); });
    at(0.55, () => { S.fwd.set(2.2, 0.6).tween(0.05, 0.45, EASE.io); S.bow.tween(4, 0.5); });
    // ...and finds you: the head comes round (a blink on the turn), a tilt
    at(1.05, () => { blink(0.03); lookYou(); S.tilt.tween(5, 0.4); });
    // the wave: the shoulder dips first (anticipation), the hand swings up beside his face, opening to you as it
    // arrives, and waves from the elbow
    at(1.36, () => { S.shR.tween(-2.5, 0.12); });
    at(1.42, () => { S.shR.tween(3, 0.36); S.side.tween(-4, 0.5); raise(G_WAVE, 0.5); });
    at(1.86, () => { gw = { t0: T, dur: 1.4, hz: 2.1, amp: 9 }; S.shrug.tween(1, 0.3); });
    at(2.5, () => { S.tilt.tween(-2, 0.5); });
    // down again, the hand going soft on the way, and a nod
    at(3.2, () => { lower(); S.shR.tween(0, 0.45); S.shrug.tween(0, 0.4); S.side.tween(0, 0.6); S.tilt.tween(3, 0.5); });
    at(3.3, () => nod(7));
    at(3.9, () => { state = 'idle'; S.rise.set(1.6, 0.7); S.fwd.set(1.6, 0.7); nextGlance = T + 3.5; });
    wake();
  }

  // up into a gesture: one move, joint after joint; the hand rides up loose, palm in (never a half-open hand facing
  // you), and turns and opens only in the last stretch, as it arrives
  let gUp = false, gFrom = null;
  // (the offer: while it is out, his arm shows outside the porthole where it has come out in front of it: see crop)
  let armOut = false, armWant = false;      // (wanted by the choreography; out once his elbow is up at his shoulder)
  function raise(P, dur) {
    gUp = true; gFrom = P; armCues = [];
    if (P === G_SHOW) {
      // up in front of his chest, then out level at shoulder height: the elbow swings out (uz while the upper arm
      // still points ahead, where it barely moves it), the upper arm sweeps out, the forearm unfolds, the hand opens
      // (only while it is up at shoulder height does it break out of the porthole: armOut)
      gTo(G_SHOW_IN, 0.3, { ease: EASE.io, delays: [0, 0.05, 0.2, 0.25], durs: [1, 0.95, 0.8, 0.75] });
      atA(0.3, () => {
        armWant = true;
        gTo(G_SHOW, dur, { ease: EASE.io, delays: [0, 0.03, 0.16, 0.24], durs: [1, 0.97, 0.72, 0.66] });
      });
      return;
    }
    gTo(P, dur, { ease: EASE.io, delays: [0, 0.12, 0.46, 0.5], durs: [0.72, 0.88, 0.54, 0.5] });
  }

  // down: the palm turns in and the fingers soften first (so it never drops as a half-closed hand facing you), the
  // forearm falls about the elbow a beat later, the upper arm settles last; the hand hangs from the wrist again on
  // the way down. From the offer it first sweeps back in, level, to the front of his chest.
  function lower(dur = 0.62, from = gFrom) {
    if (!gUp) return;
    gUp = false; gw = null; armCues = [];
    if (from === G_SHOW) {
      // the way it came: back in level to beside his face, then down in front of his chest
      gTo(G_SHOW_IN, 0.32, { ease: EASE.io, delays: [0, 0.03, 0.02, 0.02], durs: [1, 0.97, 0.75, 0.7] });
      atA(0.33, () => { armWant = armOut = false; drop(dur); });
      return;
    }
    drop(dur);
  }
  function drop(dur) {
    const E = EASE.io, rest = (c, d, delay = 0) => G[c].tween(G_REST[c], d, E, delay);
    G.F.tween(fOf(G_REST), dur * 0.88, E, dur * 0.1); G.U.tween(uOf(G_REST), dur * 0.9, E, dur * 0.12);
    G.roll.tween(G_REST.roll, dur * 0.36, E); G.wd.tween(0, dur * 0.36, E); G.wx.tween(-14, dur * 0.4, E);
    G.curl.tween(0.3, dur * 0.36, E); G.thumb.tween(0.3, dur * 0.36, E); G.spread.tween(0, dur * 0.3, E); G.index.tween(0, dur * 0.3, E);
    atA(dur * 0.45, () => { rest('wx', dur * 0.6); rest('curl', dur * 0.6); rest('thumb', dur * 0.6); });
  }

  function settleStill() {
    S.rise.snap(0); S.fwd.snap(0.05); S.bow.snap(4); S.yaw.snap(0); S.pitch.snap(0); S.tilt.snap(4); S.side.snap(0);
    for (const s of ['L', 'R']) snapArm(s, REST[s]);
    gSnap(G_REST); gw = null; gUp = false; armOut = armWant = false; armCues = [];
    state = 'idle-still';
    frame(0);
  }

  let nodT = -1, nodDeg = 0;
  function nod(deg = 6) { nodT = T; nodDeg = deg; }

  function hover(on) {
    if (on === hovered) return;
    hovered = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    perk();
  }
  function focus(on) {
    if (on === focused) return;
    focused = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    perk();
  }
  // hover / focus: he perks up (a quick take in the shoulders), leans out a touch more, tips his head
  function perk() {
    const up = (hovered || focused) && !opened;
    if (up) {
      lookYou(); look.pointer = false;
      S.shrug.v += 50; blink(0.03);
      S.rise.set(2.6, 0.5).tween(0.04, 0.16, EASE.out); S.fwd.set(2.6, 0.55).tween(0.08, 0.2, EASE.out); S.tilt.tween(-8, 0.25);
    } else if (!opened) {
      S.rise.set(1.8, 0.65).tween(0, 0.35); S.fwd.set(1.8, 0.65).tween(0.05, 0.4); S.tilt.tween(3, 0.4);
    }
    wake();
  }

  // the panel opens (at: its middle, CSS px in this canvas): he looks up at it and offers it to you with an open hand,
  // palm up ('here you go'); closes: back to you
  function open(on, where) {
    opened = on;
    panelAt = where ? screenToWorld(where.x, where.y, 1.2) : null;
    if (reduced || state === 'hidden' || state === 'enter') return;
    clearCues(); gw = null;
    if (on) {
      S.rise.set(2.6, 0.55).tween(-0.02, 0.1, EASE.out);       // anticipation: a small dip
      at(0.1, () => { S.rise.tween(0.035, 0.28); S.fwd.tween(0.08, 0.3); if (panelAt) lookAt(panelAt); blink(0.0); S.tilt.tween(-4, 0.3); });
      at(0.14, () => { raise(G_SHOW, 0.5); S.shR.tween(7, 0.45); S.side.tween(-3, 0.5); });
      // the offer: the hand opens out a little further toward the panel and settles
      at(0.95, () => gTo({ ...G_SHOW, uz: G_SHOW.uz + 4, spread: G_SHOW.spread + 3, curl: G_SHOW.curl - 0.04 }, 0.55, { ease: EASE.sine, delays: [0, 0.04, 0.1, 0.14], durs: [1, 0.96, 0.9, 0.86] }));
      at(1.65, () => { lower(0.6); S.shR.tween(0, 0.45); S.side.tween(0, 0.5); lookYou(); S.tilt.tween(5, 0.4); });
      at(2.05, () => nod(5));
      at(2.3, () => { if (opened && panelAt) lookAt(panelAt); S.rise.set(1.6, 0.7).tween(0.012, 0.6); S.fwd.set(1.6, 0.7).tween(0.06, 0.6); });
      nextGlance = T + 4.5;
    } else {
      lower(0.5); S.shR.tween(0, 0.3); S.side.tween(0, 0.4);
      S.rise.set(2.2, 0.55).tween(0, 0.3); S.fwd.set(2.0, 0.6).tween(0.05, 0.35);
      lookYou(); blink(0.05); S.tilt.tween(3, 0.4);
      at(0.25, () => nod(6));
      nextGlance = T + 4;
    }
    wake();
  }

  // small reactions the page asks for: a nod (an answer opened, a reply came), a look at the panel (the chat opened)
  function react(kind) {
    if (reduced || state !== 'idle') return;
    if (kind === 'nod') { nod(5); if (Math.random() < 0.5) blink(0.05); }
    else if (kind === 'look-panel' && panelAt) {
      lookAt(panelAt); blink(0.02); S.tilt.tween(-4, 0.3);
      at(1.4, () => { if (state === 'idle') { lookYou(); S.tilt.tween(3, 0.4); } });
      nextGlance = T + 4.5;
    }
    wake();
  }

  function pointer(x, y) {
    pointerAt = screenToWorld(x, y, 0.9);
    pointerT = T;
    // only near him does he follow the cursor (and then the loop runs); far away he glances at it now and then
    const d = Math.hypot(x - L.cx, y - L.cy) / L.pxpm;
    if (d < 2.6 || hovered) wake();
  }

  // ------------------------------------------------------------------ one frame
  const toLook = (p) => {
    // a model-space point -> yaw / pitch from his neck, in his own (model) frame
    const d = V3().subVectors(p, rig.pos('Neck'));
    return { yaw: Math.atan2(d.x, d.z) / D2R, pitch: -Math.atan2(d.y, Math.hypot(d.x, d.z)) / D2R };
  };

  function behave(dt) {
    // cues
    if (armCues.length) {
      const due = armCues.filter((c) => c[0] <= T);
      if (due.length) { armCues = armCues.filter((c) => c[0] > T); due.sort((a, b) => a[0] - b[0]).forEach((c) => c[1]()); }
    }
    if (cues.length) {
      const due = cues.filter((c) => c[0] <= T);
      if (due.length) { cues = cues.filter((c) => c[0] > T); due.sort((a, b) => a[0] - b[0]).forEach((c) => c[1]()); }
    }
    const idle = state === 'idle';
    // blinks: every 2.2-5.5 s, now and then a double
    if (T >= nextBlink && state !== 'hidden') {
      blink(0);
      if (Math.random() < 0.16) blink(0.32);
      nextBlink = T + 2.2 + Math.random() * 3.3;
    }
    // where he looks
    const dP = pointerAt ? Math.hypot(pointerAt.x, pointerAt.y - HOLE_Y - 0.15) : 99;
    const near = pointerAt && T - pointerT < 2.5 && dP > 0.45 && dP < 2.6 && !hovered && !focused;
    if (idle) {
      if (near && !opened) { look.at = pointerAt.clone(); look.pointer = true; }
      else if (look.pointer) { look.pointer = false; lookYou(); }
      if (T >= nextGlance && !hovered) {
        // a glance: at the cursor if it moved lately, at the panel if it is open, or out at the page, then back
        let g;
        if (opened && panelAt) g = Math.random() < 0.55 ? null : panelAt;
        else if (pointerAt && T - pointerT < 6) g = pointerAt;
        else g = screenToWorld(L.cx - L.pxpm * (0.7 + Math.random() * 1.1), L.cy - L.pxpm * (0.2 + Math.random() * 0.7), 1.5);
        if (g) { lookAt(g); look.pointer = false; if (Math.random() < 0.6) blink(0.04); }
        else lookYou();
        const hold = 1.1 + Math.random() * 1.3;
        at(hold, () => { if (state === 'idle' && !hovered) { opened && panelAt && Math.random() < 0.5 ? lookAt(panelAt) : lookYou(); } });
        nextGlance = T + hold + 3.5 + Math.random() * 5;
      }
    }
    const target = look.at ?? you();
    const lk = toLook(target);
    // within what a neck does easily (16 Nov, the film: "how uncanny and long his neck is when his head turns"):
    // never more than 10 degrees up, 48 to a side, and the chest takes a share of a big turn
    S.yaw.to(clamp(lk.yaw, -48, 48));
    S.pitch.to(clamp(lk.pitch, -10, 24));
  }

  function pose(dt) {
    // the body's springs; the root's acceleration pushes the head and the hands (they lag, then swing past)
    const riseAcc = S.rise.acc || 0;
    for (const k in S) S[k].step(dt, k === 'pitch' ? riseAcc * 9 : k === 'shrug' ? -riseAcc * 4 : 0);
    for (const s of ['L', 'R']) {
      const A = ARM[s];
      const push = V3(0, -riseAcc * 0.22, 0);
      A.wrist.step(dt, push); A.pole.step(dt); A.hand.step(dt);
      A.curl.step(dt); A.spread.step(dt); A.index.step(dt);
    }
    G.U.step(dt); G.F.step(dt);
    for (const c of HCH) G[c].step(dt);
    crop.uArmOut.value = armOut ? 1 : 0;

    // breathing (film: man_life.breathe) and drift (man_life.drift), on the motion clock
    const still = reduced;
    const ph = (T / 3.6) % 1;
    const br = still ? 0 : (ph < 0.4 ? smooth(ph / 0.4) : 1 - smooth((ph - 0.4) / 0.6));
    const s1 = still ? 0 : Math.sin(TAU * (T / 6.7 + 0.13)) + 0.45 * Math.sin(TAU * (T / 3.1 + 0.71));
    const s2 = still ? 0 : Math.sin(TAU * (T / 5.3 + 0.37)) + 0.35 * Math.sin(TAU * (T / 2.3 + 0.21));
    const s3 = still ? 0 : Math.sin(TAU * (T / 4.7 + 0.59));

    // the root: up out of the porthole, a little sway
    holder.position.set(S.sway.x + 0.006 * s2, S.rise.x, S.fwd.x * 0.35);
    holder.rotation.set(0, 0, 0);

    rig.reset();
    // spine: the bow and the lean out of the porthole come from the waist up
    const lean = S.fwd.x * 120;                          // (m -> degrees of bow: 0.05 m ~ 6 deg)
    rig.rot('Spine', S.bow.x * 0.5 + lean * 0.45, 0.35 * s2, 0.7 * s1 + S.side.x * 0.5);
    rig.rot('Spine1', S.bow.x * 0.3 + lean * 0.35 - 0.45 * 1.3 * br, S.yaw.x * 0.09, S.side.x * 0.3);
    rig.rot('Spine2', S.bow.x * 0.2 + lean * 0.2 - 0.55 * 1.3 * br, S.yaw.x * 0.15, S.side.x * 0.2);
    rig.rot('LeftShoulder', 2.0 * br + S.shrug.x + S.shL.x);
    rig.rot('RightShoulder', 2.0 * br + S.shrug.x + S.shR.x);

    // the head: the look shared between the neck and the head (the film's look: half on the neck), the lean
    // taken back out so his face stays level, a nod, the tilt
    let nodA = 0;
    if (nodT >= 0) {
      const u = (T - nodT);
      nodA = u < 0.14 ? nodDeg * smooth(u / 0.14) : u < 0.62 ? nodDeg * (1 - smooth((u - 0.14) / 0.48)) : 0;
      if (u > 0.7) nodT = -1;
    }
    const bowAll = S.bow.x + lean;                         // (the spine's whole bow: his eyes stay on what he looks at)
    const yaw = S.yaw.x * 0.76, pitch = S.pitch.x + nodA - 0.85 * bowAll;
    rig.rot('Neck', pitch * 0.4, yaw * 0.4, 0);
    rig.rot('Head', pitch * 0.6, yaw * 0.6, S.tilt.x + 1.2 * s3);

    // arms: his left hangs on its wrist spring; his right is the gesturing arm
    {
      const A = ARM.L;
      rig.ik('L', A.wrist.out, A.pole.out);
      rig.handTo('L', A.hand.q);
      rig.twist('L', 0.9);
      rig.fingers('L', A.curl.x, A.spread.x);
    }
    gArm();

    // blinks: shut in 0.07 s, held 0.04, open in 0.12 (man.Man.blink)
    let bl = 0;
    blinkAt = blinkAt.filter((b) => T - b.t < 0.3);
    for (const b of blinkAt) {
      const u = T - b.t;
      let v = 0;
      if (u >= 0 && u < 0.07) v = (u / 0.07) ** 2;
      else if (u >= 0.07 && u < 0.11) v = 1;
      else if (u >= 0.11 && u < 0.23) v = 1 - (1 - (1 - (u - 0.11) / 0.12) ** 2);
      bl = Math.max(bl, v * b.depth);
    }
    rig.blink(bl);
  }

  // ------------------------------------------------------------------ render + loop
  let raf = 0, last = 0, running = false, paused = false, calmAcc = 0, firstFrame = true;
  let visible = true;
  const busy = () => {
    // (a cue waiting more than a moment, like the end of a glance, is not motion: the calm loop still fires it)
    if (state === 'enter' || cues.some((c) => c[0] - T < 0.12) || armCues.length || gw || nodT >= 0 || blinkAt.length) return true;
    if (!G.U.calm(2e-4) || !G.F.calm(2e-4)) return true;
    for (const c of HCH) if (!G[c].calm(0.02)) return true;
    if (!S.rise.calm(2e-4) || !S.fwd.calm(2e-4) || !S.yaw.calm(0.05) || !S.pitch.calm(0.05) || !S.tilt.calm(0.05) || !S.shrug.calm(0.05)) return true;
    if (!ARM.L.wrist.calm(2e-4) || !ARM.L.hand.calm()) return true;
    return false;
  };
  function frame(dt) {
    // fixed 240 Hz steps for the springs
    let left = Math.min(dt, 0.1);
    const h = 1 / 240;
    if (left <= 1e-6) { behave(0); pose(0); }               // (a still frame: the pose as it is now)
    else if (!reduced) {
      while (left > 1e-6) {
        const st = Math.min(h, left);
        T += st; left -= st;
        behave(st);
        pose(st);
      }
    } else {
      T += left; behave(left); pose(1e-6);
    }
    renderer.render(scene, cam);
    if (firstFrame) { firstFrame = false; onFirstFrame?.(); }
  }
  function tick(now) {
    raf = 0;
    if (!running) return;
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const fast = busy();
    if (fast) { calmAcc = 0; frame(dt); }
    else {
      // a calm idle: his breath at 30 fps
      calmAcc += dt;
      if (calmAcc >= 1 / 30 - 1e-3) { frame(calmAcc); calmAcc = 0; }
    }
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (reduced || paused || !visible || running) return;
    running = true; last = 0;
    raf = requestAnimationFrame(tick);
  }
  function sleep() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; visible && state !== 'hidden' ? wake() : sleep(); });

  // reduced motion: a still; a slow blink every few seconds, drawn as single frames
  let stillTimer = 0;
  function stillBlinks() {
    if (!reduced) return;
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => {
      if (!document.hidden && !paused) {
        const t0 = performance.now();
        const step = () => {
          const u = (performance.now() - t0) / 1000;
          rig.blink(u < 0.12 ? u / 0.12 : u < 0.18 ? 1 : Math.max(0, 1 - (u - 0.18) / 0.2));
          renderer.render(scene, cam);
          if (u < 0.4) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
      stillBlinks();
    }, 4000 + Math.random() * 4000);
  }

  // ------------------------------------------------------------------ layout
  function layout({ w, h, cx, cy, r }) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    Object.assign(L, { w, h, cx, cy, r, dpr, pxpm: r / HOLE_R });
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    // a long lens: the full frame is centred on the camera; a view offset puts the hole's centre at (cx, cy)
    const fullW = w * 6, fullH = h * 6;
    const dist = CAM_DIST;                                  // (the hole's plane is at z 0)
    cam.fov = 2 * Math.atan(fullH / L.pxpm / 2 / dist) / D2R;
    cam.aspect = fullW / fullH;
    const X = fullW / 2, Yf = fullH / 2 - (HOLE_Y - CAM_Y) * L.pxpm;
    cam.setViewOffset(fullW, fullH, X - cx, Yf - cy, w, h);
    cam.updateProjectionMatrix();
    crop.uHole.value.set(cx * dpr, (h - cy) * dpr, r * dpr);
    crop.uCut.value = (h - cy) * dpr;
    if (!running) frame(0);
  }

  // ------------------------------------------------------------------ first state: hidden under the rim
  S.rise.snap(RISE_HIDDEN);
  frame(0);
  stillBlinks();

  return {
    enter, hover, focus, open, pointer, layout, react,
    pause(on) { paused = on; on ? sleep() : (state !== 'hidden' && wake()); },
    get state() { return state; },
    // tests: run the motion clock forward by dt seconds in steps (deterministic frames for contact sheets)
    advance(dt, step = 1 / 60) { sleep(); for (let t = 0; t < dt - 1e-9; t += step) frame(step); },
    render: () => renderer.render(scene, cam),
    get busy() { return busy(); },
    _: { THREE, rig, scene, cam, renderer, S, ARM, holder, mesh, key, hemi, rim, back, crop, L, G, gSnap, gTo, G_REST, G_WAVE, G_SHOW, startWave: (o) => { gw = { t0: T, dur: 1.4, hz: 2.1, amp: 12, ...o }; }, raise, lower },
    dispose() { sleep(); renderer.dispose(); },
  };
}
