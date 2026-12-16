'use strict';
(() => {
  const section = $('#studio');
  const video = $('.studio-film video');
  const toggle = $('.studio-toggle');
  const wide = matchMedia('(min-aspect-ratio: 1/1)');
  const file = () => 'media/studio' + (wide.matches ? '-wide' : '');
  let visible = false;
  let stopped = motion.matches || !!navigator.connection?.saveData;

  function drawToggle(){
    toggle.setAttribute('aria-label',stopped ? 'Включить видео студии' : 'Приостановить видео студии');
    toggle.querySelector('use').setAttribute('href',stopped ? '#play' : '#stop');
    toggle.hidden = false;
  }
  function sync(){
    if(!visible || overlayOpen() || stopped){
      video.pause();
      return;
    }
    const path = file();
    if(!video.src || video.error){
      cover(video,path+'.webp');
      video.src = path+'.mp4';
    }
    video.muted = true;
    if(video.paused)video.play().catch(err=>{
      if(err.name==='AbortError' || !visible || overlayOpen() || file()!==path)return;
      stopped = true;
      drawToggle();
    });
  }
  toggle.onclick = () => {
    stopped = !stopped;
    drawToggle();
    sync();
  };
  wide.addEventListener('change',()=>{
    if(!section.querySelector('img'))return;
    const t = video.currentTime;
    unloadVideo(video);
    cover(video,file()+'.webp');
    sync();
    if(video.src && t>0)video.currentTime=t;
  });
  motion.addEventListener('change',()=>{
    stopped = motion.matches || !!navigator.connection?.saveData;
    drawToggle();
    sync();
  });
  document.addEventListener('brighton:playback',sync);
  // Load the poster just ahead of scroll. Only the visible layout gets a film.
  const nearby = new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    cover(video,file()+'.webp');
    nearby.disconnect();
  },{rootMargin:'420px 0px'});
  nearby.observe(section);
  new IntersectionObserver(entries=>{
    visible = entries[entries.length-1].intersectionRatio>=.18;
    sync();
  },{threshold:[0,.18]}).observe(section);
  drawToggle();
})();
