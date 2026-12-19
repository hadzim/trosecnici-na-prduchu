import { days, DAYS_PER_MONTH, formatDate } from './game-time';
import type { Settlement } from './settlement';
import { isCarrier, type Settler } from './settlers';
import { randomFrom } from './world';

export const DISASTER_NAMES = {
  tornado: 'Tornádo',
  fire: 'Požár',
  earthquake: 'Zemětřesení',
  flood: 'Povodeň',
  ufo: 'UFO',
} as const;
type DisasterKind = keyof typeof DISASTER_NAMES;
const kinds = Object.keys(DISASTER_NAMES) as DisasterKind[];
const averageInterval = days(6 * DAYS_PER_MONTH);

export interface DisasterReport {
  kind: DisasterKind;
  time: number;
  items: number;
  buildings: number;
  abducted?: string;
}

export interface DisasterSnapshot {
  nextAt: number;
  randomState: number;
  last?: DisasterReport;
}

export function disasterSummary(report: DisasterReport) {
  const title = DISASTER_NAMES[report.kind];
  if (report.kind === 'ufo')
    return report.abducted
      ? `UFO odneslo postavu ${report.abducted}.`
      : 'Nad ostrovem se objevilo UFO.';
  return `${title} na ostrově. Ztracené zásoby ${report.items} ks, zničené stavby ${report.buildings}.`;
}

export const datedDisasterSummary = (report: DisasterReport) =>
  `${formatDate(report.time)} · ${disasterSummary(report)}`;

const stockCount = (items: Record<string, number>) =>
  Object.values(items).reduce((sum, quantity) => sum + quantity, 0);

export class IslandDisasters {
  private readonly random;
  private nextAt: number;
  last?: DisasterReport;

  constructor(seed: number, elapsed: number, saved?: DisasterSnapshot) {
    this.random = randomFrom(saved?.randomState ?? seed ^ 0x7dbcf419);
    this.nextAt = saved?.nextAt ?? elapsed + this.interval();
    this.last = saved?.last;
  }

  private interval() {
    return Math.max(1, -Math.log1p(-this.random()) * averageInterval);
  }

  snapshot(): DisasterSnapshot {
    return { nextAt: this.nextAt, randomState: this.random.state, last: this.last };
  }

  update(
    elapsed: number,
    settlement: Settlement,
    people: Settler[],
    onDisaster?: (report: DisasterReport) => void,
  ) {
    if (elapsed < this.nextAt) return;
    const report = this.apply(settlement, people, elapsed);
    this.last = report;
    this.nextAt = elapsed + this.interval();
    onDisaster?.(report);
  }

  private sample<T>(items: T[], count: number) {
    for (let i = 0; i < count; i++) {
      const other = i + Math.floor(this.random() * (items.length - i));
      [items[i], items[other]] = [items[other], items[i]];
    }
    return items.slice(0, count);
  }

  private apply(settlement: Settlement, people: Settler[], time: number): DisasterReport {
    const kind = kinds[Math.floor(this.random() * kinds.length)];
    const report: DisasterReport = { kind, time, items: 0, buildings: 0 };
    if (kind === 'ufo') {
      const residents = people.filter((person) => person.health > 0 && !isCarrier(person));
      const resident = residents[Math.floor(this.random() * residents.length)];
      if (resident && settlement.abduct(resident)) report.abducted = resident.name;
      return report;
    }

    const stocks = [
      ...settlement.storages.map((storage) => storage.items),
      ...settlement.buildings.flatMap((building) =>
        building.shipCargo ? [building.shipCargo] : [],
      ),
    ];
    const total = stocks.reduce((sum, items) => sum + stockCount(items), 0);
    let remaining = Math.ceil(total * (0.1 + 0.2 * this.random()));
    const stacks = stocks.flatMap((items) =>
      Object.keys(items)
        .filter((key) => items[key] > 0)
        .map((key) => ({ items, key })),
    );
    for (const { items, key } of this.sample(stacks, stacks.length)) {
      const lost = Math.min(remaining, items[key]);
      items[key] -= lost;
      report.items += lost;
      remaining -= lost;
      if (remaining === 0) break;
    }

    const buildings = settlement.buildings.filter((building) => building.progress > 0);
    const count = Math.ceil(buildings.length * (0.1 + 0.15 * this.random()));
    for (const building of this.sample(buildings, count)) {
      const store = settlement.storages.find((storage) => storage.id === building.id);
      const lost = stockCount(store?.items ?? {}) + stockCount(building.shipCargo ?? {});
      if (settlement.demolish(building.id, false)) {
        report.items += lost;
        report.buildings++;
      }
    }
    return report;
  }
}
