/* The living world: shore-break, ships under sail, gulls, hearth smoke,
   drifting cloud shadows, and the founding banner. Drawn every frame in
   base-map pixel space (caller applies the view transform). */
'use strict';

function createAnimator(world) {
  const { W, H, biome } = world;
  const PW = W * CELL, PH = H * CELL;
  const rng = RNG(world.seed).fork('anim');

  /* — shore-break points: sampled shallow-water cells — */
  const waves = [];
  {
    const shallow = [];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (biome[y * W + x] === B.SHALLOW) shallow.push([x, y]);
      }
    }
    rng.shuffle(shallow);
    for (let i = 0; i < Math.min(320, shallow.length); i++) {
      const [x, y] = shallow[i];
      waves.push({
        x: x * CELL + CELL / 2, y: y * CELL + CELL / 2,
        phase: rng.next() * Math.PI * 2,
        speed: 0.5 + rng.next() * 0.7,
        r: 2 + rng.next() * 2.5,
      });
    }
  }

  /* — lake glints — */
  const glints = [];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (biome[y * W + x] === B.LAKE && rng.chance(0.25)) {
        glints.push({ x: x * CELL + 2, y: y * CELL + 2, phase: rng.next() * 6.28 });
      }
    }
  }

  /* — ships — */
  const isSailable = (gx, gy) => {
    if (gx < 3 || gy < 3 || gx >= W - 3 || gy >= H - 3) return false;
    const b = biome[(gy | 0) * W + (gx | 0)];
    return b === B.DEEP || b === B.OCEAN;
  };
  const ships = [];
  {
    const spots = [];
    for (let y = 8; y < H - 8; y += 4) {
      for (let x = 8; x < W - 8; x += 4) {
        if (biome[y * W + x] === B.DEEP) spots.push([x, y]);
      }
    }
    rng.shuffle(spots);
    const n = Math.min(3, Math.floor(spots.length / 90));
    for (let i = 0; i < n; i++) {
      const [x, y] = spots[i * 37 % spots.length];
      ships.push({
        x, y,
        heading: rng.next() * Math.PI * 2,
        speed: 1.5 + rng.next() * 0.9,       // cells per second
        phase: rng.next() * 6.28,
        wake: [],
        wakeT: 0,
      });
    }
  }

  /* — bird flocks — */
  const flocks = [];
  let nextFlock = 2 + rng.next() * 6;

  /* — hearth smoke — */
  const smoke = [];
  const emitters = world.villages.map(v => ({
    x: v.x * CELL, y: v.y * CELL - 8, t: rng.next(),
  }));

  /* — cloud shadows — */
  const cloudSprite = makeCloudSprite();
  const clouds = [];
  const windA = rng.next() * Math.PI * 2;
  const wind = [Math.cos(windA) * 9, Math.sin(windA) * 4.5];  // px/s
  for (let i = 0; i < 4; i++) {
    clouds.push({
      x: rng.next() * PW, y: rng.next() * PH,
      s: 0.9 + rng.next() * 1.6,
      drift: 0.75 + rng.next() * 0.5,
    });
  }

  function makeCloudSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 320;
    const g = c.getContext('2d');
    for (const [ox, oy, r] of [[160, 160, 130], [105, 140, 85], [215, 175, 90], [150, 205, 75]]) {
      const grad = g.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, 'rgba(40, 32, 18, 0.55)');
      grad.addColorStop(0.7, 'rgba(40, 32, 18, 0.18)');
      grad.addColorStop(1, 'rgba(40, 32, 18, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 320, 320);
    }
    return c;
  }

  let last = 0;

  function draw(ctx, t, viewScale) {
    const dt = Math.min(0.1, last ? t - last : 0.016);
    last = t;

    /* cloud shadows (beneath everything else we draw) */
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.16;
    for (const c of clouds) {
      c.x += wind[0] * c.drift * dt;
      c.y += wind[1] * c.drift * dt;
      const m = 360 * c.s;
      if (c.x > PW + m) c.x -= PW + m * 2;
      if (c.x < -m * 2) c.x += PW + m * 2;
      if (c.y > PH + m) c.y -= PH + m * 2;
      if (c.y < -m * 2) c.y += PH + m * 2;
      ctx.drawImage(cloudSprite, c.x - m / 2, c.y - m / 2, m, m);
    }
    ctx.restore();

    /* shore-break */
    ctx.save();
    ctx.lineCap = 'round';
    for (const wv of waves) {
      const a = Math.sin(t * wv.speed + wv.phase);
      if (a <= 0) continue;
      ctx.strokeStyle = `rgba(240, 244, 240, ${a * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(wv.x, wv.y, wv.r, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    /* lake glints */
    for (const gl of glints) {
      const a = Math.sin(t * 0.9 + gl.phase);
      if (a <= 0.55) continue;
      ctx.strokeStyle = `rgba(245, 248, 245, ${(a - 0.55) * 0.9})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(gl.x - 1.6, gl.y);
      ctx.lineTo(gl.x + 1.6, gl.y);
      ctx.stroke();
    }
    ctx.restore();

    /* ships */
    for (const s of ships) {
      // steer: probe ahead, bear away from land
      const probe = 7;
      const ax = s.x + Math.cos(s.heading) * probe;
      const ay = s.y + Math.sin(s.heading) * probe;
      if (!isSailable(ax, ay)) {
        const left = isSailable(s.x + Math.cos(s.heading - 0.5) * probe, s.y + Math.sin(s.heading - 0.5) * probe);
        s.heading += (left ? -1 : 1) * 1.15 * dt * 2;
      } else {
        s.heading += Math.sin(t * 0.13 + s.phase) * 0.05 * dt;  // lazy meander
      }
      const nx = s.x + Math.cos(s.heading) * s.speed * dt;
      const ny = s.y + Math.sin(s.heading) * s.speed * dt;
      if (isSailable(nx, ny)) { s.x = nx; s.y = ny; }
      else s.heading += 1.7 * dt;

      s.wakeT += dt;
      if (s.wakeT > 0.35) {
        s.wakeT = 0;
        s.wake.push({ x: s.x * CELL, y: s.y * CELL, age: 0 });
        if (s.wake.length > 12) s.wake.shift();
      }
      ctx.save();
      for (const wk of s.wake) {
        wk.age += dt;
        const a = Math.max(0, 0.3 - wk.age * 0.055);
        if (a <= 0) continue;
        ctx.strokeStyle = `rgba(235, 240, 238, ${a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(wk.x, wk.y, 1.5 + wk.age * 1.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.translate(s.x * CELL, s.y * CELL);
      ctx.rotate(Math.sin(t * 1.4 + s.phase) * 0.055);
      const flip = Math.cos(s.heading) < 0;
      Glyphs.galleon(ctx, 0, Math.sin(t * 1.8 + s.phase) * 0.8, 9, flip);
      ctx.restore();
    }

    /* birds */
    nextFlock -= dt;
    if (nextFlock <= 0 && flocks.length < 3) {
      nextFlock = 9 + rng.next() * 12;
      const fromLeft = rng.chance(0.5);
      flocks.push({
        x: fromLeft ? -30 : PW + 30,
        y: PH * (0.15 + rng.next() * 0.6),
        vx: (fromLeft ? 1 : -1) * (16 + rng.next() * 10),
        vy: (rng.next() - 0.5) * 7,
        n: 3 + (rng.next() * 4 | 0),
        phase: rng.next() * 6.28,
      });
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 42, 26, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    for (let fi = flocks.length - 1; fi >= 0; fi--) {
      const f = flocks[fi];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < -60 || f.x > PW + 60) { flocks.splice(fi, 1); continue; }
      for (let b = 0; b < f.n; b++) {
        const off = b - (f.n - 1) / 2;
        const bx = f.x - Math.sign(f.vx) * Math.abs(off) * 7;
        const by = f.y + off * 4.5 + Math.sin(t * 2 + b) * 1.2;
        const flap = Math.abs(Math.sin(t * 7 + f.phase + b * 0.9)) * 2.4;
        ctx.beginPath();
        ctx.moveTo(bx - 2.6, by - flap * 0.6);
        ctx.quadraticCurveTo(bx, by + 1.2 - flap, bx, by);
        ctx.quadraticCurveTo(bx, by + 1.2 - flap, bx + 2.6, by - flap * 0.6);
        ctx.stroke();
      }
    }
    ctx.restore();

    /* hearth smoke */
    for (const em of emitters) {
      em.t -= dt;
      if (em.t <= 0 && smoke.length < 220) {
        em.t = 0.55 + rng.next() * 0.7;
        smoke.push({
          x: em.x + (rng.next() - 0.5) * 3, y: em.y,
          vx: 1.5 + rng.next() * 2, vy: -(4.5 + rng.next() * 2.5),
          age: 0, life: 3.4 + rng.next() * 1.6,
        });
      }
    }
    ctx.save();
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age >= p.life) { smoke.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(t * 1.3 + p.y * 0.1) * 1.1) * dt;
      p.y += p.vy * dt;
      p.vy *= 1 - 0.25 * dt;
      const k = p.age / p.life;
      ctx.fillStyle = `rgba(150, 140, 128, ${(1 - k) * 0.34})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.2 + k * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* founding banner on a surveyed site */
    if (world._surveyFlag) {
      const { x, y } = world._surveyFlag;
      const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2;
      ctx.save();
      ctx.strokeStyle = '#3c2a16';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 18);
      ctx.stroke();
      ctx.fillStyle = '#8c2f21';
      ctx.beginPath();
      ctx.moveTo(px, py - 18);
      const w1 = Math.sin(t * 6) * 1.6, w2 = Math.sin(t * 6 + 1.2) * 2.2;
      ctx.quadraticCurveTo(px + 6, py - 19 + w1, px + 13, py - 17 + w2);
      ctx.lineTo(px + 10, py - 13.5 + w2 * 0.7);
      ctx.quadraticCurveTo(px + 6, py - 14.5 + w1 * 0.7, px, py - 12.5);
      ctx.closePath();
      ctx.fill();
      // soft ground ring
      ctx.strokeStyle = `rgba(140, 47, 33, ${0.35 + Math.sin(t * 2.4) * 0.18})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(px, py + 1, 9 + Math.sin(t * 2.4) * 1.5, 5 + Math.sin(t * 2.4) * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  return { draw };
}
