/** Deck coordinates run from the crew's chart chest (left) to the pirate ship (right). */
export const RAID = [
  { at: 0, lane: 1 },
  { at: 3, lane: 0 },
  { at: 5, lane: 2 },
  { at: 10, lane: 1 },
  { at: 10, lane: 2 },
  { at: 12, lane: 0 },
  { at: 17, lane: 2 },
  { at: 17, lane: 0 },
  { at: 19, lane: 1, captain: true },
];
export interface Fighter {
  lane: number;
  x: number;
  y: number;
  health: number;
  max: number;
  cooldown: number;
}
function fighter(lane: number, x: number, hp: number): Fighter {
  return { x, lane, y: lane, health: hp, max: hp, cooldown: 0 };
}
function hit(target: Fighter, damage: number) {
  target.health = Math.max(0, target.health - damage);
}
function move(value: number, target: number, speed: number) {
  return value + Math.sign(target - value) * Math.min(Math.abs(target - value), speed);
}
export class Boarding {
  crew = Array.from({ length: 4 }, (_, i) => fighter(-1, 15, 100));
  pirates: Fighter[] = [];
  elapsed = 0;
  outcome: 'won' | 'lost' | undefined;
  constructor() {
    this.crew.forEach((c, i) => (c.y = i * 0.55 + 0.15));
  }
  guard(i: number, lane: number) {
    if (this.outcome || !this.crew[i]?.health || lane < 0 || lane > 2) return;
    this.crew[i].lane = lane;
  }
  get defeated() {
    return this.pirates.filter((p) => !p.health).length;
  }
  advance(dt: number) {
    if (this.outcome) return;
    this.elapsed += dt;
    while (RAID[this.pirates.length]?.at <= this.elapsed) {
      const wave = RAID[this.pirates.length];
      this.pirates.push(fighter(wave.lane, 82, wave.captain ? 150 : 54));
    }
    for (const c of this.crew) {
      if (!c.health || c.lane < 0) continue;
      c.cooldown = Math.max(0, c.cooldown - dt);
      c.y = move(c.y, c.lane, dt * 1.6);
      const target = this.pirates
        .filter((p) => p.health && p.lane === c.lane)
        .sort((a, b) => a.x - b.x)[0];
      const rank = this.crew
        .slice(0, this.crew.indexOf(c))
        .filter((f) => f.health && f.lane === c.lane).length;
      const front = target ? Math.min(31, target.x - 6) : 31;
      c.x = move(c.x, Math.max(4, front - rank * 5), dt * 29);
      if (
        c.y === c.lane &&
        target &&
        target.x <= 39 &&
        Math.abs(c.x - front) <= 2 + rank * 5 &&
        !c.cooldown
      ) {
        hit(target, 18);
        c.cooldown = 0.82;
      }
    }
    for (const p of this.pirates) {
      if (!p.health) continue;
      p.cooldown = Math.max(0, p.cooldown - dt);
      const defender = this.crew
        .filter((c) => c.health && c.lane === p.lane && c.y === p.lane && Math.abs(c.x - p.x) < 8)
        .sort((a, b) => b.x - a.x)[0];
      if (defender && p.x <= 39) {
        if (!p.cooldown) {
          hit(defender, p.max > 100 ? 21 : 12);
          p.cooldown = 1.2;
        }
      } else p.x -= dt * 8.6;
      if (p.x <= 9) {
        this.outcome = 'lost';
        return;
      }
    }
    if (this.defeated === RAID.length) this.outcome = 'won';
    else if (!this.crew.some((c) => c.health)) this.outcome = 'lost';
  }
}
