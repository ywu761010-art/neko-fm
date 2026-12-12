'use strict';

const stations = [
  { id:'coast', title:'海风来信', en:'Letters from the Sea', copy:'海浪轻轻拍岸，风里有夏天的味道。', music:'轻钢琴', nature:'海浪与海鸥', color:'#0d416d' },
  { id:'rain', title:'雨夜书房', en:'Midnight Pages', copy:'窗外的雨下了一页，又一页。', music:'夜色电钢琴', nature:'窗外细雨', color:'#332644' },
  { id:'forest', title:'林间清泉', en:'Forest Stream', copy:'林子里很静，听得见小溪拐弯。', music:'木弦小调', nature:'溪流与鸟鸣', color:'#11473e' },
  { id:'sunset', title:'落日列车', en:'Sunset Express', copy:'沿着海岸，坐到晚霞的最后一站。', music:'落日节拍', nature:'列车行进声', color:'#773c4f' },
  { id:'stars', title:'星空营地', en:'Under the Stars', copy:'添一把柴，等下一颗流星。', music:'星夜琴音', nature:'篝火与虫鸣', color:'#152849' }
];
const $ = s => document.querySelector(s);
const el = id => document.getElementById(id);
const bind = (id, handler) => el(id).addEventListener('click', handler);
const icon = (id, symbol) => el(id).querySelector('use').setAttribute('href','#i-'+symbol);
function hint(id, label) { el(id).setAttribute('aria-label',label); el(id).title=label; }
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('neko-v1-'+key)) ?? fallback; } catch { return fallback; }
}
function write(key, v) {
  try { localStorage.setItem('neko-v1-'+key, JSON.stringify(v)); } catch { /* Session state works in private browsing. */ }
}
let toastTimer;
function message(value) {
  clearTimeout(toastTimer);
  el('toast').textContent=value;
  el('toast').hidden=false;
  toastTimer=setTimeout(()=>{el('toast').hidden=true;},2300);
}
let current=0, savedView=false;
const saved=new Set(read('saved',[]));
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const art=[el('wall').querySelector('img')];
const cards=stations.map((s,index)=>{
  const button=document.createElement('button');
  button.className='tile';
  button.innerHTML='<img src="art/'+s.id+'-small.webp" alt=""><span class="tile-label">'+s.title+'</span>';
  button.append($('.levels').cloneNode(true));
  button.addEventListener('click',()=>select(index));
  el('scenes').append(button);
  if(index){
    const img=new Image();
    img.alt='';
    img.decoding='async';
    img.fetchPriority='low';
    img.src='art/'+s.id+'.webp';
    el('wall').append(img);
    art.push(img);
  }
  return button;
});
function visibleStations() { return stations.map((s,i)=>i).filter(i=> !savedView||saved.has(stations[i].id)); }
function alignCard(index, smooth=true){
  const box=el('scenes'),card=cards[index];
  if (card.hidden || !box.clientWidth || box.scrollWidth<=box.clientWidth) return;
  const frame=box.getBoundingClientRect(),r=card.getBoundingClientRect();
  const pad=parseFloat(getComputedStyle(box).paddingLeft);
  if(r.left<frame.left+pad-1 || r.right>frame.right-pad+1) {
    box.scrollTo({left:box.scrollLeft+r.left-frame.left-(frame.width-r.width)/2, behavior:smooth&&!reducedMotion.matches?'smooth':'instant'});
  }
}
function drawShelf(){
  const liked=saved.has(stations[current].id);
  el('favorite').setAttribute('aria-pressed',String(liked));
  hint('favorite',liked?'取消收藏':'收藏当前场景');
  el('all').setAttribute('aria-pressed',String(!savedView));
  el('saved').setAttribute('aria-pressed',String(savedView));
  const list=visibleStations();
  cards.forEach((b,i)=>{
    b.hidden=!list.includes(i);
    b.setAttribute('aria-current',String(i===current));
    b.setAttribute('aria-label',((i===current&&playing)?'暂停':'播放')+stations[i].title);
  });
  $('.empty').hidden=!!list.length;
  el('scenes').hidden=!list.length;
}
function favorite(){
  const id=stations[current].id;
  if(saved.has(id)) {saved.delete(id);message('已取消收藏');}
  else { saved.add(id);message('已加入我的收藏'); }
  write('saved',Array.from(saved));
  drawShelf();
  el('favorite').classList.remove('pulse');
  void el('favorite').offsetWidth;
  el('favorite').classList.add('pulse');
}
function fold(close){
  el('shelf').classList.toggle('collapsed',close);
  el('fold').setAttribute('aria-expanded',String(!close));
  hint('fold',close?'展开场景':'收起场景');
  if(!close) alignCard(current,false);
}
function browse(onlySaved){
  savedView=onlySaved;
  drawShelf();fold(false);
  if (!cards[current].hidden) alignCard(current,false);
}
bind('all',()=>browse(false));
bind('saved',()=>browse(true));
bind('favorite',favorite);
bind('save-here',favorite);
bind('fold',()=>fold(!el('shelf').classList.contains('collapsed')));

function show(i){
  const station=stations[i];
  document.documentElement.style.setProperty('--sky',station.color);
  document.querySelector('meta[name=theme-color]').content=station.color;
  const changeArt=()=>{if(i===current)art.forEach((img,j)=>img.classList.toggle('active',i===j));};
  if (art[i].complete) changeArt();
  else art[i].addEventListener('load',changeArt,{once:true});
  el('title').textContent=station.title;
  el('subtitle').textContent=station.en;
  el('caption').textContent=station.copy;
  el('air-name').textContent=station.nature;
  el('keys-name').textContent=station.music;
  document.title=station.title+' · Neko FM';
  el('now').classList.remove('reveal');
  void el('now').offsetWidth;
  el('now').classList.add('reveal');
  drawShelf();alignCard(i);
}
function select(index){
  if(current===index) {toggle();return;}
  current=index;
  show(current);
  start();
}
function skip(by){
  let list=visibleStations();
  if(list.length<2){list=stations.map((s,i)=>i);if(savedView)browse(false);}
  const pos=list.indexOf(current);
  select(list[pos===-1?(by>0?0:list.length-1):(pos+list.length+by)%list.length]);
}
bind('prev',()=>skip(-1));
bind('next',()=>skip(1));

// Each station has two independently looped recordings sharing a transport and master bus.
let ctx, output, channels, active, playing=false, pending=false, request=0;
let offset=0, resumeStation=-1, previousVolume=72;
const mix={master:72,keys:80,air:50,...read('mix',{})};
const cache=new Map();
function initializeAudio(){
  if(ctx) return;
  ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback',sampleRate:32000});
  output=ctx.createGain();output.connect(ctx.destination);
  channels=['keys','air'].map(()=>{const bus=ctx.createGain();bus.connect(output);return bus;});
  correctVolume();
}
function correctVolume(){
  const silent=!mix.master||(!mix.keys&&!mix.air);
  icon('mute',silent?'muted':'speaker');hint('mute',silent?'取消静音':'静音');
  ['master','keys','air'].forEach((id,i)=>{
    const slider=el(id);
    slider.value=mix[id];
    slider.style.setProperty('--value',mix[id]+'%');
    slider.setAttribute('aria-valuetext',mix[id]+'%');
    if(i)slider.previousElementSibling.querySelector('output').textContent=mix[id]+'%';
    if(ctx) (i?channels[i-1]:output).gain.setTargetAtTime(mix[id]/100,ctx.currentTime,.025);
  });
}
function saveMix(){ correctVolume(); write('mix',mix); }
for (const id of ['master','keys','air']) {
  el(id).addEventListener('input',e=>{
    if (id==='master' && mix.master) previousVolume=mix.master;
    mix[id]=Number(e.target.value);
    if(id==='master'&&mix.master&&!mix.keys&&!mix.air){mix.keys=80;mix.air=50;}
    saveMix();
  });
}
function mute(){
  if(!mix.master||(!mix.keys&&!mix.air)){
    mix.master=mix.master||previousVolume;
    if(!mix.keys&&!mix.air) {mix.keys=80;mix.air=50;}
  }else{previousVolume=mix.master;mix.master=0;}
  saveMix();
}
bind('mute',mute);
bind('reset-mix',()=>{mix.air=50;mix.keys=80;saveMix();});
function fetchLoops(index){
  if(!cache.has(index)){
    const buffers=Promise.all(['keys','air'].map(async layer=>{
      const response=await fetch('audio/'+stations[index].id+'-'+layer+'.mp3');
      if (!response.ok) throw Error('Audio unavailable');
      return ctx.decodeAudioData(await response.arrayBuffer());
    }));
    cache.set(index,buffers);
    if (cache.size>2) cache.delete(cache.keys().next().value);
    buffers.catch(()=>{if(cache.get(index)===buffers)cache.delete(index);});
  }
  return cache.get(index);
}
function fadeOut(duration){
  if(!active) return;
  const now=ctx.currentTime;
  for(const {source,gain} of active.nodes){
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,duration/5);
    source.stop(now+duration);
    source.onended=()=>{source.disconnect();gain.disconnect();};
  }
  active=null;
}
function renderPlay(){
  document.body.classList.toggle('playing',playing&&!pending);
  el('play').classList.toggle('pending',pending);
  el('play').setAttribute('aria-busy',String(pending));
  icon('play',playing?'pause':'play');
  hint('play',pending?'取消加载':playing?'暂停':'播放');
  drawShelf();
}
async function start(){
  const token=++request;
  const index=current;
  playing=pending=true;renderPlay();
  try {
    initializeAudio();
    const [buffers]=await Promise.all([fetchLoops(index),ctx.resume()]);
    if(token!==request) return;
    fadeOut(.52);
    const startTime=ctx.currentTime+.025;
    const seek=resumeStation===index?offset:0;
    resumeStation=-1;
    const nodes=buffers.map((buffer,i)=>{
      const source=ctx.createBufferSource();
      const gain=ctx.createGain();
      source.buffer=buffer;source.loop=true;
      source.connect(gain);gain.connect(channels[i]);
      gain.gain.value=0;gain.gain.setTargetAtTime(1,startTime,.14);
      source.start(startTime,seek%buffer.duration);
      return {source,gain};
    });
    active={nodes,index,epoch:startTime-seek};
    pending=false;
    renderPlay();
  }catch(e){
    if(token!==request)return;
    pause();message('声音加载失败，请再点一次播放');
  }
}
function pause(fade=.18){
  ++request;
  if(active){
    resumeStation=active.index;offset=Math.max(0,ctx.currentTime-active.epoch);
    fadeOut(fade);
  }
  playing=pending=false;renderPlay();
}
function toggle(){if(playing) pause();else start();}
bind('play',toggle);
correctVolume();renderPlay();

// Timer state is intentionally local to the current listening session.
let deadline=0, alarm=null, chosen=0;
function tick(){
  const left=Math.ceil((deadline-Date.now())/1000);
  if(left<=0 && deadline){
    clearTimer(); pause(1.5);message('定时结束，已停止播放');return;
  }
  const two=num=>String(num).padStart(2,'0');
  const time=two(Math.floor(left/60))+':'+two(left%60);
  el('timer-value').textContent=deadline?time:'定时关闭';
  el('timer-open').classList.toggle('running',!!deadline);
  el('timer-open').setAttribute('aria-label',deadline?'定时关闭，剩余 '+time:'定时关闭');
  el('timer-info').textContent=deadline?'剩余 '+time+'，结束时声音会淡出。':'到时间后，音乐和环境音会一起淡出。';
  el('cancel-timer').hidden=!deadline;
  for(const button of el('presets').children) button.classList.toggle('set',+button.dataset.min===chosen);
}
function clearTimer(){clearInterval(alarm);deadline=chosen=0;tick();}
let openPanel='';
function displayPanel(name,back=false){
  const last=openPanel;
  openPanel=name;
  for(const id of ['timer','mix']){
    el(id+'-panel').hidden=id!==name;
    el(id+'-open').setAttribute('aria-expanded',String(id===name));
  }
  if(name) el(name+'-panel').querySelector('.dismiss').focus({preventScroll:true});
  else if(last && back) el(last+'-open').focus({preventScroll:true});
}
for(const id of ['timer','mix']){
  bind(id+'-open',()=>displayPanel(id===openPanel?'':id));
  el(id+'-panel').querySelector('.dismiss').addEventListener('click',()=>displayPanel('',true));
}
document.addEventListener('pointerdown',e=>{
  if(openPanel&&!e.target.closest('.tools'))displayPanel('');
});
document.addEventListener('focusin',e=>{
  if(openPanel&&!e.target.closest('.tools'))displayPanel('');
});
bind('presets',e=>{
  const value=e.target.dataset.min;
  if(!value)return;
  clearTimer();chosen=+value;
  deadline=Date.now()+chosen*60000;
  tick();alarm=setInterval(tick,500);
  displayPanel('',true);
  message(chosen+' 分钟后停止播放');
});
bind('cancel-timer',()=>{clearTimer();displayPanel('',true);message('定时已取消');});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&deadline)tick();});
let immersive=false, wasClosed=false;
function showFullState(){
  const on=!!(document.fullscreenElement||document.webkitFullscreenElement||immersive);
  icon('full',on?'exit':'full');
  hint('full',on?(immersive?'退出沉浸模式':'退出全屏'):(canFullscreen()?'全屏':'沉浸模式'));
  el('full').setAttribute('aria-pressed',String(on));
}
function canFullscreen(){return document.fullscreenEnabled || document.webkitFullscreenEnabled;}
function simulatedFull(){
  immersive=!immersive;
  if(immersive)wasClosed=el('shelf').classList.contains('collapsed');
  fold(immersive||wasClosed);
  document.body.classList.toggle('immersive',immersive);
  showFullState();
}
bind('full',async()=>{
  displayPanel('');
  if(immersive||!canFullscreen())return simulatedFull();
  const root=document.documentElement;
  try {
    if(document.fullscreenElement||document.webkitFullscreenElement) await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  }catch{simulatedFull();}
});
document.addEventListener('fullscreenchange',showFullState);
document.addEventListener('webkitfullscreenchange',showFullState);
showFullState();
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(openPanel)displayPanel('',true);
    else if(immersive)simulatedFull();
    return;
  }
  if(e.altKey||e.ctrlKey||e.metaKey||openPanel||e.target.matches('input'))return;
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)toggle();}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)skip(e.key==='ArrowLeft'?-1:1);}
  if(e.key.toLowerCase()==='m'&&!e.repeat)mute();
});
