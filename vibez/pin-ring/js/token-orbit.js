// Three tableaux on one continuous timeline. The same objects travel between
// the orbit and the tabletop, so a drag can reverse the action at any point.
import * as T from '../../assets/vendor/three.module.min.js';
import { mint, finish, mesh, paint } from './token-mint.js';

const TAU = Math.PI * 2;
const IMG = new URL('../img/', import.meta.url);
const mix = (a,b,t) => a+(b-a)*t;
const smooth = x => { x = Math.max(0, Math.min(1,x)); return x*x*(3-2*x); };
const group = parent => { const g = new T.Group(); parent.add(g); return g; };

function pass(flight) {
  // A cut-paper ticket with a perforated stub, edge notches and foil print.
  const ticket = new T.Group();
  const shape = new T.Shape();
  shape.moveTo(-.93,-.47).lineTo(.45,-.47).absarc(.52,-.47,.07,Math.PI,0,true)
    .lineTo(.93,-.47).quadraticCurveTo(1,-.47,1,-.4).lineTo(1,.4).quadraticCurveTo(1,.47,.93,.47)
    .lineTo(.59,.47).absarc(.52,.47,.07,0,Math.PI,true).lineTo(-.93,.47)
    .quadraticCurveTo(-1,.47,-1,.4).lineTo(-1,-.4).quadraticCurveTo(-1,-.47,-.93,-.47);
  const card = new T.ExtrudeGeometry(shape, {depth:.023, bevelSize:.009, bevelThickness:.008, bevelSegments:2});
  mesh(ticket, card, finish('#edb889',.17));
  const top = new T.ShapeGeometry(shape);
  const { position, uv } = top.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i,position.getX(i)*.5+.5,position.getY(i)*.5+.5);
  const print = paint(512, c => {
    c.fillStyle = '#fff4df'; c.fillRect(-1,-1,2,2);
    c.fillStyle = flight ? '#007981' : '#bd6247'; c.fillRect(-1,-.48,1.52,.23);
    c.fillStyle = '#fff5e3'; c.font = '650 .12px "Red Hat Display"';
    c.fillText(flight ? 'BOARDING PASS' : 'VIBEZ   /   LIVE',-.90,-.309);
    c.fillStyle = '#083f43'; c.font = '650 .245px "Red Hat Display"';
    c.fillText(flight ? 'LHR   →   DXB' : 'Admit one',-.9,.078,1.325);
    c.font = '550 .105px "Red Hat Text"'; c.fillText(flight ? 'GATE  19      SEAT  3A' : 'FRI    21:00     GATE  3',-.90,.33);
    c.fillStyle = '#cbb593';
    for (let j=-.39; j<.4; j+=.056) c.fillRect(.515,j,.01,.03);
    c.fillStyle='#103a3c';
    for (let j=0; j<32; j++) c.fillRect(.62,-.37+j*.023,.28,j%3===0?.016:.007);
  });
  print.colorSpace = T.SRGBColorSpace;
  mesh(ticket, top, new T.MeshBasicMaterial({map:print}), 0,0,.033);
  return ticket;
}

// Rounded cartons with ribbon around all four sides. The loops are swept strips
// with real normals: the light runs along the satin as the lid lifts.
function parcel(parent) {
  const box = group(parent), lid = group(box);
  const paper = finish('#ffdfc8',0), ribbon = finish('#0c979a',.29);
  const basePaper = paper.clone(), baseRibbon = ribbon.clone();
  function block(where, material, w,h,d, y) {
    const s = new T.Shape();
    const r = Math.min(.035,w*.22,h*.19,d*.22), x = w/2-r, b = h/2-r;
    s.moveTo(-x,-b).lineTo(x,-b).lineTo(x,b).lineTo(-x,b).closePath();
    const geo = new T.ExtrudeGeometry(s,{depth:d-2*r,bevelSize:r,bevelThickness:r,bevelSegments:5});
    return mesh(where,geo,material,0,y,r-d/2);
  }
  // Cut out the inside of the carton. Its cavity catches less light at the foot.
  const square = (path, r) => path.moveTo(-r,-r).lineTo(-r,r).lineTo(r,r).lineTo(r,-r).closePath();
  const wall = square(new T.Shape(),.445);
  // The hole winds opposite the exterior so its inside faces are visible.
  const b = .409;
  wall.holes.push(new T.Path().moveTo(-b,-b).lineTo(b,-b).lineTo(b,b).lineTo(-b,b).closePath());
  const shell = new T.ExtrudeGeometry(wall,{depth:.588,bevelSize:.014,bevelThickness:.016,bevelSegments:4});
  shell.translate(0,0,-.294);
  basePaper.defines.CARTON = 1;
  const inside = finish('#e7a986',0);
  inside.defines.LINING = 1;
  const mats = [basePaper,inside];
  // ExtrudeGeometry's second group contains both walls. Use the normal to
  // distinguish inside from outside, and keep the bevel of the rim ivory.
  const { position, normal } = shell.attributes;
  const sides = shell.groups.pop();
  let first = sides.start, current = 0;
  for (let i=first; i<position.count; i+=3) {
    const inward = position.getX(i)*normal.getX(i)+position.getY(i)*normal.getY(i) < -.25;
    if (+inward !== current) {
      if (i>first) shell.addGroup(first,i-first,current);
      current = +inward; first = i;
    }
  }
  shell.addGroup(first,position.count-first,current);
  mesh(box,shell,mats,0,-.12,0).rotation.x=-Math.PI/2;
  block(box,inside,.82,.03,.82,-.4);
  for (const side of [-1,1]) {
    block(box,baseRibbon,.146,.608,.016,-.12).position.z = side*.459;
    block(box,baseRibbon,.016,.608,.146,-.12).position.x = side*.459;
  }
  block(lid,paper,1,.21,1,0);
  block(lid,ribbon,.145,.224,1.012,0);
  block(lid,ribbon,1.012,.22,.145,0);
  const satin = ribbon.clone(); satin.side = T.DoubleSide;
  for (const sign of [-1,1]) {
    const bow = new T.CatmullRomCurve3([[0,.14,0],[.19,.33,.045],[.39,.33,.082],[.45,.2,.08],[.34,.14,.05],[0,.14,0]]
      .map(([x,y,z])=>new T.Vector3(x*sign,y,z*sign)));
    const loop = new T.PlaneGeometry(1,1,44,1), p = loop.attributes.position;
    for (let i=0; i<=44; i++) {
      const v = bow.getPointAt(i/44);
      p.setXYZ(i,v.x,v.y+.01,v.z-.063); p.setXYZ(i+45,v.x,v.y-.01,v.z+.063);
    }
    loop.computeVertexNormals(); mesh(lid,loop,satin);
  }
  block(lid,ribbon,.145,.116,.16,.15);
  return { box, lid, shade(value) {
    basePaper.uniforms.lidShade.value = baseRibbon.uniforms.lidShade.value = value;
  }};
}

function track(parent, radius, slope, angle, dashed) {
  const hoop = group(parent);
  hoop.rotation.order = 'ZXY';
  hoop.rotation.z = angle; hoop.rotation.x = -slope;
  if (!dashed) {
    const material = new T.MeshBasicMaterial({color:'#ffdfb4',transparent:true,opacity:.61,depthWrite:false});
    mesh(hoop, new T.TorusGeometry(radius,.0041,6,240), material);
    return hoop;
  }
  const points = [];
  for (let i=0; i<=240; i++) points.push(new T.Vector3(radius*Math.cos(i*TAU/240),radius*Math.sin(i*TAU/240),0));
  const path = new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineDashedMaterial({
    color:'#e5cda9', transparent:true, depthWrite:false, opacity:.58, dashSize:.039, gapSize:.038
  }));
  path.computeLineDistances(); hoop.add(path);
  return hoop;
}

export async function makeOrbit(canvas) {
  const gl = canvas.getContext('webgl2', {alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.16,2.16,1.8,-1.8,.1,30);
  camera.position.z = 10;
  const root = group(scene);
  const loader = new T.TextureLoader();
  const files = ['plane-p0','c0','c2'];
  const textures = await Promise.all(files.map(name => loader.loadAsync(new URL('travel/'+name+'.webp',IMG).href)));
  await document.fonts.ready;
  // Upload the jet and cloud textures before the first turn, while the
  // poster is visible. This keeps the first reveal out of the texture loader.
  for (const map of textures) {
    map.colorSpace = T.SRGBColorSpace;
    renderer.initTexture(map);
  }
  function cutout(i) {
    const map = textures[i];
    const aspect = map.image.height / map.image.width;
    return mesh(root, new T.PlaneGeometry(1,aspect),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  const plane = cutout(0), clouds = [cutout(1),cutout(2)];
  const {coin, small, gold, pale, setTable} = mint();
  root.add(coin);
  const gift = parcel(root);
  const ticket = pass(false), boarding = pass(true);
  root.add(ticket,boarding);
  const near = track(root,1.98,1.113,.42,false);
  const far = track(root,1.73,.705,-.67,true);
  const beadGeo = new T.SphereGeometry(1,20,12);
  const beads = [near,far,near,far,near,far].map((path,i) => {
    const ball = mesh(path,beadGeo,i%2?gold:pale);
    ball.scale.setScalar([.043,.061,.024,.036,.068,.029][i]);
    return ball;
  });
  const loose = [0,1,2].map(() => { const o=small.clone(); root.add(o); return o; });
  const piles = [group(root),group(root)];
  for (let k=0; k<2; k++) {
    for (let i=0; i<(k?3:6); i++) {
      const o=small.clone(); o.rotation.set(-1.16,0,i*.73);
      o.scale.setScalar(.288); o.position.set(.013*Math.cos(i*4),i*.064,i*.004); piles[k].add(o);
    }
  }
  // Two loose curls of the gold inner ribbon unfold as the present opens.
  const curls = [-1,1].map(sign => {
    const path = new T.CatmullRomCurve3([
      [0,0,0],[.19,.33,.06],[.42,.51,-.04],[.52,.4,-.14],[.42,.34,-.16],
      [.38,.5,0],[.59,.66,.08],[.76,.6,.03]
    ].map(([x,y,z]) => new T.Vector3(x*sign,y,z)));
    const geo = new T.PlaneGeometry(1,1,56,1), p = geo.attributes.position;
    for (let i=0; i<=56; i++) {
      const v = path.getPointAt(i/56), a = i*.18;
      p.setXYZ(i,v.x+.025*Math.cos(a),v.y+.02*Math.sin(a),v.z-.018);
      p.setXYZ(i+57,v.x-.025*Math.cos(a),v.y-.02*Math.sin(a),v.z+.018);
    }
    geo.computeVertexNormals();
    const foil = pale.clone(); foil.side = T.DoubleSide;
    return mesh(root,geo,foil);
  });
  // Compile even the materials that aren't needed in the opening pose.
  if (renderer.compileAsync) await Promise.race([
    renderer.compileAsync(scene,camera), new Promise(resolve => setTimeout(resolve,2000))
  ]);

  function draw(position, time, x, y, arrival, age = 5) {
    const page = (position%3+3)%3;
    const from = Math.floor(page), f = page-from, t=smooth(f);
    const weights = [0,0,0];
    weights[from] = 1-t; weights[(from+1)%3] = t;
    const [main,earn,spend] = weights;
    const rest = 1-main, arc = Math.sin(Math.PI*t);
    const wave = Math.sin(time*1.09);
    root.rotation.y = x*.048; root.rotation.x = y*.031;
    root.position.y = .04 + .034*wave;
    // A bank into the turn, then a soft landing on the reverse. Only the
    // unlettered table spins all the way around.
    coin.position.set(0, -.057*main-.93*rest-.075*arc,0);
    coin.rotation.set(
      mix(-1.17,-.195+wave*.055+y*.2,main)-.16*arc,
      main*(-.43+x*.156+.092*Math.sin(.82*time))+.85*arrival,
      .166*main - (from===1 ? TAU*t : .47*arc) - .28*arrival, 'YXZ');
    coin.scale.setScalar(1.175*main+1.39*rest-.085*arc);
    const sweep = -1.32 + ((time+.12)%6.25)*1.48;
    setTable(smooth((rest-.1)/.54),spend,sweep);
    near.rotation.z = .367+.06*Math.sin(.57*time)+.22*arc;
    near.rotation.x = -.87+.038*Math.cos(.72*time);
    far.rotation.z = -.69+.1*Math.cos(.44*time);
    far.rotation.x = -.69+.075*Math.sin(.74*time);
    near.scale.setScalar(1-.062*rest); far.scale.setScalar(1-.09*rest);
    near.position.z = -2.85*rest; far.position.z = -2.7;
    near.position.y = -.052;

    beads.forEach((b,i)=>{
      const a = i*1.16+1.7 + (i%2?-.21:.24)*time + position*1.4;
      const r = i%2?1.73:1.98;
      b.position.set(Math.cos(a)*r,Math.sin(a)*r,0);
    });

    // Each pose is (x,y,z,scale,bank). A slot can shrink into the coin between
    // chapters. A little height at mid-flight keeps the crossovers clear.
    function pose(o,a,b,c,lift=0) {
      const v = i => a[i]*main+b[i]*earn+c[i]*spend;
      const scale = v(3);
      o.visible = scale>.005;
      if (!o.visible) return;
      o.position.set(v(0),v(1)+lift*arc,v(2));
      o.scale.setScalar(scale); o.rotation.z=v(4);
    }
    const bob = Math.sin(time*1.35+.8);
    pose(plane,[1.14,1.036,1.38,1.28,.26],[-.105,.605,1.27,2.29,.19],[-1.47,1.08,-.65,0,.62],.055);
    plane.position.y += .04*bob;
    plane.position.x += .048*Math.sin(time*.82);
    plane.rotation.z += .045*wave + .15*arc;
    plane.rotation.y = -.12*x;
    pose(clouds[0],[.67,.17,0,0,0],[.57,-.04,.53,1.55,0],[.48,.06,0,0,0],.07);
    pose(clouds[1],[-.56,.16,0,0,0],[-.73,-.215,.59,1.46,0],[-.72,.1,0,0,0],.12);
    clouds[0].position.x += .05*wave; clouds[1].position.x -= .055*wave;

    pose(ticket,[-1.44,.632,.58,.465,.44],[-1.12,-.47,.67,0,.08],[.923,.952,.54,.668,-.46],.45);
    ticket.rotation.y = -.34+.13*wave;
    ticket.rotation.x = .18+.12*bob; ticket.position.y += .057*Math.sin(time*1.23);
    pose(boarding,[-.5,-.4,.6,0,.15],[-.53,-.79,1.55,.76,.14],[.4,-.54,.59,0,-.37],.12);
    boarding.rotation.x = -.19; boarding.rotation.y = -.23;
    boarding.position.y += .038*wave;

    pose(gift.box,[-1.231,-.905,1.59,.74,-.236],[-1.07,-.52,.59,0,-.21],[-.26,-.313,.715,1.254,.025],.245);
    gift.box.rotation.x = .36+.05*wave;
    gift.box.rotation.y = -.47+.14*bob+.14*x;
    gift.box.position.y -= .044*bob;
    const open = smooth((spend-.46)/.54);
    gift.lid.position.y = .267 + open*(.696+.052*wave);
    gift.lid.position.x = -.482*open;
    gift.lid.rotation.z = open*(.34+.048*bob);
    gift.lid.rotation.x = open*.19;
    gift.shade(1-.93*open);
    pose(piles[0],[.74,-.51,0,0,0],[.48,-.825,1.03,1,0],[.66,-.75,.8,0,0]);
    pose(piles[1],[1,-.77,0,0,0],[.901,-1.008,1.24,1,0],[.821,-.932,1.17,1.14,0]);
    curls.forEach((curl,i) => {
      curl.visible = open>.01;
      curl.position.set(i ? .05 : -.51,-.126,.822);
      curl.scale.setScalar(open*(i ? .84 : .977));
      curl.rotation.y = .215*wave;
      curl.rotation.z = (i ? -.23 : .12)+.1*bob;
    });
    pose(loose[0],[1.476,-.538,1.37,.308,-.34],[1.59,.265,.88,.231,.12],[1.29,-.238,1.37,.305,.22],.32);
    pose(loose[1],[1.703,-1.034,.89,.172,.41],[-1.545,.405,.44,.187,-.4],[-1.615,-.409,1.22,.228,.24],.28);
    pose(loose[2],[-.784,1.33,-.74,.147,.39],[.56,-.107,1.52,.225,.08],[-.024,.454,1.245,.264,.17],.35);
    loose.forEach((o,i) => {
      o.rotation.order='ZXY';
      o.rotation.x = -.41-.26*i+.27*Math.cos(time*1.4+i*2);
      o.rotation.y = (i%2?-.88:.57)+.38*Math.sin(time+i*2)+TAU*t;
      o.position.y += .073*Math.sin(1.68*time+i);
    });
    // As the jet climbs, the last three tokens drop onto the tall pile.
    // The small rebounds are evaluated from the clock, independent of frame rate.
    const pile = piles[0].children;
    for (let i=3;i<6;i++) {
      const u = Math.max(0,age-.58-(i-3)*.295);
      const fall = Math.max(0,1-(u/.41)**2);
      const bounce = u>.41 ? Math.max(0,1-((u-.49)/.08)**2)*.054 : 0;
      const o = pile[i];
      o.position.y = i*.064+earn*(.89*fall+bounce);
      o.scale.setScalar(.288*(1-earn+earn*smooth(u/.195)));
      o.rotation.x = -1.16+earn*.75*fall;
    }
    renderer.render(scene,camera);
  }
  return {
    draw,
    resize(width, quality = 1) {
      const density = Math.max(1, Math.min(2.5, Math.max(1.5,devicePixelRatio)) * quality);
      const w = Math.round(Math.min(width*density, 1440*quality));
      if (canvas.width!==w) renderer.setSize(w,Math.round(w*5/6),false);
    }
  };
}
