// The small paper, ink and foil details work without a WebGL context. None
// takes over a section's scrolling or adds a tab stop to its illustration.
const main = document.querySelector('main');
const page = main.dataset.page;
const all = selector => [...main.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const save = navigator.connection?.saveData;

const arrive = new IntersectionObserver(entries=>{
  for(const entry of entries) {
    if(!entry.isIntersecting) continue;
    entry.target.classList.add('paper-arrived');
    arrive.unobserve(entry.target);
  }
},{rootMargin:'0px 0px -9% 0px'});

function decoration(parent, name, tag='span') {
  const part = document.createElement(tag);
  part.className = name;
  part.setAttribute('aria-hidden','true');
  parent.append(part);
  return part;
}
function artwork(parent, file, name, ext='webp') {
  const image = decoration(parent,name,'img');
  image.alt=''; image.loading='lazy'; image.decoding='async'; image.draggable=false;
  image.src='img/'+file+'.'+ext;
  return image;
}

// the news cards' pictures: the widths of img/news/<name>-m.webp and <name>.webp (tools/fx_exploded/pack_news.py)
const NEWS_W={plane:[967,1450],table:[756,1134],friends:[851,1276]};

// Arrival and hover use separate transforms, so leaving halfway through
// never snaps a model back into place.
function models() {
  const landmarks = ['london','dubai','istanbul','next'];
  all('.ab-facts dt, .bz-where-list li').forEach((el,i)=>{
    const model = artwork(el,'cities3d/'+landmarks[i]+'-poster','city-model');
    el.prepend(model);
    arrive.observe(el);
  });
  const next=main.querySelector('.tv-next-card');
  if(next) {
    const globe=decoration(next,'next-globe');
    artwork(globe,'cities3d/next-poster','world-model');
    artwork(globe,'travel/plane-p0','world-jet');
  }
  all('.ab-story-pic').forEach((el,i)=>{
    // (13 Dec, Adrian: "the cards here are really low res": they drew the exploded phone's small pictures, 290 px
    // across, at up to 475 CSS px) their own renders at three times the size (tools/fx_exploded/pack_news.py), the
    // browser picking the full or the two-thirds one for the card's size and the screen's density
    const name=['plane','table','friends'][i], w=NEWS_W[name];
    const scene=decoration(el,'story-scene','img');
    scene.alt=''; scene.loading='lazy'; scene.decoding='async'; scene.draggable=false;
    scene.sizes=i===0 ? '(max-width: 1100px) 68vw, 37vw' : '(max-width: 760px) 74vw, (max-width: 1100px) 37vw, 21vw';
    scene.srcset=`img/news/${name}-m.webp ${w[0]}w, img/news/${name}.webp ${w[1]}w`;
    scene.src=`img/news/${name}-m.webp`;
    if(i===0) {
      artwork(el,'travel/c3','story-cloud');
      artwork(el,'travel/c0','story-cloud front');
    }
    arrive.observe(el);
  });
  const contact=main.querySelector('.ab-touch-in > .label');
  if(contact) artwork(contact,'shell/end-invite-1x','contact-invite');
}

// The arrival ink is drawn as a single rubber stamp. The rings and the
// pictogram are separate from the tag's live counts, so the numbers stay
// sharp even when the luggage is swinging.
const motifs = {
  stay:'M21 56V36H56Q67 36 67 47V56M21 51H67M26 44H38M44 44H63',
  fly:'M45 21Q48 22 48 27L49 38L67 49V53L48 47L47 58L53 64V66L44 63L35 66V64L41 58L40 47L21 53V49L39 38L40 27Q40 22 45 21Z',
  do:'M44 24A18 18 0 1 1 44 60A18 18 0 1 1 44 24ZM33 66L44 42L55 66M44 24V42M27 37L61 47M31 54L57 30M29 66H59',
  check:'M26 45L39 57L63 31'
};
function stamp(el, motif, word) {
  const seal=decoration(el,'chapter-stamp');
  seal.innerHTML=`<svg viewBox="0 0 88 88" fill="none" stroke="currentColor">
    <circle cx="44" cy="44" r="41" stroke-width="2.4"/>
    <circle cx="44" cy="44" r="37"/>
    <path d="M22 22H66M22 69H66" stroke-width="1.2"/>
    <path d="${motifs[motif]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="currentColor" stroke="none" text-anchor="middle" font-family="Red Hat Mono, monospace" font-size="9" font-weight="700" letter-spacing="1.3">
      <text x="44" y="19">VIBEZ</text><text x="44" y="78">${word}</text>
    </g></svg>`;
}

if(!save) models();
all('.tv-tag-in').forEach((el,i)=>{
  const motif=['stay','fly','do'][i];
  stamp(el,motif,motif.toUpperCase());
  arrive.observe(el);
});
all('.rw-visit .plate').forEach(el=>stamp(el,'check','EARNED'));

// The chat turns into a little night sky. Windows come on in the background
// as messages land. The lights are static between those four changes.
if(page==='going-out') {
  const chat=main.querySelector('.go-chat-pin');
  const lights=decoration(chat,'chat-sky');
  for(let n=0;n<36;n++) {
    const star=decoration(lights,'chat-light');
    star.style.left=((n*61+3)%97)+'%';
    star.style.top=((n*n*37+n*41+4)%95)+'%';
    star.style.setProperty('--diameter',(n%7===0?5:1.75+n%3*.56)+'px');
  }
  const updateSky=()=>lights.style.setProperty('--lit',main.querySelectorAll('.go-bub.is-in').length);
  new MutationObserver(updateSky).observe(main.querySelector('.go-bubbles'),{subtree:true,attributes:true,attributeFilter:['class']});
  updateSky();

  const env=main.querySelector('.go-env');
  // Track the actual seal for keyboard activation and repeated openings.
  const seal=env.querySelector('.go-env-seal');
  new MutationObserver(()=>{
    env.querySelector('.invite-spray')?.remove();
    if(reduced.matches || !env.classList.contains('is-open')) return;
    const spray=decoration(env,'invite-spray');
    for(let i=0;i<32;i++) {
      const flake=decoration(spray,'invite-flake');
      const dir=i*2.4, dx=Math.sin(dir)*(54+i%7*9), rise=110+i%9*13;
      const keys=Array.from({length:19},(_,j)=>{
        const u=j/18;
        return {transform:`translate(${dx*u}cqw,${u*(u*182-rise)}cqw) rotate(${dir+u*7}rad) rotateY(${dir+u*11}rad)`,
          opacity:Math.min(1,(1-u)*3)};
      });
      const anim=flake.animate(keys,{duration:1340+(i%6)*86,delay:377+i%4*51,fill:'both'});
      anim.onfinish=()=>{ flake.remove(); if(!spray.childElementCount) spray.remove(); };
    }
  }).observe(seal,{attributes:true,attributeFilter:['aria-pressed']});
}

// One fold-out preview for the next page. Use the same poster collection
// as the centre print so no new videos start on hover.
if(!save) all('.ap-nextbig').forEach(link=>{
  const head=link.querySelector('.ap-nextbig-print');
  const fan=decoration(link,'next-fan');
  const films=page==='app'?['table','ticket']:['trip','stay'];
  for(const film of films) {
    const sheet=decoration(fan,'print-xs');
    artwork(sheet,'shell/t-'+film,'preview-film','jpg');
  }
  fan.append(head);
  arrive.observe(fan);
});

// The city model's counter and the time above it arrive together. Keep the
// timezone explicit. A sleeping tab doesn't need a minute timer.
if(page==='cities') {
  const clocks=['Europe/London','Asia/Dubai','Europe/Istanbul'].map((timeZone,i)=>{
    const el=decoration(all('.ct-city .ct-n')[i],'local-time');
    const format=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    return ()=>{ const hm=format.format(new Date()); if(el.textContent!==hm) el.textContent=hm; };
  });
  let timer;
  function tick() {
    clearTimeout(timer);
    if(document.hidden) return;
    clocks.forEach(fn=>fn());
    timer=setTimeout(tick,60030-Date.now()%60000);
  }
  document.addEventListener('visibilitychange',tick);
  tick();
  if(!save) all('.ct-film .plate').forEach((el,i)=>{
    artwork(el,['props/guitar','fx-exploded/friends-s','travel/plane-cities'][i],'city-cutout');
    arrive.observe(el);
  });
}

all('.ab-portrait, .go-photos, .tv-next-card, .lg-doc, .go-create-lines, .ap-act-no').forEach(el=>arrive.observe(el));

// Keep the few repeating foil sweeps asleep when the paper is out of sight.
const inView=new IntersectionObserver(entries=>{
  for(const entry of entries) entry.target.classList.toggle('in-view',entry.isIntersecting);
});
all('.ap-pass, .ap-keycard, .rw-tag-card').forEach(el=>inView.observe(el));

// Reading one callout lights the matching numbered marker, including on
// the moving handset while it is docked at the reviews section.
all('.ap-note').forEach((note,i)=>{
  const markers=all('.ap-mark[data-n="'+note.dataset.n+'"]');
  function highlight(on) {
    for(const marker of markers) marker.classList.toggle('reading-note',on);
    all('.ap-leaders path')[i]?.classList.toggle('reading-note',on);
  }
  note.addEventListener('pointerenter',()=>highlight(true));
  note.addEventListener('pointerleave',()=>highlight(false));
});
