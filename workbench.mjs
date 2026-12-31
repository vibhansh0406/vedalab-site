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

  const auraDark = document.createElement('div');
  auraDark.className = 'aura-dark';
  auraDark.setAttribute('aria-hidden', 'true');
  draft.append(auraDark);

  const auraLight = document.createElement('div');
  auraLight.className = 'aura-layer';
  auraLight.setAttribute('aria-hidden', 'true');
  for (const cls of ['aura-orb aura-a', 'aura-orb aura-b']) {
    const orb = document.createElement('span');
    orb.className = cls;
    auraLight.append(orb);
  }

  const routing = buildRoutingLayer();
  const light = document.createElement('div');
  light.className = 'light';
  light.setAttribute('aria-hidden', 'true');

  cover.prepend(paper, auraLight, draft, routing);
  cover.append(light);

  // 2. Add decorative stencil outline (div, not duplicate h1) & negative subtitle for circular spotlight
  const h1 = intro.querySelector('h1');
  const sub = intro.querySelector('p');
  if (h1 && !intro.querySelector('.stencil')) {
    const stencil = document.createElement('div');
    stencil.className = 'stencil';
    stencil.setAttribute('aria-hidden', 'true');
    for (const node of h1.childNodes) stencil.append(node.cloneNode(true));
    intro.append(stencil);
  }
  if (sub && !intro.querySelector('p.negative')) {
    const neg = sub.cloneNode(true);
    neg.className = 'negative';
    neg.setAttribute('aria-hidden', 'true');
    intro.append(neg);
  }

  // Hairline scroll progress rail pinned cleanly to top of viewport
  const rail = document.createElement('div');
  rail.className = 'scroll-rail';
  rail.setAttribute('aria-hidden', 'true');
  document.body.append(rail);

  // Subtle living status dot next to Veda Lab masthead wordmark
  const byline = document.querySelector('.home .mast .byline');
  if (byline && !byline.querySelector('.status-dot')) {
    const dot = document.createElement('span');
    dot.className = 'status-dot';
    dot.setAttribute('aria-hidden', 'true');
    byline.append(dot);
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
  {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 20 20');
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '1.5');
    icon.setAttribute('aria-hidden', 'true');
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', '8.5');
    c.setAttribute('cy', '8.5');
    c.setAttribute('r', '5.5');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M12.7 12.7L17.5 17.5');
    p1.setAttribute('stroke-linecap', 'round');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M6.5 8.5h4M8.5 6.5v4');
    p2.setAttribute('stroke-linecap', 'round');
    icon.append(c, p1, p2);
    const txt = document.createElement('span');
    txt.textContent = 'Inspect';
    inspectBtn.append(icon, txt);
  }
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

    // Rich drafting-board blueprint base inside X-ray disc
    g.fillStyle = '#131c22';
    g.fillRect(0, 0, size, size);

    // Minor & major blueprint grid
    const minor = Math.max(16, Math.round(size / 24));
    g.strokeStyle = 'rgba(172, 202, 222, 0.08)';
    g.lineWidth = 1;
    g.beginPath();
    for (let p = minor; p < size; p += minor) {
      g.moveTo(p, 0);
      g.lineTo(p, size);
      g.moveTo(0, p);
      g.lineTo(size, p);
    }
    g.stroke();

    const major = minor * 4;
    g.fillStyle = 'rgba(165, 196, 210, 0.42)';
    for (let y = major; y < size; y += major) {
      for (let x = major; x < size; x += major) {
        g.beginPath();
        g.arc(x, y, Math.max(1, size / 420), 0, Math.PI * 2);
        g.fill();
      }
    }

    if (!wireMesh) wireMesh = model(0);
    const projected = project(wireMesh, defaults[0], 0);
    const ids = wireMesh.ids;

    // Clean two-pass CAD wireframe: structural silhouette (cool slate) + fine hardware detail (amber)
    let minX = size, minY = size, maxX = 0, maxY = 0;
    const fineEdgeSq = (size * 0.085) ** 2;
    const structEdgeSq = (size * 0.34) ** 2;
    const structEdges = [];
    const fineEdges = [];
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
      if (ax < minX) minX = ax;
      if (ay < minY) minY = ay;
      if (ax > maxX) maxX = ax;
      if (ay > maxY) maxY = ay;
      const area = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay));
      if (area < 0.8) continue;
      const dab = (bx - ax) ** 2 + (by - ay) ** 2;
      const dbc = (cx - bx) ** 2 + (cy - by) ** 2;
      const dca = (ax - cx) ** 2 + (ay - cy) ** 2;
      const maxD = Math.max(dab, dbc, dca);
      if (maxD > structEdgeSq) continue;
      const minD = Math.min(dab, dbc, dca);
      const isFine = maxD <= fineEdgeSq;
      const dropHyp = !isFine || maxD > minD * 1.18;
      const bucket = isFine ? fineEdges : structEdges;
      if (!dropHyp || dab < maxD) bucket.push(ax, ay, bx, by);
      if (!dropHyp || dbc < maxD) bucket.push(bx, by, cx, cy);
      if (!dropHyp || dca < maxD) bucket.push(cx, cy, ax, ay);
    }

    g.strokeStyle = 'rgba(141, 166, 255, 0.24)';
    g.lineWidth = Math.max(0.7, size / 760);
    g.beginPath();
    for (let i = 0; i < structEdges.length; i += 4) {
      g.moveTo(structEdges[i], structEdges[i + 1]);
      g.lineTo(structEdges[i + 2], structEdges[i + 3]);
    }
    g.stroke();

    g.strokeStyle = 'rgba(255, 180, 120, 0.56)';
    g.lineWidth = Math.max(0.7, size / 760);
    g.beginPath();
    for (let i = 0; i < fineEdges.length; i += 4) {
      g.moveTo(fineEdges[i], fineEdges[i + 1]);
      g.lineTo(fineEdges[i + 2], fineEdges[i + 3]);
    }
    g.stroke();

    // Subtle target reticle & safe-zone dimension callouts centered inside the circular lens
    const cxMid = size * 0.5;
    const cyMid = size * 0.5;
    const safeR = size * 0.39;
    g.save();
    g.setLineDash([Math.max(4, size / 90), Math.max(4, size / 90)]);
    g.strokeStyle = 'rgba(141, 166, 255, 0.35)';
    g.lineWidth = Math.max(1, size / 700);
    g.beginPath();
    g.arc(cxMid, cyMid, safeR, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    const pad = Math.round(size * 0.03);
    const bx0 = Math.max(pad, minX - pad * 0.35);
    const by0 = Math.max(pad, minY - pad * 0.35);
    const bx1 = Math.min(size - pad, maxX + pad * 0.35);
    const by1 = Math.min(size - pad, maxY + pad * 0.35);
    g.strokeStyle = 'rgba(244, 70, 16, 0.72)';
    g.lineWidth = Math.max(1.2, size / 500);
    const arm = Math.max(6, size * 0.018);
    for (const [rx, ry] of [[bx0, by0], [bx1, by0], [bx0, by1], [bx1, by1]]) {
      g.beginPath();
      g.moveTo(rx - arm, ry);
      g.lineTo(rx + arm, ry);
      g.moveTo(rx, ry - arm);
      g.lineTo(rx, ry + arm);
      g.stroke();
    }

    const fontSize = Math.max(10, Math.round(size / 44));
    g.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    const drawPill = (text, y, textColor) => {
      const tw = g.measureText(text).width;
      const px = 10;
      const ph = fontSize + 8;
      g.fillStyle = 'rgba(19, 28, 34, 0.84)';
      g.fillRect(cxMid - tw / 2 - px, y - ph / 2, tw + px * 2, ph);
      g.fillStyle = textColor;
      g.fillText(text, cxMid, y);
    };

    drawPill('UNIT: VEDA-WS01 // CRT', size * 0.14, 'rgba(255, 246, 232, 0.9)');
    drawPill('MESH: 45.3K VTX · MECH-KB', size * 0.87, 'rgba(163, 204, 255, 0.95)');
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
      copyBox.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || !canAnimate()) return;
        const r = copyBox.getBoundingClientRect();
        const gx = clamp(((e.clientX - r.left) / Math.max(r.width, 1)) * 100, 0, 100);
        const gy = clamp(((e.clientY - r.top) / Math.max(r.height, 1)) * 100, 0, 100);
        copyBox.style.setProperty('--gx', `${gx.toFixed(1)}%`);
        copyBox.style.setProperty('--gy', `${gy.toFixed(1)}%`);
      });
      if (label) {
        const chap = document.createElement('span');
        chap.className = 'chapter-tag';
        chap.textContent = idx === 0 ? '01 / 02' : '02 / 02';
        label.prepend(chap);
        copyBox.append(label);
      }
      if (desc) copyBox.append(desc);

      if (links) {
        const extra = links.querySelectorAll('a')[1];
        if (extra) extra.classList.add('elsewhere');

        const demo = document.createElement('a');
        demo.className = 'textlink demo-action';
        demo.href = idx === 0 ? '/veda-8b/#builds' : '/campusone/#planner';
        demo.textContent = idx === 0 ? 'Choose a build' : 'Try the planner';
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        demo.append(arrow);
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

    // Update top hairline progress rail, glass masthead polarity & living status dot color
    const trackRectNow = track.getBoundingClientRect();
    const pastTrack = trackRectNow.bottom <= 68;
    rail.style.transform = `scaleX(${u.toFixed(4)})`;
    rail.classList.toggle('is-campus', u >= 0.60);
    rail.classList.toggle('is-visible', u > 0.01 && u < 0.99);
    document.body.classList.toggle('in-chapter', u > 0.15 && !pastTrack);
    document.body.classList.toggle('in-campus', u >= 0.60 && !pastTrack);
    document.body.classList.toggle('in-about', pastTrack);

    // Workstation .stage transform (home hero -> docked top-left mini terminal)
    const stageSize = stage.offsetWidth || 400;
    const dockT = smooth(0.10, 0.34, u);
    const startCx = mobile ? vw * 0.5 : vw * 0.734;
    const startCy = mobile ? vh * 0.49 : vh * 0.49;

    const edge = clamp(vw * 0.044, 20, 136);
    const dockScale = mobile
      ? clamp(64 / stageSize, 0.17, 0.22)
      : clamp((Math.min(vw * 0.21, vh * 0.30)) / stageSize, 0.28, 0.46);
    const dockCx = mobile
      ? edge + (stageSize * dockScale) * 0.48
      : edge + (stageSize * dockScale) * 0.43;
    const dockCy = mobile
      ? Math.max(106, vh * 0.125)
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
        const targetY = (mobile ? vh * 0.365 : vh * 0.49) - ow / 2;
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
        const targetY = (mobile ? vh * 0.365 : vh * 0.49) - ow / 2;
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
    ['M 760 360 L 660 360 L 620 400 L 515 400', '#b7b3a8', false, 0],
    ['M 760 382 L 672 382 L 632 422 L 490 422', '#f44610', true, 0],
    ['M 760 404 L 684 404 L 644 444 L 540 444', '#b7b3a8', false, 0],
    ['M 1030 220 L 1030 164 L 998 132 L 998 112', '#f44610', true, -1.6],
    ['M 1052 226 L 1052 174 L 1020 142 L 1020 120', '#b7b3a8', false, 0],
    ['M 1245 480 L 1320 480 L 1358 442 L 1418 442', '#b7b3a8', false, 0],
    ['M 1130 640 L 1130 725 L 1170 765 L 1310 765', '#f44610', true, -2.8],
    ['M 1108 648 L 1108 742 L 1142 776 L 1245 776', '#b7b3a8', false, 0],
    ['M 815 680 L 765 730 L 660 730', '#b7b3a8', false, 0],
  ];

  const defs = document.createElementNS(ns, 'defs');
  svg.append(defs);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  lines.forEach(([d, col, hot, delay], idx) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('id', `pcb-trace-${idx}`);
    if (idx === 8) p.setAttribute('class', 'routing-low');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', col);
    p.setAttribute('stroke-width', hot ? '1.6' : '1.15');
    p.setAttribute('stroke-opacity', hot ? '0.8' : '0.6');
    svg.append(p);

    const nums = d.trim().split(/\s+/);
    const ex = nums[nums.length - 2];
    const ey = nums[nums.length - 1];
    const dot = document.createElementNS(ns, 'circle');
    if (idx === 8) dot.setAttribute('class', 'routing-low');
    dot.setAttribute('cx', ex);
    dot.setAttribute('cy', ey);
    dot.setAttribute('r', hot ? '4' : '3.2');
    dot.setAttribute('fill', hot ? '#f44610' : '#f7f6f0');
    if (!hot) {
      dot.setAttribute('stroke', '#9b988e');
      dot.setAttribute('stroke-width', '1.2');
    }
    svg.append(dot);

    if (hot && !reducedMotion) {
      const pulse = document.createElementNS(ns, 'circle');
      pulse.setAttribute('r', '3');
      pulse.setAttribute('fill', '#f44610');
      const halo = document.createElementNS(ns, 'circle');
      halo.setAttribute('r', '6.5');
      halo.setAttribute('fill', '#f44610');
      halo.setAttribute('fill-opacity', '0.24');
      for (const el of [halo, pulse]) {
        const anim = document.createElementNS(ns, 'animateMotion');
        anim.setAttribute('dur', '4.2s');
        anim.setAttribute('begin', `${delay}s`);
        anim.setAttribute('repeatCount', 'indefinite');
        const mpath = document.createElementNS(ns, 'mpath');
        mpath.setAttribute('href', `#pcb-trace-${idx}`);
        anim.append(mpath);
        el.append(anim);
        svg.append(el);
      }
    }
  });

  // Registration crosshairs (+) placed in clear drafting margins
  const crossGroup = document.createElementNS(ns, 'g');
  crossGroup.setAttribute('class', 'routing-crosses');
  for (const [cx, cy] of [[685, 165], [1310, 165], [1310, 735]]) {
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('stroke', '#8f8b81');
    g.setAttribute('stroke-opacity', '0.5');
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
    crossGroup.append(g);
  }
  svg.append(crossGroup);

  return svg;
}
