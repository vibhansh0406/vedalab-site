'use strict';
const button=document.querySelector('#copy-email');
const email=document.querySelector('.mail-address');
if(button&&email){
 button.hidden=false;
 button.addEventListener('click',async()=>{
  const output=document.querySelector('#confirmation');
  try{
   await navigator.clipboard.writeText(email.textContent.trim());
   output.textContent='Email copied';
  }catch{
   const selection=window.getSelection(),range=document.createRange();
   range.selectNodeContents(email);
   selection.removeAllRanges();selection.addRange(range);
   output.textContent='Email selected. Use Copy to save it.';
  }
 });
}
