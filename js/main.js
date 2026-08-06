/* App bootstrap: UI wiring, view transform, render loop, interaction. */
'use strict';

(function () {
  const canvas = document.getElementById('map-canvas');
  const ctx = canvas.getContext('2d');
  const tooltip = document.getElementById('tooltip');
  const forging = document.getElementById('forging');
  const surveySection = document.getElementById('survey-section');
  const surveyBody = document.getElementById('survey-body');
  const generateBtn = document.getElementById('generate-btn');
  const diceBtn = document.getElementById('dice-btn');
  const seedInput = document.getElementById('seed-input');

  const sliders = {
    landmass: document.getElementById('p-landmass'),
    seaLevel: document.getElementById('p-sealevel'),
    mountains: document.getElementById('p-mountains'),
    warmth: document.getElementById('p-warmth'),
    rainfall: document.getElementById('p-rainfall'),
    forest: document.getElementById('p-forest'),
    rivers: document.getElementById('p-rivers'),
    settlements: document.getElementById('p-settlements'),
  };
  const checks = {
    labels: document.getElementById('p-labels'),
    decor: document.getElementById('p-decor'),
    anim: document.getElementById('p-anim'),
  };

  let world = null;
  let baseMap = null;
  let animator = null;
  const view = { x: 0, y: 0, scale: 1, minScale: 0.2 };
  let dpr = window.devicePixelRatio || 1;

  function readParams() {
    const v = (el) => Number(el.value) / 100;
    return {
      seed: seedInput.value.trim() || 'the-first-morning',
      landmass: v(sliders.landmass),
      seaLevel: v(sliders.seaLevel),
      mountains: v(sliders.mountains),
      warmth: v(sliders.warmth),
      rainfall: v(sliders.rainfall),
      forest: v(sliders.forest),
      rivers: v(sliders.rivers),
      settlements: v(sliders.settlements),
    };
  }

  /* ——— generation ——— */
  let generating = false;
  function regenerate(fit) {
    if (generating) return;
    generating = true;
    forging.hidden = false;
    generateBtn.classList.add('working');
    // let the overlay paint before the synchronous work
    setTimeout(() => {
      try {
        const params = readParams();
        world = generateWorld(params);
        baseMap = renderBaseMap(world, { labels: checks.labels.checked, decor: checks.decor.checked });
        animator = createAnimator(world);
        surveySection.hidden = true;
        world._surveyFlag = null;
        if (fit) fitView();
        clampView();
      } finally {
        generating = false;
        forging.hidden = true;
        generateBtn.classList.remove('working');
      }
    }, 30);
  }

  function repaintBase() {
    if (!world) return;
    baseMap = renderBaseMap(world, { labels: checks.labels.checked, decor: checks.decor.checked });
  }

  /* ——— view transform ——— */
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    if (baseMap) { clampView(); }
  }

  function fitView() {
    if (!baseMap) return;
    const r = canvas.getBoundingClientRect();
    const s = Math.min(r.width / baseMap.width, r.height / baseMap.height);
    view.scale = s;
    view.minScale = s * 0.85;
    view.x = (r.width - baseMap.width * s) / 2;
    view.y = (r.height - baseMap.height * s) / 2;
  }

  function clampView() {
    if (!baseMap) return;
    const r = canvas.getBoundingClientRect();
    const mw = baseMap.width * view.scale, mh = baseMap.height * view.scale;
    const slack = 60;
    if (mw <= r.width) view.x = (r.width - mw) / 2;
    else view.x = Math.max(r.width - mw - slack, Math.min(slack, view.x));
    if (mh <= r.height) view.y = (r.height - mh) / 2;
    else view.y = Math.max(r.height - mh - slack, Math.min(slack, view.y));
  }

  function screenToWorld(sx, sy) {
    return [(sx - view.x) / view.scale, (sy - view.y) / view.scale];
  }

  /* ——— render loop ——— */
  function frame(tms) {
    const t = tms / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#241708';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (baseMap) {
      ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(baseMap, 0, 0);
      if (animator && checks.anim.checked) animator.draw(ctx, t, view.scale);
      else if (world && world._surveyFlag) {
        // keep the banner visible even with animations off
        const { x, y } = world._surveyFlag;
        const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2;
        ctx.strokeStyle = '#3c2a16';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 18); ctx.stroke();
        ctx.fillStyle = '#8c2f21';
        ctx.beginPath();
        ctx.moveTo(px, py - 18); ctx.lineTo(px + 13, py - 16); ctx.lineTo(px, py - 12.5);
        ctx.closePath(); ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }

  /* ——— pointer interaction ——— */
  let dragging = false, moved = 0;
  let lastX = 0, lastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = 0;
    lastX = e.clientX; lastY = e.clientY;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      view.x += dx; view.y += dy;
      lastX = e.clientX; lastY = e.clientY;
      clampView();
      tooltip.hidden = true;
      return;
    }
    updateTooltip(e.clientX - r.left, e.clientY - r.top);
  });

  canvas.addEventListener('pointerup', (e) => {
    canvas.classList.remove('dragging');
    if (dragging && moved < 6) {
      const r = canvas.getBoundingClientRect();
      handleSurvey(e.clientX - r.left, e.clientY - r.top);
    }
    dragging = false;
  });

  canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!baseMap) return;
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const factor = Math.exp(-e.deltaY * 0.0014);
    const ns = Math.max(view.minScale, Math.min(6, view.scale * factor));
    const k = ns / view.scale;
    view.x = mx - (mx - view.x) * k;
    view.y = my - (my - view.y) * k;
    view.scale = ns;
    clampView();
  }, { passive: false });

  /* ——— tooltip ——— */
  function updateTooltip(mx, my) {
    if (!world) return;
    const [wx, wy] = screenToWorld(mx, my);
    const gx = Math.floor(wx / CELL), gy = Math.floor(wy / CELL);
    if (gx < 0 || gy < 0 || gx >= world.W || gy >= world.H) { tooltip.hidden = true; return; }
    const i = world.idx(gx, gy);
    const b = world.biome[i];
    let region;
    if (isWaterBiome(b) && b !== B.LAKE) {
      let near = null, nd = Infinity;
      for (const s of world.seaLabels) {
        const d = (s.x - gx) ** 2 + (s.y - gy) ** 2;
        if (d < nd) { nd = d; near = s; }
      }
      region = near ? near.name : 'Uncharted Waters';
    } else {
      const lm = world.landmasses.find(l => l.id === world.landmassId[i]);
      region = (lm && lm.name) ? lm.name : 'a nameless shore';
    }
    // nearby named place
    let place = null, pd = 36;
    for (const v of world.villages) {
      const d = (v.x - gx) ** 2 + (v.y - gy) ** 2;
      if (d < pd) { pd = d; place = v.name; }
    }
    for (const rl of world.relics) {
      const d = (rl.x - gx) ** 2 + (rl.y - gy) ** 2;
      if (d < pd) { pd = d; place = rl.name; }
    }
    const notes = [];
    if (place) notes.push(place);
    if (world.riverAdj[i] && !isWaterBiome(b)) notes.push('a river runs close by');
    if (world.road[i]) notes.push('a road passes here');
    tooltip.innerHTML =
      `<div class="tt-region">${escapeHtml(region)}</div>` +
      `<div class="tt-biome">${escapeHtml(BIOME_NAMES[b])}</div>` +
      (notes.length ? `<div class="tt-note">${escapeHtml(notes.join(' · '))}</div>` : '');
    tooltip.hidden = false;
    const fr = canvas.parentElement.getBoundingClientRect();
    let tx = mx + 16, ty = my + 14;
    if (tx + 250 > fr.width) tx = mx - 255;
    if (ty + 90 > fr.height) ty = my - 95;
    tooltip.style.left = tx + 'px';
    tooltip.style.top = ty + 'px';
  }

  /* ——— survey ——— */
  function handleSurvey(mx, my) {
    if (!world) return;
    const [wx, wy] = screenToWorld(mx, my);
    const gx = Math.floor(wx / CELL), gy = Math.floor(wy / CELL);
    if (gx < 0 || gy < 0 || gx >= world.W || gy >= world.H) return;
    const rep = surveySite(world, gx, gy);
    surveySection.hidden = false;
    if (!rep) {
      world._surveyFlag = null;
      surveyBody.innerHTML = `<p class="verdict">The surveyor shakes his head — none may raise a town upon the water.</p>`;
      return;
    }
    world._surveyFlag = { x: gx, y: gy };
    const lm = world.landmasses.find(l => l.id === world.landmassId[world.idx(gx, gy)]);
    const where = lm && lm.name ? `in ${lm.name}` : 'on a nameless shore';
    const stars = (n) => '<span class="stars">' + '●'.repeat(n) + '</span>' + '<span style="opacity:.3">' + '●'.repeat(3 - n) + '</span>';
    surveyBody.innerHTML =
      `<div class="site-name">Chosen ground ${escapeHtml(where)}</div>` +
      `<p class="verdict">${escapeHtml(rep.verdict)}</p>` +
      `<table>` +
      `<tr><td>Fresh water</td><td>${stars(Math.min(3, rep.scores.freshWater))}</td></tr>` +
      `<tr><td>Sea access</td><td>${stars(Math.min(3, rep.scores.seaAccess))}</td></tr>` +
      `<tr><td>Timber</td><td>${stars(rep.scores.timber)}</td></tr>` +
      `<tr><td>Stone</td><td>${stars(rep.scores.stone)}</td></tr>` +
      `<tr><td>Arable land</td><td>${stars(rep.scores.arable)}</td></tr>` +
      `<tr><td>Level ground</td><td>${stars(rep.scores.flat)}</td></tr>` +
      `</table>` +
      `<p class="verdict" style="margin-top:8px">The banner is planted. Here, one day, a town may rise.</p>`;
  }

  /* ——— UI wiring ——— */
  generateBtn.addEventListener('click', () => {
    seedInput.value = randomSeedWord();
    regenerate(true);
  });
  diceBtn.addEventListener('click', () => {
    seedInput.value = randomSeedWord();
    regenerate(true);
  });
  seedInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') regenerate(true);
  });

  let debounceTimer = null;
  for (const el of Object.values(sliders)) {
    el.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => regenerate(false), 350);
    });
  }
  checks.labels.addEventListener('change', repaintBase);
  checks.decor.addEventListener('change', repaintBase);

  window.addEventListener('resize', () => { resize(); });

  /* ——— legend ——— */
  function paintLegend() {
    document.querySelectorAll('canvas.lg').forEach((c) => {
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      const cx = c.width / 2, cy = c.height - 4;
      switch (c.dataset.glyph) {
        case 'mountain': Glyphs.mountain(g, cx, cy, 15, true, 5); break;
        case 'pine': Glyphs.pine(g, cx, cy, 14); break;
        case 'oak': Glyphs.oak(g, cx, cy, 14); break;
        case 'marsh': Glyphs.marsh(g, cx, cy - 4, 14); break;
        case 'village': Glyphs.village(g, cx, cy - 3, 14); break;
        case 'ruin': Glyphs.ruin(g, cx, cy - 3, 12); break;
        case 'shrine': Glyphs.shrine(g, cx, cy - 3, 13); break;
        case 'tower': Glyphs.tower(g, cx, cy - 2, 14); break;
      }
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /* ——— boot ——— */
  seedInput.value = randomSeedWord();
  paintLegend();
  resize();
  regenerate(true);
  requestAnimationFrame(frame);
})();
