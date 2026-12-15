// VIBEZ · Paper Studio · fx-particles (7 Dec 2026): the whole supply as one coin, split as published.
//
// token-tokenomics.html, "The allocations" (.tk-read), beside the table. The film's rose-gold VIBEZ coin (the token
// hero's coin: the storyboard kit's vcoin()) is drawn as its own grains: points sampled on the coin's real surface in
// Blender (its rim, the flat ring, the recessed field and the embossed pin; tools/fx_particles/sample_coin.py ->
// img/fx-particles/coin-a.bin, coin-b.bin), lit with the coin's rose-gold matcap (img/token/matcap-rosegold*, the pin
// with the "hi" one, as the film's material does), each grain a tiny bead. One coin stands for all 5,000,000,000
// tokens. As you scroll it splits as published:
//
//   1. the coin turns to face you and its lower 45% cracks into three wedges, 10%, 10% and 25% of the coin by angle
//      (a pie, in reading order left to right);
//   2. each wedge drops to the line below and opens round, grain by grain, into a coin of its own whose AREA is its
//      share of the whole coin's (so its grains stand as close as the whole coin's did): staking pool, liquidity and
//      reserve, rewards and airdrops;
//   3. the upper 55% is not split: its grains loosen, pale and drift as one faint cloud where the coin was, as big as a
//      55% coin would be. "To be published".
//
// Every grain of the coin ends up in exactly one part; the numbers and names are HTML (the slots' labels, and the
// table). The layout is CSS (css/fx-particles.css): the script reads where the coin, the three slots and the cloud
// stand. Big screens: the chart and the table hold still (sticky) while 75% of a screen of scroll splits the coin.
// Smaller ones: the coin splits as the figure comes up, and finishes by itself once the whole figure is in view.
//
// The pointer pushes the grains away (a spring field on a 12 px grid, sampled by every grain), and they spring back;
// a tap does the same on touch. Hovering a row of the table (or a part's label) dims the other parts. Grain count by
// device: 24,576 on big screens, 12,288 on phones and small or four-core machines, halved again if frames run long.
// Reduced motion: the settled chart, still (no flight, no drift, no push). No WebGL 2 or no script: the same slots
// show the film's coin picture and a dotted cloud. Test hooks: ?fxpq=0.4 holds the progress; window.__fxp.

import { PHONE } from './phone-gate.js';

const fig = document.querySelector('.fxp');
if (fig) init(fig);

function init(fig) {
  const Q = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = fig.querySelector('.fxp-stage');
  const cv = fig.querySelector('.fxp-cv');
  const wholeEl = fig.querySelector('.fxp-whole');
  const slots = [...fig.querySelectorAll('.fxp-slot')];              // staking, liquidity, rewards, tbp (the cloud)
  const KEYS = slots.map((s) => s.dataset.k);
  const track = fig.closest('.fxp-track'), body = fig.closest('.fxp-body');
  const table = document.querySelector('.tk-table');
  const SHARES = [0.10, 0.10, 0.25, 0.55];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  // the timeline, in the split's progress q (0 = the whole coin, 1 = the settled chart); the same numbers are in the shader
  const SPLIT = [0.03, 0.18];                                     // the lower 45% cracks into its three wedges
  const START = [0.27, 0.32, 0.37, 0.16], SPREAD = [0.12, 0.12, 0.14, 0.30], DUR = [0.28, 0.28, 0.30, 0.46];
  const END = START.map((s, g) => s + SPREAD[g] + DUR[g]);         // when the last grain of each part has landed
  const A0 = -171 * Math.PI / 180;                                 // the wedges start at the lower left and run anticlockwise

  const gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) return;                                                 // the picture fallback stays

  // ------------------------------------------------------------------------------------------------ the grains
  const DIR = new URL('../img/fx-particles/', import.meta.url).href;
  const big = !PHONE && Math.min(screen.width, screen.height) >= 700 && (navigator.hardwareConcurrency || 8) > 4;
  let N = +(Q.get('fxpn') || 0) || (big ? 24576 : 12288);
  const parse = (buf) => {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x3150_5a56) throw new Error('fx-particles: not a VZP1 file');   // 'VZP1'
    const n = dv.getUint32(4, true);
    return { n, pos: new Int16Array(buf, 8, 3 * n), nk: new Int8Array(buf, 8 + 6 * n, 4 * n) };
  };
  const files = N > 12288 ? ['coin-a.bin', 'coin-b.bin'] : ['coin-a.bin'];
  const loading = Promise.all(files.map((f) => fetch(DIR + f).then((r) => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).then(parse)));

  // a seeded random, so the cloud and the flights are the same on every visit
  const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  let data = null;            // { n, pos: Float32Array 3n, nrm: Float32Array 3n, mark: Uint8Array n }
  function gather(parts) {
    const n = parts.reduce((a, p) => a + p.n, 0);
    const pos = new Float32Array(3 * n), nrm = new Float32Array(3 * n), mark = new Uint8Array(n);
    let o = 0;
    for (const p of parts) {
      for (let i = 0; i < p.n; i++, o++) {
        for (let k = 0; k < 3; k++) { pos[3 * o + k] = p.pos[3 * i + k] / 30000; nrm[3 * o + k] = p.nk[4 * i + k] / 127; }
        mark[o] = p.nk[4 * i + 3];
      }
    }
    return { n, pos, nrm, mark };
  }

  // Which grain goes where. Sources: the first n grains (an even sample of the coin), sorted round the coin from the
  // lower left; the first 10% of them are the staking pool's wedge, and so on. Targets: for each published part, n x
  // share other grains' places on the coin (an even sample of its form), so the part is a whole coin at the same
  // grain; for the cloud, places in a loose disc. Within a part, sources and targets are paired in order round the
  // circle, in bins of ~40 by radius, so a wedge opens round like a fan and its rim becomes the new coin's rim.
  function build(n) {
    const { pos, nrm, mark } = data;
    const r = rng(77);
    const ang = (x, y, a0) => { let a = (Math.atan2(y, x) - a0) / TAU; return a - Math.floor(a); };
    const idx = Array.from({ length: n }, (_, i) => i);
    const u = new Float32Array(n);
    for (let i = 0; i < n; i++) u[i] = ang(pos[3 * i], pos[3 * i + 1], A0);
    idx.sort((a, b) => u[a] - u[b]);
    const counts = [Math.round(n * 0.1), Math.round(n * 0.1), Math.round(n * 0.25)];
    counts.push(n - counts[0] - counts[1] - counts[2]);
    const out = {
      src: new Float32Array(3 * n), srcN: new Float32Array(3 * n), dst: new Float32Array(3 * n), dstN: new Float32Array(3 * n),
      info: new Float32Array(4 * n), n,
    };
    // The three new coins' places: an EVEN share of the coin's grains each (a random share would clump and leave holes,
    // and the new coins would look porous beside the whole one). The grains are walked along a Hilbert curve over the
    // coin's face and dealt out to the parts by error diffusion (10, 10, 25, and 55 to none), so each part's share is
    // spread as evenly over the coin as the grains themselves are.
    const H = 1024, hil = (x, y) => {
      let d = 0;
      for (let sz = H >> 1; sz > 0; sz >>= 1) {
        const rx = (x & sz) > 0 ? 1 : 0, ry = (y & sz) > 0 ? 1 : 0;
        d += sz * sz * ((3 * rx) ^ ry);
        if (ry === 0) { if (rx === 1) { x = H - 1 - x; y = H - 1 - y; } const t = x; x = y; y = t; }
      }
      return d;
    };
    const hk = new Float64Array(n);
    for (let i = 0; i < n; i++) hk[i] = hil(Math.min(H - 1, Math.max(0, Math.round((pos[3 * i] + 1.05) / 2.1 * (H - 1)))), Math.min(H - 1, Math.max(0, Math.round((pos[3 * i + 1] + 1.05) / 2.1 * (H - 1)))));
    const walk = Array.from({ length: n }, (_, i) => i).sort((a, b) => hk[a] - hk[b]);
    const acc = [0, 0, 0, 0], deal = [[], [], [], []];
    for (const i of walk) {
      let best = 0;
      for (let k = 0; k < 4; k++) { acc[k] += SHARES[k]; if (acc[k] > acc[best]) best = k; }
      acc[best] -= 1; deal[best].push(i);
    }
    for (let g = 0; g < 3; g++) {                                          // exact counts (the deal is off by a grain or two)
      while (deal[g].length > counts[g]) deal[3].push(deal[g].pop());
      while (deal[g].length < counts[g]) deal[g].push(deal[3].pop());
    }
    let s0 = 0, cum = 0, w = 0;
    for (let g = 0; g < 4; g++) {
      const c = counts[g];
      const srcs = idx.slice(s0, s0 + c);                                  // already in order round the wedge
      const aStart = A0 + cum * TAU;
      let tg;
      if (g < 3) {
        tg = deal[g];
        const ut = new Float32Array(n);
        tg.forEach((j) => { ut[j] = ang(pos[3 * j], pos[3 * j + 1], aStart); });
        tg.sort((a, b) => ut[a] - ut[b]);
      }
      // the cloud: a loose disc of radius 1 (the cloud slot's radius), a little deeper than a coin
      const cloud = g === 3 ? Array.from({ length: c }, (_, k) => {
        const th = aStart + TAU * (k + r()) / c;
        const rho = Math.min(1.4, 0.44 * Math.sqrt(-2 * Math.log(1 - r() * 0.9995)));
        const nz = 0.35 + 0.65 * r(), na = r() * TAU, nr = Math.sqrt(1 - nz * nz);
        return { x: Math.cos(th) * rho, y: Math.sin(th) * rho, z: (r() - 0.5) * 0.3, nx: Math.cos(na) * nr, ny: Math.sin(na) * nr, nz, rho };
      }) : null;
      const B = 40, bins = Math.max(1, Math.round(c / B));
      for (let b = 0; b < bins; b++) {
        const a = Math.floor(b * c / bins), e = Math.floor((b + 1) * c / bins);
        const sb = srcs.slice(a, e).sort((p, q) => Math.hypot(pos[3 * p], pos[3 * p + 1]) - Math.hypot(pos[3 * q], pos[3 * q + 1]));
        const tb = g < 3
          ? tg.slice(a, e).sort((p, q) => Math.hypot(pos[3 * p], pos[3 * p + 1]) - Math.hypot(pos[3 * q], pos[3 * q + 1]))
          : cloud.slice(a, e).sort((p, q) => p.rho - q.rho);
        for (let k = 0; k < sb.length; k++, w++) {
          const i = sb[k];
          for (let m = 0; m < 3; m++) { out.src[3 * w + m] = pos[3 * i + m]; out.srcN[3 * w + m] = nrm[3 * i + m]; }
          let dm = 0;
          if (g < 3) {
            const j = tb[k];
            for (let m = 0; m < 3; m++) { out.dst[3 * w + m] = pos[3 * j + m]; out.dstN[3 * w + m] = nrm[3 * j + m]; }
            dm = mark[j];
          } else {
            const t = tb[k];
            out.dst.set([t.x, t.y, t.z], 3 * w); out.dstN.set([t.nx, t.ny, t.nz], 3 * w);
          }
          // rank: where in the wedge (0 at its start), for the order the grains leave in
          const rank = (u[i] - cum) / SHARES[g];
          out.info.set([g, clamp(rank), r(), mark[i] + 2 * dm], 4 * w);
        }
      }
      s0 += c; cum += SHARES[g];
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------ WebGL
  const VS = `#version 300 es
  precision highp float;
  in vec3 aSrc; in vec3 aSrcN; in vec3 aDst; in vec3 aDstN; in vec4 aInfo;
  uniform vec2 uView; uniform float uDpr;
  uniform vec4 uWhole;          // the whole coin: centre (css px, y up from the canvas's bottom), radius, height over the paper
  uniform mat3 uRot;            // its turn
  uniform vec4 uSlot[4];        // the three coins and the cloud: centre, radius, turn (yaw)
  uniform float uQ, uTime, uSize, uPersp, uShadow, uShadowN;
  uniform vec4 uPick;           // each part's presence (a picked row dims the others)
  uniform sampler2D uField; uniform vec4 uFieldGeo;   // the pointer's spring field: cols, rows, cell (css px), on
  out vec3 vN; out float vA; out float vMark; out float vPale;
  const vec4 START = vec4(${START.join(', ')}), SPREAD = vec4(${SPREAD.join(', ')}), DUR = vec4(${DUR.join(', ')});
  const vec4 LAND = vec4(7.0, 7.0, 9.0, 34.0);        // how high each part floats over the paper once settled (px)
  vec2 wedge(int g) {                                  // the middle of each wedge
    return g == 0 ? vec2(-0.891, -0.454) : g == 1 ? vec2(-0.454, -0.891) : g == 2 ? vec2(0.588, -0.809) : vec2(0.0, 1.0);
  }
  float ease(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5; }
  mat3 yaw(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
  vec2 field(vec2 p) {
    if (uFieldGeo.w < 0.5) return vec2(0.0);
    vec2 g = p / uFieldGeo.z; ivec2 i = ivec2(floor(g)); vec2 f = fract(g);
    ivec2 mx = ivec2(uFieldGeo.xy) - 1;
    vec2 a = texelFetch(uField, clamp(i, ivec2(0), mx), 0).xy, b = texelFetch(uField, clamp(i + ivec2(1, 0), ivec2(0), mx), 0).xy;
    vec2 c = texelFetch(uField, clamp(i + ivec2(0, 1), ivec2(0), mx), 0).xy, d = texelFetch(uField, clamp(i + ivec2(1, 1), ivec2(0), mx), 0).xy;
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    int g = int(aInfo.x + 0.5); float rank = aInfo.y, rnd = aInfo.z;
    float mS = mod(aInfo.w, 2.0), mD = floor(aInfo.w / 2.0);
    vec4 S = uSlot[g];
    float R = uWhole.z;
    // on the whole coin, with the crack opening along its wedge
    float sp = smoothstep(${SPLIT[0]}, ${SPLIT[1]}, uQ);
    vec3 off = vec3(0.0);
    if (g < 3) off.xy = wedge(g) * 0.075 * sp + vec2(0.0, -0.035) * sp;
    vec3 ps = uRot * (aSrc + off) * R;
    vec3 ns = uRot * aSrcN;
    float lo = g == 3 ? smoothstep(0.10, 0.42, uQ) : 0.0;          // the 55% loosens
    vec3 drift = vec3(sin(uTime * (0.21 + 0.25 * rnd) + rnd * 61.0), cos(uTime * (0.17 + 0.22 * rnd) + rnd * 93.0), sin(uTime * 0.13 + rnd * 17.0) * 0.5);
    ps += lo * drift * R * 0.035;
    // where it goes
    vec3 pd, nd;
    if (g < 3) { mat3 Y = yaw(S.w); pd = Y * aDst * S.z; nd = Y * aDstN; }
    else { pd = (aDst + drift * 0.045) * S.z; nd = aDstN; }
    float t = clamp((uQ - (START[g] + rank * SPREAD[g])) / DUR[g], 0.0, 1.0);
    float e = ease(t), b = sin(3.14159265 * t);
    vec3 p = mix(vec3(uWhole.xy, 0.0) + ps, vec3(S.xy, 0.0) + pd, e);
    // the flight: up towards you, fanned out sideways, a little wander
    vec2 way = S.xy - uWhole.xy; vec2 side = normalize(vec2(-way.y, way.x) + 1e-4);
    p.z += b * R * (0.22 + 0.4 * rnd) * (g == 3 ? 0.4 : 1.0);
    p.xy += b * (side * (rnd - 0.5) * R * (g == 3 ? 0.18 : 0.42) + vec2(sin(rnd * 40.0 + t * 7.0), cos(rnd * 31.0 + t * 6.0)) * R * 0.035);
    vec3 n = normalize(mix(ns, nd, e) + b * 0.9 * normalize(vec3(sin(rnd * 91.0), cos(rnd * 57.0), 0.6)));
    // grains on the far side of a coin (facing away) are not seen
    float vis = mix(smoothstep(-0.2, 0.15, n.z), 1.0, b);
    // perspective (a long lens: the page is the paper the coin floats over)
    vec2 vp = uView * 0.5;
    float k = uPersp / (uPersp - p.z);
    vec2 q = vp + (p.xy - vp) * k;
    q += field(q);
    float size = uSize * mix(1.0, 0.8, lo) * (0.88 + 0.24 * fract(rnd * 7.3));
    float a = vis * uPick[g] * mix(1.0, 0.42, lo);
    if (uShadow > 0.5) {
      // its shadow on the paper: the window light is up and to the left, so it falls right and down, softer the higher it is
      // (a coin turning swings its far edge back towards the paper: a third of the turn's depth, and never below the paper)
      float h = max(4.0, mix(uWhole.w, LAND[g], e) + p.z * mix(0.35, 1.0, b));
      q += vec2(0.42, -0.72) * h;
      size = uSize * 2.4 + h * 0.42;
      a = uPick[g] * mix(1.0, 0.45, lo) * uShadowN * 0.05 * pow(uSize * 2.4 / size, 2.0) * exp(-max(h - 12.0, 0.0) / 60.0);
      // a solid coin hides its own shadow; through the gaps between its grains that shadow would read as grime, so the
      // part of a coin's shadow that falls under the coin is left out (the crescent beyond its edge stays)
      vec2 bc = mix(uWhole.xy, S.xy, e); float br = mix(R, S.z, e);
      float cx = max(0.25, mix(abs(uRot[0][0]), abs(cos(S.w)), e));
      float under = length((q - bc) / vec2(cx * br, br));
      if (g < 3) a *= mix(smoothstep(0.84, 1.0, under), 1.0, b);
    }
    gl_Position = vec4(q / uView * 2.0 - 1.0, uShadow > 0.5 ? 0.0 : clamp(-p.z / 3000.0, -1.0, 1.0), 1.0);
    gl_PointSize = size * k * uDpr;
    vN = n; vA = a; vMark = mix(mS, mD, e); vPale = lo;
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec3 vN; in float vA; in float vMark; in float vPale;
  uniform sampler2D uMat; uniform sampler2D uMatHi; uniform highp float uShadow; uniform vec3 uSh; uniform vec3 uPaper;
  out vec4 o;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0; float r2 = dot(c, c);
    if (r2 > 1.0) discard;
    if (uShadow > 0.5) { float a = vA * exp(-r2 * 3.2); o = vec4(uSh * a, a); return; }
    // each grain is a tiny bead of the coin's metal: its own round face, tilted by the coin's surface where it sits
    vec3 n = normalize(vN + vec3(c.x, -c.y, sqrt(1.0 - r2)) * 0.42);
    vec2 uv = vec2(n.x, -n.y) * 0.485 + 0.5;
    vec3 col = mix(texture(uMat, uv).rgb, texture(uMatHi, uv).rgb, vMark);
    col = mix(col, uPaper, vPale * 0.42);
    float a = vA * (1.0 - smoothstep(0.62, 1.0, r2));
    o = vec4(col * a, a);
  }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  const U = {};
  for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const name = gl.getActiveUniform(prog, i).name.replace(/\[0\]$/, '');
    U[name] = gl.getUniformLocation(prog, name);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const ATTR = [['aSrc', 3, 'src'], ['aSrcN', 3, 'srcN'], ['aDst', 3, 'dst'], ['aDstN', 3, 'dstN'], ['aInfo', 4, 'info']];
  const bufs = ATTR.map(([name, size]) => {
    const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return b;
  });
  let count = 0;
  function upload(n) {
    const o = build(n);
    ATTR.forEach(([, , key], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.bufferData(gl.ARRAY_BUFFER, o[key], gl.STATIC_DRAW); });
    count = n;
  }

  // the matcaps (the film's materials under S19's light: tools/token_web/matcaps.py)
  const texture = (unit) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([214, 140, 112, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const texMat = texture(0), texHi = texture(1), texField = texture(2);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.uniform1i(U.uMat, 0); gl.uniform1i(U.uMatHi, 1); gl.uniform1i(U.uField, 2);
  const img = (src) => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const IMG = new URL('../img/token/', import.meta.url).href;
  const matcaps = Promise.all([img(IMG + 'matcap-rosegold.webp'), img(IMG + 'matcap-rosegold-hi.webp')]).then(([a, b]) => {
    [[texMat, a, 0], [texHi, b, 1]].forEach(([t, im, unit]) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    });
  });
  const SH = (getComputedStyle(fig).getPropertyValue('--sh') || '96, 76, 56').split(',').map((v) => +v / 255);
  gl.uniform3f(U.uSh, SH[0] || 0.38, SH[1] || 0.3, SH[2] || 0.22);
  gl.uniform3f(U.uPaper, 0xEC / 255, 0xE6 / 255, 0xD9 / 255);

  // ------------------------------------------------------------------------------------------------ the pointer's field
  // A grid of springs over the canvas (12 px). The pointer pushes each node out of a round hole around it (radius 32 px,
  // fading out by ~90 px); the nodes chase that on springs (a little under critical damping: a soft wobble back).
  const F = { cell: 12, cols: 0, rows: 0, d: null, v: null, awake: false, on: 0 };
  const ptr = { x: 0, y: 0, in: false, until: 0 };
  function fieldSize(w, h) {
    F.cols = Math.ceil(w / F.cell) + 2; F.rows = Math.ceil(h / F.cell) + 2;
    F.d = new Float32Array(F.cols * F.rows * 2); F.v = new Float32Array(F.cols * F.rows * 2);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texField);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, F.cols, F.rows, 0, gl.RG, gl.FLOAT, F.d);
  }
  function fieldStep(dt, now) {
    const active = ptr.in || now < ptr.until;
    if (!active && !F.awake) return false;
    const HOLE = 32, FALL = 2 * 96 * 96, K = 150, C = 13;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
    let moving = 0;
    for (let s = 0; s < steps; s++) {
      for (let j = 0, o = 0; j < F.rows; j++) {
        for (let i = 0; i < F.cols; i++, o += 2) {
          let tx = 0, ty = 0;
          if (active) {
            const dx = i * F.cell - ptr.x, dy = j * F.cell - ptr.y, r2 = dx * dx + dy * dy;
            if (r2 < 9 * FALL / 2) {
              const r = Math.sqrt(r2) + 1e-3, push = (Math.sqrt(r2 + HOLE * HOLE) - r) * Math.exp(-r2 / FALL);
              tx = dx / r * push; ty = dy / r * push;
            }
          }
          const ax = K * (tx - F.d[o]) - C * F.v[o], ay = K * (ty - F.d[o + 1]) - C * F.v[o + 1];
          F.v[o] += ax * h; F.v[o + 1] += ay * h;
          F.d[o] += F.v[o] * h; F.d[o + 1] += F.v[o + 1] * h;
          if (s === steps - 1) moving = Math.max(moving, Math.abs(F.d[o]) + Math.abs(F.d[o + 1]) + Math.abs(F.v[o]) * 0.05 + Math.abs(F.v[o + 1]) * 0.05);
        }
      }
    }
    F.awake = active || moving > 0.02;
    if (!F.awake) F.d.fill(0);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texField);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, F.cols, F.rows, gl.RG, gl.FLOAT, F.d);
    return true;
  }
  if (!reduced) {
    const at = (e) => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = r.bottom - e.clientY; };
    stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { at(e); ptr.in = true; wake(); } }, { passive: true });
    stage.addEventListener('pointerleave', () => { ptr.in = false; }, { passive: true });
    stage.addEventListener('pointerdown', (e) => { at(e); if (e.pointerType === 'touch') { ptr.until = performance.now() / 1000 + 0.3; } wake(); }, { passive: true });
  }

  // ------------------------------------------------------------------------------------------------ layout
  const L = { w: 0, h: 0, dpr: 1, whole: [0, 0, 1], slots: [], pinned: false, top: 0, mast: 84 };
  function layout() {
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    L.dpr = Math.min(devicePixelRatio || 1, 3);
    L.w = r.width; L.h = r.height;
    cv.width = Math.round(r.width * L.dpr); cv.height = Math.round(r.height * L.dpr);
    const at = (el) => { const b = el.getBoundingClientRect(); return [b.left - r.left + b.width / 2, r.bottom - (b.top + b.height / 2), b.width / 2]; };
    L.whole = at(wholeEl);
    L.slots = slots.map(at);
    fieldSize(r.width, r.height);
    // the grain: as wide as the room each grain has on the coin's face (about 0.62 of them face you)
    L.size = 1.14 * Math.sqrt(Math.PI * L.whole[2] * L.whole[2] / (0.62 * count || 1));
    // pinned: sit the chart and the table in the middle of the screen, under the masthead
    L.pinned = getComputedStyle(body).position === 'sticky';
    L.mast = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast-h')) || 84;
    if (L.pinned) {
      L.top = Math.max(L.mast + 16, (innerHeight - body.offsetHeight) / 2);
      body.style.setProperty('--fxp-top', `${Math.round(L.top)}px`);
    }
    draw();
  }

  // ------------------------------------------------------------------------------------------------ progress
  const forced = Q.has('fxpq') ? clamp(+Q.get('fxpq')) : null;
  let q = reduced ? 1 : 0, auto = 0, autoOn = false;
  function target() {
    if (forced !== null) return forced;
    if (reduced) return 1;
    const vh = innerHeight;
    if (L.pinned) {
      const tr = track.getBoundingClientRect();
      const travel = tr.height - body.offsetHeight;
      // the coin starts to crack a little before the pin, so the hold is all splitting
      return clamp((L.top + vh * 0.12 - tr.top) / (travel + vh * 0.12));
    }
    // from the whole coin fully in view (its foot is at about 0.6 of the stage) to the stage's top under the masthead
    const sr = stage.getBoundingClientRect(), H = sr.height;
    const from = vh - 0.66 * H, to = L.mast + 6;
    const p = clamp((from - sr.top) / Math.max(160, from - to));
    // once the whole figure is in view it finishes by itself; it starts again once it has gone below the screen
    if (sr.top > vh) { autoOn = false; auto = 0; }
    else if (!autoOn && sr.top >= 0 && sr.bottom <= vh + 2 && p > 0.05) { autoOn = true; auto = p; }
    return Math.max(p, autoOn ? auto : 0);
  }

  // ------------------------------------------------------------------------------------------------ picking a part
  const pick = [1, 1, 1, 1], pickTo = [1, 1, 1, 1];
  function choose(k) {
    const g = KEYS.indexOf(k);
    for (let i = 0; i < 4; i++) pickTo[i] = g < 0 || i === g ? 1 : 0.22;
    fig.classList.toggle('is-pick', g >= 0);
    slots.forEach((s, i) => s.classList.toggle('is-on', i === g));
    if (table) {
      table.classList.toggle('is-pick', g >= 0);
      table.querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('is-on', tr.dataset.k === k));
    }
    if (reduced) { pick.splice(0, 4, ...pickTo); draw(); } else wake();
  }
  if (table) table.querySelectorAll('tbody tr').forEach((tr) => {
    tr.addEventListener('mouseenter', () => choose(tr.dataset.k));
    tr.addEventListener('mouseleave', () => choose(null));
  });
  slots.forEach((s) => {
    const lab = s.querySelector('.fxp-lab');
    lab.addEventListener('mouseenter', () => choose(s.dataset.k));
    lab.addEventListener('mouseleave', () => choose(null));
  });

  // ------------------------------------------------------------------------------------------------ drawing
  let ready = false, time = 0, last = 0, raf = 0, visible = false;
  const onCache = new Map();
  const setOn = (el, v) => { v = Math.round(v * 100) / 100; if (onCache.get(el) !== v) { onCache.set(el, v); el.style.setProperty('--on', v); } };
  const capEl = fig.querySelector('.fxp-whole-cap'), ruleEl = fig.querySelector('.fxp-rule');
  const labels = slots.map((s) => s.querySelector('.fxp-lab'));
  function draw() {
    if (!ready || !L.w) return;
    // the whole coin's turn: a slow sway while it is whole, towards the pointer a little, square to you for the split
    const still = reduced ? 0 : 1 - smooth(0, 0.14, q);
    const px = ptr.in ? (ptr.x / L.w - 0.5) : 0, py = ptr.in ? (ptr.y / L.h - 0.5) : 0;
    const yw = still * (0.42 * Math.sin(time * 0.45) + 0.22 * px), pt = still * (-0.1 + 0.06 * Math.sin(time * 0.31) - 0.16 * py);
    const cy = Math.cos(yw), sy = Math.sin(yw), cp = Math.cos(pt), sp = Math.sin(pt);
    // R = Rx(pitch) * Ry(yaw), column major
    gl.uniformMatrix3fv(U.uRot, false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    gl.uniform2f(U.uView, L.w, L.h); gl.uniform1f(U.uDpr, L.dpr);
    gl.uniform4f(U.uWhole, L.whole[0], L.whole[1], L.whole[2], 26);
    const sl = [];
    for (let g = 0; g < 4; g++) {
      const settle = reduced ? 0 : smooth(END[g] - 0.04, END[g] + 0.08, q);
      const turn = g < 3 ? settle * 0.32 * Math.sin(time * (0.5 + 0.07 * g) + g * 2.1) : 0;
      sl.push(...L.slots[g], turn);
    }
    gl.uniform4fv(U.uSlot, sl);
    gl.uniform1f(U.uQ, q); gl.uniform1f(U.uTime, reduced ? 0 : time);
    gl.uniform1f(U.uSize, L.size); gl.uniform1f(U.uPersp, Math.max(L.w, L.h) * 3.2);
    gl.uniform4fv(U.uPick, pick);
    gl.uniform4f(U.uFieldGeo, F.cols, F.rows, F.cell, F.awake ? 1 : 0);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // the shadows (a quarter of the grains, each four times as dark: the same shadow for a quarter of the work)
    const shN = Math.min(count, Math.ceil(count / 4));
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.uniform1f(U.uShadow, 1); gl.uniform1f(U.uShadowN, count / shN);
    gl.drawArrays(gl.POINTS, 0, shN);
    // the grains
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.uniform1f(U.uShadow, 0);
    gl.drawArrays(gl.POINTS, 0, count);
    // the words
    setOn(capEl, 1 - smooth(0.0, 0.08, q));
    setOn(ruleEl, smooth(0.42, 0.7, q));
    labels.forEach((el, g) => setOn(el, smooth(END[g] - 0.08, END[g], q)));
  }

  // frame times: if the device can't keep up with this many grains, draw half as many
  const slow = [];
  const cost = [];               // the script's own time per frame (ms), for window.__fxp.cost
  function frame(now) {
    raf = 0;
    const c0 = performance.now();
    now /= 1000;
    const dt = last ? Math.min(0.05, now - last) : 1 / 60;
    last = now;
    if (!reduced) time += dt;
    const p = target();
    if (autoOn && auto < 1) auto = Math.min(1, auto + dt / 1.8);
    q += (p - q) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(p - q) < 1e-4) q = p;
    // (a picked row only dims the chart once it has settled: with the pointer resting on the pinned table, the row under
    // it would otherwise dim most of the coin while it splits)
    const settled = q > 0.9;
    fig.classList.toggle('is-settled', settled);
    for (let i = 0; i < 4; i++) pick[i] += ((settled ? pickTo[i] : 1) - pick[i]) * (1 - Math.exp(-dt * 10));
    fieldStep(dt, now);
    draw();
    if (!reduced && count > 6144 && q > 0.02 && q < 0.98) {
      slow.push(dt);
      if (slow.length === 90) {
        const s = slow.slice().sort((a, b) => a - b);
        if (s[Math.floor(s.length * 0.75)] > 0.024) { upload(count / 2); layout(); }
        slow.length = 0;
      }
    }
    cost.push(performance.now() - c0); if (cost.length > 600) cost.shift();
    if (visible && !reduced) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function wake() { if (ready && visible && !raf) { last = 0; raf = requestAnimationFrame(frame); } }

  new IntersectionObserver((ens) => {
    visible = ens[ens.length - 1].isIntersecting;
    if (visible) { if (reduced) { q = 1; draw(); } else wake(); }
  }, { rootMargin: '160px 0px' }).observe(stage);
  new ResizeObserver(() => layout()).observe(stage);
  addEventListener('resize', () => { if (ready) layout(); }, { passive: true });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; fig.classList.remove('is-gl'); });

  Promise.all([loading, matcaps]).then(([parts]) => {
    data = gather(parts);
    N = Math.min(N, data.n);
    upload(N);
    ready = true;
    fig.classList.add('is-gl');
    layout();
    if (reduced) { q = 1; fig.classList.add('is-settled'); draw(); } else wake();
  }).catch((err) => { console.warn('fx-particles:', err); });

  window.__fxp = {
    get q() { return q; }, get count() { return count; }, get pinned() { return L.pinned; },
    get cost() { const c = cost.slice().sort((a, b) => a - b); return c.length ? { median: c[c.length >> 1], p95: c[Math.floor(c.length * 0.95)], n: c.length } : null; },
    hold(v) { q = v; draw(); },
  };
}
