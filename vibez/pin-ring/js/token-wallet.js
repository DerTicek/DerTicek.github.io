// A stitched card case. Every insert rides in its own slot. The live model
// and the two fallback photographs use the same camera and the same poses.
import * as T from '../../assets/vendor/three.module.min.js';
import { mesh, mint, finish } from './token-mint.js';

function outline(w,h,r) {
  const x = w/2, y = h/2;
  return new T.Shape().moveTo(-x+r,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
    .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y).lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
    .lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y);
}

function surface(w,h,draw) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(420*w); canvas.height = Math.round(420*h);
  const c = canvas.getContext('2d');
  c.scale(canvas.width/w,canvas.height/h);
  draw(c);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

function layer(parent,w,h,r,z,depth,edge,map) {
  const shell = new T.Group(); parent.add(shell); shell.position.z=z;
  const bevel = Math.min(depth*.33,.039);
  const side = new T.ExtrudeGeometry(outline(w-bevel*2,h-bevel*2,r-bevel),
    {depth:depth-2*bevel, bevelThickness:bevel,bevelSize:bevel,bevelSegments:5});
  mesh(shell,side,edge,0,0,-depth+bevel);
  if(map) {
    const face = new T.ShapeGeometry(outline(w-bevel*2,h-bevel*2,r-bevel));
    const {position,uv} = face.attributes;
    for(let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);
    mesh(shell,face,finish('#fff',0,map),0,0,.001);
  }
  return shell;
}

function hide(w,h,tab,logo) {
  return surface(w,h,c=>{
    const tint=c.createLinearGradient(0,0,w*.68,h);
    tint.addColorStop(0,tab?'#2aa1a0':'#198587'); tint.addColorStop(.64,tab?'#086466':'#055359');tint.addColorStop(1,'#03383e');
    c.fillStyle=tint; c.fillRect(0,0,w,h);
    // Fine-grained leather, pressed stitch holes and a double line of thread.
    let seed=3011;
    const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    for(let i=0;i<w*h*25000;i++){
      const x=random()*w,y=random()*h;
      c.fillStyle='#04151430';c.fillRect(x,y,.005,.004);
      c.fillStyle='#ffffff18';c.fillRect(x,y+.004,.005,.0025);
    }
    const hem = (offset,width,ink,dash=[])=>{
      c.beginPath();c.roundRect(offset,offset,w-2*offset,h-2*offset,tab?.21:.12);
      c.setLineDash(dash);c.lineCap='round';c.lineWidth=width;c.strokeStyle=ink;c.stroke();
    };
    hem(.068,.009,'#99c6b36b');hem(.074,.006,'#012d3266');
    hem(.104,.023,'#001d2166',[.049,.032]);hem(.101,.009,'#f8d699',[.049,.032]);
    c.setLineDash([]);
    if(tab)return;
    const shade=c.createRadialGradient(w-.18,h*.5,.16,w-.16,h*.5,.64);
    shade.addColorStop(0,'#001516bd');shade.addColorStop(1,'#00151600');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    c.save(); c.globalAlpha=.37;
    c.translate(2.15,1.52);
    for(let i=0;i<58;i++){
      c.rotate(Math.PI*2/58);c.strokeStyle='#e3ba86';c.lineWidth=.0023;
      c.beginPath();c.ellipse(0,-.52,.25,.5,.08,0,Math.PI*2);c.stroke();
    }
    c.restore();
    // Gold blocking uses the actual wordmark contours.
    c.save();c.translate(.28,.29);c.scale(.00122,.00122);
    c.fillStyle='#ffe2a9';
    for (const [path,rule] of logo) c.fill(path,rule);
    c.restore();
    c.font='550 .082px "Red Hat Mono"';c.fillStyle='#f6d4a0';
    c.fillText('V I B E Z    /    T O K E N',.29,h-.28);
  });
}

function insert(back) {
  return surface(2.54,1.55,c=>{
    const tint=c.createLinearGradient(0,0,2.1,1.7);
    tint.addColorStop(0,back?'#e59067':'#fffbef');tint.addColorStop(.63,back?'#b65335':'#fbe5be');tint.addColorStop(1,'#bd794f');
    c.fillStyle=tint;c.fillRect(0,0,2.54,1.55);
    c.fillStyle=back?'#fff5dc':'#12474a'; c.font='600 .102px "Red Hat Mono"';
    c.fillText(back?'VIBEZ   /   MEMBERSHIP':'VIBEZ   /   WALLET',.17,.23);
    c.strokeStyle=back?'#fff0d4':'#753c25';c.lineWidth=.008;
    for(let j=0;j<4;j++) {
      c.beginPath(); c.arc(2.18,.24,.046+j*.04,-.78,.78);c.stroke();
    }
    c.fillStyle='#c48b51';c.beginPath();c.roundRect(.18,.44,.44,.345,.056);c.fill();
    c.strokeStyle='#ffedb9';c.lineWidth=.014;
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(.18,.51+i*.1);c.lineTo(.62,.51+i*.1);c.stroke();}
    c.fillStyle='#e9bf7a';c.beginPath();c.roundRect(.31,.49,.18,.22,.025);c.fill();c.stroke();
    c.strokeStyle='#ba7f405c'; c.lineWidth=.003;
    for(let i=0;i<44;i++) {
      c.beginPath();c.ellipse(1.86,1.4,.78,.85+i*.011,i*.063,0,Math.PI*2);c.stroke();
    }
  });
}

export async function makeWallet(canvas) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
  if(!context)return null;
  await document.fonts.ready;
  const logo=[...document.querySelectorAll('.mast .brand svg path')].map(p=>[new Path2D(p.getAttribute('d')),p.getAttribute('fill-rule')==='evenodd'?'evenodd':'nonzero']);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(26,1.13,.1,30);
  camera.position.z=9;
  const body=new T.Group();scene.add(body);
  const trim=finish('#057279',.19), lining=finish('#093d40',.04), gold=finish('#ffd198');
  const rear=layer(body,3.04,2,.22,-.28,.13,trim,hide(3.04,2,true));
  rear.position.y=-.45;
  const seam=layer(body,2.995,1.83,.21,-.202,.08,lining);
  seam.position.y=-.51;
  const cardA=layer(body,2.54,1.55,.122,-.136,.032,finish('#d47750',.2),insert(true));
  const cardB=layer(body,2.54,1.55,.122,-.074,.039,gold,insert(false));
  const token=mint();
  body.add(token.coin);token.coin.scale.setScalar(.715);
  const pocket=layer(body,3.04,1.716,.222,.29,.12,trim,hide(3.04,1.716,false,logo));
  pocket.position.y=-.533;
  const tab=layer(body,.91,.694,.292,.41,.1,trim,hide(.91,.694,true));
  tab.position.set(1.123,-.53,.41);
  const cap=mesh(tab,new T.CylinderGeometry(.156,.18,.052,64),gold,-.082,0,.032);
  cap.rotation.x=Math.PI/2;
  mesh(tab,new T.TorusGeometry(.136,.008,8,72),gold,-.082,0,.061);
  const stud=mesh(tab,new T.SphereGeometry(.125,48,20),finish('#ffe6b2',.85),-.082,0,.057);
  stud.scale.z=.29;
  const welt=mesh(body,new T.CylinderGeometry(.228,.228,.575,48),lining,-1.30,-.524,-.020);
  welt.scale.z=3.54;welt.rotation.x=Math.PI/2;
  function draw(open,x=0,y=0,shine=-2) {
    body.rotation.set(.16+y*.14,-.27+x*.27,-.096+.045*open+y*.04);
    body.position.set(-.04,.21-.27*open,0);
    cardA.rotation.z=.29*open;
    cardA.position.set(-.08-.20*open,-.29+.97*open,-.136);
    cardB.rotation.z=.13*open;
    cardB.position.set(-.12-.08*open,-.405+.954*open,-.074);
    token.coin.position.set(.66+.075*open,-.49+1.462*open,.026);
    token.coin.rotation.set(-.135*open,.032*open,-1.42+1.54*open);
    token.setTable(0,0,shine);
    renderer.render(scene,camera);
  }
  return {draw,resize(width){renderer.setSize(width,Math.round(width/1.13),false);}};
}
