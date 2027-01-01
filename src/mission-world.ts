import { ISLAND_KINDS, type AnimalKind } from './animal-rules';
import { bodySize } from './body-size';
import { MINERAL_MAX } from './minerals';
import { isSeaMission, type MissionId } from './missions';
import { type Cell, key } from './settlers';
import {
  MAP_SIZE,
  ANIMAL_ADULT_AGE,
  randomFrom,
  type World,
  type Species,
  type Category,
  type Tile,
} from './world';

export function immigrants(id?: MissionId): AnimalKind[] | undefined {
  if (id === 1) return ISLAND_KINDS.filter((k) => k !== 'jaguar' && k !== 'tiger');
  if (id === 3) return ['snake', 'fennec', 'camel', 'vulture'];
  if (id === 4) return ['snake', 'tiger', 'jaguar'];
  if (id === 5) return ['hare', 'wolf'];
  if (id === 6) return ['snake', 'boar', 'hare'];
  if (id === 7) return [];
}
const distance = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);

/** Rebuild terrain deterministically before restoring any saved objects or player edits. */
export function shapeIsland(world: World, id: MissionId) {
  if (id === 1) {
    world.objects = world.objects.filter((o) => o.kind !== 'jaguar' && o.kind !== 'tiger');
    return;
  }
  if (isSeaMission(id)) return;
  const wreck = world.objects.find((o) => o.kind === 'wreck')!;
  const random = randomFrom(world.seed + id);
  const grass = world.tiles.filter((t) => t.terrain === 'grass');
  const score = (cell: Cell) =>
    id === 3 || id === 5 || id === 6
      ? Math.abs(distance(cell, wreck) - 10)
      : distance(cell, { x: MAP_SIZE / 2, y: MAP_SIZE / 2 });
  const center =
    grass
      .filter((t) => {
        for (let i = -5; i <= 5; i++)
          for (let j = -5; j <= 5; j++)
            if (world.tileAt(t.x + i, t.y + j)?.terrain !== 'grass') return false;
        return true;
      })
      .sort((a, b) => score(a) - score(b))[0] ?? grass[0];
  const desert = id === 3;
  const clearing = desert ? 7 : 6;
  world.objects = world.objects.filter(
    (o) =>
      o === wreck ||
      (distance(o, center) > clearing &&
        (o.category === 'rocks' ||
          o.category === 'minerals' ||
          (!desert && o.category === 'berries'))),
  );
  const taken = new Set(world.objects.map(key));
  function put(cell: Cell, kind: Species, category: Category) {
    if (taken.has(key(cell))) return;
    taken.add(key(cell));
    const animal = category === 'animals' || category === 'predators';
    world.objects.push({
      id: kind + '-' + cell.x + '-' + cell.y,
      x: cell.x,
      y: cell.y,
      kind,
      category,
      variant: Math.floor(random() * 3),
      ...(animal
        ? {
            age: ANIMAL_ADULT_AGE,
            sex:
              kind === 'queen' || world.objects.filter((o) => o.kind === kind).length % 2
                ? ('female' as const)
                : ('male' as const),
            size: bodySize({ kind }),
          }
        : {}),
      ...(category === 'minerals' ? { ore: MINERAL_MAX } : {}),
      ...(category === 'trees'
        ? { trunkHeight: kind === 'cactus' ? 0.25 : kind === 'palm' ? 2.4 : 2.7 }
        : {}),
    });
  }
  if (id >= 5) {
    // Keep a clearing for the workshops or the last battle. Never flood existing objects.
    const empty = grass.filter(
      (t) => !taken.has(key(t)) && distance(t, center) > 6 && distance(t, wreck) > 6,
    );
    for (const t of empty) {
      const ridge = Math.sin(t.x * 0.43 + t.y * 0.12) + Math.cos(t.y * 0.38);
      if (id === 6 && ridge > 0.95) {
        t.terrain = 'shallows';
        continue;
      }
      if (id === 5 && ridge > 1.3 && random() < 0.5) put(t, 'stone', 'rocks');
      else if (random() < (id === 5 ? 0.06 : id === 6 ? 0.15 : 0.12))
        put(t, id === 6 ? 'jungleTree' : 'pine', 'trees');
    }
    const scatter = (kind: Species, category: Category, count: number) => {
      const cells = empty.filter((t) => t.terrain === 'grass' && !taken.has(key(t)));
      for (let i = 0; i < count && cells.length; i++)
        put(cells.splice(Math.floor(random() * cells.length), 1)[0], kind, category);
    };
    if (id !== 7) {
      for (const [x, y, kind] of [
        [-5, -3, 'pine'],
        [4, 3, 'pine'],
        [5, -2, 'stone'],
        [-4, 3, 'stone'],
        [0, -5, 'stone'],
      ] as const)
        put({ x: center.x + x, y: center.y + y }, kind, kind === 'stone' ? 'rocks' : 'trees');
      scatter('hare', 'animals', 10);
    }
    if (id === 5) {
      put({ x: center.x + 4, y: center.y + 1 }, 'poison', 'minerals');
      scatter('poison', 'minerals', 9);
      scatter('wolf', 'predators', 2);
    } else if (id === 6) {
      put({ x: center.x + 4, y: center.y - 4 }, 'snake', 'predators');
      scatter('boar', 'animals', 6);
      scatter('snake', 'predators', 12);
    } else {
      put(center, 'wizard', 'predators');
      put({ x: center.x - 2, y: center.y + 2 }, 'polarBear', 'predators');
      for (const [x, y] of [
        [-4, -2],
        [3, 2],
        [0, 5],
      ])
        put({ x: center.x + x, y: center.y + y }, 'bandit', 'predators');
      scatter('poison', 'minerals', 7);
    }
    return;
  }
  const adjacentPond = (t: Tile) =>
    [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
    ].some(([x, y]) => world.tileAt(t.x + x, t.y + y)?.terrain === 'pond');
  if (desert) {
    for (const t of grass) {
      if (distance(t, center) > 7 && !adjacentPond(t)) t.terrain = 'sand';
      if (distance(t, center) > 7 && random() < 0.014)
        put(t, random() < 0.58 ? 'cactus' : 'palm', 'trees');
    }
    // A small spring and a clear building site, with a supply of timber and ore on the rim.
    for (const t of grass) {
      const d = Math.hypot(t.x - center.x + 3, t.y - center.y + 3);
      if (d < 2.1) t.terrain = d < 1.3 ? 'pond' : 'shallows';
    }
    const rim = grass.filter(
      (t) =>
        distance(t, center) >= 5.4 &&
        distance(t, center) < 6.7 &&
        t.terrain === 'grass' &&
        !taken.has(key(t)),
    );
    for (const kind of [
      'iron',
      'coal',
      'palm',
      'stone',
      'stone',
      'palm',
      'stone',
      'palm',
      'stone',
      'palm',
      'stone',
      'palm',
    ] as const) {
      const tile = rim.splice(Math.floor(random() * rim.length), 1)[0];
      if (tile)
        put(tile, kind, kind === 'palm' ? 'trees' : kind === 'stone' ? 'rocks' : 'minerals');
    }
  } else {
    for (const t of grass)
      if (distance(t, center) > clearing && distance(t, wreck) > 6 && random() < 0.32)
        put(t, random() < 0.85 ? 'jungleTree' : 'palm', 'trees');
    put(center, 'queen', 'predators');
    for (const [x, y] of [
      [-2, 1],
      [2, 1],
      [0, -2],
    ])
      put({ x: center.x + x, y: center.y + y }, 'cobra', 'predators');
  }
  const habitat = grass.filter(
    (t) => !taken.has(key(t)) && distance(t, center) > clearing && distance(t, wreck) > 10,
  );
  const populate = (kind: Species, n: number, category: Category) => {
    for (let i = 0; i < n && habitat.length; i++)
      put(habitat.splice(Math.floor(random() * habitat.length), 1)[0], kind, category);
  };
  if (desert) {
    populate('camel', 8, 'animals');
    populate('fennec', 12, 'animals');
    populate('vulture', 6, 'animals');
  } else {
    populate('tiger', 2, 'predators');
    populate('jaguar', 2, 'predators');
  }
  populate('snake', desert ? 5 : 9, 'predators');
}
