/* Seeded random number generation (xmur3 hash + mulberry32). */
'use strict';

function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function RNG(seedStr) {
  const seedFn = hashSeed(String(seedStr));
  let a = seedFn();
  const next = function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(min, max) { return min + next() * (max - min); },
    int(min, max) { return Math.floor(min + next() * (max - min + 1)); },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    chance(p) { return next() < p; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
    fork(label) { return RNG(String(seedStr) + '::' + label); },
  };
}

/* Cheap deterministic 2D hash → [0,1), for per-cell jitter without RNG state. */
function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function randomSeedWord() {
  const a = ['amber','raven','thorn','elder','frost','ember','willow','stone','gale','moor',
    'briar','hollow','fen','ash','wolf','heron','oak','mist','iron','sable',
    'cinder','harrow','dun','vale','tarn','ling','wyrm','holt','grim','lark'];
  const b = ['deep','crown','march','ford','mere','fall','reach','wold','shade','spire',
    'gate','watch', 'run','rest','barrow','cliff','strand','beck','tor','garth'];
  const r = Math.random;
  return a[(r() * a.length) | 0] + b[(r() * b.length) | 0] + '-' + ((r() * 900 + 100) | 0);
}
