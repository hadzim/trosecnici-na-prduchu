import { findPath, walkable, type Cell, type Settler, type WorkAction, type DeathSite } from './settlers';
import type { World, WorldObject } from './world';

export const ACTIONS: Record<WorkAction, string> = { move: 'Pohyb', chop: 'Pokácat strom', stone: 'Vytěžit kámen', hunt: 'Zabít zvíře', mine: 'Vytěžit nerost', build: 'Stavět', auto: 'Automatika' };
export const ITEMS: Record<string, string> = { wood: 'Dřevo', stone: 'Kámen', meat: 'Maso', iron: 'Železo', coal: 'Uhlí', gold: 'Zlato' };
export interface Building extends Cell { id: string; kind: 'house' | 'warehouse'; progress: number }
interface Job { kind: 'resource' | 'build' | 'deposit' | 'shelter' | 'loot'; target: string; progress: number }
const dist = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
const matches = (action: WorkAction, object: WorldObject) => action === 'chop' ? object.category === 'trees' : action === 'stone' ? object.category === 'rocks' : action === 'hunt' ? object.category === 'animals' : action === 'mine' ? object.category === 'minerals' : false;

export class Settlement {
  buildings: Building[] = [];
  stock: Record<string, number> = {};
  jobs = new Map<string, Job>();
  private clock = 0;
  private nextScan = new Map<string, number>();
  constructor(private world: World, private people: Settler[], private blocked: Set<string>, private drops: DeathSite[]) {}

  setAction(person: Settler, action: WorkAction) {
    this.jobs.delete(person.id); person.action = action; person.sheltered = undefined; person.workStatus = undefined;
    // Finish the current edge when changing jobs.
    person.path = Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.nextScan.set(person.id, 0);
  }
  place(kind: Building['kind'], x: number, y: number): Building | null {
    if (!walkable(this.world, this.blocked, { x, y }) || this.world.objects.some(o => Math.round(o.x) === x && Math.round(o.y) === y) || this.people.some(p => (Math.round(p.x) === x && Math.round(p.y) === y) || p.path.some(c => c.x === x && c.y === y))) return null;
    const building = { id: `building-${this.buildings.length}`, kind, x, y, progress: 0 };
    this.buildings.push(building); this.blocked.add(`${x},${y}`); return building;
  }
  private approach(person: Settler, target: Cell) {
    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    const start = moving ? person.path[0] : { x: person.x, y: person.y };
    if (!start) return false;
    if (!Number.isInteger(start.x) || !Number.isInteger(start.y)) return false;
    let best: Cell[] | null = null;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0, 0]]) {
      const cell = { x: Math.round(target.x) + dx, y: Math.round(target.y) + dy };
      if (dist(cell, target) > 1.15) continue;
      const path = findPath(this.world, this.blocked, start, cell);
      if (path && (!best || path.length < best.length)) best = path;
    }
    if (!best) return false;
    person.path = moving ? [start, ...best] : best;
    return true;
  }
  assign(person: Settler, kind: Job['kind'], target: string, position: Cell) {
    if (person.health <= 0 || !this.approach(person, position)) return false;
    person.sheltered = undefined; this.jobs.set(person.id, { kind, target, progress: 0 }); return true;
  }
  enter(person: Settler, building: Building) {
    const occupied = this.people.filter(p => p.sheltered === building.id || (this.jobs.get(p.id)?.kind === 'shelter' && this.jobs.get(p.id)?.target === building.id)).length;
    return building.kind === 'house' && building.progress >= 1 && occupied < 2 && this.assign(person, 'shelter', building.id, building);
  }
  target(person: Settler, object: WorldObject) {
    const action = person.action ?? 'move';
    return matches(action, object) && this.assign(person, 'resource', object.id, object);
  }
  update(dt: number) {
    this.clock += dt;
    for (const person of this.people) {
      if (person.health <= 0) { this.jobs.delete(person.id); continue; }
      if (person.sheltered) { person.workStatus = 'Schovaný v domě'; continue; }
      let job = this.jobs.get(person.id);
      if (!job) {
        if (person.path.length || this.clock < (this.nextScan.get(person.id) ?? 0)) continue;
        this.nextScan.set(person.id, this.clock + 2);
        this.choose(person); job = this.jobs.get(person.id);
        if (!job) { person.workStatus = person.inventory.length ? 'Nese náklad · potřebuje dostupný sklad' : person.action && person.action !== 'move' ? 'Čeká na dostupnou práci' : undefined; continue; }
      }
      const building = this.buildings.find(b => b.id === job!.target);
      const object = this.world.objects.find(o => o.id === job!.target);
      const drop = job.kind === 'loot' ? this.drops[Number(job.target)] : undefined;
      const target = building ?? object ?? drop;
      if (!target || (job.kind === 'resource' && object?.category === 'predators')) { this.jobs.delete(person.id); continue; }
      if (person.path.length) { person.workStatus = job.kind === 'deposit' ? 'Nese náklad do skladu' : 'Jde k úkolu'; continue; }
      if (dist(person, target) > 1.15) { if (!this.approach(person, target)) this.jobs.delete(person.id); continue; }
      if (job.kind === 'deposit') {
        for (const item of person.inventory) this.stock[item.kind] = (this.stock[item.kind] ?? 0) + item.quantity;
        person.inventory = []; this.jobs.delete(person.id); person.workStatus = 'Uložil náklad';
      } else if (job.kind === 'shelter') {
        if (this.people.filter(p => p.sheltered === building!.id).length < 2) { person.sheltered = building!.id; person.action = 'move'; }
        this.jobs.delete(person.id);
      } else if (job.kind === 'loot') {
        person.inventory.push(...drop!.items); drop!.items = []; this.jobs.delete(person.id);
      } else if (job.kind === 'build') {
        building!.progress = Math.min(1, building!.progress + dt / 12);
        person.workStatus = `Staví · ${Math.round(building!.progress * 100)} %`;
        if (building!.progress >= 1) this.jobs.delete(person.id);
      } else {
        job.progress += dt / (object!.category === 'minerals' ? 8 : 4);
        person.workStatus = `${ACTIONS[person.action === 'auto' ? object!.category === 'trees' ? 'chop' : object!.category === 'rocks' ? 'stone' : object!.category === 'animals' ? 'hunt' : 'mine' : person.action ?? 'move']} · ${Math.min(100, Math.round(job.progress * 100))} %`;
        if (job.progress >= 1) {
          const item = object!.category === 'trees' ? 'wood' : object!.category === 'rocks' ? 'stone' : object!.category === 'animals' ? 'meat' : object!.kind;
          person.inventory.push({ kind: item, quantity: item === 'wood' ? 5 : 3 });
          this.world.objects = this.world.objects.filter(o => o.id !== object!.id);
          this.blocked.delete(`${object!.x},${object!.y}`); this.jobs.delete(person.id);
        }
      }
    }
  }
  private choose(person: Settler) {
    const action = person.action ?? 'move';
    if (action === 'move') return;
    const byDistance = <T extends Cell>(items: T[]) => items.sort((a, b) => dist(person, a) - dist(person, b));
    if (person.inventory.length) {
      for (const b of byDistance(this.buildings.filter(b => b.kind === 'warehouse' && b.progress >= 1))) if (this.assign(person, 'deposit', b.id, b)) return;
      if (action !== 'build' && action !== 'auto') return;
    }
    if (action === 'build' || action === 'auto') {
      for (const b of byDistance(this.buildings.filter(b => b.progress < 1))) if (this.assign(person, 'build', b.id, b)) return;
      if (action === 'build') return;
    }
    if (person.inventory.length) return;
    let candidates = this.world.objects.filter(o => action === 'auto' ? ['trees', 'rocks', 'animals', 'minerals'].includes(o.category) : matches(action, o));
    if (action === 'auto') {
      const amount = (o: WorldObject) => this.stock[o.category === 'trees' ? 'wood' : o.category === 'rocks' ? 'stone' : o.category === 'animals' ? 'meat' : o.kind] ?? 0;
      candidates.sort((a, b) => amount(a) - amount(b) || dist(person, a) - dist(person, b));
    } else candidates = byDistance(candidates);
    for (const object of candidates.slice(0, 15)) if (this.assign(person, 'resource', object.id, object)) return;
  }
}
