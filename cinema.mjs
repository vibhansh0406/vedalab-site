const rig=document.querySelector("[data-rig]");
const assembly=rig?.querySelector("[data-assemble]");
if(assembly){assembly.addEventListener("click",()=>{const assembled=rig.classList.toggle("is-assembled");assembly.setAttribute("aria-pressed",String(assembled));rig.querySelector("[data-assembly-label]").textContent=assembled?"Explode":"Assemble";rig.querySelector("[data-rig-status]").textContent=assembled?"Assembled conceptual view":"Weights · File builds · Local inference";});}
const views=[...document.querySelectorAll("[data-device-view]")];
const tabs=[...document.querySelectorAll("[data-device-toggle]")];
for(const tab of tabs){tab.addEventListener("click",()=>{const selected=tab.dataset.deviceToggle;for(const t of tabs)t.setAttribute("aria-pressed",String(t===tab));for(const v of views)v.hidden=v.dataset.deviceView!==selected;});}

// Native CSS scroll timelines do not require a scroll listener or a frame loop.
// Instead, older engines receive one bounded intersection-triggered transition.
if(!CSS.supports("animation-timeline: view()")&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&"IntersectionObserver" in window){document.body.classList.add("motion-fallback");const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("io-active");observer.unobserve(entry.target)}},{threshold:.24});for(const target of document.querySelectorAll(".instrument,.model-visual,.campus-visual"))observer.observe(target);}
