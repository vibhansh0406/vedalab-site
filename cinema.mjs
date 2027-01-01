const rig=document.querySelector("[data-rig]");
const assembly=rig?.querySelector("[data-assemble]");
if(assembly){assembly.addEventListener("click",()=>{const assembled=rig.classList.toggle("is-assembled");assembly.setAttribute("aria-pressed",String(assembled));rig.querySelector("[data-assembly-label]").textContent=assembled?"Explode":"Assemble";rig.querySelector("[data-rig-status]").textContent=assembled?"Assembled conceptual view":"Weights · File builds · Local inference";});}
const views=[...document.querySelectorAll("[data-device-view]")];
const tabs=[...document.querySelectorAll("[data-device-toggle]")];
for(const tab of tabs){tab.addEventListener("click",()=>{const selected=tab.dataset.deviceToggle;for(const t of tabs)t.setAttribute("aria-pressed",String(t===tab));for(const v of views)v.hidden=v.dataset.deviceView!==selected;});}
