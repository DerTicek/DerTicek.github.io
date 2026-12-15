// VIBEZ · Paper Studio · The app, feature 05: "Find new favourites. Keep them close." (app.html #favourites)
//
// The film's S11 told again on the page, by the scroll: "Find new favourite spots, with tips from people who've been
// there." The film's fold-out map (its own print, storyboard/tools/v7/tex/s08-map.png, ten hinged panels as the run
// R3 rebuilds it: film/runs/r3.py) stands folded on the paper; when the section arrives it falls open away from us,
// pair by pair, a little too flat and back (R3's Track), and the six VIBEZ pins drop on to it one by one, nearest
// first, each with the film's one small bounce; beside three of them the plaster miniatures rise (the dune with its
// palm, the boat, the tower: the film's S11 pieces). Then the scroll deals the tips: postcards in S11's design (the
// film's two, Ines's and Theo's, and four more in the same print) are tossed in from our side, below the screen, as
// Theo's is in the film; each turns face up in front of us, its five stars print left to right, the avatar stamp
// thumps down, and it flies off on to the map, to the place it was written about, and slides in under that place's
// pin, which lifts and pins it down. As each one lands it is saved: the list fills ("Keep them close"). When all six
// are in, the map is yours: tap a card (or its row) to bring it back up and read it, and sort the lists by genre:
// the cards of the other lists turn face down and their pins lift off; back to All, the pins drop again.
//
// Built in one WebGL canvas (three.js, the site's vendored copy): the map's panels and the cards are paper lit by
// the film's key (kit.light('day'): the window light from the upper left front, kdir 0.67, 0.50, -0.56); the pins and
// the miniatures are the film's own renders (tools/app_favourites/sprites.py: S11's models and light, seen from the
// film camera's 48 degree elevation) standing on the map facing the camera, as the film turns each pin to its
// camera, with their rendered shadows laid on the paper under them; the cards' and the folded map's shadows are soft
// shapes cast along the same light, softer the higher they are. Everything is a function of the deal's clock T,
// which follows the scroll at the film's pace (it never jumps, and a card in the air always lands).
//
// Layout: desktops (wide): the copy and the list stand in the left column of a pinned stage and the map fills the
// right; the reading place is in front of the map. Phones and upright tablets: the copy above, then the pinned stage:
// the map in the film's own framing (its camera B, 39.6 degrees, as tall a frame as a phone), the reading place
// under it, and the list as a tray of six slots at the foot. Reduced motion: no pinning, the map open with all six
// tips on it, the list full; cards open and the lists sort at once.

import * as THREE from '../assets/vendor/three.module.min.js';
import { CARDS } from './app-favourites-cards.js';
import { SPR } from './app-favourites-sprites.js';
import { glPark } from './gl-park.js';

const sec = document.querySelector('.ap-favs');
if (sec) main(sec);

function main(sec) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const Q = new URLSearchParams(location.search);
  const IMG = new URL('../img/app/favs/', import.meta.url).href;
  const $ = (s, r = sec) => r.querySelector(s);
  const $$ = (s, r = sec) => [...r.querySelectorAll(s)];
  const track = $('.ap-favs-track'), stage = $('.ap-favs-pin'), cv = $('.ap-favs-gl');
  const head = $('.ap-favs-head'), col = $('.ap-favs-col');
  const slots = $$('.ap-favs-slot'), tabs = $$('.ap-favs-tab'), countEl = $('.ap-favs-n'), hint = $('.ap-favs-hint');

  // ------------------------------------------------------------------------------------------------ small maths
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const eOut3 = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const eIn2 = (t) => clamp(t) * clamp(t);
  const eInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const eOutBack = (t, s = 1.7) => { t = clamp(t) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };
  const ioSine = (t) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;
  const D2R = Math.PI / 180;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // ------------------------------------------------------------------------------------------------ the film's world
  // the map strip (storyboard s08.py; R3's ten hinged panels): 2.4 m across, ten panels of 0.55 m, its near end at
  // (-0.55, 1.6), running up and to the right (heading 46 degrees); the film's key light and its camera's elevation
  const MW = 2.4, P = 0.55, N = 10;
  const PSI = (46 - 90) * D2R;
  const MAPM = new THREE.Matrix4().makeTranslation(-0.55, 1.6, 0).multiply(new THREE.Matrix4().makeRotationZ(PSI));
  const BETA_C = 88.3 * D2R;                                         // a closed pair: two sheets standing almost upright
  const FOLD = [7, 6.5, 7, 7.5, 8].map((d) => d * D2R);              // WEB: half the film's 14, 13, 14, 15, 16 (the cards lie on it)
  const KDIR = V3(0.67, 0.50, -0.56).normalize();                     // the way the key light travels
  const LT = KDIR.clone().negate();                                   // towards it
  const ELEV = 48.0 * D2R;                                            // camera B: from (0.25, -4.6, 8.0) to (0.2, 2.6, 0)
  const VIEW = V3(0, Math.cos(ELEV), -Math.sin(ELEV));                // the way the camera looks
  const SHADOW = new THREE.Color(96 / 255, 76 / 255, 56 / 255);       // the site's shadow tint (--sh), never black
  const PAPER_BACK = new THREE.Color('#EFE9DC');                      // the back of the print (the pile's card back)
  const LIGHT = { A: 0.84, D: 0.30 };                                 // flat paper comes out at its own colour

  // the cards: S11's postcard, 2.0 x 1.33 m in the film; here the size of a real one on a map of the film's scale
  const CW = 0.62, CH = CW * CARDS.size[1] / CARDS.size[0], CR = CW * 0.015;

  // the six places: their panel (A = 0 at the near end), across (u, 0 = the sea edge), the pin a little short of the
  // panel's far fold so its card lies on the one panel; the miniature behind its pin (panel, u, t)
  const PLACES = [
    { id: 'royal', name: 'Atlantis The Royal', list: 'stays', panel: 2, u: 0.30, mini: null },
    { id: 'desert', name: 'Al Lahbab desert', list: 'exp', panel: 3, u: 0.83, mini: ['palm', 4, 0.79, 0.14] },
    { id: 'arab', name: 'Burj Al Arab', list: 'sights', panel: 4, u: 0.15, mini: ['boat', 5, 0.11, 0.16] },
    { id: 'motf', name: 'Museum of the Future', list: 'sights', panel: 5, u: 0.64, mini: ['tower', 6, 0.83, 0.12] },
    { id: 'perle', name: 'La Perle', list: 'exp', panel: 6, u: 0.41, mini: null },
    { id: 'rove', name: 'Rove at the Park', list: 'stays', panel: 1, u: 0.70, mini: null },
  ];
  const PIN_T = 0.47;                                                 // the pin's place along its panel (m)
  const CARD_T = PIN_T - CH / 2 + 0.03;                               // the card's centre: its top edge just under the pin
  const YAW = [-4, 5, -3, 6, -5, 3].map((d) => d * D2R);             // each card lies a little askew
  PLACES.forEach((p, i) => { p.k = i; p.yaw = YAW[i]; p.card = CARDS.cards[p.id]; });
  const DROP = [...PLACES].sort((a, b) => a.panel - b.panel);         // the pins drop nearest first (S11)

  // ------------------------------------------------------------------------------------------------ the clock
  // T: the intro (the map falls open, the pins drop, the miniatures rise) plays by itself when the section arrives;
  // the scroll deals the six cards. Card k: tossed in 0-0.8, stars 0.62-1.05, the stamp 1.12, read until 1.45, flies
  // 1.45-2.2, lands under its pin (the pin lifts 1.85, pins it 2.2), saved.
  const T_OPEN = [0, 1, 2, 3, 4].map((k) => 0.12 + 0.17 * k);
  const T_PIN = DROP.map((_, j) => 1.0 + 0.19 * j);
  DROP.forEach((p, j) => { p.tPin = T_PIN[j]; });
  const INTRO = T_PIN[5] + 0.9;
  const C0 = INTRO + 0.15, DK = 1.72;
  const S = (k) => C0 + k * DK;
  const TAU = { toss: 0.8, star0: 0.62, starDt: 0.085, stamp: 1.12, fly0: 1.45, fly1: 2.2, hop0: 1.86 };
  const LANDED = (k) => S(k) + TAU.fly1;
  const PUSH = [S(5) + 2.45, S(5) + 3.05];                            // all six in: the camera comes in close
  const END = PUSH[1];
  // where the clock comes to rest when the scroll stops: a card on its way in comes up to be read; a card on its way
  // out lands (and the next comes up); nothing starts by itself
  function restFor(t) {
    for (let k = 0; k < 6; k++) {
      const r = S(k) + 1.3;
      if (t > S(k) + 0.12 && t < r) return r;
      if (t > r + 0.12 && t < (k < 5 ? S(k + 1) + 0.12 : END)) return k < 5 ? S(k + 1) + 1.3 : END;
    }
    return -1;
  }

  // ------------------------------------------------------------------------------------------------ renderer, scene
  // (11 Dec, the speed pass) the renderer (a WebGL context: a GPU start-up on the page's first task, 50-900 ms measured)
  // is made when the section comes near (build(), below), not as the page loads; until then nothing here is drawn
  let renderer = null, maxAniso = 1;
  const makeRenderer = () => {
    try {
      // (11 Dec, the speed pass) the context is asked for here, with three's own attributes, and handed to three: where it is
      // refused (WebGL drawn in software: no GPU) the cards stay flat quietly; three would log the refusal as an error
      const gl = cv.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) { renderer = null; return false; }
      renderer = new THREE.WebGLRenderer({ canvas: cv, context: gl, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    } catch (e) { renderer = null; return false; }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.sortObjects = true;
    maxAniso = renderer.capabilities.getMaxAnisotropy();
    // (13 Dec) phones: far off the screen the map gives its GPU memory back, and is drawn again on the way in (js/gl-park.js)
    glPark(renderer.getContext(), sec, { onRestore: () => kick() });
    return true;
  };
  if (!window.WebGL2RenderingContext && !window.WebGLRenderingContext) { flat(); return; }
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  cam.up.set(0, 0, 1);

  function flat() {   // no WebGL: the list full, the film's still in its place
    sec.classList.add('is-flat', 'is-done');
    slots.forEach((s) => s.classList.add('is-in'));
    if (countEl) countEl.textContent = '6';
  }

  // textures: decoded off the main thread, flipped as WebGL wants them
  async function tex(name, srgb = true) {
    const url = IMG + name;
    let t;
    try {
      const b = await (await fetch(url)).blob();
      const bm = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' });
      t = new THREE.Texture(bm); t.flipY = false;
    } catch (e) {
      const im = new Image(); im.decoding = 'async'; im.src = url; await im.decode();
      t = new THREE.Texture(im);
    }
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = maxAniso;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // ------------------------------------------------------------------------------------------------ shaders
  const LIT = `
    uniform vec3 uL; uniform float uA, uD;
    vec3 lit(vec3 c, vec3 n) { return c * (uA + uD * max(dot(n, uL), 0.0)) * vec3(1.0, 0.997, 0.988); }`;
  const lightU = () => ({ uL: { value: LT }, uA: { value: LIGHT.A }, uD: { value: LIGHT.D } });

  // paper: the map's panels (the print on the front, plain paper behind)
  const paperMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, uBack: { value: PAPER_BACK }, ...lightU() },
    vertexShader: `varying vec2 vUv; varying vec3 vN;
      void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uBack; varying vec2 vUv; varying vec3 vN; ${LIT}
      void main() {
        vec3 n = normalize(vN); vec3 c;
        if (gl_FrontFacing) c = texture2D(map, vUv).rgb; else { c = uBack; n = -n; }
        gl_FragColor = vec4(lit(c, n), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
  });

  // a card: its blank face, the five stars and the avatar printed on it as decals (as R3 prints them), a paper back,
  // rounded corners, a little bend while it flies
  function cardMat(card) {
    const st = CARDS.decals.rects.star, av = CARDS.decals.rects[card.who];
    return new THREE.ShaderMaterial({
      uniforms: {
        face: { value: null }, decals: { value: null }, uBack: { value: PAPER_BACK }, ...lightU(),
        uStarR: { value: card.stars.map((r) => new THREE.Vector4(...r)) }, uStarK: { value: [0, 0, 0, 0, 0] },
        uStarTex: { value: new THREE.Vector4(...st) }, uStarPad: { value: CARDS.decals.starPad },
        uAv: { value: new THREE.Vector3(...card.avatar) }, uAvK: { value: 0 }, uAvA: { value: 0 }, uAvTex: { value: new THREE.Vector4(...av) },
        uBend: { value: 0 }, uHi: { value: 0 }, uSize: { value: new THREE.Vector2(CW, CH) }, uAsp: { value: CARDS.size[0] / CARDS.size[1] },
      },
      vertexShader: `uniform float uBend; uniform vec2 uSize; varying vec2 vUv; varying vec3 vN;
        void main() {
          vUv = uv; vec3 p = position; float x = p.x / (uSize.x * 0.5);
          p.z += uBend * (1.0 - x * x) * uSize.x * 0.5;
          vec3 nr = normalize(vec3(2.0 * uBend * x, 0.0, 1.0));
          vN = normalize(mat3(modelMatrix) * nr);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform sampler2D face, decals; uniform vec3 uBack; uniform vec4 uStarR[5]; uniform float uStarK[5];
        uniform vec4 uStarTex; uniform float uStarPad; uniform vec3 uAv; uniform float uAvK, uAvA; uniform vec4 uAvTex;
        uniform float uHi, uAsp; uniform vec2 uSize; varying vec2 vUv; varying vec3 vN; ${LIT}
        vec4 dec(vec4 r, vec2 l) { return texture2D(decals, vec2(r.x + l.x * r.z, 1.0 - (r.y + l.y * r.w))); }
        void main() {
          vec2 q = abs(vUv - 0.5) * uSize; vec2 e = q - (uSize * 0.5 - ${CR.toFixed(4)});
          if (length(max(e, 0.0)) > ${CR.toFixed(4)}) discard;
          vec3 n = normalize(vN); vec3 c;
          if (gl_FrontFacing) {
            c = texture2D(face, vUv).rgb;
            vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
            for (int i = 0; i < 5; i++) {
              float k = uStarK[i];
              if (k > 0.002) {
                vec4 r = uStarR[i]; vec2 cen = r.xy + r.zw * 0.5;
                vec2 l = (uv - cen) / (r.zw * (1.0 + 2.0 * uStarPad) * k) + 0.5;
                // sampled everywhere (no branch on l: the mip level needs smooth derivatives), kept inside its box
                vec4 s = dec(uStarTex, l); float inb = step(0.0, l.x) * step(l.x, 1.0) * step(0.0, l.y) * step(l.y, 1.0);
                c = mix(c, s.rgb, s.a * inb * clamp(k * 1.6, 0.0, 1.0));
              }
            }
            if (uAvA > 0.002) {
              vec2 d = (uv - uAv.xy) * vec2(1.0, 1.0 / uAsp);
              vec2 l = d / (2.0 * uAv.z * uAvK) + 0.5;
              vec4 s = dec(uAvTex, l); float inb = step(0.0, l.x) * step(l.x, 1.0) * step(0.0, l.y) * step(l.y, 1.0);
              c = mix(c, s.rgb, s.a * inb * uAvA);
            }
          } else { c = uBack; n = -n; }
          gl_FragColor = vec4(lit(c, n) * (1.0 + uHi * 0.035), 1.0);
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide,
    });
  }

  // a piece (pin, miniature): the film's render on a quad facing the camera; it can rise out of the paper (clip)
  const spriteMat = (map) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uAlpha: { value: 1 }, uClip: { value: -1 }, uShift: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uAlpha, uClip, uShift; varying vec2 vUv;
      void main() {
        if (vUv.y < uClip) discard;
        vec2 uv = vUv + vec2(0.0, uShift);              // uShift > 0: the piece is drawn lower, below its quad's foot
        if (uv.y < 0.0 || uv.y > 1.0) discard;
        vec4 c = texture2D(map, uv);
        gl_FragColor = vec4(c.rgb, c.a * uAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  // a rendered shadow laid on the paper (its density in the red channel)
  const shadeMat = (map) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uAlpha: { value: 0 }, uTint: { value: SHADOW } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uAlpha; uniform vec3 uTint; varying vec2 vUv;
      void main() { gl_FragColor = vec4(uTint, texture2D(map, vUv).r * uAlpha); }`,
    transparent: true, depthWrite: false,
  });
  // a soft shape's shadow (a card's, a folded pair's): a rounded rectangle, blurred by how high its caster is.
  // On the bare paper (ground) shadows take the darker of two where they overlap (MAX of premultiplied tint), so the
  // map's pairs never double up; on the map they lie on its panel.
  const softMat = (ground) => new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector2(0.3, 0.2) }, uR: { value: 0.01 }, uBlur: { value: 0.02 }, uAlpha: { value: 0 }, uTint: { value: SHADOW } },
    vertexShader: `uniform vec2 uHalf; uniform float uBlur; varying vec2 vP;
      void main() { vP = position.xy * (uHalf + 2.5 * uBlur); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }`,
    fragmentShader: `uniform vec2 uHalf; uniform float uR, uBlur, uAlpha; uniform vec3 uTint; varying vec2 vP;
      void main() {
        vec2 q = abs(vP) - (uHalf - uR); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR;
        float a = uAlpha * (1.0 - smoothstep(-uBlur, uBlur, d));
        ${ground ? 'gl_FragColor = vec4(uTint * a, a);' : 'gl_FragColor = vec4(uTint, a);'}
      }`,
    transparent: true, depthWrite: false,
    ...(ground ? { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false }
      : {}),
  });

  // ------------------------------------------------------------------------------------------------ the map
  const PM = Array.from({ length: N }, () => new THREE.Matrix4());
  const _a = new THREE.Matrix4(), _b = new THREE.Matrix4();
  function beta(k, T) {
    const t = T - T_OPEN[k];
    if (t <= 0) return BETA_C;
    const a = FOLD[k], over = a - 4.5 * D2R;
    if (t < 0.42) return lerp(BETA_C, over, eOut3(t / 0.42));                // falls open, a little too flat
    return lerp(over, a, ioSine((t - 0.42) / 0.3));                          // and springs back to its fold (R3)
  }
  const pairY = new Float32Array(N / 2 + 1), pairB = new Float32Array(N / 2);
  function setPanels(T) {
    let Y = 0;
    for (let k = 0; k < N / 2; k++) {
      const b = beta(k, T);
      pairY[k] = Y; pairB[k] = b;
      PM[2 * k].copy(MAPM).multiply(_a.makeTranslation(0, Y, 0.004)).multiply(_b.makeRotationX(b));
      PM[2 * k + 1].copy(MAPM).multiply(_a.makeTranslation(0, Y + P * Math.cos(b), 0.004 + P * Math.sin(b))).multiply(_b.makeRotationX(-b));
      Y += 2 * P * Math.cos(b);
    }
    pairY[N / 2] = Y;
  }
  const panelMeshes = [];
  for (let i = 0; i < N; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-MW / 2, 0, 0, MW / 2, 0, 0, MW / 2, P, 0, -MW / 2, P, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, i / N, 1, i / N, 1, (i + 1) / N, 0, (i + 1) / N], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(g, paperMat);
    m.matrixAutoUpdate = false; m.frustumCulled = false;
    scene.add(m); panelMeshes.push(m);
  }
  // a point on the map: panel i, u across (0..1), t along the panel (m); its frame (x across, y along, z up from it)
  function onMap(i, u, t, out = {}) {
    const M = PM[i];
    out.p = (out.p || V3()).set(-MW / 2 + MW * u, t, 0).applyMatrix4(M);
    const e = M.elements;
    out.x = (out.x || V3()).set(e[0], e[1], e[2]).normalize();
    out.y = (out.y || V3()).set(e[4], e[5], e[6]).normalize();
    out.z = (out.z || V3()).set(e[8], e[9], e[10]).normalize();
    return out;
  }
  // which panel is under a world point (seen straight down), and where on it: for the shadows
  const _inv = new THREE.Matrix4();
  function panelUnder(p) {
    _inv.copy(MAPM).invert();
    const l = p.clone().applyMatrix4(_inv);
    if (Math.abs(l.x) > MW / 2 || l.y < 0 || l.y > pairY[N / 2]) return -1;
    for (let k = 0; k < N / 2; k++) {
      if (l.y <= pairY[k + 1]) return 2 * k + (l.y - pairY[k] < P * Math.cos(pairB[k]) ? 0 : 1);
    }
    return -1;
  }
  // the folded pairs' shadows on the bare paper
  const pairSh = [];
  for (let k = 0; k < N / 2; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), softMat(true)); m.frustumCulled = false; m.renderOrder = -5; scene.add(m); pairSh.push(m); }
  const _q = new THREE.Quaternion();
  function setPairShadows() {
    // the light, in the strip's own frame
    _inv.copy(MAPM).invert();
    const kl = KDIR.clone().transformDirection(_inv);
    for (let k = 0; k < N / 2; k++) {
      const b = pairB[k], h = P * Math.sin(b), w = 2 * P * Math.cos(b);
      const off = V3(-kl.x / kl.z * h, -kl.y / kl.z * h, 0);                         // where the ridge's shadow falls
      const m = pairSh[k], u = m.material.uniforms;
      const cx = off.x * 0.5, cy = pairY[k] + w / 2 + off.y * 0.5;
      u.uHalf.value.set(MW / 2 + Math.abs(off.x) * 0.5, w / 2 + Math.abs(off.y) * 0.5 + 0.004);
      u.uR.value = 0.01; u.uBlur.value = 0.016 + 0.2 * h; u.uAlpha.value = 0.2 + 0.1 * Math.min(1, h / 0.4);
      m.matrix.copy(MAPM).multiply(_a.makeTranslation(cx, cy, 0.0005));
      m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true;
    }
  }

  // ------------------------------------------------------------------------------------------------ pins, miniatures
  const SPRITE_G = {};
  function spriteGeo(name) {
    if (SPRITE_G[name]) return SPRITE_G[name];
    const s = SPR[name], Wm = s.w * s.mpp, Hm = s.h * s.mpp;
    const x0 = -s.foot[0] * s.mpp, x1 = x0 + Wm, y1 = s.foot[1] * s.mpp, y0 = y1 - Hm;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return (SPRITE_G[name] = g);
  }
  function shadeGeo(name) {
    // the rendered shadow, unprojected on to the paper: image x is world x, image y down is towards the camera,
    // stretched by 1 / sin(elevation)
    const s = SPR[name].sh, k = 1 / Math.sin(ELEV);
    const x0 = s.x0, x1 = s.x0 + s.w * s.mpp, yTop = -s.y0 * k, yBot = yTop - s.h * s.mpp * k;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, yBot, 0, x1, yBot, 0, x1, yTop, 0, x0, yTop, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }

  // ------------------------------------------------------------------------------------------------ state
  const state = {
    T: 0, target: 0, floor: -1, intro: false, ready: false, visible: false, near: false,
    open: null, openT: [], hover: null, filter: 'all', lastScroll: 0, dir: 1,
  };
  const items = PLACES.map((p) => ({
    p, pin: null, pinSh: null, card: null, cardSh: null, cardShG: null, mini: null, miniSh: null,
    hov: 0, hovTo: 0, o: { v: 0, from: 0, to: 0, t0: 0 }, face: { v: 1, from: 1, to: 1, t0: 0 }, pinOff: { mode: 'on', t0: -9 }, hop: -9,
    mapPose: null,
  }));

  // ------------------------------------------------------------------------------------------------ build
  let built = false;
  async function build() {
    if (built) return; built = true;
    if (!makeRenderer()) { flat(); return; }
    const names = ['pin', 'palm', 'boat', 'tower'];
    const [mapT, decT, ...rest] = await Promise.all([
      tex('map.webp'), tex('decals.webp'),
      ...PLACES.map((p) => tex(`card-${p.id}.webp`)),
      ...names.map((n) => tex(`${n}.webp`)), ...names.map((n) => tex(`${n}-sh.webp`, false)),
    ]).catch(() => [null]);
    if (!mapT) { flat(); return; }
    const faceT = rest.slice(0, 6), sprT = {}, shT = {};
    names.forEach((n, i) => { sprT[n] = rest[6 + i]; shT[n] = rest[10 + i]; });
    paperMat.uniforms.map.value = mapT;
    const cardG = new THREE.PlaneGeometry(CW, CH, 24, 4);
    items.forEach((it, i) => {
      const m = new THREE.Mesh(cardG, cardMat(it.p.card));
      m.material.uniforms.face.value = faceT[i]; m.material.uniforms.decals.value = decT;
      m.frustumCulled = false; m.visible = false; scene.add(m); it.card = m;
      it.cardSh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), softMat(false)); it.cardShG = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), softMat(true));
      for (const s of [it.cardSh, it.cardShG]) { s.frustumCulled = false; s.visible = false; s.matrixAutoUpdate = false; scene.add(s); }
      it.cardShG.renderOrder = -4;
      it.pin = new THREE.Mesh(spriteGeo('pin'), spriteMat(sprT.pin)); it.pin.frustumCulled = false; it.pin.visible = false; scene.add(it.pin);
      it.pinSh = new THREE.Mesh(shadeGeo('pin'), shadeMat(shT.pin)); it.pinSh.frustumCulled = false; it.pinSh.visible = false; it.pinSh.matrixAutoUpdate = false; scene.add(it.pinSh);
      if (it.p.mini) {
        const n = it.p.mini[0];
        it.mini = new THREE.Mesh(spriteGeo(n), spriteMat(sprT[n])); it.mini.frustumCulled = false; it.mini.visible = false; scene.add(it.mini);
        it.miniSh = new THREE.Mesh(shadeGeo(n), shadeMat(shT[n])); it.miniSh.frustumCulled = false; it.miniSh.visible = false; it.miniSh.matrixAutoUpdate = false; scene.add(it.miniSh);
      }
    });
    fit();
    // upload every texture now, while the section is still on its way, not on the frame it first shows
    for (const t of [mapT, decT, ...faceT, ...Object.values(sprT), ...Object.values(shT)]) renderer.initTexture(t);
    // (11 Dec, the speed pass) and its programs linked off the main thread (three's compileAsync), before its first frame
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, cam).catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
    state.ready = true;
    sec.classList.add('is-ready');
    if (reduced) { state.T = state.target = END; state.intro = true; }
    kick();
  }

  // ------------------------------------------------------------------------------------------------ layout
  let W = 1, H = 1, mode = 'side', read = { x: 0, y: 0, w: 300 };
  function placeHead() {
    // desktops: the copy stands in the stage's left column; phones and upright tablets: above the stage
    const side = mqSide.matches;
    if (side && head.parentNode !== col) col.insertBefore(head, col.firstChild);
    if (!side && head.parentNode !== sec) sec.insertBefore(head, track);
    sec.classList.toggle('is-side', side);
  }
  function fit() {
    W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight);
    mode = mqSide.matches ? 'side' : 'stack';
    if (renderer) { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false); }
    cam.aspect = W / H;
    cam.fov = mode === 'side' ? 27 : 39.6;
    // the open map's first eight panels, its pins standing, the miniatures: the camera frames these into its rect
    setPanels(99);
    const pts = [];
    for (let i = 0; i < 8; i++) for (const [u, t] of [[0, 0], [1, 0], [0, P], [1, P]]) pts.push(onMap(i, u, t).p.clone());
    PLACES.forEach((p) => { const f = onMap(p.panel, p.u, PIN_T); pts.push(f.p.clone().add(V3(0, 0, 0.46))); });
    const gut = Math.min(64, Math.max(16, W * 0.044));
    const tray = mode === 'stack' ? col.offsetHeight : 0;
    sec.style.setProperty('--favs-tray', tray + 'px');
    // the deal's framing (room in front for the card being read) and the end's (in close: the map fills the stage)
    const rA = mode === 'side'
      ? { x0: W * 0.44, x1: W - gut * 0.6, y0: Math.max(64, H * 0.07), y1: H * 0.80 }
      : { x0: gut * 0.3, x1: W - gut * 0.3, y0: Math.max(54, H * 0.06), y1: H * (W / H > 0.75 ? 0.62 : 0.6) };
    // (in close, the map's two ends may run off the stage, as the film's does: its pins and cards are what count)
    const rB = mode === 'side'
      ? { x0: W * 0.41, x1: W * 1.07, y0: H * 0.0, y1: H * 0.97 }
      : { x0: -W * 0.13, x1: W * 1.13, y0: Math.max(30, H * 0.03), y1: H - tray - 40 };
    camC = pts.reduce((a, b) => a.add(b), V3()).multiplyScalar(1 / pts.length);
    camA = framing(pts, rA); camB = framing(pts, rB);
    // the reading place: in front of the map, the card as wide as reads well (phones: just above the tray)
    read = mode === 'side'
      ? { w: Math.min(540, W * 0.34), x: W * 0.69, y: H * 0.64 }
      : { w: Math.min(W - 2 * gut * 0.6, Math.max(430, W * 0.56), 600), x: W / 2, y: H - tray - 22 };
    read.h = read.w * CH / CW;
    if (mode === 'stack') read.y -= read.h / 2;
    par.key = ''; setCam(reduced ? 1 : pushK(state.T));
    items.forEach((it) => { it.mapPose = null; });
    kick();
  }
  const pushK = (T) => eInOut((T - PUSH[0]) / (PUSH[1] - PUSH[0]));

  let camA = null, camB = null, camC = V3();
  function framing(pts, r) {
    let d = 12, bb;
    const v = V3();
    for (let it = 0; it < 7; it++) {
      cam.clearViewOffset();
      cam.position.copy(camC).addScaledVector(VIEW, -d); cam.lookAt(camC);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      bb = [1e9, 1e9, -1e9, -1e9];
      for (const p of pts) { v.copy(p).project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); }
      const s = Math.max((bb[2] - bb[0]) / (r.x1 - r.x0), (bb[3] - bb[1]) / (r.y1 - r.y0));
      d *= 0.35 + 0.65 * s;
    }
    return { d, ox: (bb[0] + bb[2]) / 2 - (r.x0 + r.x1) / 2, oy: (bb[1] + bb[3]) / 2 - (r.y0 + r.y1) / 2 };
  }
  // desktops: the camera leans a degree or two with the pointer, so the paper things show their depth
  const par = { x: 0, y: 0, cx: 0, cy: 0, key: '' };
  const _view = V3();
  function setCam(k) {
    if (!camA) return false;
    const key = k.toFixed(5) + par.cx.toFixed(4) + par.cy.toFixed(4);
    if (key === par.key) return false;
    par.key = key;
    const d = lerp(camA.d, camB.d, k);
    const a = par.cx * 1.6 * D2R, e = ELEV - par.cy * 1.1 * D2R;
    _view.set(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), -Math.sin(e));
    cam.position.copy(camC).addScaledVector(_view, -d); cam.lookAt(camC);
    cam.setViewOffset(W, H, lerp(camA.ox, camB.ox, k), lerp(camA.oy, camB.oy, k), W, H);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    readPose(); tossPose();
    return true;
  }

  // the reading pose: facing the camera, a little tipped back, read.w px wide at (read.x, read.y)
  const RP = { p: V3(), q: new THREE.Quaternion() }, TP = { p: V3(), q: new THREE.Quaternion() };
  function poseAt(x, y, w, out) {
    const fwd = cam.getWorldDirection(V3());
    const dv = CW * H / (2 * w * Math.tan(cam.fov * D2R / 2));
    const n = V3((x / W) * 2 - 1, -(y / H) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    out.p.copy(cam.position).addScaledVector(n, dv / n.dot(fwd));
    return out;
  }
  function readPose() {
    poseAt(read.x, read.y, read.w, RP);
    RP.q.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0.05, -0.035)));
  }
  function tossPose() {
    // from our side: below the screen, nearer, face down
    poseAt(read.x + read.w * 0.18, H + read.h * 0.95, read.w * 1.25, TP);
    TP.q.copy(RP.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(2.7, 0.35, 0.5)));
  }
  // where card k lies on the map
  function mapPose(it) {
    const p = it.p, f = onMap(p.panel, p.u, CARD_T);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.x, f.y, f.z)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), p.yaw));
    return { p: f.p.clone().addScaledVector(f.z, 0.0045), q, n: f.z.clone() };
  }

  // ------------------------------------------------------------------------------------------------ the scene at T
  const _v = V3(), _w = V3(), _q2 = new THREE.Quaternion();
  const now = () => performance.now() / 1000;
  function tween(o, t) { const u = clamp((t - o.t0) / (o.dur || 0.7)); o.v = lerp(o.from, o.to, eInOut(u)); return u < 1; }
  let busy = false;   // something time-based is still moving

  // a pin's drop: from above the frame, gravity, the film's squash and one small bounce
  function dropCurve(t, h0 = 4.2, fall = 0.34) {
    if (t < 0) return { z: h0, s: 0, a: 0 };
    if (t < fall) { const u = t / fall; return { z: h0 * (1 - u * u), s: -0.05 * u, a: sstep(0, 0.3, u) }; }
    const v = t - fall;
    return { z: v < 0.2 ? 0.035 * Math.sin(Math.PI * v / 0.2) : 0, s: 0.11 * Math.exp(-v / 0.085) * Math.cos(2 * Math.PI * v / 0.24), a: 1 };
  }
  function billboard(mesh, foot, scale = 1, sq = 0) {
    // stand a piece at its foot facing the camera, drawn a little nearer so the paper in front never clips it
    _v.copy(foot).sub(cam.position); const d = _v.length(), pull = Math.min(0.35, d * 0.05);
    mesh.position.copy(foot).addScaledVector(_v.normalize(), -pull);
    mesh.quaternion.copy(cam.quaternion);
    const k = scale * (d - pull) / d;
    mesh.scale.set(k * (1 + sq * 0.55), k * (1 - sq), 1);
  }
  function layShadow(mesh, frame, at, alpha) {
    // the rendered shadow on the paper at its foot: image right = world x, image up = away from the camera
    const x = V3(1, 0, 0).projectOnPlane(frame.z).normalize(), y = frame.z.clone().cross(x).normalize();
    mesh.matrix.makeBasis(x, y, frame.z).setPosition(at.x, at.y, at.z + 0.0);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.material.uniforms.uAlpha.value = alpha;
    mesh.visible = alpha > 0.003;
  }

  function compose() {
    const T = state.T, tn = now();
    busy = false;
    par.cx += (par.x - par.cx) * 0.07; par.cy += (par.y - par.cy) * 0.07;
    if (Math.abs(par.x - par.cx) + Math.abs(par.y - par.cy) > 0.002) busy = true;
    setCam(reduced ? 1 : pushK(T));
    setPanels(Math.min(T, 99));
    panelMeshes.forEach((m, i) => { m.matrix.copy(PM[i]); m.matrixWorldNeedsUpdate = true; });
    setPairShadows();
    const all = T >= END - 0.02;
    let saved = 0;
    items.forEach((it) => {
      const p = it.p, k = p.k, tau = T - S(k);
      const frame = onMap(p.panel, p.u, PIN_T);
      it.mapPose = mapPose(it);
      // ---- interaction tweens
      if (tween(it.o, tn)) busy = true;
      if (tween(it.face, tn)) busy = true;
      it.hov += (it.hovTo - it.hov) * 0.2; if (Math.abs(it.hovTo - it.hov) > 0.002) busy = true;
      const o = it.o.v, faceDown = 1 - it.face.v;
      // ---- the card
      const m = it.card, U = m.material.uniforms;
      let pos = _v, q = _q2, bend = 0;
      if (tau < 0) { m.visible = false; it.cardSh.visible = it.cardShG.visible = false; }
      else {
        if (tau < TAU.toss) {
          const u = tau / TAU.toss;
          pos.copy(TP.p).lerp(RP.p, eOutBack(u, 1.05));
          q.copy(TP.q).slerp(RP.q, eOut3(Math.min(1, u * 1.2)));
          bend = 0.09 * Math.sin(Math.PI * u);
        } else if (tau < TAU.fly0) {
          pos.copy(RP.p); q.copy(RP.q);
          const v = tau - TAU.stamp;                                       // the stamp's thump: the card gives a little
          if (v > 0) { const th = Math.exp(-v / 0.07) * Math.sin(Math.PI * Math.min(1, v / 0.14)); pos.addScaledVector(cam.getWorldDirection(_w), 0.02 * th); q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -0.05 * th)); }
        } else if (tau < TAU.fly1) {
          const u = (tau - TAU.fly0) / (TAU.fly1 - TAU.fly0), e = eInOut(u);
          const a = RP.p, b = it.mapPose.p;
          const c1 = a.clone().add(V3(0, 0.25, 0.5)), c2 = b.clone().addScaledVector(it.mapPose.n, 0.9).add(V3(-0.15, -0.35, 0));
          const iu = 1 - e;
          pos.set(0, 0, 0).addScaledVector(a, iu * iu * iu).addScaledVector(c1, 3 * iu * iu * e).addScaledVector(c2, 3 * iu * e * e).addScaledVector(b, e * e * e);
          q.copy(RP.q).slerp(it.mapPose.q, sstep(0.05, 0.9, u));
          bend = -0.08 * Math.sin(Math.PI * u);
        } else {
          pos.copy(it.mapPose.p); q.copy(it.mapPose.q);
          const v = tau - TAU.fly1;
          if (v < 0.25) pos.addScaledVector(it.mapPose.n, 0.014 * Math.sin(Math.PI * v / 0.25) * (1 - v / 0.25));
          // opened (read again): back up to the reading place along an arc
          if (o > 0.001) {
            const e = o, a = pos.clone(), b = RP.p;
            const c1 = a.clone().addScaledVector(it.mapPose.n, 0.8), c2 = b.clone().add(V3(0, 0.2, 0.35));
            const iu = 1 - e;
            pos.set(0, 0, 0).addScaledVector(a, iu * iu * iu).addScaledVector(c1, 3 * iu * iu * e).addScaledVector(c2, 3 * iu * e * e).addScaledVector(b, e * e * e);
            q.slerp(RP.q, sstep(0.1, 0.95, e));
            bend = -0.06 * Math.sin(Math.PI * e);
          }
          // a list it is not in: it turns face down where it lies (and lifts a little to turn)
          if (faceDown > 0.001) {
            pos.addScaledVector(it.mapPose.n, 0.16 * Math.sin(Math.PI * faceDown));
            q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI * eInOut(faceDown)));
          }
          if (it.hov > 0.001 && o < 0.5) pos.addScaledVector(it.mapPose.n, 0.03 * it.hov);
          saved++;
        }
        m.visible = true;
        m.position.copy(pos); m.quaternion.copy(q);
        U.uBend.value = bend;
        U.uHi.value = it.hov;
        for (let i = 0; i < 5; i++) { const ts = tau - (TAU.star0 + TAU.starDt * i); U.uStarK.value[i] = ts <= 0 ? 0 : eOutBack(ts / 0.2, 2.2); }
        const vs = tau - TAU.stamp;
        if (vs < -0.18) { U.uAvA.value = 0; U.uAvK.value = 1; }
        else if (vs < 0) { const u = (vs + 0.18) / 0.18; U.uAvA.value = sstep(0, 0.5, u); U.uAvK.value = lerp(1.9, 1, eIn2(u)); }
        else { U.uAvA.value = 1; U.uAvK.value = 1 - 0.07 * Math.exp(-vs / 0.06) * Math.sin(Math.PI * Math.min(1, vs / 0.1)); }
        // its shadow: under it along the light, on the map's panel or the bare paper; softer and fainter the higher it is
        const below = panelUnder(pos);
        let plane = below >= 0 ? onMap(below, 0.5, 0) : { p: V3(0, 0, 0), z: V3(0, 0, 1) };
        const n = plane.z, dd = (pos.clone().sub(plane.p)).dot(n), dn = KDIR.dot(n);
        const h = Math.max(0, dd);
        const hit = pos.clone().addScaledVector(KDIR, -dd / dn);
        const a = 0.36 * (1 - sstep(0.25, 1.6, h));
        const sh = below >= 0 ? it.cardSh : it.cardShG, other = below >= 0 ? it.cardShG : it.cardSh;
        other.visible = false;
        if (a > 0.004) {
          const cx = V3(1, 0, 0).applyQuaternion(q), cy = V3(0, 1, 0).applyQuaternion(q);
          const px = cx.clone().addScaledVector(KDIR, -cx.dot(n) / dn), py = cy.clone().addScaledVector(KDIR, -cy.dot(n) / dn);
          const ax = px.clone().projectOnPlane(n).normalize(), ay = n.clone().cross(ax).normalize();
          const su = sh.material.uniforms;
          su.uHalf.value.set(CW / 2 * px.length() * (1 - 0.0), CH / 2 * Math.max(0.15, Math.abs(py.dot(ay))));
          su.uR.value = 0.012; su.uBlur.value = 0.006 + 0.16 * h; su.uAlpha.value = a;
          sh.matrix.makeBasis(ax, ay, n).setPosition(hit.x + n.x * 0.0012, hit.y + n.y * 0.0012, hit.z + n.z * 0.0012);
          sh.matrixWorldNeedsUpdate = true; sh.visible = true;
        } else sh.visible = false;
      }
      // ---- its pin
      const pt = T - p.tPin;
      const dc = dropCurve(pt);
      let z = dc.z, sq = dc.s, alpha = dc.a;
      const under = tau >= TAU.fly1 && o < 0.5 && faceDown < 0.5;               // its card lies under it
      // the pin lets its card in: lifts as the card comes, pins it down as it lands
      const hv = tau - TAU.hop0;
      if (hv > 0 && hv < 0.75) {
        const up = 0.13;
        if (hv < 0.3) z += up * eOut3(hv / 0.3);
        else if (hv < 0.36) z += up * (1 - eIn2((hv - 0.3) / 0.06));
        else { const v = hv - 0.36; sq += 0.1 * Math.exp(-v / 0.08) * Math.cos(2 * Math.PI * v / 0.22); }
      }
      // a hop when its card is taken up or put back (real time)
      const hp = tn - it.hop;
      if (hp >= 0 && hp < 0.7) { busy = true; z += 0.12 * Math.sin(Math.PI * clamp(hp / 0.32)) * (hp < 0.32 ? 1 : 0); if (hp > 0.32) { const v = hp - 0.32; sq += 0.09 * Math.exp(-v / 0.08) * Math.cos(2 * Math.PI * v / 0.22); } }
      // the lists: off, it flies up and away; on again, it drops as it did the first time
      const po = it.pinOff, pv = tn - po.t0;
      if (po.mode === 'off') { if (pv < 0.5) busy = true; z += 5 * eIn2(pv / 0.42); alpha *= 1 - sstep(0.25, 0.42, pv); }
      else if (pv < 1.0) { busy = true; const d2 = dropCurve(pv, 3.2, 0.32); z += d2.z; sq += d2.s; alpha *= d2.a; }
      z += 0.035 * it.hov;
      const foot = frame.p.clone().addScaledVector(frame.z, (under ? 0.0055 : 0) + z);
      if (pt < 0 || alpha < 0.002) { it.pin.visible = false; it.pinSh.visible = false; }
      else {
        it.pin.visible = true; billboard(it.pin, foot, 1, sq);
        it.pin.material.uniforms.uAlpha.value = alpha;
        // its shadow, at its foot; when it is up in the air, along the light and fading
        const at = frame.p.clone().addScaledVector(frame.z, under ? 0.0075 : 0.0012).add(V3(KDIR.x / -KDIR.z * z, KDIR.y / -KDIR.z * z, 0));
        layShadow(it.pinSh, frame, at, 0.62 * Math.pow(clamp(1 - z / 1.1), 2) * alpha);
      }
      // ---- its miniature: rises out of the map beside it as it lands (0.46 s, a soft pop)
      if (it.mini) {
        const [, pi, mu, mt] = p.mini;
        const mf = onMap(pi, mu, mt);
        const r = (T - p.tPin - 0.34 - 0.03) / 0.46;
        if (r <= 0) { it.mini.visible = false; it.miniSh.visible = false; }
        else {
          const e = eOutBack(r, 1.3);
          it.mini.visible = true; billboard(it.mini, mf.p, 1, 0);
          // the piece slides up through the foot of its own picture (its lowest point on the paper), overshooting a hair
          it.mini.material.uniforms.uShift.value = 1 - e;
          layShadow(it.miniSh, mf, mf.p.clone().addScaledVector(mf.z, 0.0012), 0.6 * sstep(0.2, 1, r));
        }
      }
    });
    // the list: a slot fills as its card lands; the slots and the lists answer once all six are in
    if (saved !== state.saved || all !== state.all) {
      state.saved = saved;
      if (all !== state.all) {
        state.all = all; sec.classList.toggle('is-done', all);
        if (!all) { closeCard(); if (state.filter !== 'all') setFilter('all'); }
      }
      slots.forEach((s) => { const it = items.find((x) => x.p.id === s.dataset.id); const on = T >= LANDED(it.p.k); s.classList.toggle('is-in', on); s.querySelector('button').disabled = !(on && all); });
      tabs.forEach((t) => { t.disabled = !all; const n = t.querySelector('i'); const l = t.dataset.list; n.textContent = String(items.filter((x) => (l === 'all' || x.p.list === l) && T >= LANDED(x.p.k)).length); });
      if (countEl) countEl.textContent = String(saved);
    }
  }

  // ------------------------------------------------------------------------------------------------ the loop
  let raf = 0, last = 0;
  function frame(ts) {
    raf = 0;
    if (!state.visible) { kick(); return; }
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    // the clock follows the scroll at the film's pace: never faster than 2.6x, never slower than 0.6x
    let tgt = Math.max(state.target, state.floor);
    if (state.intro && !state.hold) tgt = Math.max(tgt, INTRO);
    const diff = tgt - state.T;
    if (Math.abs(diff) > 1e-4) {
      const sp = clamp(Math.abs(diff) * 3.0, 0.6, 2.6);
      state.T += Math.sign(diff) * Math.min(Math.abs(diff), sp * dt);
    }
    if (state.floor > 0 && state.target >= state.floor) state.floor = -1;
    compose();
    renderer.render(scene, cam);
    const moving = Math.abs(tgt - state.T) > 1e-4 || busy;
    if (moving) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (!state.ready || raf) return;
    // off screen nothing needs to be seen moving: the clock goes straight to where the scroll says
    if (!state.visible) {
      if (state.intro || state.target > 0) { state.T = Math.max(state.target, state.floor, state.intro ? INTRO : 0); state.floor = -1; compose(); renderer.render(scene, cam); }
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------------------------------------ scroll
  const mqSide = matchMedia('(min-width: 1101px) and (min-aspect-ratio: 11/10)');
  placeHead();
  const ST = window.ScrollTrigger;
  let idle = 0;
  function onScroll(prog) {
    if (reduced) return;
    const t = lerp(C0 - 0.05, END, clamp(prog / 0.93));
    state.dir = t >= state.target ? 1 : -1;
    if (state.dir < 0) state.floor = -1;
    state.target = prog <= 0 ? Math.min(state.target, C0 - 0.05) : t;
    if (state.open && Math.abs(t - state.lastScroll) > 0.12) closeCard();
    // when the scroll stops, let the clock come to rest at the next quiet moment (a card being read, or landed)
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (state.dir > 0) { const r = restFor(state.target); if (r > 0) { state.floor = r; kick(); } }
      state.lastScroll = state.target;
    }, 140);
    kick();
  }
  if (ST && !reduced) {
    ST.create({ trigger: track, start: 'top top', end: 'bottom bottom', onUpdate: (s) => onScroll(s.progress), onRefresh: (s) => onScroll(s.progress) });
  }
  // the intro plays by itself as the stage comes into view; load when it is near
  const ioNear = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { state.near = true; build(); ioNear.disconnect(); } }, { rootMargin: '150% 0px' });
  ioNear.observe(sec);
  const ioVis = new IntersectionObserver((en) => {
    en.forEach((e) => {
      state.visible = e.isIntersecting;
      if (e.isIntersecting && e.intersectionRatio > 0.3 && !state.intro) { state.intro = true; state.target = Math.max(state.target, INTRO); }
    });
    kick();
  }, { threshold: [0, 0.3, 0.6] });
  ioVis.observe(stage);
  addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // ------------------------------------------------------------------------------------------------ interaction
  function openCard(id) {
    if (!state.all) return;
    if (state.open === id) { closeCard(); return; }
    if (state.open) closeCard(true);
    const it = items.find((x) => x.p.id === id);
    if (!it || it.face.to < 1) return;
    state.open = id;
    it.o = { v: it.o.v, from: it.o.v, to: 1, t0: now(), dur: reduced ? 0.001 : 0.75 };
    it.hop = reduced ? -9 : now();
    slots.forEach((s) => s.classList.toggle('is-open', s.dataset.id === id));
    sec.classList.add('is-reading');
    kick();
  }
  function closeCard(quick) {
    if (!state.open) return;
    const it = items.find((x) => x.p.id === state.open);
    state.open = null;
    it.o = { v: it.o.v, from: it.o.v, to: 0, t0: now(), dur: reduced ? 0.001 : quick ? 0.55 : 0.7 };
    it.hop = reduced ? -9 : now() + (quick ? 0.4 : 0.52);
    slots.forEach((s) => s.classList.remove('is-open'));
    sec.classList.remove('is-reading');
    kick();
  }
  function setFilter(l) {
    if (l === state.filter) return;
    closeCard(true);
    state.filter = l;
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.list === l)));
    const tn = now();
    items.forEach((it, i) => {
      const on = l === 'all' || it.p.list === l, was = it.face.to === 1;
      if (on === was) return;
      const delay = reduced ? 0 : 0.07 * i;
      it.face = { v: it.face.v, from: it.face.v, to: on ? 1 : 0, t0: tn + (on && !reduced ? 0.12 + delay : delay), dur: reduced ? 0.001 : 0.62 };
      it.pinOff = { mode: on ? 'on' : 'off', t0: reduced ? tn - 9 : on ? tn + delay + 0.55 : tn + delay };
    });
    slots.forEach((s) => s.classList.toggle('is-out', !(l === 'all' || s.dataset.list === l)));
    kick();
  }
  slots.forEach((s) => {
    const b = s.querySelector('button');
    b.addEventListener('click', () => openCard(s.dataset.id));
    b.addEventListener('pointerenter', () => { const it = items.find((x) => x.p.id === s.dataset.id); if (it && state.all) { it.hovTo = 1; kick(); } });
    b.addEventListener('pointerleave', () => { items.forEach((x) => { x.hovTo = 0; }); kick(); });
  });
  tabs.forEach((t) => t.addEventListener('click', () => setFilter(t.dataset.list)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.open) closeCard(); });

  // the canvas: what is under the pointer (a card lying on the map, or its pin)
  const _p = V3();
  function hit(x, y) {
    if (!state.ready || !state.all) return null;
    let best = null, bd = 1e9;
    for (const it of items) {
      if (it.face.to < 1) continue;
      const m = it.card;
      if (!m.visible) continue;
      // the card's four corners on screen: inside?
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { _p.set(a * CW / 2, b * CH / 2, 0).applyQuaternion(m.quaternion).add(m.position).project(cam); return [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H, _p.z]; });
      let inside = false;
      for (let i = 0, j = 3; i < 4; j = i++) { const [xi, yi] = cs[i], [xj, yj] = cs[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
      // or its pin
      _p.copy(it.pin.position).project(cam);
      const px = (_p.x + 1) / 2 * W, py = (1 - _p.y) / 2 * H;
      const pr = Math.abs(it.pin.scale.y) * 0.45 / (cam.position.distanceTo(it.pin.position) * Math.tan(cam.fov * D2R / 2)) * H / 2;
      const onPin = Math.abs(x - px) < pr * 0.5 && y < py && y > py - pr;
      if (inside || onPin) { const dz = cs[0][2]; if (it.p.id === state.open || dz < bd) { bd = dz; best = it; if (it.p.id === state.open) break; } }
    }
    return best;
  }
  const evXY = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointermove', (e) => {
    if (!fine) return;
    const it = hit(...evXY(e));
    items.forEach((x) => { x.hovTo = x === it && !state.open ? 1 : 0; });
    cv.style.cursor = it ? 'pointer' : '';
    slots.forEach((s) => s.classList.toggle('is-hot', !!it && s.dataset.id === it.p.id));
    kick();
  });
  if (fine && !reduced) {
    addEventListener('pointermove', (e) => {
      if (!state.visible || !state.ready) return;
      par.x = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1); par.y = clamp((e.clientY / innerHeight - 0.5) * 2, -1, 1);
      kick();
    }, { passive: true });
  }
  cv.addEventListener('pointerleave', () => { items.forEach((x) => { x.hovTo = 0; }); slots.forEach((s) => s.classList.remove('is-hot')); kick(); });
  cv.addEventListener('click', (e) => {
    const it = hit(...evXY(e));
    if (it) openCard(it.p.id); else closeCard();
  });

  // ------------------------------------------------------------------------------------------------ resize
  mqSide.addEventListener('change', () => { placeHead(); if (state.ready) fit(); ST && ST.refresh(); });
  new ResizeObserver(() => { if (state.ready) fit(); }).observe(stage);

  // test hooks
  window.__favs = { state, items, setT: (t) => { state.T = state.target = t; state.floor = -1; state.intro = true; state.hold = true; kick(); }, END, INTRO, S, openCard, setFilter,
    at: (id) => { const it = items.find((x) => x.p.id === id); const v = it.card.position.clone().project(cam); const r = cv.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * W, r.top + (1 - v.y) / 2 * H]; },
    dbg: () => items.map((it) => ({ id: it.p.id, card: it.card.visible, sh: it.cardSh.visible, shG: it.cardShG.visible, shGp: it.cardShG.matrix.elements.slice(12, 15).map((v) => +v.toFixed(2)), a: +it.cardShG.material.uniforms.uAlpha.value.toFixed(3) })) };
}
