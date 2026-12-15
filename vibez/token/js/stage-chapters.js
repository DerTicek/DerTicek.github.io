// The material library and the film coordinate system are shared with the
// openings. Each of these sets loads only when its chapter is near the reader.
import { T, PI, TAU, group, mesh, block, rounded, solid, bead, wire, hoop, v, print, label, basic,
  finish, ink, ivory, coral, teal, gold, light, shadow, orbit, smooth, paint } from './stage-kit.js';
import { mint } from './token-mint.js';

const deep=finish(ink,.16), enamel=finish(teal,.21), red=finish(coral,.16);
const spring=t=>1-Math.exp(-5*t)*Math.cos(8*t);
const pulse=t=>Math.sin(PI*smooth(t));
const swing=t=>Math.sin(11*t)*Math.exp(-2.5*t);

function turned(parent,mat,profile,y=0) {
  const path=profile.map(([x,h])=>new T.Vector2(x,h));
  return mesh(parent,new T.LatheGeometry(path,80),mat,0,y,0);
}

export async function build(name,scene,host) {
  const compose={keys,ride,supper,music,itinerary,medallion,service}[name];
  const move=await compose(scene,host);
  return frame=>{
    gold.uniforms.polish.value=light.uniforms.polish.value=-1.24+(frame.t%5.8)*1.12;
    move(frame);
  };
}

// A hotel key and a numbered enamel fob share the same split ring. They
// swing about the eyelet with different periods and settle under gravity.
function keys(scene) {
  const ring=group(scene,.59,1.8,.22);
  const cast=shadow(scene,1.66,1.67,.61,1.12,0,.4);
  hoop(ring,gold,.206,.035);
  hoop(ring,light,.205,.012,.029);
  const key=group(ring,-.147,-.145,-.057);
  hoop(key,gold,.143,.05);
  block(key,gold,.115,.83,.053,.029,0,-.55);
  block(key,light,.024,.782,.012,.01,-.028,-.548,.035);
  for(const [y,w] of [[-.67,.132],[-.8,.102],[-.914,.162]]) {
    block(key,gold,w,.083,.05,.019,-w/2,y);
  }
  const fob=group(ring,.077,-.19,.079);
  const path=new T.Shape().moveTo(-.074,.12).quadraticCurveTo(0,.202,.074,.12)
    .lineTo(.353,-.301).quadraticCurveTo(.409,-.389,.353,-.477)
    .lineTo(.074,-.9).quadraticCurveTo(0,-.981,-.074,-.9)
    .lineTo(-.353,-.477).quadraticCurveTo(-.409,-.389,-.353,-.301).closePath();
  solid(fob,path,gold,.053,.022);
  const inset=solid(fob,path,enamel,.035,.01,0,-.031,.053);
  inset.scale.set(.894,.92,1);
  hoop(fob,light,.046,.016,.093);
  bead(fob,deep,.037,0,0,.081);
  const number=print(fob,.598,.57,.082,c=>{
    label(c,'R O V E',500,230,119,ivory);
    label(c,'14',500,532,424,ivory,500);
    label(c,'D U B A I',500,820,83,ivory);
  },384);
  number.position.y=-.403;
  return ({t,progress,x,y,press,phone})=>{
    const sway=.098*Math.sin(2.19*t)+.49*swing(press)+.38*swing(t)+.1*x;
    ring.position.set(phone?.4:.646,1.82-(progress-.5)*.49,.22);
    ring.rotation.set(.081+y*.21,x*.205,sway);
    ring.scale.setScalar((phone?.91:1.04)*spring(1.34*t));
    key.rotation.z=-.42+.103*Math.sin(t*2.7)+.28*swing(press);
    fob.rotation.set(.09+.07*Math.sin(2*t),.236+x*.286,.194+.068*Math.cos(2*t));
    cast.position.x=ring.position.x+.06+sway*.5;
    cast.position.y=ring.position.y-.75;
  };
}

// Two independent pendants and the string of fairy lights above the
// restaurant. The translucent light pools are behind the spun metal shades.
function supper(scene) {
  const cable=[v(-1.449,1.884),v(-.69,1.46),v(.08,1.404),v(.98,1.713),v(1.413,1.92)];
  const strand=new T.CatmullRomCurve3(cable);
  wire(scene,deep,cable,.009);
  const warm=basic('#fff1bd');
  // Keep the tint independent of the falloff. WebKit can leave coloured
  // speckles when it uploads a translucent gradient as a colour texture.
  const falloff=paint(96,c=>{
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'#adadad'); g.addColorStop(.45,'#4a4a4a'); g.addColorStop(1,'#000');
    c.fillStyle=g; c.fillRect(-1,-1,2,2);
  });
  const glow=new T.MeshBasicMaterial({color:'#ffce62',alphaMap:falloff,transparent:true,depthWrite:false});
  const bulbs=Array.from({length:11},(_,i)=>{
    const p=strand.getPointAt((i+.5)/11);
    block(scene,gold,.038,.057,.024,.009,p.x,p.y-.018,0);
    bead(scene,warm,.044,p.x,p.y-.071,0);
    return mesh(scene,new T.PlaneGeometry(.346,.346),glow.clone(),p.x,p.y-.071,-.06);
  });
  const reflector=paint(128,c=>{
    const g=c.createRadialGradient(0,0,.24,0,0,1);
    g.addColorStop(0,'#fff6c8'); g.addColorStop(.72,'#ffc471'); g.addColorStop(1,'#c57335');
    c.fillStyle=g; c.fillRect(-1,-1,2,2);
  });
  reflector.colorSpace=T.SRGBColorSpace;
  const lining=new T.MeshBasicMaterial({map:reflector});
  const opal=basic('#fffbea');
  const lamps=[[-.846,.81,.82],[.731,.57,1.02]].map(([x,h,size],i)=>{
    const lamp=group(scene,x,1.986,.52);
    const head=group(lamp,0,-h);
    head.scale.setScalar(size);
    wire(lamp,gold,[v(0,0),v(0,-h)],.013);
    // Spin the outside from hem to crown so the visible wall faces out.
    // Only the lip is brass. The bulb sits below the warm reflector.
    turned(head,gold,[[.077,-.09],[.077,-.067],[.055,-.052],[.055,.019],[.046,.036],[0,.036]]);
    turned(head,i?enamel:deep,[[.344,-.344],[.34,-.324],[.323,-.308],[.286,-.284],
      [.253,-.254],[.222,-.21],[.193,-.16],[.162,-.124],[.124,-.1],[.073,-.082],[0,-.082]]);
    const rim=hoop(head,gold,.343,.014);
    rim.rotation.x=PI/2; rim.position.y=-.344;
    mesh(head,new T.CircleGeometry(.343,80),lining,0,-.343).rotation.x=PI/2;
    bead(head,opal,.099,0,-.404,0);
    mesh(head,new T.PlaneGeometry(1.34,1.34),glow,0,-.462,-.39);
    return lamp;
  });
  return ({t,press,progress,x,y})=>{
    lamps.forEach((lamp,i)=>{
      const sign=i?1:-1;
      lamp.rotation.set(-.19+.06*y,.12*x,.07*Math.sin(1.86*t+i*2)+.39*sign*swing(press)+.13*x);
      lamp.position.y=1.986+.35*(1-spring(1.37*t))+.23*(progress-.5);
    });
    bulbs.forEach((b,i)=>{ b.material.opacity=.52+.3*Math.cos(t*2-i*.95)+.4*pulse(press); });
  };
}

function music(scene) {
  const deck=group(scene,-.584,1.042,.45);
  const vinyl=group(deck);
  const grooves=paint(768,c=>{
    c.fillStyle='#061d24'; c.fillRect(-1,-1,2,2);
    for(let i=0;i<60;i++) {
      c.beginPath(); c.arc(0,0,.39+i*.0098,0,TAU);
      c.lineWidth=.004; c.strokeStyle=i%13===1?'#356064':'#173e41'; c.stroke();
    }
    for(let i=0;i<2;i++){
      c.rotate(PI); c.fillStyle='#c2fbf51f';
      c.beginPath(); c.moveTo(0,0); c.arc(0,0,.99,-.48,.06); c.fill();
    }
  });
  grooves.colorSpace=T.SRGBColorSpace;
  shadow(scene,1.99,1.81,-.44,1.058,-.06);
  turned(vinyl,deep,[[.001,-.04],[.673,-.04],[.69,-.025],[.69,.019],[.68,.041]]).rotation.x=PI/2;
  mesh(vinyl,new T.CircleGeometry(.683,112),new T.MeshBasicMaterial({map:grooves}),0,0,.042);
  hoop(vinyl,gold,.273,.014,.052);
  mesh(vinyl,new T.CircleGeometry(.26,96),red,0,0,.051);
  print(vinyl,.48,.42,.056,(c,h)=>{
    label(c,'VIBEZ',500,h*.25,189,ivory,800);
    label(c,'L I V E',500,h*.76,104,ivory);
  },320);
  bead(deck,gold,.052,0,0,.079);
  const notes=[[-1.147,.238,.86],[.508,1.115,1.17],[.975,.555,.68]].map(([x,y,s],i)=>{
    const note=group(scene,x,y,.164);
    const mat=i===1?enamel:gold;
    for(const dx of i===1?[-.147,.147]:[0]) {
      const dy=dx*.242;
      const b=bead(note,mat,.109,dx-.081,dy-.165,0);
      b.scale.set(.126,.089,.057); b.rotation.z=.36;
      block(note,mat,.041,.403,.046,.017,dx,dy+.042);
    }
    if(i===1) block(note,mat,.331,.077,.036,.012,0,.222).rotation.z=.235;
    else wire(note,mat,[v(0,.24),v(.118,.151),v(.143,.039)],.031);
    return {note,x,y,s};
  });
  return ({t,x,y,progress,press})=>{
    const beat=pulse(press/1.26);
    deck.rotation.set(-.263+y*.172,.332+x*.251,-.21);
    deck.position.y=1.196+.066*Math.sin(t)-.44*(progress-.5);
    deck.scale.setScalar(spring(1.3*t)*(1+beat*.1));
    vinyl.rotation.z=-.73*t-TAU*smooth(press/1.26);
    notes.forEach(({note,x:u,y:h,s},i)=>{
      const k=2*t+i*1.93;
      note.rotation.set(.09+.16*y,x*.3+.26*Math.cos(k),.31*Math.sin(k)-.22);
      note.position.y=h+.095*Math.sin(k)+beat*.197;
      note.position.x=u+.047*Math.sin(k*.86)+x*.083;
      note.scale.setScalar(s*spring(Math.max(0,t*1.51-i*.173)));
    });
  };
}

// A small aircraft follows the tangent of an elliptical route. The compass
// also takes bearings from the five types of place beside the map.
async function itinerary(scene,host) {
  const {compassRose}=await import('./stage-dials.js');
  const dial=group(scene,-.825,1,.34);
  const needle=compassRose(dial);
  const shade=shadow(scene,1.803,1.486,-.688,.833,.001,.51);
  const rail=group(scene,0,0,-.015);
  rail.rotation.z=.51;
  const path=new T.EllipseCurve(0,0,1.51,.91);
  const track=new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(180)),
    new T.LineDashedMaterial({color:'#91642d',transparent:true,opacity:.73,dashSize:.043,gapSize:.032}));
  track.computeLineDistances();
  rail.add(track);
  const plane=group(rail);
  const wing=new T.Shape();
  const edge=[[0,.243],[.025,.201],[.031,.076],[.213,-.047],[.213,-.091],
    [.031,-.04],[.024,-.168],[.082,-.212],[.082,-.245],[0,-.22]];
  wing.setFromPoints([...edge,...edge.slice(1,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>new T.Vector2(x,y)));
  solid(plane,wing,gold,.045,.009);
  block(plane,enamel,.036,.341,.016,.018,0,.005,.033);
  for(const s of [-1,1])block(plane,deep,.042,.105,.05,.019,.118*s,-.013,-.009);
  const places=host.closest('section').querySelectorAll('.tv-places span');
  let chosen=-1, bearing=0;
  places.forEach((place,i)=>{
    place.addEventListener('pointerenter',()=>{ chosen=i; });
    place.addEventListener('pointerleave',()=>{ chosen=-1; });
  });
  return ({t,dt,x,y,progress,press,phone})=>{
    const f=(t*.047+.046+progress*.58+smooth(press/1.76))%1;
    const pos=path.getPoint(f), tangent=path.getTangent(f);
    plane.position.set(pos.x,pos.y,.11);
    plane.rotation.set(.16,.3*Math.sin(f*TAU),Math.atan2(-tangent.x,tangent.y));
    rail.position.x=phone?0:.092;
    rail.scale.setScalar(phone?.757:.83);
    const target=chosen<0?-.63+.44*Math.sin(t*1.35)-x*.72:-chosen*TAU/5;
    bearing+=(target-bearing)*(1-Math.exp(-9*dt));
    needle.rotation.z=bearing-TAU*smooth(press/1.35)+TAU*(1-smooth(t/1.53));
    dial.rotation.set(-.35+.219*y,.279+.21*x,-.237+.067*Math.sin(t));
    dial.position.set(phone?-.659:-.643,1.077+.056*Math.sin(1.63*t)-.337*(progress-.5),.34);
    dial.scale.setScalar((phone?.517:.588)*spring(1.22*t));
    shade.position.set(dial.position.x+.1,dial.position.y-.184,.001);
  };
}

function medallion(scene) {
  const {coin,small,setTable}=mint();
  const collection=group(scene);
  collection.add(coin);
  const a=orbit(collection,1.835,.436,1.09);
  const b=orbit(collection,1.745,-.68,1.08,true);
  const moons=[small,small.clone(),small.clone()];
  collection.add(...moons);
  const cast=shadow(scene,3.54,.434,.14,-1.554,0,.68);
  return ({t,x,y,press,progress})=>{
    const arrival=smooth((progress-.033)/.34);
    const spin=smooth(press/1.59);
    const lift=.085*Math.sin(1.69*t)+.196*pulse(press/1.59);
    collection.position.set(-2.01*(1-arrival),lift,0);
    collection.rotation.z=(1-arrival)*1.642;
    coin.rotation.set(.186+.143*y,-.33+.36*x+.25*Math.sin(t*.942)+TAU*spin,-.083+.066*Math.sin(.762*t));
    coin.scale.setScalar(1.257);
    a(.39*t,x,y); b(-.319*t,x,y);
    moons.forEach((m,i)=>{
      const s=i===1?1:-1, k=.282*t+i*TAU/3+.517+TAU*spin;
      m.position.set(1.705*Math.cos(k),s*1.387*Math.sin(k),1.316*Math.sin(k));
      m.rotation.set(.36*Math.sin(k),k*2+.23*x,k);
      m.scale.setScalar(i===0?.282:.214);
    });
    cast.material.opacity=.61-lift;
    cast.position.x=collection.position.x+.135;
    setTable(0,0,-1.16+(t%4.73)*.86);
  };
}

// A brass service bell beside the venue's existing reserved sign. The
// plunger strikes first, then the dome rocks while the foot stays planted.
function service(scene) {
  const stand=group(scene,0,-.242,0);
  const base=group(stand);
  const shell=group(base);
  const cap=group(base);
  turned(base,deep,[[0,-.46],[1.16,-.46],[1.248,-.415],[1.273,-.34],[1.226,-.254],[1.14,-.207],[0,-.207]]);
  turned(base,gold,[[1.25,-.399],[1.288,-.365],[1.287,-.326],[1.25,-.302]]);
  turned(base,enamel,[[0,-.22],[1.118,-.22],[1.097,-.137],[.864,-.107],[0,-.104]]);
  turned(base,gold,[[0,-.15],[.217,-.15],[.217,.078],[0,.078]]);
  const dome=[[0,-.051],[1.048,-.051],[1.063,-.011],[1.063,.043],[1.027,.073]];
  for(let i=0;i<=28;i++) {
    const theta=i*PI/56;
    dome.push([.977*Math.cos(theta),.062+.91*Math.sin(theta)]);
  }
  turned(shell,gold,dome);
  turned(shell,light,[[1.041,-.015],[1.082,.006],[1.077,.042],[1.03,.057]]);
  turned(shell,deep,[[.202,.932],[.185,.989],[.162,1.009],[0,1.009]]);
  turned(cap,gold,[[0,.902],[.084,.902],[.084,1.247],[.302,1.255],[.324,1.292],[.307,1.352],[.248,1.379],[0,1.384]]);
  turned(cap,enamel,[[.251,1.375],[.229,1.394],[0,1.401]]);
  shadow(scene,3.92,.756,.323,-.769,-1,.86);
  const chimes=[];
  for(const sign of [-1,1])for(let i=0;i<2;i++){
    const r=1.194+.212*i;
    const path=Array.from({length:11},(_,j)=>{
      const a=.227+.058*j;
      return v(sign*r*Math.cos(a),r*Math.sin(a)-.248);
    });
    chimes.push(wire(scene,i?gold:enamel,path,.027));
  }
  return ({t,x,y,press,progress})=>{
    const time=Math.min(press,(t+.95)%6.6);
    stand.rotation.set(.242+y*.121,-.21+x*.18,0);
    base.position.y=.2*(1-spring(1.42*t))+.132*(progress-.5);
    shell.rotation.z=.166*swing(Math.max(0,time-.123));
    cap.position.y=-.19*pulse(time/.354);
    chimes.forEach((chime,i)=>{
      const k=(time-.128-(i%2)*.094)/.778;
      chime.visible=k>0 && k<1;
      chime.scale.setScalar(.872+.446*smooth(k));
      chime.scale.z=pulse(k);
      chime.position.x=(i<2?-1:1)*.12*smooth(k);
    });
  };
}

// A travelling toy cab. The body banks independently, but the wheel axles
// stay on the route. One turn covers a tyre circumference in CSS pixels.
function ride(scene,host) {
  const undercarriage=group(scene,0,-.644);
  const car=group(undercarriage);
  const tyre=finish('#142529',.06), glass=finish('#073136',.49), bone=finish(ivory,.085);
  const body=new T.Shape().moveTo(-1.51,-.11).lineTo(-1.545,.28)
    .quadraticCurveTo(-1.52,.496,-1.34,.527).lineTo(-1.08,.57)
    .lineTo(-.87,1.04).quadraticCurveTo(-.806,1.196,-.6,1.206)
    .lineTo(.259,1.206).quadraticCurveTo(.469,1.204,.556,1.066)
    .lineTo(.902,.586).lineTo(1.377,.497)
    .quadraticCurveTo(1.58,.44,1.58,.21).lineTo(1.56,-.11).closePath();
  solid(car,body,enamel,1.046,.075);
  const wheels=[];
  for(const s of [-1,1]) {
    const z=s*.612;
    const backWindow=new T.Shape().moveTo(-.933,.634).lineTo(-.746,1.035)
      .quadraticCurveTo(-.707,1.105,-.601,1.105).lineTo(-.231,1.105).lineTo(-.231,.634).closePath();
    const frontWindow=new T.Shape().moveTo(-.109,.634).lineTo(-.109,1.105)
      .lineTo(.303,1.105).quadraticCurveTo(.374,1.1,.425,1.028).lineTo(.709,.634).closePath();
    for(const shape of [frontWindow,backWindow])solid(car,shape,glass,.021,.022,0,0,z);
    for(const x of [-.801,.031])block(car,light,.169,.034,.028,.017,x,.445,z);
    block(car,gold,2.833,.029,.021,.013,0,.544,z);
    block(car,bone,1.288,.085,.014,.028,0,.022,z);
    for(const x of [-1.02,1.044]) {
      const axle=group(undercarriage,x,-.021,z);
      wheels.push(axle);
      mesh(axle,new T.CylinderGeometry(.339,.339,.157,48),tyre).rotation.x=PI/2;
      hoop(axle,bone,.232,.033,.086*s);
      bead(axle,gold,.176,0,0,.098*s).scale.z=.064;
      for(let j=0;j<5;j++)bead(axle,deep,.021,.097*Math.cos(TAU*j/5),.097*Math.sin(TAU*j/5),.16*s);
    }
    block(car,gold,.204,.137,1.245,.04,1.597*s,-.056);
    bead(car,light,.124,1.619,.27,.39*s);
    bead(car,red,.096,-1.595,.282,.44*s);
  }
  block(car,glass,.522,.031,.979,.014,.743,.886,0).rotation.z=-.941;
  block(car,tyre,.049,.248,.42,.02,1.662,.185);
  for(let i=0;i<5;i++)block(car,light,.055,.207,.029,.013,1.68,.189,(i-2)*.076);
  block(car,bone,1.332,.079,1.17,.039,-.186,1.261);
  // A strapped cabin case, with a folded handle, on the roof rack.
  block(car,red,.932,.311,.684,.083,-.18,1.471);
  for(const x of [-.478,.118])block(car,gold,.054,.369,.72,.027,x,1.479);
  wire(car,deep,[v(-.33,1.63),v(-.31,1.744),v(-.062,1.744),v(-.039,1.63)],.026);
  shadow(scene,3.985,.439,.139,-1.058,-1,.71);
  return ({t,press,x,y})=>{
    undercarriage.rotation.set(.148+.062*y,-.297+.107*x,.006);
    const roll=-(host.distance || 0)/(.339*Math.max(1,host.clientWidth)/4.5);
    for(const axle of wheels) axle.rotation.z=roll;
    car.rotation.z=.014*Math.cos(t*3)+.089*swing(press);
    car.position.y=.018*Math.sin(t*5)+.086*pulse(press/.66);
  };
}
