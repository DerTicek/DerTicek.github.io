// The VIBEZ medallion. The rim, reeding and raised pin are geometry. The engine-turned
// pattern, type and their contact shadows are printed once into the enamel.
import * as T from '../../assets/vendor/three.module.min.js';

const TAU = 2 * Math.PI;
// the pin on a coin's face (assets/brand/pin-ink.svg: the V's three parts, the arc, the dot; viewBox 164.413 x 242.229)
const PIN = ['M164.413 80.844C164.413 51.171 142.612 15.1393 109.911 3.63344C107.792 2.72508 105.672 2.11951 103.553 1.51393C98.1028 0.302787 93.8638 0 93.8638 0V23.0118L97.4972 23.9202C101.131 24.8285 106.884 27.2508 108.7 28.1592C128.684 38.1511 141.704 58.4378 141.704 80.844C141.704 86.2942 140.796 91.1388 139.585 95.9834C138.071 102.039 141.704 108.398 148.063 110.214C148.971 110.517 149.879 110.517 150.788 110.517C155.935 110.517 160.78 107.187 161.991 102.039C163.505 95.075 164.413 88.1109 164.413 80.844Z',
  'M125.959 126.565L69.6408 242.229H95.0749L151.696 126.565H125.959Z',
  'M71.1548 192.27L39.0594 126.565H13.3225L50.2625 202.564C52.9876 208.014 60.2544 210.437 65.7046 207.712C71.7603 204.684 74.1826 198.325 71.1548 192.27Z',
  'M25.1313 95.9834C26.6452 102.039 23.0118 108.398 16.6533 110.214C15.7449 110.517 14.8365 110.517 13.9282 110.517C8.78081 110.517 3.93623 107.187 2.72508 102.039C0.90836 95.075 0 88.1109 0 80.844C0 46.0236 22.1034 15.1393 54.8044 3.63344C56.9239 2.72508 59.0434 2.11951 61.1629 1.51393C67.5214 5.96046e-07 73.88 3.63344 75.3939 9.99196C77.2106 16.0477 73.2744 22.4062 67.2187 23.9202C65.7047 24.5257 64.1908 24.8285 62.6768 25.4341C39.0595 33.6093 23.0118 56.0155 23.0118 80.844C23.0118 86.2942 23.9201 91.1388 25.1313 95.9834Z',
  'M82.0552 97.8001C72.9716 97.8001 65.0991 90.2304 65.0991 80.844C65.0991 71.1549 72.9716 63.2824 82.0552 63.2824C91.7444 63.2824 99.6168 71.4577 99.6168 80.844C99.6168 90.2304 91.7444 97.8001 82.0552 97.8001Z'];

function pathToShape(d, ox, oy, s) {   // (ring.js's parser) M L H V C Z, absolute -> T.Shape, y up, about (ox, oy)
  const shape = new T.Shape();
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

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function paint(side, draw) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = side;
  const c = sheet.getContext('2d');
  c.translate(side / 2, side / 2);
  c.scale(side / 2, side / 2);
  draw(c, side);
  const texture = new T.CanvasTexture(sheet);
  texture.anisotropy = 4;
  return texture;
}

// A studio with long white strips on either side, a warm floor and a black flag.
// Work in display space, including the enamel map. No HDR environment or post passes.
const vertexShader = `
  varying vec3 vN, vP, vLocal;
  varying vec2 vUV;
  void main() {
    vN = normalMatrix * normal;
    vLocal = position;
    vP = (modelViewMatrix * vec4(position,1.)).xyz;
    vUV = uv;
    gl_Position = projectionMatrix * vec4(vP,1.);
  }`;
const fragmentShader = `
  varying vec3 vN, vP, vLocal;
  varying vec2 vUV;
  uniform vec3 tint;
  uniform sampler2D ink;
  uniform float foil;
  uniform float opacity;
  uniform float lidShade;
  uniform float polish;
  uniform float stage;
  uniform float spent;
  float strip(float x, float center, float width) {
    return 1. - smoothstep(.13*width,width,abs(x-center));
  }
  void main() {
    vec3 n = normalize(vN);
    vec3 r = reflect(normalize(vP), n);
    float v = r.x*.83 + r.y*.55 + vP.x*.19 + vP.y*.08;
    float h = r.y*.95 - r.x*.31 + vP.y*.23;
    float edge = max(0.,1. - abs(n.z));
    #ifdef ENAMEL
      vec3 print = texture2D(ink,vUV).rgb;
      float w = vUV.x*.79+vUV.y*.54 + .23*v;
      float sheen = strip(w,.50,.29)*.085 + strip(w,.39,.048)*.032;
      vec3 col = print*(.89 + .12*h) + vec3(.79,.96,1.)*sheen;
      col += smoothstep(.38,.75,print.r)*(.06 + .2*strip(w,.32,.3));
      col += vec3(.1,.18,.18)*edge*edge;
      col += vec3(.67,.84,.83)*.22*strip(w,polish,.19);
      // Contact shadows on the moving enamel itself. They stop at the metal rim.
      if (stage>0.) {
        vec2 p = vP.xy;
        vec2 a = (p-vec2(-.21,-.91))*vec2(1.37,4.35);
        vec2 b = (p-vec2(.52,-.855))*vec2(3.43,8.0);
        vec2 d = (p-vec2(.904-.06*spent,-1.03+.073*spent))*vec2(3.4,8.3);
        float shade = (.2+.57*spent)*exp(-dot(a,a)) +
                      .79*(1.-spent)*exp(-dot(b,b)) + .87*exp(-dot(d,d));
        col *= 1. - stage*min(.89,shade);
      }
    #else
      float key = strip(v,-.48,.33)*.46 + strip(h,.76,.19)*.26;
      float band = strip(v,.72,.125)*.45 + strip(h,-.68,.22)*.21;
      float brightness = .74 + .19*r.y - .38*strip(v,.29,.45) - .22*strip(h,-.37,.19);
      brightness += .17*strip(v,-.88,.18) + .13*strip(h,-.97,.1);
      vec3 metal = tint*brightness + vec3(1.,.91,.83)*(key+band);
      metal += vec3(.23,.24,.21)*edge*edge*edge;
      metal += vec3(.05,.106,.1)*strip(h,-.48,.21);
      // A soft shoulder preserves the colour in the bright reflections.
      vec3 bright = max(metal-.81,vec3(0.));
      metal = min(metal,vec3(.81)) + bright/(1.+bright*4.6);
      float diffuse = .74 + .23*n.y - .12*n.x + .14*n.z;
      vec3 satin = tint * diffuse + vec3(.145)*key + vec3(.08)*edge;
      satin += .055*(vLocal.y - vLocal.x);
      vec3 col = mix(satin,metal,foil);
      col += (.22*foil)*strip(vP.x*.42+vP.y*.25+.58,polish,.24);
      #ifdef LINING
        col *= .31 + .59*smoothstep(-.4,.18,vLocal.z);
      #endif
      if (lidShade > 0.) {
        #ifdef CARTON
          float height = vLocal.z;
        #else
          float height = vLocal.y;
        #endif
        float shade = exp(-14.*abs(.31-height));
        col *= 1. - .45*lidShade*shade;
      }
    #endif
    gl_FragColor = vec4(col,opacity);
  }`;

export function finish(hex, foil = 1, ink = null) {
  return new T.ShaderMaterial({
    vertexShader, fragmentShader, defines: ink ? { ENAMEL: 1 } : {},
    uniforms: { tint: { value: new T.Color(hex).convertLinearToSRGB() }, foil: { value: foil }, ink: { value: ink },
      opacity: { value: 1 }, lidShade: { value: 0 },
      polish: { value: -2 }, stage: { value: 0 }, spent: { value: 0 } }
  });
}

function enamel(c, side) {
  const fill = c.createLinearGradient(-.64, -.83, .57, .95);
  fill.addColorStop(0, '#218b88'); fill.addColorStop(.4, '#076568');
  fill.addColorStop(.78, '#034347'); fill.addColorStop(1, '#022d32');
  c.fillStyle = fill; c.fillRect(-1, -1, 2, 2);
  function circle(r, width, colour) {
    c.beginPath(); c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = colour; c.lineWidth = width; c.stroke();
  }
  // Interlocked ellipses, like the fine engraving on a banknote.
  c.save();
  c.beginPath(); c.arc(0, 0, .753, 0, TAU); c.clip();
  c.lineWidth = .002;
  for (let i = 0; i < 104; i++) {
    c.rotate(TAU / 104);
    c.beginPath(); c.ellipse(0, -.375, .21, .375, .025, 0, TAU);
    c.strokeStyle = i % 2 ? '#9aebd94a' : '#001e2788'; c.stroke();
  }
  c.restore();
  const lip = c.createRadialGradient(0,0,.7,0,0,1);
  lip.addColorStop(0, '#00151800'); lip.addColorStop(.36, '#00151855');
  lip.addColorStop(.75, '#00151825'); lip.addColorStop(1, '#001516cc');
  c.fillStyle = lip; c.fillRect(-1,-1,2,2);
  circle(.76, .006, '#c59769'); circle(.771,.002,'#ffebc9');
  circle(.944,.004,'#ebc495');
  c.fillStyle = '#ffdbaf';
  for (const dir of [-1, 1]) {
    c.save(); c.scale(dir, dir);
    for (let i = -10; i <= 10; i++) {
      if (Math.abs(i) < 2) continue;
      c.save(); c.rotate(i * .067);
      c.fillStyle = i % 5 ? '#e5ba95b8' : '#ffebc7';
      c.fillRect(.877, -.004, i % 5 ? .031 : .05, .008);
      c.restore();
    }
    c.beginPath(); c.moveTo(.808,0); c.lineTo(.86,-.027); c.lineTo(.913,0); c.lineTo(.86,.027); c.fill();
    c.restore();
  }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '650 0.118px "Red Hat Display", sans-serif';
  for (const [label, sign] of [['VIBEZ', -1], ['TOKEN', 1]]) {
    [...label].forEach((letter, i) => {
      c.save(); c.rotate((i - 2) * -.213 * sign);
      c.fillStyle = '#002125'; c.fillText(letter,.006,.866*sign+.009);
      c.fillStyle = '#ffdfb6'; c.fillText(letter,0,.866*sign);
      c.restore();
    });
  }
  c.save();
  c.scale(PIN_SCALE, PIN_SCALE); c.translate(-82.2065,-121.1145);
  c.fillStyle = '#00282b'; c.shadowColor = '#00191ae6';
  c.shadowBlur = side * .016; c.shadowOffsetX = side * .014; c.shadowOffsetY = side * .018;
  PIN.forEach(d => c.fill(new Path2D(d)));
  c.restore();
}

const FIELD = .884;
const PIN_SCALE = 1.216 / 242.229;
function lathe(points, segments = 144) {
  const shape = points.map(([r, z]) => new T.Vector2(r, z));
  return new T.LatheGeometry(shape, segments).rotateX(Math.PI / 2);
}

// The ridges are cut into a single indexed strip. No individual draw call per tooth.
function reeding(count) {
  const pos = [], index = [], n = count * 4;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = TAU * i / n;
    const r = i % 4 < 2 ? 1 : .982;
    for (const z of [-.079,.079]) pos.push(r*Math.cos(a),r*Math.sin(a),z);
    index.push(2*i,2*j,2*i+1, 2*i+1,2*j,2*j+1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index); geo.computeVertexNormals();
  return geo;
}

function emboss(parent, scale, depth, bevel, gold, mint) {
  const shapes = PIN.map(d => pathToShape(d, 82.2065, 121.1145, scale));
  const options = { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 7 };
  if (gold === mint) {
    mesh(parent, new T.ExtrudeGeometry(shapes, {...options, bevelSegments: 1, curveSegments: 4}), gold);
    return;
  }
  mesh(parent, new T.ExtrudeGeometry(shapes.slice(0,3), options), gold);
  mesh(parent, new T.ExtrudeGeometry(shapes.slice(3), options), mint);
}

export function mint() {
  const gold = finish('#ffb585'), pale = finish('#ffe0b6'), rose = finish('#e98c62',.78);
  const pin = new T.Group(), coin = new T.Group();
  mesh(coin, reeding(136), finish('#e69367'));
  const profile = [
    [.976,.075], [.999,.075], [1,.084], [.997,.099], [.986,.11], [.976,.114],
    [.966,.114], [.96,.11], [.952,.103], [.94,.103], [.933,.109], [.925,.113],
    [.902,.113], [.89,.109], [.883,.098], [.88,.083], [.88,.072]
  ];
  const rim = lathe(profile, 192);
  mesh(coin, rim, gold);
  mesh(coin, rim, gold).rotation.y = Math.PI;
  mesh(coin, new T.CircleGeometry(.89, 128), rose, 0,0,-.08).rotation.y = Math.PI;
  const field = mesh(coin, new T.CircleGeometry(FIELD, 144), finish('#fff', 0, paint(1024, enamel)), 0,0,.081);
  const ring = new T.TorusGeometry(.924,.005,6,144);
  mesh(coin,ring,pale,0,0,.114);
  coin.add(pin); pin.position.z = .085;
  emboss(pin, PIN_SCALE * FIELD, .055, .013, finish('#ffe0ab', .61), finish('#00ffb2',.15));

  // When the pin sinks, the table is a second, unstruck enamel blank.
  const table = mesh(coin, field.geometry, finish('#fff',0,paint(512, c => {
    const fill = c.createRadialGradient(-.2,-.25,0,0,0,1);
    fill.addColorStop(0,'#2ba5a2'); fill.addColorStop(.82,'#087376'); fill.addColorStop(1,'#01383d');
    c.fillStyle=fill; c.fillRect(-1,-1,2,2);
    c.strokeStyle='#ffddb7aa'; c.lineWidth=.006;
    c.beginPath(); c.arc(0,0,.92,0,TAU); c.stroke();
  })), 0,0,.084);
  table.material.transparent = true;
  table.renderOrder = -2;
  // Smaller, solid brass coins share their geometry and materials across both scenes.
  const small = new T.Group();
  mesh(small, lathe([[0,-.105],[.94,-.105],[1,-.068],[1,.055],[.98,.09],[.92,.124],[.84,.124],[.81,.09],[0,.09]], 56), rose);
  mesh(small, new T.TorusGeometry(.9,.026,6,56), gold, 0,0,.107);
  const stamp = new T.Group(); small.add(stamp); stamp.position.z = .09;
  emboss(stamp, 1.2/242.229, .029,.017,pale,pale);
  const reverse = stamp.clone();
  reverse.position.z = -.105;
  reverse.rotation.y = Math.PI;
  small.add(reverse);
  const polish = new Set();
  coin.traverse(o => { if (o.material) polish.add(o.material.uniforms.polish); });
  return { coin, small, gold, pale, setTable(t, spend, sweep) {
    for (const light of polish) light.value = sweep;
    table.material.uniforms.stage.value = t;
    table.material.uniforms.spent.value = spend;
    pin.position.z = .085 - .11*t;
    pin.visible = t < .9;
    table.visible = t > .001;
    table.material.uniforms.opacity.value = t;
    field.visible = t < .999;
  }};
}
