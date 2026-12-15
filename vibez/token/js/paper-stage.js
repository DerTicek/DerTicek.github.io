// Small sets around each opening shot and selected chapters. Interaction is
// additive. The page still owns its clicks, keyboard controls and scrolling.
import { glPark } from './gl-park.js';
const page = document.querySelector('main').dataset.page;
const opening = document.querySelector({
  app: '.ap-plate', 'going-out': '.go-door-plate', travel: '.tv-flight .plate',
  rewards: '.rw-lead-plate', business: '.bz-lead-plate', cities: '.ct-intro',
  about: '.ab-box .plate', faq: '.fq-film .plate', legal: '.lg-film .plate'
}[page]);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 760px)');

async function mount(host, chapter) {
  const section = host.closest('section');
  const canvas = document.createElement('canvas');
  canvas.className = 'paper-stage';
  canvas.setAttribute('aria-hidden','true');
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
  if (!gl) return;
  const {T} = await import('./stage-kit.js');
  const renderer = new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.25,2.25,2.25,-2.25,.1,30);
  camera.position.z = 10;
  const sets = chapter ? await import('./stage-chapters.js')
    : page === 'cities' || page === 'faq' || page === 'legal'
    ? await import('./stage-dials.js') : await import('./stage-films.js');
  await document.fonts.ready;
  const animate = await sets.build(chapter || page,scene,host);
  if (page==='cities') {
    // The clock is an actual button. Enter, Space and a tap all advance it.
    const button=document.createElement('button');
    button.type='button';
    button.className='stage-clock';
    button.disabled=true;
    button.append(canvas);
    host.append(button);
  } else host.append(canvas);
  const clock=host.querySelector('.stage-clock');
  function show(visible) {
    host.classList.toggle('has-stage',visible);
    if(clock) clock.disabled=!visible;
  }
  let onScreen=false, lost=false, raf=0, last=0, t=0, press=10;
  let aimX=0, aimY=0, x=0, y=0, quality=1, slow=0, count=0;
  const print = host.querySelector('video');
  const menu = document.getElementById('msheet');
  const handset = !chapter && page === 'app';
  const size = () => {
    const side = Math.min(1440,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)*quality));
    if (side && side !== canvas.width) renderer.setSize(side,side,false);
  };
  let reduced=motion.matches;
  let progress=0;
  // Only the small sets below the opening use the reading position. Measure
  // their unanimated hosts, independently of any rotating or swinging parts.
  function read() {
    if (!chapter || !onScreen) return;
    const r=host.getBoundingClientRect();
    progress=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight+r.height)));
  }
  if(chapter) addEventListener('scroll',read,{passive:true});
  const enabled = () => !lost && !reduced && !host.closest('[inert]');
  const draw = now => {
    raf=0;
    if (!onScreen || canvas.hidden || document.hidden || !enabled() || (menu && !menu.hidden)) return;
    const dt = last ? Math.min((now-last)/1000,.06) : 0;
    last = now;
    if (quality > .66 && dt) {
      if(dt > .026) slow++;
      if(++count===50) {
        if(slow>27) { quality*=.8; size(); }
        count=slow=0;
      }
    }
    const ease = 1-Math.exp(-7*dt);
    x+=(aimX-x)*ease; y+=(aimY-y)*ease;
    t+=dt; press+=dt;
    animate({t,x,y,age:t,press,dt,progress,film:print?.currentTime || 0,phone:mobile.matches});
    renderer.render(scene,camera);
    if(!host.classList.contains('has-stage')) show(true);
    // Once the icons have shrunk away, keep the cleared frame until the scroll reverses.
    if (!handset || section.stageShrink !== 1) raf=requestAnimationFrame(draw);
  };
  function wake() {
    cancelAnimationFrame(raf); last=0;
    if (onScreen && !document.hidden && enabled()) raf=requestAnimationFrame(draw);
  }
  if (handset) section.addEventListener('stagechange', wake);
  function pointer(e) {
    if (!onScreen || !enabled() || canvas.hidden) return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    const axis = a => Math.max(-1,Math.min(1,a));
    aimX=axis((e.clientX-rect.left)/rect.width*2-1);
    aimY=axis((e.clientY-rect.top)/rect.height*2-1);
  }
  section.addEventListener('pointermove',pointer,{passive:true});
  section.addEventListener('pointerleave',()=>{ aimX=aimY=0; });
  // The luggage disappears with the flight. Its parent stays pinned while
  // the hotel is on screen, even though its box still intersects the viewport.
  if(!chapter && page==='travel') {
    const flight=host.closest('.tv-flight');
    const sync=()=>{
      const hidden=flight.style.visibility==='hidden';
      if(canvas.hidden!==hidden) { canvas.hidden=hidden; wake(); }
    };
    new MutationObserver(sync).observe(flight,{attributes:true,attributeFilter:['style']});
    sync();
  }
  section.addEventListener('click',e=>{
    if(e.target.closest('a,button:not(.stage-clock),input,label,summary')) return;
    if (press>.32) press=0;
  });
  document.addEventListener('visibilitychange',wake);
  if(menu) new MutationObserver(wake).observe(menu,{attributes:true,attributeFilter:['hidden']});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault(); lost=true; show(false); wake();
  });
  canvas.addEventListener('webglcontextrestored',()=>{ lost=false; size(); wake(); });
  // (13 Dec) phones: far off the screen the set gives its GPU memory back (js/gl-park.js); the two events above bring it back
  glPark(gl, section || host);
  motion.addEventListener('change',event=>{
    reduced=event.matches;
    if(reduced) show(false);
    wake();
  });
  new ResizeObserver(()=>{ size(); read(); }).observe(canvas);
  size();
  await renderer.compileAsync(scene,camera);
  new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting; read(); wake();
  }).observe(host);
}

// Defer secondary sets until they approach the viewport. In particular,
// a deep link into the middle of a page needn't build the opening scene.
const chapters = {
  app: { keys: '.ap-bk-2 .plate', ride: '.ap-cab' },
  'going-out': { supper: '.go-table .plate', music: '.go-ticket .plate' },
  travel: { itinerary: '.tv-dest-film .plate' },
  rewards: { medallion: '.rw-token-coin' },
  business: { service: '.bz-tent' },
  'app-token': { medallion: '.at-coin' },
  'token-faq': { medallion: '.tf-coin' }
};
if (!navigator.connection?.saveData) {
  function prepare(host,chapter) {
    if (!host) return;
    const entrance=new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting || !host.clientWidth || motion.matches) return;
      entrance.disconnect();
      motion.removeEventListener('change',observe);
      mount(host,chapter).catch(err=>console.warn('Stage artwork unavailable',err));
    },{rootMargin:chapter?'200px 0px':'0px'});
    function observe() {
      entrance.disconnect();
      if(!motion.matches) entrance.observe(host);
    }
    motion.addEventListener('change',observe);
    observe();
  }
  prepare(opening);
  for(const [chapter,selector] of Object.entries(chapters[page] || {})) {
    prepare(document.querySelector(selector),chapter);
  }
}
