import pirateUrl from './cannon-pirate.svg';
import {
  type Aim,
  type Ball,
  type Burst,
  type CannonBattle,
  HEIGHT,
  HORIZON,
  onArc,
  type Point,
  position,
  shot,
  WIDTH,
} from './cannon';
import { drawPortrait } from './person-art';
import type { Settler } from './settlers';

export function cannonArt(c: CanvasRenderingContext2D, people: Settler[]) {
  const pirate = new Image();
  pirate.src = pirateUrl;
  const crew = people.map((person, i) => {
    const canvas = document.createElement('canvas');
    drawPortrait(canvas, person, i < 2 ? 6 : 4);
    return canvas;
  });
  const ellipse = (x: number, y: number, rx: number, ry: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    c.fill();
  };
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string | CanvasGradient,
  ) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  function ocean(time: number) {
    for (let i = 0; i < 64; i++) {
      const depth = i / 64;
      const x = ((i * 317 + time * (7 + depth * 18)) % 1100) - 50;
      const y = 188 + depth * 226 + Math.sin(i + time * 2) * 2;
      ellipse(x, y, 6 + depth * 33, 1 + depth, i % 3 ? '#cff8e64a' : '#01475d28');
    }
  }
  const pirateScale = (y: number) => Math.min(1.05, 0.17 + Math.max(0, y - HORIZON) / 100);
  function hull({ x, y }: Point, time: number, sinking = 0) {
    c.save();
    c.translate(x, y);
    const scale = pirateScale(y);
    c.scale(x > 500 ? -scale : scale, scale);
    ellipse(0, 0, 96, 10, '#083d5c77');
    if (sinking) {
      c.beginPath();
      c.rect(-200, -240, 400, 248);
      c.clip();
      c.translate(0, sinking * 195);
    }
    c.translate(0, 2 * Math.sin(time * 3 + x));
    c.rotate(Math.sin(time * 2 + x) * 0.032 + sinking * 1.1);
    if (pirate.naturalWidth) c.drawImage(pirate, -100, -155, 200, 160);
    c.restore();
  }
  function countdown({ x, y }: Point, fuse: number, reload: number) {
    c.save();
    c.translate(x, y - 155 * pirateScale(y) - 31);
    if (c.canvas.clientWidth < 570) c.scale(1.32, 1.32);
    rect(-70, -18, 140, 36, 17, '#11293bf5');
    rect(-59, -6, 77, 12, 6, '#091625');
    const danger = fuse <= 3;
    rect(-59, -6, (77 * fuse) / reload, 12, 6, danger ? '#ff6656' : '#ffd072');
    c.fillStyle = danger ? '#ff9480' : 'white';
    c.font = '700 23px "DM Sans", sans-serif';
    c.textAlign = 'center';
    c.fillText(Math.ceil(fuse) + ' s', 44, 8);
    c.restore();
  }
  function ironBall(x: number, y: number, r: number) {
    ellipse(x, y, r, r, '#101d2a');
    ellipse(x - r * 0.1, y - r * 0.2, r * 0.78, r * 0.71, '#344453');
    ellipse(x - r * 0.32, y - r * 0.42, r * 0.36, r * 0.23, '#869698');
  }
  function gun(muzzle: Point, recoil: number) {
    ellipse(500, 575, 147, 32, '#52211e73');
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(500, 530);
      c.scale(dir, 1);
      rect(49, -45, 60, 92, 9, '#592a22');
      rect(58, -41, 45, 76, 6, '#aa4a28');
      rect(58, -41, 45, 12, 6, '#f19549');
      rect(70, -24, 51, 83, 16, '#3b2220');
      rect(75, -22, 42, 73, 14, '#905133');
      rect(94, -18, 23, 71, 10, '#542c25');
      rect(82, -24, 10, 78, 4, '#c38a53');
      c.restore();
    }
    rect(412, 535, 176, 42, 8, '#592a22');
    rect(416, 538, 168, 26, 6, '#ae512e');
    for (const x of [431, 569]) ellipse(x, 551, 6, 6, '#ffb751');
    c.save();
    c.translate(500, 526);
    const dy = 526 - muzzle.y,
      dx = muzzle.x - 500;
    c.rotate(Math.atan2(dx, dy));
    c.translate(0, recoil * 28);
    const length = Math.hypot(dx, dy);
    const metal = c.createLinearGradient(-51, 0, 51, 0);
    ['#101d2c', '#4f6472', '#83999c', '#38495c', '#213145', '#0e1929'].forEach((v, i) =>
      metal.addColorStop(i / 5, v),
    );
    const brass = c.createLinearGradient(-50, 0, 50, 0);
    ['#753823', '#e49639', '#ffe78c', '#e89633', '#8d431f'].forEach((v, i) =>
      brass.addColorStop(i / 4, v),
    );
    rect(-38, -length, 76, length, 18, metal);
    rect(-45, -length, 90, 25, 9, brass);
    rect(-43, -length + 22, 86, 9, 4, '#0e1e318e');
    rect(-47, -66, 94, 83, 17, metal);
    rect(-51, -68, 102, 15, 7, brass);
    rect(-53, -23, 106, 22, 10, brass);
    ellipse(0, 4, 50, 39, '#142234');
    ellipse(0, -2, 43, 33, '#314052');
    ellipse(-6, -9, 32, 21, '#485c6b');
    ellipse(0, 14, 17, 15, '#142334');
    ellipse(0, 11, 14, 12, '#bd6a2c');
    ellipse(-2, 8, 11, 8, '#ffcf6d');
    c.restore();
  }
  function deck(time: number, muzzle: Point, elapsed: number) {
    for (const [i, x] of [120, 263, 737, 880].entries()) {
      const y = i === 0 || i === 3 ? 540 : 594;
      ellipse(x, y, 54, 13, '#40181e59');
      c.drawImage(crew[i], x - 71, y - 135 + Math.sin(time * 3 + i) * 2, 142, 160);
    }
    for (const x of [90, 910]) {
      ellipse(x, 626, 61, 14, '#45191966');
      for (const [dx, dy] of [
        [-32, 0],
        [0, 2],
        [32, 0],
        [-16, -24],
        [16, -24],
        [0, -48],
      ])
        ironBall(x + dx, 612 + dy, 17);
    }
    gun(muzzle, Math.max(0, 1 - elapsed * 4));
  }

  function guide(ball: Ball, locked: boolean, time: number) {
    const color = locked ? '#a7ff67' : '#fff8dd';
    c.save();
    c.shadowBlur = 5;
    c.shadowColor = '#002735';
    for (let i = 0; i < 13; i++) {
      const { x, y } = onArc(ball, (i + ((time * 3) % 1)) / 13);
      ellipse(x, y, 5, 5, color);
    }
    const { x, y } = ball.to;
    c.translate(x, y);
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 26, 0, 2 * Math.PI);
    c.stroke();
    if (locked) {
      c.fillStyle = '#267441';
      c.fill();
      c.beginPath();
      c.moveTo(-13, 0);
      c.lineTo(-4, 10);
      c.lineTo(13, -11);
      c.stroke();
    } else {
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.beginPath();
        c.moveTo(0, 13);
        c.lineTo(0, 38);
        c.stroke();
      }
    }
    c.restore();
  }
  function projectile(ball: Ball, enemy: boolean) {
    const t = ball.elapsed / ball.duration;
    const r = enemy ? 8 + t * 13 : 17 - t * 8;
    for (let i = 6; i > 0; i--) {
      const p = onArc(ball, Math.max(0, t - i * 0.017));
      const size = r * (1 - i * 0.12);
      ellipse(p.x, p.y, size, size, enemy ? '#ff6337d1' : '#fff5bdb0');
    }
    const p = onArc(ball);
    ellipse(p.x, p.y, r + 3, r + 3, enemy ? '#ff9244' : '#fff8c7');
    ironBall(p.x, p.y, r);
  }
  function burst(b: Burst, time: number) {
    const { x, y, kind, age } = b;
    const water = kind === 'miss';
    if (kind === 'sink') hull(b, time, age / 0.85);
    c.save();
    c.globalAlpha = Math.max(0, 1 - age / (kind === 'fire' ? 0.46 : 0.85));
    if (kind === 'damage') {
      c.fillStyle = '#e534284a';
      c.fillRect(0, 0, WIDTH, HEIGHT);
    }
    if (water) {
      c.strokeStyle = '#cfffff';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(x, y, 18 + age * 90, 6 + age * 18, 0, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 19; i++) {
      const dx = Math.cos(i * 13.7) * age * 116;
      const dy = age * (180 * age - 95 - (i % 6) * 42);
      const r = water ? 6 : 9 + (i % 4) * 5;
      const palette = water
        ? ['white', '#89f6ff']
        : age > 0.32
          ? ['#352c3b', '#786055']
          : ['#ffc344', '#ff702c', '#fff0a3'];
      ellipse(x + dx, y + dy, r, r, palette[i % palette.length]);
    }
    c.restore();
  }
  function pull(from: Point, to: Point, tutorial = false) {
    c.save();
    c.strokeStyle = '#ffefb0';
    c.lineWidth = 5;
    c.lineCap = 'round';
    if (tutorial) c.setLineDash([6, 9]);
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
    ellipse(to.x, to.y, 23, 23, '#fff6c3');
    ellipse(to.x, to.y, 17, 17, '#214355');
    if (tutorial) {
      c.translate(to.x, to.y);
      c.rotate(-0.49);
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(-8, -3);
      c.lineTo(0, 5);
      c.lineTo(8, -3);
      c.stroke();
    }
    c.restore();
  }
  return (
    battle: CannonBattle,
    direction: Aim,
    time: number,
    drag?: { from: Point; to: Point },
    tutorial = false,
  ) => {
    c.clearRect(0, 0, WIDTH, HEIGHT);
    ocean(time);
    for (const ship of battle.pirates) {
      if (ship.arrival > 0) continue;
      const p = position(ship);
      hull(p, time);
      countdown(p, ship.fuse, ship.reload);
    }
    const ball = battle.outgoing ?? shot(direction);
    deck(time, ball.from, battle.outgoing?.elapsed ?? 1);
    if (battle.canShoot) guide(ball, !!battle.target(ball), time);
    if (battle.outgoing) projectile(battle.outgoing, false);
    for (const ball of battle.incoming) projectile(ball, true);
    for (const b of battle.bursts) burst(b, time);
    if (drag) pull(drag.from, drag.to);
    else if (tutorial) {
      const f = 0.5 - 0.5 * Math.cos(time * 3);
      pull({ x: 500, y: 480 }, { x: 500 + 64 * f, y: 480 + 76 * f }, true);
    }
  };
}
