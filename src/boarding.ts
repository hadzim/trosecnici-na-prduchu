export type Side = 0 | 1;
export type Gate = `+${number}` | '×2' | `−${number}` | '÷2';

// Two paths across each section of deck. Both routes meet at the next wave.
export const RAID: readonly (readonly [Gate, Gate])[] = [
  ['+2', '×2'],
  ['+10', '+3'],
  ['÷2', '−5'],
  ['×2', '+6'],
  ['−12', '÷2'],
  ['+4', '+10'],
  ['−5', '−20'],
  ['+8', '×2'],
  ['÷2', '−20'],
  ['+10', '+3'],
  ['−15', '−5'],
  ['×2', '+10'],
  ['−20', '÷2'],
  ['−15', '−15'],
];

export const pirateGate = (gate: Gate) => gate.startsWith('−') || gate === '÷2';
export function throughGate(size: number, gate: Gate) {
  if (gate === '×2') return size * 2;
  if (gate === '÷2') return Math.floor(size / 2);
  return Math.max(0, size + (gate.startsWith('+') ? 1 : -1) * Number(gate.slice(1)));
}
export class Boarding {
  size = 4;
  lane: Side = 0;
  position = 0;
  wave = 0;
  time = 0;
  elapsed = 0;
  outcome?: 'won' | 'lost';
  last?: { time: number; before: number; lane: Side; gate: Gate };
  get duration() {
    return Math.max(2.5, 4.1 - this.wave * 0.15);
  }
  get progress() {
    return this.time / this.duration;
  }
  steer(side: Side) {
    if (!this.outcome) this.lane = side;
  }
  advance(dt: number) {
    if (this.outcome) return;
    this.elapsed += dt;
    this.time += dt;
    this.position += (this.lane - this.position) * (1 - Math.exp(-14 * dt));
    while (!this.outcome && this.time >= this.duration) {
      this.time -= this.duration;
      const gate = RAID[this.wave][this.lane];
      this.last = { time: this.elapsed - this.time, before: this.size, lane: this.lane, gate };
      this.size = throughGate(this.size, gate);
      this.wave++;
      if (this.size === 0) this.outcome = 'lost';
      else if (this.wave === RAID.length) this.outcome = 'won';
    }
  }
}
