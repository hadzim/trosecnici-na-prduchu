// Positions share the drawing's coordinate system, independent of screen size.
export const WIDTH = 1000;
export const HEIGHT = 660;
export const HORIZON = 155;
export const HEARTS = 3;
export type Point = { x: number; y: number };
export type Aim = { side: number; power: number };
export type Ball = { from: Point; to: Point; elapsed: number; duration: number };
export type Pirate = {
  berth: Point;
  arrival: number;
  fuse: number;
  reload: number;
};
export type Burst = Point & { kind: 'sink' | 'miss' | 'damage' | 'fire'; age: number };

const waves = [
  { reload: 10, targets: [{ x: 365, y: 295 }] },
  {
    reload: 8.5,
    targets: [
      { x: 745, y: 335 },
      { x: 235, y: 255 },
    ],
  },
  {
    reload: 7,
    targets: [
      { x: 185, y: 330 },
      { x: 530, y: 245 },
      { x: 815, y: 305 },
    ],
  },
];
export const WAVE_COUNT = waves.length;
export const SHIP_COUNT = waves.reduce((sum, wave) => sum + wave.targets.length, 0);

export function aim(side: number, power: number): Aim {
  return { side: Math.max(-1, Math.min(1, side)), power: Math.max(0, Math.min(1, power)) };
}
export function shot({ side, power }: Aim): Ball {
  return {
    from: { x: 500 + side * 94, y: 423 - power * 28 + side * side * 20 },
    to: { x: 500 + side * 370, y: 376 - power * 150 },
    elapsed: 0,
    duration: 0.62 + power * 0.49,
  };
}
export function onArc(ball: Ball, t = ball.elapsed / ball.duration): Point {
  const { from, to, duration } = ball;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - 480 * duration * duration * t * (1 - t),
  };
}
export function position(ship: Pirate, ahead = 0): Point {
  // A positive arrival time means the ship is still beyond the horizon.
  const approach = 1 - Math.max(0, Math.min(1, 1 + (ship.arrival - ahead) / 1.2)) ** 2;
  return { x: ship.berth.x, y: HORIZON + (ship.berth.y - HORIZON) * approach };
}

export class CannonBattle {
  wave = 0;
  hearts = HEARTS;
  sunk = 0;
  state: 'ready' | 'playing' | 'won' | 'lost' = 'ready';
  pirates: Pirate[] = [];
  incoming: Ball[] = [];
  bursts: Burst[] = [];
  outgoing?: Ball;
  private between = 0;

  constructor() {
    this.spawn();
  }
  private spawn() {
    const { targets, reload } = waves[this.wave];
    this.pirates = targets.map((berth, i) => ({
      berth,
      reload,
      fuse: reload,
      arrival: this.wave === 0 ? -1.2 : i * 1.6,
    }));
  }
  get canShoot() {
    return (
      !this.outgoing &&
      (this.state === 'ready' || this.state === 'playing') &&
      this.pirates.some((p) => p.arrival <= 0)
    );
  }
  target(ball: Ball) {
    const ahead = ball.duration - ball.elapsed;
    return this.pirates.find((p) => {
      if (p.arrival > ahead) return false;
      const pos = position(p, ahead);
      return Math.hypot((pos.x - ball.to.x) / 85, (pos.y - ball.to.y) / 41) <= 1;
    });
  }
  fire(direction: Aim) {
    if (!this.canShoot) return;
    this.state = 'playing';
    this.outgoing = shot(direction);
    this.burst('fire', this.outgoing.from);
  }
  private burst(kind: Burst['kind'], at: Point) {
    this.bursts.push({ kind, x: at.x, y: at.y, age: 0 });
  }
  advance(seconds: number) {
    // Resolve each impact before the next fuse, including on slower devices.
    while (seconds > 0 && this.state === 'playing') {
      const dt = Math.min(seconds, 1 / 60);
      this.step(dt);
      seconds -= dt;
    }
  }
  private step(dt: number) {
    for (const effect of this.bursts) effect.age += dt;
    this.bursts = this.bursts.filter((b) => b.age < 0.85);
    for (const ship of this.pirates) ship.arrival -= dt;

    if (this.outgoing) {
      const ball = this.outgoing;
      ball.elapsed += dt;
      if (ball.elapsed >= ball.duration) {
        ball.elapsed = ball.duration;
        const hit = this.target(ball);
        if (hit) {
          this.burst('sink', position(hit));
          this.pirates = this.pirates.filter((ship) => ship !== hit);
          this.sunk++;
        } else this.burst('miss', ball.to);
        this.outgoing = undefined;
      }
    }
    for (const ball of this.incoming) {
      ball.elapsed += dt;
      if (ball.elapsed >= ball.duration) {
        this.hearts--;
        this.burst('damage', ball.to);
        if (!this.hearts) {
          this.state = 'lost';
          return;
        }
      }
    }
    this.incoming = this.incoming.filter((ball) => ball.elapsed < ball.duration);
    for (const pirate of this.pirates) {
      if (pirate.arrival > -1.2) continue;
      pirate.fuse -= dt;
      if (pirate.fuse <= 0) {
        const { x, y } = position(pirate);
        const from = { x, y: y - 14 };
        this.burst('fire', from);
        this.incoming.push({
          from,
          to: { x: 500 + (x - 500) * 0.55, y: 530 },
          duration: 1.05,
          elapsed: 0,
        });
        pirate.fuse = pirate.reload;
      }
    }

    // A ball that has already left an enemy cannon still counts.
    if (!this.pirates.length && !this.incoming.length) {
      this.between += dt;
      if (this.between >= 1) {
        this.between = 0;
        if (this.wave + 1 === WAVE_COUNT) this.state = 'won';
        else {
          this.wave++;
          this.spawn();
        }
      }
    }
  }
}
