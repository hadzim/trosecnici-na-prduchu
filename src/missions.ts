import type { BuildingKind } from './definitions';
import type { Settler } from './settlers';

export const MISSIONS = {
  1: {
    name: 'Ostrov Prduch',
    seed: 2406,
    crew: 4,
    story:
      'Vlny vás vyplavily na břeh. Než zase vyplujete, postavte vesnici a přístav. Na vlky a medvědy platí kamarád po boku.',
    task: 'Postav 2 domy, bylinkářství, školu, přístaviště, důl a zbrojírnu.',
  },
  2: {
    name: 'Na lodi',
    seed: 2407,
    crew: 4,
    story:
      'Ze čtyř kamarádů může být celá armáda! Proběhni palubou, sbírej posily a vybírej, které skupině pirátů se postavíš.',
    task: 'Doběhni za kapitána aspoň s jedním členem posádky.',
  },
  3: {
    name: 'Pouštní ostrov',
    seed: 2408,
    crew: 4,
    story:
      'Mezi dunami se zelená oáza. Velbloudi vás dovedli k palmám. Ze dřeva, lana a oceli tu můžete vyrobit kuš.',
    task: 'Vyrob kuš v kovárně.',
  },
  4: {
    name: 'Džungle',
    seed: 2409,
    crew: 4,
    story:
      'V korunách stromů to šustí. V hloubi lesa se blyští malá zlatá korunka. Ostatní kobry svou královnu hlídají.',
    task: 'Najdi královskou kobru a ochoč ji lanem.',
  },
} as const;
export type MissionId = keyof typeof MISSIONS;
export function missionId(value: unknown): MissionId | undefined {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
}
export function validCrew(value: unknown, id: MissionId, count: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === MISSIONS[id].crew &&
    new Set(value).size === value.length &&
    value.every((n) => Number.isInteger(n) && n >= 0 && n < count)
  );
}
export function missionUrl(id: MissionId, crew: number[]) {
  return '?mapa=' + MISSIONS[id].seed + '&kampan=1&mise=' + id + '&parta=' + crew.join(',');
}
export const VILLAGE: Partial<Record<BuildingKind, number>> = {
  house: 2,
  herbalist: 1,
  school: 1,
  harbor: 1,
  mine: 1,
  armory: 1,
};
export const isMissionBuilding = (kind: BuildingKind) =>
  kind === 'herbalist' || kind === 'mine' || kind === 'armory';
export function mineProducts(cell: { x: number; y: number }) {
  return ['stone', ['gold', 'coal', 'iron'][(cell.x + cell.y) % 3]];
}
/** Transfer initial gear once at landing. Loading a save must not reissue ammunition. */
export function equipArchers(people: Settler[], items: Record<string, number>) {
  for (const person of people.slice(0, 3)) {
    for (const item of person.inventory) items[item.kind] = (items[item.kind] ?? 0) + item.quantity;
    person.inventory = [
      { kind: 'crossbow', quantity: 1 },
      { kind: 'arrow', quantity: 1 },
    ];
    items.crossbow--;
    items.arrow--;
  }
}
export function prepareCrew(people: Settler[], crew: number[]) {
  return crew.map((index) => people[index]);
}
