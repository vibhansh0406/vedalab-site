const motion = matchMedia('(prefers-reduced-motion: reduce)');
const horizon = document.querySelector('[data-horizon]');
const [peaks, hills, forest] = horizon.querySelectorAll('img');
const sun = horizon.querySelector('.sun');
const flock = horizon.querySelector('.flock');
const studies = [...document.querySelectorAll('.study')];

// The print stays in the normal document flow. Each layer gives back a
// small fraction of the distance travelled; no work runs between scrolls.
let frame = 0;
let limit = 0;
let observer;
let previous = -1;

function draw() {
  frame = 0;
  const y = Math.max(0, Math.min(scrollY, limit));
  if (previous === y) return;
  previous = y;
  peaks.style.transform = `translateY(${y * .16}px)`;
  hills.style.transform = `translateY(${y * .09}px)`;
  forest.style.transform = `translateY(${y * .025}px)`;
  sun.style.translate = `-50% calc(-50% + ${y * .21}px)`;
  flock.style.translate = `${y * .05}px ${y * .19}px`;
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function measure() {
  limit = horizon.offsetHeight;
  requestDraw();
}

function syncMotion() {
  if (motion.matches) {
    removeEventListener('scroll', requestDraw);
    removeEventListener('resize', measure);
    cancelAnimationFrame(frame);
    frame = 0;
    previous = -1;
    for (const layer of [peaks, hills, forest]) layer.style.removeProperty('transform');
    sun.style.removeProperty('translate');
    flock.style.removeProperty('translate');
    observer?.disconnect();
    for (const study of studies) study.classList.remove('arriving');
    return;
  }
  measure();
  addEventListener('scroll', requestDraw, { passive: true });
  addEventListener('resize', measure);
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add('arriving');
        observer.unobserve(target);
      }
    }, { threshold: .12 });
    for (const study of studies) observer.observe(study);
  }
}

const assemble = document.querySelector('[data-assemble]');
const stack = document.querySelector('.stack');
const status = document.querySelector('[data-rig-status]');
assemble.addEventListener('click', () => {
  const joined = stack.classList.toggle('joined');
  assemble.setAttribute('aria-pressed', String(joined));
  status.textContent = joined ? 'Layers assembled' : 'Layers separated';
  assemble.textContent = joined ? 'Separate layers' : 'Assemble layers';
});
assemble.hidden = false;

const toggles = document.querySelectorAll('[data-device-toggle]');
const views = document.querySelectorAll('[data-device-view]');
for (const toggle of toggles) {
  toggle.addEventListener('click', () => {
    for (const button of toggles) button.setAttribute('aria-pressed', String(button === toggle));
    for (const panel of views) panel.hidden = panel.dataset.deviceView !== toggle.dataset.deviceToggle;
  });
}
toggles[0].parentElement.hidden = false;
motion.addEventListener('change', syncMotion);
syncMotion();
