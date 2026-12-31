import { Boarding, RAID, pirateGate } from './boarding';
import { IsoModel } from './iso-model';
import { drawPortrait } from './person-art';
import type { Settler } from './settlers';

export function fighterFrames(person?: Settler, captain = false) {
  return Array.from({ length: 9 }, (_, i) => {
    const canvas = document.createElement('canvas');
    const step = i ? (Math.PI * (i - 1)) / 4 : 0;
    if (person) drawPortrait(canvas, person, 5, i ? step : undefined);
    else {
      canvas.width = 128;
      canvas.height = 144;
      const m = new IsoModel(1);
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

const cx = 480;
type Canvas = CanvasRenderingContext2D;
function shape(c: Canvas, color: string, ...points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function oval(c: Canvas, x: number, y: number, w: number, h: number, color: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function label(
  c: Canvas,
  x: number,
  y: number,
  text: string,
  size: number,
  bg: string,
  width: number,
) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.roundRect(-width / 2, -size * 0.68, width, size * 1.36, 14);
  c.fillStyle = bg;
  c.fill();
  c.strokeStyle = '#ffedb9';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#fff9de';
  c.font = '900 ' + size + 'px system-ui';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 0, -1);
  c.restore();
}
const edge = (y: number) => 136 + (y - 107) * 0.51;
function ocean(c: Canvas, time: number, finish: boolean) {
  const sky = c.createLinearGradient(0, 0, 0, 690);
  sky.addColorStop(0, '#61bdd7');
  sky.addColorStop(0.13, '#ffe9b0');
  sky.addColorStop(0.131, '#52b9bc');
  sky.addColorStop(0.75, '#1d7b91');
  sky.addColorStop(1, '#145976');
  c.fillStyle = sky;
  c.fillRect(0, 0, 960, 680);
  oval(c, 728, 62, 34, 34, '#fff6ca');
  for (const x of [70, 340, 830])
    for (let i = 0; i < 4; i++)
      oval(
        c,
        x + i * 27 + Math.cos(time * 0.4) * 8,
        36 + Math.sin(i * 2) * 8,
        31,
        11 + (i % 2) * 4,
        '#fff7ddae',
      );
  for (let i = 0; i < 88; i++) {
    const y = 96 + ((i * 49 + time * 96) % 595);
    const x = ((i * 173) % 960) + Math.sin(i + time) * 15;
    oval(c, x, y, 9 + y / 32, 1 + y / 330, i % 3 ? '#acffef6b' : '#13557955');
  }
  for (const x of [145, 720]) {
    const y = 105 + Math.sin(time * 2 + x) * 3;
    oval(c, x, y, 94, 12, '#8ee3ce');
    shape(c, '#f8cb7c', x - 90, y, x - 30, y - 23, x + 24, y - 31, x + 90, y, x + 12, y + 7);
    for (const a of [-20, 26]) {
      c.save();
      c.translate(x + a, y - 12);
      c.rotate(a / 110);
      c.fillStyle = '#845140';
      c.fillRect(-3, -49, 7, 49);
      for (const f of [-1, 1])
        for (const k of [1, 2])
          shape(
            c,
            k === 1 ? '#23694b' : '#51a259',
            0,
            -43,
            f * 12,
            -56 + k * 8,
            f * 36,
            -58 + k * 15,
            f * 12,
            -49 + k * 8,
          );
      c.restore();
    }
  }
  // The flag at the far end of the rolling deck.
  c.fillStyle = '#603626';
  c.fillRect(477, 5, 7, 108);
  c.fillStyle = finish ? '#178763' : '#203343';
  c.fillRect(484, 6, 74, 48);
  c.fillStyle = '#fff5ca';
  c.font = 'bold 34px sans-serif';
  c.fillText(finish ? '★' : '☠', 504, 42);
}
function planks(c: Canvas, travel: number, lane: number) {
  shape(c, '#754332', 344, 107, 616, 107, 912, 680, 48, 680);
  const project = (t: number) => 107 + 573 * t * (0.21 + 0.79 * t);
  for (let i = -1; i < 20; i++) {
    const t = (i + (travel % 1)) / 20;
    const y = project(Math.max(0, t)),
      end = project(t + 0.05) - 2;
    if (end <= y) continue;
    const h = Math.floor(travel) - i;
    shape(
      c,
      h % 2 ? '#ce8e52' : '#dda566',
      cx - edge(y),
      y,
      cx + edge(y),
      y,
      cx + edge(end),
      end,
      cx - edge(end),
      end,
    );
    for (const f of [-0.88, 0, 0.88])
      oval(c, cx + edge(y) * f, y + 4, 2 + 2 * t, 1 + 2 * t, '#875437');
    const b = Math.sin(h * 323) * 0.6;
    shape(
      c,
      '#a5653988',
      cx + b * edge(y),
      y,
      cx + b * edge(y) + 3,
      y,
      cx + b * edge(end) + 3,
      end,
      cx + b * edge(end),
      end,
    );
  }
  const dir = lane ? 1 : -1;
  shape(c, '#ffe98346', 480, 133, 480 + dir * edge(133), 133, 480 + dir * edge(680), 680, 480, 680);
  for (const d of [-1, 1]) {
    const rail = (y: number) => cx + d * edge(y);
    for (const [w, color] of [
      [33, '#472d25'],
      [23, '#a35f35'],
      [8, '#f9c977'],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(rail(107), 107);
      c.lineTo(rail(680), 680);
      c.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const t = (i + ((travel / 4) % 1)) / 5,
        y = project(t),
        x = rail(y),
        r = 9 + 13 * t;
      c.fillStyle = '#643622';
      c.fillRect(x - r, y - 2 * r, 2 * r, 2 * r);
      c.fillStyle = '#f8c46b';
      c.fillRect(x - r, y - r, 2 * r, r * 0.35);
      oval(c, x, y - 2 * r, r, r * 0.5, '#da9a56');
    }
  }
}
export function boardingArt(c: Canvas, people: Settler[]) {
  const friends = people.map((p) => fighterFrames(p)),
    pirate = fighterFrames(),
    captain = fighterFrames(undefined, true);
  return function draw(game: Boarding, running: boolean) {
    const time = game.elapsed,
      t = game.progress,
      wave = game.wave;
    ocean(c, time, game.outcome === 'won');
    planks(c, (wave + t) * 12, game.lane);
    const effect = game.last,
      age = effect ? time - effect.time : 9;
    function crowd(n: number, x: number, y: number, scale: number, enemy: boolean, boss = false) {
      const count = Math.min(60, n),
        cols = Math.min(10, Math.ceil(Math.sqrt(count * 1.6))),
        rows = Math.ceil(count / cols);
      const ratio = Math.min(1, 370 / (cols * 58), 152 / (rows * 31)) * scale;
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / cols);
        const px = x + ((i % cols) - (Math.min(count - row * cols, cols) - 1) / 2) * ratio * 56;
        const py = y + (row - (rows - 1) / 2) * ratio * 30;
        const frame = running ? 1 + (Math.floor(time * 14 + i * 2) % 8) : 0;
        const leader = boss && i === count - 1;
        const image = (enemy ? (leader ? captain : pirate) : friends[i % 4])[frame];
        c.save();
        c.translate(px, py);
        const r = ratio * (leader ? 1.32 : 1);
        c.scale(r, r);
        oval(c, 0, 1, 25, 9, '#30191366');
        c.drawImage(image, -64, -123, 128, 144);
        c.translate(enemy ? -22 : 22, -42);
        c.rotate(
          (enemy ? -1 : 1) *
            (0.35 + Math.sin(i + time * 8) * 0.25 + (age < 0.38 ? Math.sin(age * 8) : 0)),
        );
        shape(c, '#d7f6ff', -3, 0, -4, -31, 0, -43, 4, -31, 3, 0);
        c.fillStyle = '#8c4a26';
        c.fillRect(-9, -2, 18, 5);
        c.restore();
      }
    }
    const pair = RAID[wave];
    if (pair)
      for (const side of [0, 1] as const) {
        const gate = pair[side],
          bad = pirateGate(gate);
        const y = 200 + 310 * t * (0.6 + 0.4 * t);
        const x = cx + (side ? 1 : -1) * edge(y) * 0.54;
        const w = edge(y) * 0.88;
        const color = bad ? '#a43331' : gate === '×2' ? '#225bb2' : '#16765c';
        c.fillStyle = color + '5c';
        c.fillRect(x - w / 2, y - 87, w, 88);
        for (const s of [-1, 1]) {
          c.fillStyle = '#522d20';
          c.fillRect(x + (s * w) / 2 - 5, y - 94, 10, 99);
          c.fillStyle = '#ffdd88';
          c.fillRect(x + (s * w) / 2 - 7, y - 94, 14, 10);
        }
        if (bad)
          crowd(
            gate === '÷2' ? 6 : Number(gate.slice(1)),
            x,
            y,
            w / 380,
            true,
            wave === RAID.length - 1,
          );
        else
          for (const s of [-1, 1]) {
            const a = x + s * w * 0.31;
            oval(c, a, y - 29, 13, 14, '#e58e1a');
            oval(c, a, y - 32, 12, 12, '#ffe374');
            oval(c, a - 3, y - 35, 3, 4, '#fff9ce');
          }
        label(c, x, y - 109, gate, 44 + t * 10, color, 137 + t * 38);
      }
    const px = 480 + (game.position - 0.5) * 422;
    if (game.size) crowd(game.size, px, 590, 1, false);
    if (effect && age < 0.82) {
      const x = 480 + (effect.lane - 0.5) * 422;
      c.save();
      c.globalAlpha = 1 - age / 0.82;
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39,
          r = 55 + age * 195;
        c.fillStyle = pirateGate(effect.gate) ? '#ffede7' : '#ffe671';
        c.fillRect(x + Math.cos(a) * r, 515 + Math.sin(a) * r * 0.58 - age * 75, 6 + (i % 6), 8);
      }
      label(
        c,
        x,
        424 - 64 * age,
        effect.before +
          ' ' +
          effect.gate +
          (effect.gate === '÷2' && effect.before % 2 ? ' → ' : ' = ') +
          game.size,
        33,
        pirateGate(effect.gate) ? '#942727' : '#187155',
        272,
      );
      c.restore();
    }
    if (game.outcome) {
      c.fillStyle = '#0625329c';
      c.fillRect(0, 0, 960, 680);
      label(
        c,
        480,
        325,
        game.outcome === 'won' ? 'Na břehu! Zbývá ' + game.size : 'Piráti nás přemohli!',
        52,
        game.outcome === 'won' ? '#13644d' : '#9e302c',
        745,
      );
    }
  };
}
