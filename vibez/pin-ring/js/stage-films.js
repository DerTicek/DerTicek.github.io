import { T, PI, TAU, group, mesh, block, rounded, solid, bead, wire, hoop, v, print, label, basic,
  finish, ink, ivory, coral, teal, gold, light, cutout, ticket, maskFilm, shadow, orbit, smooth } from './stage-kit.js';
import { mint } from './token-mint.js';

const enamel=finish(teal,.18), navy=finish(ink,.12), cream=finish(ivory,.04), peach=finish(coral,.14);
const pop = a => a < 0 ? 0 : 1-Math.exp(-6*a)*Math.cos(8*a);
const kick = a => Math.sin(PI*smooth(a/1.35));
const polish = a => { gold.uniforms.polish.value=light.uniforms.polish.value=-1.1+((a+.5)%5.2)*1.6; };

export async function build(page,scene,host) {
  if(page==='travel') maskFilm(scene,cabinWindow());
  else if(page==='app') maskFilm(scene,rounded(32/9*715/1486,32/9,.28));
  else maskFilm(scene,rounded(2,32/9,.09));
  const update=await ({app:handset, 'going-out':marquee, business:terrace, travel:flight, rewards:present, about:collection})[page](scene,host);
  return frame => { polish(frame.t); update(frame); };
}

function tile(parent,i) {
  const icon=group(parent);
  const base=[enamel,peach,cream,navy,cream,enamel][i];
  const face=base===cream?navy:cream;
  block(icon,base,.54,.54,.103,.119);
  // A stamped V flashes on the reverse as the tile spins.
  const stamp=new T.Shape().moveTo(-.17,.145).lineTo(-.086,.145).lineTo(0,-.061)
    .lineTo(.086,.145).lineTo(.17,.145).lineTo(.041,-.15).lineTo(-.041,-.15);
  solid(icon,stamp,gold,.013,.005,0,0,-.077);
  const art=group(icon,0,0,.079);
  const stroke=(pts,r=.017)=>wire(art,face,pts.map(([x,y])=>v(x,y)),r);
  if (i===0) {
    const wing=new T.Shape();
    const points=[[0,.195],[.027,.158],[.03,.047],[.173,-.042],[.173,-.083],[.028,-.033],
      [.022,-.131],[.075,-.17],[.075,-.192],[0,-.17]];
    wing.setFromPoints([...points,...points.slice(1,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>new T.Vector2(x,y)));
    solid(art,wing,face,.01,.004).rotation.z=-.66;
  } else if (i===1) {
    block(art,face,.334,.222,.012,.075,0,.027);
    solid(art,new T.Shape().moveTo(-.103,-.057).lineTo(-.107,-.157).lineTo(-.006,-.066),face,.012,.003);
    for(const x of [-.087,0,.087]) bead(art,base,.024,x,.031,.013);
  } else if (i===2) {
    block(art,face,.335,.245,.016,.045,0,-.022);
    block(art,face,.133,.063,.016,.027,-.036,.11);
    hoop(art,base,.074,.016,.022).position.y=-.018;
    bead(art,base,.018,.116,.048,.018);
  } else if(i===3) {
    stroke([[-.141,.163],[-.141,.043],[-.095,.015],[-.048,.043],[-.048,.163]],.014);
    stroke([[-.095,.163],[-.095,-.17]],.014);
    stroke([[.097,.16],[.097,-.17]]);
    solid(art,new T.Shape().moveTo(.083,.16).quadraticCurveTo(.002,.106,.023,-.026)
      .lineTo(.095,-.026).lineTo(.095,.16),face,.012,.005);
  } else if(i===4) {
    const star=new T.Shape();
    for(let j=0;j<10;j++) {
      const r=j%2?.089:.184, a=PI/2+j*PI/5;
      star[j?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
    }
    solid(art,star,face,.02,.006);
  } else {
    block(art,face,.318,.288,.02,.033,0,-.019);
    for(const x of [-.093,.093])block(art,face,.033,.081,.013,.012,x,.138);
    block(art,base,.308,.019,.01,.006,0,.041,.018);
    for(const x of [-.073,0,.073])for(const y of [-.021,-.088])bead(art,base,.018,x,y,.019);
  }
  return icon;
}

function handset(scene,host) {
  const section=host.closest('section');
  const sky=group(scene);
  const outer=orbit(sky,1.963,.56,1.049,false,true), inner=orbit(sky,1.85,-.59,.763,true,true);
  const apps=Array.from({length:6},(_,i)=>tile(sky,i));
  // The phone stays put. The icons ride two crossing paths, then drop into
  // the light on the table on the same scroll beat as the film's pin.
  const positions=[[1.27,1.065,.97],[-1.29,.825,1.04],[-.91,-1.23,.95],
    [1.32,-.87,.93],[.71,1.39,.65],[-1.47,-.42,.66]];
  return ({t,age,press,x,y})=>{
    const p=section.stageProgress || 0;
    const shrink=smooth((p-.305)/.18), boost=kick(press);
    sky.visible=shrink<1;
    sky.position.set(shrink*.32,-shrink*.42,0);
    sky.scale.setScalar(1-shrink);
    sky.rotation.z=-.78*shrink;
    outer(.3*t+boost,x,y); inner(-.21*t-boost,x,y);
    apps.forEach((item,i)=>{
      const [u,h,s]=positions[i], wave=t*1.05+i*1.54, arriving=pop((age-.05*i)*1.24);
      const lift=boost*(i%2?.14:.099), radius=.68+.32*arriving+lift;
      item.position.set(u*radius+.088*Math.cos(wave)+x*.126,h*radius+.077*Math.sin(wave)-y*.121,2.08+.26*Math.cos(wave));
      item.scale.setScalar(s*arriving);
      item.rotation.set(.16*Math.sin(wave)+y*.22,-.31*Math.sign(u)+x*.36+.19*Math.cos(wave)+TAU*smooth((press-i*.056)/1.01),
        -.23*Math.sign(u)+.14*Math.sin(wave));
    });
  };
}

// A chasing row of bulbs in a gilt theatre sign. The last light reaches
// the far end as the camera passes the door and the split-flap clock flips.
function marquee(scene) {
  const sign=group(scene,0,1.18,.37);
  shadow(scene,2.6,.68,.09,.91,.025,.66);
  block(sign,gold,2.43,.636,.12,.125);
  block(sign,navy,2.36,.573,.042,.106,0,0,.071);
  block(sign,light,2.14,.381,.043,.039,0,0,.117);
  block(sign,cream,2.107,.354,.047,.03,0,0,.138);
  print(sign,2.068,.332,.181,(c,h)=>{
    label(c,'T O N I G H T',500,h*.54,103,ink,800);
    for(const x of [65,935])label(c,'✦',x,h*.5,64,'#b85436');
  });
  const bulbs=[], bright=basic('#fff9ce'), warm=basic('#edaa55');
  for(const s of [-1,1]) {
    for(let j=0;j<20;j++) bulbs.push(bead(sign,warm,.028,s*(j-9.5)*.11,.245*s,.136));
    for(let j=0;j<4;j++) bulbs.push(bead(sign,warm,.028,s*1.125,s*(.168-.112*j),.136));
    const stop=s<0?-.928:-1.722;
    block(scene,navy,.068,1.16-stop,.04,.019,s*.991,(1.16+stop)/2,.04);
    block(scene,gold,.017,1.16-stop,.036,.007,s*.962,(1.16+stop)/2,.072);
    for(const end of [stop,.733])block(scene,gold,.118,.098,.061,.014,s*.993,end,.084);
  }
  // Stack the leaves like a folding fan. Each complete leaf is thinner than
  // the depth step, so its enamel never shares a plane with another leaf.
  const crown=group(sign,0,.25,-.142), rays=[];
  for(let i=-4;i<=4;i++) {
    const layer=2*Math.abs(i)-(i<0?1:0);
    const g=group(crown,0,0,-.018*layer);
    const h=.55-.059*Math.abs(i);
    solid(g,rounded(.148,h,.07),gold,.005,.0025,0,h/2);
    solid(g,rounded(.106,h-.04,.052),i%2?peach:enamel,.004,.0015,0,h/2,.009);
    rays.push(g);
  }
  const stubs=[ticket(scene),ticket(scene)];
  return ({age,t,press,film,x,y,phone})=>{
    const lightUp=kick(press)+Math.exp(-((film-3.23)**2)*6);
    const up=pop(age*1.42);
    sign.position.y=1.03+.16*up+.019*Math.cos(1.48*t)+lightUp*.095;
    sign.scale.setScalar((phone?.945:1)*(.84+.16*up));
    sign.rotation.set(-.064+y*.091,.136*x+.078*Math.sin(t*.77),.036+.012*x);
    rays.forEach((g,i)=>{g.rotation.z=(i-4)*(.251+.038*lightUp)*pop(age-.12);});
    bulbs.forEach((lamp,i)=>{
      const lit=((Math.floor(t*9)+i)%5)<2 || lightUp>.6;
      lamp.material=lit?bright:warm; lamp.scale.setScalar(lit?.032:.022);
    });
    stubs.forEach((stub,i)=>{
      const f=pop(age-.29-.14*i);
      stub.position.set(-1.144+.184*i-.135*lightUp+.043*Math.sin(t),.068+.23*i+.107*lightUp+.042*Math.cos(t*1.3+i),.44-i*.16);
      stub.rotation.set(.08+y*.26,.28*x+.16+.16*Math.cos(t+i),.27+.34*i+.08*Math.sin(t*.81+i)+i*lightUp*.26);
      stub.scale.setScalar(.533*f);
    });
  };
}

// The film ends inside the light. The far wall settles first, then the
// pendants, chairs and cups come down onto the checkerboard floor.
function diningRoom(scene) {
  const room=group(scene,0,-1.725,.069);
  const wall=group(room);
  const windowFrame=group(room,0,.378);
  const arch=(w,h)=>new T.Shape().moveTo(-w/2,0).lineTo(w/2,0)
    .lineTo(w/2,h-w/2).absarc(0,h-w/2,w/2,0,PI).closePath();
  solid(windowFrame,arch(1.742,2.214),gold,.03,.021);
  solid(windowFrame,arch(1.684,2.188),navy,.03,.018,0,0,.041);
  const glass=basic('#ffbe7b');
  solid(windowFrame,arch(1.553,2.118),glass,.02,.007,0,0,.084);
  const floor=print(room,1.93,.426,.116,(c,h)=>{
    for(let i=0;i<4;i++) for(let j=0;j<12;j++){
      c.fillStyle=(i+j)%2?'#f7dcc1':'#c57452';
      c.fillRect(j*84,i*h/4,84,h/4+1);
    }
  });
  floor.position.y=.17;
  for (const x of [-.399,.399])block(windowFrame,navy,.03,1.785,.021,.013,x,.895,.123);
  block(windowFrame,navy,1.59,.033,.021,.013,0,1.363,.121);
  for(const s of [-1,0,1]){
    const bar=group(windowFrame,0,1.365,.128);
    bar.rotation.z=s*.774;
    block(bar,navy,.031,.75,.023,.013,0,.366,0);
  }
  block(wall,peach,1.865,.434,.07,.092,0,.578,.216);
  block(wall,cream,1.89,.093,.069,.032,0,.811,.16);
  const lights=[];
  for(const x of [-.513,0,.513]){
    const lamp=group(room,x,2.772,.336);
    lights.push(lamp);
    wire(lamp,navy,[v(0,0),v(0,-.741)],.011);
    bead(lamp,basic('#fff6c4'),.091,0,-.81,0);
    mesh(lamp,new T.CylinderGeometry(.036,.174,.144,28),enamel,0,-.735);
    mesh(lamp,new T.CylinderGeometry(.183,.183,.022,28),gold,0,-.812);
  }
  const furniture=group(room,0,0,.302), chairs=[];
  for(const s of [-1,1]){
    const chair=group(furniture,s*.573,.152,.113);
    chairs.push(chair);
    shadow(chair,.719,.141,.02,-.025,-.03);
    for(const k of [-1,1])wire(chair,navy,[v(.111*k,.419),v(.149*k,0)],.029);
    wire(chair,enamel,[v(-.173,.44),v(-.18,.818),v(-.121,.92),v(.121,.92),v(.18,.818),v(.173,.44)],.052);
    block(chair,enamel,.398,.093,.159,.044,0,.425);
    block(chair,enamel,.301,.127,.056,.055,0,.804);
    chair.rotation.y=-s*.473;
  }
  shadow(furniture,.87,.19,.015,.068,.226);
  mesh(furniture,new T.CylinderGeometry(.043,.064,.775,24),navy,0,.494,.257);
  mesh(furniture,new T.CylinderGeometry(.207,.241,.086,36),gold,0,.118,.254);
  const table=group(furniture,0,.926,.254);
  table.rotation.x=.191;
  mesh(table,new T.CylinderGeometry(.486,.486,.086,48),cream);
  mesh(table,new T.CylinderGeometry(.493,.493,.033,48),gold,0,-.025);
  const cups=[];
  for(const s of [-1,1]){
    const cup=group(table,s*.212,.049);
    cups.push(cup);
    mesh(cup,new T.CylinderGeometry(.152,.136,.022,28),cream);
    mesh(cup,new T.CylinderGeometry(.109,.073,.135,28),cream,0,.082);
    mesh(cup,new T.CylinderGeometry(.096,.096,.008,28),basic('#79452d'),0,.151);
    hoop(cup,cream,.049,.015).position.set(s*.102,.083,0);
  }
  return (elapsed,t,x)=>{
    room.visible=elapsed>0;
    if(!room.visible)return;
    wall.scale.y=pop(elapsed*1.95);
    windowFrame.scale.y=pop(elapsed*1.5);
    floor.scale.y=smooth(elapsed*4);
    furniture.scale.setScalar(pop((elapsed-.24)*1.48));
    lights.forEach((lamp,i)=>{
      lamp.scale.y=pop((elapsed-.13-i*.081)*1.1);
      lamp.rotation.z=.063*Math.cos(t*1.76-i)+x*.103;
    });
    chairs.forEach((chair,i)=>chair.scale.setScalar(pop((elapsed-.395-i*.076)*1.36)));
    cups.forEach((cup,i)=>{
      const drop=pop((elapsed-.611-i*.12)*1.74);
      cup.scale.setScalar(drop);
      cup.position.y=.057+.504*(1-drop);
    });
  };
}

// The shop canopy is sewn from curved alternating panels. Each scallop
// pivots independently, so a breeze passes across the whole length.
function terrace(scene,host) {
  const canopy=group(scene,0,1.706,.104);
  const hem=[], roof=finish('#057176',.06), pale=finish('#fff0d5',.03);
  shadow(scene,2.65,.85,.063,1.025,.022,.76);
  const width=2.5/11;
  for(let i=-5;i<=5;i++){
    const mat=(i+5)%2?pale:roof;
    const geo=new T.PlaneGeometry(width,1,1,12), p=geo.attributes.position;
    for(let j=0;j<p.count;j++){
      const a=(.5-p.getY(j))*PI/2;
      p.setXYZ(j,p.getX(j),.484*(Math.cos(a)-1),.6*Math.sin(a));
    }
    geo.computeVertexNormals();
    mesh(canopy,geo,mat,i*width,0,0);
    const flap=group(canopy,i*width,-.483,.6);
    const r=width/2;
    const seam=new T.Shape().moveTo(-r,0).lineTo(r,0).lineTo(r,-.12)
      .absarc(0,-.12,r,0,-PI,true).lineTo(-r,0);
    solid(flap,seam,mat,.024,.003);
    hem.push(flap);
  }
  block(canopy,gold,2.55,.052,.054,.022,0,0,.022);
  for (const s of [-1,1]){
    bead(canopy,light,.066,s*1.294,0,.02);
    block(scene,enamel,.112,3.32,.072,.036,s*.995,-.039,.01);
    block(scene,gold,.022,3.32,.026,.008,s*.976,-.039,.075);
    for(const h of [-1.64,.92])block(scene,gold,.192,.12,.108,.023,s*.994,h,.079);
  }
  const sign=group(scene,1.402,.944,.51);
  wire(scene,gold,[v(.96,.865,.18),v(1.12,1.044,.28),v(1.46,1.048,.32),v(1.828,1.048,.32)],.024);
  for(const s of [-1,1])wire(sign,gold,[v(.27*s,.11),v(.27*s,-.22)],.012);
  const plaque=group(sign,0,-.364);
  block(plaque,gold,1.056,.423,.064,.175);
  block(plaque,navy,1.006,.374,.043,.158,0,0,.055);
  print(plaque,.865,.288,.094,(c,h)=>label(c,'O P E N',500,h*.5,205,ivory,720));
  const open=host.parentElement.querySelector('.bz-clock-l');
  const pots=[];
  for(const s of [-1,1]){
    const pot=group(scene,s*1.26,-1.77,.33);
    pots.push(pot);
    shadow(pot,.965,.16,.098,-.018,0);
    mesh(pot,new T.CylinderGeometry(.209,.149,.397,32),peach,0,.2,0);
    mesh(pot,new T.CylinderGeometry(.228,.216,.074,32),cream,0,.38,0);
    mesh(pot,new T.CylinderGeometry(.198,.198,.027,32),navy,0,.41,0);
    for(let j=0;j<8;j++){
      const leaf=group(pot,0,.403,0);
      leaf.rotation.set(.21*Math.cos(j*2.7),j*1.35,(j-3.5)*.302);
      const tall=.326+.126*Math.sin(j*40);
      bead(leaf,[roof,enamel,navy][j%3],1,0,tall,0).scale.set(.106,tall,.044);
      wire(leaf,gold,[v(0,0,.046),v(0,tall*1.31,.046)],.004);
    }
  }
  const interior=diningRoom(scene);
  let angle=0, entered=null;
  return ({age,t,press,x,y,phone,film,dt})=>{
    if (film<3.12) entered=null;
    else if(entered===null) entered=t;
    interior(entered===null ? 0 : t-entered-.11,t,x);
    const burst=kick(press), breeze=.17*Math.sin(1.6*t)+.64*burst;
    const target=open?.classList.contains('is-open')?1:0;
    angle+=(target-angle)*(1-Math.exp(-dt*5.4));
    canopy.scale.y=pop(age*1.44);
    canopy.rotation.x=.047*y+.023*Math.sin(t*1.8);
    hem.forEach((flap,i)=>{flap.rotation.x=-.25-breeze-.26*Math.sin(t*2.2+i*.47+x*1.5);});
    sign.rotation.set(.19*Math.sin(t)+y*.19,.22*x+.18*Math.sin(t*1.42)+angle*TAU,
      .123*Math.cos(1.72*t)+x*.087+burst*.39);
    sign.scale.setScalar(pop(age-.29)*(phone?.87:1));
    pots.forEach((pot,i)=>{
      pot.scale.setScalar(pop(age-.22-i*.19));
      pot.rotation.z=(.026+breeze*.08)*Math.sin(t*1.6+i)+x*.042;
    });
  };
}

// Concentric quarter circles about fixed centres. The film, the depth mask
// and all four lips of the window meet on this same profile.
function cabinWindow(offset=0) {
  const x=1-.83, y=16/9-.83, r=.83+offset;
  return new T.Shape().absarc(x,-y,r,-PI/2,0).absarc(x,y,r,0,PI/2)
    .absarc(-x,y,r,PI/2,PI).absarc(-x,-y,r,PI,1.5*PI).closePath();
}

function flight(scene) {
  function trim(mat,offset,width,z) {
    const edge=cabinWindow(offset);
    edge.holes.push(cabinWindow(offset-width));
    solid(scene,edge,mat,.035,.006,0,0,z);
  }
  trim(cream,.137,.115,.039);
  trim(gold,.066,.063,.078);
  trim(navy,.013,.037,.103);
  trim(light,.119,.012,.09);
  for(const s of [-1,1]) {
    for(let i=-2;i<=2;i++)bead(scene,gold,.021,s*1.092,i*.416,.112);
    for(let i=1;i<6;i++) {
      const a=i*PI/6;
      bead(scene,gold,.021,.914*Math.cos(a)+Math.sign(3-i)*.163,s*(.959+.905*Math.sin(a)),.112);
    }
  }
  const route=group(scene,0,.24,-1.96);
  const fly=orbit(route,1.971,.46,1.003,true);
  const pass=ticket(scene,true);
  const tag=group(scene);
  const brass=finish('#d49250',.82);
  hoop(tag,brass,.162,.026,.067).position.y=.386;
  block(tag,enamel,.571,.84,.057,.168);
  block(tag,gold,.473,.728,.019,.137,0,0,.055);
  block(tag,navy,.448,.70,.018,.128,0,0,.077);
  bead(tag,brass,.046,0,.272,.109);
  print(tag,.42,.335,.106,(c,h)=>{
    label(c,'V I B E Z',500,164,169,ivory);
    label(c,'DXB',500,h*.68,352,'#ffd7a3',730);
  });
  return ({t,age,press,x,y})=>{
    const jump=kick(press);
    fly(-.54*t-jump,x,y);
    pass.position.set(-1.166+.071*Math.sin(t*.8)+x*.083,.99+.064*Math.cos(t*1.15)-y*.065+.17*jump,.65);
    pass.scale.setScalar(.627*pop(age-.13));
    pass.rotation.set(.16+y*.27,.21+x*.29+.08*Math.sin(t),.27+.05*Math.sin(t)+jump*.211);
    tag.position.set(1.263+.057*Math.cos(t*1.67)+x*.054,1.087+.059*Math.sin(t*1.3)+jump*.16,.47);
    tag.rotation.set(-.12+.15*y,-.32+.25*x+.199*Math.sin(t)+TAU*smooth(press/1.26),-.28-.105*Math.cos(t*1.52));
    tag.scale.setScalar(.78*pop(age-.34));
  };
}

// Cut a strip of satin along a spline, rolling the weave from one edge to
// the other. The foil shader lights both faces of the curls as the lid jumps.
function ribbon(host, points, width, material, twist) {
  const shape=new T.CatmullRomCurve3(points.map(p=>v(...p)));
  const geo=new T.PlaneGeometry(1,1,64,3), p=geo.attributes.position;
  for(let i=0;i<=64;i++){
    const u=i/64, centre=shape.getPointAt(u), tangent=shape.getTangentAt(u);
    const across=v(-tangent.y,tangent.x,0).normalize().applyAxisAngle(tangent,twist(u));
    const normal=tangent.clone().cross(across).normalize();
    for(let j=0;j<=3;j++) {
      const d=(1.5-j)/3;
      const point=centre.clone().addScaledVector(across,width*d).addScaledVector(normal,width*(.5-Math.abs(d))*.18);
      p.setXYZ(i+j*65,point.x,point.y,point.z);
    }
  }
  geo.computeVertexNormals();
  const satin=material.clone(); satin.side=T.DoubleSide;
  return mesh(host,geo,satin);
}

function present(scene) {
  const {small}=mint();
  const bow=group(scene,0,1.118,.21);
  const satin=finish('#07898b',.42);
  shadow(scene,2.36,.679,.028,.878,.023,.69);
  block(bow,cream,2.105,.352,.183,.062);
  block(bow,satin,2.13,.221,.204,.044,0,0,.031);
  const loops=[];
  for(const s of [-1,1]){
    const loop=group(bow,0,.069,.17); loops.push(loop);
    ribbon(loop,[[0,0,.04],[.27*s,.294,.13],[.664*s,.422,-.071],[.812*s,.291,-.06],
      [.663*s,.089,.033],[.311*s,.056,.159],[.028*s,.08,.08]],.28,satin,u=>s*(1.17-.77*Math.sin(PI*u)+u*1.45));
    ribbon(loop,[[0,.047,.119],[.26*s,-.101,.15],[.415*s,-.362,.22],[.656*s,-.543,.36],
      [.78*s,-.446,.261],[.751*s,-.351,.128],[.619*s,-.533,.189],[.816*s,-.78,.243]],.133,satin,u=>s*(.22+5.88*u));
  }
  block(bow,satin,.284,.257,.231,.103,0,.133,.375);
  const coins=Array.from({length:5},()=>{const coin=small.clone();scene.add(coin);return coin;});
  const paths=[[-.837,.65,.195],[1.235,.791,.263],[-.494,.084,.124],[.96,-.042,.193],[.98,1.591,.131]];
  const wisps=[];
  for(const s of [-1,1]){
    const curl=group(scene,s*.907,.802,.227);
    ribbon(curl,[[0,0,0],[.294*s,.131,.16],[.492*s,.446,.01],[.348*s,.517,-.16],
      [.267*s,.383,.031],[.499*s,.256,.218],[.703*s,.479,.03]],.036,light,u=>u*4);
    wisps.push(curl);
  }
  return ({t,x,y,age,press,phone})=>{
    const burst=kick(press);
    const spring=pop(age*1.33);
    bow.scale.setScalar(.67+.33*spring);
    bow.position.y=1.07+.179*burst+.043*Math.sin(t*1.45)+.116*(spring-1);
    bow.rotation.set(y*.124,x*.108,.04+.037*Math.sin(t*1.19)+.079*burst);
    loops.forEach((g,i)=>{
      g.rotation.z=(i?1:-1)*(.076*Math.sin(t*1.29+i)+.169*burst);
      wisps[i].scale.setScalar(pop(age-.29-i*.1)*(.88+.31*burst));
      wisps[i].rotation.z=.22*Math.cos(t*1.3+i);
    });
    coins.forEach((coin,i)=>{
      const [u,h,r]=paths[i], a=t*1.41+i*1.8, p=smooth((press-i*.057)/1.24);
      const rise=Math.sin(p*PI);
      const land=pop(age-.24-i*.107);
      const X=phone && u>0 ? u*.87 : u;
      coin.scale.setScalar(r*land);
      coin.position.set(X*land+.051*Math.sin(a)+.082*x,h+.075*Math.cos(a)+.52*rise-.51*(1-land)-y*.074,.714);
      coin.rotation.set(.19+.298*Math.cos(a)+.33*y,.46*Math.sign(X)+.48*Math.sin(a*.81)+.4*x+TAU*p,.38*Math.cos(a*.5));
    });
  };
}

async function collection(scene,host) {
  const chat=tile(scene,1), stub=ticket(scene), plane=await cutout(scene,'travel/plane-p0',1.45);
  const paths=group(scene,0,0,-1.95);
  const line=orbit(paths,1.911,.47,.857), dashes=orbit(paths,1.749,-.743,.857,true);
  const props=[chat,stub,plane];
  const parts=[...host.closest('figure').querySelectorAll('figcaption p')];
  let selected=-1;
  parts.forEach((el,i)=>{
    el.addEventListener('pointerenter',()=>{selected=i;});
    el.addEventListener('pointerleave',()=>{selected=-1;});
  });
  const lift=[0,0,0];
  const poses=[[-1.126,.529,1.36,.22],[-1.049,-.826,.566,-.227],[1.023,.88,1,.379]];
  return ({film,t,x,y,dt})=>{
    line(t*.32,x,y); dashes(-t*.27,x,y);
    props.forEach((object,i)=>{
      const [u,h,s,r]=poses[i];
      const arrived=pop((film-[.67,1.315,2.072][i])*1.15);
      lift[i]+=(Number(i===selected)-lift[i])*(1-Math.exp(-dt*6));
      const angle=t*1.19+i;
      object.position.set(u*arrived+.068*Math.sin(angle)+x*.129,h*arrived+.065*Math.cos(angle)-y*.089,.52);
      object.scale.setScalar(s*arrived*(1+.155*lift[i]));
      object.rotation.set(.095*Math.cos(angle)+y*.22,i===2?0:.22*x-.27*Math.cos(angle),r+.094*Math.sin(angle));
    });
  };
}
