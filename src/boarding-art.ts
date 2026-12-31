import { IsoModel } from './iso-model';
import { drawPortrait } from './person-art';
import type { Settler } from './settlers';

export function fighterFrames(person?: Settler, captain = false) {
  return Array.from({ length: 9 }, (_, i) => {
    const canvas = document.createElement('canvas');
    const step = i ? (Math.PI * (i - 1)) / 4 : 0;
    if (person) drawPortrait(canvas, person, 0, i ? step : undefined);
    else {
      canvas.width = 128;
      canvas.height = 144;
      const m = new IsoModel(2);
      const dark = 0x323441,
        red = captain ? 0x543465 : 0xba392b,
        skin = 0xf5c751;
      for (const s of [-1, 1]) {
        const stride = s * Math.sin(step) * 10,
          lift = Math.max(0, s * Math.sin(step)) * 5;
        m.rod([0, s * 7, 33], [stride, s * 7, 6 + lift], 9, 10, dark);
        m.block([stride + 2, s * 7, 5 + lift], [14, 11, 8], 0x51332e);
        m.rod([1, s * 14, 55], [9, s * 19, 37], 10, 10, red);
        m.ellipsoid([9, s * 19, 36], [11, 11, 11], skin);
      }
      m.block([0, 0, 45], [20, 28, 30], red, 0.5);
      m.block([0, 0, 34], [22, 30, 6], dark);
      for (const z of [40, 48, 56]) m.block([10, 0, z], [2, 15, 4], 0xffe6c6);
      m.ellipsoid([1, 0, 73], [31, 33, 34], skin);
      m.block([13, 5, 74], [6, 12, 10], dark);
      m.ellipsoid([15, -5, 74], [4, 4, 5], dark);
      m.block([15, 0, 65], [4, 12, 3], 0x693629);
      m.ellipsoid([0, 0, 85], [36, 38, 19], red);
      m.block([-15, 0, 81], [12, 39, 7], red);
      if (captain) {
        m.block([0, 0, 86], [37, 53, 7], 0xe9b057);
        m.block([0, 0, 95], [30, 40, 17], dark);
        m.block([16, 0, 94], [4, 9, 10], 0xffedb5);
      }
      m.draw(canvas.getContext('2d')!, { width: 128, ground: 123 });
    }
    return canvas;
  });
}
export function drawShip(ctx: CanvasRenderingContext2D, pirate = false) {
  ctx.save();
  if (pirate) {
    ctx.translate(1000, 0);
    ctx.scale(-1, 1);
  }
  ctx.beginPath();
  ctx.moveTo(42, 500);
  ctx.lineTo(42, 195);
  ctx.quadraticCurveTo(45, 99, 198, 16);
  ctx.quadraticCurveTo(345, 99, 356, 195);
  ctx.lineTo(356, 500);
  ctx.quadraticCurveTo(198, 549, 42, 500);
  ctx.closePath();
  ctx.lineJoin = 'round';
  for (const [w, color] of [
    [40, '#91dce177'],
    [26, '#482e27'],
    [15, '#895739'],
    [6, '#edb573'],
  ] as const) {
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.clip();
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = pirate ? (i % 2 ? '#976041' : '#a76743') : i % 2 ? '#dfab67' : '#e6b778';
    ctx.fillRect(i * 18, 0, 18, 560);
    ctx.fillStyle = '#65372344';
    for (let j = 0; j < 5; j++) ctx.fillRect(i * 18, ((i * 51) % 140) + j * 140, 18, 2);
  }
  ctx.restore();
  const x = pirate ? 800 : 200;
  ctx.fillStyle = '#533d32';
  ctx.fillRect(x - 4, 9, 8, 90);
  ctx.fillStyle = pirate ? '#222b35' : '#2e7970';
  ctx.fillRect(x + 4, 10, 68, 46);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#fff4c4';
  ctx.fillText(pirate ? '☠' : '★', x + 21, 46);
}
export function deck() {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 550;
  const ctx = canvas.getContext('2d')!;
  drawShip(ctx);
  drawShip(ctx, true);
  for (let lane = 0; lane < 3; lane++) {
    const y = 170 + lane * 145;
    ctx.fillStyle = '#422f25';
    ctx.fillRect(333, y - 32, 334, 72);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#bf854b' : '#d99f5a';
      ctx.fillRect(333 + i * 24, y - 36, 22, 68);
      ctx.fillStyle = '#6b4935';
      for (const offset of [-26, 21]) ctx.fillRect(342 + i * 24, y + offset, 4, 4);
    }
    ctx.fillStyle = '#442e23';
    ctx.fillRect(67, y - 23, 44, 37);
    ctx.fillStyle = '#ecc365';
    ctx.fillRect(67, y - 14, 44, 6);
    ctx.fillRect(83, y - 8, 11, 8);
  }
  return canvas;
}
