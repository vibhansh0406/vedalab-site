import {defaults, model, project} from './device.mjs';

const homeBody = document.body.classList.contains('home');
const track = document.querySelector('.desk-track');
const cover = track?.querySelector('.cover');
const scene = cover?.querySelector('.scene');
const intro = cover?.querySelector('.intro');
const stage = cover?.querySelector('.stage');
const terminal = stage?.querySelector('.terminal');

if (homeBody && track && cover && scene && intro && stage && terminal) {
  initWorkbench();
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function initWorkbench() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canAnimate = () => !reduced.matches && !navigator.connection?.saveData;

  // 1. Add paper dot texture, PCB routing traces, and dark drafting board layers
  const paper = document.createElement('div');
  paper.className = 'paper';
  paper.setAttribute('aria-hidden', 'true');

  const draft = document.createElement('div');
  draft.className = 'draft-board';
  draft.setAttribute('aria-hidden', 'true');

  const routing = buildRoutingLayer();
  const light = document.createElement('div');
  light.className = 'light';
  light.setAttribute('aria-hidden', 'true');

  cover.prepend(paper, draft, routing);
  cover.append(light);

  // 2. Add stencil outline H1 & negative subtitle for the circular drafting-board spotlight
  const h1 = intro.querySelector('h1');
  const sub = intro.querySelector('p');
  if (h1 && !intro.querySelector('.stencil')) {
    const stencil = h1.cloneNode(true);
    stencil.className = 'stencil';
    stencil.setAttribute('aria-hidden', 'true');
    stencil.removeAttribute('aria-label');
    intro.append(stencil);
  }
  if (sub && !intro.querySelector('p.negative')) {
    const neg = sub.cloneNode(true);
    neg.className = 'negative';
    neg.setAttribute('aria-hidden', 'true');
    intro.append(neg);
  }

  // 3. Build blueprint wireframe canvas inside terminal for "Inspect" X-ray loupe
  const drawing = document.createElement('canvas');
  drawing.className = 'drawing';
  drawing.setAttribute('aria-hidden', 'true');
  terminal.append(drawing);

  const inspectBtn = document.createElement('button');
  inspectBtn.type = 'button';
  inspectBtn.className = 'inspect';
  inspectBtn.setAttribute('aria-pressed', 'false');
  inspectBtn.innerHTML =
    '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
    '<circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.7 12.7L17.5 17.5" stroke-linecap="round"/>' +
    '<path d="M6.5 8.5h4M8.5 6.5v4" stroke-linecap="round"/>' +
    '</svg><span>Inspect</span>';
  cover.append(inspectBtn);

  let inspecting = false;
  let loupeActive = false;
  let wireMesh = null;

  function drawBlueprint() {
    const rect = terminal.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const size = Math.max(240, Math.round((rect.width || 480) * dpr));
    if (drawing.width !== size || drawing.height !== size) {
      drawing.width = size;
      drawing.height = size;
    }
    const g = drawing.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, size, size);

    // Subtle dark blueprint fill inside X-ray disc
    g.fillStyle = '#141d23';
    g.fillRect(0, 0, size, size);

    // Grid lines
    const step = Math.round(size / 16);
    g.strokeStyle = 'rgba(172, 202, 222, 0.12)';
    g.lineWidth = 1;
    g.beginPath();
    for (let p = step; p < size; p += step) {
      g.moveTo(p, 0);
      g.lineTo(p, size);
      g.moveTo(0, p);
      g.lineTo(size, p);
    }
    g.stroke();

    if (!wireMesh) wireMesh = model(0);
    const projected = project(wireMesh, defaults[0], 0);
    const ids = wireMesh.ids;

    // Clean CAD quad wireframe (skips longest hypotenuse diagonal of each triangle)
    g.strokeStyle = 'rgba(255, 180, 120, 0.45)';
    g.lineWidth = Math.max(0.75, size / 720);
    g.beginPath();
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i] * 6;
      const b = ids[i + 1] * 6;
      const c = ids[i + 2] * 6;
      const ax = projected[a] * size;
      const ay = projected[a + 1] * size;
      const bx = projected[b] * size;
      const by = projected[b + 1] * size;
      const cx = projected[c] * size;
      const cy = projected[c + 1] * size;
      const area = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay));
      if (area < 1.2) continue;
      const dab = (bx - ax) ** 2 + (by - ay) ** 2;
      const dbc = (cx - bx) ** 2 + (cy - by) ** 2;
      const dca = (ax - cx) ** 2 + (ay - cy) ** 2;
      const capLen = (size * 0.13) ** 2;
      const maxD = Math.max(dab, dbc, dca);
      if (maxD > capLen) continue;
      if (dab < maxD) { g.moveTo(ax, ay); g.lineTo(bx, by); }
      if (dbc < maxD) { g.moveTo(bx, by); g.lineTo(cx, cy); }
      if (dca < maxD) { g.moveTo(cx, cy); g.lineTo(ax, ay); }
    }
    g.stroke();

    // Crisp corner registration crosshairs inside drawing
    g.strokeStyle = 'rgba(141, 166, 255, 0.6)';
    g.lineWidth = 1.2;
    const m = size * 0.14;
    for (const [cx, cy] of [[m, m], [size - m, m], [m, size - m], [size - m, size - m]]) {
      g.beginPath();
      g.moveTo(cx - 7, cy);
      g.lineTo(cx + 7, cy);
      g.moveTo(cx, cy - 7);
      g.lineTo(cx, cy + 7);
      g.stroke();
    }
  }

  function setInspect(next) {
    inspecting = next;
    inspectBtn.setAttribute('aria-pressed', String(inspecting));
    terminal.classList.toggle('inspecting', inspecting);
    cover.classList.toggle('loupe', inspecting);
    if (inspecting) {
      drawBlueprint();
      terminal.style.setProperty('--ix', '50%');
      terminal.style.setProperty('--iy', '50%');
      terminal.style.setProperty('--ir', '44%');
    } else {
      terminal.style.removeProperty('--ir');
    }
    updateFrame();
  }

  inspectBtn.addEventListener('click', () => setInspect(!inspecting));

  cover.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !canAnimate()) return;
    if (e.clientX <= 4 && e.clientY <= 4) return;
    const crect = cover.getBoundingClientRect();
    const px = e.clientX - crect.left;
    const py = e.clientY - crect.top;
    cover.dataset.mx = String(px);
    cover.dataset.my = String(py);

    if (inspecting) {
      const trect = terminal.getBoundingClientRect();
      const ix = clamp(((e.clientX - trect.left) / Math.max(trect.width, 1)) * 100, 5, 95);
      const iy = clamp(((e.clientY - trect.top) / Math.max(trect.height, 1)) * 100, 5, 95);
      terminal.style.setProperty('--ix', `${ix.toFixed(1)}%`);
      terminal.style.setProperty('--iy', `${iy.toFixed(1)}%`);
      terminal.style.setProperty('--ir', '30%');
    }

    if (scrollProgress() < 0.08) {
      loupeActive = true;
      updateFrame();
    }
  });

  cover.addEventListener('pointerleave', () => {
    loupeActive = false;
    if (!inspecting) cover.classList.remove('loupe');
    updateFrame();
  });

  // 4. Restructure #work into sticky #collection stage + scroll landmark anchors
  const workSection = track.querySelector('#work');
  const gallery = workSection?.querySelector('.gallery');
  const projects = gallery ? Array.from(gallery.querySelectorAll('.project')) : [];

  let collectionWrap = null;
  let workAnchor = null;
  let campusAnchor = null;
  let activeInTrack = false;

  if (workSection && gallery && projects.length === 2) {
    collectionWrap = document.createElement('div');
    collectionWrap.id = 'collection';

    // Prepare .feature-copy & .demo-action for each card
    projects.forEach((proj, idx) => {
      const openLink = proj.querySelector('.open');
      const label = openLink?.querySelector('.label');
      const desc = openLink?.querySelector('p');
      const links = proj.querySelector('.project-links');

      const copyBox = document.createElement('div');
      copyBox.className = 'feature-copy';
      if (label) copyBox.append(label);
      if (desc) copyBox.append(desc);

      if (links) {
        const extra = links.querySelectorAll('a')[1];
        if (extra) extra.classList.add('elsewhere');

        const demo = document.createElement('a');
        demo.className = 'textlink demo-action';
        demo.href = idx === 0 ? '/veda-8b/#builds' : '/campusone/#planner';
        demo.innerHTML =
          (idx === 0 ? 'Choose a build' : 'Try the planner') +
          '<span aria-hidden="true">↗</span>';
        demo.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          const dialog = document.getElementById(`demo-${idx + 1}`);
          if (dialog?.showModal) {
            e.preventDefault();
            dialog.showModal();
            dialog.scrollTop = 0;
          }
        });
        links.prepend(demo);
        copyBox.append(links);
      }

      proj.append(copyBox);
      if (idx === 1) {
        const cal = proj.querySelector('.calendar');
        if (cal) cal.style.setProperty('--landed', '1');
      }
    });

    // Build landmark anchors for #work and #campus jumps
    workAnchor = document.createElement('div');
    workAnchor.id = 'work';
    workAnchor.setAttribute('aria-hidden', 'true');

    campusAnchor = document.createElement('div');
    campusAnchor.id = 'campus';
    campusAnchor.setAttribute('aria-hidden', 'true');

    // Also make switcher buttons jump/preview cleanly
    const switcherBtns = Array.from(cover.querySelectorAll('.switcher [data-project]'));
    switcherBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!activeInTrack) return;
        const projId = Number(btn.dataset.project);
        const u = scrollProgress();
        if (u > 0.22) {
          const targetAnchor = projId === 1 ? workAnchor : campusAnchor;
          targetAnchor?.scrollIntoView({behavior: canAnimate() ? 'smooth' : 'auto', block: 'start'});
        }
      });
    });

    // Smooth anchor jump for #work and #about links
    document.querySelectorAll('a[href="#work"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (!activeInTrack) return;
        e.preventDefault();
        workAnchor.scrollIntoView({behavior: canAnimate() ? 'smooth' : 'auto', block: 'start'});
      });
    });
  }

  function syncTrackMode() {
    const useAct = canAnimate() && cover.offsetHeight <= innerHeight + 5;
    if (useAct === activeInTrack) return;
    activeInTrack = useAct;

    if (collectionWrap && workSection && workAnchor && campusAnchor) {
      if (useAct) {
        workSection.id = 'work-panel';
        collectionWrap.append(workSection);
        cover.append(collectionWrap);
        track.append(workAnchor, campusAnchor);
        track.classList.add('act', 'wb-ready');
      } else {
        track.classList.remove('act', 'wb-ready');
        workAnchor.remove();
        campusAnchor.remove();
        workSection.id = 'work';
        track.append(workSection);
        collectionWrap.remove();
        stage.style.transform = '';
        stage.classList.remove('is-docked');
        projects.forEach((p) => {
          p.classList.remove('show');
          p.removeAttribute('inert');
        });
      }
    }
  }

  function scrollProgress() {
    if (!activeInTrack) return 0;
    const trackRect = track.getBoundingClientRect();
    const maxScroll = Math.max(track.offsetHeight - innerHeight, 1);
    return clamp(-trackRect.top / maxScroll, 0, 1);
  }

  let raf = 0;
  function scheduleUpdate() {
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        updateFrame();
      });
    }
  }

  function updateFrame() {
    syncTrackMode();
    if (!activeInTrack) return;

    const vw = innerWidth;
    const vh = innerHeight;
    const mobile = (vw <= 760 && vh > vw) || vw <= 549 || vw / Math.max(vh, 1) <= 0.8;
    const u = scrollProgress();

    // Spotlight / drafting-board clip reveal
    const introFade = 1 - smooth(0.03, 0.19, u);
    cover.style.setProperty('--welcome', introFade.toFixed(4));

    const maxR = Math.hypot(vw, vh) * 1.1;
    let r = 0;
    let lxPx = vw * 0.54;
    let lyPx = vh * 0.41;

    if (mobile) loupeActive = false;
    if (u > 0.015) {
      const revealT = smooth(0.015, 0.27, u);
      r = revealT * maxR;
      lxPx = vw * (0.54 + (0.5 - 0.54) * revealT);
      lyPx = vh * (0.41 + (0.5 - 0.41) * revealT);
    } else if (inspecting) {
      r = 0;
    } else if (loupeActive) {
      r = 120;
      lxPx = Number(cover.dataset.mx || vw * 0.54);
      lyPx = Number(cover.dataset.my || vh * 0.41);
    }

    cover.style.setProperty('--radius', `${r.toFixed(1)}px`);
    cover.style.setProperty('--lx-px', `${lxPx.toFixed(1)}px`);
    cover.style.setProperty('--ly-px', `${lyPx.toFixed(1)}px`);
    cover.style.setProperty('--lx', `${((lxPx / Math.max(vw, 1)) * 100).toFixed(2)}%`);
    cover.style.setProperty('--ly', `${((lyPx / Math.max(vh, 1)) * 100).toFixed(2)}%`);

    const wash = smooth(0.14, 0.32, u);
    cover.style.setProperty('--wash', wash.toFixed(4));
    cover.classList.toggle('chapter', u > 0.15);
    cover.classList.toggle('loupe', !inspecting && loupeActive && u <= 0.15);

    // Workstation .stage transform (home hero -> docked top-left mini terminal)
    const stageSize = stage.offsetWidth || 400;
    const dockT = smooth(0.10, 0.34, u);
    const startCx = mobile ? vw * 0.5 : vw * 0.734;
    const startCy = mobile ? vh * 0.525 : vh * 0.49;

    const edge = clamp(vw * 0.044, 24, 136);
    const dockScale = mobile
      ? clamp((Math.min(vw * 0.3, vh * 0.16)) / stageSize, 0.25, 0.36)
      : clamp((Math.min(vw * 0.21, vh * 0.30)) / stageSize, 0.28, 0.46);
    const dockCx = mobile
      ? edge + (stageSize * dockScale) * 0.46
      : edge + (stageSize * dockScale) * 0.43;
    const dockCy = mobile
      ? Math.max(82, vh * 0.10) + (stageSize * dockScale) * 0.44
      : Math.max(96, vh * 0.295);

    const cx = startCx + (dockCx - startCx) * dockT;
    const cy = startCy + (dockCy - startCy) * dockT;
    const sc = 1 + (dockScale - 1) * dockT;
    const tx = cx - stageSize / 2;
    const ty = cy - stageSize / 2;

    stage.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
    stage.classList.toggle('is-docked', dockT > 0.55);

    // Chapter 1 (Veda-8B) & Chapter 2 (CampusOne) Showcase Choreography
    if (projects.length === 2) {
      const p1 = projects[0];
      const p2 = projects[1];
      const showWork = u >= 0.22;
      const inCampus = u >= 0.60;

      // Veda-8B active u in [0.22, 0.60)
      const p1Vis = showWork && !inCampus;
      p1.classList.toggle('show', p1Vis);
      p1.toggleAttribute('inert', !p1Vis);

      // CampusOne active u in [0.60, 1.00]
      const p2Vis = showWork && inCampus;
      p2.classList.toggle('show', p2Vis);
      p2.toggleAttribute('inert', !p2Vis);

      const open1 = p1.querySelector('.open');
      const open2 = p2.querySelector('.open');
      const copy1 = p1.querySelector('.feature-copy');
      const copy2 = p2.querySelector('.feature-copy');

      if (open1 && p1Vis) {
        const enter1 = smooth(0.22, 0.37, u);
        const exit1 = smooth(0.54, 0.61, u);
        const ow = open1.offsetWidth || 400;
        const targetX = (mobile ? vw * 0.5 : vw * 0.725) - ow / 2;
        const targetY = (mobile ? vh * 0.37 : vh * 0.49) - ow / 2;
        const yOff = (1 - enter1) * 56 - exit1 * 48;
        const rot = -4 * (1 - enter1);
        const s = 0.88 + 0.12 * enter1;
        open1.style.transform = `translate3d(${targetX.toFixed(1)}px, ${(targetY + yOff).toFixed(1)}px, 0) scale(${s.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
        open1.style.opacity = String((enter1 * (1 - exit1)).toFixed(3));
        const print1 = open1.querySelector('.print');
        if (print1) {
          print1.style.setProperty('--flare', (enter1 * (1 - exit1)).toFixed(3));
          print1.style.setProperty('--print', `${Math.round((1 - enter1) * 100)}%`);
          print1.style.setProperty('--sheet', enter1.toFixed(3));
        }
        if (copy1) {
          copy1.style.opacity = String((enter1 * (1 - exit1)).toFixed(3));
          copy1.style.transform = `translateY(${((1 - enter1) * 22).toFixed(1)}px)`;
        }
      }

      if (open2 && p2Vis) {
        const enter2 = smooth(0.60, 0.74, u);
        const ow = open2.offsetWidth || 400;
        const targetX = (mobile ? vw * 0.5 : vw * 0.725) - ow / 2;
        const targetY = (mobile ? vh * 0.37 : vh * 0.49) - ow / 2;
        const yOff = (1 - enter2) * 56;
        const rot = 4 * (1 - enter2);
        const s = 0.88 + 0.12 * enter2;
        open2.style.transform = `translate3d(${targetX.toFixed(1)}px, ${(targetY + yOff).toFixed(1)}px, 0) scale(${s.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
        open2.style.opacity = String(enter2.toFixed(3));
        const print2 = open2.querySelector('.print');
        if (print2) {
          print2.style.setProperty('--flare', enter2.toFixed(3));
          print2.style.setProperty('--landed', enter2.toFixed(3));
          print2.style.setProperty('--sheet', enter2.toFixed(3));
          print2.style.setProperty('--lift', `${((1 - enter2) * 12).toFixed(1)}px`);
          print2.style.setProperty('--reflection', `${(-90 + enter2 * 180).toFixed(1)}%`);
        }
        if (copy2) {
          copy2.style.opacity = String(enter2.toFixed(3));
          copy2.style.transform = `translateY(${((1 - enter2) * 22).toFixed(1)}px)`;
        }
      }
    }
  }

  addEventListener('scroll', scheduleUpdate, {passive: true});
  addEventListener('resize', () => {
    if (inspecting) drawBlueprint();
    scheduleUpdate();
  });
  reduced.addEventListener?.('change', scheduleUpdate);
  requestAnimationFrame(updateFrame);
}

function buildRoutingLayer() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'routing');
  svg.setAttribute('viewBox', '0 0 1440 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('aria-hidden', 'true');

  const lines = [
    ['M 760 360 L 660 360 L 620 400 L 515 400', '#b7b3a8', false],
    ['M 760 382 L 672 382 L 632 422 L 490 422', '#f44610', true],
    ['M 760 404 L 684 404 L 644 444 L 540 444', '#b7b3a8', false],
    ['M 1030 220 L 1030 164 L 998 132 L 998 112', '#f44610', true],
    ['M 1052 226 L 1052 174 L 1020 142 L 1020 120', '#b7b3a8', false],
    ['M 1245 480 L 1320 480 L 1358 442 L 1418 442', '#b7b3a8', false],
    ['M 1130 640 L 1130 725 L 1170 765 L 1310 765', '#f44610', true],
    ['M 1108 648 L 1108 742 L 1142 776 L 1245 776', '#b7b3a8', false],
    ['M 815 680 L 765 730 L 660 730', '#b7b3a8', false],
  ];

  for (const [d, col, hot] of lines) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', col);
    p.setAttribute('stroke-width', hot ? '1.6' : '1.15');
    p.setAttribute('stroke-opacity', hot ? '0.8' : '0.65');
    svg.append(p);

    const nums = d.trim().split(/\s+/);
    const ex = nums[nums.length - 2];
    const ey = nums[nums.length - 1];
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', ex);
    dot.setAttribute('cy', ey);
    dot.setAttribute('r', hot ? '4' : '3.2');
    dot.setAttribute('fill', hot ? '#f44610' : '#f7f6f0');
    if (!hot) {
      dot.setAttribute('stroke', '#9b988e');
      dot.setAttribute('stroke-width', '1.2');
    }
    svg.append(dot);
  }

  // Registration crosshairs (+)
  for (const [cx, cy] of [[685, 165], [1310, 165], [685, 735], [1310, 735]]) {
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('stroke', '#8f8b81');
    g.setAttribute('stroke-opacity', '0.55');
    g.setAttribute('stroke-width', '1.2');
    const h = document.createElementNS(ns, 'line');
    h.setAttribute('x1', String(cx - 7));
    h.setAttribute('y1', String(cy));
    h.setAttribute('x2', String(cx + 7));
    h.setAttribute('y2', String(cy));
    const v = document.createElementNS(ns, 'line');
    v.setAttribute('x1', String(cx));
    v.setAttribute('y1', String(cy - 7));
    v.setAttribute('x2', String(cx));
    v.setAttribute('y2', String(cy + 7));
    g.append(h, v);
    svg.append(g);
  }

  return svg;
}
