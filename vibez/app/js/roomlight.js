// VIBEZ · Paper Studio · the room's light: the paper itself, drawn under the page's grain and window light.
//
// The studio takes the colour of the film that plays. Each film has its own room (TONES in ring.js); when the pin
// lands on a print, the print's room soaks out across the paper from where it stands, the way pigment blooms on wet
// paper: an irregular front with a darker pigment line just inside it and a pale wet halo running ahead, in the
// floor's own perspective (slow round the ring, rushing into the distance). While the film plays, its picture lights
// the paper in front of the print in broad strokes (its colours left to right, frame by frame: assets/film/light.js),
// lifted to a light tone, the way a lit screen colours the wall it faces.
//
// One full-screen triangle in its own small WebGL context, in the page's fixed ground layer (`.ground`), under the
// grain and the window light, so the paper's texture is the same everywhere and nothing has a seam. The floor point
// under each pixel comes from the ring's camera (its inverse view-projection), so the bloom lies on the paper the prints
// stand on. Rendered at about one device pixel per two (it is all soft) and only when something changed.

import { EDGES } from './edge-tint.js';
import { compile } from './settle.js';   // (11 Dec, the speed pass) the shader links off the main thread   // Safari's bars read this paper at the page's edges (its buffer is kept for them)

const VS = `attribute vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform vec2 uRes;          // canvas px
uniform float uScale;       // canvas px per css px
uniform vec4 uHero;         // the ring's canvas in the viewport (css px): x, y, w, h
uniform mat4 uInvVP;        // the ring camera's inverse view-projection
uniform vec3 uBase;         // the room
uniform vec3 uB1; uniform vec4 uF1; uniform vec2 uS1;   // a bloom: its colour; centre x z, radius, amount; seed, rim
uniform vec3 uB2; uniform vec4 uF2; uniform vec2 uS2;
uniform vec4 uFoot;         // the open print: its foot x z, half width, reach of its light
uniform vec4 uAxes;         // across the print (x z), and out of its face (x z)
uniform float uPoolK;       // its light's strength
uniform vec3 uC[6];         // its picture in broad strokes: lower half L M R, upper half L M R

float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.13 + 7.1) + 0.15 * vnoise(p * 4.41 + 3.7); }

// a bloom over the room: the front's shape depends on the direction and the log of the distance, so the same ragged
// edge reads at every size, near or far
vec3 bloom(vec3 col, vec2 q, vec3 B, vec4 F, vec2 S) {
  if (F.w <= 0.0) return col;
  vec2 d2 = q - F.xy;
  float d = length(d2) + 1e-4;
  vec2 dir = d2 / d;
  float n = fbm(vec3(dir * 1.9, log(d + 0.35) * 1.15) + S.x);
  float n2 = vnoise(vec3(dir * 7.0, log(d + 0.35) * 3.4) + S.x * 1.7);   // the paper's fibres in the edge
  float dw = d * (1.0 + 0.34 * (n - 0.5) + 0.07 * (n2 - 0.5));
  float r = F.z, soft = 0.028 * r + 0.018;
  float inside = 1.0 - smoothstep(r - soft, r + soft, dw);
  float x = (r - dw) / (0.09 * r + 0.045);
  float rim = exp(-(x - 1.0) * (x - 1.0) * 1.1) * inside;                // pigment gathers just inside the front
  float y = (dw - r) / (0.18 * r + 0.09);
  float wet = exp(-y * y) * step(0.0, y);                                // and the water runs ahead of it
  col = mix(col, B, inside * F.w);
  col = mix(col, B * vec3(0.94, 0.94, 0.955), rim * S.y * F.w);
  col = mix(col, mix(col, B, 0.35), wet * 0.45 * F.w);
  return col;
}
vec3 pick3(vec3 a, vec3 b, vec3 c, float u) { return u < 0.5 ? mix(a, b, u * 2.0) : mix(b, c, u * 2.0 - 1.0); }

void main() {
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  vec2 ndc = vec2((css.x - uHero.x) / uHero.z * 2.0 - 1.0, 1.0 - (css.y - uHero.y) / uHero.w * 2.0);
  vec4 a = uInvVP * vec4(ndc, -1.0, 1.0), b = uInvVP * vec4(ndc, 1.0, 1.0);
  vec3 p0 = a.xyz / a.w, p1 = b.xyz / b.w, dir = p1 - p0;
  vec2 q;
  if (dir.y < -1e-5) { q = (p0 + dir * (-p0.y / dir.y)).xz; if (length(q - p0.xz) > 600.0) q = p0.xz + normalize(q - p0.xz) * 600.0; }
  else q = p0.xz + normalize(dir.xz + 1e-5) * 600.0;   // above the horizon: the paper's far edge

  vec3 col = uBase;
  col = bloom(col, q, uB1, uF1, uS1);
  col = bloom(col, q, uB2, uF2, uS2);

  // the open print's light on the paper in front of it
  if (uPoolK > 0.001) {
    vec2 rel = q - uFoot.xy;
    float s = dot(rel, uAxes.xy), f = dot(rel, uAxes.zw);
    float ff = max(f, 0.0);
    float lat = s / (uFoot.z * (1.0 + ff * 0.85));
    float k = exp(-ff / uFoot.w) * smoothstep(1.35, 0.55, abs(lat)) * smoothstep(-0.18, 0.05, f);
    float halo = exp(-length(rel) / (uFoot.z * 1.6)) * 0.45;              // and a little all round its foot
    float u = clamp(lat * 0.5 + 0.5, 0.0, 1.0);
    vec3 pic = mix(pick3(uC[0], uC[1], uC[2], u), pick3(uC[3], uC[4], uC[5], u), smoothstep(0.0, uFoot.w * 1.4, ff));
    pic = mix(pic, (uC[0] + uC[1] + uC[2] + uC[3] + uC[4] + uC[5]) / 6.0, clamp(ff / (uFoot.w * 2.5), 0.0, 0.7));
    vec3 rel3 = pic / vec3(0.925, 0.902, 0.851);                          // against the films' bone: a bone picture is white light
    vec3 lc = rel3 / max(max(rel3.r, max(rel3.g, rel3.b)), 0.3);         // its hue, lifted to a light tone
    lc = mix(vec3(1.0), lc, 0.5);                                         // (a coloured room times coloured light compounds: keep it soft)
    col *= mix(vec3(1.0), lc * 1.06, clamp((k + halo) * uPoolK, 0.0, 0.75));
  }
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createRoomLight(ground) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ground-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power', preserveDrawingBuffer: EDGES });
  if (!gl) return null;
  if (EDGES) canvas.dataset.edge = 'gl';
  // (11 Dec, the speed pass) The program links off the main thread (KHR_parallel_shader_compile, js/settle.js); asking
  // for its status at once had the page's first task wait for the GPU. Until it is linked nothing is drawn, and the
  // canvas is hidden until its first draw anyway (below): the ground's own paper shows, as it does before the first
  // frame. The first draw is in the ring's intro, seconds after this.
  let ready = false;
  const U = {};
  compile(gl, VS, FS, { aP: 0 }).then((prog) => {
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uScale', 'uHero', 'uInvVP', 'uBase', 'uB1', 'uF1', 'uS1', 'uB2', 'uF2', 'uS2', 'uFoot', 'uAxes', 'uPoolK', 'uC'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    ready = true;
    if (prev) draw(prev);
  }, (e) => { console.warn('room light', e); canvas.remove(); ground.classList.remove('has-gl'); });
  // (9 Dec) An opaque WebGL canvas is black until it is first drawn, and the first draw waits for the ring's first frame
  // (three.js, its shaders). The loading screen hid that; arriving from another page of the site there is none, and the
  // whole page was black for a few frames (Adrian: "when going to the home page from any other subpage (clicking the
  // logo button)"). Until then the ground's own paper colour shows: the canvas is shown by its first draw.
  canvas.style.visibility = 'hidden';
  ground.prepend(canvas);
  ground.classList.add('has-gl');

  // (8 Dec) A new size clears the canvas, and an opaque WebGL canvas cleared is black. The sheet is fixed to the
  // viewport, so on a phone it changes height every time Safari's bars grow or shrink, which is at the start of every
  // scroll: the paper was repainted only by the ring's next frame, after the black one had been shown (iOS 26.5
  // simulator: the whole page black for a few frames on every swipe). It is repainted at once, in the same frame.
  let scale = 1, w = 0, h = 0, last = '', prev = null;
  const resize = () => {
    scale = Math.min(window.devicePixelRatio || 1, 2) * 0.55;
    const cw = ground.clientWidth, ch = ground.clientHeight;
    const nw = Math.max(1, Math.round(cw * scale)), nh = Math.max(1, Math.round(ch * scale));
    if (nw !== w || nh !== h) { w = canvas.width = nw; h = canvas.height = nh; last = ''; }
    scale = w / Math.max(1, cw);
    if (!last && prev) draw(prev);   // (the last frame again, at the new size, before this frame is painted)
  };
  new ResizeObserver(resize).observe(ground);
  resize();

  function draw(s) {
    if (!ready) return;   // (still linking: drawn as soon as it is, js/settle.js)
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uScale, scale);
    gl.uniform4fv(U.uHero, s.hero); gl.uniformMatrix4fv(U.uInvVP, false, s.invVP);
    gl.uniform3fv(U.uBase, s.base);
    gl.uniform3fv(U.uB1, s.b1); gl.uniform4fv(U.uF1, s.f1); gl.uniform2fv(U.uS1, s.s1);
    gl.uniform3fv(U.uB2, s.b2); gl.uniform4fv(U.uF2, s.f2); gl.uniform2fv(U.uS2, s.s2);
    gl.uniform4fv(U.uFoot, s.foot); gl.uniform4fv(U.uAxes, s.axes); gl.uniform1f(U.uPoolK, s.poolK);
    gl.uniform3fv(U.uC, s.cols);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.vzDrawn) canvas.style.visibility = '';
    canvas.vzDrawn = (canvas.vzDrawn | 0) + 1;
  }

  return {
    canvas,
    // s: { hero: [x, y, w, h], invVP: Float32Array(16), base, b1, f1, s1, b2, f2, s2 (arrays), foot, axes, poolK, cols: Float32Array(18) }
    render(s) {
      const key = JSON.stringify([s.hero, s.base, s.f1, s.f2, s.b1, s.b2, s.foot, s.poolK, s.cols && s.poolK ? Array.from(s.cols) : 0, s.camKey]);
      if (key === last) return;   // nothing moved: the last frame stands
      last = key; prev = s;
      draw(s);
    },
  };
}
