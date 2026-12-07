import { days, JUVENILE } from './game-time';
import { MINERAL_MAX } from './minerals';
import { bodySize, trunkHeight } from './body-size';
export const MAP_SCALE = 2;
export const MAP_SIZE = 42 * MAP_SCALE;
export const TILE_W = 80;
export const TILE_H = 40;
export const MAP_CENTER_Y = (MAP_SIZE - 1) * TILE_H / 2;

export type Terrain = 'sea' | 'shallows' | 'sand' | 'grass' | 'pond';
export type Category = 'trees' | 'berries' | 'rocks' | 'minerals' | 'animals' | 'predators' | 'landmarks';
export type PredatorKind = 'wolf' | 'bear' | 'tiger' | 'jaguar';
export const ANIMAL_ADULT_AGE=JUVENILE;
export type Species = 'pine' | 'oak' | 'berries' | 'stone' | 'iron' | 'coal' | 'gold' | 'sheep' | 'boar' | 'deer' | 'wreck' | PredatorKind;
export interface Tile { x: number; y: number; terrain: Terrain; variant: number }
export interface WorldObject { ore?:number; size?:number; trunkHeight?:number; id: string; kind: Species; category: Category; x: number; y: number; variant: number; health?: number; sex?:'male'|'female'; age?:number; motherId?:string }
export interface World { seed: number; tiles: Tile[]; objects: WorldObject[]; tileAt: (x: number, y: number) => Tile | undefined }

const ANIMAL_NAMES:Partial<Record<Species,{male:string;female:string;baby:string}>>={
  deer:{male:'Jelen',female:'Laň',baby:'Kolouch'},
  sheep:{male:'Beran',female:'Ovečka',baby:'Jehně'},
  boar:{male:'Divočák',female:'Bachyně',baby:'Sele'},
  wolf:{male:'Vlk',female:'Vlčice',baby:'Vlče'},
  bear:{male:'Medvěd',female:'Medvědice',baby:'Medvídě'},
  tiger:{male:'Tygr',female:'Tygřice',baby:'Tygří mládě'},
  jaguar:{male:'Jaguár',female:'Samice jaguára',baby:'Mládě jaguára'},
};
export function objectName(object:WorldObject) {
  const names=ANIMAL_NAMES[object.kind];
  return names?((object.age??ANIMAL_ADULT_AGE)<ANIMAL_ADULT_AGE?names.baby:object.sex==='female'?names.female:names.male):SPECIES[object.kind].name;
}

export const CATEGORIES: { id: Category; name: string; icon: string }[] = [
  { id: 'trees', name: 'Stromy', icon: '🌲' },
  { id: 'berries', name: 'Keře s bobulemi', icon: '🫐' },
  { id: 'rocks', name: 'Kámen', icon: '🪨' },
  { id: 'minerals', name: 'Vzácné nerosty', icon: '💎' },
  { id: 'animals', name: 'Zvířata', icon: '🐑' },
  { id: 'predators', name: 'Šelmy', icon: '🐺' },
];

export const SPECIES: Record<Species, { name: string; icon: string; description: string; resource: string }> = {
  wolf: { name: 'Vlk', icon: '🐺', description: 'Šedý lovec s bystrým čenichem. Loví ostrovní zvířata a troufne si i na osamoceného člověka. Dva živí trosečníci do tří políček od sebe ho odradí.', resource: 'Šelma · nebezpečí pro samotáře' },
  bear: { name: 'Medvěd', icon: '🐻', description: 'Mohutný hnědý chlupáč s pořádnými tlapami. Na lov vyráží pomalu, ale jeho útok bolí nejvíc. Držte trosečníky alespoň ve dvojici do tří políček.', resource: 'Šelma · silný útok' },
  tiger: { name: 'Tygr', icon: '🐯', description: 'Pruhovaný lovec, který se umí rychle rozběhnout za kořistí. Zvířata před ním utíkají. Na lidi ve skupince dvou a více do tří políček si netroufne.', resource: 'Šelma · rychlý lovec' },
  jaguar: { name: 'Jaguár', icon: '🐆', description: 'Skvrnitá šelma se tiše plíží lesem. Hledá zvěř i trosečníky, kteří se zatoulali od ostatních. Ve dvojici do tří políček budete v bezpečí.', resource: 'Šelma · tichý lovec' },
  pine: { name: 'Borovice', icon: '🌲', description: 'Vysoký jehličnan, který se zabydlel na ostrově. Jednou z něj bude dřevo na první domečky.', resource: 'Budoucí surovina · dřevo' },
  oak: { name: 'Dub', icon: '🌳', description: 'Košatý strom s pořádně pevným kmenem. V jeho stínu si trosečníci rádi odpočinou.', resource: 'Budoucí surovina · dřevo' },
  berries: { name: 'Bobulový keř', icon: '🫐', description: 'Mezi lístky vykukují červené bobule. Našim dobrodruhům se budou hodit jako první jídlo.', resource: 'Budoucí surovina · jídlo' },
  stone: { name: 'Kamenný výchoz', icon: '🪨', description: 'Kus pevné skály. Až budou mít osadníci nástroje, získají z něj kámen na stavění.', resource: 'Budoucí surovina · kámen' },
  iron: { name: 'Železná ruda', icon: '⛏️', description: 'V šedém kameni se lesknou rezavé žilky železa. Řemeslník z něj jednou vyrobí nástroje a zbraně.', resource: 'Vzácný nerost · železo' },
  coal: { name: 'Uhlí', icon: '⚫', description: 'Tmavé kousky uhlí čekají ve skále. Budou se hodit do výhně v domě řemesel.', resource: 'Vzácný nerost · uhlí' },
  gold: { name: 'Zlatá žíla', icon: '🪙', description: 'Podívej, zlato! Třpytivé valounky jsou na ostrově opravdu vzácné. Co z nich jednou vyrobíme?', resource: 'Vzácný nerost · zlato' },
  sheep: { name: 'Ovečka', icon: '🐑', description: 'Chundelatá obyvatelka ostrova. Zatím se jen klidně prochází a hledá tu nejšťavnatější trávu.', resource: 'Obyvatel ostrova · zvíře' },
  boar: { name: 'Divočák', icon: '🐗', description: 'Malý lesní průzkumník. Čmuchá kolem stromů a rád se schovává v zeleném podrostu.', resource: 'Obyvatel ostrova · zvíře' },
  deer: { name: 'Jelen', icon: '🦌', description: 'Opatrné lesní zvíře, kterému je nejlépe mezi stromy a na pasekách. Dospělí samci mají větvené paroží, laně a kolouši ho nemají.', resource: 'Obyvatel ostrova · zvíře' },
  wreck: { name: 'Ztroskotaná loď', icon: '⛵', description: 'Moře vyplavilo loď na písečný břeh. Tady začíná příběh osmi trosečníků a jejich nové osady.', resource: 'Místo příběhu · první přistání' },
};

export function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function toWorld(x: number, y: number): { x: number; y: number } {
  return { x: (x - y) * TILE_W / 2, y: (x + y) * TILE_H / 2 - MAP_CENTER_Y };
}

export function toTile(x: number, y: number): { x: number; y: number } {
  return { x: Math.round(x / TILE_W + (y + MAP_CENTER_Y) / TILE_H), y: Math.round((y + MAP_CENTER_Y) / TILE_H - x / TILE_W) };
}

export function generateWorld(seed: number): World {
  const random = randomFrom(seed);
  const phase = random() * Math.PI * 2;
  const tiles: Tile[] = [];
  const objects: WorldObject[] = [];
  const tileAt = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE ? tiles[y * MAP_SIZE + x] : undefined;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const nx = (x + .5) / MAP_SCALE - .5, ny = (y + .5) / MAP_SCALE - .5;
      const u = (nx - 20.5) / 17.4;
      const v = (ny - 20.5) / 16.4;
      const angle = Math.atan2(v, u);
      const radius = Math.hypot(u, v);
      const coast = 1 + .065 * Math.sin(3 * angle + phase) + .05 * Math.cos(5 * angle - phase) + .025 * Math.sin(9 * angle + phase);
      let terrain: Terrain = radius > coast ? 'sea' : radius > coast - .12 ? 'sand' : 'grass';
      if (terrain === 'grass' && Math.hypot((nx - 15) / 2.4, (ny - 15) / 1.8) < 1) terrain = 'pond';
      tiles.push({ x, y, terrain, variant: Math.floor(random() * 4) });
    }
  }
  for (const tile of tiles) {
    if (tile.terrain !== 'sea') continue;
    let adjacent = false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 2) continue;
      const terrain = tileAt(tile.x + dx, tile.y + dy)?.terrain;
      if (terrain === 'sand' || terrain === 'grass') adjacent = true;
    }
    if (adjacent) tile.terrain = 'shallows';
  }

  const add = (tile: Tile, kind: Species, category: Category) => {
    const object:WorldObject={id:`${kind}-${tile.x}-${tile.y}`,kind,category,x:tile.x,y:tile.y,variant:Math.floor(random()*3)};
    if(category==='animals'||category==='predators'){object.sex=objects.filter(o=>o.kind===kind).length%2?'female':'male';object.age=ANIMAL_ADULT_AGE;}
    if(category==='trees')object.trunkHeight=trunkHeight(object);
    if(category==='animals'||category==='predators')object.size=bodySize(object);
    if(category==='minerals')object.ore=MINERAL_MAX;
    objects.push(object);return object;
  };
  const grasses = tiles.filter(tile => tile.terrain === 'grass');
  for (const tile of grasses) {
    const x = (tile.x + .5) / MAP_SCALE - .5, y = (tile.y + .5) / MAP_SCALE - .5;
    // Two denser groves leave room in the centre for the future settlement.
    const forest = Math.exp(-((x - 12) ** 2 + (y - 24) ** 2) / 55) + Math.exp(-((x - 28) ** 2 + (y - 15) ** 2) / 65);
    const chance = random();
    if (chance < .10 + forest * .32) add(tile, random() < .62 ? 'pine' : 'oak', 'trees');
    else if (chance < .145 + forest * .32) add(tile, 'berries', 'berries');
    else if (chance < .177 + forest * .32) add(tile, 'stone', 'rocks');
    else if (chance < .19 + forest * .32) add(tile, (['iron', 'coal', 'gold'] as const)[Math.floor(random() * 3)], 'minerals');
    else if (chance > .98) add(tile, (['sheep', 'boar', 'deer'] as const)[Math.floor(random() * 3)], 'animals');
  }
  // Every map contains all resources and animals, including unlucky random seeds.
  const required: [Species, Category, number][] = [['pine', 'trees', 5], ['oak', 'trees', 5], ['berries', 'berries', 8], ['stone', 'rocks', 8], ['iron', 'minerals', 3], ['coal', 'minerals', 3], ['gold', 'minerals', 2], ['sheep', 'animals', 4], ['boar', 'animals', 3], ['deer', 'animals', 3]];
  const occupied = new Set(objects.map(object => `${object.x},${object.y}`));
  for (const [kind, category, minimum] of required) {
    let count = objects.filter(object => object.kind === kind).length;
    for (let attempt = 0; count < minimum && attempt < grasses.length * 2; attempt++) {
      const tile = grasses[Math.floor(random() * grasses.length)];
      const key = `${tile.x},${tile.y}`;
      if (occupied.has(key)) continue;
      add(tile, kind, category);
      occupied.add(key);
      count++;
    }
  }
  const beach = tiles.filter(tile => tile.terrain === 'sand' && tile.y > 26 * MAP_SCALE && tile.x < 21 * MAP_SCALE).sort((a, b) => (a.x - 12 * MAP_SCALE) ** 2 + (a.y - 33 * MAP_SCALE) ** 2 - ((b.x - 12 * MAP_SCALE) ** 2 + (b.y - 33 * MAP_SCALE) ** 2))[0];
  if (beach) add(beach, 'wreck', 'landmarks');
  // Each predator species starts with a male and female on neighbouring free land.
  for (const kind of ['wolf', 'bear', 'tiger', 'jaguar'] as const) {
    const free=(tile:Tile|undefined)=>tile?.terrain==='grass'&&!occupied.has(`${tile.x},${tile.y}`)&&(!beach||Math.hypot(tile.x-beach.x,tile.y-beach.y)>=14);
    const pairs=grasses.filter(free).map(tile=>({tile,mate:[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy])=>tileAt(tile.x+dx,tile.y+dy)).find(free)})).filter(pair=>pair.mate);
    const pair=pairs[Math.floor(random()*pairs.length)];
    if(pair)for(const tile of [pair.tile,pair.mate!]){add(tile,kind,'predators');occupied.add(`${tile.x},${tile.y}`);}
  }
  return { seed, tiles, objects, tileAt };
}
