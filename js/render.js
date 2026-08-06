/* Base-map painting: an aged, hand-inked atlas plate. */
'use strict';

const CELL = 4;   // pixels per world cell on the base map

/* Watercolor wash colors per biome (multiplied over parchment). */
const BIOME_WASH = {
  [B.DEEP]:     [146, 172, 188],
  [B.OCEAN]:    [161, 186, 197],
  [B.SHALLOW]:  [180, 202, 206],
  [B.LAKE]:     [168, 194, 202],
  [B.BEACH]:    [226, 210, 165],
  [B.MARSH]:    [176, 192, 154],
  [B.GRASS]:    [199, 207, 153],
  [B.FOREST]:   [168, 186, 130],
  [B.TAIGA]:    [155, 173, 138],
  [B.HILLS]:    [204, 191, 143],
  [B.TUNDRA]:   [200, 199, 172],
  [B.MOUNTAIN]: [206, 197, 172],
  [B.SNOW]:     [235, 234, 226],
};

function renderBaseMap(world, opts) {
  const { W, H } = world;
  const PW = W * CELL, PH = H * CELL;
  const canvas = document.createElement('canvas');
  canvas.width = PW;
  canvas.height = PH;
  const ctx = canvas.getContext('2d');
  const prng = RNG(world.seed).fork('paper');

  paintParchment(ctx, PW, PH, prng);
  paintTerrainWash(ctx, world, PW, PH);
  paintRhumbLines(ctx, world, PW, PH);
  paintCoast(ctx, world);
  paintLakes(ctx, world);
  paintRivers(ctx, world);
  paintRoads(ctx, world);
  paintGlyphs(ctx, world);
  // reserve the map furniture so labels keep clear of it
  world._labelBoxes = [
    { x: 20, y: 16, w: 420, h: 100 },              // cartouche
    { x: PW - 200, y: PH - 190, w: 200, h: 190 },  // compass
    { x: 16, y: PH - 70, w: 210, h: 70 },          // scale bar
  ];
  if (opts.decor) paintSeaDecor(ctx, world);
  paintPOIs(ctx, world, opts.labels);
  if (opts.labels) paintLabels(ctx, world);
  paintGrunge(ctx, PW, PH, prng);
  paintFrameAndFurniture(ctx, world, PW, PH, opts);

  return canvas;
}

/* ——— parchment ——— */
function paintParchment(ctx, w, h, rng) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#e9dbb7');
  g.addColorStop(0.5, '#e3d3ab');
  g.addColorStop(1, '#dcc99c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // mottling
  for (let i = 0; i < 220; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    const r = 14 + rng.next() * 90;
    const dark = rng.chance(0.55);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.015 + rng.next() * 0.03;
    grad.addColorStop(0, dark ? `rgba(122, 94, 52, ${a})` : `rgba(255, 246, 220, ${a})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fibrous speckle
  ctx.fillStyle = 'rgba(110, 84, 48, 0.05)';
  for (let i = 0; i < 2600; i++) {
    ctx.fillRect(rng.next() * w, rng.next() * h, 1 + rng.next() * 1.6, 1);
  }
}

/* ——— terrain wash ——— */
function paintTerrainWash(ctx, world, PW, PH) {
  const { W, H, elev, biome, seaLevel, distToLand } = world;
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const octx = off.getContext('2d');
  const img = octx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const b = biome[i];
      let [r, g, bl] = BIOME_WASH[b];
      // hillshade, light from the north-west
      const x0 = Math.max(0, x - 1), y0 = Math.max(0, y - 1);
      const x1 = Math.min(W - 1, x + 1), y1 = Math.min(H - 1, y + 1);
      const slope = (elev[y0 * W + x0] - elev[y1 * W + x1]) * 3.2;
      let shade = 1 + Math.max(-0.24, Math.min(0.24, slope));
      if (elev[i] < seaLevel) {
        // deepen open water gently
        const dl = Math.min(16, distToLand[i]);
        shade = 1.03 - dl * 0.008;
      }
      const j = (hash2(x, y) - 0.5) * 14;   // paper-grain jitter
      d[i * 4] = Math.max(0, Math.min(255, r * shade + j));
      d[i * 4 + 1] = Math.max(0, Math.min(255, g * shade + j));
      d[i * 4 + 2] = Math.max(0, Math.min(255, bl * shade + j));
      d[i * 4 + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.86;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, PW, PH);
  ctx.restore();
}

/* ——— marching squares over a scalar field ——— */
function marchingSquares(W, H, valueAt) {
  const segs = [];
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const v0 = valueAt(x, y), v1 = valueAt(x + 1, y);
      const v2 = valueAt(x + 1, y + 1), v3 = valueAt(x, y + 1);
      let c = 0;
      if (v0 >= 0) c |= 1;
      if (v1 >= 0) c |= 2;
      if (v2 >= 0) c |= 4;
      if (v3 >= 0) c |= 8;
      if (c === 0 || c === 15) continue;
      const top = [x + lerpT(v0, v1), y];
      const right = [x + 1, y + lerpT(v1, v2)];
      const bottom = [x + lerpT(v3, v2), y + 1];
      const left = [x, y + lerpT(v0, v3)];
      switch (c) {
        case 1: segs.push([left, top]); break;
        case 2: segs.push([top, right]); break;
        case 3: segs.push([left, right]); break;
        case 4: segs.push([right, bottom]); break;
        case 5: segs.push([left, bottom]); segs.push([top, right]); break;
        case 6: segs.push([top, bottom]); break;
        case 7: segs.push([left, bottom]); break;
        case 8: segs.push([bottom, left]); break;
        case 9: segs.push([bottom, top]); break;
        case 10: segs.push([top, left]); segs.push([bottom, right]); break;
        case 11: segs.push([bottom, right]); break;
        case 12: segs.push([right, left]); break;
        case 13: segs.push([right, top]); break;
        case 14: segs.push([top, left]); break;
      }
    }
  }
  return chainSegments(segs);
}

function lerpT(a, b) {
  const den = a - b;
  if (Math.abs(den) < 1e-9) return 0.5;
  return Math.max(0.02, Math.min(0.98, a / den));
}

function chainSegments(segs) {
  const key = (p) => `${Math.round(p[0] * 32)},${Math.round(p[1] * 32)}`;
  const adj = new Map();
  segs.forEach((s, i) => {
    for (const p of [s[0], s[1]]) {
      const k = key(p);
      if (!adj.has(k)) adj.set(k, []);
      adj.get(k).push(i);
    }
  });
  const used = new Uint8Array(segs.length);
  const paths = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    let path = [segs[i][0], segs[i][1]];
    // extend forward
    let guard = 0;
    while (guard++ < segs.length) {
      const endK = key(path[path.length - 1]);
      const cand = (adj.get(endK) || []).find(j => !used[j]);
      if (cand === undefined) break;
      used[cand] = 1;
      const s = segs[cand];
      path.push(key(s[0]) === endK ? s[1] : s[0]);
    }
    // extend backward
    guard = 0;
    while (guard++ < segs.length) {
      const startK = key(path[0]);
      const cand = (adj.get(startK) || []).find(j => !used[j]);
      if (cand === undefined) break;
      used[cand] = 1;
      const s = segs[cand];
      path.unshift(key(s[0]) === startK ? s[1] : s[0]);
    }
    if (path.length > 3) paths.push(path);
  }
  return paths;
}

function chaikin(points, closed) {
  const out = [];
  const n = points.length;
  const last = closed ? n : n - 1;
  if (!closed) out.push(points[0]);
  for (let i = 0; i < last; i++) {
    const p = points[i], q = points[(i + 1) % n];
    out.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]);
    out.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

function strokePath(ctx, pts, scale) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * scale, pts[i][1] * scale);
}

/* ——— coast: antique water-rings plus a firm ink line ——— */
function paintCoast(ctx, world) {
  const { W, H, elev, seaLevel } = world;
  const paths = marchingSquares(W, H, (x, y) => elev[y * W + x] - seaLevel)
    .map(p => chaikin(p, isClosed(p)));
  world._coastPaths = paths;   // reused by the animator for shore waves

  // build a land mask to clip the rings to the sea side
  const mask = document.createElement('canvas');
  mask.width = W; mask.height = H;
  const mctx = mask.getContext('2d');
  const img = mctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    img.data[i * 4 + 3] = elev[i] >= seaLevel ? 255 : 0;
  }
  mctx.putImageData(img, 0, 0);

  const rings = document.createElement('canvas');
  rings.width = W * CELL; rings.height = H * CELL;
  const rctx = rings.getContext('2d');
  rctx.lineJoin = 'round';
  rctx.lineCap = 'round';
  const bands = [[3.5, 0.20], [7.5, 0.12], [12, 0.07], [17, 0.045]];
  for (const [w, a] of bands) {
    rctx.strokeStyle = `rgba(74, 104, 122, ${a})`;
    rctx.lineWidth = w;
    for (const p of paths) { strokePath(rctx, p, CELL); rctx.stroke(); }
  }
  // erase over land
  rctx.globalCompositeOperation = 'destination-out';
  rctx.imageSmoothingEnabled = false;
  rctx.drawImage(mask, 0, 0, rings.width, rings.height);
  ctx.drawImage(rings, 0, 0);

  // the ink coastline itself
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.9)';
  ctx.lineWidth = 1.6;
  for (const p of paths) { strokePath(ctx, p, CELL); ctx.stroke(); }
  ctx.restore();
}

function isClosed(p) {
  const a = p[0], b = p[p.length - 1];
  return Math.abs(a[0] - b[0]) < 0.1 && Math.abs(a[1] - b[1]) < 0.1;
}

function paintLakes(ctx, world) {
  const { W, H, lake } = world;
  const paths = marchingSquares(W, H, (x, y) => lake[y * W + x] - 0.5)
    .map(p => chaikin(chaikin(p, true), true));
  ctx.save();
  ctx.fillStyle = 'rgba(150, 180, 192, 0.85)';
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.8)';
  ctx.lineWidth = 1.2;
  for (const p of paths) {
    strokePath(ctx, p, CELL);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/* ——— rivers ——— */
function paintRivers(ctx, world) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of world.rivers) {
    let pts = path.map(([x, y]) => [x + 0.5 + (hash2(x, y) - 0.5) * 0.7, y + 0.5 + (hash2(y, x) - 0.5) * 0.7]);
    pts = chaikin(chaikin(pts, false), false);
    const n = pts.length;
    // draw in thirds with growing width (rivers widen downstream)
    const widths = [0.9, 1.4, 2.0];
    for (let t = 0; t < 3; t++) {
      const from = Math.floor((t * n) / 3);
      const to = Math.min(n - 1, Math.floor(((t + 1) * n) / 3) + 1);
      ctx.strokeStyle = 'rgba(70, 104, 126, 0.9)';
      ctx.lineWidth = widths[t] * (path.length > 90 ? 1.25 : 1);
      ctx.beginPath();
      ctx.moveTo(pts[from][0] * CELL, pts[from][1] * CELL);
      for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i][0] * CELL, pts[i][1] * CELL);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ——— faint rhumb lines radiating from the compass ——— */
function paintRhumbLines(ctx, world, PW, PH) {
  const cx = PW - 118, cy = PH - 110;   // matches compass placement
  ctx.save();
  ctx.strokeStyle = 'rgba(80, 60, 35, 0.05)';
  ctx.lineWidth = 1;
  const R = Math.hypot(PW, PH);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.stroke();
  }
  ctx.restore();
}

/* ——— roads ——— */
function paintRoads(ctx, world) {
  ctx.save();
  ctx.strokeStyle = 'rgba(122, 88, 52, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5, 4]);
  ctx.lineJoin = 'round';
  for (const path of world.roads) {
    let pts = path.map(([x, y]) => [x + 0.5, y + 0.5]);
    pts = chaikin(pts, false);
    strokePath(ctx, pts, CELL);
    ctx.stroke();
  }
  ctx.restore();
}

/* ——— terrain glyphs, painter's order top→bottom ——— */
function paintGlyphs(ctx, world) {
  const { W, H, biome, river, road } = world;
  const forestP = 0.30 + 0.38 * world.params.forest;
  ctx.save();
  for (let y = 1; y < H - 1; y += 2) {
    for (let x = 1; x < W - 1; x += 2) {
      const i = y * W + x;
      if (river[i] || road[i]) continue;
      const b = biome[i];
      const h = hash2(x * 3 + 11, y * 3 + 7);
      const jx = (hash2(x + 91, y) - 0.5) * CELL * 1.7;
      const jy = (hash2(x, y + 57) - 0.5) * CELL * 1.7;
      const px = x * CELL + CELL / 2 + jx;
      const py = y * CELL + CELL / 2 + jy;
      switch (b) {
        case B.MOUNTAIN:
          if (h < 0.82) Glyphs.mountain(ctx, px, py + 4, 11 + h * 5, false, x * 7 + y);
          break;
        case B.SNOW:
          if (h < 0.85) Glyphs.mountain(ctx, px, py + 4, 12 + h * 6, true, x * 7 + y);
          break;
        case B.HILLS:
          if (h < 0.4) Glyphs.hill(ctx, px, py, 7.5);
          break;
        case B.FOREST:
          if (h < forestP) Glyphs.oak(ctx, px, py + 3, 8.5 + h * 3);
          break;
        case B.TAIGA:
          if (h < forestP * 1.05) Glyphs.pine(ctx, px, py + 3, 8.5 + h * 3);
          break;
        case B.MARSH:
          if (h < 0.45) Glyphs.marsh(ctx, px, py, 7);
          break;
        case B.TUNDRA:
          if (h < 0.08) Glyphs.hill(ctx, px, py, 5.5);
          break;
        case B.GRASS:
          if (h < 0.045) Glyphs.oak(ctx, px, py + 3, 7);   // lone field trees
          else if (h > 0.985) { // small grass strokes
            ctx.strokeStyle = 'rgba(110, 118, 62, 0.5)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(px - 2, py); ctx.lineTo(px - 1, py - 2.5);
            ctx.moveTo(px + 1, py); ctx.lineTo(px + 2, py - 2.2);
            ctx.stroke();
          }
          break;
      }
    }
  }
  ctx.restore();
}

/* ——— sea decorations ——— */
function paintSeaDecor(ctx, world) {
  for (const d of world.seaDecor) {
    const px = d.x * CELL, py = d.y * CELL;
    ctx.save();
    ctx.globalAlpha = 0.9;
    if (d.kind === 'serpent') Glyphs.serpent(ctx, px, py, 16, d.flip);
    else if (d.kind === 'whale') Glyphs.whale(ctx, px, py, 14, d.flip);
    else Glyphs.galleon(ctx, px, py, 15, d.flip);
    ctx.restore();
  }
}

/* ——— settlements & relics ——— */
function paintPOIs(ctx, world, withLabels) {
  const boxes = world._labelBoxes;
  for (const v of world.villages) {
    const px = v.x * CELL, py = v.y * CELL;
    Glyphs.village(ctx, px, py, 12);
    if (withLabels) {
      drawLabel(ctx, boxes, v.name, px, py + 12, {
        size: 11, style: 'smallcaps', color: 'rgba(52, 36, 20, 0.95)', halo: true, priority: true,
      });
    }
  }
  for (const r of world.relics) {
    const px = r.x * CELL, py = r.y * CELL;
    if (r.kind === 'ruin') Glyphs.ruin(ctx, px, py, 10);
    else if (r.kind === 'shrine') Glyphs.shrine(ctx, px, py, 10);
    else if (r.kind === 'circle') Glyphs.circle(ctx, px, py, 10);
    else Glyphs.tower(ctx, px, py, 11);
    if (withLabels) {
      drawLabel(ctx, boxes, r.name, px, py + 11, {
        size: 9.5, style: 'italic', color: 'rgba(74, 52, 33, 0.8)', halo: true,
      });
    }
  }
}

/* ——— region labels ——— */
function paintLabels(ctx, world) {
  const boxes = world._labelBoxes;
  for (const lm of world.landmasses) {
    if (!lm.name) continue;
    const size = Math.max(17, Math.min(34, Math.sqrt(lm.size) * 0.42));
    drawLabel(ctx, boxes, lm.name.toUpperCase(), lm.labelX * CELL, lm.labelY * CELL, {
      size, style: 'spread', color: 'rgba(66, 46, 26, 0.62)', halo: true, priority: true,
    });
  }
  for (const s of world.seaLabels) {
    drawLabel(ctx, boxes, s.name, s.x * CELL, s.y * CELL, {
      size: 15, style: 'italic', color: 'rgba(58, 82, 100, 0.75)', halo: false, spread: true,
    });
  }
  for (const r of world.ranges) {
    drawLabel(ctx, boxes, r.name, r.x * CELL, (r.minY - 2) * CELL, {
      size: 12.5, style: 'italic', color: 'rgba(74, 52, 33, 0.85)', halo: true,
    });
  }
  for (const wd of world.woods) {
    drawLabel(ctx, boxes, wd.name, wd.x * CELL, wd.y * CELL, {
      size: 12, style: 'italic', color: 'rgba(58, 74, 38, 0.9)', halo: true,
    });
  }
  if (world.riverLabel) {
    drawLabel(ctx, boxes, world.riverLabel.name, world.riverLabel.x * CELL, world.riverLabel.y * CELL - 6, {
      size: 10.5, style: 'italic', color: 'rgba(58, 88, 110, 0.9)', halo: true,
    });
  }
}

function drawLabel(ctx, boxes, text, x, y, o) {
  ctx.save();
  let font;
  if (o.style === 'spread') font = `600 ${o.size}px Georgia, serif`;
  else if (o.style === 'italic') font = `italic ${o.size}px Georgia, serif`;
  else font = `${o.size}px Georgia, serif`;
  ctx.font = font;
  if (o.style === 'spread' || o.spread) {
    try { ctx.letterSpacing = Math.round(o.size * 0.3) + 'px'; } catch (e) { /* older browsers */ }
  }
  if (o.style === 'smallcaps') {
    ctx.font = `600 ${o.size}px Georgia, serif`;
    try { ctx.fontVariantCaps = 'small-caps'; } catch (e) { /* ignore */ }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const m = ctx.measureText(text);
  const w = m.width + 8, h = o.size * 1.35;
  // nudge label inside the frame
  x = Math.max(w / 2 + 14, Math.min(ctx.canvas.width - w / 2 - 14, x));
  y = Math.max(h / 2 + 30, Math.min(ctx.canvas.height - h / 2 - 14, y));
  const box = { x: x - w / 2, y: y - h / 2, w, h };
  const collides = boxes.some(b =>
    box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y);
  if (collides && !o.priority) { ctx.restore(); return; }
  boxes.push(box);
  if (o.halo) {
    ctx.strokeStyle = 'rgba(233, 219, 183, 0.75)';
    ctx.lineWidth = Math.max(2.5, o.size * 0.22);
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = o.color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/* ——— grunge & vignette ——— */
function paintGrunge(ctx, w, h, rng) {
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    const r = 6 + rng.next() * 26;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(96, 70, 38, ${0.02 + rng.next() * 0.035})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(76, 54, 26, 0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

/* ——— frame, cartouche, compass, scale ——— */
function paintFrameAndFurniture(ctx, world, w, h, opts) {
  // double-rule frame
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.lineWidth = 1;
  ctx.strokeRect(13, 13, w - 26, h - 26);
  // corner flourishes
  ctx.save();
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.75)';
  ctx.lineWidth = 1.4;
  for (const [cx, cy, sx, sy] of [[13, 13, 1, 1], [w - 13, 13, -1, 1], [13, h - 13, 1, -1], [w - 13, h - 13, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * 3, cy + sy * 22);
    ctx.quadraticCurveTo(cx + sx * 8, cy + sy * 8, cx + sx * 22, cy + sy * 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + sx * 13, cy + sy * 13, 2.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (opts.decor) Glyphs.compass(ctx, w - 118, h - 110, 44);

  // cartouche
  const title = world.title;
  ctx.save();
  ctx.font = '600 21px Georgia, serif';
  try { ctx.letterSpacing = '2px'; } catch (e) { /* ignore */ }
  const tw = Math.max(230, ctx.measureText(title).width + 56);
  const cx = 34, cy = 30, ch = 74;
  ctx.fillStyle = 'rgba(238, 226, 194, 0.92)';
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.95)';
  ctx.lineWidth = 2.2;
  roundRect(ctx, cx, cy, tw, ch, 5);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.9;
  roundRect(ctx, cx + 5, cy + 5, tw - 10, ch - 10, 4);
  ctx.stroke();
  // little diamond finials
  ctx.fillStyle = 'rgba(62, 44, 26, 0.9)';
  for (const fx of [cx + tw / 2]) {
    ctx.beginPath();
    ctx.moveTo(fx, cy - 5); ctx.lineTo(fx + 5, cy); ctx.lineTo(fx, cy + 5); ctx.lineTo(fx - 5, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#3c2a16';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, cx + tw / 2, cy + 30);
  ctx.font = 'italic 11.5px Georgia, serif';
  try { ctx.letterSpacing = '1px'; } catch (e) { /* ignore */ }
  ctx.fillStyle = 'rgba(74, 52, 33, 0.8)';
  ctx.fillText('being a true chart of these lands  ·  seed “' + world.seed + '”', cx + tw / 2, cy + 54);
  ctx.restore();

  // scale bar
  ctx.save();
  const sx = 36, sy = h - 40, sw = 150;
  ctx.strokeStyle = 'rgba(62, 44, 26, 0.9)';
  ctx.fillStyle = 'rgba(62, 44, 26, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(sx, sy, sw, 7);
  for (let k = 0; k < 5; k++) {
    if (k % 2 === 0) ctx.fillRect(sx + (k * sw) / 5, sy, sw / 5, 7);
  }
  ctx.font = 'italic 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ten leagues', sx + sw / 2, sy - 8);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
