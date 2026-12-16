'use strict';
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const scenes = all('.scene'), videos = all('.scene video');
const steps = all('[data-slide]'), words = all('h1 span');
const panel = $('#panel'), cinema = $('#cinema'), film = $('#cinema video');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let index = 0, paused = motion.matches, frame, closeTimer, lastFrame = -1;
const base = i => 'media/' + scenes[i].dataset.project;
const desktop = matchMedia('(min-width:941px) and (min-aspect-ratio:101/100)');
const backgroundFile = i => base(i) + (desktop.matches ? '-wide' : '');
let heroVisible=true;
const overlayOpen = () => document.hidden || panel.open || cinema.open;
const blocked = () => paused || !heroVisible || overlayOpen();
const winterOffer = () => Date.now()<Date.parse('2027-01-01T00:00:00+03:00');
const setProgress = (i,value) => {steps[i].firstElementChild.style.transform = 'scaleX('+value+')'};

// Different crops for the vertical and horizontal compositions. Times follow the cuts.
const focus = [
  [[0,64,93],[3.5,46,57],[5.833,63,82],[7.791,47,63]],
  [[0,60,94],[4.416,52,66],[7.291,43,51]],
  [[0,8,0],[3.958,47,67],[7.375,60,92]]
];
function reframe(i,t){
  // The wide grille shot ends three frames earlier at 24 fps.
  if(i===2 && desktop.matches) t += Math.min(1,t/(92/24))*3/24;
  let [,y,mobile] = focus[i][0];
  for (const [cut,wide,tall] of focus[i]){
    if(t<cut) break;
    y=wide;
    mobile=tall;
  }
  if(i===2 && t<3.958){
    const p = Math.min(1,t/3.95);
    y = 8+44*p*p;
    mobile = 62*p*p;
  }
  const style = scenes[i].style;
  const pct = y.toFixed(2)+'%';
  if(style.getPropertyValue('--focus')!==pct) {
    if(i===0) scenes[i].classList.toggle('opening',t<3.5);
    if(i===2) scenes[i].classList.toggle('ornament',t>=7.375);
    style.setProperty('--focus',pct);
    style.setProperty('--mobile',mobile.toFixed(2)+'%');
  }
}
// A still remains underneath each video until the browser has painted a frame.
// Keep the outgoing shot fully opaque while its replacement fades in.
function cover(v,url) {
  let img=v.parentElement.querySelector('img');
  if(!img){
    img=new Image();
    img.alt='';
    img.className='video-cover';
    v.before(img);
    v.addEventListener('playing',()=>{
      const src=v.src;
      const reveal=()=>{
        if(v.src===src && v.readyState>=2 && !v.paused) v.classList.add('rendered');
      };
      if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(reveal);
      else requestAnimationFrame(()=>requestAnimationFrame(reveal));
    });
  }
  if(img.getAttribute('src')!==url)img.src=url;
  return img;
}
function dissolve(layers,activeClass){
  let front=layers.find(layer=>layer.classList.contains(activeClass));
  let generation=0, fade=Promise.resolve();
  return async function show(next){
    const token=++generation;
    if(next===front)return;
    const img=next.querySelector('img');
    if(img && (!img.complete || !img.naturalWidth)){
      try{await img.decode()}catch{
        const v=next.querySelector('video');
        if(!v || v.readyState<2)return;
      }
    }
    // Coalesce fast sweeps over the list instead of cutting off a fade halfway.
    await fade;
    if(generation!==token)return;
    const old=front;
    for(const layer of layers){
      layer.classList.toggle('outgoing',layer===front);
      layer.classList.toggle(activeClass,layer===next);
    }
    front=next;
    const transition=next.getAnimations().find(a=>a.transitionProperty==='opacity');
    fade=Promise.resolve(transition?.finished).catch(()=>{}).then(()=>{
      old.classList.remove('outgoing');
    });
  };
}
function unloadVideo(v){
  if(!v.hasAttribute('src'))return;
  v.pause();
  v.classList.remove('rendered');
  v.removeAttribute('src');
  v.load();
}
const showScene=dissolve(scenes,'current');
function prepare(i,buffer){
  const v=videos[i];
  cover(v,backgroundFile(i)+'.webp');
  if(buffer && (!v.src || v.error)){
    v.muted=true;
    v.preload='auto';
    v.src=backgroundFile(i)+'.mp4?v=2';
  }
}
function tick(){
  if(blocked())return;
  const v=videos[index];
  if(Number.isFinite(v.duration) && v.duration>0){
    const t=v.currentTime;
    if(t===lastFrame){frame=requestAnimationFrame(tick);return}
    lastFrame=t;
    reframe(index,t);
    setProgress(index,t/v.duration);
    const next=(index+1)%scenes.length;
    if(v.duration-t<2.6 && !videos[next].src && !navigator.connection?.saveData) prepare(next,true);
  }
  frame=requestAnimationFrame(tick);
}
function playback(){
  document.dispatchEvent(new Event('brighton:playback'));
  cancelAnimationFrame(frame);
  lastFrame=-1;
  $('.pause').setAttribute('aria-label', paused ? 'Включить фоновое видео' : 'Приостановить фон');
  $('.pause use').setAttribute('href',paused ? '#play' : '#stop');
  videos.forEach((v,i)=>{ if(i!==index || blocked())v.pause() });
  prepare(index,!blocked());
  if(blocked())return;
  const v=videos[index];
  if(v.ended){select(index+1);return}
  v.muted=true;
  v.play().catch(e=>{
    if(e.name!=='AbortError' && v===videos[index] && !blocked()){
      paused=true;
      playback();
    }
  });
  tick();
}
// The same full-film control stays alongside the price button on mobile.
const filmButton = $('.process');
const durations = all('#projects [data-film] small').map(s=>s.textContent.slice(1));
function placeFilmButton(){
  const focused = document.activeElement === filmButton;
  if(desktop.matches) $('.info').prepend(filmButton);
  else $('.actions').append(filmButton);
  if(focused)filmButton.focus({preventScroll:true});
}
placeFilmButton();
$('.duration').textContent=durations[index];
function select(target){
  const old=index;
  index = (target+scenes.length)%scenes.length;
  const v=videos[index];
  if(v.readyState) v.currentTime=0;
  reframe(index,0);
  prepare(index,false);
  showScene(scenes[index]);
  scenes.forEach((scene,i)=>{

    words[i].classList.toggle('lit',i===index);
    if(i===index) steps[i].setAttribute('aria-current','true');
    else steps[i].removeAttribute('aria-current');
    setProgress(i,i<index?1:0);
  });
  $('.duration').textContent=durations[index];
  $('.model').textContent=steps[index].getAttribute('aria-label');
  $('.count b').textContent='0'+(index+1);
  if(!desktop.matches && old!==index){
    setTimeout(()=>{if(index!==old && !scenes[old].classList.contains('current'))unloadVideo(videos[old])},1600);
  }
  if(!motion.matches && old!==index){
    $('.model').animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:540,easing:'ease-out'});
  }
  playback();
}
videos.forEach((v,i)=>v.addEventListener('ended',()=>{
  if(i===index && !blocked())select(i+1);
}));
$('.pause').onclick = () => {paused=!paused; playback()};
$('#prev').onclick = () => select(index-1);
$('#next').onclick = () => select(index+1);
steps.forEach((step,i)=>step.onclick=()=>select(i));
// Only change encodes on a layout change, keeping the point in the story.
desktop.addEventListener('change',()=>{
  placeFilmButton();
  for(const [i,v] of videos.entries()){
    const at=v.currentTime;
    if(!v.parentElement.querySelector('img') && !v.src)continue;
    prepare(i,false);
    if(!v.src)continue;
    if(i===index){
      v.classList.remove('rendered');
      v.src=backgroundFile(i)+'.mp4?v=2';
      if(at>0 && !v.ended)v.currentTime=at;
    }else{
      unloadVideo(v);
    }
  }
  playback();
});
motion.addEventListener('change',()=>{paused=motion.matches;playback()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)film.pause();
  playback();
});
document.addEventListener('keydown',e=>{
  if(!heroVisible || cinema.open || panel.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('#services'))return;
  if(e.key==='ArrowRight')select(index+1);
  if(e.key==='ArrowLeft')select(index-1);
});
let start;
$('.hero').addEventListener('touchstart',e=>{
  start = e.touches.length===1 ? e.touches[0] : null;
},{passive:true});
$('.hero').addEventListener('touchend',e=>{
  if(!start) return;
  const dx=e.changedTouches[0].clientX-start.clientX;
  const dy=e.changedTouches[0].clientY-start.clientY;
  if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.7) select(index+(dx<0?1:-1));
  start=null;
},{passive:true});

function showPanel(id,fromMenu=false){
  clearTimeout(closeTimer);
  all('#panel section').forEach(s=>s.hidden=s.id!==id);
  const title=document.getElementById(id).dataset.title||'';
  $('#panelTitle').textContent=title;
  panel.setAttribute('aria-label',title||'Меню');
  $('.offer').hidden=!winterOffer();
  if(id==='projects')all('#projects img').forEach(img=>{if(!img.src) img.src=img.dataset.src});
  $('.hero .burger').setAttribute('aria-expanded','true');
  panel.classList.toggle('sub',fromMenu);
  if(!panel.open){
    panel.showModal();
    panel.scrollLeft=0;
  }
  panel.getBoundingClientRect();
  panel.classList.add('show');
  $('.sheet .dismiss').focus({preventScroll:true});
  $('.panel-body').scrollTop=0;
  playback();
}
function dismissPanel(){
  panel.classList.remove('show');
  $('.hero .burger').setAttribute('aria-expanded','false');
  clearTimeout(closeTimer);
  if(!panel.open)return;
  if(motion.matches){panel.close();return}
  // A slide may be interrupted by a second click. Wait for its actual end.
  const slide=$('.sheet').getAnimations({subtree:true})
    .filter(a=>a.transitionProperty==='transform' && a.effect.target===$('.sheet'));
  if(!slide.length){panel.close();return}
  closeTimer=setTimeout(()=>panel.close(),800);
  Promise.allSettled(slide.map(a=>a.finished)).then(()=>{
    if(!panel.classList.contains('show') && panel.open){
      clearTimeout(closeTimer);
      panel.close();
    }
  });
}
all('[data-panel]').forEach(b=>{
  if(!panel.contains(b))b.setAttribute('aria-haspopup','dialog');
  b.onclick=()=>showPanel(b.dataset.panel,panel.contains(b));
});
$('.back').onclick=()=>showPanel('menu');
$('.sheet .dismiss').onclick=dismissPanel;
panel.addEventListener('cancel',e=>{e.preventDefault();dismissPanel()});
panel.addEventListener('close',playback);
function openFilm(label,poster,src){
  cinema.setAttribute('aria-label',label+' — видео работы');
  film.poster=poster;
  film.src=src;
  cinema.showModal();
  playback();
  film.muted=false;
  film.play().catch(()=>{});
}
all('[data-film]').forEach(b=>{
  b.setAttribute('aria-haspopup','dialog');
  b.onclick=()=>{
    const i=b.dataset.film==='active'? index : +b.dataset.film;
    openFilm(steps[i].getAttribute('aria-label'),base(i)+'.webp',base(i)+'-work.mp4');
  };
});
$('#cinema .dismiss').onclick=()=>cinema.close();
cinema.addEventListener('close',()=>{
  film.pause();
  film.removeAttribute('src');
  film.load();
  playback();
});
[panel,cinema].forEach(d=>{
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom){
      if(d===panel)dismissPanel();
      else d.close();
    }
  });
});
new IntersectionObserver(([entry])=>{
  const visible=entry.isIntersecting && entry.intersectionRatio>=.42;
  if(heroVisible!==visible){heroVisible=visible;playback()}
},{threshold:[0,.42]}).observe($('.hero'));
window.addEventListener('pageshow',e=>{if(e.persisted)playback()});
playback();

// Keep one ring across hover targets, including the modal top layer.
{
  const enabled = matchMedia('(min-width:941px) and (hover:hover) and (pointer:fine) and (forced-colors:none)');
  const ring = document.createElement('div');
  ring.className = 'mouse-ring';
  ring.setAttribute('aria-hidden','true');
  function resetPointer(){
    ring.parentElement?.classList.remove('ring-active');
    ring.remove();
  }
  function point(e){
    if (!enabled.matches || e.pointerType !== 'mouse' || e.target === film) {
      resetPointer();
      return;
    }
    const target = e.target;
    const host = target.closest('dialog') || document.body;
    if (ring.parentElement !== host) {
      resetPointer();
      host.append(ring);
      host.classList.add('ring-active');
    }
    ring.style.transform = 'translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
    ring.classList.toggle('expanded', !!target.closest('button,a[href]'));
    const dark = target.closest('.sheet') ? !target.closest('.primary,#projects .ring') : !!target.closest('.primary,.process .ring,.view-project .ring');
    ring.classList.toggle('dark', dark);
  }
  document.addEventListener('pointermove',point);
  document.addEventListener('pointerover',point);
  document.documentElement.addEventListener('pointerleave',resetPointer);
  window.addEventListener('blur',resetPointer);
  enabled.addEventListener('change',resetPointer);
}
