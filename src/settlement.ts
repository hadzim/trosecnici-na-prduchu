import { findPath, walkable, type Cell, type Settler, type WorkAction, type DeathSite } from './settlers';
import type { World, WorldObject } from './world';

export const ACTIONS: Record<WorkAction, string> = { move: 'Pohyb', chop: 'Pokácat strom', stone: 'Vytěžit kámen', hunt: 'Zabít zvíře', mine: 'Vytěžit nerost', build: 'Stavět', auto: 'Automatika' };
export const ITEMS: Record<string, string> = { wood: 'Dřevo', stone: 'Kámen', meat: 'Maso', iron: 'Železo', coal: 'Uhlí', gold: 'Zlato', axe: 'Sekera', pickaxe: 'Krumpáč', hammer: 'Kladivo' };
export const COSTS = { house: { wood: 2, stone: 1 }, warehouse: { wood: 3, stone: 2 }, tower: { wood: 2, stone: 2 } };
export const BUILDING_NAMES = { house: 'Dům', warehouse: 'Skladiště', tower: 'Strážní věž' };
export const FOOTPRINTS = {house:2,warehouse:3,tower:1};
export function footprint(kind:Building['kind'],x:number,y:number) {
  const size=FOOTPRINTS[kind];
  return Array.from({length:size*size},(_,i)=>({x:x+i%size,y:y+Math.floor(i/size)}));
}
function targetSize(target:Cell) {
  const shaped=target as Cell & {kind?:Building['kind'];size?:number};
  return shaped.size??(shaped.kind?FOOTPRINTS[shaped.kind]:undefined)??1;
}
export interface Building extends Cell { id: string; kind: 'house' | 'warehouse' | 'tower'; progress: number; materials: Record<string, number> }
export interface Storage extends Cell { id: string; capacity: number; items: Record<string, number>; size?:number }
interface Job { kind: 'resource' | 'build' | 'supply' | 'deposit' | 'shelter' | 'loot' | 'tool'; target: string; progress: number; tool?: string; working?:boolean }
const toolFor = (action: WorkAction) => action === 'chop' ? 'axe' : action === 'mine' || action === 'stone' ? 'pickaxe' : action === 'build' ? 'hammer' : undefined;
const toolName = (tool:string) => tool==='axe'?'sekeru':tool==='hammer'?'kladivo':'krumpáč';
const count = (items: Record<string,number>) => Object.values(items).reduce((a,b)=>a+b,0);
const dist = (a: Cell, b: Cell) => {
  const size=targetSize(b);
  return Math.hypot(a.x-Math.max(b.x,Math.min(a.x,b.x+size-1)),a.y-Math.max(b.y,Math.min(a.y,b.y+size-1)));
};
const matches = (action: WorkAction, object: WorldObject) => action === 'chop' ? object.category === 'trees' : action === 'stone' ? object.category === 'rocks' : action === 'hunt' ? object.category === 'animals' : action === 'mine' ? object.category === 'minerals' : false;

export class Settlement {
  buildings: Building[] = [];
  storages: Storage[] = [];
  get stock() { const stock: Record<string,number> = {}; for (const s of this.storages) for (const [k,n] of Object.entries(s.items)) stock[k]=(stock[k]??0)+n; return stock; }
  jobs = new Map<string, Job>();
  private clock = 0;
  private nextScan = new Map<string, number>();
  private resourceTargets = new Map<string, string>();
  private buildingTargets = new Map<string, string>();
  constructor(private world: World, private people: Settler[], private blocked: Set<string>, private drops: DeathSite[]) {
    const wreck = world.objects.find(o=>o.kind==='wreck') ?? people[0].spawn;
    this.storages.push({id:'wreck-store',x:wreck.x,y:wreck.y,capacity:5,items:{axe:1,pickaxe:1,hammer:1}});
  }

  setAction(person: Settler, action: WorkAction) {
    this.resourceTargets.delete(person.id);
    this.buildingTargets.delete(person.id);
    this.jobs.delete(person.id); person.action = action; person.sheltered = undefined; person.workStatus = undefined;
    // Finish the current edge when changing jobs.
    person.path = Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.nextScan.set(person.id, 0);
  }
  place(kind: Building['kind'], x: number, y: number): Building | null {
    if (!this.canPlace(x,y,kind)) return null;
    const building = { id: `building-${this.buildings.length}`, kind, x, y, progress: 0, materials: {} };
    this.buildings.push(building);for(const cell of footprint(kind,x,y))this.blocked.add(`${cell.x},${cell.y}`);return building;
  }
  placementCells(kind:Building['kind'],x:number,y:number) {
    return footprint(kind,x,y).map(cell=>({...cell,valid:this.cellFree(cell.x,cell.y)}));
  }
  canPlace(x:number,y:number,kind:Building['kind']='tower') {
    return this.placementCells(kind,x,y).every(cell=>cell.valid);
  }
  private cellFree(x:number,y:number) {
    return walkable(this.world,this.blocked,{x,y}) && !this.world.objects.some(o=>Math.round(o.x)===x&&Math.round(o.y)===y) && !this.people.some(p=>(Math.round(p.x)===x&&Math.round(p.y)===y)||p.path.some(c=>c.x===x&&c.y===y));
  }
  private approach(person: Settler, target: Cell) {
    const moving = !Number.isInteger(person.x) || !Number.isInteger(person.y);
    const start = moving ? person.path[0] : { x: person.x, y: person.y };
    if (!start) return false;
    if (!Number.isInteger(start.x) || !Number.isInteger(start.y)) return false;
    let best: Cell[] | null = null;
    const size=targetSize(target);
    for(let dx=-1;dx<=size;dx++)for(let dy=-1;dy<=size;dy++) {
      if(dx>=0&&dx<size&&dy>=0&&dy<size&&size>1)continue;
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
    if(kind==='build'&&!person.inventory.some(i=>i.kind==='hammer'&&i.quantity>0)) return false;
    if (person.health <= 0 || !this.approach(person, position)) return false;
    person.sheltered = undefined; this.jobs.set(person.id, { kind, target, progress: 0 }); return true;
  }
  enter(person: Settler, building: Building) {
    const occupied = this.people.filter(p => p.sheltered === building.id || (this.jobs.get(p.id)?.kind === 'shelter' && this.jobs.get(p.id)?.target === building.id)).length;
    return building.kind === 'house' && building.progress >= 1 && occupied < 2 && this.assign(person, 'shelter', building.id, building);
  }
  target(person: Settler, object: WorldObject) {
    const action = person.action ?? 'move';
    if (!matches(action, object)) return false;
    this.setAction(person,action);
    this.resourceTargets.set(person.id,object.id);
    this.choose(person);
    return true;
  }
  targetBuilding(person:Settler,building:Building) {
    this.buildingTargets.set(person.id,building.id);
    this.choose(person);
  }
  private needsCargo(building:Building,person:Settler) {
    return building.progress<1 && person.inventory.some(item=>item.quantity>0 &&
      (item.kind==='wood'||item.kind==='stone') &&
      (building.materials[item.kind]??0)<COSTS[building.kind][item.kind]);
  }
  update(dt: number) {
    this.clock += dt;
    for (const b of this.buildings.filter(b=>b.progress<1)) for (const [kind,needed] of Object.entries(COSTS[b.kind])) {
      for (const s of this.storages) { const take=Math.min(needed-(b.materials[kind]??0),s.items[kind]??0); s.items[kind]=(s.items[kind]??0)-take;b.materials[kind]=(b.materials[kind]??0)+take; }
    }
    for (const person of this.people) {
      if (person.health <= 0) { this.jobs.delete(person.id); this.resourceTargets.delete(person.id); continue; }
      if (person.sheltered) { person.workStatus = 'Schovaný v domě'; continue; }
      let job = this.jobs.get(person.id);
      if(job) job.working=false;
      if (!job) {
        if (person.path.length || this.clock < (this.nextScan.get(person.id) ?? 0)) continue;
        this.nextScan.set(person.id, this.clock + 2);
        this.choose(person); job = this.jobs.get(person.id);
        if (!job) { person.workStatus ??= person.inventory.length ? 'Nese náklad · potřebuje dostupný sklad' : person.action && person.action !== 'move' ? 'Čeká na dostupnou práci' : undefined; continue; }
      }
      const building = this.buildings.find(b => b.id === job!.target);
      const storage = this.storages.find(s=>s.id===job!.target);
      const object = this.world.objects.find(o => o.id === job!.target);
      const drop = job.kind === 'loot' ? this.drops[Number(job.target)] : undefined;
      const target = building ?? storage ?? object ?? drop;
      if (!target || (job.kind === 'resource' && object?.category === 'predators')) { this.jobs.delete(person.id); continue; }
      if(job.kind==='supply' && !this.needsCargo(building!,person)) {
        this.jobs.delete(person.id);
        person.path=Number.isInteger(person.x)&&Number.isInteger(person.y)?[]:person.path.slice(0,1);
        this.nextScan.set(person.id,0);
        continue;
      }
      if (person.path.length) { person.workStatus = job.kind === 'supply' ? 'Nese materiál na stavbu' : job.kind === 'deposit' ? 'Nese náklad do skladu' : job.kind === 'tool' ? `Jde pro ${toolName(job.tool!)}` : 'Jde k úkolu'; continue; }
      if (dist(person, target) > 1.15) { if (!this.approach(person, target)) this.jobs.delete(person.id); continue; }
      if(job.kind==='supply') {
        for(const item of person.inventory) {
          if(item.kind!=='wood'&&item.kind!=='stone')continue;
          const amount=Math.max(0,Math.min(item.quantity,COSTS[building!.kind][item.kind]-(building!.materials[item.kind]??0)));
          building!.materials[item.kind]=(building!.materials[item.kind]??0)+amount;
          item.quantity-=amount;
        }
        person.inventory=person.inventory.filter(i=>i.quantity>0);
        this.jobs.delete(person.id);
        this.choose(person);
      } else if (job.kind === 'deposit') {
        const keep = job.tool ?? toolFor(person.action ?? 'move');
        for (const item of person.inventory) { if(item.kind===keep) continue; const amount=Math.min(item.quantity,storage!.capacity-count(storage!.items)); storage!.items[item.kind]=(storage!.items[item.kind]??0)+amount; item.quantity-=amount; }
        person.inventory=person.inventory.filter(i=>i.quantity>0); this.jobs.delete(person.id); person.workStatus = 'Uložil náklad';
      } else if (job.kind === 'tool') {
        if ((storage!.items[job.tool!]??0)>0) { storage!.items[job.tool!]--; person.inventory.push({kind:job.tool!,quantity:1}); }
        this.jobs.delete(person.id);
      } else if (job.kind === 'shelter') {
        if (this.people.filter(p => p.sheltered === building!.id).length < 2) { person.sheltered = building!.id; person.action = 'move'; }
        this.jobs.delete(person.id);
      } else if (job.kind === 'loot') {
        person.inventory.push(...drop!.items); drop!.items = []; this.jobs.delete(person.id);
      } else if (job.kind === 'build') {
        if(!person.inventory.some(i=>i.kind==='hammer'&&i.quantity>0)) {this.jobs.delete(person.id);continue;}
        if (building!.progress >= 1) { this.jobs.delete(person.id);continue; }
        if (!Object.entries(COSTS[building!.kind]).every(([k,n])=>(building!.materials[k]??0)>=n)) { person.workStatus='Čeká na stavební materiál'; this.jobs.delete(person.id);continue; }
        building!.progress = Math.min(1, building!.progress + dt / 12);
        job.working=true;
        person.workStatus = `Staví · ${Math.round(building!.progress * 100)} %`;
        if (building!.progress >= 1) { this.jobs.delete(person.id); if(building!.kind==='warehouse') this.storages.push({id:building!.id,x:building!.x,y:building!.y,capacity:50,items:{},size:FOOTPRINTS.warehouse}); }
      } else {
        job.working=true;
        job.progress += dt / (object!.category === 'minerals' ? 8 : 4);
        person.workStatus = `${ACTIONS[person.action === 'auto' ? object!.category === 'trees' ? 'chop' : object!.category === 'rocks' ? 'stone' : object!.category === 'animals' ? 'hunt' : 'mine' : person.action ?? 'move']} · ${Math.min(100, Math.round(job.progress * 100))} %`;
        if (job.progress >= 1) {
          const item = object!.category === 'trees' ? 'wood' : object!.category === 'rocks' ? 'stone' : object!.category === 'animals' ? 'meat' : object!.kind;
          person.inventory.push({ kind: item, quantity: item === 'wood' ? 5 : 3 });
          this.world.objects = this.world.objects.filter(o => o.id !== object!.id);
          this.blocked.delete(`${object!.x},${object!.y}`); this.jobs.delete(person.id);
          this.choose(person);
        }
      }
    }
  }
  private choose(person: Settler) {
    person.workStatus=undefined;
    const action = person.action ?? 'move';
    const byDistance = <T extends Cell>(items: T[]) => items.sort((a, b) => dist(person, a) - dist(person, b));
    // Construction sites take needed materials before any visit to a warehouse.
    for(const building of byDistance(this.buildings.filter(b=>this.needsCargo(b,person)))) {
      if(this.assign(person,'supply',building.id,building)) {
        person.workStatus='Nese materiál na stavbu';return;
      }
    }
    let effective = action;
    if(action==='auto') {
      const unfinished=this.buildings.find(b=>b.progress<1);
      effective=unfinished ? (unfinished.materials.wood??0)<COSTS[unfinished.kind].wood?'chop':(unfinished.materials.stone??0)<COSTS[unfinished.kind].stone?'stone':'build' : 'chop';
      if(!unfinished) {
        const stock=this.stock;
        const choices: [WorkAction,number][]=[['chop',stock.wood??0],['stone',stock.stone??0],['hunt',stock.meat??0],['mine',((stock.iron??0)+(stock.coal??0)+(stock.gold??0))/3]];
        effective=choices.filter(([a])=>this.world.objects.some(o=>matches(a,o))).sort((a,b)=>a[1]-b[1])[0]?.[0]??'move';
      }
    }
    const required=toolFor(effective);
    const cargo=person.inventory.filter(i=>i.kind!==required);
    if (cargo.length) {
      for (const b of byDistance(this.storages.filter(s=>count(s.items)<s.capacity))) if (this.assign(person, 'deposit', b.id, b)) { this.jobs.get(person.id)!.tool=required; return; }
      // Builders can finish a funded parcel even when the stores are full.
      if (effective !== 'build') { person.workStatus='Sklady jsou plné'; return; }
    }
    if(required && !person.inventory.some(i=>i.kind===required&&i.quantity>0)) {
      for(const s of byDistance(this.storages.filter(s=>(s.items[required]??0)>0))) if(this.assign(person,'tool',s.id,s)){this.jobs.get(person.id)!.tool=required; person.workStatus=`Jde pro ${toolName(required)}`;return;}
      person.workStatus=`Čeká na ${toolName(required)}`; return;
    }
    if (effective === 'move') return;
    if (effective === 'build') {
      const target=this.buildings.find(b=>b.id===this.buildingTargets.get(person.id)&&b.progress<1);
      if(target) {this.assign(person,'build',target.id,target);return;}
      this.buildingTargets.delete(person.id);
      for (const b of byDistance(this.buildings.filter(b => b.progress < 1))) if (this.assign(person, 'build', b.id, b)) return;
      return;
    }
    if (person.inventory.some(i=>i.kind!==required)) return;
    const targetId=this.resourceTargets.get(person.id);
    const target=this.world.objects.find(o=>o.id===targetId);
    if(target && matches(effective,target)) {
      if(!this.assign(person,'resource',target.id,target)) person.workStatus='K cíli není cesta';
      return;
    }
    this.resourceTargets.delete(person.id);
    let candidates = this.world.objects.filter(o => matches(effective, o));
    if (action === 'auto') {
      const amount = (o: WorldObject) => this.stock[o.category === 'trees' ? 'wood' : o.category === 'rocks' ? 'stone' : o.category === 'animals' ? 'meat' : o.kind] ?? 0;
      candidates.sort((a, b) => amount(a) - amount(b) || dist(person, a) - dist(person, b));
    } else candidates = byDistance(candidates);
    for (const object of candidates.slice(0, 15)) if (this.assign(person, 'resource', object.id, object)) return;
  }
}
