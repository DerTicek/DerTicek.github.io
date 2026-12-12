import { createTokenHero } from './token-hero.js';
import { openPlayer } from '../../assets/js/player.js';

createTokenHero(document.querySelector('.tk-hero'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// The city is independent of the hero. A visit that stays above the fold never
// instantiates it, and its renderer sleeps as soon as the dial settles.
function itinerary(section) {
  const stage = section.querySelector('.day-model');
  const table = stage.querySelector('.day-table');
  const poster = table.querySelector('img');
  const choices = section.querySelector('.day-choices');
  const buttons = [...choices.querySelectorAll('button')];
  const notes = [...section.querySelectorAll('.day-notes p')];
  const canvas = document.createElement('canvas');
  table.append(canvas);
  choices.hidden = false;
  let model, ready = false, attempted = false, near = false, visible = false, lost = false;
  let target = 0, pos = 0, yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0;
  let last = 0, raf = 0, drag, approach = 0;
  const wrap = n => ((n%3)+3)%3;
  const resize = () => model?.resize(table.clientWidth);
  function wake() {
    if (!ready || !visible || document.hidden || section.closest('[inert]') || raf) return;
    raf = requestAnimationFrame(paint);
  }
  function paint(now) {
    raf = 0;
    const dt = last ? Math.min((now-last)/1000,.05) : 1/60;
    last = now;
    if (!drag) {
      // Cruise across the change of set. Brake over the final quarter turn.
      const d = target-pos;
      pos += Math.sign(d)*Math.min(Math.abs(d)*(1-Math.exp(-9*dt)),dt*1.52);
      if (Math.abs(d)<.00015) pos=target;
    }
    const ease = 1-Math.exp(-9*dt);
    yaw += (wantYaw-yaw)*ease;
    pitch += (wantPitch-pitch)*ease;
    const index = Math.round(pos), phase = pos-index;
    const distance = Math.min(1,Math.max(0,(Math.abs(phase)-.065)/.423));
    // The set drops through a slit in the plinth. Switch models only once the
    // last rooftop has vanished, even if a drag reverses halfway through.
    const level = 1-distance*distance*(3-2*distance);
    // A small turn toward the visitor on first entry. The building is
    // already there on the first frame even if WebGL finishes loading late.
    approach *= Math.exp(-4.6*dt);
    model.draw(wrap(index),yaw-phase*2.35+approach,level,pitch+distance*.78);
    if (approach>.0003 || (!drag && target!==pos) || Math.abs(yaw-wantYaw)+Math.abs(pitch-wantPitch)>.0005) wake();
    else last=0;
  }
  function pause() { cancelAnimationFrame(raf); last=raf=0; wake(); }
  function select(index) {
    target = index;
    const stop = wrap(target);
    section.dataset.stop = stop;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===stop)));
    notes.forEach((p,i) => p.hidden=i!==stop);
    if(!ready) {
      pos=target;
      poster.src='img/district/stop-'+stop+'.webp';
    }
    wake();
  }
  buttons.forEach((button,i) => {
    button.addEventListener('click',()=>select(target+wrap(i-wrap(target)+1)-1));
    button.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();select(target+(e.key==='ArrowRight'?1:-1));
      buttons[wrap(target)].focus({preventScroll:true});
    });
  });
  function edition(){
    ready=!!model && !reduced.matches && !lost;
    if(!ready) {drag=null; select(target);}
    stage.classList.toggle('is-ready',ready);
    pause();
  }
  async function load(){
    if(!attempted && !reduced.matches && near && !navigator.connection?.saveData) {
      attempted=true;
      try {
        const {makeDistrict}=await import('./token-district.js');
        model=await makeDistrict(canvas);
        resize();
        if (stage.getBoundingClientRect().top > innerHeight*.95) approach=.34;
        model?.draw(wrap(target),approach);
      } catch {
        model=null; // The same dial works with the prints.
      }
    }
    edition();
  }
  stage.addEventListener('pointerdown', e=>{
    if(!ready || !e.isPrimary || e.button!==0)return;
    approach=0;
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,at:pos,width:stage.clientWidth};
  });
  stage.addEventListener('pointermove', e=>{
    if(!ready || !e.isPrimary)return;
    if(drag){
      const offset=(drag.x-e.clientX)/drag.width;
      pos=drag.at+Math.max(-1,Math.min(1,offset*1.8));
    } else if(e.pointerType==='mouse'){
      const b=stage.getBoundingClientRect();
      wantYaw=((e.clientX-b.left)/b.width-.5)*1.16;
      wantPitch=(.5-(e.clientY-b.top)/b.height)*1.8;
    }
    wake();
  });
  stage.addEventListener('pointerleave',()=>{wantYaw=wantPitch=0;wake();});
  function release(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {at,x,width}=drag, distance=(x-e.clientX)/width;
    drag=null;
    if(e.type==='pointerup' && Math.abs(distance)<.018) select(target+1);
    else if(e.type==='pointerup' && Math.abs(distance)>.092) select(Math.round(at)+Math.sign(distance));
    else select(target);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,release);
  new IntersectionObserver(([e])=>{near=e.isIntersecting;if(near)load();},{rootMargin:'180px'}).observe(stage);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;pause();}).observe(stage);
  new ResizeObserver(()=>{resize();wake();}).observe(table);
  new MutationObserver(pause).observe(section.closest('main'),{attributes:true,attributeFilter:['inert']});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;edition();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;model?.restore();resize();edition();});
  reduced.addEventListener('change',load);
  document.addEventListener('visibilitychange',pause);
}
itinerary(document.querySelector('.day'));

const voucher=document.querySelector('.voucher');
new IntersectionObserver(([entry],observer)=>{
  if(entry.isIntersecting){voucher.classList.add('presented');observer.disconnect();}
},{threshold:.17}).observe(voucher);
const turn=voucher.querySelector('.vo-turn');
turn.hidden=false;
function flip(){
  const member=voucher.dataset.flipped!=='home';
  voucher.dataset.flipped=member?'home':'away';
  turn.setAttribute('aria-pressed',String(member));
}
turn.addEventListener('click',flip);
voucher.querySelector('.voucher-board').addEventListener('click',flip);

const gallery=document.querySelector('.night-gallery');
new IntersectionObserver(([entry],observer)=>{
  if(entry.isIntersecting){gallery.classList.add('dealt');observer.disconnect();}
},{threshold:.21}).observe(gallery);

// The original film has chapter keyframes. Each print opens the full player on
// its own line of narration and the silent prints hold while it is open.
const titles = {table:'A table for friends',venues:'Own your night',ticket:'Your phone is your ticket'};
const prints = [...gallery.querySelectorAll('video')];
// Keep the prints still on data-saving connections and for reduced motion.
// Their play buttons always open the film on request.
if (reduced.matches || navigator.connection?.saveData) {
  prints.forEach(v=>{
    v.dataset.own='';
    v.poster=v.dataset.src.replace(/\.mp4$/,'.jpg');
  });
}
gallery.querySelectorAll('.night-watch').forEach(button=>{
  const id=button.parentElement.querySelector('.plate').dataset.film;
  const cover=button.parentElement.querySelector('video');
  button.hidden=false;
  button.addEventListener('click',()=>{
    const playing=prints.filter(v=>!v.paused);
    openPlayer({
      id, title:titles[id], cover,
      from:()=>{
        const {left,top,width,height}=cover.getBoundingClientRect();
        return {left,top,width,height,radius:12};
      },
      onOpen:()=>{
        window.__lenis?.stop();
        playing.forEach(v=>v.pause());
      },
      onClose:()=>{
        window.__lenis?.start();
        if(!document.hidden)playing.forEach(v=>v.play().catch(()=>{}));
      }
    });
  });
});
