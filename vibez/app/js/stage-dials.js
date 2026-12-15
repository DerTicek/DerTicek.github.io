// The clock, compass and lock share a turned brass case. All of the marks
// and type on the dials are printed once. The hands are separate geometry.
import { T, PI, TAU, group, mesh, block, bead, wire, hoop, v, print, label, basic, paint,
  finish, ink, ivory, coral, gold, light, cutout, shadow, orbit, smooth, maskFilm } from './stage-kit.js';

const deep=finish(ink,.14), shell=finish(ivory,.17), red=finish(coral,.28);

function casework(host, face) {
  const geo=new T.LatheGeometry([[0,-.17],[.926,-.17],[.98,-.145],[1,-.116],[1,.075],
    [.986,.111],[.963,.132],[.932,.132],[.921,.104],[.892,.1],[.875,.071],[.875,.038]]
    .map(p=>new T.Vector2(...p)),128).rotateX(PI/2);
  mesh(host,geo,gold);
  hoop(host,light,.969,.012,.124);
  hoop(host,deep,.992,.018,-.077);
  hoop(host,light,.885,.013,.087);
  const texture=paint(1024,c=>{
    const radial=c.createRadialGradient(-.2,-.25,0,0,0,1.08);
    radial.addColorStop(0,'#10888a'); radial.addColorStop(.71,'#07595f'); radial.addColorStop(1,'#032d31');
    c.fillStyle=radial; c.fillRect(-1,-1,2,2);
    for(let i=0;i<60;i++){
      c.save(); c.rotate(TAU*i/60);
      c.fillStyle=i%5?'#ebbc8b':'#ffe6b9';
      c.fillRect(i%5?-.004:-.013,-.97,i%5?.008:.026,i%5?.044:.095);
      c.restore();
    }
    c.beginPath(); c.arc(0,0,.852,0,TAU); c.lineWidth=.004; c.strokeStyle='#e3b481'; c.stroke();
    c.scale(.002,.002); face(c);
  });
  texture.colorSpace=T.SRGBColorSpace;
  mesh(host,new T.CircleGeometry(.88,128),new T.MeshBasicMaterial({map:texture}),0,0,.057);
}

function needle(g,material,length,width,z) {
  const arm=group(g,0,0,z);
  block(arm,material,width,length,.022,width*.42,0,length*.5-.124);
  return arm;
}

const places = [
  ['London','Europe/London',51.51,-.128],
  ['Dubai','Asia/Dubai',25.2,55.27],
  ['Istanbul','Europe/Istanbul',41.01,28.98]
];

async function world(scene,host) {
  const clock=group(scene), dial=group(clock);
  dial.scale.setScalar(1.415);
  casework(dial,c=>{
    for(let i=1;i<=12;i++){
      const angle=TAU*i/12;
      label(c,String(i),Math.sin(angle)*378,-Math.cos(angle)*378,55,'#ffe7c0',640);
    }
  });
  // The relief map is the film site's own coastline texture. It wraps a
  // shallow domed inset under the clock glass, independently of the hands.
  const coast=await new T.TextureLoader().loadAsync(new URL('../img/cities3d/next-globe-s.webp',import.meta.url).href);
  const globe=group(dial,0,0,.069);
  globe.scale.z=.22;
  const earth=group(globe);
  mesh(earth,new T.SphereGeometry(.574,96,64),new T.ShaderMaterial({
    uniforms:{coast:{value:coast}},
    vertexShader:`
      varying vec3 d, n;
      void main(){
        d=position;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D coast;
      varying vec3 d, n;
      void main(){
        vec3 p=normalize(d);
        vec2 uv=vec2(atan(-p.z,p.x)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);
        vec3 map=texture2D(coast,uv).rgb;
        vec2 meridian=abs(fract(uv*vec2(24.,12.)+.5)-.5);
        vec2 line=1.-smoothstep(vec2(0.),fwidth(meridian)*1.3,meridian);
        vec3 sea=mix(vec3(.032,.38,.4),vec3(.11,.61,.59),map.b);
        vec3 land=mix(vec3(.84,.59,.35),vec3(1.,.884,.68),map.g);
        vec3 ink=mix(sea,land,map.r);
        ink+=.069*max(line.x,line.y);
        vec3 normal=normalize(n);
        float key=dot(normal,normalize(vec3(-.69,.75,.54)));
        gl_FragColor=vec4(ink*(.76+.31*key+.12*normal.z),1.);
      }`
  }));
  hoop(dial,gold,.591,.015,.082);
  const labels=[], timeZones=[], targets=[];
  for(const [city,zone,lat,lon] of places) {
    const la=lat*PI/180, lo=lon*PI/180;
    targets.push(bead(earth,red,.028,.59*Math.cos(la)*Math.cos(lo),.59*Math.sin(la),-.59*Math.cos(la)*Math.sin(lo)));
    timeZones.push(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
    labels.push(print(clock,1.38,.29,1.15,(c,h)=>{
      label(c,city.toUpperCase().split('').join(' '),500,h*.52,city.length>6?88:100,ivory,720);
    }));
  }
  const arms=group(dial,0,0,.221);
  const hour=needle(arms,light,.522,.054,.01), minute=needle(arms,shell,.739,.038,.045);
  const second=needle(arms,red,.91,.012,.078);
  bead(arms,gold,.062,0,0,.113); bead(arms,deep,.031,0,0,.171);
  const tag=group(clock,0,-1.337,1.066);
  block(tag,gold,1.557,.368,.065,.146); block(tag,deep,1.499,.313,.039,.127,0,0,.048);
  labels.forEach(plate=>{plate.position.y=tag.position.y;plate.position.z=1.154;});
  const paths=group(scene,0,0,-.96);
  const path=orbit(paths,2.035,.467,1.026), inner=orbit(paths,1.898,-.669,.751,true);
  const jet=await cutout(scene,'travel/plane-cities',1.208);
  const cloud=await cutout(scene,'travel/c2',1.02);
  const shade=shadow(scene,3.55,.254,0,-1.88,-1.56,.53);
  let hover=-1, step=0, shown=-1, turn=0, zoneTime=0, stamp=-1;
  const links=[...host.querySelectorAll('.ct-index a')];
  links.slice(0,3).forEach((a,i)=>{
    for (const event of ['pointerenter','focus']) a.addEventListener(event,()=>{hover=i;});
    for (const event of ['pointerleave','blur']) a.addEventListener(event,()=>{hover=-1;});
  });
  host.addEventListener('click',e=>{if(e.target.closest('.stage-clock')) step=(step+1)%3;});
  let hours=0, minutes=0;
  return ({t,age,press,x,y,dt})=>{
    const now=new Date(), id=hover<0?step:hover;
    if(shown!==id || stamp!==Math.floor(+now/60000)){
      const localTime=timeZones[id].format(now);
      host.querySelector('.stage-clock').setAttribute('aria-label',
        places[id][0]+', '+localTime+'. Show the time in '+places[(step+1)%3][0]);
      const [h,m]=localTime.split(':').map(Number);
      zoneTime=h*60+m;
      if(shown<0) {hours=zoneTime/720; minutes=m/60;}
      labels.forEach((plate,i)=>{plate.visible=i===id;});
      stamp=Math.floor(+now/60000); shown=id;
    }
    const ease=1-Math.exp(-dt*5);
    turn+=(places[id][3]*PI/180-turn)*ease;
    const sec=now.getSeconds()+now.getMilliseconds()*.001;
    const arrive=smooth(age/1.49);
    const deltaHours=(zoneTime+sec/60)/720-hours, deltaMinutes=(zoneTime%60+sec/60)/60-minutes;
    hours+=(deltaHours-Math.round(deltaHours))*ease;
    minutes+=(deltaMinutes-Math.round(deltaMinutes))*ease;
    hour.rotation.z=-TAU*hours+.6*(1-arrive);
    minute.rotation.z=-TAU*minutes+TAU*(1-arrive);
    second.rotation.z=-TAU*sec/60;
    targets.forEach((dot,i)=>{dot.scale.setScalar(i===id?.039+.006*Math.cos(t*3.3):.021);});
    earth.rotation.set(.558+.069*y,-PI/2+turn+.092*x-.169*(1-arrive),0,'XYZ');
    clock.rotation.set(-.125+.117*y+.04*Math.sin(t*.9),-.307+.221*x+.056*Math.cos(t*.98)-.51*(1-arrive),.056,'YXZ');
    clock.position.y=.069+.05*Math.sin(t*1.22);
    shade.material.opacity=.42-.05*Math.sin(t*1.22);
    path(t*.237,x,y); inner(-t*.172,x,y);
    jet.position.set(1.257+.064*Math.sin(t)+x*.096,1.148+.072*Math.cos(t)-y*.088,1.49);
    jet.rotation.z=.274+.041*Math.cos(t)-.14*Math.sin(PI*smooth(press/1.4));
    cloud.position.set(-1.331+.083*Math.cos(t*.8)-x*.11,-.773+.061*Math.sin(t)+y*.064,1.085);
    gold.uniforms.polish.value=-1.24+(t%6)*1.1;
  };
}

export function compassRose(g) {
  casework(g,c=>{
    for(const [i,d] of ['N','E','S','W'].entries()) {
      label(c,d,Math.sin(i*PI/2)*348,-Math.cos(i*PI/2)*348,96,ivory);
    }
    for(let i=0;i<16;i++){
      c.rotate(PI/8);
      c.beginPath();c.moveTo(-26,0);c.lineTo(0,i%2?-223:-287);c.lineTo(26,0);c.fillStyle=i%2?'#297977':'#428984';c.fill();
    }
  });
  const point=group(g,0,0,.176);
  for(const s of [-1,1]){
    const shape=new T.Shape().moveTo(-.122,0).lineTo(0,s*.619).lineTo(.122,0).closePath();
    const part=new T.ExtrudeGeometry(shape,{depth:.021,bevelSize:.014,bevelThickness:.016,bevelSegments:2});
    mesh(point,part,s===1?red:light);
  }
  bead(point,gold,.099,0,0,.051);
  return point;
}

function compass(scene) {
  const g=group(scene,-1.13,-.77,1.17);
  const point=compassRose(g);
  const bubbles=group(scene,1.02,.939,.66);
  block(bubbles,shell,1.033,.681,.083,.214);
  const tail=new T.Shape().moveTo(.105,-.317).lineTo(.323,-.519).lineTo(.323,-.304);
  mesh(bubbles,new T.ExtrudeGeometry(tail,{depth:.022,bevelThickness:.012,bevelSize:.009}),shell);
  const dots=[-1,0,1].map(s=>bead(bubbles,deep,.082,.241*s,0,.076));
  const input=document.querySelector('.fq-find input');
  let angle=0;
  return ({t,x,y,age,press,phone,dt})=>{
    const target=-.55-x*.8+(input.value.length%9)*.69;
    angle+=(target-angle)*(1-Math.exp(-dt*6));
    point.rotation.z=angle+.173*Math.sin(t*1.47)+TAU*(1-smooth(age/1.625))+TAU*smooth(press/1.26);
    g.rotation.set(-.29+y*.21,.289+x*.26,.094);
    g.scale.setScalar(phone?1.626:.872);
    g.position.set(phone?0:-1.105,phone?0:-.89+.065*Math.sin(t),1.17);
    bubbles.visible=!phone;
    bubbles.rotation.set(.057*y,-.28+.28*x,.174+.058*Math.cos(t*1.4));
    dots.forEach((dot,i)=>{dot.position.y=.11*Math.max(0,Math.sin(t*4.11-i*.96))**4;});
  };
}

function lock(scene) {
  const lock=group(scene);
  const shackle=group(lock);
  const points=[v(-.428,0),v(-.428,.539)];
  for(let j=0;j<=16;j++)points.push(v(-.428*Math.cos(PI*j/16),.679+.428*Math.sin(PI*j/16)));
  points.push(v(.428,.539),v(.428,0));
  wire(shackle,gold,points,.121);
  block(lock,gold,1.433,1.146,.352,.183,0,-.287,.03);
  block(lock,deep,1.352,1.07,.113,.153,0,-.287,.206);
  const dial=group(lock,0,-.287,.309);
  casework(dial,c=>{
    for(let i=0;i<10;i++){
      c.rotate(TAU/10);label(c,String(i),0,-329,88,ivory,690);
    }
  });
  dial.scale.setScalar(.442);
  bead(lock,light,.146,0,-.287,.397);
  const arc=orbit(group(scene,0,0,-1.76),1.823,.437,1.112,true);
  return ({age,t,press,x,y,phone})=>{
    const p=smooth(press/1.32);
    shackle.position.y=.47*(1-smooth(age/1.07))+.379*Math.sin(PI*p);
    dial.rotation.z=(1-smooth(age/1.34)+p)*TAU+.4*x;
    lock.position.set(phone?0:-1.088,phone?0:-.795+.034*Math.cos(t),.95);
    lock.scale.setScalar(phone?1.52:1.04);
    lock.rotation.set(-.135+y*.136,.27+x*.29+.059*Math.cos(t),-.137);
    arc(.34*t,x,y);
  };
}

export function build(page,scene,host) {
  if(page==='cities')return world(scene,host);
  maskFilm(scene);
  return page==='faq'?compass(scene):lock(scene);
}
