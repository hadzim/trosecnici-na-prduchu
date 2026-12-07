import { days, POSTPARTUM } from './game-time';
import { animalJuvenileAge as juvenileAge } from './game-time';
import { calendarLifeCycle } from './game-time';
const animalTraits=(kind:Parameters<typeof rawAnimalTraits>[0])=>calendarLifeCycle(rawAnimalTraits(kind));
import { hasBow, leaveTower, TOWER_CAPACITY } from './tower-defense';
import { extractMineral, MINERAL_MINING_SECONDS } from './minerals';
import { FACTORIES, RECIPES, factoryEntrance, factoryInputs, isFactory, type FactoryKind } from './production';
import { isEquipment } from './equipment';
import { findPath, walkable, buildable, CARRY_CAPACITY, TOOL_KINDS, inventoryCount, type InventoryItem, type Cell, type Settler, type WorkAction, type DeathSite } from './settlers';
import { animalTraits as rawAnimalTraits, canTame, type AnimalTraits } from './animal-rules';
import type { World, WorldObject, Species } from './world';

export const ACTIONS: Partial<Record<WorkAction, string>> = { move: 'Pohyb', chop: 'Pokácat strom', stone: 'Vytěžit kámen', catch: 'Chytit zvíře', mine: 'Vytěžit nerost', build: 'Stavět', carry: 'Nosit předměty', auto: 'Automatika' };
export const ITEMS: Record<string, string> = { wood: 'Dřevo', stone: 'Kámen', meat: 'Maso', iron: 'Železo', coal: 'Uhlí', gold: 'Zlato', axe: 'Sekera', pickaxe: 'Krumpáč', hammer: 'Kladivo', rope: 'Lano', steel:'Ocel', sword:'Meč', shield:'Štít', bow:'Luk', armor:'Brnění' };
export type BuildingKind = 'house' | 'warehouse' | 'tower' | 'stable' | FactoryKind;
export const COSTS: Record<BuildingKind, { wood: number; stone: number }> = { house: { wood: 2, stone: 1 }, warehouse: { wood: 3, stone: 2 }, tower: { wood: 2, stone: 2 }, stable: { wood: 6, stone: 5 }, foundry:{wood:4,stone:6}, toolshop:{wood:5,stone:4}, smithy:{wood:4,stone:5} };
export const BUILDING_NAMES: Record<BuildingKind, string> = { house: 'Dům', warehouse: 'Skladiště', tower: 'Strážní věž', stable: 'Stáj', ...FACTORIES };
export const FOOTPRINTS: Record<BuildingKind, number> = { house: 2, warehouse: 3, tower: 1, stable: 3, foundry:3,toolshop:3,smithy:3 };
export const CORRAL_COST = 3;
export interface Livestock {
  id: string; kind: Species; sex: 'male' | 'female'; age: number; health: number; variant?: number;
  hunger?: number; thirst?: number; fear?: number; fatigue?: number;
  pregnancy?: number | null; breedingCooldown?: number;
}
export function stableBase(x: number, y: number): Cell[] {
  return Array.from({ length: 6 }, (_, i) => ({ x: x + i % 3, y: y + Math.floor(i / 3) }));
}
/** One-tile-wide serpentine corral growing east from the stable. */
export function corralCell(x: number, y: number, index: number): Cell {
  const column = Math.floor(index / 2), row = index % 2;
  return { x: x + 3 + column, y: column % 2 ? y + 1 - row : y + row };
}
export function initialCorral(x: number, y: number): Cell[] {
  return [corralCell(x, y, 0), corralCell(x, y, 1)];
}
export function footprint(kind: BuildingKind, x: number, y: number) {
  if (kind === 'stable') return [...stableBase(x, y), ...initialCorral(x, y)];
  const size = FOOTPRINTS[kind];
  return Array.from({ length: size * size }, (_, i) => ({ x: x + i % size, y: y + Math.floor(i / size) }));
}
function targetSize(target:Cell) {
  const shaped=target as Cell & {kind?:Building['kind'];size?:number};
  return shaped.size??(shaped.kind?FOOTPRINTS[shaped.kind]:undefined)??1;
}
export interface Building extends Cell { id: string; kind: BuildingKind; progress: number; materials: Record<string, number>; production?:{item:string;remaining:number}[]; corral?: Cell[]; animals?: Livestock[] }
export interface Storage extends Cell { id: string; capacity: number; items: Record<string, number>; factory?:FactoryKind; size?:number }
export function demolitionRefund(building:Building):InventoryItem[] {
  let materials:Record<string,number>;
  if(building.progress>=1) {
    materials={...COSTS[building.kind]};
    if(building.kind==='stable')materials.wood+=Math.max(0,(building.corral?.length??2)-2)*CORRAL_COST;
  } else materials=building.materials;
  return Object.entries(materials).map(([kind,quantity])=>({kind,quantity:Math.floor(quantity/2)})).filter(item=>item.quantity>0);
}
interface Job { kind: 'resource' | 'build' | 'supply' | 'deposit' | 'shelter' | 'loot' | 'withdraw' | 'tool'; target: string; progress: number; tool?: string; working?:boolean; item?:string; goal?:string; onlyTools?:boolean }
const toolFor = (action: WorkAction) => action === 'chop' ? 'axe' : action === 'mine' || action === 'stone' ? 'pickaxe' : action === 'build' ? 'hammer' : action === 'catch' ? 'rope' : undefined;
const toolName = (tool:string) => tool==='axe'?'sekeru':tool==='hammer'?'kladivo':tool==='rope'?'lano':'krumpáč';
const isTool=(kind:string)=>(TOOL_KINDS as readonly string[]).includes(kind)||isEquipment(kind);
const count = (items: Record<string,number>) => Object.values(items).reduce((a,b)=>a+b,0);
const dist = (a: Cell, b: Cell) => {
  const size=targetSize(b);
  return Math.hypot(a.x-Math.max(b.x,Math.min(a.x,b.x+size-1)),a.y-Math.max(b.y,Math.min(a.y,b.y+size-1)));
};
const matches = (action: WorkAction, object: WorldObject) => action === 'chop' ? object.category === 'trees' : action === 'stone' ? object.category === 'rocks' : action === 'hunt' ? false : action === 'catch' ? object.category === 'animals' && canTame(object.kind) : action === 'mine' ? object.category === 'minerals' : false;

export class Settlement {
  buildings: Building[] = [];
  storages: Storage[] = [];
  get stock() { const stock: Record<string,number> = {}; for (const s of this.storages) for (const [k,n] of Object.entries(s.items)) stock[k]=(stock[k]??0)+n; return stock; }
  jobs = new Map<string, Job>();
  released: WorldObject[] = [];
  private clock = 0;
  private nextScan = new Map<string, number>();
  private resourceTargets = new Map<string, string>();
  private harvestPiles = new Map<string,number>();
  private groundTargets = new Map<string,number>();
  private buildingTargets = new Map<string, string>();
  private buildingSerial=0;
  private livestockSerial=0;
  constructor(private world: World, private people: Settler[], private blocked: Set<string>, private drops: DeathSite[]) {
    const wreck = world.objects.find(o=>o.kind==='wreck') ?? people[0].spawn;
    this.storages.push({id:'wreck-store',x:wreck.x,y:wreck.y,capacity:7,items:{axe:2,pickaxe:2,hammer:2,rope:1}});
  }

  private updateProduction(dt:number) {
    for(const building of this.buildings)if(building.progress>=1&&isFactory(building.kind)) {
      let store=this.storages.find(s=>s.id===building.id);
      if(!store){store={id:building.id,x:building.x,y:building.y,size:FOOTPRINTS[building.kind],capacity:factoryInputs(building.kind).length*5,items:{},factory:building.kind};this.storages.push(store);}
      building.production??=[];
      const current=building.production[0];if(!current)continue;
      current.remaining=Math.max(0,current.remaining-dt);
      if(current.remaining===0) {
        const position=factoryEntrance(building);
        this.dropItems(position,[{kind:current.item,quantity:1}],building.id);building.production.shift();
      }
    }
  }
  canProduce(id:string,item:string) {
    const b=this.buildings.find(b=>b.id===id),recipe=RECIPES[item],store=this.storages.find(s=>s.id===id);
    return !!b&&b.progress>=1&&!!recipe&&recipe.building===b.kind&&!!store&&(b.production?.length??0)<5&&Object.entries(recipe.inputs).every(([kind,n])=>(store.items[kind]??0)>=n);
  }
  queueProduction(id:string,item:string) {
    if(!this.canProduce(id,item))return false;
    const b=this.buildings.find(b=>b.id===id)!,store=this.storages.find(s=>s.id===id)!,recipe=RECIPES[item];
    for(const [kind,n] of Object.entries(recipe.inputs))store.items[kind]-=n;
    (b.production??=[]).push({item,remaining:recipe.seconds});return true;
  }
  private feedFactory(person:Settler) {
    const stores=this.storages.filter(s=>s.factory).sort((a,b)=>dist(person,a)-dist(person,b));
    for(const store of stores) {
      const inputs=factoryInputs(store.factory!);
      if(person.inventory.some(i=>i.quantity>0&&inputs.includes(i.kind)&&(store.items[i.kind]??0)<5)&&this.assign(person,'deposit',store.id,store))return true;
    }
    if(person.inventory.length)return false;
    for(const store of stores)for(const kind of factoryInputs(store.factory!))if((store.items[kind]??0)<5) {
      const transit=this.people.reduce((n,p)=>n+p.inventory.filter(i=>i.kind===kind).reduce((a,i)=>a+i.quantity,0),0);
      if((store.items[kind]??0)+transit>=5)continue;
      for(const source of this.stores(person))if((source.items[kind]??0)>0&&this.assign(person,'withdraw',source.id,source)) {this.jobs.get(person.id)!.item=kind;return true;}
    }
    return false;
  }
  equip(person:Settler,kind:string) {
    if(kind!=='armor'||(person.equipment??[]).length)return false;
    const item=person.inventory.find(i=>i.kind===kind&&i.quantity>0);if(!item)return false;
    item.quantity--;person.equipment=[{kind,quantity:1}];this.clean(person);return true;
  }
  unequip(person:Settler,kind:string) {
    const items=person.equipment??[],index=items.findIndex(i=>i.kind===kind);if(index<0)return false;
    if(this.add(person,kind,1)===0)this.dropItems(person,[{kind,quantity:1}],person.id);
    items.splice(index,1);return true;
  }
  takeEquipment(person:Settler,kind:string) {
    if(!isEquipment(kind)||this.free(person)<1)return false;
    for(const store of this.stores(person))if((store.items[kind]??0)>0) {
      this.setAction(person,'move');
      if(this.assign(person,'withdraw',store.id,store)){this.jobs.get(person.id)!.item=kind;return true;}
    }
    return false;
  }
  dropHeld(person:Settler,kind:string) {
    const item=person.inventory.find(i=>i.kind===kind&&i.quantity>0);if(!item)return;
    item.quantity--;this.dropItems(person,[{kind,quantity:1}],person.id);this.clean(person);
  }
  setAction(person: Settler, action: WorkAction) {
    if(action==='hunt')action='move';
    leaveTower(person);
    this.groundTargets.delete(person.id);
    this.resourceTargets.delete(person.id);
    this.buildingTargets.delete(person.id);
    this.jobs.delete(person.id); person.action = action; person.sheltered = undefined; person.workStatus = undefined;
    // Finish the current edge when changing jobs.
    person.path = Number.isInteger(person.x) && Number.isInteger(person.y) ? [] : person.path.slice(0, 1);
    this.nextScan.set(person.id, 0);
  }
  place(kind: Building['kind'], x: number, y: number): Building | null {
    if (!this.canPlace(x,y,kind)) return null;
    const building: Building = { id: `building-${this.buildingSerial++}`, kind, x, y, progress: 0, materials: {} };
    if(kind==='stable') {building.corral=initialCorral(x,y);building.animals=[];}
    this.buildings.push(building);for(const cell of footprint(kind,x,y))this.blocked.add(`${cell.x},${cell.y}`);return building;
  }
  placementCells(kind:Building['kind'],x:number,y:number) {
    return footprint(kind,x,y).map(cell=>({...cell,valid:this.cellFree(cell.x,cell.y)}));
  }
  canPlace(x:number,y:number,kind:Building['kind']='tower') {
    return this.placementCells(kind,x,y).every(cell=>cell.valid);
  }
  demolish(id:string) {
    const building=this.buildings.find(b=>b.id===id);
    if(!building)return false;
    this.dropItems(building,demolitionRefund(building),building.id);
    for(const job of building.production??[])this.dropItems(building,Object.entries(RECIPES[job.item].inputs).map(([kind,quantity])=>({kind,quantity})),building.id);
    const storage=this.storages.find(s=>s.id===id);
    if(storage) {
      this.dropItems(building,Object.entries(storage.items).map(([kind,quantity])=>({kind,quantity})),`${id}-storage`);
      storage.items={};
    }
    for(const [index,animal] of (building.animals??[]).entries()) {
      const cell=building.corral?.[index]??{x:building.x,y:building.y};
      this.released.push({id:animal.id,kind:animal.kind,category:'animals',x:cell.x,y:cell.y,variant:animal.variant??0,sex:animal.sex,age:animal.age,health:animal.health});
    }
    this.buildings=this.buildings.filter(b=>b.id!==id);
    this.storages=this.storages.filter(s=>s.id!==id);
    const cells=new Map<string,Cell>([...footprint(building.kind,building.x,building.y),...(building.corral??[])].map(cell=>[`${cell.x},${cell.y}`,cell]));
    for(const cell of cells.values())this.blocked.delete(`${cell.x},${cell.y}`);
    for(const person of this.people) {
      if(person.tower===id)this.setAction(person,'move');
      const job=this.jobs.get(person.id),sheltered=person.sheltered===id,preferred=this.buildingTargets.get(person.id)===id;
      if(sheltered)person.sheltered=undefined;
      if(preferred)this.buildingTargets.delete(person.id);
      if(sheltered||preferred||job?.target===id||job?.goal===id) {
        this.cancelJob(person);person.workStatus=undefined;
      }
    }
    return true;
  }
  private cellFree(x:number,y:number) {
    if(this.people.some(p=>p.towerExit?.x===x&&p.towerExit?.y===y))return false;
    if(this.world.tileAt(x,y)?.terrain!=='grass')return false;
    return !this.drops.some(d=>d.items.some(i=>i.quantity>0)&&Math.round(d.x)===x&&Math.round(d.y)===y) && buildable(this.world,this.blocked,{x,y}) && !this.world.objects.some(o=>Math.round(o.x)===x&&Math.round(o.y)===y) && !this.people.some(p=>(Math.round(p.x)===x&&Math.round(p.y)===y)||p.path.some(c=>c.x===x&&c.y===y));
  }
  corralNextCell(building:Building) {
    return building.kind==='stable'&&building.corral?corralCell(building.x,building.y,building.corral.length):null;
  }
  canExpandCorral(building:Building) {
    const next=this.corralNextCell(building);
    return !!next&&building.progress>=1&&this.cellFree(next.x,next.y);
  }
  expandCorral(id:string) {
    const building=this.buildings.find(b=>b.id===id);
    if(!building||!this.canExpandCorral(building)||!building.corral)return false;
    if((this.stock.wood??0)<CORRAL_COST)return false;
    let remaining=CORRAL_COST;
    for(const store of this.storages) {
      const take=Math.min(store.items.wood??0,remaining);
      if(take>0){store.items.wood=(store.items.wood??0)-take;remaining-=take;}
      if(!remaining)break;
    }
    if(remaining>0)return false;
    const next=this.corralNextCell(building)!;
    this.blocked.add(`${next.x},${next.y}`);
    building.corral.push(next);
    building.materials.wood=(building.materials.wood??0)+CORRAL_COST;
    return true;
  }
  private captureStable(person:Settler) {
    return this.buildings.filter(b=>b.kind==='stable'&&b.progress>=1&&b.corral&&(b.animals?.length??0)<b.corral.length).sort((a,b)=>dist(person,a)-dist(person,b))[0];
  }
  private capture(person:Settler, object:WorldObject) {
    const stable=this.captureStable(person);
    if(!stable)return false;
    stable.animals??=[];
    stable.animals.push({
      id:object.id,kind:object.kind,sex:object.sex??'female',age:object.age??juvenileAge(object.kind),
      health:object.health??animalTraits(object.kind).maxHealth,variant:object.variant??0,
      hunger:10,thirst:10,fear:0,fatigue:0,pregnancy:null,breedingCooldown:0,
    });
    this.world.objects=this.world.objects.filter(o=>o.id!==object.id);
    return true;
  }
  /** Zvířata v ohradě stárnou a stáj je krmí a napájí; šelmy na ně nemohou. */
  private updateLivestock(dt:number) {
    for(const stable of this.buildings) {
      if(stable.kind!=='stable'||stable.progress<1||!stable.animals||!stable.corral)continue;
      for(const animal of [...stable.animals]) {
        const traits=animalTraits(animal.kind);
        animal.variant??=0;animal.hunger??=10;animal.thirst??=10;animal.fear??=0;animal.fatigue??=0;
        animal.breedingCooldown??=0;animal.pregnancy??=null;
        animal.age+=dt;
        animal.hunger=Math.min(100,animal.hunger+traits.hungerRate*dt);
        animal.thirst=Math.min(100,animal.thirst+traits.thirstRate*dt);
        animal.fatigue=Math.max(0,animal.fatigue-dt*2);
        animal.fear=Math.max(0,animal.fear-dt*5);
        animal.breedingCooldown=Math.max(0,animal.breedingCooldown-dt);
        // Stáj doplňuje seno a vodu, takže zvířata nezůstanou hladová ani žíznivá.
        if(animal.hunger>60)animal.hunger=35;
        if(animal.thirst>60)animal.thirst=30;
        if(animal.health<traits.maxHealth)animal.health=Math.min(traits.maxHealth,animal.health+dt*.15);
        if(animal.pregnancy!==null) {
          animal.pregnancy=Math.max(0,animal.pregnancy-dt);
          if(animal.pregnancy<=0&&stable.animals.length<stable.corral.length)this.birthInStable(stable,animal,traits);
        }
      }
      const pending=stable.animals.filter(animal=>animal.pregnancy!==null).length;
      if(stable.animals.length+pending>=stable.corral.length)continue;
      for(const mother of stable.animals) {
        const pendingNow=stable.animals.filter(animal=>animal.pregnancy!==null).length;
        if(stable.animals.length+pendingNow>=stable.corral.length)break;
        if(mother.sex!=='female'||mother.pregnancy!==null||!this.canStableMate(mother))continue;
        const father=stable.animals.find(animal=>animal.sex==='male'&&animal.kind===mother.kind&&this.canStableMate(animal));
        if(!father)continue;
        const traits=animalTraits(mother.kind);
        mother.pregnancy=traits.gestation;
        mother.breedingCooldown=traits.breedRecovery;father.breedingCooldown=traits.breedRecovery;
      }
    }
  }
  private canStableMate(animal:Livestock) {
    const traits=animalTraits(animal.kind);
    return animal.health>traits.maxHealth*.6&&animal.age>=traits.juvenile&&(animal.breedingCooldown??0)<=0&&
      animal.pregnancy===null&&(animal.hunger??0)<=50&&(animal.thirst??0)<=50&&
      (animal.fatigue??0)<=traits.endurance*.5&&(animal.fear??0)<=5;
  }
  private birthInStable(stable:Building,mother:Livestock,traits:AnimalTraits) {
    mother.pregnancy=null;mother.breedingCooldown=POSTPARTUM;
    stable.animals??=[];
    stable.animals.push({
      id:`${stable.id}-young-${++this.livestockSerial}`,kind:mother.kind,
      sex:this.livestockSerial%2?'male':'female',age:0,health:traits.maxHealth,variant:mother.variant??0,
      hunger:10,thirst:10,fear:0,fatigue:0,pregnancy:null,breedingCooldown:0,
    });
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
      const path = findPath(this.world, this.blocked, start, cell, person.size??1.5);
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
    if(person.tower===building.id||person.health<=0||building.progress<1)return false;
    if(building.kind!=='house'&&building.kind!=='tower')return false;
    if(building.kind==='tower'&&!hasBow(person))return false;
    const occupied=this.people.filter(p=>p.sheltered===building.id||p.tower===building.id||(this.jobs.get(p.id)?.kind==='shelter'&&this.jobs.get(p.id)?.target===building.id)).length;
    if(occupied>=(building.kind==='tower'?TOWER_CAPACITY:2))return false;
    this.setAction(person,'move');return this.assign(person,'shelter',building.id,building);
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
  targetDrop(person:Settler,index:number) {
    this.setAction(person,'carry');this.groundTargets.set(person.id,index);this.choose(person);
  }
  private needsCargo(building:Building,person:Settler) {
    return building.progress<1 && person.inventory.some(item=>item.quantity>0 &&
      (item.kind==='wood'||item.kind==='stone') && this.missing(building,item.kind)>0);
  }
  private missing(building:Building,kind:string) {
    return building.progress<1&&(kind==='wood'||kind==='stone')?Math.max(0,COSTS[building.kind][kind]-(building.materials[kind]??0)):0;
  }
  private has(person:Settler,kind:string) {return person.inventory.some(i=>i.kind===kind&&i.quantity>0);}
  private free(person:Settler) {return Math.max(0,CARRY_CAPACITY-inventoryCount(person));}
  private add(person:Settler,kind:string,quantity:number) {
    const amount=Math.max(0,Math.min(quantity,this.free(person)));
    if(amount) {const item=person.inventory.find(i=>i.kind===kind);if(item)item.quantity+=amount;else person.inventory.push({kind,quantity:amount});}
    return amount;
  }
  private clean(person:Settler) {person.inventory=person.inventory.filter(i=>i.quantity>0);}
  private dropItems(position:Cell,items:InventoryItem[],ownerId:string) {
    const present=items.filter(i=>i.quantity>0).map(i=>({...i}));
    if(!present.length)return;
    this.drops.push({ownerId,x:position.x,y:position.y,items:present});
  }
  private putDown(person:Settler,predicate:(item:InventoryItem)=>boolean) {
    this.dropItems(person,person.inventory.filter(predicate),person.id);
    person.inventory=person.inventory.filter(i=>!predicate(i));
  }
  private enforceCapacity(person:Settler) {
    let free=CARRY_CAPACITY;const excess:InventoryItem[]=[];
    for(const item of person.inventory) {const keep=Math.min(item.quantity,free);if(item.quantity>keep)excess.push({kind:item.kind,quantity:item.quantity-keep});item.quantity=keep;free-=keep;}
    this.clean(person);this.dropItems(person,excess,person.id);
  }
  private sites(person:Settler) {
    const preferred=this.buildingTargets.get(person.id);
    return this.buildings.filter(b=>b.progress<1).sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||dist(person,a)-dist(person,b));
  }
  private stores(person:Settler) {return this.storages.filter(s=>!s.factory).sort((a,b)=>dist(person,a)-dist(person,b));}
  private canDeliver(kind:string) {
    return this.storages.some(s=>count(s.items)<s.capacity)||this.buildings.some(b=>this.missing(b,kind)>0);
  }
  private fetchGround(person:Settler,kind?:string,goal?:Building) {
    const candidates=this.drops.map((drop,index)=>({drop,index})).filter(({drop})=>drop.items.some(i=>i.quantity>0&&(!kind||i.kind===kind)&&
      (kind&&isTool(kind)?true:goal?!!kind&&this.missing(goal,kind)>0:this.canDeliver(i.kind))));
    candidates.sort((a,b)=>Number(b.index===this.harvestPiles.get(person.id))-Number(a.index===this.harvestPiles.get(person.id))||dist(person,a.drop)-dist(person,b.drop));
    for(const {drop,index} of candidates)if(this.assign(person,'loot',String(index),drop)) {
      const job=this.jobs.get(person.id)!;job.item=kind;job.goal=goal?.id;person.workStatus='Jde vyzvednout předměty';return true;
    }
    return false;
  }
  private fetchForSite(person:Settler) {
    if(!this.free(person))return false;
    for(const site of this.sites(person))for(const kind of ['wood','stone']) {
      if(!this.missing(site,kind))continue;
      if(this.fetchGround(person,kind,site))return true;
      for(const store of this.stores(person))if((store.items[kind]??0)>0&&this.assign(person,'withdraw',store.id,store)) {
        const job=this.jobs.get(person.id)!;job.item=kind;job.goal=site.id;person.workStatus='Jde pro materiál do skladu';return true;
      }
    }
    return false;
  }
  private returnTools(person:Settler,keep?:string) {
    if(!person.inventory.some(i=>isTool(i.kind)&&i.kind!==keep))return false;
    for(const store of this.stores(person))if(count(store.items)<store.capacity&&this.assign(person,'deposit',store.id,store)) {
      const job=this.jobs.get(person.id)!;job.tool=keep;job.onlyTools=true;person.workStatus='Vrací nástroje do skladu';return true;
    }
    this.putDown(person,i=>isTool(i.kind)&&i.kind!==keep);
    return false;
  }
  private resourceAction(object:WorldObject, person:Settler):WorkAction {
    if(object.category==='animals')return person.action==='catch'?'catch':'hunt';
    return object.category==='trees'?'chop':object.category==='rocks'?'stone':'mine';
  }
  private cancelJob(person:Settler) {
    this.jobs.delete(person.id);person.path=Number.isInteger(person.x)&&Number.isInteger(person.y)?[]:person.path.slice(0,1);this.nextScan.set(person.id,0);
  }
  update(dt: number, advanceAnimals = true) {
    this.clock+=dt;
    this.updateProduction(dt);
    if(advanceAnimals)this.updateLivestock(dt);
    for(const person of this.people) {
      this.enforceCapacity(person);
      if(person.health<=0) {this.jobs.delete(person.id);this.resourceTargets.delete(person.id);continue;}
      if(person.tower){person.workStatus='Hlídá ze strážní věže';continue;}
      if(person.sheltered) {person.workStatus='Schovaný v domě';continue;}
      let job=this.jobs.get(person.id);
      if(job)job.working=false;
      if(!job) {
        if(person.path.length||this.clock<(this.nextScan.get(person.id)??0))continue;
        this.nextScan.set(person.id,this.clock+1);
        this.choose(person);job=this.jobs.get(person.id);
        if(!job) {person.workStatus??=person.action&&person.action!=='move'?'Čeká na dostupnou práci':'Čeká na pokyn';continue;}
      }
      const building=this.buildings.find(b=>b.id===job!.target),storage=this.storages.find(s=>s.id===job!.target);
      const object=this.world.objects.find(o=>o.id===job!.target),drop=job.kind==='loot'?this.drops[Number(job.target)]:undefined;
      const target=building??storage??object??drop;
      const goal=job.goal?this.buildings.find(b=>b.id===job!.goal):undefined;
      if(!target||(job.goal&&(!goal||!this.missing(goal,job.item!)))) {this.cancelJob(person);continue;}
      if(job.kind==='supply'&&!this.needsCargo(building!,person)) {this.cancelJob(person);continue;}
      if(person.path.length) {
        person.workStatus=job.kind==='supply'?'Nese materiál na stavbu':job.kind==='deposit'?(job.onlyTools?'Vrací nástroje do skladu':'Nese náklad do skladu'):job.kind==='tool'?`Jde pro ${toolName(job.tool!)}`:job.kind==='loot'?'Jde vyzvednout předměty':job.kind==='withdraw'?'Jde pro materiál do skladu':'Jde k úkolu';continue;
      }
      if(dist(person,target)>1.15) {if(!this.approach(person,target))this.jobs.delete(person.id);continue;}
      if(job.kind==='supply') {
        for(const item of person.inventory) {const amount=Math.min(item.quantity,this.missing(building!,item.kind));if(amount){building!.materials[item.kind]=(building!.materials[item.kind]??0)+amount;item.quantity-=amount;}}
        this.clean(person);this.jobs.delete(person.id);this.choose(person);
      } else if(job.kind==='deposit') {
        for(const item of person.inventory) {
          if(item.kind===job.tool||(job.onlyTools&&!isTool(item.kind)))continue;
          const amount=Math.max(0,Math.min(item.quantity,storage!.factory?(factoryInputs(storage!.factory).includes(item.kind)?5-(storage!.items[item.kind]??0):0):storage!.capacity-count(storage!.items)));
          storage!.items[item.kind]=(storage!.items[item.kind]??0)+amount;item.quantity-=amount;
        }
        this.clean(person);this.jobs.delete(person.id);this.nextScan.set(person.id,0);person.workStatus='Uložil předměty';
      } else if(job.kind==='withdraw'||job.kind==='tool') {
        const kind=job.kind==='tool'?job.tool!:job.item!;
        const limit=job.kind==='tool'?1:Math.min(this.free(person),goal?this.missing(goal,kind):this.free(person));
        const amount=this.add(person,kind,Math.min(storage!.items[kind]??0,limit));
        storage!.items[kind]=(storage!.items[kind]??0)-amount;
        this.jobs.delete(person.id);this.nextScan.set(person.id,0);
      } else if(job.kind==='loot') {
        for(const item of drop!.items) {
          if(job.item&&item.kind!==job.item)continue;
          const amount=this.add(person,item.kind,Math.min(item.quantity,goal?this.missing(goal,item.kind):item.quantity));item.quantity-=amount;
        }
        drop!.items=drop!.items.filter(i=>i.quantity>0);this.jobs.delete(person.id);this.nextScan.set(person.id,0);
      } else if(job.kind==='shelter') {
        if(this.people.filter(p=>p.sheltered===building!.id||p.tower===building!.id).length<(building!.kind==='tower'?TOWER_CAPACITY:2)) {
          if(building!.kind==='tower') {
            if(!hasBow(person)){this.jobs.delete(person.id);continue;}
            person.towerExit={x:person.x,y:person.y};person.x=building!.x;person.y=building!.y;person.tower=building!.id;person.path=[];person.action='move';
          } else {this.putDown(person,()=>true);person.sheltered=building!.id;person.action='move';}
        }
        this.jobs.delete(person.id);
      } else if(job.kind==='build') {
        if(!this.has(person,'hammer')||building!.progress>=1) {this.jobs.delete(person.id);continue;}
        if(!Object.entries(COSTS[building!.kind]).every(([kind,n])=>(building!.materials[kind]??0)>=n)) {this.jobs.delete(person.id);this.nextScan.set(person.id,0);person.workStatus='Čeká na stavební materiál';continue;}
        building!.progress=Math.min(1,building!.progress+dt/days(3));job.working=true;
        person.workStatus=`Staví · ${Math.round(building!.progress*100)} %`;
        if(building!.progress>=1) {
          this.jobs.delete(person.id);
          if(building!.kind==='warehouse')this.storages.push({id:building!.id,x:building!.x,y:building!.y,capacity:50,items:{},size:FOOTPRINTS.warehouse});
        }
      } else {
        const action=this.resourceAction(object!,person),required=toolFor(action);
        if(required&&!this.has(person,required)) {this.jobs.delete(person.id);this.nextScan.set(person.id,0);continue;}
        if(object!.category==='rocks'&&person.action==='mine'){this.jobs.delete(person.id);continue;}
        job.working=true;job.progress+=dt/(object!.category==='minerals'?MINERAL_MINING_SECONDS:days(1));
        person.workStatus=`${ACTIONS[action]} · ${Math.min(100,Math.round(job.progress*100))} %`;
        if(job.progress>=1) {
          if(action==='catch') {
            const captured=this.capture(person,object!);
            this.jobs.delete(person.id);this.nextScan.set(person.id,0);
            if(captured){person.workStatus='Zvíře je v ohradě';this.choose(person);}
            else person.workStatus='Čeká na volnou ohradu ve stáji';
            continue;
          }
          if(object!.category==='minerals') {
            const mineral=extractMineral(object!);
            if(mineral){this.dropItems(object!,[{kind:mineral,quantity:1}],object!.id);this.harvestPiles.set(person.id,this.drops.length-1);}
            this.jobs.delete(person.id);this.choose(person);continue;
          }
          const kind=object!.category==='trees'?'wood':object!.category==='rocks'?'stone':object!.category==='animals'?'meat':object!.kind;
          this.dropItems(object!,[{kind,quantity:kind==='wood'?5:3}],object!.id);
          this.harvestPiles.set(person.id,this.drops.length-1);
          this.world.objects=this.world.objects.filter(o=>o.id!==object!.id);
          this.blocked.delete(`${object!.x},${object!.y}`);this.jobs.delete(person.id);this.choose(person);
        }
      }
    }
  }
  private choose(person:Settler) {
    person.workStatus=undefined;
    const action=person.action??'move';
    if(action==='move'&&person.inventory.every(i=>isEquipment(i.kind)))return;
    let effective:WorkAction=action;
    if(action==='auto') {
      const unfinished=this.sites(person)[0];
      effective=unfinished?this.missing(unfinished,'wood')?'chop':this.missing(unfinished,'stone')?'stone':'build':'chop';
      if(!unfinished) {
        const choices:[WorkAction,number][]=[['chop',this.stock.wood??0],['stone',this.stock.stone??0],['mine',(this.stock.iron??0)+(this.stock.coal??0)+(this.stock.gold??0)]];
        effective=choices.filter(([a])=>this.world.objects.some(o=>matches(a,o))||this.drops.some(d=>d.items.some(i=>i.quantity>0&&this.productMatches(a,i.kind)))).sort((a,b)=>a[1]-b[1])[0]?.[0]??'move';
      }
    }
    const required=toolFor(effective);
    if((action==='carry'||action==='auto')&&this.feedFactory(person))return;
    if(action==='carry'&&this.returnTools(person))return;
    for(const site of this.sites(person).filter(b=>this.needsCargo(b,person)))if(this.assign(person,'supply',site.id,site)) {person.workStatus='Nese materiál na stavbu';return;}
    if(action!=='carry'&&this.returnTools(person,required))return;
    const cargo=person.inventory.filter(i=>i.kind!==required);
    if(cargo.length) {
      for(const store of this.stores(person))if(count(store.items)<store.capacity&&this.assign(person,'deposit',store.id,store)) {this.jobs.get(person.id)!.tool=required;return;}
      if(action==='auto'||effective==='build')this.putDown(person,i=>i.kind!==required);
      else {person.workStatus='Čeká na místo ve skladu nebo na stavbu';return;}
    }
    if(effective==='catch'&&!this.captureStable(person)) {person.workStatus='Čeká na volnou ohradu ve stáji';return;}
    if(required&&!this.has(person,required)) {
      for(const store of this.stores(person))if((store.items[required]??0)>0&&this.assign(person,'tool',store.id,store)) {this.jobs.get(person.id)!.tool=required;person.workStatus=`Jde pro ${toolName(required)}`;return;}
      if(this.fetchGround(person,required))return;
      person.workStatus=`Čeká na ${toolName(required)}`;return;
    }
    if(action==='carry') {
      const index=this.groundTargets.get(person.id),drop=index===undefined?undefined:this.drops[index];
      if(drop?.items.some(i=>i.quantity>0)) {
        if(this.assign(person,'loot',String(index),drop))return;
      } else this.groundTargets.delete(person.id);
    }
    if(action==='carry'||action==='auto'||effective==='build') {
      if(this.fetchForSite(person))return;
    }
    if(action==='carry') {
      if(this.fetchGround(person))return;
      person.workStatus='Čeká na předměty k přenesení';return;
    }
    if(effective==='move')return;
    if(effective==='build') {
      const sites=this.sites(person),preferred=sites.find(b=>b.id===this.buildingTargets.get(person.id));
      for(const site of preferred?[preferred]:sites)if(Object.entries(COSTS[site.kind]).every(([k,n])=>(site.materials[k]??0)>=n)&&this.assign(person,'build',site.id,site))return;
      person.workStatus='Čeká na stavební materiál';return;
    }
    const explicit=this.world.objects.find(o=>o.id===this.resourceTargets.get(person.id));
    if(explicit&&matches(effective,explicit)) {if(!this.assign(person,'resource',explicit.id,explicit))person.workStatus='K cíli není cesta';return;}
    this.resourceTargets.delete(person.id);
    const kinds=[...new Set(this.drops.flatMap(d=>d.items.filter(i=>i.quantity>0&&this.productMatches(effective,i.kind)).map(i=>i.kind)))];
    for(const kind of kinds)if(this.canDeliver(kind)&&this.fetchGround(person,kind))return;
    if(kinds.length) {person.workStatus='Čeká na místo ve skladu nebo na stavbu';return;}
    const candidates=this.world.objects.filter(o=>matches(effective,o)).sort((a,b)=>dist(person,a)-dist(person,b));
    for(const object of candidates.slice(0,15))if(this.assign(person,'resource',object.id,object))return;
  }
  private productMatches(action:WorkAction,kind:string) {
    return action==='chop'?kind==='wood':action==='stone'?kind==='stone':action==='hunt'?kind==='meat':action==='mine'?['iron','coal','gold'].includes(kind):false;
  }
}
