/* World generation: fields, biomes, rivers, regions, settlements, roads. */
'use strict';

/* Biome ids */
const B = {
  DEEP: 0, OCEAN: 1, SHALLOW: 2, BEACH: 3, MARSH: 4, GRASS: 5,
  FOREST: 6, TAIGA: 7, HILLS: 8, TUNDRA: 9, MOUNTAIN: 10, SNOW: 11, LAKE: 12,
};

const BIOME_NAMES = {
  [B.DEEP]: 'the deep ocean', [B.OCEAN]: 'open sea', [B.SHALLOW]: 'shoal waters',
  [B.BEACH]: 'a sandy strand', [B.MARSH]: 'marshland', [B.GRASS]: 'meadowland',
  [B.FOREST]: 'broadleaf forest', [B.TAIGA]: 'dark pinewood', [B.HILLS]: 'rolling hills',
  [B.TUNDRA]: 'cold heathland', [B.MOUNTAIN]: 'high mountains', [B.SNOW]: 'snowbound peaks',
  [B.LAKE]: 'a still lake',
};

function isWaterBiome(b) {
  return b === B.DEEP || b === B.OCEAN || b === B.SHALLOW || b === B.LAKE;
}

const WORLD_W = 384;
const WORLD_H = 256;

function generateWorld(params) {
  const W = WORLD_W, H = WORLD_H, N = W * H;
  const rng = RNG(params.seed);
  const nElev = SimplexNoise(rng.fork('elev'));
  const nRidge = SimplexNoise(rng.fork('ridge'));
  const nMoist = SimplexNoise(rng.fork('moist'));
  const nTemp = SimplexNoise(rng.fork('temp'));
  const nWarp = SimplexNoise(rng.fork('warp'));

  const elev = new Float32Array(N);
  const moist = new Float32Array(N);
  const temp = new Float32Array(N);
  const biome = new Uint8Array(N);
  const river = new Uint8Array(N);      // flow accumulation, 0 = no river
  const riverAdj = new Uint8Array(N);
  const lake = new Uint8Array(N);
  const road = new Uint8Array(N);
  const landmassId = new Int16Array(N).fill(-1);

  const idx = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  /* ——— 1. Elevation field ——— */
  const sc = 1 / 105;               // base feature scale in cells
  // strong central falloff clumps the land into one continent; a weak falloff
  // plus break-up noise scatters it into an archipelago
  const falloff = 0.75 + 1.85 * params.landmass;
  const islandMix = 0.7 * (1 - params.landmass);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = (x - W / 2) / (H / 2);  // aspect-corrected, ~[-1.5, 1.5] x
      const ny = (y - H / 2) / (H / 2);
      const wx = 0.65 * fbm(nWarp, x * sc * 1.7 + 40.7, y * sc * 1.7 + 11.3, 3, 2, 0.5);
      const wy = 0.65 * fbm(nWarp, x * sc * 1.7 - 19.1, y * sc * 1.7 + 77.9, 3, 2, 0.5);
      let e = 0.5 + 0.5 * fbm(nElev, x * sc + wx, y * sc + wy, 5, 2.02, 0.52);
      const r = ridged(nRidge, x * sc * 1.9 + wx * 0.5, y * sc * 1.9 + wy * 0.5, 4, 2.1, 0.5);
      e = e * (0.72 + 0.1 * params.mountains) + r * (0.12 + 0.52 * params.mountains) * e;
      // radial falloff shapes a continent; island noise carves archipelagos
      const d = Math.sqrt(nx * nx * 0.62 + ny * ny) ;
      e -= Math.pow(d, 2.3) * falloff * 0.32;
      if (islandMix > 0) {
        const iso = 0.5 + 0.5 * fbm(nWarp, x * sc * 3.4 + 200, y * sc * 3.4 - 140, 3, 2, 0.5);
        e -= islandMix * Math.pow(1 - iso, 1.25) * 1.0;
      }
      // hard ocean at the map edge so the frame is always sea
      const edge = Math.max(Math.abs(nx) / 1.5, Math.abs(ny));
      e -= smoothstep(0.78, 1.02, edge) * 1.1;
      elev[idx(x, y)] = e;
    }
  }

  /* normalize to [0,1] and find sea level as an elevation quantile */
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < N; i++) { if (elev[i] < mn) mn = elev[i]; if (elev[i] > mx) mx = elev[i]; }
  const span = Math.max(1e-6, mx - mn);
  for (let i = 0; i < N; i++) elev[i] = (elev[i] - mn) / span;
  const sample = [];
  for (let i = 0; i < N; i += 5) sample.push(elev[i]);
  sample.sort((a, b) => a - b);
  const seaQ = 0.42 + 0.36 * params.seaLevel;   // fraction of world that is sea
  const seaLevel = sample[Math.min(sample.length - 1, Math.floor(seaQ * sample.length))];

  const isSea = (i) => elev[i] < seaLevel;

  /* ——— 2. Distance fields (BFS) ——— */
  const distToSea = bfsDistance(W, H, (i) => isSea(i));           // over land
  const distToLand = bfsDistance(W, H, (i) => !isSea(i));         // over sea

  /* ——— 3. Rivers ——— */
  const rivers = [];   // arrays of [x, y] grid points
  const nRivers = Math.round(2 + 26 * params.rivers);
  const rrng = rng.fork('rivers');
  const sources = [];
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const i = idx(x, y);
      if (!isSea(i) && elev[i] > seaLevel + 0.16 && distToSea[i] > 6) sources.push(i);
    }
  }
  rrng.shuffle(sources);
  const DIRS8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  let placed = 0;
  for (let s = 0; s < sources.length && placed < nRivers; s++) {
    const start = sources[s];
    let x = start % W, y = (start / W) | 0;
    if (river[start]) continue;
    // keep sources apart
    let tooClose = false;
    for (const rv of rivers) {
      const h = rv[0];
      if ((h[0] - x) * (h[0] - x) + (h[1] - y) * (h[1] - y) < 500) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const path = [[x, y]];
    const visited = new Set([start]);
    let ok = false;
    for (let step = 0; step < 2000; step++) {
      const i = idx(x, y);
      if (isSea(i) || lake[i]) { ok = true; break; }
      if (river[i] && step > 0) { ok = true; break; }   // merge into existing river
      let bx = -1, by = -1, be = Infinity;
      for (const [dx, dy] of DIRS8) {
        const qx = x + dx, qy = y + dy;
        if (!inB(qx, qy)) continue;
        const q = idx(qx, qy);
        if (visited.has(q)) continue;
        const e = elev[q] + (hash2(qx, qy) - 0.5) * 0.004;  // tiny jitter → meanders
        if (e < be) { be = e; bx = qx; by = qy; }
      }
      if (bx < 0) break;
      if (be >= elev[i] + 0.012) {
        // trapped in a pit → form a small lake and stop
        makeLake(x, y);
        ok = true;
        break;
      }
      x = bx; y = by;
      visited.add(idx(x, y));
      path.push([x, y]);
    }
    if (ok && path.length > 7) {
      for (const [px, py] of path) {
        const i = idx(px, py);
        river[i] = Math.min(250, river[i] + 1 + Math.floor(path.length / 60));
      }
      rivers.push(path);
      placed++;
    }
  }

  function makeLake(cx, cy) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > 4.5) continue;
        const qx = cx + dx, qy = cy + dy;
        if (inB(qx, qy) && !isSea(idx(qx, qy))) lake[idx(qx, qy)] = 1;
      }
    }
  }

  /* river adjacency */
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (river[i] || lake[i]) {
        for (const [dx, dy] of DIRS8) {
          if (inB(x + dx, y + dy)) riverAdj[idx(x + dx, y + dy)] = 1;
        }
        riverAdj[i] = 1;
      }
    }
  }

  /* ——— 4. Moisture & temperature ——— */
  const msc = 1 / 88;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      let m = 0.5 + 0.5 * fbm(nMoist, x * msc + 9.2, y * msc - 4.4, 4, 2.05, 0.5);
      m += (params.rainfall - 0.5) * 0.55;
      if (distToSea[i] > 0 && distToSea[i] < 9) m += (9 - distToSea[i]) * 0.014;
      if (riverAdj[i]) m += 0.13;
      moist[i] = clamp01(m);

      let t = 0.14 + 0.9 * (y / H);                       // cold north, warm south
      t += (params.warmth - 0.5) * 0.62;
      t += 0.14 * fbm(nTemp, x * msc * 1.4, y * msc * 1.4, 3, 2, 0.5);
      t -= Math.max(0, elev[i] - seaLevel) * 1.15;        // lapse with altitude
      temp[i] = clamp01(t);
    }
  }

  /* ——— 5. Biomes ——— */
  const mtnT = 0.375 - 0.195 * params.mountains;   // height above sea for peaks
  const hillT = mtnT * 0.58;
  const forestT = 0.66 - 0.30 * params.forest;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (lake[i]) { biome[i] = B.LAKE; continue; }
      if (isSea(i)) {
        const dl = distToLand[i];
        biome[i] = dl <= 2 ? B.SHALLOW : (dl <= 9 ? B.OCEAN : B.DEEP);
        continue;
      }
      const e = elev[i] - seaLevel;
      const t = temp[i], m = moist[i];
      if (e > mtnT) { biome[i] = (e > mtnT + 0.085 || t < 0.32) ? B.SNOW : B.MOUNTAIN; continue; }
      if (t < 0.13) { biome[i] = B.SNOW; continue; }
      if (distToSea[i] <= 1 && e < 0.045 && t > 0.3) { biome[i] = B.BEACH; continue; }
      if (m > 0.74 && e < 0.055 && (riverAdj[i] || distToSea[i] <= 3) && t > 0.28) { biome[i] = B.MARSH; continue; }
      if (t < 0.26) { biome[i] = B.TUNDRA; continue; }
      if (e > hillT && m < 0.72) { biome[i] = B.HILLS; continue; }
      if (m > forestT) { biome[i] = t < 0.45 ? B.TAIGA : B.FOREST; continue; }
      biome[i] = B.GRASS;
    }
  }

  /* ——— 6. Landmasses (flood fill) ——— */
  const landmasses = [];
  {
    const stack = [];
    for (let i = 0; i < N; i++) {
      if (isSea(i) || landmassId[i] >= 0) continue;
      const id = landmasses.length;
      let size = 0, sx = 0, sy = 0, best = i, bestD = -1;
      stack.push(i);
      landmassId[i] = id;
      while (stack.length) {
        const c = stack.pop();
        const cx = c % W, cy = (c / W) | 0;
        size++; sx += cx; sy += cy;
        if (distToSea[c] > bestD) { bestD = distToSea[c]; best = c; }
        if (cx > 0 && !isSea(c - 1) && landmassId[c - 1] < 0) { landmassId[c - 1] = id; stack.push(c - 1); }
        if (cx < W - 1 && !isSea(c + 1) && landmassId[c + 1] < 0) { landmassId[c + 1] = id; stack.push(c + 1); }
        if (cy > 0 && !isSea(c - W) && landmassId[c - W] < 0) { landmassId[c - W] = id; stack.push(c - W); }
        if (cy < H - 1 && !isSea(c + W) && landmassId[c + W] < 0) { landmassId[c + W] = id; stack.push(c + W); }
      }
      landmasses.push({
        id, size,
        cx: sx / size, cy: sy / size,
        labelX: best % W, labelY: (best / W) | 0,   // pole of inaccessibility
        name: null,
      });
    }
  }
  landmasses.sort((a, b) => b.size - a.size);
  const nrng = rng.fork('names');
  let realmName = Names.realm(nrng);
  landmasses.forEach((lm, k) => {
    if (k === 0 && lm.size > 900) lm.name = realmName;
    else if (lm.size > 2600) lm.name = Names.realm(nrng);
    else if (lm.size > 240) lm.name = Names.isle(nrng);
  });
  if (!landmasses.length || landmasses[0].size <= 900) realmName = Names.realm(nrng);

  /* ——— 7. Sea labels: far-from-land maxima ——— */
  const seaLabels = [];
  {
    const cand = [];
    for (let y = 8; y < H - 8; y += 2) {
      for (let x = 8; x < W - 8; x += 2) {
        const i = idx(x, y);
        if (isSea(i) && distToLand[i] > 10) cand.push([x, y, distToLand[i]]);
      }
    }
    cand.sort((a, b) => b[2] - a[2]);
    for (const [x, y] of cand) {
      if (seaLabels.length >= 2) break;
      if (seaLabels.every(s => (s.x - x) ** 2 + (s.y - y) ** 2 > 110 ** 2)) {
        seaLabels.push({ x, y, name: Names.sea(nrng) });
      }
    }
  }

  /* ——— 8. Mountain-range and forest clusters ——— */
  const ranges = clusterRegions(W, H, biome, [B.MOUNTAIN, B.SNOW], 55, 2)
    .slice(0, 3).map(c => ({ ...c, name: Names.mountains(nrng) }));
  const woods = clusterRegions(W, H, biome, [B.FOREST, B.TAIGA], 130, 2)
    .slice(0, 3).map(c => ({ ...c, name: Names.forest(nrng) }));

  /* ——— 9. Settlements ——— */
  const villages = [];
  {
    const vrng = rng.fork('villages');
    const want = Math.round(3 + 12 * params.settlements);
    const cands = [];
    for (let y = 4; y < H - 4; y++) {
      for (let x = 4; x < W - 4; x++) {
        const i = idx(x, y);
        if (isSea(i) || lake[i]) continue;
        const b = biome[i];
        if (b === B.MOUNTAIN || b === B.SNOW || b === B.MARSH || b === B.TUNDRA) continue;
        if (temp[i] < 0.2) continue;
        let score = 0;
        if (riverAdj[i]) score += 2.4;
        if (distToSea[i] >= 1 && distToSea[i] <= 2) score += 2.0;
        if (b === B.GRASS) score += 1.2;
        if (b === B.HILLS) score += 0.2;
        // timber nearby
        let wood = 0, rock = 0;
        for (const [dx, dy] of DIRS8) {
          const q = idx(x + dx, y + dy);
          const qb = biome[q];
          if (qb === B.FOREST || qb === B.TAIGA) wood = 1;
          if (qb === B.HILLS || qb === B.MOUNTAIN) rock = 1;
        }
        score += wood * 0.7 + rock * 0.4 + vrng.next() * 0.8;
        if (score > 2.1) cands.push({ x, y, score });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    for (const c of cands) {
      if (villages.length >= want) break;
      if (villages.every(v => (v.x - c.x) ** 2 + (v.y - c.y) ** 2 > 26 ** 2)) {
        villages.push({ x: c.x, y: c.y, name: Names.town(nrng), kind: 'village' });
      }
    }
  }

  /* ——— 10. Other points of interest ——— */
  const relics = [];
  {
    const prng = rng.fork('poi');
    const want = Math.round(2 + 7 * params.settlements);
    const kinds = ['ruin', 'shrine', 'circle', 'tower'];
    let guard = 0;
    while (relics.length < want && guard++ < 4000) {
      const x = prng.int(6, W - 7), y = prng.int(6, H - 7);
      const i = idx(x, y);
      if (isSea(i) || lake[i]) continue;
      const b = biome[i];
      if (b === B.SNOW || b === B.MARSH) continue;
      const kind = kinds[prng.int(0, 3)];
      if (kind === 'tower' && distToSea[i] > 4 && b !== B.HILLS) continue;
      if (kind === 'circle' && b !== B.GRASS && b !== B.TUNDRA && b !== B.HILLS) continue;
      const okV = villages.every(v => (v.x - x) ** 2 + (v.y - y) ** 2 > 18 ** 2);
      const okR = relics.every(r => (r.x - x) ** 2 + (r.y - y) ** 2 > 24 ** 2);
      if (okV && okR) relics.push({ x, y, kind, name: Names.poi(prng, kind) });
    }
  }

  /* ——— 11. Roads (MST between villages, A* over terrain) ——— */
  const roads = [];
  if (villages.length > 1) {
    const edges = mstEdges(villages);
    for (const [a, b] of edges) {
      const va = villages[a], vb = villages[b];
      if ((va.x - vb.x) ** 2 + (va.y - vb.y) ** 2 > 150 ** 2) continue;  // too far to bother
      const path = aStarPath(W, H, va, vb, (i) => {
        if (lake[i]) return -1;
        if (isSea(i)) return -1;
        const bb = biome[i];
        let c = 1;
        if (bb === B.FOREST || bb === B.TAIGA) c = 1.9;
        else if (bb === B.HILLS) c = 2.4;
        else if (bb === B.MARSH) c = 4;
        else if (bb === B.MOUNTAIN) c = 7;
        else if (bb === B.SNOW) c = 9;
        else if (bb === B.TUNDRA) c = 1.6;
        if (river[i]) c += 3.2;          // bridges are costly
        if (road[i]) c *= 0.45;          // reuse existing roads
        return c;
      });
      if (path) {
        for (const [px, py] of path) road[idx(px, py)] = 1;
        roads.push(path);
      }
    }
  }

  /* ——— 12. Sea decorations ——— */
  const seaDecor = [];
  {
    const drng = rng.fork('decor');
    const deep = [];
    for (let y = 14; y < H - 14; y += 3) {
      for (let x = 14; x < W - 14; x += 3) {
        const i = idx(x, y);
        if (isSea(i) && distToLand[i] > 7) deep.push([x, y]);
      }
    }
    drng.shuffle(deep);
    const kinds = ['serpent', 'whale', 'galleon', 'serpent', 'whale'];
    for (const [x, y] of deep) {
      if (seaDecor.length >= 4) break;
      let clear = seaDecor.every(d => (d.x - x) ** 2 + (d.y - y) ** 2 > 70 ** 2);
      if (clear && seaLabels.every(s => (s.x - x) ** 2 + (s.y - y) ** 2 > 45 ** 2)) {
        seaDecor.push({ x, y, kind: kinds[seaDecor.length % kinds.length], flip: drng.chance(0.5) });
      }
    }
  }

  /* longest river gets a name */
  let riverLabel = null;
  if (rivers.length) {
    const longest = rivers.reduce((a, b) => (b.length > a.length ? b : a));
    if (longest.length > 34) {
      const mid = longest[Math.floor(longest.length * 0.45)];
      riverLabel = { x: mid[0], y: mid[1], name: Names.river(nrng) };
    }
  }

  const title = Names.mapTitle(nrng, realmName);

  return {
    W, H, seed: params.seed, params,
    elev, moist, temp, biome, river, riverAdj, lake, road, landmassId,
    seaLevel, distToSea, distToLand,
    rivers, roads, villages, relics, landmasses, seaLabels, ranges, woods,
    seaDecor, riverLabel, title, realmName,
    idx, inB, isSea: (x, y) => elev[idx(x, y)] < seaLevel,
    epoch: Date.now(),
  };
}

/* Multi-source BFS distance to the nearest cell satisfying `isSource`. */
function bfsDistance(W, H, isSource) {
  const N = W * H;
  const dist = new Int16Array(N).fill(32767);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) {
    if (isSource(i)) { dist[i] = 0; queue[qt++] = i; }
  }
  while (qh < qt) {
    const c = queue[qh++];
    const d = dist[c] + 1;
    const cx = c % W, cy = (c / W) | 0;
    if (cx > 0 && dist[c - 1] > d) { dist[c - 1] = d; queue[qt++] = c - 1; }
    if (cx < W - 1 && dist[c + 1] > d) { dist[c + 1] = d; queue[qt++] = c + 1; }
    if (cy > 0 && dist[c - W] > d) { dist[c - W] = d; queue[qt++] = c - W; }
    if (cy < H - 1 && dist[c + W] > d) { dist[c + W] = d; queue[qt++] = c + W; }
  }
  return dist;
}

/* Flood-fill clusters of the given biomes; returns big ones sorted by size. */
function clusterRegions(W, H, biome, targets, minSize, step) {
  const N = W * H;
  const seen = new Uint8Array(N);
  const isT = new Uint8Array(256);
  for (const t of targets) isT[t] = 1;
  const out = [];
  const stack = [];
  for (let i = 0; i < N; i += step) {
    if (seen[i] || !isT[biome[i]]) continue;
    let size = 0, sx = 0, sy = 0, minX = W, maxX = 0, minY = H, maxY = 0;
    stack.push(i); seen[i] = 1;
    while (stack.length) {
      const c = stack.pop();
      const cx = c % W, cy = (c / W) | 0;
      size++; sx += cx; sy += cy;
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
      if (cx > 0 && !seen[c - 1] && isT[biome[c - 1]]) { seen[c - 1] = 1; stack.push(c - 1); }
      if (cx < W - 1 && !seen[c + 1] && isT[biome[c + 1]]) { seen[c + 1] = 1; stack.push(c + 1); }
      if (cy > 0 && !seen[c - W] && isT[biome[c - W]]) { seen[c - W] = 1; stack.push(c - W); }
      if (cy < H - 1 && !seen[c + W] && isT[biome[c + W]]) { seen[c + W] = 1; stack.push(c + W); }
    }
    if (size >= minSize) {
      out.push({ x: sx / size, y: sy / size, size, minX, maxX, minY, maxY });
    }
  }
  out.sort((a, b) => b.size - a.size);
  return out;
}

/* Prim's MST over village positions; returns index pairs. */
function mstEdges(pts) {
  const n = pts.length;
  const inTree = new Uint8Array(n);
  const best = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const edges = [];
  inTree[0] = 1;
  for (let i = 1; i < n; i++) {
    best[i] = (pts[i].x - pts[0].x) ** 2 + (pts[i].y - pts[0].y) ** 2;
    from[i] = 0;
  }
  for (let k = 1; k < n; k++) {
    let bi = -1, bd = Infinity;
    for (let i = 0; i < n; i++) if (!inTree[i] && best[i] < bd) { bd = best[i]; bi = i; }
    if (bi < 0) break;
    inTree[bi] = 1;
    edges.push([from[bi], bi]);
    for (let i = 0; i < n; i++) {
      if (inTree[i]) continue;
      const d = (pts[i].x - pts[bi].x) ** 2 + (pts[i].y - pts[bi].y) ** 2;
      if (d < best[i]) { best[i] = d; from[i] = bi; }
    }
  }
  return edges;
}

/* A* over the grid; costFn returns per-cell cost or -1 for impassable. */
function aStarPath(W, H, a, b, costFn) {
  const N = W * H;
  const g = new Float64Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const start = a.y * W + a.x, goal = b.y * W + b.x;
  // binary heap of [f, node]
  const heap = [[0, start]];
  g[start] = 0;
  const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  let iter = 0;
  while (heap.length && iter++ < 60000) {
    // pop min
    let mi = 0;
    for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[mi][0]) mi = i;
    const [, cur] = heap.splice(mi, 1)[0];
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) {
      const path = [];
      let c = cur;
      while (c >= 0) { path.push([c % W, (c / W) | 0]); c = came[c]; }
      path.reverse();
      return path;
    }
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy, w] of DIRS) {
      const qx = cx + dx, qy = cy + dy;
      if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
      const q = qy * W + qx;
      if (closed[q]) continue;
      const cc = costFn(q);
      if (cc < 0) continue;
      const ng = g[cur] + cc * w;
      if (ng < g[q]) {
        g[q] = ng;
        came[q] = cur;
        const hst = Math.hypot(qx - b.x, qy - b.y);
        heap.push([ng + hst, q]);
      }
    }
  }
  return null;
}

/* Linear-scan heap pop above is O(n); acceptable for the few roads we trace. */

/* ——— Survey a prospective town site ——— */
function surveySite(world, cx, cy) {
  const { W, H, biome, river, riverAdj, lake, distToSea, elev, seaLevel, idx } = world;
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return null;
  const center = idx(cx, cy);
  if (elev[center] < seaLevel || lake[center]) return null;

  const R = 5;
  let water = 0, timber = 0, stone = 0, arable = 0, flat = 0, total = 0, marsh = 0;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = idx(x, y);
      total++;
      const b = biome[i];
      if (river[i] || lake[i]) water++;
      if (b === B.FOREST || b === B.TAIGA) timber++;
      if (b === B.HILLS || b === B.MOUNTAIN) stone++;
      if (b === B.GRASS || b === B.BEACH) arable++;
      if (b === B.MARSH) marsh++;
      if (elev[i] >= seaLevel && elev[i] - seaLevel < 0.16) flat++;
    }
  }
  const seaAccess = distToSea[center] <= 3;
  const freshWater = riverAdj[center] || water > 0;
  const s = {
    freshWater: freshWater ? (riverAdj[center] ? 3 : 2) : 0,
    seaAccess: seaAccess ? 3 : (distToSea[center] <= 8 ? 1 : 0),
    timber: Math.min(3, Math.round(timber / 6)),
    stone: Math.min(3, Math.round(stone / 5)),
    arable: Math.min(3, Math.round((arable / total) * 5)),
    flat: Math.min(3, Math.round((flat / total) * 3.4)),
  };
  const score = s.freshWater * 1.4 + s.seaAccess + s.timber + s.stone * 0.7 + s.arable * 1.2 + s.flat - marsh * 0.08;
  let verdict;
  if (score >= 12) verdict = 'A superb seat for a great town — settlers will flock here.';
  else if (score >= 9) verdict = 'A fine site; a town here would prosper.';
  else if (score >= 6) verdict = 'A serviceable spot, though life would be modest.';
  else if (score >= 3.5) verdict = 'A hard land. Only the stubborn would settle here.';
  else verdict = 'Bleak and unforgiving — no place to raise a town.';
  return { scores: s, score, verdict, biome: biome[center] };
}

/* helpers */
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function lerp(a, b, t) { return a + (b - a) * t; }
