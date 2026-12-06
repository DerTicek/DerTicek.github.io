// VIBEZ · Paper Studio · Cities: the globe at the end of the strip (Worldwide), drawn live (js/cities3d.js loads it)
//
// The world in the film's clay: a teal lacquer sea, the land in ivory clay pressed up out of it (Natural Earth's
// coasts, tools/cities3d/globe_maps.py), turning on its tilted axis inside a brass meridian (the stand, the meridian and
// the board are baked like the cities). Its light is the film's: Cycles baked it on a sphere exactly where the globe
// stands, as a function of which way the surface faces, so it stays right whichever way the globe turns (the meridian's
// shadow and the stand's shade included). London, Dubai and Istanbul are live: teal targets that send out a slow ping,
// joined by a dashed route; the places still to come are soft rings pressed into the clay, waiting.
//
// It builds itself as it arrives: a plain clay ball swells into the meridian spinning, the land presses up and the sea
// floods teal in a wave from London, the three cities' targets and the soft rings come with the wave, the route draws.
// Then it lives: a slow turn back and forth, the rings breathing, the route's dashes flowing. A drag turns it (with
// inertia, then it comes home to the three cities); the pin hops round the route (js/cities3d.js), or to a city tapped.

import * as THREE from '../../assets/vendor/three.module.min.js';

const D2R = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const spring = (t, z = 0.42, w = 13) => {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
};
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const COL = { ivory: '#F2EEE6', paper: '#F7F3EB', shade: '#E6E0D4', stone: '#CFC6B6', teal: '#007981', brass: '#C9A772', deep: '#0B4F55' };

// a direction on the globe, in its own frame (three.js axes: y the north pole, x 0E 0N, -z 90E)
export function dirLL(lat, lon) {
  const la = lat * D2R, lo = lon * D2R;
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
}

// ------------------------------------------------------------------------------------------------ shaders
const COMMON = /* glsl */`
  #define PI 3.14159265
  uniform sampler2D uProbe; uniform float uPMax; uniform vec3 uToLight; uniform float uTime;
  vec3 s2l(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  vec2 equi(vec3 d) { return vec2(atan(-d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5); }
  // the film's light where the globe stands, by the way a surface faces (baked by Cycles)
  vec3 probe(vec3 n) { vec3 c = textureLod(uProbe, equi(n), 0.0).rgb; return c * c * uPMax; }
  vec3 envc(vec3 R) {
    vec3 bone = vec3(0.60, 0.56, 0.50);
    vec3 e = mix(bone * 0.42, bone * 1.05, smoothstep(-0.35, 0.75, R.y));
    float w = max(dot(R, uToLight), 0.0);
    return e + vec3(2.1, 2.05, 1.95) * pow(w, 12.0) + vec3(0.3) * pow(w, 3.0);
  }
  float spr(float t) { if (t <= 0.0) return 0.0; float z = 0.45, w = 11.0, wd = w * sqrt(1.0 - z * z);
    return 1.0 - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)); }`;

const SPHERE_VERT = /* glsl */`
  uniform sampler2D uMap; uniform float uR; uniform float uRelief; uniform float uPressT; uniform float uPressK; uniform vec3 uPressO;
  varying vec3 vDir; varying vec3 vW; varying float vPress;
  #define PI 3.14159265
  vec2 equi(vec3 d) { return vec2(atan(-d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5); }
  float spr(float t) { if (t <= 0.0) return 0.0; float z = 0.45, w = 11.0, wd = w * sqrt(1.0 - z * z);
    return 1.0 - exp(-z * w * t) * (cos(wd * t) + (z * w / wd) * sin(wd * t)); }
  void main() {
    vec3 d = normalize(position);
    float pr = spr(uPressT - acos(clamp(dot(d, uPressO), -1.0, 1.0)) * uPressK);
    float h = textureLod(uMap, equi(d), 0.0).g;
    vec3 p = d * (uR + uRelief * h * max(pr, 0.0));
    vPress = pr; vDir = d;
    vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const sphereFrag = (nMarks) => /* glsl */`
  ${COMMON}
  uniform sampler2D uMap; uniform vec2 uTexel; uniform float uR; uniform float uRelief;
  uniform float uPressT; uniform float uPressK; uniform vec3 uPressO;
  uniform vec3 uCity[3]; uniform float uCityPop[3]; uniform float uCityHi[3];
  uniform vec3 uMark[${nMarks}];
  uniform vec4 uPinA; uniform vec3 uPinB; uniform vec2 uPinR;
  uniform vec4 uRip; uniform mat3 uRot;
  varying vec3 vDir; varying vec3 vW; varying float vPress;
  void main() {
    vec3 d = normalize(vDir);
    vec2 uv = equi(d);
    vec3 m = textureLod(uMap, uv, 0.0).rgb;                  // land, relief, nearness to a coast
    float pr = max(vPress, 0.0);
    // the relief's slope, as the surface's normal
    float s = uRelief * pr;
    float hE = textureLod(uMap, uv + vec2(uTexel.x, 0.0), 0.0).g, hW = textureLod(uMap, uv - vec2(uTexel.x, 0.0), 0.0).g;
    float hN = textureLod(uMap, uv + vec2(0.0, uTexel.y), 0.0).g, hS = textureLod(uMap, uv - vec2(0.0, uTexel.y), 0.0).g;
    float cl = max(length(d.xz), 0.06);
    vec3 east = vec3(d.z, 0.0, -d.x) / cl, north = cross(d, east);
    float dLon = (hE - hW) / (2.0 * uTexel.x * 2.0 * PI), dLat = (hN - hS) / (2.0 * uTexel.y * PI);
    vec3 nL = normalize(d - (s / uR) * (dLat * north + dLon / cl * east));
    vec3 N = normalize(uRot * nL);                            // the globe's turn (the fragment stage has no model matrix)
    // colour: the sea (lighter on the shelf), the land; before the wave a plain clay ball
    float land = m.r, near = m.b;
    float formed = smoothstep(0.0, 0.85, min(pr, 1.0));
    vec3 ivory = s2l(vec3(0.949, 0.933, 0.902));
    vec3 sea = mix(s2l(vec3(0.165, 0.549, 0.573)), s2l(vec3(0.31, 0.651, 0.667)), smoothstep(0.03, 0.32, near) * (1.0 - land));
    vec3 alb = mix(ivory * 0.985, mix(sea, ivory, land), formed);
    float isSea = (1.0 - land) * formed;
    float ao = 1.0 - 0.3 * smoothstep(0.45, 0.95, near) * isSea;
    // the places still to come: soft rings pressed into the clay, that come with the wave and breathe
    float mk = 0.0;
    for (int i = 0; i < ${nMarks}; i++) {
      float c = dot(d, uMark[i]);
      if (c > 0.9994) {
        float pop = spr(uPressT - acos(clamp(dot(uMark[i], uPressO), -1.0, 1.0)) * uPressK - 0.3);
        float a = sqrt(max(0.0, 2.0 - 2.0 * c)) * uR / max(pop, 0.05);
        float ring = smoothstep(0.024, 0.028, a) * (1.0 - smoothstep(0.035, 0.039, a)) + (1.0 - smoothstep(0.0075, 0.011, a));
        float breathe = 0.72 + 0.28 * sin(uTime * 1.15 - float(i) * 0.83);
        mk = max(mk, ring * step(0.02, pop) * breathe);
      }
    }
    alb = mix(alb, s2l(vec3(0.812, 0.776, 0.714)) * 0.78, mk * 0.9);
    ao *= 1.0 - 0.1 * mk;
    // the three live cities: teal targets (a dot in a ring) that ping now and then; the one under the pointer swells
    float lit = 0.0;
    for (int i = 0; i < 3; i++) {
      float c = dot(d, uCity[i]);
      if (c > 0.985 && uCityPop[i] > 0.02) {
        float a0 = sqrt(max(0.0, 2.0 - 2.0 * c)) * uR;
        float a = a0 / (uCityPop[i] * (1.0 + 0.18 * uCityHi[i]));
        float target = (1.0 - smoothstep(0.029, 0.034, a)) + smoothstep(0.089, 0.094, a) * (1.0 - smoothstep(0.104, 0.109, a));
        float ph = fract((uTime + float(i) * 0.9) / 2.8), rp = 0.1 + ph * 0.24;
        float ping = exp(-pow((a0 - rp) / 0.012, 2.0)) * pow(1.0 - ph, 2.0) * 0.55 * step(0.98, uCityPop[i]);
        lit = max(lit, max(target, ping));
      }
    }
    alb = mix(alb, s2l(vec3(0.0, 0.475, 0.506)), lit);
    isSea *= 1.0 - lit;
    // light: the probe, the pin's soft shadow (its head and its V, along the light) and its touch
    vec3 E = probe(N);
    float sh = 1.0;
    if (uPinA.w > 0.001) {
      for (int k = 0; k < 3; k++) {
        float t = float(k) * 0.42;
        vec3 C = mix(uPinA.xyz, uPinB, t);
        float r = mix(uPinR.x, uPinR.y, t / 0.84);
        vec3 v = C - vW; float tt = dot(v, uToLight);
        if (tt > 0.0) { float dd = length(v - tt * uToLight); sh = min(sh, mix(1.0, smoothstep(r * 0.4, r * 1.45 + tt * 0.07, dd), 0.48 * uPinA.w)); }
      }
      vec3 q = vW - uPinB; sh *= 1.0 - 0.42 * uPinA.w * exp(-dot(q, q) / 0.0035);
    }
    vec3 V = normalize(cameraPosition - vW);
    float NdV = clamp(dot(N, V), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - NdV, 5.0);
    vec3 R = reflect(-V, N);
    float hl = max(dot(R, uToLight), 0.0);
    float litK = clamp(dot(E, vec3(0.3, 0.59, 0.11)) / (uPMax * 0.5), 0.0, 1.0);
    vec3 col = alb * E * ao * sh * mix(1.0, 0.8, isSea);
    // the sea is lacquer (the cities' water: the studio mirrored in it), the land satin clay
    col += isSea * (envc(R) * (F * 1.05 + smoothstep(0.25, 0.95, R.y) * 0.15) * mix(0.55, 1.0, sh) + vec3(pow(hl, 70.0) * 1.3 + pow(hl, 12.0) * 0.07) * litK * sh);
    col += (1.0 - isSea) * envc(R) * F * 0.1;
    // the pin's ripple where it lands, running out over the curve of the world
    if (uRip.w < 1.1) {
      float e = 1.0 - pow(1.0 - clamp(uRip.w / 1.1, 0.0, 1.0), 3.0);
      float dist = acos(clamp(dot(d, uRip.xyz), -1.0, 1.0)) * uR;
      float rr = 0.07 + e * 0.62;
      float ring = exp(-pow((dist - rr) / 0.05, 2.0)) + exp(-pow((dist - rr * 0.7) / 0.08, 2.0)) * 0.35;
      vec3 rc = mix(s2l(vec3(0.0, 0.475, 0.506)) * E, col * 1.3 + 0.04, isSea);
      col = mix(col, rc, clamp(ring * 0.34 * (1.0 - e), 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// the route: teal lacquer in the probe's light
const ROUTE_VERT = /* glsl */`
  attribute float aArc;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vArc;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vArc = aArc;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const ROUTE_FRAG = /* glsl */`
  ${COMMON}
  uniform vec3 uDraw; uniform vec3 uLen; uniform float uFlow;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vArc;
  void main() {
    int k = int(vArc + 0.5);
    float draw = k == 0 ? uDraw.x : k == 1 ? uDraw.y : uDraw.z;
    float L = k == 0 ? uLen.x : k == 1 ? uLen.y : uLen.z;
    float s = vUv.x * L;
    if (vUv.x > draw || s < 0.13 || s > L - 0.13) discard;           // drawn so far; clear of the cities' rings
    if (fract((s - uTime * uFlow) / 0.085) > 0.6) discard;          // dashes, flowing on slowly
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 col = s2l(vec3(0.0, 0.475, 0.506)) * probe(N);
    vec3 V = normalize(cameraPosition - vW); vec3 R = reflect(-V, N);
    col += envc(R) * (0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0)) * 0.3;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// ------------------------------------------------------------------------------------------------ geometry
function cubeSphere(N) {
  const pos = [], idx = [];
  const signs = [1, -1];
  let base = 0;
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const sg of signs) {
      for (let j = 0; j <= N; j++) {
        for (let i = 0; i <= N; i++) {
          const u = Math.tan((i / N * 2 - 1) * Math.PI / 4), v = Math.tan((j / N * 2 - 1) * Math.PI / 4);
          const p = [0, 0, 0]; p[a] = sg; p[b] = u * sg; p[c] = v;
          const l = Math.hypot(...p); pos.push(p[0] / l, p[1] / l, p[2] / l);
        }
      }
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const q = base + j * (N + 1) + i;
          idx.push(q, q + 1, q + N + 2, q, q + N + 2, q + N + 1);
        }
      }
      base += (N + 1) * (N + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function merge(parts) {
  const names = Object.keys(parts[0].attributes);
  const total = parts.reduce((s, p) => s + p.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const a of names) {
    const sz = parts[0].attributes[a].itemSize;
    const arr = new Float32Array(total * sz);
    let o = 0;
    for (const p of parts) { arr.set(p.attributes[a].array, o); o += p.attributes[a].array.length; }
    out.setAttribute(a, new THREE.BufferAttribute(arr, sz));
  }
  if (parts[0].index) {
    const idx = []; let base = 0;
    for (const p of parts) { for (const i of p.index.array) idx.push(i + base); base += p.attributes.position.count; }
    out.setIndex(idx);
  }
  return out;
}

// ================================================================================================= the globe
export async function createGlobe({ d, small, IMG, loadTex, shared }) {
  const g = d.globe;
  const R = g.R, RELIEF = g.relief;
  const [map, probeTex] = await Promise.all([
    loadTex(IMG + (small ? g.maps.small : g.maps.file)),
    loadTex(IMG + (small ? g.probe.small : g.probe.file))]);
  for (const t of [map, probeTex]) {
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 1;
  }
  const W = small ? 1024 : 2048;
  const qTilt = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
    g.Q[0][0], g.Q[0][1], g.Q[0][2], 0, g.Q[1][0], g.Q[1][1], g.Q[1][2], 0, g.Q[2][0], g.Q[2][1], g.Q[2][2], 0, 0, 0, 0, 1));
  const Yax = new THREE.Vector3(0, 1, 0);

  const root = new THREE.Group(); root.position.set(...g.c);
  const spin = new THREE.Group(); root.add(spin);

  // the cities, the marks, the route (in the globe's own frame)
  const cityDir = g.cities.map(([, la, lo]) => dirLL(la, lo));
  const cityBase = cityDir.map((v, i) => v.clone().multiplyScalar(R + RELIEF * (g.city_h?.[i] ?? 0.8)));
  const london = cityDir[0];
  const PRESS_K = 0.55;
  const pressDelay = cityDir.map((v) => Math.acos(clamp(v.dot(london), -1, 1)) * PRESS_K);

  const U = {
    uProbe: { value: probeTex }, uPMax: { value: g.probe.max }, uToLight: shared.uToLight, uTime: shared.uTime,
    uMap: { value: map }, uTexel: { value: new THREE.Vector2(1 / W, 2 / W) }, uR: { value: R }, uRelief: { value: RELIEF },
    uPressT: { value: -9 }, uPressK: { value: PRESS_K }, uPressO: { value: london.clone() },
    uCity: { value: cityDir }, uCityPop: { value: [0, 0, 0] }, uCityHi: { value: [0, 0, 0] },
    uMark: { value: g.marks.map(([la, lo]) => dirLL(la, lo)) },
    uPinA: { value: new THREE.Vector4(0, 0, 0, 0) }, uPinB: { value: new THREE.Vector3() }, uPinR: { value: new THREE.Vector2(0.3, 0.05) },
    uRip: { value: new THREE.Vector4(0, 1, 0, 9) },
    uDraw: { value: new THREE.Vector3() }, uLen: { value: new THREE.Vector3(1, 1, 1) }, uFlow: { value: 0.045 },
    uRot: { value: new THREE.Matrix3() },
  };
  const sphereGeo = cubeSphere(small ? 48 : 64);
  sphereGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R + RELIEF + 0.05);
  const sphere = new THREE.Mesh(sphereGeo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SPHERE_VERT, fragmentShader: sphereFrag(g.marks.length) }));
  spin.add(sphere);

  // the route: the same curves as the still (city_next.arc_points): a quadratic on the sphere through a point bowed off
  // the great circle's middle, lifted off the surface at its middle
  const arcs = (g.arcs || []).map(([i, j, H, bow]) => ({ i, j, H, bow }));
  const baseR = R + RELIEF * 0.9;
  function curveDir(a, b, bow, t, out) {
    const nb = tmpA.copy(a).cross(b).normalize();
    const m = tmpB.copy(a).add(b).normalize().addScaledVector(nb, bow).normalize();
    return out.set(0, 0, 0).addScaledVector(a, (1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t).normalize();
  }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
  function arcPoint(k, t, out) {
    const a = arcs[k];
    curveDir(cityDir[a.i], cityDir[a.j], a.bow, t, out);
    return out.multiplyScalar(baseR * (1 + (a.H / R) * Math.sin(Math.PI * t)));
  }
  const routeParts = arcs.map((a, k) => {
    const pts = [];
    for (let s = 0; s <= 80; s++) pts.push(arcPoint(k, s / 80, new THREE.Vector3()));
    const curve = new THREE.CatmullRomCurve3(pts);
    U.uLen.value.setComponent(k, curve.getLength());
    const geo = new THREE.TubeGeometry(curve, 160, small ? 0.012 : 0.0105, 6, false);
    const n = geo.attributes.position.count;
    geo.setAttribute('aArc', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1));
    return geo;
  });
  const route = new THREE.Mesh(merge(routeParts), new THREE.ShaderMaterial({ uniforms: U, vertexShader: ROUTE_VERT, fragmentShader: ROUTE_FRAG }));
  route.frustumCulled = false;
  spin.add(route);

  // ---------------------------------------------------------------------------------------------- motion
  const st = { phi: 0, drag: 0, v: 0, grabbed: false, idle: 0, lift: [0, 0, 0], hover: -1, built: false, t: -1, inflate: 0, last: 0 };
  const SPIN_IN = Math.PI * 2 * 1.15, T_SPIN = 2.9;           // a flick: fast at first, at rest on the cities at T_SPIN
  // t: seconds since the globe's turn in the build (or a big number once it stands); L: life (0 -> 1)
  function pose(t, now, L) {
    const dt = st.last ? Math.min(0.05, now - st.last) : 0.016; st.last = now;
    st.t = t;
    // it swells out of nothing into the meridian, a clay ball
    const inf = t > 30 ? 1 : spring(t, 0.5, 9);
    st.inflate = inf;
    spin.scale.setScalar(Math.max(0.001, inf));
    // spinning in (a flick that slows to the three cities), then a slow turn back and forth, and the hand's turn
    const flick = t > 30 ? 0 : -SPIN_IN * Math.pow(1 - clamp(t / T_SPIN), 3);
    const rock = 0.16 * Math.sin((now * 2 * Math.PI) / 26) * L;
    if (!st.grabbed) {
      st.drag += st.v * dt;
      st.v *= Math.exp(-dt * 3.2);
      st.idle += dt;
      if (Math.abs(st.v) < 0.08 && st.idle > 1.4) {            // home again, the short way round
        st.drag -= Math.PI * 2 * Math.round(st.drag / (Math.PI * 2));
        st.drag += (0 - st.drag) * Math.min(1, dt * 2.2);
      }
    }
    st.phi = g.home + flick + rock + st.drag;
    spin.quaternion.copy(qTilt).multiply(tmpQ.setFromAxisAngle(Yax, st.phi));
    U.uRot.value.setFromMatrix4(tmpM.makeRotationFromQuaternion(spin.quaternion));
    // the land presses up in a wave from London, the cities rise as it reaches them, the route draws itself
    const pt = t > 30 ? 99 : t - 0.45;
    U.uPressT.value = pt;
    for (let i = 0; i < 3; i++) {
      const pop = pt > 90 ? 1 : spring(pt - pressDelay[i] - 0.15, 0.45, 12);
      U.uCityPop.value[i] = pop;
      st.lift[i] += ((st.hover === i ? 1 : 0) - st.lift[i]) * Math.min(1, dt * 9);
      U.uCityHi.value[i] = st.lift[i];
    }
    for (let k = 0; k < arcs.length; k++) U.uDraw.value.setComponent(k, t > 30 ? 1 : easeOut(clamp((t - 1.75 - 0.4 * k) / 0.7)));
    st.built = t >= T_SPIN;
    return smooth(clamp(t / 0.5));                                  // its shadow's weight
  }
  const tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();

  // where a city stands, in the world (and the surface's normal there); home: where it will stand once the globe rests
  const qHome = qTilt.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Yax, g.home));
  function cityWorld(i, out, nrm, home = false) {
    root.updateMatrixWorld(true);
    if (home) {
      out.copy(cityBase[i]).applyQuaternion(qHome).add(root.getWorldPosition(tmpA));
      if (nrm) nrm.copy(cityDir[i]).applyQuaternion(qHome);
      return out;
    }
    out.copy(cityBase[i]).applyMatrix4(spin.matrixWorld);
    if (nrm) nrm.copy(cityDir[i]).applyQuaternion(spin.quaternion).normalize();
    return out;
  }
  // a point along the route from city i to city j (u 0 -> 1), in the world, and the normal under it
  function routeWorld(i, j, u, out, nrm) {
    root.updateMatrixWorld(true);
    let k = arcs.findIndex((a) => a.i === i && a.j === j), t = u;
    if (k < 0) { k = arcs.findIndex((a) => a.i === j && a.j === i); t = 1 - u; }
    if (k < 0) { out.copy(cityBase[i]).lerp(cityBase[j], u).normalize().multiplyScalar(baseR); }
    else arcPoint(k, t, out);
    if (nrm) nrm.copy(out).normalize().applyQuaternion(spin.quaternion);
    // from the route's height down to the cities' ground at its ends
    const end = Math.min(u, 1 - u) < 0.08 ? 1 - Math.min(u, 1 - u) / 0.08 : 0;
    const surf = tmpC.copy(cityBase[u < 0.5 ? i : j]).length();
    if (end > 0) out.setLength(out.length() * (1 - end) + surf * end);
    return out.applyMatrix4(spin.matrixWorld);
  }
  // the pointer: a ray (world) onto the globe; the city under it (within its ring), or -1
  const ray = new THREE.Ray(), sph = new THREE.Sphere(), hitP = new THREE.Vector3(), inv = new THREE.Quaternion();
  const tmpS = new THREE.Vector3(), ws = () => root.getWorldScale(tmpS).x;          // the globe's size in the world (a phone's is larger)
  function hit(raycaster) {
    root.updateMatrixWorld(true);
    sph.set(root.getWorldPosition(tmpA), R * Math.max(st.inflate, 0.01) * ws());
    ray.copy(raycaster.ray);
    if (!ray.intersectSphere(sph, hitP)) return { hit: false, city: -1 };
    const local = hitP.sub(sph.center).normalize().applyQuaternion(inv.copy(spin.quaternion).invert());
    let city = -1, best = 0.16 / R;
    cityDir.forEach((c, i) => { const a = Math.acos(clamp(c.dot(local), -1, 1)); if (a < best) { best = a; city = i; } });
    return { hit: true, city };
  }
  function ripple(i, now) { U.uRip.value.set(cityDir[i].x, cityDir[i].y, cityDir[i].z, 0); st.ripT0 = now; }
  function tick(now) { if (st.ripT0 != null) U.uRip.value.w = now - st.ripT0; }

  return {
    root, spin, R, st, pose, tick, cityWorld, routeWorld, hit, ripple,
    textures: [map, probeTex], uniforms: U, cities: g.cities.map((c) => c[0]),
    get built() { return st.built; },
    center: (out) => { root.updateMatrixWorld(true); return root.getWorldPosition(out); },
    grab() { st.grabbed = true; st.v = 0; st.idle = 0; },
    turn(dPx, k) { st.drag += (dPx * k) / (R * ws()); st.idle = 0; },
    release(vPx, k) { st.grabbed = false; st.v = clamp((vPx * k) / (R * ws()), -6, 6); st.idle = 0; },
    hover(i) { st.hover = i; },
    setPinShadow(head, tip, rHead, rTip, w) { U.uPinA.value.set(head.x, head.y, head.z, w); U.uPinB.value.copy(tip); U.uPinR.value.set(rHead, rTip); },
    box: () => new THREE.Box3(new THREE.Vector3(...g.c).subScalar(R + 0.15), new THREE.Vector3(...g.c).addScalar(R + 0.15)),
  };
}
