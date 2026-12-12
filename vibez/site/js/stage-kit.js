// The same studio reflections and foil as the token. Coordinates are in half
// print widths. The film stays in the DOM, in the plane z = 0.
import * as T from '../../assets/vendor/three.module.min.js';
import { mesh, finish, paint } from './token-mint.js';
export { T, mesh, finish, paint };
export const PI = Math.PI, TAU = 2 * PI;
export const ink = '#073d43', teal = '#068388', ivory = '#fff1d8', coral = '#df7657';
export const gold = finish('#f9bf86'), light = finish('#ffe4b9');
export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
export const basic = color => new T.MeshBasicMaterial({ color });
export const v = (x,y,z=0) => new T.Vector3(x,y,z);

export function group(host, x=0, y=0, z=0) {
  const g = new T.Group();
  host.add(g); g.position.set(x,y,z);
  return g;
}

export function rounded(w,h,r, shape = new T.Shape()) {
  const x = w/2, y = h/2;
  return shape.moveTo(r-x,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,r-y)
    .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y).lineTo(r-x,y)
    .quadraticCurveTo(-x,y,-x,y-r).lineTo(-x,r-y).quadraticCurveTo(-x,-y,r-x,-y);
}

export function solid(parent, shape, mat, depth, bevel, x=0,y=0,z=0) {
  const geo = new T.ExtrudeGeometry(shape, {depth, bevelSize:bevel, bevelThickness:bevel,
    bevelSegments:3, curveSegments:12});
  geo.translate(0,0,-depth/2);
  return mesh(parent,geo,mat,x,y,z);
}

export function block(parent, mat, w,h,d, r,x=0,y=0,z=0) {
  return solid(parent,rounded(w,h,r),mat,d,Math.min(.018,r*.44,d*.32),x,y,z);
}

const sphere = new T.SphereGeometry(1,20,12);
export function bead(parent, mat, r, x,y,z) {
  const item = mesh(parent,sphere,mat,x,y,z);
  item.scale.setScalar(r);
  return item;
}

export function wire(parent, mat, points, r, closed=false) {
  const path = new T.CatmullRomCurve3(points,closed);
  return mesh(parent,new T.TubeGeometry(path,Math.max(32,points.length*3),r,8,closed),mat);
}

export function hoop(parent, mat, r, t, z=0) {
  return mesh(parent,new T.TorusGeometry(r,t,10,128),mat,0,0,z);
}

// Type is rasterised once, at the aspect ratio of the actual object.
export function print(parent, w,h, z, draw, width=768) {
  const sheet = document.createElement('canvas');
  sheet.width = width; sheet.height = Math.round(width*h/w);
  const c = sheet.getContext('2d');
  c.scale(width/1000,width/1000);
  draw(c,1000*h/w);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),0,0,z);
}

export function label(c, text, x,y, size, color, weight=650, family='Red Hat Display') {
  c.fillStyle=color;
  c.font=weight+' '+size+'px "'+family+'"';
  c.textBaseline='middle'; c.textAlign='center';
  c.fillText(text,x,y);
}

const shade = paint(128, c => {
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#2a1005d5'); g.addColorStop(.46,'#371f0e70'); g.addColorStop(1,'#371f0e00');
  c.fillStyle=g; c.fillRect(-1,-1,2,2);
});
export function shadow(parent,w,h,x,y,z,opacity=.55) {
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map:shade,transparent:true,opacity,depthWrite:false
  }),x,y,z);
}

// Write depth only, so the far half of an orbit actually passes behind the
// movie. This avoids copying any of the site's videos into WebGL textures.
export function maskFilm(scene, outline=rounded(2,32/9,.085)) {
  const mask = mesh(scene,new T.ShapeGeometry(outline),new T.MeshBasicMaterial({colorWrite:false}));
  mask.renderOrder = -10;
}

export async function cutout(parent,path,w) {
  const map=await new T.TextureLoader().loadAsync(new URL('../img/'+path+'.webp',import.meta.url).href);
  map.colorSpace=T.SRGBColorSpace;
  return mesh(parent,new T.PlaneGeometry(w,w*map.image.height/map.image.width),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
}

// The split brass flight paths are inclined in space. Pearls move along
// exactly the same geometry, including when a pointer tilts the track.
export function orbit(parent, r, bank, slope, dashed=false, dark=false) {
  const rail = group(parent);
  rail.rotation.order = 'ZXY';
  rail.rotation.z = bank; rail.rotation.x = slope;
  const points = [];
  for(let i=0;i<=200;i++) points.push(v(Math.cos(i*TAU/200)*r,Math.sin(i*TAU/200)*r));
  const style={color:dark?'#ffdeae':'#936434', transparent:true, opacity:dark?.69:.58, depthWrite:false};
  const line = new T.Line(new T.BufferGeometry().setFromPoints(points), dashed
    ? new T.LineDashedMaterial({...style,dashSize:.043,gapSize:.036}) : new T.LineBasicMaterial(style));
  line.computeLineDistances(); rail.add(line);
  const pearls = [.045,.024,.064,.03].map((s,i)=>bead(rail,i%2?light:gold,s,0,0,0));
  return (angle,x,y) => {
    rail.rotation.z = bank + x*.08; rail.rotation.x = slope + y*.09;
    pearls.forEach((b,i) => {
      const a=angle+i*1.78;
      b.position.set(Math.cos(a)*r, Math.sin(a)*r,0);
    });
  };
}

export function ticket(parent, flight=false) {
  const pass=group(parent);
  // Punch both notches into the silhouette, across the tear line.
  const path = new T.Shape().moveTo(-.93,-.46).lineTo(.405,-.46)
    .absarc(.48,-.46,.075,PI,0,true).lineTo(.93,-.46).quadraticCurveTo(1,-.46,1,-.39)
    .lineTo(1,.39).quadraticCurveTo(1,.46,.93,.46).lineTo(.555,.46)
    .absarc(.48,.46,.075,0,PI,true).lineTo(-.93,.46)
    .quadraticCurveTo(-1,.46,-1,.39).lineTo(-1,-.39).quadraticCurveTo(-1,-.46,-.93,-.46);
  solid(pass,path,finish(ivory,.04),.026,.009);
  print(pass,1.98,.9,.024,c=>{
    const col = flight?teal:'#bd563d';
    c.fillStyle=col; c.fillRect(0,32,735,100);
    label(c,flight?'B O A R D I N G   P A S S':'V I B E Z     /     L I V E',358,82,43,ivory);
    label(c,flight?'LHR  →  DXB':'Admit one',350,233,110,ink);
    label(c,flight?'LONDON     ·     DUBAI':'T O N I G H T',346,365,45,ink,550,'Red Hat Mono');
    c.fillStyle='#b79873';
    for(let i=45;i<410;i+=22)c.fillRect(737,i,4,12);
    c.fillStyle=ink;
    for(let i=0;i<38;i++)c.fillRect(789,42+i*9.7,161,i%4===0?7:3);
  });
  return pass;
}
