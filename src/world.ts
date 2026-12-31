import { bodySize, trunkHeight } from './body-size';
import { days, JUVENILE, animalJuvenileAge as juvenileAge } from './game-time';
import { VOYAGE_SUPPLIES } from './harbor';
import { MINERAL_MAX } from './minerals';
import { RECIPES } from './production';

export const MAP_SCALE = 2;
export const MAP_SIZE = 42 * MAP_SCALE;
export const TILE_W = 80;
export const TILE_H = 40;
export const MAP_CENTER_Y = ((MAP_SIZE - 1) * TILE_H) / 2;

/** Maximální počet bobulí na jednom keři. */
export const BERRY_MAX = 10;
/** Kolik sekund trvá, než na keři doroste jedna bobule. */
export const BERRY_GROWTH_SECONDS = days(1);
/** Kolik bodů hladu doplní jedna snědená bobule. */
export const BERRY_HUNGER = 13;

export type Terrain = 'sea' | 'shallows' | 'sand' | 'grass' | 'pond';
export type Category =
  'trees' | 'berries' | 'rocks' | 'minerals' | 'animals' | 'predators' | 'landmarks';
export type PredatorKind =
  | 'wolf'
  | 'bear'
  | 'tiger'
  | 'jaguar'
  | 'snake'
  | 'cobra'
  | 'queen'
  | 'polarBear'
  | 'wizard'
  | 'bandit';
export const ANIMAL_ADULT_AGE = JUVENILE;
export type Species =
  | 'poison'
  | 'palm'
  | 'cactus'
  | 'jungleTree'
  | 'camel'
  | 'fennec'
  | 'vulture'
  | 'pine'
  | 'oak'
  | 'berries'
  | 'stone'
  | 'iron'
  | 'coal'
  | 'gold'
  | 'sheep'
  | 'boar'
  | 'deer'
  | 'hare'
  | 'horse'
  | 'donkey'
  | 'wreck'
  | PredatorKind;
export interface Tile {
  x: number;
  y: number;
  terrain: Terrain;
  variant: number;
  elevation?: number;
}
export interface WorldObject {
  tamedBy?: string;
  ore?: number;
  size?: number;
  trunkHeight?: number;
  id: string;
  kind: Species;
  category: Category;
  x: number;
  y: number;
  variant: number;
  health?: number;
  sex?: 'male' | 'female';
  age?: number;
  motherId?: string;
  ledBy?: string;
  berries?: number;
}
export interface World {
  seed: number;
  highlands?: boolean;
  tiles: Tile[];
  objects: WorldObject[];
  tileAt: (x: number, y: number) => Tile | undefined;
}

const ANIMAL_NAMES: Partial<Record<Species, { male: string; female: string; baby: string }>> = {
  deer: { male: 'Jelen', female: 'Laň', baby: 'Kolouch' },
  sheep: { male: 'Beran', female: 'Ovečka', baby: 'Jehně' },
  horse: { male: 'Hřebec', female: 'Klisna', baby: 'Hříbě' },
  donkey: { male: 'Osel', female: 'Oslice', baby: 'Oslátko' },
  boar: { male: 'Divočák', female: 'Bachyně', baby: 'Sele' },
  hare: { male: 'Zajíc', female: 'Zaječice', baby: 'Zajíček' },
  wolf: { male: 'Vlk', female: 'Vlčice', baby: 'Vlče' },
  bear: { male: 'Medvěd', female: 'Medvědice', baby: 'Medvídě' },
  tiger: { male: 'Tygr', female: 'Tygřice', baby: 'Tygří mládě' },
  jaguar: { male: 'Jaguár', female: 'Samice jaguára', baby: 'Mládě jaguára' },
};
export function objectName(object: WorldObject) {
  if (object.kind === 'polarBear' && object.tamedBy) return 'Vysvobozený lední medvěd';
  if (object.kind === 'queen' && object.tamedBy) return 'Ochočená královská kobra';
  const names = ANIMAL_NAMES[object.kind];
  if (!names) return SPECIES[object.kind].name;
  const adultAge = juvenileAge(object.kind);
  return (object.age ?? adultAge) < adultAge
    ? names.baby
    : object.sex === 'female'
      ? names.female
      : names.male;
}

export const CATEGORIES: { id: Category; name: string; icon: string }[] = [
  { id: 'trees', name: 'Stromy', icon: '🌲' },
  { id: 'berries', name: 'Keře s bobulemi', icon: '🫐' },
  { id: 'rocks', name: 'Kámen', icon: '🪨' },
  { id: 'minerals', name: 'Vzácné nerosty', icon: '💎' },
  { id: 'animals', name: 'Zvířata', icon: '🐑' },
  { id: 'predators', name: 'Šelmy', icon: '🐺' },
];

export const SPECIES: Record<
  Species,
  { name: string; icon: string; description: string; resource: string }
> = {
  poison: {
    name: 'Jedové krystaly',
    icon: '🔮',
    description:
      'Ve skále září fialové krystaly s kouzelným jedem. Pošli sem někoho s krumpáčem. V kovárně z jednoho jedu a jednoho dřeva vyrobíš otrávený šíp.',
    resource: 'Jed do kovárny',
  },
  wizard: {
    name: 'Ledový čaroděj',
    icon: '🧙',
    description: 'Z jeho hole srší ledová jiskra. Zasáhnou ho jen otrávené šípy.',
    resource: 'Pán ledového ostrova',
  },
  bandit: {
    name: 'Loupežník',
    icon: '⚔️',
    description: 'Hlídá mýtinu pro čaroděje. Porazíš ho i obyčejným šípem.',
    resource: 'Strážce mýtiny',
  },
  polarBear: {
    name: 'Očarovaný lední medvěd',
    icon: '🐻‍❄️',
    description: 'Fialové krystaly ho drží v zajetí. Rozbij je otrávenými šípy a získáš kamaráda.',
    resource: 'Ledové kouzlo',
  },
  camel: {
    name: 'Velbloud',
    icon: '🐪',
    description: 'Dlouhé nohy ho nesou přes horké duny. Když zahlédne oázu, přijde se napít.',
    resource: 'Zvíře z pouště',
  },
  fennec: {
    name: 'Fenek',
    icon: '🦊',
    description: 'Malá pouštní liška slyší obříma ušima i tiché šustění v písku.',
    resource: 'Zvíře z pouště',
  },
  vulture: {
    name: 'Sup',
    icon: '🦅',
    description: 'Na zemi trochu poskakuje. Od kaktusu ke kaktusu se rozhlíží po něčem k snědku.',
    resource: 'Zvíře z pouště',
  },
  snake: {
    name: 'Had',
    icon: '🐍',
    description: 'Tichý lovec se proplétá pískem i listím. Drž se s kamarády.',
    resource: 'Nebezpečný had',
  },
  cobra: {
    name: 'Kobra strážkyně',
    icon: '🐍',
    description: 'Střeží královnu a zažene i celou skupinu. Drž se dál a použij kuš se šípem.',
    resource: 'Strážce královny',
  },
  queen: {
    name: 'Královská kobra',
    icon: '👑',
    description:
      'Důvěřuje jen tomu, kdo přemůže strážkyně a přijde s lanem. Ochočíš ji i bez stáje.',
    resource: 'Královna džungle',
  },
  palm: {
    name: 'Palma',
    icon: '🌴',
    description: 'I v písku dokáže vyrůst vysoká palma. Kmen se hodí na stavbu.',
    resource: 'Dřevo',
  },
  cactus: {
    name: 'Kaktus',
    icon: '🌵',
    description: 'Pozor na ostny. Po rozsekání se dá použít i jeho dřevnatý vnitřek.',
    resource: 'Dřevo',
  },
  jungleTree: {
    name: 'Pralesní strom',
    icon: '🌳',
    description: 'Pod korunami vysokých stromů vedou stezky hluboko do džungle.',
    resource: 'Dřevo',
  },
  horse: {
    name: 'Kůň',
    icon: '🐎',
    description:
      'Rychlý obyvatel travnatých plání s dlouhou hřívou. S lanem si získáš jeho důvěru a dovedeš ho do volné ohrady ve stáji.',
    resource: 'Divoké zvíře · lze ochočit lanem',
  },
  donkey: {
    name: 'Oslík',
    icon: '🫏',
    description:
      'Vytrvalý šedý ušáček s tmavou hřívou. Rád se pase a odpočívá. Trosečník s lanem ho může ochočit a umístit do stáje.',
    resource: 'Divoké zvíře · lze ochočit lanem',
  },
  wolf: {
    name: 'Vlk',
    icon: '🐺',
    description:
      'Šedý lovec s bystrým čenichem. Loví ostrovní zvířata a troufne si i na osamoceného člověka. Dva živí trosečníci do tří políček od sebe ho odradí.',
    resource: 'Šelma · nebezpečí pro samotáře',
  },
  bear: {
    name: 'Medvěd',
    icon: '🐻',
    description:
      'Mohutný hnědý chlupáč s pořádnými tlapami. Na lov vyráží pomalu, ale jeho útok bolí nejvíc. Držte trosečníky alespoň ve dvojici do tří políček.',
    resource: 'Šelma · silný útok',
  },
  tiger: {
    name: 'Tygr',
    icon: '🐯',
    description:
      'Pruhovaný lovec, který se umí rychle rozběhnout za kořistí. Zvířata před ním utíkají. Na lidi ve skupince dvou a více do tří políček si netroufne.',
    resource: 'Šelma · rychlý lovec',
  },
  jaguar: {
    name: 'Jaguár',
    icon: '🐆',
    description:
      'Skvrnitá šelma se tiše plíží lesem. Hledá zvěř i trosečníky, kteří se zatoulali od ostatních. Ve dvojici do tří políček budete v bezpečí.',
    resource: 'Šelma · tichý lovec',
  },
  pine: {
    name: 'Borovice',
    icon: '🌲',
    description:
      'Vysoký jehličnan, který se zabydlel na ostrově. Jednou z něj bude dřevo na první domečky.',
    resource: 'Budoucí surovina · dřevo',
  },
  oak: {
    name: 'Dub',
    icon: '🌳',
    description: 'Košatý strom s pořádně pevným kmenem. V jeho stínu si trosečníci rádi odpočinou.',
    resource: 'Budoucí surovina · dřevo',
  },
  berries: {
    name: 'Bobulový keř',
    icon: '🫐',
    description:
      'Mezi lístky vykukují červené bobule. Našim dobrodruhům se budou hodit jako první jídlo.',
    resource: 'Budoucí surovina · jídlo',
  },
  stone: {
    name: 'Kamenný výchoz',
    icon: '🪨',
    description: 'Kus pevné skály. Až budou mít osadníci nástroje, získají z něj kámen na stavění.',
    resource: 'Budoucí surovina · kámen',
  },
  iron: {
    name: 'Železná ruda',
    icon: '⛏️',
    description:
      'V šedém kameni se lesknou rezavé žilky železa. Řemeslník z něj jednou vyrobí nástroje a zbraně.',
    resource: 'Vzácný nerost · železo',
  },
  coal: {
    name: 'Uhlí',
    icon: '⚫',
    description: 'Tmavé kousky uhlí čekají ve skále. Budou se hodit do výhně v domě řemesel.',
    resource: 'Vzácný nerost · uhlí',
  },
  gold: {
    name: 'Zlatá žíla',
    icon: '🪙',
    description:
      'Podívej, zlato! Třpytivé valounky jsou na ostrově opravdu vzácné. Co z nich jednou vyrobíme?',
    resource: 'Vzácný nerost · zlato',
  },
  sheep: {
    name: 'Ovečka',
    icon: '🐑',
    description:
      'Chundelatá obyvatelka ostrova. Zatím se jen klidně prochází a hledá tu nejšťavnatější trávu.',
    resource: 'Obyvatel ostrova · zvíře',
  },
  boar: {
    name: 'Divočák',
    icon: '🐗',
    description: 'Malý lesní průzkumník. Čmuchá kolem stromů a rád se schovává v zeleném podrostu.',
    resource: 'Obyvatel ostrova · zvíře',
  },
  deer: {
    name: 'Jelen',
    icon: '🦌',
    description:
      'Opatrné lesní zvíře, kterému je nejlépe mezi stromy a na pasekách. Dospělí samci mají větvené paroží, laně a kolouši ho nemají.',
    resource: 'Obyvatel ostrova · zvíře',
  },
  hare: {
    name: 'Zajíc',
    icon: '🐇',
    description:
      'Nejplachější obyvatel ostrova. Dlouhýma ušima poslouchá každé zašustění a při prvním náznaku šelmy se rozutíká. Rychle se množí, takže je pro šelmy důležitou kořistí.',
    resource: 'Obyvatel ostrova · zvíře',
  },
  wreck: {
    name: 'Ztroskotaná loď',
    icon: '⛵',
    description:
      'Moře vyplavilo loď na písečný břeh. Tady začíná příběh deseti trosečníků a jejich nové osady.',
    resource: 'Místo příběhu · první přistání',
  },
};

export type RandomSource = (() => number) & { state: number };

export function randomFrom(seed: number): RandomSource {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.defineProperty(random, 'state', {
    get: () => state,
    set: (value: number) => {
      state = value >>> 0;
    },
  }) as RandomSource;
}

export function toWorld(x: number, y: number): { x: number; y: number } {
  return { x: ((x - y) * TILE_W) / 2, y: ((x + y) * TILE_H) / 2 - MAP_CENTER_Y };
}

export function toTile(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.round(x / TILE_W + (y + MAP_CENTER_Y) / TILE_H),
    y: Math.round((y + MAP_CENTER_Y) / TILE_H - x / TILE_W),
  };
}

export function generateWorld(seed: number, highlands = false): World {
  const random = randomFrom(seed);
  const phase = random() * Math.PI * 2;
  const tiles: Tile[] = [];
  const objects: WorldObject[] = [];
  const tileAt = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE ? tiles[y * MAP_SIZE + x] : undefined;
  const key = (x: number, y: number) => `${x},${y}`;
  const neighbours = (x: number, y: number): [number, number][] => [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
  const shuffle = <T>(list: T[]): T[] => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // 1. Base terrain: deep sea, sandy coast and grassy interior.
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const nx = (x + 0.5) / MAP_SCALE - 0.5,
        ny = (y + 0.5) / MAP_SCALE - 0.5;
      const u = (nx - 20.5) / 17.4;
      const v = (ny - 20.5) / 16.4;
      const angle = Math.atan2(v, u);
      const radius = Math.hypot(u, v);
      const coast =
        1 +
        0.065 * Math.sin(3 * angle + phase) +
        0.05 * Math.cos(5 * angle - phase) +
        0.025 * Math.sin(9 * angle + phase) +
        (highlands ? 0.1 * Math.cos(2 * angle + phase) + 0.055 * Math.sin(7 * angle) : 0);
      const terrain: Terrain = radius > coast ? 'sea' : radius > coast - 0.12 ? 'sand' : 'grass';
      tiles.push({ x, y, terrain, variant: Math.floor(random() * 4) });
    }
  }

  // 2. Coastal shallows: sea tiles bordering land become shallow water.
  for (const tile of tiles) {
    if (tile.terrain !== 'sea') continue;
    let adjacent = false;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 2) continue;
        const terrain = tileAt(tile.x + dx, tile.y + dy)?.terrain;
        if (terrain === 'sand' || terrain === 'grass') adjacent = true;
      }
    if (adjacent) tile.terrain = 'shallows';
  }

  // 3. Ponds: a few lakes scattered across the interior.
  const ponds: { x: number; y: number; rx: number; ry: number }[] = [];
  const pondCount = 2 + Math.floor(random() * 2); // 2–3 lakes
  for (let attempt = 0; ponds.length < pondCount && attempt < 80; attempt++) {
    const cx = 12 + random() * (MAP_SIZE - 24);
    const cy = 14 + random() * (MAP_SIZE - 28);
    const rx = 2 + random() * 3;
    const ry = 1.6 + random() * 2.4;
    // The ellipse plus a two-tile margin must sit entirely on dry grass.
    let ok = true;
    for (let y = Math.floor(cy - ry) - 2; y <= Math.ceil(cy + ry) + 2 && ok; y++) {
      for (let x = Math.floor(cx - rx) - 2; x <= Math.ceil(cx + rx) + 2 && ok; x++) {
        const t = tileAt(x, y);
        if (!t || t.terrain !== 'grass') {
          ok = false;
          break;
        }
      }
    }
    if (!ok) continue;
    if (ponds.some((p) => Math.hypot(p.x - cx, p.y - cy) < p.rx + p.ry + rx + ry + 4)) continue;
    ponds.push({ x: cx, y: cy, rx, ry });
  }
  for (const pond of ponds)
    for (const tile of tiles) {
      if ((tile.x - pond.x) ** 2 / pond.rx ** 2 + (tile.y - pond.y) ** 2 / pond.ry ** 2 < 1)
        tile.terrain = 'pond';
    }

  // 4. Pond shallows: dry land bordering a lake becomes shallow water.
  for (const tile of tiles) {
    if (tile.terrain !== 'grass' && tile.terrain !== 'sand') continue;
    if (neighbours(tile.x, tile.y).some(([x, y]) => tileAt(x, y)?.terrain === 'pond'))
      tile.terrain = 'shallows';
  }

  // 5. Streams: continuous shallow-water paths linking lakes to the sea or to each other.
  const inPond = (pond: { x: number; y: number; rx: number; ry: number }, x: number, y: number) =>
    (x - pond.x) ** 2 / pond.rx ** 2 + (y - pond.y) ** 2 / pond.ry ** 2 < 1;
  const passable = (x: number, y: number) => {
    const t = tileAt(x, y)?.terrain;
    return t === 'grass' || t === 'sand' || t === 'shallows';
  };
  const carve = (
    fromX: number,
    fromY: number,
    goal: (x: number, y: number) => boolean,
  ): boolean => {
    const queue: [number, number][] = [[fromX, fromY]];
    const parents = new Map<string, [number, number] | null>([[key(fromX, fromY), null]]);
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const start = Math.floor(random() * 4);
    let reached: [number, number] | null = null;
    for (let i = 0; i < queue.length; i++) {
      const [cx, cy] = queue[i];
      if (goal(cx, cy)) {
        reached = [cx, cy];
        break;
      }
      for (let k = 0; k < 4; k++) {
        const [dx, dy] = dirs[(start + k) % 4];
        const nx = cx + dx,
          ny = cy + dy,
          nk = key(nx, ny);
        if (parents.has(nk) || !passable(nx, ny)) continue;
        parents.set(nk, [cx, cy]);
        queue.push([nx, ny]);
      }
    }
    if (!reached) return false;
    let step: [number, number] | null = reached;
    while (step) {
      tiles[step[1] * MAP_SIZE + step[0]].terrain = 'shallows';
      step = parents.get(key(step[0], step[1])) ?? null;
    }
    return true;
  };
  const seaShallows = (x: number, y: number) =>
    tileAt(x, y)?.terrain === 'shallows' &&
    neighbours(x, y).some(([nx, ny]) => tileAt(nx, ny)?.terrain === 'sea');
  const pondEdge = (
    pond: { x: number; y: number; rx: number; ry: number },
    toward: { x: number; y: number },
  ): [number, number] | null => {
    let best: [number, number] | null = null,
      bestD = Infinity;
    for (const tile of tiles) {
      if (tile.terrain !== 'shallows') continue;
      if (
        !neighbours(tile.x, tile.y).some(
          ([x, y]) => tileAt(x, y)?.terrain === 'pond' && inPond(pond, x, y),
        )
      )
        continue;
      const d = (tile.x - toward.x) ** 2 + (tile.y - toward.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [tile.x, tile.y];
      }
    }
    return best;
  };
  if (ponds.length) {
    // The first lake drains toward the sea; the rest link back to an earlier lake.
    let coast: { x: number; y: number } | null = null,
      coastD = Infinity;
    for (const tile of tiles) {
      if (!seaShallows(tile.x, tile.y)) continue;
      const d = (tile.x - ponds[0].x) ** 2 + (tile.y - ponds[0].y) ** 2;
      if (d < coastD) {
        coastD = d;
        coast = { x: tile.x, y: tile.y };
      }
    }
    for (let i = 0; i < ponds.length; i++) {
      if (i === 0) {
        const start = pondEdge(ponds[0], coast ?? { x: MAP_SIZE / 2, y: MAP_SIZE / 2 });
        if (start) carve(start[0], start[1], (x, y) => seaShallows(x, y));
      } else {
        const start = pondEdge(ponds[i], ponds[0]);
        if (start)
          carve(start[0], start[1], (x, y) =>
            neighbours(x, y).some(
              ([nx, ny]) => tileAt(nx, ny)?.terrain === 'pond' && inPond(ponds[0], nx, ny),
            ),
          );
      }
    }
  }

  const occupied = new Set<string>();
  if (highlands) {
    const peaks = [
      [MAP_SIZE * 0.39, MAP_SIZE * 0.35],
      [MAP_SIZE * 0.62, MAP_SIZE * 0.47],
      [MAP_SIZE * 0.46, MAP_SIZE * 0.65],
    ].map(([x, y], i) => ({
      x: x + 5 * Math.cos(phase + i * 2),
      y: y + 5 * Math.sin(phase + i * 2),
      radius: 11 + i * 2,
    }));
    for (const tile of tiles) {
      if (tile.terrain !== 'grass') continue;
      const height = Math.max(
        ...peaks.map(
          ({ x, y, radius }) => 1 - Math.hypot(tile.x - x, (tile.y - y) * 1.15) / radius,
        ),
      );
      tile.elevation = height > 0.7 ? 3 : height > 0.42 ? 2 : height > 0.12 ? 1 : 0;
      if (tile.elevation === 3) occupied.add(key(tile.x, tile.y));
    }
  }
  const add = (tile: Tile, kind: Species, category: Category) => {
    const object: WorldObject = {
      id: `${kind}-${tile.x}-${tile.y}`,
      kind,
      category,
      x: tile.x,
      y: tile.y,
      variant: Math.floor(random() * 3),
    };
    if (category === 'animals' || category === 'predators') {
      object.sex = objects.filter((o) => o.kind === kind).length % 2 ? 'female' : 'male';
      object.age = juvenileAge(kind);
    }
    if (category === 'berries') {
      object.berries = 3 + Math.floor(random() * (BERRY_MAX - 2));
    }
    if (category === 'trees') object.trunkHeight = trunkHeight(object);
    if (category === 'animals' || category === 'predators') object.size = bodySize(object);
    if (category === 'minerals') object.ore = MINERAL_MAX;
    objects.push(object);
    occupied.add(`${tile.x},${tile.y}`);
    return object;
  };
  const grasses = tiles.filter((tile) => tile.terrain === 'grass');

  // 6. Vegetation: trees and rocks cluster near neighbours of the same kind,
  //    while a low base chance still leaves the odd isolated specimen.
  const nearCount = (x: number, y: number, placed: Set<string>, radius: number) => {
    let n = 0;
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        if (!dx && !dy) continue;
        if (placed.has(key(x + dx, y + dy))) n++;
      }
    return n;
  };
  const trees = new Set<string>();
  for (const tile of shuffle(grasses)) {
    if (occupied.has(key(tile.x, tile.y))) continue;
    const forest = highlands && (tile.elevation ?? 0) > 0 ? 0.015 : 0.05;
    if (random() < forest + nearCount(tile.x, tile.y, trees, 2) * 0.1) {
      add(tile, random() < 0.6 ? 'pine' : 'oak', 'trees');
      trees.add(key(tile.x, tile.y));
    }
  }
  const rocks = new Set<string>();
  for (const tile of shuffle(grasses)) {
    if (occupied.has(key(tile.x, tile.y))) continue;
    const rockChance = highlands ? 0.06 + (tile.elevation ?? 0) * 0.11 : 0.025;
    if (random() < rockChance + nearCount(tile.x, tile.y, rocks, 2) * 0.08) {
      const stone = random() < (highlands ? 0.46 : 0.68);
      add(
        tile,
        stone ? 'stone' : (['iron', 'coal', 'gold'] as const)[Math.floor(random() * 3)],
        stone ? 'rocks' : 'minerals',
      );
      rocks.add(key(tile.x, tile.y));
    }
  }
  for (const tile of shuffle(grasses)) {
    if (occupied.has(key(tile.x, tile.y))) continue;
    if (random() < 0.04) add(tile, 'berries', 'berries');
  }
  for (const tile of shuffle(grasses)) {
    if (occupied.has(key(tile.x, tile.y))) continue;
    if (random() > 0.975)
      add(
        tile,
        (['sheep', 'boar', 'deer', 'hare', 'hare', 'horse', 'donkey'] as const)[
          Math.floor(random() * 7)
        ],
        'animals',
      );
  }

  // Every map contains all resources and animals, including unlucky random seeds.
  const required: [Species, Category, number][] = [
    ['pine', 'trees', 5],
    ['oak', 'trees', 5],
    ['berries', 'berries', 8],
    ['stone', 'rocks', 8],
    ['iron', 'minerals', 3],
    ['coal', 'minerals', 3],
    ['gold', 'minerals', 2],
    ['sheep', 'animals', 4],
    ['boar', 'animals', 3],
    ['deer', 'animals', 3],
    ['hare', 'animals', 6],
    ['horse', 'animals', 4],
    ['donkey', 'animals', 4],
  ];
  for (const [kind, category, minimum] of required) {
    let count = objects.filter((object) => object.kind === kind).length;
    for (let attempt = 0; count < minimum && attempt < grasses.length * 2; attempt++) {
      const tile = grasses[Math.floor(random() * grasses.length)];
      if (occupied.has(`${tile.x},${tile.y}`)) continue;
      add(tile, kind, category);
      count++;
    }
  }
  const beach = tiles
    .filter((tile) => tile.terrain === 'sand' && tile.y > 26 * MAP_SCALE && tile.x < 21 * MAP_SCALE)
    .sort(
      (a, b) =>
        (a.x - 12 * MAP_SCALE) ** 2 +
        (a.y - 33 * MAP_SCALE) ** 2 -
        ((b.x - 12 * MAP_SCALE) ** 2 + (b.y - 33 * MAP_SCALE) ** 2),
    )[0];
  const landing =
    beach ??
    (highlands
      ? tiles.find((tile) => tile.terrain === 'sand' && !occupied.has(key(tile.x, tile.y)))
      : undefined);
  if (landing) add(landing, 'wreck', 'landmarks');
  // Each predator species starts with a male and female on neighbouring free land.
  for (const kind of ['wolf', 'bear', 'tiger', 'jaguar'] as const) {
    const free = (tile: Tile | undefined) =>
      tile?.terrain === 'grass' &&
      !occupied.has(`${tile.x},${tile.y}`) &&
      (!beach || Math.hypot(tile.x - beach.x, tile.y - beach.y) >= 14);
    const pairs = grasses
      .filter(free)
      .map((tile) => ({
        tile,
        mate: [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]
          .map(([dx, dy]) => tileAt(tile.x + dx, tile.y + dy))
          .find(free),
      }))
      .filter((pair) => pair.mate);
    const pair = pairs[Math.floor(random() * pairs.length)];
    if (pair)
      for (const tile of [pair.tile, pair.mate!]) {
        add(tile, kind, 'predators');
      }
  }
  // Keep the ship's gold supply attainable even on resource-poor seeds.
  const goldForVoyage = VOYAGE_SUPPLIES.goldBrick * RECIPES.goldBrick.inputs.gold;
  const missingGoldVeins =
    Math.ceil(goldForVoyage / MINERAL_MAX) -
    objects.filter((object) => object.kind === 'gold').length;
  if (missingGoldVeins > 0) {
    const freeGrass = shuffle(grasses.filter((tile) => !occupied.has(key(tile.x, tile.y))));
    for (const tile of freeGrass.slice(0, missingGoldVeins)) add(tile, 'gold', 'minerals');
  }
  return { seed, highlands, tiles, objects, tileAt };
}
