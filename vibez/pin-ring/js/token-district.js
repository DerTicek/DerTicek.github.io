// A pocket-sized city on the edge of a token. Each stop is one batch of coloured
// geometry with its own canvas-printed sign. The sun and dial stay on the page.
// Static shadows move WITH the model: only an actual change of set needs a new map.
import * as T from '../../assets/vendor/three.module.min.js';
import { mesh, finish } from './token-mint.js';

const PI = Math.PI, TAU = 2*PI;
const ink = '#073f43', teal = '#0a8386', pool = '#56cbc6', pine = '#146964';
const cream = '#fff2d6', shell = '#ffdbb9', gold = '#e9b46b', salmon = '#ed825e', red = '#b84832';
const v = (x,y,z) => new T.Vector3(x,y,z);
function group(parent, x=0, y=0, z=0) {
  const item = new T.Group();
  parent.add(item);
  item.position.set(x,y,z);
  return item;
}

// Use a single draw for hundreds of independent mouldings, lights and tiles.
// Vertices keep their own normals, colours and contact shading.
function workshop(parent) {
  const p = [], n = [], c = [], indices = [];
  const matrix = new T.Matrix4(), normals = new T.Matrix3(), colour = new T.Color(), vertex = v(), unit = v();
  const brick = new T.BoxGeometry(), post = new T.CylinderGeometry(1,1,1,16), bead = new T.SphereGeometry(1,12,8);
  const orient = new T.Quaternion(), up = v(0,1,0);
  function put(geometry, tint, x,y,z, w=1,h=1,d=1, q) {
    const {position, normal} = geometry.attributes;
    matrix.compose(v(x,y,z),q || orient.identity(),v(w,h,d)); normals.getNormalMatrix(matrix);
    const start = p.length/3;
    colour.set(tint);
    for(let i=0; i<position.count; i++){
      vertex.fromBufferAttribute(position,i).applyMatrix4(matrix);
      unit.fromBufferAttribute(normal,i).applyMatrix3(normals).normalize();
      const f = .73+.27*Math.min(1,Math.max(0,vertex.y*3.2));
      p.push(vertex.x,vertex.y,vertex.z); n.push(unit.x,unit.y,unit.z);
      c.push(f*colour.r,f*colour.g,f*colour.b);
    }
    const ids = geometry.index?.array;
    for(let i=0;i<(ids?.length||position.count);i++)indices.push(start+(ids?ids[i]:i));
  }
  function box(t,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    put(brick,t,x,y,z,w,h,d,orient.setFromEuler(new T.Euler(rx,ry,rz)));
  }
  function ball(t,x,y,z,w,h=w,d=w) { put(bead,t,x,y,z,w,h,d); }
  function pole(t,x,y,z,r,h) { put(post,t,x,y,z,r,h,r); }
  function bar(t,a,b,r) {
    const mid = a.clone().lerp(b,.5), direction=b.clone().sub(a);
    put(post,t,mid.x,mid.y,mid.z,r,direction.length(),r,orient.setFromUnitVectors(up,direction.normalize()));
  }
  function rail(t,points,r) {
    put(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,r,6,false),t,0,0,0);
  }
  // An arch with a round fanlight. z is the face of the building.
  function arch(t,x,y,z,w,h,depth) {
    const r=w/2;
    const shape=new T.Shape().moveTo(-r,0).lineTo(r,0).lineTo(r,h-r)
      .absarc(0,h-r,r,0,PI,false).lineTo(-r,0);
    put(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12}),t,x,y,z);
  }
  function sign(title,x,y,z,w,h,fg=cream,bg=ink){
    const sheet=document.createElement('canvas');
    sheet.width=768; sheet.height=Math.ceil(768*h/w);
    const ctx=sheet.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.font='750 '+Math.round(sheet.height*.73)+'px "Red Hat Display"';
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(title,384,sheet.height*.52,716);
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
  }
  function build(){
    const geo=new T.BufferGeometry();
    for(const [key,data] of [['position',p],['normal',n],['color',c]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geo.setIndex(indices);
    const model=mesh(parent,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    model.castShadow=model.receiveShadow=true;
  }
  return {box,ball,pole,bar,rail,arch,sign,build,put};
}

function palm(w,x,z,height,lean) {
  const {rail,put,ball}=w;
  const top=v(x+lean,height,z);
  rail('#975334',[v(x,0,z),v(x+lean*.28,height*.42,z),top],.048);
  for(let i=0;i<11;i++){
    const a=TAU*i/11, long=i%2?.74:.56, lift=i%2?.23:.41;
    const leaf=new T.PlaneGeometry(1,1,2,9),pos=leaf.attributes.position;
    for(let j=0;j<pos.count;j++){
      const t=Math.floor(j/3)/9, fold=j%3-1;
      const across=-fold*.143*Math.sin(PI*t);
      pos.setXYZ(j,long*t*Math.cos(a)-across*Math.sin(a),lift*Math.sin(t*PI*.93)-.127*t-Math.abs(across)*.49,long*t*Math.sin(a)+across*Math.cos(a));
    }
    leaf.computeVertexNormals();
    put(leaf,[pine,'#268a73','#489f77'][i%3],top.x,top.y,top.z);
  }
  for(const s of [-1,1])ball('#b87540',top.x+s*.082,height-.08,z+.055,.087);
}

function umbrella(w,x,z,h,r) {
  const {pole,put,ball}=w;
  pole(gold,x,h/2,z,.018,h);
  for(let i=0;i<12;i++){
    const panel=new T.CylinderGeometry(.012,r,.21,4,1,true,i*TAU/12,TAU/12);
    put(panel,i%2?salmon:cream,x,h-.1,z);
  }
  ball(gold,x,h+.012,z,.035);
}

function hotel(w) {
  const {box,ball,pole,bar,arch,sign}=w;
  // A coral hotel on a little beach. Recessed windows, side shutters, tiny brass balconies.
  box(salmon,-.20,.94,-.46,1.66,1.88,.89);
  box(shell,.84,.64,-.39,.56,1.28,.88);
  for(const [x,width,y,z] of [[-.20,1.8,1.88,-.46],[.85,.64,1.28,-.39]]){
    box(cream,x,y,z,width,.09,1);
    box(red,x,y+.066,z,width-.08,.048,.92);
    box(shell,x,y+.116,z,width-.13,.055,.87);
  }
  for (const x of [-.78,-.2,.38]) {
    arch(cream,x,.04,.0,.425,.656,.051);
    arch(ink,x,.04,.051,.327,.588,.02);
    box(gold,x,.285,.081,.017,.50,.016);
    for(const y of [.954,1.529]) {
      box(cream,x,y,.005,.342,.472,.065);box(ink,x,y,.052,.25,.382,.032);
      box(pool,x-.056,y,.071,.102,.36,.012);
      box(cream,x,y,.14,.445,.049,.245);
      for(let j=-2;j<3;j++)box(cream,x+j*.085,y+.069,.24,.013,.142,.014);
      box(gold,x,y+.14,.24,.39,.02,.023);
    }
  }
  for(const y of [.37,.931]){
    box(cream,.865,y,.07,.29,.45,.055);box(teal,.865,y,.105,.23,.39,.032);
    for(let i=-2;i<3;i++)box(ink,.865,y+i*.065,.124,.22,.022,.031);
  }
  for(const s of [-1,1]){
    for (const z of [-.24,-.6])for(const y of [.38,.96])box(ink,s===1?1.123:-1.037,y,z,.027,.31,.16);
    pole(gold,-.23+s*.46,2.1,-.38,.023,.34);
  }
  box(gold,-.23,2.28,-.38,1.41,.4,.11);
  sign('H O T E L',-.23,2.28,-.319,1.354,.35);
  box(cream,-.2,.068,.142,1.65,.103,.38);
  // A turquoise oval pool, coping and a little ladder on the near side.
  for(const [y,r,d,t] of [[.031,.904,.477,cream],[.052,.83,.411,teal],[.057,.79,.38,pool]]) {
    const geo=new T.CylinderGeometry(1,1,.038,64);
    w.put(geo,t,-.27,y,.95,r,1,d);
  }
  for(const x of [-.58,-.35])w.rail(gold,[v(x,.04,1.48),v(x,.25,1.435),v(x,.25,1.33),v(x,.095,1.25)],.016);
  for(const x of [-.16,.06,.24])box('#b1eee0',x,.078, .93+.12*Math.sin(x*12),.20,.004,.018,0,-.2);
  palm(w,-1.23,.23,1.48,-.10);palm(w,1.22,-.16,1.21,.17);
  umbrella(w,1.027,.62,1,.473);
  for (const [x,z] of [[.81,1.03],[1.22,.782]]) {
    box(cream,x,.186,z,.244,.09,.506,.19,-.45);box(salmon,x,.299,z-.13,.246,.063,.275,.82,-.45);
    for(const s of [-1,1])bar(gold,v(x+s*.11,.03,z+.118),v(x+s*.11,.2,z-.11),.014);
  }
  for (let i=0;i<6;i++)ball(i%2?pine:teal,-1.28+i*.056,.13,.36+i*.092,.127,.148,.115);
}

function bistro(w) {
  const {box,pole,ball,bar,arch,sign}=w;
  box(cream,0,.956,-.48,2.11,1.91,.944);
  box(shell,0,1.868,-.48,2.26,.105,1.05);
  box(ink,0,1.977,-.48,2.34,.117,1.092);
  box(teal,0,2.063,-.48,2.193,.061,1);
  for(const x of [-.68,0,.68]){
    arch(shell,x,.08,-.005,.617,1.427,.053);
    arch(ink,x,.081,.052,.552,1.357,.05);
    arch('#d79759',x,.128,.102,.461,1.238,.01);
    box(ink,x,.68,.132,.026,1.16,.024);
    box(ink,x,.901,.132,.468,.035,.02);
    for(let j=-1;j<2;j++)box(salmon,x+j*.175,.267,.137,.15,.251,.021);
    for(let i=0;i<3;i++)box(teal,x,1.68,-.016+i*.019,.65,.056,.17);
  }
  for(const s of [-1,1])for(const z of [-.25,-.68]) {
    box(shell,s*1.065,.81,z,.037,1.29,.34);
    box(teal,s*1.092,.81,z,.046,1.16,.272);
    for(let i=-3;i<4;i++)box(ink,s*1.12,.83+i*.13,z,.031,.047,.29);
  }
  for(let i=-7;i<=7;i++){
    const x=i*.15,t=i%2?red:cream;
    box(t,x,1.32,.361,.151,.052,.72,.487);
    box(t,x,1.095,.68,.151,.159,.05);
    ball(t,x,1.018,.68,.075,.069,.025);
  }
  box(gold,0,1.751,.096,1.48,.357,.101);
  sign('C A F É',0,1.751,.15,1.412,.306);
  // Bentwood chairs on a tiled terrace.
  for(let i=-3;i<=3;i++) for(let j=0;j<4;j++) {
    if(j===3 && Math.abs(i)>2)continue;
    box((i+j)%2?shell:cream,i*.31,.018,.226+j*.303,.303,.029,.296);
  }
  for(const x of [-.54,.54]){
    pole(ink,x,.081,.812,.14,.055);pole(gold,x,.262,.812,.026,.376);
    pole(cream,x,.459,.812,.236,.055);pole(gold,x,.435,.812,.242,.023);
    pole(teal,x,.538,.812,.04,.133);
    for(const s of [-1,1]){
      ball(red,x+s*.036,.636,.812,.046);
      const cx=x+.35*s;
      pole(teal,cx,.27,.87,.119,.052);
      for(const z of [.798,.94])for(const k of [-1,1])bar(gold,v(cx+k*.119,.044,z),v(cx+k*.075,.272,z),.014);
      bar(ink,v(cx+s*.11,.23,.87),v(cx+s*.16,.55,.87),.017);
      box(teal,cx+s*.161,.519,.87,.056,.12,.246);
    }
  }
  for(const s of [-1,1]){
    const x=s*1.32;
    w.put(new T.CylinderGeometry(.204,.143,.286,24),salmon,x,.143,.141);
    pole(ink,x,.638,.141,.04,.93);
    for(const [dx,y,z,r,col] of [[0,1.26,.11,.343,pine],[-.016,1.53,.1,.239,'#4e9a6f'],[s*.13,1.20,.28,.184,teal],[-s*.16,1.31,.27,.177,'#2c865f']])ball(col,x+dx,y,z,r,r*1.2,r);
    for(let k=0;k<5;k++)ball(gold,x+.169*Math.cos(k*1.51),1.32+.226*Math.sin(k*1.51),.416,.041);
  }
}

function theatre(w) {
  const {box,pole,ball,rail,arch,sign}=w;
  box(ink,0,1.06,-.49,1.43,2.12,.9);
  for(const s of [-1,1]){
    box(teal,s*.86,.821,-.456,.47,1.64,.76);
    box(gold,s*.86,1.612,-.456,.518,.059,.805);
    for (let j=0;j<3;j++){
      box(gold,s*(.751+j*.12),.758,-.049,.022,1.39,.086);
      box(salmon,s*1.101,.781,-.205-j*.225,.04,1.18,.087);
    }
    box(teal,s*.604,1.222,.013,.22,2.444,.248);
    box(gold,s*.604,1.222,.139,.054,2.449,.044);
    for (let j=0;j<4;j++) {
      const h=2.27-j*.142;
      box(gold,s*(.12+j*.111),h,.009,.038,.7,.047);
    }
  }
  arch(gold,0,.03,.021,1.055,1.315,.096);
  arch(red,0,.046,.122,.965,1.219,.032);
  for(const s of [-1,1]){
    box(ink,s*.199,.469,.165,.357,.846,.039);
    box('#ffb368',s*.199,.591,.194,.295,.511,.047);
    box(gold,s*.087,.371,.223,.026,.217,.041);
  }
  for(let i=0;i<3;i++)box(i%2?salmon:cream,0,.05+i*.055,.275,1.314-i*.081,.046,.628-i*.133);
  box(red,0,.037,.985,.8,.046,1.29);
  for(const s of [-1,1]) {
    box(gold,s*.341,.063,.985,.018,.005,1.29);
    for(let j=0;j<3;j++){
      const x=s*(.516+j*.11), z=.51+j*.42;
      pole(gold,x,.276,z,.024,.522);pole(gold,x,.064,z,.092,.056);ball(gold,x,.534,z,.062);
      if(j<2)rail(red,[v(x,.491,z),v(x+s*.055,.338,z+.205),v(x+s*.11,.491,z+.42)],.025);
    }
    const x=s*1.257;
    pole(ink,x,.645,.444,.041,1.29);pole(gold,x,.13,.444,.087,.24);
    ball('#ffe5a0',x,1.353,.444,.132,.174,.132);
    pole(gold,x,1.496,.444,.104,.026);
  }
  box(red,0,1.435,.315,2.019,.564,.683);
  box(gold,0,1.435,.671,1.896,.44,.038);
  sign('V I B E Z   L I V E',0,1.435,.696,1.839,.387,ink,cream);
  for(const s of [-1,1])for(let i=-8;i<=8;i++)ball('#fff4ab',i*.118,1.435+s*.245,.692,.037);
  const star=new T.Shape();
  for(let j=0;j<10;j++){
    const a=PI*.5+j*PI/5,r=j%2?.143:.304;
    star[j?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
  }
  w.put(new T.ExtrudeGeometry(star,{depth:.077,bevelThickness:.017,bevelSize:.014,bevelSegments:2}),gold,0,2.193,.125);
}

function plinth(root) {
  const brass=finish('#e8ac69',.93), edge=finish('#ffdc94',.8);
  const disc=(r,y,h,mat)=>mesh(root,new T.CylinderGeometry(r,r,h,128),mat,0,y,0);
  disc(1.76,-.22,.32,brass);
  disc(1.797,-.197,.248,new T.MeshLambertMaterial({color:ink}));
  const w=workshop(root);
  for(let i=0;i<144;i++){
    const a=i/144*TAU, x=1.793*Math.sin(a),z=1.793*Math.cos(a);
    w.box(i%6?teal:gold,x,-.199,z,i%6?.017:.027,i%6?.078:.161,.014,0,a);
  }
  w.build();
  for(const y of [-.342,-.078]){
    const lip=mesh(root,new T.TorusGeometry(1.765,.043,10,160),edge,0,y);
    lip.rotation.x=PI/2;
  }
  const floor=disc(1.73,-.032,.061,new T.MeshLambertMaterial({color:'#ffdfb6'}));
  floor.receiveShadow=true;
  for(const r of [1.667,1.705]){
    mesh(root,new T.TorusGeometry(r,.008,5,160),brass).rotation.x=PI/2;
  }
}

export async function makeDistrict(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
  if(!gl)return null;
  await document.fonts.ready;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2.2,2.2,2,-2,.1,30);
  camera.position.set(0,4.78,10);camera.lookAt(0,.84,0);
  const world=group(scene), dial=group(world);
  scene.add(new T.HemisphereLight('#fff8ea','#ffe4cd',1.83));
  const sun=new T.DirectionalLight('#fff6de',2.24);
  sun.position.set(-4,7,3);sun.castShadow=true;
  const s=sun.shadow;
  s.mapSize.set(1024,1024);s.normalBias=.009;s.bias=-.00043;
  Object.assign(s.camera,{left:-2.42,right:2.42,top:2.52,bottom:-2.06,near:.1,far:16});
  s.camera.updateProjectionMatrix();world.add(sun,sun.target);
  const rim=new T.DirectionalLight('#fff9ec',1.02);
  rim.position.set(2,3,-4);scene.add(rim);
  plinth(dial);
  const sets=[];
  // Spread the one-time modelling across paints before the first turn.
  for(const build of [hotel,bistro,theatre]){
    const set=group(world), w=workshop(set); build(w); w.build();
    set.visible=false;sets.push(set);
    if(!document.hidden)await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  // The lens orbits the table. The lights and the stored shadow stay in
  // model space, so inspecting the tiny details by pointer costs only one pass.
  let active=-1, rise=-1;
  renderer.localClippingEnabled=true;
  const surface=new T.Plane(v(0,1,0),.001);
  for(const set of sets)set.traverse(item=>{
    if(!item.material)return;
    item.material.clippingPlanes=[surface]; item.material.clipShadows=true;
  });
  function draw(index,angle=0,level=1,lean=0) {
    if(active!==index){
      sets.forEach((g,i)=>g.visible=i===index);
      active=index;
      renderer.shadowMap.needsUpdate=true;
    }
    if(rise!==level || renderer.shadowMap.needsUpdate){
      rise=level;
      sets[index].position.y=(level-1)*2.77;
      renderer.shadowMap.needsUpdate=true;
    }
    const a=.345-angle;
    camera.position.set(10*Math.sin(a),4.78+lean,10*Math.cos(a));
    camera.lookAt(0,.84,0);
    renderer.render(scene,camera);
  }
  function resize(w){
    const side=Math.min(1440,Math.round(w*Math.min(devicePixelRatio,2)));
    renderer.setSize(side,Math.round(side*10/11),false);
  }
  function restore(){
    // Three rebuilds the GL state after a context loss. Rebuild the shadow
    // on the next visible draw, then leave it cached as before.
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
  }
  return {draw,resize,restore};
}
