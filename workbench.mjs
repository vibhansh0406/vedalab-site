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

function makeIcon(ns, isDark) {
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (isDark) {
    // Sun icon (switch back to Daylight)
    const sun = document.createElementNS(ns, 'circle');
    sun.setAttribute('cx', '10');
    sun.setAttribute('cy', '10');
    sun.setAttribute('r', '3.6');
    const rays = document.createElementNS(ns, 'path');
    rays.setAttribute('d', 'M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3');
    svg.append(sun, rays);
  } else {
    // Crescent moon + sparkle (switch to Obsidian Glass)
    const moon = document.createElementNS(ns, 'path');
    moon.setAttribute('d', 'M15.6 12.1A6 6 0 0 1 7.9 4.4a6 6 0 1 0 7.7 7.7Z');
    svg.append(moon);
  }
  return svg;
}

function initWorkbench() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canAnimate = () => !reduced.matches && !navigator.connection?.saveData;

  // 1. Paper dot texture, vivid liquid-glass refraction aura orbs, PCB routing & dark drafting board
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
  for (const cls of ['aura-orb aura-a', 'aura-orb aura-b', 'aura-orb aura-c']) {
    const orb = document.createElement('span');
    orb.className = cls;
    auraLight.append(orb);
  }

  const cursorLens = document.createElement('span');
  cursorLens.className = 'cursor-lens';
  cursorLens.setAttribute('aria-hidden', 'true');
  auraLight.append(cursorLens);

  const routing = buildRoutingLayer();
  const light = document.createElement('div');
  light.className = 'light';
  light.setAttribute('aria-hidden', 'true');

  cover.prepend(paper, auraLight, draft, routing);
  cover.append(light);

  // 2. Hairline scroll progress rail pinned cleanly to top of viewport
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

  // 3. Replace X-ray with Liquid-Glass Atmosphere Mode Toggle (Daylight <-> Obsidian Glass)
  const ns = 'http://www.w3.org/2000/svg';
  const modeBtn = document.createElement('button');
  modeBtn.type = 'button';
  modeBtn.className = 'glass-mode';
  modeBtn.setAttribute('aria-pressed', 'false');
  modeBtn.setAttribute('aria-label', 'Switch to Obsidian dark glass mode');
  const modeLabel = document.createElement('span');
  modeLabel.textContent = 'Obsidian';
  modeBtn.append(makeIcon(ns, false), modeLabel);
  cover.append(modeBtn);

  let obsidian = false;
  function setObsidian(next) {
    obsidian = next;
    modeBtn.setAttribute('aria-pressed', String(obsidian));
    modeBtn.setAttribute(
      'aria-label',
      obsidian ? 'Switch to Daylight glass mode' : 'Switch to Obsidian dark glass mode'
    );
    document.body.classList.toggle('glass-obsidian', obsidian);
    modeBtn.replaceChildren(makeIcon(ns, obsidian), modeLabel);
    modeLabel.textContent = obsidian ? 'Daylight' : 'Obsidian';
    updateFrame();
  }
  modeBtn.addEventListener('click', () => setObsidian(!obsidian));

  // Optical glass cursor halo + gentle CRT parallax drift (no harsh loupe cutout)
  let pxOff = 0;
  let pyOff = 0;
  cover.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !canAnimate()) return;
    if (e.clientX <= 4 && e.clientY <= 4) return;
    const crect = cover.getBoundingClientRect();
    const mx = e.clientX - crect.left;
    const my = e.clientY - crect.top;
    cover.style.setProperty('--mx', `${((mx / Math.max(crect.width, 1)) * 100).toFixed(1)}%`);
    cover.style.setProperty('--my', `${((my / Math.max(crect.height, 1)) * 100).toFixed(1)}%`);
    cover.classList.add('has-pointer');
    pxOff = ((mx / Math.max(crect.width, 1)) - 0.5) * 14;
    pyOff = ((my / Math.max(crect.height, 1)) - 0.5) * 10;
    if (scrollProgress() < 0.14) scheduleUpdate();
  });

  cover.addEventListener('pointerleave', () => {
    cover.classList.remove('has-pointer');
    pxOff = 0;
    pyOff = 0;
    if (scrollProgress() < 0.14) scheduleUpdate();
  });

  // Specular rim sheen on floating frosted masthead capsule
  const mast = document.querySelector('.home .mast');
  if (mast) {
    mast.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !canAnimate()) return;
      const r = mast.getBoundingClientRect();
      mast.style.setProperty('--mgx', `${(((e.clientX - r.left) / Math.max(r.width, 1)) * 100).toFixed(1)}%`);
    });
  }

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

    if (u > 0.015) {
      const revealT = smooth(0.015, 0.27, u);
      r = revealT * maxR;
      lxPx = vw * (0.54 + (0.5 - 0.54) * revealT);
      lyPx = vh * (0.41 + (0.5 - 0.41) * revealT);
    }

    cover.style.setProperty('--radius', `${r.toFixed(1)}px`);
    cover.style.setProperty('--lx-px', `${lxPx.toFixed(1)}px`);
    cover.style.setProperty('--ly-px', `${lyPx.toFixed(1)}px`);
    cover.style.setProperty('--lx', `${((lxPx / Math.max(vw, 1)) * 100).toFixed(2)}%`);
    cover.style.setProperty('--ly', `${((lyPx / Math.max(vh, 1)) * 100).toFixed(2)}%`);

    const wash = smooth(0.14, 0.32, u);
    cover.style.setProperty('--wash', wash.toFixed(4));
    cover.classList.toggle('chapter', u > 0.15);

    // Update top hairline progress rail, glass masthead polarity & living status dot color
    const trackRectNow = track.getBoundingClientRect();
    const pastTrack = trackRectNow.bottom <= 68;
    rail.style.transform = `scaleX(${u.toFixed(4)})`;
    rail.classList.toggle('is-campus', u >= 0.60);
    rail.classList.toggle('is-visible', u > 0.01 && u < 0.99);
    document.body.classList.toggle('in-chapter', u > 0.15 && !pastTrack);
    document.body.classList.toggle('in-campus', u >= 0.60 && !pastTrack);
    document.body.classList.toggle('in-about', pastTrack);

    // Workstation .stage transform (home hero w/ subtle pointer parallax -> docked top-left mini terminal)
    const stageSize = stage.offsetWidth || 400;
    const dockT = smooth(0.10, 0.34, u);
    const parallax = mobile ? 0 : (1 - dockT);
    const startCx = (mobile ? vw * 0.5 : vw * 0.734) + pxOff * parallax;
    const startCy = vh * 0.49 + pyOff * parallax;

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
  addEventListener('resize', scheduleUpdate);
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
