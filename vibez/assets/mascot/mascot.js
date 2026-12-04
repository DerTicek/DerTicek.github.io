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
  tween(t, dur, ease = EASE.io) { this.tw = { a: this.t, b: t, u: 0, dur: Math.max(dur, 1e-3), ease }; return this; }
  snap(v) { this.x = this.t = v; this.v = 0; this.tw = null; return this; }
  step(dt, push = 0) {
    if (this.tw) {
      const w = this.tw;
      w.u = Math.min(1, w.u + dt / w.dur);
      this.t = w.a + (w.b - w.a) * w.ease(w.u);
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
  tween(v, dur, ease) { this.c.forEach((s, i) => s.tween(v.getComponent(i), dur, ease)); return this; }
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
// his right hand (the one on your left) up by his jaw, palm to you: the wave. Below the rim's centre line he is
// cropped by the circle, above it his head and hands break out: so the forearm rises INSIDE the circle and crosses the
// centre line within it (x > -0.17 m there), and only the hand comes out past the rim.
const WAVE = { wrist: V3(-0.14, 1.46, 0.26), pole: V3(-0.24, 0.85, 0.6), fingers: V3(-0.4, 1, 0.1), palm: V3(0.05, 0.06, 1), curl: 0.06 };
// on the way down from a wave or a point the hand comes in and down in front of his chest (inside the circle), so
// no finger crosses the rim's centre line outside it
const LOWER = { wrist: V3(-0.08, 1.24, 0.22), pole: V3(-0.3, 0.8, 0.4), fingers: V3(0.15, 1, 0.25), palm: V3(0.35, -0.1, 1), curl: 0.3 };
// a point at the help panel (up and to your left): index out, the rest loosely in, the same safe forearm
const POINT = { wrist: V3(-0.11, 1.40, 0.24), pole: V3(-0.42, 0.82, 0.0), fingers: V3(-0.74, 0.58, 0.34), palm: V3(0.08, -0.5, 0.86), curl: 0.68 };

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

  // which parts may break out of the frame (above the rim's centre line): his head and neck, forearms and hands
  {
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const freeBone = mesh.skeleton.bones.map((b) => /Neck|Head|ForeArm|Hand/.test(b.name) && !/^mixamorigHips/.test(b.name));
    const free = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let f = 0;
      for (let k = 0; k < 4; k++) if (freeBone[si.getComponent(i, k)]) f += sw.getComponent(i, k);
      free[i] = f;
    }
    g.setAttribute('aFree', new THREE.BufferAttribute(free, 1));
  }

  // the crop, in screen space: inside the disc's inner circle, or above its centre line for the free parts
  const crop = { uHole: { value: new THREE.Vector3(0, 0, 1) }, uCut: { value: 0 }, uCropOn: { value: 1 } };
  const withCrop = (mat, freeExpr, anchor = '#include <dithering_fragment>', apply = 'gl_FragColor *= a;') => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, crop);
      if (freeExpr === 'vFree') {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aFree;\nvarying float vFree;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFree = aFree;');
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec3 uHole;\nuniform float uCut;\nuniform float uCropOn;\n${freeExpr === 'vFree' ? 'varying float vFree;' : ''}`)
        .replace(anchor, `${anchor}
          if (uCropOn > 0.5) {
            float inC = clamp(uHole.z - length(gl_FragCoord.xy - uHole.xy) + 0.5, 0.0, 1.0);
            float up = clamp(gl_FragCoord.y - uCut + 0.5, 0.0, 1.0) * step(0.5, ${freeExpr});
            float a = max(inC, up);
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
  let wave = null;                // { t0, dur, amp, hz }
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
    // he comes up out of the porthole looking down at the page to your left (curious, not at you yet)
    const page = screenToWorld(L.cx - L.pxpm * 2.4, L.cy - L.pxpm * 0.15, 1.6);
    lookAt(page); S.yaw.snap(toLook(page).yaw); S.pitch.snap(toLook(page).pitch);
    S.rise.tween(0.0, 0.62, EASE.io);                                    // up (the spring carries him a little past the top)
    S.bow.tween(-2, 0.4);
    at(0.62, () => { S.rise.set(1.8, 0.62); });
    at(0.55, () => { S.fwd.set(2.2, 0.6).tween(0.05, 0.45, EASE.io); S.bow.tween(4, 0.5); });
    // ...and finds you: the head comes round (a blink on the turn), a tilt
    at(1.05, () => { blink(0.03); lookYou(); S.tilt.tween(5, 0.4); });
    // the wave: the shoulder dips first (anticipation), the hand comes up by his jaw, palm to you, and waves
    at(1.38, () => { S.shR.tween(-3, 0.12); });
    at(1.44, () => { S.shR.tween(4, 0.3); S.side.tween(-5, 0.5); raise('R', WAVE, 0.36, { spread: 10 }); });
    at(1.8, () => { wave = { t0: T, dur: 1.25, hz: 2.3 }; S.shrug.tween(1.2, 0.3); });
    at(2.45, () => { S.tilt.tween(-2, 0.5); });
    // down again (in front of his chest first), and a nod
    at(3.05, () => { lower('R'); S.shR.tween(0, 0.4); S.shrug.tween(0, 0.4); S.side.tween(0, 0.6); S.tilt.tween(3, 0.5); });
    at(3.2, () => nod(7));
    at(3.75, () => { state = 'idle'; S.rise.set(1.6, 0.7); S.fwd.set(1.6, 0.7); nextGlance = T + 3.5; });
    wake();
  }

  // up into a gesture the same way: in front of his chest first (inside the circle), then out to the pose
  function raise(s, P, dur, extra = {}) {
    ARM[s].up = true;
    armTween(s, LOWER, 0.2, { spread: extra.spread });
    ARM[s].hand.tween(HQ(s, LOWER), 0.18);
    at(0.15, () => armTween(s, P, dur, extra));
  }

  function lower(s) {
    if (!ARM[s].up) return;
    ARM[s].up = false;
    armTween(s, LOWER, 0.26);
    ARM[s].hand.tween(HQ(s, LOWER), 0.16);
    at(0.2, () => armTween(s, REST[s], 0.42));
  }

  function armTween(s, P, dur, extra = {}) {
    const A = ARM[s];
    A.wrist.tween(P.wrist, dur); A.pole.tween(P.pole, dur); A.hand.tween(HQ(s, P), dur * 1.05);
    A.curl.tween(P.curl, dur * 0.8); A.spread.tween(extra.spread ?? 0, dur); A.index.tween(extra.index ?? 0, dur * 0.7);
  }

  function settleStill() {
    S.rise.snap(0); S.fwd.snap(0.05); S.bow.snap(4); S.yaw.snap(0); S.pitch.snap(0); S.tilt.snap(4); S.side.snap(0);
    for (const s of ['L', 'R']) snapArm(s, REST[s]);
    state = 'idle-still';
    frame(0);
  }

  let nodT = -1, nodDeg = 0;
  function nod(deg = 6) { nodT = T; nodDeg = deg; }

  function hover(on) {
    if (on === hovered) return;
    hovered = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    react();
  }
  function focus(on) {
    if (on === focused) return;
    focused = on;
    if (reduced || state === 'hidden' || state === 'enter') return;
    react();
  }
  // hover / focus: he perks up (a quick take in the shoulders), leans out a touch more, tips his head
  function react() {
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

  // the panel opens (at: its middle, CSS px in this canvas): he looks up at it and points the way; closes: back to you
  function open(on, where) {
    opened = on;
    panelAt = where ? screenToWorld(where.x, where.y, 1.2) : null;
    if (reduced || state === 'hidden' || state === 'enter') return;
    clearCues(); wave = null;
    if (on) {
      S.rise.set(2.6, 0.55).tween(-0.02, 0.1, EASE.out);       // anticipation: a small dip
      at(0.1, () => { S.rise.tween(0.035, 0.28); S.fwd.tween(0.08, 0.3); if (panelAt) lookAt(panelAt); blink(0.0); S.tilt.tween(-4, 0.3); });
      at(0.16, () => { raise('R', POINT, 0.34, { index: 1 }); S.shR.tween(3, 0.3); });
      at(1.25, () => { lower('R'); S.shR.tween(0, 0.4); lookYou(); S.tilt.tween(5, 0.4); });
      at(1.5, () => nod(5));
      at(2.3, () => { if (opened && panelAt) lookAt(panelAt); S.rise.set(1.6, 0.7).tween(0.012, 0.6); S.fwd.set(1.6, 0.7).tween(0.06, 0.6); });
      nextGlance = T + 4.5;
    } else {
      lower('R'); S.shR.tween(0, 0.3); S.side.tween(0, 0.4);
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

    // arms
    for (const s of ['L', 'R']) {
      const A = ARM[s];
      let wrist = A.wrist.out.clone(), hq = A.hand.q.clone();
      if (s === 'R' && wave) {
        // the wave: the forearm rocks about the elbow, the hand a beat behind it (overlap), in a fading envelope
        const u = (T - wave.t0) / wave.dur;
        if (u >= 1) wave = null;
        else {
          const env = smooth(u / 0.12) * (1 - smooth((u - 0.78) / 0.22));
          const ph1 = TAU * wave.hz * (T - wave.t0);
          wrist.x += (0.016 * Math.sin(ph1) - 0.006) * env;
          wrist.y += 0.006 * Math.cos(2 * ph1) * env;
          const a = 20 * D2R * Math.sin(ph1 - 0.75) * env;  // the hand lags the forearm
          hq.premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -a));
        }
      }
      rig.ik(s, wrist, A.pole.out);
      rig.handTo(s, hq);
      rig.twist(s, 0.9);
      rig.fingers(s, A.curl.x, A.spread.x);
      if (A.index.x > 0.01) {
        const n = s === 'L' ? 'Left' : 'Right';
        // straighten the index (undo most of its curl)
        const k = A.index.x;
        rig.rot(`${n}HandIndex1`, -A.curl.x * 22 * k);
        rig.rot(`${n}HandIndex2`, -A.curl.x * 42 * k * 0.95);
        rig.rot(`${n}HandIndex3`, -A.curl.x * 24 * k * 0.9);
      }
    }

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
    if (state === 'enter' || cues.some((c) => c[0] - T < 0.12) || wave || nodT >= 0 || blinkAt.length) return true;
    if (!S.rise.calm(2e-4) || !S.fwd.calm(2e-4) || !S.yaw.calm(0.05) || !S.pitch.calm(0.05) || !S.tilt.calm(0.05) || !S.shrug.calm(0.05)) return true;
    for (const s of ['L', 'R']) if (!ARM[s].wrist.calm(2e-4) || !ARM[s].hand.calm()) return true;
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
    _: { THREE, rig, scene, cam, renderer, S, ARM, holder, mesh, key, hemi, rim, back, crop, L },
    dispose() { sleep(); renderer.dispose(); },
  };
}
