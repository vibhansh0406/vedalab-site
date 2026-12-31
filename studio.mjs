import {defaults,display} from './device.mjs';
// Keep normal document navigation, links, history and the browser's own
// scroll restoration. If a print was just selected, animate its full-size
// counterpart from its previous on-screen bounds. No navigation delay.
function connectPrint(){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData)return;
 const key='veda:print';
 try{
  const from=JSON.parse(sessionStorage.getItem(key));
  sessionStorage.removeItem(key);
  const poster=document.querySelector('.detail .device');
  const valid=from&&typeof from.path==='string'&&Number.isFinite(from.at)&&Number.isFinite(from.x)&&Number.isFinite(from.y)&&Number.isFinite(from.width)&&from.width>0;
  if(poster&&poster.animate&&valid&&from.path===location.pathname&&Date.now()-from.at<4000){
   const parent=poster.parentElement.getBoundingClientRect();
   const scale=Math.max(.18,Math.min(1.25,from.width/parent.width));
   const dx=from.x-parent.x-parent.width/2,dy=from.y-parent.y-parent.height/2;
   const angle=from.path==='/campusone/'?8:-8;
   poster.style.animation='none';
   poster.animate([
    {transform:'translate('+dx+'px,'+dy+'px) rotate('+angle+'deg) scale('+scale+')'},
    {transform:'translate(0,0) rotate(0deg) scale(1)'}
   ],{duration:670,easing:'cubic-bezier(.21,.78,.22,1)'});
  }
 }catch{}
 document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey||e.button)return;
  const link=e.target.closest('a');
  if(!link||link.origin!==location.origin||!['/veda-8b/','/campusone/'].includes(link.pathname))return;
  const img=link.closest('.project,.next')?.querySelector('.device');
  if(!img)return;
  const {x,y,width,height}=img.getBoundingClientRect();
  if(!width||y+height*.8<0||y+height*.2>innerHeight)return;
  try{sessionStorage.setItem(key,JSON.stringify({path:link.pathname,at:Date.now(),x:x+width/2,y:y+height/2,width}))}catch{}
 });
}
connectPrint();

const art=document.querySelector('[data-device]');
if(art)mount(art);
function mount(button){
 const canvas=button.querySelector('canvas'),panel=button.querySelector('.panel');
 const ctx=canvas.getContext('2d',{alpha:true});
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const type=Number(button.dataset.device),home=type===0;
 const [yaw,pitch,roll,size]=defaults[type];
 const motion=()=>!reduced.matches&&!navigator.connection?.saveData;
 const launch=button.querySelector('.launch');
 const switcher=document.querySelector('.switcher');
 const tabs=Array.from(document.querySelectorAll('[data-project]'));
 const track=document.querySelector('.desk-track');
 let worker,failed=!ctx||!('Worker'in window),busy=false,queued=null,frame=0;
 let visible=true,painted=false,px=0;
 let selected=type||1,manual=false,side=1;
 let drag,ignore=false,sy=0,tx=0,ty=0,x=yaw,y=pitch,travel=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function stop(){
  worker?.terminate();
  worker=null;busy=false;queued=null;
  cancelAnimationFrame(frame);frame=0;
 }
 function fallback(){
  failed=true;stop();
  Object.assign(panel.style,display(type));
  button.classList.remove('painted');
 }
 function push(){
  if(!queued||busy||!visible||!worker)return;
  busy=true;worker.postMessage(queued);queued=null;
 }
 function prepare(){
  if(worker||failed)return;
  try{
   worker=new Worker('/renderer.mjs',{type:'module'});
   worker.onerror=fallback;
   worker.onmessage=({data})=>{
    busy=false;
    if(data.failed)return fallback();
    const image=data.bitmap||data.buffer;
    if(image){
     if(visible&&!document.hidden){
      if(canvas.width!==image.width)canvas.width=canvas.height=image.width;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if(data.bitmap)ctx.drawImage(image,0,0);
      else ctx.putImageData(image,0,0);
      Object.assign(panel.style,display(type,data.rot));
      if(!painted){button.classList.add('painted');painted=true}
     }
     image.close?.();
    }
    push();
   };
   busy=true;
   worker.postMessage({type});
  }catch{fallback()}
 }
 function measure(){
  px=Math.max(240,Math.ceil(button.offsetWidth*Math.min(2.2,devicePixelRatio||1)));
 }

 let last=0;
 function wake(){
  if(!frame&&visible&&!failed&&!document.hidden&&motion())frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=0;
  if(!visible||failed||document.hidden||!motion())return;
  prepare();
  const factor=1-Math.exp(-Math.min(60,now-last||16)/(drag?35:100));
  last=now;
  const aimX=clamp(yaw+tx+sy*(home?.69:.46)+(home&&selected===2?.13:0),type===2?-.64:type===1?-.56:-.5,type===0?.5:.32);
  const aimY=clamp(pitch+ty-sy*(home?.143:.07),type===2?.10:.13,type===2?.30:.34);
  x+=(aimX-x)*factor;
  y+=(aimY-y)*factor;
  const depth=home?.23*sy:0;
  travel+=(depth-travel)*factor;
  const settled=Math.abs(x-aimX)+Math.abs(y-aimY)+Math.abs(depth-travel)<.002;
  if(settled){x=aimX;y=aimY;travel=depth}
  queued={type,px,rot:[x,y,roll,size],t:travel,still:settled&&!drag};
  push();if(!settled)wake();
 }
 function choose(id,byHand){
  manual=byHand;
  selected=id;
  for(const el of panel.querySelectorAll('.program'))el.hidden=Number(el.dataset.app)!==id;
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(Number(tab.dataset.project)===id));
  launch.href=id===1?'/veda-8b/#builds':'/campusone/#planner';
  launch.setAttribute('aria-label',id===1?'Open Veda-8B build picker':'Open CampusOne attendance planner');
  if(byHand)wake();
 }
 function measureAndStick(){
  measure();
  if(home)track.classList.toggle('act',motion()&&track.querySelector('.cover').offsetHeight<=innerHeight+5);
 }
 function scroll(){
  const next=motion()?clamp(scrollY/(Math.max(innerHeight,330)*(home?2.86:.93)),0,1):0;
  if(home){
   const nextSide=next>.60?2:1;
   if(nextSide!==side){
    side=nextSide;
    if(!manual)choose(side,false);
    else if(side===selected)manual=false;
   }
   if(next>.97)manual=false;
  }
  if(sy!==next){sy=next;if(visible)wake()}
 }
 if(home){
  switcher.hidden=false;
  launch.setAttribute('aria-haspopup','dialog');
  tabs.forEach(tab=>tab.addEventListener('click',()=>choose(Number(tab.dataset.project),true)));
  for(const el of [launch,...tabs])el.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();choose(3-selected,true);
   if(el!==launch)tabs[selected-1].focus({preventScroll:true});
  });
  document.querySelectorAll('dialog').forEach(dialog=>{
   dialog.querySelector('.close').addEventListener('click',()=>dialog.close());
   dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  });
 }
 launch.addEventListener('click',e=>{
  if(ignore&&e.detail){e.preventDefault();ignore=false;return}
  if(!home||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const dialog=document.getElementById('demo-'+selected);
  if(!dialog?.showModal)return;
  e.preventDefault();
  dialog.showModal();
  dialog.scrollTop=0;
 });
 launch.draggable=false;
 button.addEventListener('dragstart',e=>e.preventDefault());
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,tx,ty};
  ignore=false;
  launch.setPointerCapture(e.pointerId);
 });
 button.addEventListener('pointermove',e=>{
  if(!e.isPrimary)return;
  if(drag&&e.pointerId===drag.id){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)<7&&!ignore)return;
   ignore=true;
   tx=clamp(drag.tx+dx*1.74/button.offsetWidth,-.44,.86);
   ty=clamp(drag.ty+dy*.54/button.offsetWidth,-.17,.13);
   wake();
  }else if(!drag&&e.pointerType==='mouse'&&motion()){
   const bounds=button.getBoundingClientRect();
   tx=(clamp((e.clientX-bounds.x)/bounds.width,0,1)-.5)*.31;
   ty=(clamp((e.clientY-bounds.y)/bounds.height,0,1)-.5)*.126;
   wake();
  }
 });
 const release=e=>{
  if(e.pointerId!==drag?.id)return;
  const dx=e.clientX-drag.x;
  if(home&&e.type==='pointerup'&&ignore&&Math.abs(dx)>42&&Math.abs(dx)>Math.abs(e.clientY-drag.y))choose(3-selected,true);
  drag=null;tx=ty=0;wake();
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
 button.addEventListener('pointerleave',()=>{if(!drag&&(tx||ty)){tx=ty=0;wake()}});
 measureAndStick();
 if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible){scroll();if(painted||sy)wake()}
  else{drag=null;queued=null;cancelAnimationFrame(frame);frame=0}
 }).observe(button);
 addEventListener('scroll',scroll,{passive:true});
 addEventListener('resize',()=>{measureAndStick();scroll();if(painted)wake()});
 reduced.addEventListener?.('change',()=>{
  measureAndStick();scroll();
  if(!motion()){stop();painted=false;button.classList.remove('painted');Object.assign(panel.style,display(type))}
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(painted||sy))wake()});
 addEventListener('pagehide',stop);
 addEventListener('pageshow',()=>{scroll();if(painted)wake()});
 scroll();
}
