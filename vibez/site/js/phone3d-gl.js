// VIBEZ · Paper Studio · the phones' studio: ONE WebGL context draws the body of every phone on the page.
// Loaded by js/phone3d.js only when a phone first comes near the screen (three.js is the hero's own copy, cached).
//
// The phone is the film's own (storyboard/tools/v7/devices.py phone(): continuous squircle corners p = 2.7, a pale
// champagne satin metal band, dark glass, the pill), in modern iPhone proportions (71.5 x 148.6 x 8.25 mm, a 1.3 mm
// rounded rim and an even 1.6 mm bezel) so the app's screenshots (644 x 1400) sit on the glass without a crop.
// Only the body is drawn here: the band, the rims, the black glass round the screen, the side buttons. The screen
// itself stays a DOM element (the page's own <img>/<video>), turned in CSS 3D by the same pose, so it is as crisp
// as the page and plays whatever the films put on it.
//
// Pivot: the front glass plane (z = 0), so at rest the phone's face is exactly the element's box.
// Units: 1 = 100 mm.  Light: the film's warm studio (key soft box high front-left, the paper's warm bounce from
// below, two thin strips behind that draw a crisp line down whichever side band turns to the light).
import * as THREE from '../../assets/vendor/three.module.min.js';

export const G = { W: 0.715, H: 1.486, T: 0.0825, RC: 0.118, RIM: 0.013, BZ: 0.016 };

// the film's outline: corners are superellipse quadrants (devices.py squircle), CCW from the bottom right
function squircle(w, h, r, n = 26, p = 2.7) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
  const e = 2 / p, pts = [];
  for (const [cx, cy, a0] of [[w / 2 - r, -h / 2 + r, -90], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180]]) {
    for (let k = 0; k <= n; k++) {
      const a = (a0 + 90 * k / n) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      pts.push([cx + r * Math.sign(c) * Math.abs(c) ** e, cy + r * Math.sign(s) * Math.abs(s) ** e]);
    }
  }
  const out = [pts[0]];
  for (const q of pts.slice(1)) { const l = out[out.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-6) out.push(q); }
  const f = out[0], l = out[out.length - 1]; if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) out.pop();
  return out;
}

// the body: the outline extruded back from z = 0 to -T, its front and back rims rounded (radius RIM), the flat band
// between; groups 0 front glass, 1 band + rims, 2 back
function bodyGeometry() {
  const { W, H, T, RC, RIM } = G;
  const pts = squircle(W, H, RC), n = pts.length;
  const nrm = pts.map((p, i) => {                                  // outward normals from the neighbours
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty);
    return [ty / l, -tx / l];
  });
  const S = 9, rings = [];                                         // [inset d, z, normal: outward weight, z weight]
  for (let k = 0; k <= S; k++) { const a = Math.PI / 2 * k / S; rings.push([RIM - RIM * Math.sin(a), -RIM + RIM * Math.cos(a), Math.sin(a), Math.cos(a)]); }
  for (let k = 0; k <= S; k++) { const b = Math.PI / 2 * k / S; rings.push([RIM - RIM * Math.cos(b), -(T - RIM) - RIM * Math.sin(b), Math.cos(b), -Math.sin(b)]); }
  const R = rings.length, pos = [], nor = [], idx = [];
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[i], [nx, ny] = nrm[i];
    for (const [d, z, cn, cz] of rings) { pos.push(px - nx * d, py - ny * d, z); nor.push(nx * cn, ny * cn, cz); }
  }
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (let j = 0; j < R - 1; j++) {
      const A = i * R + j, B = i2 * R + j, C = i2 * R + j + 1, D = i * R + j + 1;
      idx.push(A, C, B, A, D, C);
    }
  }
  const bandCount = idx.length;
  // front cap: the glass, a fan inside the rim's inner edge
  let base = pos.length / 3;
  pos.push(0, 0, 0); nor.push(0, 0, 1);
  for (let i = 0; i < n; i++) { const [px, py] = pts[i], [nx, ny] = nrm[i]; pos.push(px - nx * RIM, py - ny * RIM, 0); nor.push(0, 0, 1); }
  const glassStart = idx.length;
  for (let i = 0; i < n; i++) idx.push(base, base + 1 + i, base + 1 + (i + 1) % n);
  const glassCount = idx.length - glassStart;
  // back cap (never quite seen; it keeps the silhouette honest)
  base = pos.length / 3;
  pos.push(0, 0, -T); nor.push(0, 0, -1);
  for (let i = 0; i < n; i++) { const [px, py] = pts[i], [nx, ny] = nrm[i]; pos.push(px - nx * RIM, py - ny * RIM, -T); nor.push(0, 0, -1); }
  const backStart = idx.length;
  for (let i = 0; i < n; i++) idx.push(base, base + 1 + (i + 1) % n, base + 1 + i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.addGroup(glassStart, glassCount, 0);
  geo.addGroup(0, bandCount, 1);
  geo.addGroup(backStart, idx.length - backStart, 2);
  return geo;
}

function buildPhone() {
  const { W, H, T, RIM } = G;
  const band = new THREE.MeshPhysicalMaterial({ color: '#E6DED2', metalness: 0.9, roughness: 0.27, clearcoat: 0.25, clearcoatRoughness: 0.12 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0A1112', metalness: 0, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.5 });
  const back = new THREE.MeshPhysicalMaterial({ color: '#EDE6DA', metalness: 0, roughness: 0.4 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(bodyGeometry(), [glass, band, back]));
  // side buttons, as the film's (left: action, volume up, volume down; right: power), proud of the band by 0.45 mm
  const btn = new THREE.MeshPhysicalMaterial({ color: '#E2D9CB', metalness: 0.9, roughness: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.15 });
  const r = (T - 2 * RIM - 0.008) / 2, sx = 0.34, k = H / 1.47;
  for (const [side, y, l] of [[-1, 0.47, 0.06], [-1, 0.33, 0.12], [-1, 0.18, 0.12], [1, 0.27, 0.21]]) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, l * k - 2 * r), 6, 16), btn);
    m.scale.set(sx, 1, 1);
    m.position.set(side * (W / 2 + 0.0045 - r * sx), y * k, -T / 2);
    g.add(m);
  }
  return g;
}

// the studio, as seen by the phone's metal and glass: a warm dim room, the key soft box, the paper below
function studioEnvironment(renderer) {
  const env = new THREE.Scene();
  const lit = (hex, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide });
  // a light paper room (the band is pale satin metal: it should read light, as the film's does)
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#B9AC9B').multiplyScalar(0.85), side: THREE.BackSide }));
  env.add(room);
  const panel = (w, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); return m; };
  panel(26, 26, lit('#EFE5D4', 1.35), 0, -6, 0).lookAt(0, 10, 0);   // the paper floor, lit: the warm bounce
  panel(7, 5, lit('#FFF3E2', 6.0), -6.5, 6, 6.5);                    // key: high front-left (the film's)
  panel(5, 7, lit('#FFF7EE', 1.6), 8, 1, 5);                         // soft fill, front-right
  panel(14, 10, lit('#F6ECDD', 1.25), 0, 10, 0);                     // ceiling
  panel(9, 7, lit('#1A1613', 1.0), 0, 0.6, 11);                      // a black flag behind the lens: the glass stays deep
  panel(3.2, 9, lit('#3A332D', 1.0), -7, 0.5, -6);                   // dark cards behind each side: the band's shading
  panel(3.2, 9, lit('#3A332D', 1.0), 7, 0.5, -6);
  panel(0.55, 9, lit('#FFFFFF', 8.0), -3.2, 0.5, -9);                // strips behind: a crisp line down a turned band
  panel(0.55, 9, lit('#FFF8F0', 5.0), 3.2, 0.5, -9);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.012).texture;
  pm.dispose();
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

// createStudio(): { draw(view), lost, dispose }.  view = { ctx, w, h } (the target canvas in device px) + { cw, ch }
// (its CSS size) + { ew } (the phone's width in CSS px) + { P } (the CSS perspective, px) + { rx, ry } (the pose)
// + { ex, ey } (the environment's turn, for phones that hold still while the light moves)
export function createStudio({ onLost } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  // (11 Dec, the speed pass) the context is asked for here, with three's own attributes, and handed to three: where it is
  // refused (WebGL drawn in software: no GPU) the caller's fallback takes over quietly; three would log the refusal as an error
  const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no WebGL2 here (or only in software)');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(true);
  const st = { lost: false };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); st.lost = true; onLost?.(); }, false);

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const phone = buildPhone();
  phone.rotation.order = 'YXZ';
  scene.add(phone);
  const cam = new THREE.PerspectiveCamera(20, 0.5, 0.1, 100);
  let gw = 0, gh = 0;

  // the drawing buffer: as large as the largest phone near the screen, no larger (every copy snapshots all of it)
  function fit(w, h) {
    if (st.lost || (w === gw && h === gh) || !w || !h) return;
    gw = w; gh = h; renderer.setSize(gw, gh, false);
  }
  // (12 Dec) v.s: drawn at that scale of the canvas and stretched to it on the copy (js/phone3d.js: on phones, while a
  // phone moves; it is drawn again at full size once it rests)
  function draw(v) {
    if (st.lost) return false;
    const s = v.s || 1, rw = s < 1 ? Math.max(1, Math.round(v.w * s)) : v.w, rh = s < 1 ? Math.max(1, Math.round(v.h * s)) : v.h;
    if (rw > gw || rh > gh) fit(Math.max(gw, rw), Math.max(gh, rh));
    renderer.setViewport(0, 0, rw, rh);
    renderer.setScissor(0, 0, rw, rh);
    const k = v.ew / G.W;                                          // CSS px per unit
    const dist = v.P / k;
    cam.fov = 2 * Math.atan(v.ch / 2 / v.P) * 180 / Math.PI;
    cam.aspect = v.cw / v.ch;
    cam.position.set(0, 0, dist);
    cam.near = dist * 0.5; cam.far = dist * 2;
    cam.updateProjectionMatrix();
    phone.rotation.set(v.rx, v.ry, v.rz || 0);                    // (rz: a roll, only where a page drives a phone)
    scene.environmentRotation.set(v.ey || 0, v.ex || 0, 0);
    renderer.render(scene, cam);
    v.ctx.clearRect(0, 0, v.w, v.h);
    v.ctx.drawImage(canvas, 0, gh - rh, rw, rh, 0, 0, v.w, v.h);   // the viewport is the buffer's lower left
    return true;
  }
  // first frame: compile the programs now, not on the first scroll that needs them
  // (11 Dec, the speed pass) and link them off the main thread where the browser can (three's compileAsync,
  // KHR_parallel_shader_compile): ready resolves once they are done (at the latest 2.5 s on); js/phone3d.js shows the
  // CSS phones (the same pose) until then, instead of a first draw that waited on the link in one long task
  const ready = renderer.compileAsync
    ? Promise.race([renderer.compileAsync(scene, cam).catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve(renderer.compile(scene, cam));
  return {
    draw, fit, canvas, ready,
    get lost() { return st.lost; },
    dispose() { renderer.dispose(); scene.environment?.dispose(); },
  };
}
