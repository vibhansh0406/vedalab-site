export function attendance(attended,total,goal){
 if(![attended,total,goal].every(Number.isInteger)||attended<0||attended>total||total<1||total>9999||goal<1||goal>100)return '';
 const delta=100*attended-total*goal;
 const percent=(100*attended/total).toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1');
 const classes=count=>count===1?'class':'classes';
 let note;
 if(delta<0){
  if(goal===100)note='A 100% target isn’t reachable after a missed class.';
  else{
   const count=Math.ceil(-delta/(100-goal));
   note='Attend the next '+count+' '+classes(count)+' to reach '+goal+'%.';
  }
 }else{
  const count=Math.floor(delta/goal);
  note=count?'You can miss '+count+' more '+classes(count)+' and stay at or above '+goal+'%.':'You’re on target. Attend the next class to stay there.';
 }
 return percent+'% attendance. '+note;
}
if(typeof document!=='undefined'){
 const el=s=>document.querySelector(s);
 if(el('#builds')){
  const opts=[...document.querySelectorAll('.option')];
  const command=el('#command'),copied=el('#copied');
  const choose=opt=>{
   opts.forEach(x=>x.setAttribute('aria-pressed',String(x===opt)));
   command.textContent='llama cli -hf vibhansh/Veda-8B-v1-Cognitive:'+opt.dataset.id;
   el('.file').href=opt.dataset.href;
   document.querySelectorAll('[data-action="1"]').forEach(x=>x.textContent=opt.dataset.id==='Q4_K_M'&&!x.dataset.switched?'Choose a build':opt.dataset.id+' · '+opt.lastElementChild.textContent);
   document.querySelectorAll('.build-id').forEach(x=>x.textContent=opt.dataset.id+' · '+opt.lastElementChild.textContent);
   copied.textContent='';
  };
  const buttons=opts.map(a=>{
   const btn=document.createElement('button');
   btn.type='button';btn.className=a.className;btn.dataset.id=a.dataset.id;btn.dataset.href=a.href;
   btn.append(...a.childNodes);a.replaceWith(btn);
   btn.onclick=()=>{
    document.querySelectorAll('[data-action="1"]').forEach(x=>x.dataset.switched='true');
    try{sessionStorage.setItem('veda:gguf',btn.dataset.id)}catch{}
    choose(btn);
   };
   return btn;
  });
  opts.splice(0,opts.length,...buttons);
  function restore(){
   let preferred;
   try{preferred=sessionStorage.getItem('veda:gguf')}catch{}
   const found=buttons.find(b=>b.dataset.id===preferred);
   if(found)document.querySelectorAll('[data-action="1"]').forEach(x=>x.dataset.switched='true');
   choose(found||buttons.find(b=>b.dataset.id==='Q4_K_M'));
  }
  restore();
  addEventListener('pageshow',e=>{if(e.persisted)restore()});
  el('.instructions').hidden=false;
  el('#copy-command').onclick=async()=>{
   try{await navigator.clipboard.writeText(command.textContent);copied.textContent='Command copied'}
   catch{
    const range=document.createRange();
    range.selectNodeContents(command);getSelection().removeAllRanges();getSelection().addRange(range);
    copied.textContent='Command selected. Use Copy to save it.';
   }
  };
 }
 if(el('#planner')){
  el('#planner').hidden=false;
  const fields=[el('#attended'),el('#total'),el('#goal')];
  const result=el('#insight');
  const prompt=result.textContent;
  const update=()=>{
   const [a,t,g]=fields.map(f=>f.valueAsNumber);
   if(fields.some(f=>f.validity.badInput))result.textContent='Use whole numbers for all three fields.';
   else if(fields.some(f=>f.value===''))result.textContent=prompt;
   else if(a>t)result.textContent='Attended classes cannot exceed the total.';
   else if(g<1||g>100)result.textContent='Choose a target from 1 to 100%.';
   else result.textContent=attendance(a,t,g)||'Use whole numbers and a total between 1 and 9,999.';
   const valid=attendance(a,t,g);
   document.querySelectorAll('[data-action="2"]').forEach(x=>{
    if(x.classList.contains('phone-label'))x.textContent=valid?valid.split(' attendance.')[0]+' attended':'Attendance planner';
    else x.textContent=valid?valid.split(' attendance.')[0]+' attended':'Try the planner';
   });
  };
  fields.forEach(f=>f.oninput=update);
  el('#clear').onclick=()=>{
   fields.forEach(f=>f.value=f.defaultValue);update();fields[0].focus();
  };
  update();
 }
}
