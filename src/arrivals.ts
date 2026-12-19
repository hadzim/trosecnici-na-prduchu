import { findPathMatching, key, walkable, type Settler } from './settlers';
import { randomFrom, type World } from './world';

const profiles = [
  { name: 'Eliška', appearance: 'blue-dress', color: 0x4e8cc5 },
  { name: 'Vojta', appearance: 'blond-shirt', color: 0x6da052 },
  { name: 'Tereza', appearance: 'brown-shorts', color: 0xbf844e },
  { name: 'Matěj', appearance: 'blond-shirt', color: 0x467c9c },
  { name: 'Sára', appearance: 'red-dress', color: 0xb54b79 },
  { name: 'Jakub', appearance: 'blond-shirt', color: 0xc07745 },
  { name: 'Klárka', appearance: 'pink-dress', color: 0xa579bb },
  { name: 'Ondra', appearance: 'blond-shirt', color: 0x469083 },
  { name: 'Ema', appearance: 'blue-dress', color: 0x627bb6 },
  { name: 'Adam', appearance: 'blond-shirt', color: 0xb95d63 },
  { name: 'Julie', appearance: 'brown-shorts', color: 0x8d79b5 },
  { name: 'Filip', appearance: 'blond-shirt', color: 0xa09548 },
] as const;
const stories = [
  'Moře vyplavilo na břeh malý vor. Teď začíná nový život mezi trosečníky.',
  'Na ostrov doplula loďka s potrhanou plachtou a mapou plnou skvrn od mořské vody.',
  'Po dlouhém putování konečně zahlédl člověk z člunu světla ostrovní osady.',
];

export function createArrival(
  world: World,
  blocked: Set<string>,
  people: Settler[],
  year: number,
  lives?: number,
): Settler | undefined {
  const wreck = world.objects.find((object) => object.kind === 'wreck');
  if (!wreck) return;
  const candidates = world.tiles
    .filter(
      (tile) => (tile.terrain === 'grass' || tile.terrain === 'sand') && !blocked.has(key(tile)),
    )
    .sort(
      (a, b) => Math.hypot(a.x - wreck.x, a.y - wreck.y) - Math.hypot(b.x - wreck.x, b.y - wreck.y),
    );
  const anchor = candidates[0];
  if (!anchor) return;

  const occupied = new Set(
    [...people, ...world.objects].map((actor) =>
      key({ x: Math.round(actor.x), y: Math.round(actor.y) }),
    ),
  );
  const open = new Set(candidates.filter((tile) => !occupied.has(key(tile))).map(key));
  if (!open.size) return;
  const path = findPathMatching(world, blocked, anchor, 1.5, (tile) => open.has(key(tile)));
  const landing =
    path?.at(-1) ??
    (open.has(key(anchor)) ? anchor : candidates.find((tile) => open.has(key(tile))));
  if (!landing || !walkable(world, blocked, landing)) return;

  const random = randomFrom((world.seed ^ Math.imul(year, 0x9e3779b9)) >>> 0);
  const names = new Set(people.map((person) => person.name));
  const available = profiles.filter((profile) => !names.has(profile.name));
  const choices = available.length ? available : profiles;
  const profile = choices[Math.floor(random() * choices.length)];
  const spawn = { x: landing.x, y: landing.y };
  return {
    ...profile,
    ...spawn,
    id: `arrival-${year}`,
    name: available.length ? profile.name : `${profile.name} ${year}`,
    description: stories[Math.floor(random() * stories.length)],
    lives,
    size: 1.5,
    health: 100,
    inventory: [],
    path: [],
    spawn,
  };
}
