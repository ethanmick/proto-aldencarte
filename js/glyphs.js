/* Hand-inked map glyphs. Each draws centred-ish at (x, y) with size s. */
'use strict';

const INK = '#4a3421';
const INK_SOFT = 'rgba(74, 52, 33, 0.75)';

const Glyphs = (function () {

  function mountain(ctx, x, y, s, snow, jitterSeed) {
    const j = (k) => (hash2(jitterSeed | 0, k) - 0.5) * s * 0.25;
    const w = s, h = s * 0.92;
    const px = x + j(1) * 0.4, py = y;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#e2d3ae';
    ctx.lineWidth = Math.max(0.8, s * 0.09);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(px - w / 2, py);
    ctx.quadraticCurveTo(px - w * 0.18, py - h * 0.55, px + j(2) * 0.3, py - h);
    ctx.quadraticCurveTo(px + w * 0.22, py - h * 0.5, px + w / 2, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // shade the right flank with hatching
    ctx.strokeStyle = INK_SOFT;
    ctx.lineWidth = Math.max(0.6, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(px + j(2) * 0.3, py - h);
    ctx.lineTo(px + w * 0.14, py - h * 0.28);
    ctx.moveTo(px + w * 0.1, py - h * 0.62);
    ctx.lineTo(px + w * 0.26, py - h * 0.2);
    ctx.stroke();
    if (snow) {
      ctx.fillStyle = '#f6f1e2';
      ctx.beginPath();
      ctx.moveTo(px + j(2) * 0.3, py - h);
      ctx.lineTo(px - w * 0.13, py - h * 0.6);
      ctx.lineTo(px - w * 0.02, py - h * 0.64);
      ctx.lineTo(px + w * 0.08, py - h * 0.55);
      ctx.lineTo(px + w * 0.15, py - h * 0.62);
      ctx.closePath();
      ctx.fill();
    }
  }

  function hill(ctx, x, y, s) {
    ctx.strokeStyle = INK_SOFT;
    ctx.lineWidth = Math.max(0.7, s * 0.09);
    ctx.beginPath();
    ctx.arc(x, y, s * 0.5, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + s * 0.14, y - s * 0.3);
    ctx.lineTo(x + s * 0.3, y - s * 0.06);
    ctx.stroke();
  }

  function pine(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#5a6b3f';
    ctx.lineWidth = Math.max(0.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x - s * 0.38, y - s * 0.1);
    ctx.lineTo(x + s * 0.38, y - s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.1);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function oak(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#6d7d43';
    ctx.lineWidth = Math.max(0.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.18);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - s * 0.16, y - s * 0.4, s * 0.24, 0, Math.PI * 2);
    ctx.arc(x + s * 0.16, y - s * 0.42, s * 0.22, 0, Math.PI * 2);
    ctx.arc(x, y - s * 0.6, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function marsh(ctx, x, y, s) {
    ctx.strokeStyle = 'rgba(74, 90, 60, 0.9)';
    ctx.lineWidth = Math.max(0.6, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.4, y);
    ctx.lineTo(x + s * 0.4, y);
    ctx.moveTo(x - s * 0.15, y);
    ctx.lineTo(x - s * 0.25, y - s * 0.42);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - s * 0.5);
    ctx.moveTo(x + s * 0.15, y);
    ctx.lineTo(x + s * 0.25, y - s * 0.38);
    ctx.stroke();
  }

  function village(ctx, x, y, s) {
    // pair of little houses with red roofs
    house(ctx, x - s * 0.28, y, s * 0.68);
    house(ctx, x + s * 0.3, y + s * 0.08, s * 0.55);
  }

  function house(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.7, s * 0.1);
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.rect(x - s * 0.32, y - s * 0.42, s * 0.64, s * 0.42);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9c3f2c';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.42, y - s * 0.42);
    ctx.lineTo(x, y - s * 0.82);
    ctx.lineTo(x + s * 0.42, y - s * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function ruin(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#cfc3a2';
    ctx.lineWidth = Math.max(0.7, s * 0.09);
    // broken columns
    ctx.beginPath();
    ctx.rect(x - s * 0.4, y - s * 0.55, s * 0.2, s * 0.55);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.rect(x - s * 0.05, y - s * 0.8, s * 0.2, s * 0.8);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.rect(x + s * 0.28, y - s * 0.35, s * 0.18, s * 0.35);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y);
    ctx.lineTo(x + s * 0.55, y);
    ctx.stroke();
  }

  function shrine(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.8, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - s * 0.85);
    ctx.moveTo(x - s * 0.3, y - s * 0.6);
    ctx.lineTo(x + s * 0.3, y - s * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.28, y);
    ctx.lineTo(x + s * 0.28, y);
    ctx.stroke();
  }

  function circle(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#b9ac8c';
    ctx.lineWidth = Math.max(0.6, s * 0.08);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * s * 0.42;
      const py = y + Math.sin(a) * s * 0.3;
      ctx.beginPath();
      ctx.rect(px - s * 0.07, py - s * 0.22, s * 0.14, s * 0.22);
      ctx.fill();
      ctx.stroke();
    }
  }

  function tower(ctx, x, y, s) {
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#d8c9a6';
    ctx.lineWidth = Math.max(0.7, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.22, y);
    ctx.lineTo(x - s * 0.16, y - s * 0.75);
    ctx.lineTo(x + s * 0.16, y - s * 0.75);
    ctx.lineTo(x + s * 0.22, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // crenellations
    ctx.beginPath();
    ctx.moveTo(x - s * 0.2, y - s * 0.75);
    ctx.lineTo(x - s * 0.2, y - s * 0.9);
    ctx.lineTo(x - s * 0.07, y - s * 0.9);
    ctx.lineTo(x - s * 0.07, y - s * 0.78);
    ctx.moveTo(x + s * 0.2, y - s * 0.75);
    ctx.lineTo(x + s * 0.2, y - s * 0.9);
    ctx.lineTo(x + s * 0.07, y - s * 0.9);
    ctx.lineTo(x + s * 0.07, y - s * 0.78);
    ctx.stroke();
  }

  function galleon(ctx, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#e6d9b8';
    ctx.lineWidth = Math.max(0.7, s * 0.07);
    // hull
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, -s * 0.05);
    ctx.quadraticCurveTo(0, s * 0.38, s * 0.55, -s * 0.05);
    ctx.lineTo(s * 0.42, -s * 0.16);
    ctx.lineTo(-s * 0.48, -s * 0.16);
    ctx.closePath();
    ctx.fillStyle = '#8a6238';
    ctx.fill(); ctx.stroke();
    // masts and sails
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.16); ctx.lineTo(-s * 0.15, -s * 0.85);
    ctx.moveTo(s * 0.18, -s * 0.16); ctx.lineTo(s * 0.18, -s * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#f0e7cd';
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.82);
    ctx.quadraticCurveTo(-s * 0.52, -s * 0.55, -s * 0.15, -s * 0.3);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.18, -s * 0.68);
    ctx.quadraticCurveTo(s * 0.5, -s * 0.46, s * 0.18, -s * 0.26);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // pennant
    ctx.strokeStyle = '#8c2f21';
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.85);
    ctx.lineTo(-s * 0.32, -s * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  function serpent(ctx, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#69805e';
    ctx.lineWidth = Math.max(0.8, s * 0.07);
    // three arcs of a sea-serpent's back
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.arc(k * s * 0.42, 0, s * 0.2, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // head
    ctx.beginPath();
    ctx.moveTo(s * 0.62, -s * 0.02);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.42, s * 1.02, -s * 0.28);
    ctx.quadraticCurveTo(s * 1.1, -s * 0.18, s * 0.95, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.02, s * 0.78, s * 0.02);
    ctx.fill();
    ctx.stroke();
    // eye
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(s * 0.95, -s * 0.24, s * 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function whale(ctx, x, y, s, flip) {
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#5c6f7c';
    ctx.lineWidth = Math.max(0.8, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, 0);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.52, s * 0.25, -s * 0.32);
    ctx.quadraticCurveTo(s * 0.6, -s * 0.16, s * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // tail
    ctx.beginPath();
    ctx.moveTo(-s * 0.66, -s * 0.04);
    ctx.quadraticCurveTo(-s * 0.9, -s * 0.4, -s * 1.05, -s * 0.3);
    ctx.quadraticCurveTo(-s * 0.95, -s * 0.12, -s * 1.06, s * 0.0);
    ctx.quadraticCurveTo(-s * 0.88, s * 0.02, -s * 0.66, -s * 0.02);
    ctx.fill();
    ctx.stroke();
    // spout
    ctx.strokeStyle = 'rgba(90, 110, 125, 0.8)';
    ctx.lineWidth = Math.max(0.6, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(s * 0.3, -s * 0.36);
    ctx.quadraticCurveTo(s * 0.28, -s * 0.6, s * 0.14, -s * 0.68);
    ctx.moveTo(s * 0.3, -s * 0.36);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.6, s * 0.5, -s * 0.62);
    ctx.stroke();
    ctx.restore();
  }

  /* compass rose */
  function compass(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = INK;
    ctx.fillStyle = 'rgba(233, 220, 187, 0.55)';
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    // 8 points
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const long = k % 2 === 0;
      const len = long ? s * 0.94 : s * 0.55;
      const half = s * (long ? 0.1 : 0.07);
      const cs = Math.cos(a), sn = Math.sin(a);
      const pxl = Math.cos(a - Math.PI / 2), pyl = Math.sin(a - Math.PI / 2);
      // dark half
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(cs * len, sn * len);
      ctx.lineTo(pxl * half, pyl * half);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      // light half
      ctx.fillStyle = '#b98a2f';
      ctx.beginPath();
      ctx.moveTo(cs * len, sn * len);
      ctx.lineTo(-pxl * half, -pyl * half);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.round(s * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -s * 1.28);
    ctx.restore();
  }

  return { mountain, hill, pine, oak, marsh, village, house, ruin, shrine, circle, tower, galleon, serpent, whale, compass };
})();
