// The Façade: one WebGL2 canvas that draws a building elevation at night and by day,
// with every window textured from ONE video (the 4×2 film atlas).
// Everything is a single full-screen fragment shader: wall, cornice, string courses,
// sills, rounded windows with a warm inner frame light, the films inside, the night
// glow spilling onto the sills, and the light wave that turns night into day.

const MAXC = 48;

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 R;      // css px
uniform float D;     // device pixel ratio
uniform float T;     // seconds
uniform sampler2D A; // atlas video 1440x1280, 4x2 tiles
uniform vec4 G;      // grid origin x,y + pitch x,y
uniform vec4 GN;     // cols, rows
uniform vec4 WR;     // window rect inside a cell: ox, oy, w, h
uniform vec2 RF;     // corner radius, frame width
uniform vec4 C1[${MAXC}]; // light, tile, hover, empty   (light < -0.5: blind cell)
uniform vec4 C2[${MAXC}]; // crop cx, cy, zoom, seed
uniform vec4 B;      // building: x0, top, x1, bottom
uniform vec4 W;      // wave: cx, cy, radius, softness
uniform vec2 WG;     // wave front glow, impact flash
uniform float DIM;   // the room dims while a window is open
uniform vec2 M;      // pointer parallax -1..1
uniform vec4 PIN;    // pin contact x, y, shadow alpha, width
uniform vec4 PANEL;  // blind panel rect x0,y0,x1,y1
uniform float ARCH;  // top floor: round-arched windows

vec3 hx(float r, float g, float b){ return vec3(r,g,b)/255.0; }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
// rounded box with per-corner radii (y down): r = (bottom-right, top-right, bottom-left, top-left)
float sdRB(vec2 p, vec2 b, vec4 r){ r.xy = (p.x > 0.0) ? r.xy : r.zw; r.x = (p.y > 0.0) ? r.x : r.y;
  vec2 q = abs(p) - b + r.x; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x; }
float sdBox(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q,0.0)) + min(max(q.x,q.y),0.0); }

void main(){
  vec2 p = vec2(gl_FragCoord.x, R.y*D - gl_FragCoord.y) / D;
  float aa = 0.75;

  // ---- light wave ------------------------------------------------------
  float dw = length(p - W.xy);
  float day = 1.0 - smoothstep(W.z - W.w, W.z, dw);
  float front = exp(-pow((dw - (W.z - W.w*0.5)) / (W.w*0.28 + 1.0), 2.0)) * WG.x;
  float flash = exp(-dw*dw / 2600.0) * WG.y;

  // ---- palettes ---------------------------------------------------------
  vec3 warm  = hx(242.,196.,109.);          // window light
  vec3 skyN  = mix(hx(2.,31.,36.), hx(4.,56.,61.), smoothstep(0.0, B.y + 40.0, p.y));
  vec3 skyD  = mix(hx(242.,236.,224.), hx(232.,225.,211.), smoothstep(0.0, R.x*1.1, length(p)));
  float wy = clamp((p.y - B.y) / max(1.0, B.w - B.y), 0.0, 1.0);
  vec3 wallN = mix(hx(9.,58.,64.), hx(5.,47.,53.), wy);
  vec3 wallD = mix(hx(247.,243.,235.), hx(238.,232.,220.), smoothstep(0.0, R.x*1.2, length(p - vec2(0.0, B.y))));

  // stars + distant city in the strip of sky
  float st = 0.0;
  { vec2 g = floor(p / 7.0); float h = hash(g);
    if (h > 0.994) { vec2 c = (g + 0.5) * 7.0; float tw = 0.55 + 0.45*sin(T*1.7 + h*80.0);
      st = smoothstep(1.3, 0.0, length(p - c)) * tw * smoothstep(B.y, B.y*0.4, p.y); } }
  float far = 0.0, farWin = 0.0;
  { float bw = 38.0; float i = floor(p.x / bw); float h = hash(vec2(i, 3.1)); float h2 = hash(vec2(i, 8.7));
    float top = B.y - 4.0 - h*h*h*38.0 - 6.0*h2; float x0 = i*bw + 3.0 + 6.0*hash(vec2(i,9.)); float x1 = (i+1.0)*bw - 2.0*hash(vec2(i,5.));
    if (h2 > 0.6) top -= 7.0 * step(x0 + (x1-x0)*0.3, p.x) * step(p.x, x1 - (x1-x0)*0.3); // a stepped crown
    if (p.x > x0 && p.x < x1 && p.y > top && h > 0.12) { far = 1.0;
      vec2 wg = floor((p - vec2(x0, top)) / vec2(5.0, 7.0)); vec2 wf = fract((p - vec2(x0, top)) / vec2(5.0, 7.0));
      float on = step(0.84, hash(wg + i*7.3));
      farWin = on * step(0.35, wf.x) * step(wf.x, 0.75) * step(0.3, wf.y) * step(wf.y, 0.75) * step(x0+2.0, p.x) * step(p.x, x1-2.0) * step(top+4.0, p.y); } }
  vec3 nightCol = skyN + st*0.5*vec3(0.9,0.95,1.0) + warm * 0.05 * smoothstep(B.y - 70.0, B.y, p.y);
  nightCol = mix(nightCol, hx(3.,38.,43.), far*0.85); nightCol += farWin*warm*0.45;
  vec3 dayCol = mix(skyD, hx(229.,222.,208.), far*0.42);

  float dmix = day;
  // ---- building ---------------------------------------------------------
  float inB = step(B.x, p.x) * step(p.x, B.z) * step(B.y, p.y);
  if (inB > 0.5) {
    vec3 n = wallN, d = wallD;
    float shN = 0.0, shD = 0.0, hiN = 0.0, hiD = 0.0, glow = 0.0;
    float y = p.y - B.y;

    // the blind panel behind the headline: a calm, plain stretch of wall
    float inPanel = 0.0;
    if (PANEL.z > PANEL.x) {
      vec2 pc = (PANEL.xy + PANEL.zw) * 0.5, ph = (PANEL.zw - PANEL.xy) * 0.5;
      inPanel = 1.0 - smoothstep(-10.0, 10.0, sdRR(p - pc, ph, 24.0));

    }
    float det = 1.0 - inPanel;

    // cornice: cap, band, dentils, lip and its shadow
    float cap = smoothstep(0.0, 1.0, y) * (1.0 - smoothstep(2.5, 4.0, y));
    float band = step(4.0, y) * (1.0 - step(22.0, y));
    float lip = step(22.0, y) * (1.0 - step(27.0, y));
    float under = step(27.0, y) * exp(-(y - 27.0) / 9.0);
    hiN += cap*0.12 + lip*0.06; hiD += cap*0.6 + lip*0.4;
    shN += band*0.10 + under*0.35; shD += band*0.025 + under*0.11;
    float den = step(15.0, y) * (1.0 - step(21.0, y)) * step(0.55, fract(p.x / 13.0));
    shN += den*0.12; shD += den*0.06;

    vec2 gp = (p - G.xy) / G.zw; vec2 ci = floor(gp);
    if (ci.x >= 0.0 && ci.y >= 0.0 && ci.x < GN.x && ci.y < GN.y) {
      int idx = int(ci.x + ci.y * GN.x);
      vec4 c1 = C1[idx]; vec4 c2 = C2[idx];
      vec2 lp = p - (G.xy + ci * G.zw);
      // string course at each floor line; each floor a touch darker under it
      float course = step(0.5, ci.y) * (1.0 - step(3.0, lp.y));
      float courseSh = step(0.5, ci.y) * step(3.0, lp.y) * exp(-(lp.y - 3.0) / 7.0);
      hiN += det*course*0.07; hiD += det*course*0.55; shN += det*courseSh*0.2; shD += det*courseSh*0.07;
      shN += 0.05 * (1.0 - lp.y / G.w) * step(0.5, ci.y) * det;

      if (c1.x > -0.5) {
        vec2 wc = WR.xy + WR.zw * 0.5; vec2 q = lp - wc;
        float ar = (ci.y < 0.5 && ARCH > 0.5) ? WR.z * 0.5 : RF.x;
        vec4 rr = vec4(RF.x, ar, RF.x, ar);
        float sd = sdRB(q, WR.zw*0.5, rr);
        float fw = RF.y;
        float light = clamp(c1.x, 0.0, 1.4), hov = c1.z, empty = c1.w;

        // sill under the window
        vec2 sq = lp - vec2(wc.x, WR.y + WR.w + 7.0);
        float sill = 1.0 - smoothstep(-aa, aa, sdBox(sq, vec2(WR.z*0.5 + 9.0, 4.0)));
        float sillTop = sill * (1.0 - smoothstep(-3.5, -2.0, sq.y));
        float sillSh = (1.0 - sill) * step(4.0, sq.y) * exp(-(sq.y - 4.0) / 8.0) * (1.0 - smoothstep(WR.z*0.5 + 6.0, WR.z*0.5 + 16.0, sq.x - 4.0)) * step(-(WR.z*0.5 + 8.0), sq.x);
        hiN += sillTop*0.12; hiD += sillTop*0.7 + sill*0.25; shN += sillSh*0.42; shD += sillSh*0.17;
        // night: the room's light spills onto the sill and the wall around it
        float out1 = max(sd, 0.0);
        glow += light * (0.16*exp(-out1/16.0) + 0.09*exp(-out1/55.0));
        glow += light * sill * 0.6 * exp(-max(sq.y + 4.0, 0.0)/6.0);
        glow += light * sillSh * 0.1;
        // day: the frame stands proud of the wall; its shadow falls right and down
        float sdS = sdRB(q - vec2(3.0, 5.0), WR.zw*0.5, rr);
        shD += step(0.0, sd) * 0.13 * (1.0 - smoothstep(-3.0, 7.0, sdS));
        shN += step(0.0, sd) * 0.12 * (1.0 - smoothstep(-3.0, 7.0, sdS));

        if (sd < 0.0) {
          float t = clamp(-sd / fw, 0.0, 1.0);
          vec2 e = vec2(0.8, 0.0);
          vec2 gr = normalize(vec2(sdRB(q+e.xy, WR.zw*0.5, rr) - sdRB(q-e.xy, WR.zw*0.5, rr),
                                   sdRB(q+e.yx, WR.zw*0.5, rr) - sdRB(q-e.yx, WR.zw*0.5, rr)) + 1e-5);
          float bev = dot(gr, normalize(vec2(-0.7, -0.75))) * cos(t * 3.14159);
          vec3 frN = hx(13.,64.,70.) * (1.0 + 0.45*bev) + warm * light * 0.22 * smoothstep(0.4, 1.0, t);
          vec3 frD = hx(251.,248.,242.) * (1.0 + 0.06*bev);

          // glass + the film
          vec2 inner = WR.zw*0.5 - fw;
          vec2 uvw = q / (inner*2.0) + 0.5;
          float aw = inner.x / inner.y;
          vec2 span = aw > 0.5625 ? vec2(1.0, 0.5625/aw) : vec2(aw/0.5625, 1.0);
          span /= c2.z;
          vec2 cen = c2.xy + M * vec2(0.02, 0.014) * (0.6 + c2.w);
          cen = clamp(cen, span*0.5, 1.0 - span*0.5);
          vec2 tuv = clamp(cen + (uvw - 0.5) * span, 0.004, 0.996);
          float tile = c1.y;
          vec2 auv = (vec2(mod(tile, 4.0), floor(tile / 4.0)) + tuv) / vec2(4.0, 2.0);
          vec3 f = texture(A, auv).rgb;
          float l = dot(f, vec3(0.3, 0.59, 0.11));
          // night, lit: a warm room seen from the street (lamp at the ceiling, darker corners)
          vec3 lit = mix(f * vec3(1.0, 0.85, 0.6), vec3(l) * vec3(1.0, 0.8, 0.52), 0.3);
          float lamp = 0.6 + 0.5 * exp(-pow((uvw.y + 0.05) / 0.6, 2.0));
          float vig = 1.0 - 0.42 * pow(clamp(length((uvw - vec2(0.5, 0.42)) * vec2(1.25, 0.95)), 0.0, 1.0), 1.8);
          lit *= lamp * vig * (0.88 + hov * 0.25);
          // night, unlit: dark glass with the sky in it
          float refl = smoothstep(0.0, 0.6, 1.0 - uvw.y) * 0.05 + 0.03 * smoothstep(0.025, 0.0, abs(uvw.x + uvw.y*0.55 - 0.55));
          vec3 dark = hx(3.,23.,27.) + f*0.03 + vec3(0.45,0.7,0.75)*refl;
          vec3 inN = mix(dark, lit, clamp(light, 0.0, 1.0)) * (1.0 + max(light - 1.0, 0.0) * 0.8);
          // day: full colour, the reveal throws a shadow on the top and left of the glass
          float dTop = uvw.y * inner.y * 2.0, dLeft = uvw.x * inner.x * 2.0;
          vec3 inD = f * (1.0 - 0.28*exp(-dTop/10.0) - 0.17*exp(-dLeft/8.0));
          inD = mix(inD, inD * 1.03 + warm*0.025, hov);
          inD += vec3(1.0) * 0.03 * smoothstep(0.03, 0.0, abs(uvw.x + uvw.y*0.55 - 0.42));
          // emptied while its film is open in front of the façade
          inN = mix(inN, hx(2.,19.,22.), empty);
          inD = mix(inD, hx(206.,199.,184.) * (0.86 + 0.14*uvw.y), empty);

          float glassM = smoothstep(aa, -aa, sd + fw);
          float rim = exp(-abs(sd + fw) / 0.9);
          vec3 cN = mix(frN, inN, glassM) + warm * rim * (0.18 + 0.7*light) * (0.6 + 0.6*hov);
          vec3 cD = mix(frD, inD, glassM) + warm * rim * hov * 0.6 - vec3(0.10)*rim*(1.0-hov);
          float m = smoothstep(aa, -aa, sd);
          n = mix(n, cN, m); d = mix(d, cD, m);
          // each window switches on as a whole when the light reaches it, with a real flicker
          float dc = length(G.xy + ci * G.zw + wc - W.xy);
          float lt = (W.z - W.w * 0.55 - dc) / 110.0 - c2.w * 0.25;
          float dw2 = lt < 0.0 ? 0.0 : lt < 0.1 ? 0.8 : lt < 0.2 ? 0.1 : lt < 0.32 ? 1.0 : lt < 0.42 ? 0.4 : 1.0;
          dmix = mix(dmix, dw2, m);
        }
      }
    }

    // pin contact shadow
    { vec2 pq = (p - PIN.xy) / vec2(PIN.w * 0.7, 3.5);
      float ps = PIN.z * exp(-dot(pq, pq)); shD += ps * 0.3; shN += ps * 0.3; }

    n = n * (1.0 - shN) + hiN * vec3(0.55, 0.75, 0.78) * 0.5 + glow * warm * 0.5;
    d = d * (1.0 - shD) + hiD * 0.06;
    nightCol = n; dayCol = d;
  }

  vec3 col = mix(nightCol, dayCol, dmix);
  // the room dims while a film is open
  col = mix(col, col * mix(vec3(0.45), vec3(0.89, 0.88, 0.86), day), DIM);
  // front of the wave: a little bloom of warm white
  col += front * 0.10 * hx(255.,236.,196.) + flash * 0.5 * hx(255.,244.,220.);
  col += (hash(p + fract(T)) - 0.5) * 0.012; // grain against banding
  o = vec4(col, 1.0);
}`;

export function createFacade(canvas, opts = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['R', 'D', 'T', 'A', 'G', 'GN', 'WR', 'RF', 'C1', 'C2', 'B', 'W', 'WG', 'DIM', 'M', 'PIN', 'PANEL', 'ARCH']) U[n] = gl.getUniformLocation(pr, n);

  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 60, 64, 255]));
  gl.uniform1i(U.A, 0);
  let texReady = false;
  const upload = (src) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D); texReady = true;
  };

  const c1 = new Float32Array(MAXC * 4), c2 = new Float32Array(MAXC * 4);
  const api = {
    gl, canvas, maxCells: MAXC,
    dpr: 1, w: 1, h: 1,
    grid: [0, 0, 1, 1], gridN: [0, 0], win: [0, 0, 1, 1], radius: 20, frame: 7,
    building: [0, 0, 1, 1], panel: [0, 0, 0, 0], arch: 1,
    wave: [0, 0, -200, 160], waveGlow: 0, flash: 0, dim: 0, mouse: [0, 0], pin: [0, 0, 0, 40],
    cells: [],
    newFrame: false,
    resize(w, h, dpr) {
      api.w = w; api.h = h; api.dpr = dpr;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    setSource(img) { upload(img); },
    render(t, video) {
      if (video && video.readyState >= 2 && (api.newFrame || !texReady)) { upload(video); api.newFrame = false; }
      gl.uniform2f(U.R, api.w, api.h); gl.uniform1f(U.D, api.dpr); gl.uniform1f(U.T, t);
      gl.uniform4fv(U.G, api.grid); gl.uniform4f(U.GN, api.gridN[0], api.gridN[1], 0, 0);
      gl.uniform4fv(U.WR, api.win); gl.uniform2f(U.RF, api.radius, api.frame);
      gl.uniform4fv(U.B, api.building); gl.uniform4fv(U.PANEL, api.panel);
      gl.uniform4fv(U.W, api.wave); gl.uniform2f(U.WG, api.waveGlow, api.flash);
      gl.uniform1f(U.DIM, api.dim); gl.uniform2fv(U.M, api.mouse); gl.uniform4fv(U.PIN, api.pin); gl.uniform1f(U.ARCH, api.arch);
      for (let i = 0; i < MAXC; i++) {
        const c = api.cells[i];
        if (!c) { c1.set([-1, 0, 0, 0], i * 4); continue; }
        c1.set([c.blind ? -1 : c.light, c.tile, c.hover, c.empty], i * 4);
        c2.set([c.cx, c.cy, c.zoom, c.seed], i * 4);
      }
      gl.uniform4fv(U.C1, c1); gl.uniform4fv(U.C2, c2);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}
