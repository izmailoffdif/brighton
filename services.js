'use strict';
(() => {
  const choices = all('.service-choices button');
  const shots = all('.reel-shot');
  const reel = $('.reel');
  const controls = $('.reel-controls');
  const play = $('.view-project');
  const pause = $('.reel-pause');
  const detail = $('.service-description');
  const offer = $('.winter');
  const list = $('.service-choices');
  const showShot = dissolve(shots,'selected');
  const wide = matchMedia('(min-width:941px) and (min-aspect-ratio:101/100)');
  function positionText(){
    if (wide.matches) reel.insertBefore(detail,controls);
    else $('.service-foot').before(detail);
  }
  wide.addEventListener('change',positionText);
  positionText();
  let current = 0, visible = false, stopped = motion.matches || !!navigator.connection?.saveData;
  let intent, hovered, manuallyPaused=false;
  // Posters are independent of the clips, including in data-saving mode.
  function still(i) {
    const v = shots[i].querySelector('video');
    if (v) cover(v,v.dataset.still);
    return v;
  }
  function paintPause(){
    pause.setAttribute('aria-label', stopped ? 'Включить видео услуги' : 'Приостановить видео услуги');
    pause.querySelector('use').setAttribute('href', stopped ? '#play' : '#stop');
  }
  function sync() {
    const v = shots[current].querySelector('video');
    if (!v) return;
    paintPause();
    if (!visible || overlayOpen() || stopped) {v.pause();return}
    v.muted = true;
    if (!v.src || v.error) {
      v.classList.remove('rendered');
      v.src = (wide.matches ? v.dataset.src+'?v=2' : v.dataset.preview);
    }
    if (v.paused) v.play().catch(e=>{
      if (e.name !== 'AbortError' && v === shots[current].querySelector('video') && visible && !overlayOpen()){
        stopped=true;
        paintPause();
      }
    });
  }
  function describe(i){
    const shot = shots[i];
    list.style.setProperty('--active',i);
    $('.service-index b').textContent = String(i+1).padStart(2,'0');
    detail.textContent = choices[i].dataset.description;
    offer.hidden = i !== 0 || !winterOffer();
    controls.hidden = !shot.dataset.model;
    if (!controls.hidden) {
      $('.project-model').textContent = shot.dataset.model;
      $('.project-time').textContent = shot.dataset.time;
    }
  }
  function clearIntent(){clearTimeout(intent);hovered=null}
  function choose(i){
    clearIntent();
    if (i === current) {sync();return}
    const old = current;
    current = i;
    const prev = shots[old].querySelector('video');
    prev?.pause();
    still(i);
    showShot(shots[i]);
    choices[old].setAttribute('aria-pressed','false');
    choices[i].setAttribute('aria-pressed','true');
    describe(i);
    if (!motion.matches) {
      [detail,play].forEach(node=>node.animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:350,easing:'ease-out'}));
    }
    sync();
    // Release inactive mobile decoders only after the replacement has appeared.
    if(prev && !wide.matches) setTimeout(()=>{
      if (old!==current && !shots[old].classList.contains('selected')) unloadVideo(prev);
    },1100);
  }
  choices.forEach((button,i)=>{
    // Crossfade the two locally hosted cuts without moving neighbouring rows.
    const label=button.querySelector('span');
    const upright=document.createElement('i'), italic=document.createElement('em');
    upright.textContent=italic.textContent=label.textContent;
    italic.setAttribute('aria-hidden','true');
    label.replaceChildren(upright,italic);
    // Scrolling under a stationary mouse must not change the selected service.
    button.addEventListener('pointermove',e=>{
      if (e.pointerType!=='mouse' || i===current || hovered===i)return;
      clearIntent();
      hovered=i;
      intent=setTimeout(()=>choose(i),135);
    });
    button.addEventListener('pointerleave',clearIntent);
    button.onclick=()=>{
      if(!motion.matches && !manuallyPaused)stopped=false;
      choose(i);
    };
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))choose(i)});
    button.addEventListener('keydown',e=>{
      const dir={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
      if (!dir) return;
      e.preventDefault();
      const n=(i+dir+choices.length)%choices.length;
      choices[n].focus({preventScroll:true});
      choose(n);
    });
  });
  play.onclick=()=>{
    const v=still(current);
    if(v) openFilm(shots[current].dataset.model,v.dataset.still,v.dataset.src+'?v=2');
  };
  pause.onclick=()=>{stopped=!stopped;manuallyPaused=stopped;sync()};
  motion.addEventListener('change',()=>{stopped=motion.matches;sync()});
  document.addEventListener('brighton:playback',sync);
  describe(0);
  const nearby=new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting) return;
    shots.forEach((_,i)=>still(i));
    nearby.disconnect();
  },{rootMargin:'400px'});
  nearby.observe(reel);
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.14;
    if(visible)still(current);
    sync();
  },{threshold:[0,.14]}).observe(reel);
})();
