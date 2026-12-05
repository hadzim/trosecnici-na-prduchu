import { findPath, walkable, type Cell, type Settler } from './settlers';
import { randomFrom, type PredatorKind, type World, type WorldObject } from './world';

export const GROUP_RADIUS = 3;
export function isProtected(person: Settler, people: Settler[]) {
  return person.health > 0 && (!!person.sheltered || people.some(other => other.id !== person.id && other.health > 0 && !other.sheltered && Math.hypot(person.x - other.x, person.y - other.y) <= GROUP_RADIUS));
}
export interface WildlifeAgent {
  object: WorldObject;
  path: Cell[];
  state: 'wandering' | 'hunting' | 'attacking' | 'eating' | 'fleeing';
  targetId: string | null;
  cooldown: number;
  think: number;
  eating: number;
  random: () => number;
}
export interface WildlifeEvent { type: 'eaten' | 'hit' | 'died'; hunter: WorldObject; victimId: string }
const SPEED: Record<PredatorKind, number> = { wolf: 2.2, bear: 1.3, tiger: 2.6, jaguar: 2.5 };
const DAMAGE: Record<PredatorKind, number> = { wolf: 18, bear: 28, tiger: 22, jaguar: 20 };
const distance = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
const rounded = (cell: Cell): Cell => ({ x: Math.round(cell.x), y: Math.round(cell.y) });

export class WildlifeSimulation {
  agents: WildlifeAgent[];
  constructor(private world: World, private people: Settler[], private blocked: Set<string>) {
    this.agents = world.objects.filter(o => o.category === 'animals' || o.category === 'predators').map((object, i) => {
      object.health = object.category === 'predators' ? 100 : 40;
      return { object, path: [], state: 'wandering', targetId: null, cooldown: 0, think: 1 + i % 4, eating: 0, random: randomFrom(world.seed + i * 371) };
    });
  }

  update(dt: number): WildlifeEvent[] {
    const events: WildlifeEvent[] = [];
    const protectedPeople = this.people.filter(person => !person.sheltered && isProtected(person, this.people));
    const dangerousGround = new Set(this.blocked);
    for (const person of protectedPeople) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const cell = { x: Math.round(person.x) + dx, y: Math.round(person.y) + dy };
      if (distance(cell, person) <= 2.5) dangerousGround.add(`${cell.x},${cell.y}`);
    }
    const livePrey = this.agents.filter(agent => agent.object.category === 'animals' && agent.object.health! > 0);
    const hunters = this.agents.filter(agent => agent.object.category === 'predators');
    for (const agent of this.agents) {
      const object = agent.object, predator = object.category === 'predators';
      if (object.health! <= 0) continue;
      agent.cooldown -= dt; agent.think -= dt; agent.eating = Math.max(0, agent.eating - dt);
      if (agent.eating > 0) continue;
      if (agent.state === 'eating') { agent.state = 'wandering'; agent.think = 0; }
      const personTarget = this.people.find(person => person.id === agent.targetId);
      if (personTarget && (personTarget.health <= 0 || isProtected(personTarget, this.people))) {
        agent.targetId = null; agent.think = 0; agent.state = 'wandering';
        // Finish only the current tile edge before retreating from a newly formed group.
        agent.path = Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : agent.path.slice(0, 1);
      }
      if (agent.path.length) {
        const destination = agent.path[0];
        if (this.blocked.has(`${destination.x},${destination.y}`)) {
          const back = { x: destination.x > object.x ? Math.floor(object.x) : Math.ceil(object.x), y: destination.y > object.y ? Math.floor(object.y) : Math.ceil(object.y) };
          agent.path = Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : [back];
          agent.think = 0;
        }
      }
      if (agent.path.length) {
        const next = agent.path[0], dx = next.x - object.x, dy = next.y - object.y, length = Math.hypot(dx, dy);
        const speed = predator ? SPEED[object.kind as PredatorKind] : agent.state === 'fleeing' ? 1.9 : .4;
        const step = dt * speed;
        if (length <= step) { object.x = next.x; object.y = next.y; agent.path.shift(); }
        else { object.x += dx / length * step; object.y += dy / length * step; }
      }
      // Replan at tile boundaries so a chase cannot cut through a rock or across water.
      if (!Number.isInteger(object.x) || !Number.isInteger(object.y)) continue;
      if (predator) {
        const preyTarget = livePrey.find(prey => prey.object.id === agent.targetId && prey.object.health! > 0);
        const target = personTarget?.health && !isProtected(personTarget, this.people) ? personTarget : preyTarget?.object;
        if (target && distance(object, target) <= 1.1 && !protectedPeople.some(person => distance(person, object) < 2.5)) {
          agent.state = 'attacking'; agent.path = [];
          if (agent.cooldown <= 0) {
            agent.cooldown = 1.4;
            target.health = Math.max(0, target.health! - (personTarget ? DAMAGE[object.kind as PredatorKind] : 25));
            if (personTarget) {
              if (!target.health) personTarget.path = [];
              events.push({ type: target.health ? 'hit' : 'died', hunter: object, victimId: target.id });
            } else if (!target.health) {
              agent.state = 'eating'; agent.eating = 10; agent.targetId = null;
              events.push({ type: 'eaten', hunter: object, victimId: target.id });
            }
          }
          continue;
        }
        if (agent.think > 0 && agent.path.length) continue;
        agent.think = .8;
        const candidates = [
          ...this.people.filter(person => person.health > 0 && !isProtected(person, this.people)),
          ...livePrey.filter(prey => prey.object.health! > 0).map(prey => prey.object),
        ].filter(target => distance(object, target) < 11).sort((a, b) => distance(object, a) - distance(object, b));
        agent.targetId = null;
        for (const candidate of candidates.slice(0, 5)) {
          const route = findPath(this.world, dangerousGround, object, rounded(candidate));
          if (route && route.length <= 24) { agent.targetId = candidate.id; agent.path = route; agent.state = 'hunting'; break; }
        }
        if (!agent.targetId) this.wander(agent, dangerousGround, protectedPeople);
      } else {
        if (agent.think > 0 && agent.path.length) continue;
        agent.think = 1;
        const hunter = hunters.filter(hunter => distance(hunter.object, object) < 6).sort((a, b) => distance(a.object, object) - distance(b.object, object))[0];
        if (hunter) {
          const choices: Cell[] = [];
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) choices.push({ x: object.x + dx, y: object.y + dy });
          choices.sort((a, b) => distance(b, hunter.object) - distance(a, hunter.object));
          for (const choice of choices) {
            if (distance(choice, object) > 4) continue;
            const route = findPath(this.world, this.blocked, object, choice);
            if (route && route.length <= 6) { agent.path = route; agent.state = 'fleeing'; break; }
          }
        } else this.wander(agent, this.blocked, []);
      }
    }
    const dead = new Set(this.agents.filter(agent => agent.object.health! <= 0).map(agent => agent.object.id));
    if (dead.size) {
      this.agents = this.agents.filter(agent => !dead.has(agent.object.id));
      this.world.objects = this.world.objects.filter(object => !dead.has(object.id));
    }
    return events;
  }

  private wander(agent: WildlifeAgent, blocked: Set<string>, groups: Settler[]) {
    const object = agent.object;
    const retreat = groups.some(person => distance(person, object) < 3);
    const choices: Cell[] = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const cell = { x: object.x + dx, y: object.y + dy };
      if (walkable(this.world, retreat ? this.blocked : blocked, cell)) choices.push(cell);
    }
    // Inside a group's safety radius, pick the neighbouring cell furthest from people.
    if (groups.some(person => distance(person, object) < 4)) choices.sort((a, b) => Math.min(...groups.map(p => distance(p, b))) - Math.min(...groups.map(p => distance(p, a))));
    else choices.sort(() => agent.random() - .5);
    agent.path = choices.length ? [choices[0]] : [];
    agent.state = 'wandering'; agent.think = 2 + agent.random() * 3;
  }
}
