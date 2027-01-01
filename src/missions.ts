import type { BuildingKind } from './definitions';
import type { Settler } from './settlers';

// Save files and completion marks use stable IDs, even if the voyage changes.
export const CANNON_MISSION = 8;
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
  [CANNON_MISSION]: {
    name: 'Děla na obzoru',
    seed: 2413,
    crew: 4,
    story:
      'Piráti zatarasili cestu do džungle! Táhni dolů a do strany jako u praku. Až zaměřovač zezelená, pusť kouli. Odpočet začíná první ranou.',
    task: 'Potop šest pirátských lodí. Při třetím zásahu se vaše loď potopí.',
  },
  4: {
    name: 'Džungle',
    seed: 2409,
    crew: 4,
    story:
      'V korunách stromů to šustí. V hloubi lesa se blyští malá zlatá korunka. Ostatní kobry svou královnu hlídají.',
    task: 'Najdi královskou kobru a ochoč ji lanem.',
  },
  5: {
    name: 'Kamenný ostrov',
    seed: 2410,
    crew: 4,
    story:
      'Mezi šedými skalami se třpytí fialové krystaly. Ukrývají kouzelný jed, který prorazí i ledové zaklínadlo.',
    task: 'Najdi jed a v kovárně vyrob otrávený šíp.',
  },
  6: {
    name: 'Bažina',
    seed: 2411,
    crew: 4,
    story:
      'V tůních číhají hadi. Z jejich pevné kůže umí krejčí ušít toulec, do kterého se vejde pět šípů.',
    task: 'Postav krejčovnu, ulov hada a nech ušít toulec.',
  },
  7: {
    name: 'Ledový ostrov',
    seed: 2412,
    crew: 4,
    story:
      'Čaroděj zaklel ledního medvěda a s loupežníky hlídá zasněženou mýtinu. Otrávené šípy dokážou kouzlo zlomit!',
    task: 'Poraz loupežníky a čaroděje a vysvoboď medvěda.',
  },
} as const;
export type MissionId = keyof typeof MISSIONS;
export const VOYAGE: readonly MissionId[] = [1, 2, 3, CANNON_MISSION, 4, 5, 6, 7];
export function missionNumber(id: MissionId) {
  return VOYAGE.indexOf(id) + 1;
}
export function nextMission(id: MissionId): MissionId | undefined {
  return VOYAGE[missionNumber(id)];
}
export function isSeaMission(id: MissionId) {
  return id === 2 || id === CANNON_MISSION;
}
export function missionId(value: unknown): MissionId | undefined {
  if (typeof value === 'number' && Object.hasOwn(MISSIONS, value)) return value as MissionId;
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
  kind === 'tailor' || kind === 'herbalist' || kind === 'mine' || kind === 'armory';
export function mineProducts(cell: { x: number; y: number }) {
  return ['stone', ['gold', 'coal', 'iron'][(cell.x + cell.y) % 3]];
}
/** Transfer initial gear once at landing. Loading a save must not reissue ammunition. */
export function equipArchers(
  people: Settler[],
  items: Record<string, number>,
  mission: MissionId = 4,
) {
  const count = mission === 4 ? 3 : mission === 6 ? 1 : mission === 7 ? 4 : 0;
  for (const person of people.slice(0, count)) {
    for (const item of person.inventory) items[item.kind] = (items[item.kind] ?? 0) + item.quantity;
    person.inventory = [{ kind: 'crossbow', quantity: 1 }];
    items.crossbow--;
    if (mission === 7) {
      for (const item of person.equipment ?? [])
        items[item.kind] = (items[item.kind] ?? 0) + item.quantity;
      person.equipment = [
        { kind: 'quiver', quantity: 1 },
        { kind: 'poisonArrow', quantity: 5 },
      ];
      person.health = 100;
      items.quiver--;
      items.poisonArrow -= 5;
    } else {
      person.inventory.push({ kind: 'arrow', quantity: 1 });
      items.arrow--;
    }
  }
}
export function prepareCrew(people: Settler[], crew: number[]) {
  return crew.map((index) => people[index]);
}
