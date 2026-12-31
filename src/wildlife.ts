import {
  ISLAND_KINDS,
  iceGuard,
  HERBIVORE_KINDS,
  isPredatorKind,
  animalTraits as rawAnimalTraits,
  type AnimalKind,
} from './animal-rules';
import { bodySize } from './body-size';
import { calendarLifeCycle, days, animalJuvenileAge as juvenileAge, POSTPARTUM } from './game-time';
import {
  findPath,
  findPathToAny,
  isCarrier,
  terrainSpeed,
  walkable,
  type Cell,
  type Settler,
} from './settlers';
import { blockTowerZones, fleeTower, inTowerZone, type TowerZone } from './tower-defense';
import {
  BERRY_GROWTH_SECONDS,
  BERRY_HUNGER,
  BERRY_MAX,
  randomFrom,
  type World,
  type WorldObject,
  type PredatorKind as WorldPredatorKind,
} from './world';
const animalTraits = (kind: Parameters<typeof rawAnimalTraits>[0]) =>
  calendarLifeCycle(rawAnimalTraits(kind));

export const GROUP_RADIUS = 3;
export const PREDATOR_SLEEP_SECONDS = days(8);
export const HEART_SECONDS = 5;
export const EAT_SECONDS = 10;
export const BERRY_SECONDS = 3;
export const GRASS_SECONDS = 5;
export const DRINK_SECONDS = 3;
export const HUNT_HUNGER = 45;
export const EAT_HUNGER = 55;
export const DRINK_THIRST = 55;
export const FLEE_FEAR = 20;
export const MIN_PREY_POPULATION = 2;
export const MATE_MAX_HUNGER = 50;
export const MATE_MAX_THIRST = 50;
export const MATE_MAX_FEAR = 5;
export const INJURY_FACTOR = 0.8;
export const ARRIVAL_SECONDS = 45;

export type AnimalState =
  | 'wandering'
  | 'foraging'
  | 'grazing'
  | 'going-water'
  | 'drinking'
  | 'hunting'
  | 'attacking'
  | 'eating'
  | 'sleeping'
  | 'fleeing'
  | 'seeking-mate'
  | 'mating';

export const isJuvenile = (object: WorldObject) =>
  (object.age ?? juvenileAge(object.kind)) < juvenileAge(object.kind);

export function isProtected(person: Settler, people: Settler[]) {
  if (person.health <= 0) return false;
  if (person.sheltered || person.tower) return true;
  const companions = people.filter(
    (other) =>
      other.id !== person.id &&
      !isCarrier(other) &&
      other.health > 0 &&
      !other.sheltered &&
      !other.tower &&
      Math.hypot(person.x - other.x, person.y - other.y) <= GROUP_RADIUS,
  );
  return companions.length >= (isCarrier(person) ? 2 : 1);
}

export interface WildlifeAgent {
  object: WorldObject;
  path: Cell[];
  state: AnimalState;
  targetId: string | null;
  foodKind: 'berries' | 'grass' | null;
  cooldown: number;
  think: number;
  eating: number;
  sleeping: number;
  grazing: number;
  drinking: number;
  breedingCooldown: number;
  hearts: number;
  pregnancy: number | null;
  hunger: number;
  thirst: number;
  fear: number;
  fatigue: number;
  starving: number;
  gone: 'eaten' | 'starved' | 'left' | null;
  random: ReturnType<typeof randomFrom>;
}

export interface WildlifeSnapshot {
  time: number;
  birthSerial: number;
  randomState: number;
  arrivals: [string, number][];
  agents: (Omit<WildlifeAgent, 'object' | 'random'> & { id: string; randomState: number })[];
}

export type WildlifeEvent =
  | { type: 'eaten' | 'hit' | 'died'; hunter: WorldObject; victimId: string }
  | { type: 'born'; baby: WorldObject }
  | { type: 'starved'; victim: WorldObject }
  | { type: 'left'; animal: WorldObject }
  | { type: 'arrived'; animal: WorldObject };

const distance = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
const rounded = (cell: Cell): Cell => ({ x: Math.round(cell.x), y: Math.round(cell.y) });
const NEIGHBOURS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const EIGHT_WAYS: [number, number][] = [...NEIGHBOURS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const DAMAGE: Record<WorldPredatorKind, number> = {
  wolf: 18,
  bear: 28,
  tiger: 22,
  jaguar: 20,
  snake: 12,
  cobra: 16,
  queen: 0,
  wizard: 16,
  bandit: 10,
  polarBear: 18,
};
const isWaterTerrain = (terrain: string | undefined) =>
  terrain === 'sea' || terrain === 'shallows' || terrain === 'pond';

export class WildlifeSimulation {
  hostileAnimals = false;
  agents: WildlifeAgent[];
  private guardZones: TowerZone[] = [];
  private birthSerial = 0;
  private random: ReturnType<typeof randomFrom>;
  private time = 0;
  private populations = new Map<string, number>();
  private berries: WorldObject[];
  private waterEdges: Cell[] = [];
  private arrivals = new Map<string, number>();

  constructor(
    private world: World,
    private people: Settler[],
    private blocked: Set<string>,
    private getGuardZones: () => TowerZone[] = () => [],
    private habitat: {
      immigration?: boolean;
      immigrants?: AnimalKind[];
      predators?: boolean;
      capacity?: () => number;
      idPrefix?: string;
      canBreed?: (object: WorldObject) => boolean;
    } = {},
  ) {
    this.random = randomFrom(world.seed ^ 0x51ed);
    this.berries = world.objects.filter((object) => object.category === 'berries');
    for (const berry of this.berries) if (berry.berries === undefined) berry.berries = BERRY_MAX;
    this.waterEdges = Array.isArray(world.tiles) ? this.findWaterEdges() : [];
    const counts = new Map<string, number>();
    this.agents = world.objects
      .filter((object) => object.category === 'animals' || object.category === 'predators')
      .map((object, index) => {
        const count = counts.get(object.kind) ?? 0;
        counts.set(object.kind, count + 1);
        object.sex ??= count % 2 ? 'female' : 'male';
        object.age ??= juvenileAge(object.kind);
        return this.makeAgent(object, index);
      });
    this.populations = this.countPopulations();
  }

  /** Síla matky roste s mláďaty v okolí; silnější zvíře pak šelma nenapadne. */
  strength(agent: WildlifeAgent): number {
    const traits = animalTraits(agent.object.kind);
    if (agent.object.sex !== 'female') return traits.strength;
    const young = this.agents.filter(
      (other) =>
        other.object.motherId === agent.object.id &&
        other.object.health! > 0 &&
        isJuvenile(other.object) &&
        distance(other.object, agent.object) <= 6,
    ).length;
    return traits.strength * Math.min(2, 1 + 0.35 * young);
  }

  snapshot(): WildlifeSnapshot {
    return {
      time: this.time,
      birthSerial: this.birthSerial,
      randomState: this.random.state,
      arrivals: [...this.arrivals],
      agents: this.agents.map(({ object, random, ...state }) => ({
        ...state,
        id: object.id,
        randomState: random.state,
      })),
    };
  }

  restore(saved: WildlifeSnapshot) {
    this.time = saved.time;
    this.birthSerial = saved.birthSerial;
    this.random.state = saved.randomState;
    this.arrivals = new Map(saved.arrivals);
    const agents = new Map(this.agents.map((agent) => [agent.object.id, agent]));
    this.agents = saved.agents.flatMap(({ id, randomState, ...state }) => {
      const agent = agents.get(id);
      if (!agent) return [];
      Object.assign(agent, state);
      agent.random.state = randomState;
      return [agent];
    });
    this.populations = this.countPopulations();
  }

  /** Vrací zvíře ze stáje zpět do divočiny. */
  adopt(object: WorldObject) {
    object.health ??= animalTraits(object.kind).maxHealth;
    const agent = this.makeAgent(object, this.agents.length + this.birthSerial);
    const previous = object as WorldObject & Partial<WildlifeAgent>;
    for (const field of [
      'hunger',
      'thirst',
      'fear',
      'fatigue',
      'pregnancy',
      'breedingCooldown',
    ] as const)
      if (previous[field] !== undefined) (agent as any)[field] = previous[field];
    agent.state = 'wandering';
    this.agents.push(agent);
    this.populations = this.countPopulations();
    return agent;
  }
  refreshHabitat() {
    this.berries = this.world.objects.filter((object) => object.category === 'berries');
    this.waterEdges = this.findWaterEdges();
  }

  update(dt: number): WildlifeEvent[] {
    this.guardZones = this.hostileAnimals ? [] : this.getGuardZones();
    const outside = new Map(
      this.agents
        .filter((a) => a.object.category === 'predators' && !inTowerZone(a.object, this.guardZones))
        .map((a) => [a.object, { x: a.object.x, y: a.object.y }]),
    );
    const events: WildlifeEvent[] = [];
    this.time += dt;
    this.forgetRemoved();
    this.populations = this.countPopulations();
    // Bobule na keřích postupně dorůstají.
    for (const berry of this.berries)
      if (berry.berries !== undefined)
        berry.berries = Math.min(BERRY_MAX, berry.berries + dt / BERRY_GROWTH_SECONDS);
    const protectedPeople = this.hostileAnimals
      ? []
      : this.people.filter(
          (person) => !person.sheltered && !person.tower && isProtected(person, this.people),
        );
    const dangerousGround = new Set(this.blocked);
    for (const person of protectedPeople)
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const cell = { x: Math.round(person.x) + dx, y: Math.round(person.y) + dy };
          if (distance(cell, person) <= 2.5) dangerousGround.add(`${cell.x},${cell.y}`);
        }

    const peacefulGround = new Set(dangerousGround);
    blockTowerZones(dangerousGround, this.world, this.guardZones);
    for (const agent of this.agents) this.advanceNeeds(agent, dt);

    for (const agent of this.agents) {
      const object = agent.object;
      if (iceGuard(object.kind)) {
        const friend = object.tamedBy && this.people.find((p) => p.id === object.tamedBy);
        if (friend) this.followFriend(agent, friend, dt);
        else if (
          !object.tamedBy &&
          this.people.some(
            (p) => p.health > 0 && !p.tower && !p.sheltered && distance(p, object) < 6,
          )
        ) {
          this.huntPeople(agent, dt, events, object, 6);
        } else {
          agent.path = [];
          agent.targetId = null;
          agent.state = 'wandering';
        }
        continue;
      }
      if (object.kind === 'queen' || object.kind === 'cobra') {
        this.protectQueen(agent, dt, events);
        continue;
      }
      if (object.ledBy) {
        agent.path = [];
        agent.state = 'wandering';
        continue;
      }
      if (this.hostileAnimals && object.health! > 0) {
        this.huntPeople(agent, dt, events);
        continue;
      }
      if (fleeTower(agent, this.world, this.blocked, this.guardZones, dt)) continue;
      if (
        object.health! <= 0 ||
        agent.eating > 0 ||
        agent.sleeping > 0 ||
        agent.grazing > 0 ||
        agent.drinking > 0 ||
        agent.hearts > 0
      )
        continue;
      this.clearBlockedStep(agent);
      if (isPredatorKind(object.kind))
        this.updatePredator(agent, dt, protectedPeople, dangerousGround, events);
      else this.updateHerbivore(agent, dt, peacefulGround);
    }

    this.reproduce(events);
    this.collectRemovals(events);
    this.populations = this.countPopulations();
    if (this.habitat.immigration !== false) this.immigrate(events);
    for (const agent of this.agents) {
      const old = outside.get(agent.object);
      if (old && inTowerZone(agent.object, this.guardZones)) {
        agent.object.x = old.x;
        agent.object.y = old.y;
        agent.path = [];
        agent.targetId = null;
        agent.think = 0;
      }
    }
    return events;
  }

  setHostileAnimals(active: boolean) {
    this.hostileAnimals = active;
    for (const agent of this.agents) {
      agent.targetId = null;
      agent.think = 0;
      agent.state = 'wandering';
      agent.path = agent.path.slice(
        0,
        Number(!Number.isInteger(agent.object.x) || !Number.isInteger(agent.object.y)),
      );
    }
  }

  private protectQueen(agent: WildlifeAgent, dt: number, events: WildlifeEvent[]) {
    const o = agent.object;
    const queen = this.agents.find((a) => a.object.kind === 'queen')?.object;
    if (!queen || o.health! <= 0) return;
    const friend = queen.tamedBy ? this.people.find((p) => p.id === queen.tamedBy) : undefined;
    if (o.kind === 'queen' && !friend) return;
    if (
      o.kind === 'cobra' &&
      this.people.some((p) => p.health > 0 && !p.tower && !p.sheltered && distance(p, queen) <= 4.5)
    ) {
      this.huntPeople(agent, dt, events, queen);
      return;
    }
    this.followFriend(agent, friend ?? queen, dt, friend ? 1.6 : 2.5);
  }
  private followFriend(agent: WildlifeAgent, home: Cell, dt: number, radius = 1.6) {
    const o = agent.object;
    agent.state = 'wandering';
    agent.targetId = null;
    if (distance(o, home) <= radius) {
      agent.path = [];
      return;
    }
    if (agent.think <= 0) {
      agent.think = 1;
      agent.path = findPath(this.world, this.blocked, o, rounded(home), bodySize(o)) ?? [];
    }
    this.move(agent, dt, false);
  }

  private huntPeople(
    agent: WildlifeAgent,
    dt: number,
    events: WildlifeEvent[],
    center?: Cell,
    range = 4.5,
  ) {
    const object = agent.object;
    const targets = this.people
      .filter(
        (person) =>
          person.health > 0 &&
          !person.sheltered &&
          (!center || (!person.tower && distance(person, center) <= range)),
      )
      .sort((a, b) => distance(object, a) - distance(object, b));
    const nearby = targets.find((person) => distance(object, person) <= 1.1);
    if (nearby) {
      agent.state = 'attacking';
      agent.targetId = nearby.id;
      agent.path = [];
      this.attackPerson(agent, nearby, events);
      return;
    }
    const destination = agent.path.at(-1);
    const pursued = targets.find((person) => person.id === agent.targetId);
    if (destination && pursued && distance(destination, pursued) <= 1.1) {
      this.move(agent, dt, true);
      return;
    }
    if (agent.think <= 0) {
      agent.think = 0.9;
      for (const target of targets) {
        const { x, y } = rounded(target);
        const approaches = [
          { x, y },
          { x: x + 1, y },
          { x: x - 1, y },
          { x, y: y + 1 },
          { x, y: y - 1 },
        ];
        const route = findPathToAny(this.world, this.blocked, object, approaches, bodySize(object));
        if (!route) continue;
        agent.state = 'hunting';
        agent.targetId = target.id;
        if (route.length) agent.path = route;
        else this.chaseDown(agent, target, dt, this.blocked);
        break;
      }
    }
    if (agent.path.length) this.move(agent, dt, true);
  }

  /** Zvířata odvedená do stáje už nejsou součástí divočiny. */
  private forgetRemoved() {
    const live = new Set(
      this.world.objects
        .filter((object) => object.category === 'animals' || object.category === 'predators')
        .map((object) => object.id),
    );
    if (this.agents.every((agent) => live.has(agent.object.id))) return;
    this.agents = this.agents.filter((agent) => live.has(agent.object.id));
  }

  private makeAgent(object: WorldObject, index: number): WildlifeAgent {
    const traits = animalTraits(object.kind);
    object.size ??= bodySize(object);
    object.health ??= traits.maxHealth;
    return {
      object,
      path: [],
      state: 'wandering',
      targetId: null,
      foodKind: null,
      cooldown: 0,
      think: 0,
      eating: 0,
      sleeping: 0,
      grazing: 0,
      drinking: 0,
      breedingCooldown: traits.breedRecovery,
      hearts: 0,
      pregnancy: null,
      hunger: 55,
      thirst: 50,
      fear: 0,
      fatigue: 15,
      starving: 0,
      gone: null,
      random: randomFrom(this.world.seed + index * 371),
    };
  }

  private findWaterEdges(): Cell[] {
    const edges: Cell[] = [];
    for (const tile of this.world.tiles) {
      if (this.blocked.has(`${tile.x},${tile.y}`)) continue;
      if (this.drinkable(tile)) edges.push({ x: tile.x, y: tile.y });
    }
    return edges;
  }

  private countPopulations() {
    const counts = new Map<string, number>();
    for (const agent of this.agents)
      if (agent.object.health! > 0)
        counts.set(agent.object.kind, (counts.get(agent.object.kind) ?? 0) + 1);
    return counts;
  }

  private advanceNeeds(agent: WildlifeAgent, dt: number) {
    const object = agent.object;
    if (object.health! <= 0) return;
    if (iceGuard(object.kind) || object.kind === 'cobra' || object.kind === 'queen') {
      agent.cooldown = Math.max(0, agent.cooldown - dt);
      agent.think = Math.max(0, agent.think - dt);
      return;
    }
    const traits = animalTraits(object.kind),
      predator = isPredatorKind(object.kind);
    object.age = Math.min(juvenileAge(object.kind), (object.age ?? 0) + dt);
    if (!isJuvenile(object)) agent.breedingCooldown = Math.max(0, agent.breedingCooldown - dt);
    agent.hearts = Math.max(0, agent.hearts - dt);
    if (agent.pregnancy !== null) agent.pregnancy = Math.max(0, agent.pregnancy - dt);
    agent.cooldown = Math.max(0, agent.cooldown - dt);
    agent.think = Math.max(0, agent.think - dt);
    const resting = agent.sleeping > 0 ? 0.35 : 1;
    agent.hunger = Math.min(100, agent.hunger + traits.hungerRate * dt * resting);
    agent.thirst = Math.min(100, agent.thirst + traits.thirstRate * dt * resting);
    if (!agent.path.length) agent.fatigue = Math.max(0, agent.fatigue - dt * 10);
    if (predator) agent.fear = 0;
    else {
      const threat = this.nearestThreat(agent);
      agent.fear = threat
        ? Math.min(
            100,
            agent.fear +
              dt * (1 - distance(object, threat.object) / traits.sight) * traits.shyness * 0.9,
          )
        : Math.max(0, agent.fear - dt * 90);
    }

    if (
      object.health! > 0 &&
      agent.hunger < 30 &&
      agent.thirst < 30 &&
      agent.fatigue < traits.endurance * 0.4 &&
      agent.fear < 5 &&
      agent.state !== 'fleeing'
    ) {
      object.health = Math.min(traits.maxHealth, object.health! + dt * traits.maxHealth * 0.01);
    }

    if (agent.sleeping > 0) {
      agent.sleeping = Math.max(0, agent.sleeping - dt);
      agent.fatigue = Math.max(0, agent.fatigue - dt * 12);
      if (agent.sleeping > 0) return;
      agent.state = 'wandering';
      agent.think = 0;
    }
    if (agent.eating > 0) {
      agent.eating = Math.max(0, agent.eating - dt);
      if (agent.eating === 0) {
        agent.state = 'sleeping';
        agent.sleeping = PREDATOR_SLEEP_SECONDS;
        agent.path = [];
        agent.targetId = null;
      }
      return;
    }
    if (agent.grazing > 0) {
      agent.grazing = Math.max(0, agent.grazing - dt);
      if (agent.grazing === 0) {
        agent.state = 'wandering';
        agent.foodKind = null;
        agent.think = 0;
      }
      return;
    }
    if (agent.drinking > 0) {
      agent.drinking = Math.max(0, agent.drinking - dt);
      if (agent.drinking === 0) {
        agent.state = 'wandering';
        agent.think = 0;
      }
      return;
    }
    if (agent.hearts > 0) {
      agent.path = [];
      return;
    }
    if (agent.state === 'mating') {
      agent.state = 'wandering';
      agent.think = 0;
    }

    const population = this.populations.get(object.kind) ?? 1;
    if (agent.hunger >= 100) {
      if (predator) {
        const floor = traits.maxHealth * 0.2;
        if (object.health! > floor) object.health = Math.max(floor, object.health! - dt * 1.5);
        if (object.health! <= floor + 0.01) {
          agent.starving += dt;
          if (agent.starving > 120) {
            agent.gone = 'left';
            object.health = 0;
          }
        }
      } else {
        const floor = population > 3 ? 0 : 1;
        if (object.health! > floor) object.health = Math.max(floor, object.health! - dt * 2);
        if (object.health! <= 0 && !agent.gone) agent.gone = 'starved';
      }
    } else agent.starving = 0;
  }

  private updatePredator(
    agent: WildlifeAgent,
    dt: number,
    protectedPeople: Settler[],
    dangerousGround: Set<string>,
    events: WildlifeEvent[],
  ) {
    const object = agent.object,
      people = this.people;
    if (isJuvenile(object)) {
      // Mladé šelmy se jen toulají s matkou, pijí a učí se; neloví ani neútočí.
      if (!agent.path.length && agent.state === 'going-water') {
        this.finishDrinking(agent);
        if (agent.drinking > 0) return;
      }
      if (agent.path.length) {
        this.move(agent, dt, false);
        return;
      }
      if (agent.think > 0) return;
      agent.think = 0.8;
      if (agent.thirst > 70 && this.seekWater(agent)) {
        this.move(agent, dt, false);
        return;
      }
      this.wander(agent, dangerousGround, protectedPeople);
      if (agent.path.length) this.move(agent, dt, false);
      return;
    }
    const personTarget = people.find((person) => person.id === agent.targetId);
    if (personTarget && (personTarget.health <= 0 || isProtected(personTarget, people))) {
      agent.targetId = null;
      agent.think = 0;
      agent.state = 'wandering';
      agent.path =
        Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : agent.path.slice(0, 1);
    }
    const preyTarget = this.agents.find(
      (other) =>
        other.object.id === agent.targetId &&
        other.object.category === 'animals' &&
        other.object.health! > 0,
    );
    if (agent.targetId && !personTarget && !preyTarget) {
      agent.targetId = null;
      agent.path = [];
      agent.state = 'wandering';
      agent.think = 0;
    }

    const person = personTarget && personTarget.health > 0 ? personTarget : null;
    if (
      person &&
      distance(object, person) <= 1.1 &&
      !protectedPeople.some((other) => distance(other, object) < 2.5)
    ) {
      agent.state = 'attacking';
      agent.path = [];
      this.attackPerson(agent, person, events);
      return;
    }
    if (preyTarget && distance(object, preyTarget.object) <= 1.1) {
      agent.state = 'attacking';
      agent.path = [];
      this.attackPrey(agent, preyTarget, events);
      return;
    }
    if (preyTarget && distance(object, preyTarget.object) < 2.5) {
      this.chaseDown(agent, preyTarget.object, dt, dangerousGround);
      return;
    }

    if (!agent.path.length && agent.state === 'going-water') {
      this.finishDrinking(agent);
      if (agent.drinking > 0) return;
    }
    if (agent.path.length) {
      this.move(agent, dt, agent.state === 'hunting');
      return;
    }
    if (agent.think > 0) return;
    agent.think = 0.7;

    if (agent.hunger > HUNT_HUNGER) {
      if (preyTarget && this.canHunt(agent, preyTarget)) {
        const route = findPath(this.world, dangerousGround, object, rounded(preyTarget.object));
        if (route && route.length <= 60) {
          agent.targetId = preyTarget.object.id;
          agent.state = 'hunting';
          agent.path = route;
          return;
        }
      }
      const prey = this.findReachableTarget(
        agent,
        this.agents.filter((other) => this.canHunt(agent, other)).map((other) => other.object),
        dangerousGround,
        18,
        60,
      );
      if (prey) {
        agent.targetId = prey.target.id;
        agent.state = 'hunting';
        agent.path = prey.route;
        return;
      }
    }
    agent.targetId = null;
    if (agent.thirst > 70 && this.seekWater(agent)) {
      this.move(agent, dt, false);
      return;
    }
    const personRoute = this.findReachableTarget(
      agent,
      people.filter((person) => person.health > 0 && !isProtected(person, people)),
      dangerousGround,
    );
    if (personRoute) {
      agent.targetId = personRoute.target.id;
      agent.state = 'hunting';
      agent.path = personRoute.route;
      return;
    }
    if (!this.seekMate(agent)) this.wander(agent, dangerousGround, protectedPeople);
    if (agent.path.length) this.move(agent, dt, false);
  }

  private updateHerbivore(agent: WildlifeAgent, dt: number, dangerousGround: Set<string>) {
    const object = agent.object,
      traits = animalTraits(object.kind);
    if (!agent.path.length) {
      if (agent.state === 'foraging') this.finishForaging(agent);
      else if (agent.state === 'going-water') this.finishDrinking(agent);
      if (agent.grazing > 0 || agent.drinking > 0) return;
    }
    const threat = this.nearestThreat(agent);
    const critical = agent.hunger >= 90 || agent.thirst >= 90;
    if (threat && agent.fear >= FLEE_FEAR && !(critical && distance(object, threat.object) > 3)) {
      this.flee(agent, threat);
      if (agent.path.length) this.move(agent, dt, true);
      return;
    }
    const travelling = agent.path.length > 0;
    const interrupted =
      (agent.state === 'going-water' && agent.hunger >= 85) ||
      (agent.state === 'foraging' && agent.thirst >= 85);
    if (!travelling) {
      if (agent.think > 0) return;
      agent.think = 1;
      agent.targetId = null;
      agent.foodKind = null;
      if (agent.hunger >= EAT_HUNGER) this.forage(agent);
      else if (agent.thirst >= DRINK_THIRST) this.seekWater(agent);
      else if (!this.seekMate(agent)) this.wander(agent, dangerousGround, []);
    } else if (interrupted) {
      agent.path = [];
      agent.state = 'wandering';
      agent.think = 0;
      if (agent.hunger >= EAT_HUNGER) this.forage(agent);
      else if (agent.thirst >= DRINK_THIRST) this.seekWater(agent);
    }
    if (agent.path.length)
      this.move(
        agent,
        dt,
        agent.state === 'fleeing' ||
          ((agent.state === 'going-water' || agent.state === 'foraging') &&
            (agent.hunger >= 80 || agent.thirst >= 80)),
      );
    else if (agent.state === 'fleeing') {
      agent.state = 'wandering';
      agent.think = 0.3;
    }
    if (agent.fatigue >= traits.endurance) agent.fatigue = traits.endurance;
  }

  private chaseDown(agent: WildlifeAgent, target: Cell, dt: number, blocked: Set<string>) {
    const object = agent.object,
      traits = animalTraits(object.kind);
    const dx = target.x - object.x,
      dy = target.y - object.y,
      length = Math.hypot(dx, dy);
    if (length < 0.001) return;
    const sprint = this.canSprint(agent),
      speed = (sprint ? traits.speed : traits.walkSpeed) * terrainSpeed(this.world, object),
      step = Math.min(dt * speed, length);
    const next = { x: object.x + (dx / length) * step, y: object.y + (dy / length) * step };
    if (!walkable(this.world, blocked, rounded(next), bodySize(object))) {
      const route = findPath(this.world, blocked, object, rounded(target));
      if (route) agent.path = route;
      return;
    }
    object.x = next.x;
    object.y = next.y;
    agent.fatigue = sprint
      ? Math.min(traits.endurance, agent.fatigue + dt * 16)
      : Math.max(0, agent.fatigue - dt * 10);
    agent.path = [];
    agent.state = 'hunting';
  }

  private attackPrey(agent: WildlifeAgent, preyAgent: WildlifeAgent, events: WildlifeEvent[]) {
    const object = agent.object,
      target = preyAgent.object;
    if (inTowerZone(object, this.guardZones) || inTowerZone(target, this.guardZones)) return;
    if (
      agent.cooldown > 0 ||
      !walkable(this.world, this.blocked, rounded(target), bodySize(object))
    )
      return;
    agent.cooldown = 1.4;
    const preyStrength = this.strength(preyAgent),
      hunterStrength = this.strength(agent);
    target.health = Math.max(0, target.health! - (8 + animalTraits(object.kind).strength * 0.35));
    if (target.health! <= 0) {
      preyAgent.gone = 'eaten';
      object.health = Math.max(0, object.health! - this.injury(preyStrength, hunterStrength));
      if (object.health! <= 0 && !agent.gone) agent.gone = 'starved';
      agent.hunger = Math.max(0, agent.hunger - 75);
      agent.thirst = Math.max(0, agent.thirst - 50);
      agent.state = 'eating';
      agent.eating = EAT_SECONDS;
      agent.targetId = null;
      agent.path = [];
      events.push({ type: 'eaten', hunter: object, victimId: target.id });
    }
  }

  private attackPerson(agent: WildlifeAgent, person: Settler, events: WildlifeEvent[]) {
    if (inTowerZone(agent.object, this.guardZones) || inTowerZone(person, this.guardZones)) return;
    const object = agent.object;
    if (
      agent.cooldown > 0 ||
      (!(this.hostileAnimals && person.tower) &&
        !walkable(this.world, this.blocked, rounded(person), bodySize(object)))
    )
      return;
    agent.cooldown = 1.4;
    const damage =
      DAMAGE[object.kind as WorldPredatorKind] ?? 8 + animalTraits(object.kind).strength * 0.35;
    person.health = Math.max(0, person.health - (person.warrior ? damage / 2 : damage));
    if (!person.health) person.path = [];
    events.push({ type: person.health ? 'hit' : 'died', hunter: object, victimId: person.id });
  }

  private injury(preyStrength: number, hunterStrength: number) {
    return (
      preyStrength * INJURY_FACTOR * (0.3 + (0.7 * preyStrength) / Math.max(1, hunterStrength))
    );
  }

  private canHunt(hunter: WildlifeAgent, prey: WildlifeAgent) {
    const preyObject = prey.object;
    if (inTowerZone(preyObject, this.guardZones)) return false;
    if (isJuvenile(hunter.object)) return false;
    if (preyObject.health! <= 0 || preyObject.category !== 'animals') return false;
    // Chraň poslední pár druhu, dokud má šelma jinou dostupnou kořist.
    if (
      (this.populations.get(preyObject.kind) ?? 0) <= MIN_PREY_POPULATION &&
      HERBIVORE_KINDS.some(
        (kind) =>
          kind !== preyObject.kind && (this.populations.get(kind) ?? 0) > MIN_PREY_POPULATION,
      )
    )
      return false;
    const preyStrength = this.strength(prey),
      hunterStrength = this.strength(hunter);
    if (preyStrength >= hunterStrength) return false;
    if (hunter.hunger >= 100) return true;
    const traits = animalTraits(hunter.object.kind);
    return (
      hunter.object.health! - this.injury(preyStrength, hunterStrength) > traits.maxHealth * 0.25
    );
  }

  private nearestThreat(agent: WildlifeAgent) {
    const sight = animalTraits(agent.object.kind).sight;
    let best: WildlifeAgent | undefined,
      bestDistance = Infinity;
    for (const other of this.agents) {
      const object = other.object;
      if (
        other === agent ||
        object.health! <= 0 ||
        object.category !== 'predators' ||
        other.sleeping > 0 ||
        other.eating > 0
      )
        continue;
      const gap = distance(object, agent.object);
      if (gap < sight && gap < bestDistance) {
        best = other;
        bestDistance = gap;
      }
    }
    return best;
  }

  private clearBlockedStep(agent: WildlifeAgent) {
    if (!agent.path.length) return;
    const object = agent.object,
      destination = agent.path[0];
    if (walkable(this.world, this.blocked, destination, bodySize(object))) return;
    const back = {
      x: destination.x > object.x ? Math.floor(object.x) : Math.ceil(object.x),
      y: destination.y > object.y ? Math.floor(object.y) : Math.ceil(object.y),
    };
    agent.path = Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : [back];
    agent.think = 0;
  }

  private canSprint(agent: WildlifeAgent) {
    return agent.fatigue < animalTraits(agent.object.kind).endurance * 0.75;
  }

  private move(agent: WildlifeAgent, dt: number, running: boolean) {
    if (!agent.path.length) return;
    const object = agent.object,
      traits = animalTraits(object.kind);
    const sprint = running && this.canSprint(agent);
    const speed = (sprint ? traits.speed : traits.walkSpeed) * terrainSpeed(this.world, object);
    agent.fatigue = sprint
      ? Math.min(traits.endurance, agent.fatigue + dt * 16)
      : Math.max(0, agent.fatigue - dt * 10);
    const next = agent.path[0],
      dx = next.x - object.x,
      dy = next.y - object.y,
      length = Math.hypot(dx, dy),
      step = dt * speed;
    if (length <= step) {
      object.x = next.x;
      object.y = next.y;
      agent.path.shift();
    } else {
      object.x += (dx / length) * step;
      object.y += (dy / length) * step;
    }
  }

  private flee(agent: WildlifeAgent, threat: WildlifeAgent) {
    if (agent.think > 0 && agent.path.length) return;
    agent.think = 0.3;
    const object = agent.object;
    const options = NEIGHBOURS.map(([dx, dy]) => ({
      x: Math.round(object.x) + dx,
      y: Math.round(object.y) + dy,
    })).filter((cell) => walkable(this.world, this.blocked, cell, bodySize(agent.object)));
    options.sort(
      (a, b) => distance(b, threat.object) - distance(a, threat.object) || agent.random() - 0.5,
    );
    agent.path = options.length ? [options[0]] : [];
    agent.state = 'fleeing';
  }

  private finishForaging(agent: WildlifeAgent) {
    const object = agent.object;
    if (agent.foodKind === 'berries' && agent.targetId) {
      const berry = this.berries.find((cell) => cell.id === agent.targetId);
      const available = Math.floor(berry?.berries ?? 0);
      if (berry && available > 0 && distance(object, berry) <= 1.6) {
        // Počet spasených bobulí roste s hladem, omezený nabídkou na keři.
        const eaten = Math.min(available, Math.max(1, Math.ceil(agent.hunger / BERRY_HUNGER)));
        berry.berries = (berry.berries ?? 0) - eaten;
        agent.state = 'grazing';
        agent.grazing = BERRY_SECONDS;
        agent.hunger = Math.max(0, agent.hunger - eaten * BERRY_HUNGER);
        agent.targetId = null;
        agent.foodKind = null;
        return;
      }
    } else if (
      agent.foodKind === 'grass' &&
      this.world.tileAt(Math.round(object.x), Math.round(object.y))?.terrain === 'grass'
    ) {
      agent.state = 'grazing';
      agent.grazing = GRASS_SECONDS;
      agent.hunger = Math.max(0, agent.hunger - 30);
      agent.foodKind = null;
      return;
    }
    agent.state = 'wandering';
    agent.targetId = null;
    agent.foodKind = null;
    agent.think = 0;
  }

  private finishDrinking(agent: WildlifeAgent) {
    if (this.adjacentWater(agent.object)) {
      agent.state = 'drinking';
      agent.drinking = DRINK_SECONDS;
      agent.thirst = Math.max(0, agent.thirst - 65);
      return;
    }
    agent.state = 'wandering';
    agent.think = 0;
  }

  private adjacentWater(cell: Cell) {
    return this.drinkable(cell);
  }

  /** Zvíře se napije, když stojí v mělké vodě, nebo vedle hlubší vody. */
  private drinkable(cell: Cell): boolean {
    const here = this.world.tileAt(Math.round(cell.x), Math.round(cell.y))?.terrain;
    if (here === 'shallows') return true;
    if (here !== 'grass' && here !== 'sand') return false;
    return NEIGHBOURS.some(([dx, dy]) =>
      isWaterTerrain(this.world.tileAt(Math.round(cell.x) + dx, Math.round(cell.y) + dy)?.terrain),
    );
  }

  private forage(agent: WildlifeAgent) {
    const object = agent.object;
    agent.think = 1;
    const onGrass =
      this.world.tileAt(Math.round(object.x), Math.round(object.y))?.terrain === 'grass';
    if (onGrass && agent.hunger >= 80) {
      agent.state = 'grazing';
      agent.grazing = GRASS_SECONDS;
      agent.hunger = Math.max(0, agent.hunger - 30);
      agent.targetId = null;
      agent.foodKind = null;
      return;
    }
    const berries = [...this.berries]
      .filter((berry) => Math.floor(berry.berries ?? 0) > 0)
      .sort((a, b) => distance(object, a) - distance(object, b))
      .slice(0, 3);
    for (const berry of berries) {
      if (distance(object, berry) > 18) break;
      if (distance(object, berry) <= 1.6) {
        agent.state = 'foraging';
        agent.foodKind = 'berries';
        agent.targetId = berry.id;
        agent.path = [];
        return;
      }
      const spots = NEIGHBOURS.map(([dx, dy]) => ({ x: berry.x + dx, y: berry.y + dy })).filter(
        (cell) => walkable(this.world, this.blocked, cell, bodySize(agent.object)),
      );
      spots.sort((a, b) => distance(object, a) - distance(object, b));
      for (const spot of spots) {
        const route = findPath(this.world, this.blocked, object, spot);
        if (route && route.length <= 30) {
          agent.path = route;
          agent.state = 'foraging';
          agent.foodKind = 'berries';
          agent.targetId = berry.id;
          return;
        }
      }
    }
    if (this.world.tileAt(Math.round(object.x), Math.round(object.y))?.terrain === 'grass') {
      agent.state = 'grazing';
      agent.grazing = GRASS_SECONDS;
      agent.hunger = Math.max(0, agent.hunger - 30);
      agent.targetId = null;
      agent.foodKind = null;
      return;
    }
    for (let attempt = 0; attempt < 6; attempt++) {
      const cell = {
        x: Math.round(object.x) + Math.round((agent.random() - 0.5) * 12),
        y: Math.round(object.y) + Math.round((agent.random() - 0.5) * 12),
      };
      if (
        this.world.tileAt(cell.x, cell.y)?.terrain !== 'grass' ||
        !walkable(this.world, this.blocked, cell, bodySize(agent.object))
      )
        continue;
      const route = findPath(this.world, this.blocked, object, cell);
      if (route && route.length <= 14) {
        agent.path = route;
        agent.state = 'foraging';
        agent.foodKind = 'grass';
        agent.targetId = null;
        return;
      }
    }
    agent.state = 'wandering';
  }

  private seekWater(agent: WildlifeAgent) {
    if (this.adjacentWater(agent.object)) {
      agent.state = 'drinking';
      agent.drinking = DRINK_SECONDS;
      agent.thirst = Math.max(0, agent.thirst - 65);
      return true;
    }
    agent.think = 1.5;
    const object = agent.object;
    const nearest = [...this.waterEdges]
      .sort((a, b) => distance(object, a) - distance(object, b))
      .slice(0, 10);
    for (const cell of nearest) {
      const route = findPath(this.world, this.blocked, object, cell);
      if (route && route.length <= 60) {
        agent.path = route;
        agent.state = 'going-water';
        return true;
      }
    }
    return false;
  }

  private seekMate(agent: WildlifeAgent) {
    if (!this.canMate(agent)) return false;
    const object = agent.object,
      traits = animalTraits(object.kind);
    if (
      this.habitat.capacity
        ? this.agents.length + this.agents.filter((a) => a.pregnancy !== null).length >=
          this.habitat.capacity()
        : (this.populations.get(object.kind) ?? 0) >= traits.capacity
    )
      return false;
    if (agent.state === 'seeking-mate' && agent.path.length) return true;
    const partner = this.agents
      .filter(
        (other) =>
          other !== agent &&
          other.object.kind === object.kind &&
          other.object.sex !== object.sex &&
          other.object.health! > 0 &&
          this.canMate(other),
      )
      .sort((a, b) => distance(a.object, object) - distance(b.object, object))[0];
    if (!partner) return false;
    if (distance(partner.object, object) <= 1.6) return true;
    const route = findPath(this.world, this.blocked, object, rounded(partner.object));
    if (!route?.length) return false;
    agent.path = route;
    agent.state = 'seeking-mate';
    agent.think = 1;
    return true;
  }

  private wander(agent: WildlifeAgent, blocked: Set<string>, groups: Settler[]) {
    const object = agent.object;
    if (agent.think > 0 && agent.path.length) return;
    if (isJuvenile(object) && object.motherId) {
      const mother = this.agents.find((other) => other.object.id === object.motherId);
      if (mother && distance(mother.object, object) > 2) {
        const route = findPath(this.world, blocked, object, rounded(mother.object));
        if (route?.length) {
          agent.path = route;
          agent.state = 'wandering';
          agent.think = 2;
          return;
        }
      }
    }
    agent.state = 'wandering';
    agent.think = 2 + agent.random() * 3;
    const choices = NEIGHBOURS.map(([dx, dy]) => ({
      x: Math.round(object.x) + dx,
      y: Math.round(object.y) + dy,
    })).filter((cell) => walkable(this.world, blocked, cell, bodySize(object)));
    if (groups.some((person) => distance(person, object) < 4))
      choices.sort(
        (a, b) =>
          Math.min(...groups.map((person) => distance(person, b))) -
          Math.min(...groups.map((person) => distance(person, a))),
      );
    else choices.sort(() => agent.random() - 0.5);
    agent.path = choices.length ? [choices[0]] : [];
  }

  private findReachableTarget<T extends Cell>(
    agent: WildlifeAgent,
    candidates: T[],
    blocked: Set<string>,
    sight = 11,
    maxRoute = 24,
  ) {
    const object = agent.object;
    const sorted = candidates
      .filter((candidate) => distance(object, candidate) < sight)
      .sort((a, b) => distance(object, a) - distance(object, b))
      .slice(0, 6);
    for (const target of sorted) {
      const route = findPath(this.world, blocked, object, rounded(target));
      if (route && route.length <= maxRoute) return { target, route };
    }
    return null;
  }

  private canMate(agent: WildlifeAgent) {
    if (
      agent.object.ledBy ||
      iceGuard(agent.object.kind) ||
      agent.object.kind === 'cobra' ||
      agent.object.kind === 'queen'
    )
      return false;
    if (this.habitat.canBreed?.(agent.object) === false) return false;
    const object = agent.object,
      traits = animalTraits(object.kind);
    return (
      object.health! > traits.maxHealth * 0.6 &&
      agent.breedingCooldown <= 0 &&
      agent.pregnancy === null &&
      agent.hunger <= MATE_MAX_HUNGER &&
      agent.thirst <= MATE_MAX_THIRST &&
      agent.fatigue <= traits.endurance * 0.5 &&
      agent.fear <= MATE_MAX_FEAR &&
      agent.sleeping <= 0 &&
      agent.eating <= 0 &&
      agent.hearts <= 0 &&
      !isJuvenile(object)
    );
  }

  private recoveryFor(kind: AnimalKind, counts: Map<string, number>) {
    const traits = animalTraits(kind),
      population = counts.get(kind) ?? 0;
    const factor = population < 6 ? 0.5 : population > traits.capacity * 0.85 ? 1.6 : 1;
    return traits.breedRecovery * factor;
  }

  private reproduce(events: WildlifeEvent[]) {
    const counts = this.countPopulations();
    for (const mother of [...this.agents]) {
      if (mother.object.ledBy || mother.object.sex !== 'female' || mother.object.health! <= 0)
        continue;
      const traits = animalTraits(mother.object.kind);
      if (mother.pregnancy !== null) {
        if (mother.pregnancy <= 0) this.giveBirth(mother, events);
        continue;
      }
      if (!this.canMate(mother)) continue;
      if (this.habitat.capacity) {
        if (
          this.agents.length + this.agents.filter((a) => a.pregnancy !== null).length >=
          this.habitat.capacity()
        )
          continue;
      } else if ((counts.get(mother.object.kind) ?? 0) >= traits.capacity) continue;
      const father = this.agents.find(
        (other) =>
          other.object.sex === 'male' &&
          other.object.kind === mother.object.kind &&
          other.object.health! > 0 &&
          this.canMate(other) &&
          distance(other.object, mother.object) <= 1.6,
      );
      if (!father) continue;
      mother.pregnancy = traits.gestation;
      const recovery = this.recoveryFor(mother.object.kind as AnimalKind, counts);
      for (const parent of [mother, father]) {
        parent.breedingCooldown = recovery;
        parent.hearts = HEART_SECONDS;
        parent.path = [];
        parent.targetId = null;
        parent.state = 'mating';
        parent.think = 3;
      }
    }
  }

  private giveBirth(mother: WildlifeAgent, events: WildlifeEvent[]) {
    if (this.habitat.capacity && this.agents.length >= this.habitat.capacity()) return;
    const origin = rounded(mother.object),
      cells: Cell[] = [];
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) cells.push({ x: origin.x + dx, y: origin.y + dy });
    cells.sort((a, b) => distance(a, mother.object) - distance(b, mother.object));
    const position = cells.find(
      (cell) =>
        walkable(this.world, this.blocked, cell, bodySize(mother.object)) &&
        !this.agents.some((other) => distance(cell, rounded(other.object)) < 0.5) &&
        !this.people.some((person) => person.health > 0 && distance(cell, person) < 0.8) &&
        (findPath(this.world, this.blocked, origin, cell, bodySize(mother.object))?.length ??
          Infinity) <= 3,
    );
    if (!position) return;
    const id = this.newId(`${mother.object.kind}-baby`);
    const baby: WorldObject = {
      id,
      kind: mother.object.kind,
      category: mother.object.category,
      ...position,
      variant: Math.floor(mother.random() * 3),
      sex: mother.random() < 0.5 ? 'male' : 'female',
      age: 0,
      motherId: mother.object.id,
    };
    this.world.objects.push(baby);
    this.agents.push(this.makeAgent(baby, this.agents.length + this.birthSerial));
    mother.pregnancy = null;
    mother.breedingCooldown = POSTPARTUM;
    events.push({ type: 'born', baby });
  }

  private newId(prefix: string) {
    if (this.habitat.idPrefix) prefix = `${this.habitat.idPrefix}-${prefix}`;
    let id: string;
    do {
      id = `${prefix}-${++this.birthSerial}`;
    } while (this.world.objects.some((object) => object.id === id));
    return id;
  }

  private collectRemovals(events: WildlifeEvent[]) {
    const gone = this.agents.filter((agent) => agent.object.health! <= 0);
    if (!gone.length) return;
    for (const agent of gone) {
      if (agent.gone === 'left') events.push({ type: 'left', animal: agent.object });
      else if (agent.gone !== 'eaten') events.push({ type: 'starved', victim: agent.object });
    }
    this.agents = this.agents.filter((agent) => agent.object.health! > 0);
    this.world.objects = this.world.objects.filter(
      (object) => !gone.some((agent) => agent.object.id === object.id),
    );
  }

  /** Druh nikdy nevyhyne: když zůstane méně než pár, dorazí z okolí noví jedinci. */
  private immigrate(events: WildlifeEvent[]) {
    for (const kind of this.habitat.immigrants ?? ISLAND_KINDS) {
      if (this.habitat.predators === false && isPredatorKind(kind)) continue;
      const count = this.populations.get(kind) ?? 0;
      if (count >= 2) {
        this.arrivals.delete(kind);
        continue;
      }
      if (this.time - (this.arrivals.get(kind) ?? 0) < ARRIVAL_SECONDS) continue;
      const cells = this.arrivalCells();
      if (!cells.length) continue;
      this.arrivals.set(kind, this.time);
      const existing = this.agents.find(
        (agent) => agent.object.kind === kind && agent.object.health! > 0,
      );
      const sexes: ('male' | 'female')[] =
        count === 0 ? ['male', 'female'] : [existing?.object.sex === 'male' ? 'female' : 'male'];
      sexes.forEach((sex, index) =>
        events.push({
          type: 'arrived',
          animal: this.spawnAnimal(kind, cells[index % cells.length], sex),
        }),
      );
    }
  }

  private arrivalCells() {
    if (!Array.isArray(this.world.tiles)) return [];
    const wreck = this.world.objects.find((object) => object.kind === 'wreck');
    const candidates = this.world.tiles.filter((tile) => {
      if (tile.terrain !== 'grass' || this.blocked.has(`${tile.x},${tile.y}`)) return false;
      if (wreck && Math.hypot(tile.x - wreck.x, tile.y - wreck.y) < 16) return false;
      if (this.agents.some((agent) => distance(agent.object, tile) < 1.2)) return false;
      return !this.people.some((person) => person.health > 0 && distance(person, tile) < 5);
    });
    if (!candidates.length) return [];
    const start = Math.floor(this.random() * candidates.length);
    return [...candidates.slice(start), ...candidates.slice(0, start)].slice(0, 8);
  }

  private spawnAnimal(kind: AnimalKind, cell: Cell, sex: 'male' | 'female') {
    const object: WorldObject = {
      id: this.newId(`${kind}-new`),
      kind,
      category: isPredatorKind(kind) ? 'predators' : 'animals',
      x: cell.x,
      y: cell.y,
      variant: Math.floor(this.random() * 3),
      sex,
      age: juvenileAge(kind),
    };
    this.world.objects.push(object);
    const agent = this.makeAgent(object, this.agents.length + this.birthSerial);
    agent.state = 'wandering';
    this.agents.push(agent);
    return object;
  }
}
