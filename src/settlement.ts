import { CorralSimulation, type CorralAnimalState } from './corral-simulation';
import { corralBlock, corralCapacity, corralRing, corralConnected } from './corral-layout';
export { corralCapacity, corralCell } from './corral-layout';
import { days } from './game-time';
import { animalJuvenileAge as juvenileAge } from './game-time';
import { calendarLifeCycle } from './game-time';
const animalTraits=(kind:Parameters<typeof rawAnimalTraits>[0])=>calendarLifeCycle(rawAnimalTraits(kind));
import { hasBow, leaveTower, TOWER_CAPACITY } from './tower-defense';
import { extractMineral, MINERAL_MINING_SECONDS } from './minerals';
import { FACTORIES, RECIPES, factoryEntrance, factoryInputs, isFactory, type FactoryKind } from './production';
import { isEquipment } from './equipment';
import { findPath, walkable, buildable, isCarrier, actorMaxHealth, CARRY_CAPACITY, TOOL_KINDS, inventoryCount, type InventoryItem, type Cell, type Settler, type WorkAction, type DeathSite } from './settlers';
import { animalTraits as rawAnimalTraits, canTame } from './animal-rules';
import type { World, WorldObject, Species } from './world';
import { bodySize } from './body-size';
import { compareDemand, compareEconomicDemand, RESERVE_TARGETS } from './economy';

export const ACTIONS: Partial<Record<WorkAction, string>> = { move: 'Pohyb', chop: 'Pokácat strom', stone: 'Vytěžit kámen', catch: 'Chytit zvíře', mine: 'Vytěžit nerost', build: 'Stavět', carry: 'Nosit předměty', auto: 'Automatika' };
export const ITEMS: Record<string, string> = { wood: 'Dřevo', stone: 'Kámen', meat: 'Maso', iron: 'Železo', coal: 'Uhlí', gold: 'Zlato', axe: 'Sekera', pickaxe: 'Krumpáč', hammer: 'Kladivo', rope: 'Lano', steel:'Ocel', sword:'Meč', shield:'Štít', bow:'Luk', armor:'Brnění' };
export type BuildingKind = 'house' | 'warehouse' | 'tower' | 'stable' | FactoryKind;
export const COSTS: Record<BuildingKind, { wood: number; stone: number }> = { house: { wood: 2, stone: 1 }, warehouse: { wood: 3, stone: 2 }, tower: { wood: 2, stone: 2 }, stable: { wood: 6, stone: 5 }, foundry:{wood:4,stone:6}, toolshop:{wood:5,stone:4}, smithy:{wood:4,stone:5} };
export const BUILDING_NAMES: Record<BuildingKind, string> = { house: 'Dům', warehouse: 'Skladiště', tower: 'Strážní věž', stable: 'Stáj', ...FACTORIES };
export const FOOTPRINTS: Record<BuildingKind, number> = { house: 2, warehouse: 3, tower: 1, stable: 3, foundry:3,toolshop:3,smithy:3 };
export const CORRAL_COST = 3;
export const DONKEY_TRAINING_TIME=days(3);
export interface Livestock {
  id: string; kind: Species; sex: 'male' | 'female'; age: number; health: number; variant?: number;
  x?:number; y?:number; motherId?:string; size?:number; state?:CorralAnimalState; hearts?:number;
  hunger?: number; thirst?: number; fear?: number; fatigue?: number;
  pregnancy?: number | null; breedingCooldown?: number;
}
export function stableBase(x: number, y: number): Cell[] {
  return Array.from({ length: 6 }, (_, i) => ({ x: x + i % 3, y: y + Math.floor(i / 3) }));
}
export function initialCorral(x:number,y:number):Cell[]{return corralBlock(x,y);}
export function footprint(kind: BuildingKind, x: number, y: number) {
  if (kind === 'stable') return [...stableBase(x, y), ...initialCorral(x, y)];
  const size = FOOTPRINTS[kind];
  return Array.from({ length: size * size }, (_, i) => ({ x: x + i % size, y: y + Math.floor(i / size) }));
}
function targetSize(target:Cell) {
  const shaped=target as Cell & {kind?:Building['kind'];size?:number};
  return shaped.size??(shaped.kind?FOOTPRINTS[shaped.kind]:undefined)??1;
}
export interface Building extends Cell { id: string; kind: BuildingKind; progress: number; materials: Record<string, number>; production?:{item:string;remaining:number;waiting?:boolean}[]; corral?: Cell[]; animals?: Livestock[]; donkeyTraining?:{animalId:string;remaining:number} }
export interface Storage extends Cell { id: string; capacity: number; items: Record<string, number>; factory?:FactoryKind; size?:number }
export function demolitionRefund(building:Building):InventoryItem[] {
  let materials:Record<string,number>;
  if(building.progress>=1) {
    materials={...COSTS[building.kind]};
    if(building.kind==='stable')materials.wood+=Math.max(0,corralCapacity(building)-1)*CORRAL_COST;
  } else materials=building.materials;
  return Object.entries(materials).map(([kind,quantity])=>({kind,quantity:Math.floor(quantity/2)})).filter(item=>item.quantity>0);
}
interface Job { kind: 'resource' | 'build' | 'supply' | 'deposit' | 'shelter' | 'loot' | 'withdraw' | 'tool' | 'equip'; target: string; progress: number; tool?: string; working?:boolean; item?:string; goal?:string; onlyTools?:boolean; reserve?:boolean; source?:'ground'|'storage' }
const toolFor = (action: WorkAction) => action === 'chop' ? 'axe' : action === 'mine' || action === 'stone' ? 'pickaxe' : action === 'build' ? 'hammer' : action === 'catch' ? 'rope' : undefined;
const toolName = (tool:string) => tool==='axe'?'sekeru':tool==='hammer'?'kladivo':tool==='rope'?'lano':'krumpáč';
const isTool=(kind:string)=>(TOOL_KINDS as readonly string[]).includes(kind)||isEquipment(kind);
const count = (items: Record<string,number>) => Object.values(items).reduce((a,b)=>a+b,0);
const dist = (a: Cell, b: Cell) => {
  const size=targetSize(b);
  return Math.hypot(a.x-Math.max(b.x,Math.min(a.x,b.x+size-1)),a.y-Math.max(b.y,Math.min(a.y,b.y+size-1)));
};
const matches = (action: WorkAction, object: WorldObject) => action === 'chop' ? object.category === 'trees' : action === 'stone' ? object.category === 'rocks' : action === 'hunt' ? false : action === 'catch' ? object.category === 'animals' && canTame(object.kind) : action === 'mine' ? object.category === 'minerals' : false;
const TREE_WORK_RADIUS=6;
const resourceProduct=(object:WorldObject)=>object.category==='trees'?'wood':object.category==='rocks'?'stone':object.kind;
const productionAction=(kind:string):WorkAction|undefined=>kind==='wood'?'chop':kind==='stone'?'stone':['iron','coal','gold'].includes(kind)?'mine':undefined;

export class Settlement {
  buildings: Building[] = [];
  storages: Storage[] = [];
  get stock() { const stock: Record<string,number> = {}; for (const s of this.storages) for (const [k,n] of Object.entries(s.items)) stock[k]=(stock[k]??0)+n; return stock; }
  get demand() {
    const result=this.constructionDemand;
    for(const [kind,quantity] of Object.entries(this.factoryDemand))result[kind]=(result[kind]??0)+quantity;
    return result;
  }
  private demandFor(construction:boolean) {
    const result:Record<string,number>={};
    for(const request of this.demandRequests())if((request.building.progress<1)===construction)
      result[request.kind]=(result[request.kind]??0)+request.quantity;
    return result;
  }
  get constructionDemand() {
    const result=this.demandFor(true);
    const expansion=this.corralWoodDemand;
    if(expansion)result.wood=(result.wood??0)+expansion;
    return result;
  }
  get factoryDemand(){return this.demandFor(false);}
  get corralWood(){return this.storages.filter(s=>!s.factory).reduce((n,s)=>n+(s.items.wood??0),0);}
  private corralWoodRequired(){return this.buildings.filter(b=>this.canExpandCorral(b)).length*CORRAL_COST;}
  get corralWoodDemand(){return Math.max(0,this.corralWoodRequired()-this.corralWood);}
  get reserveDemand() {
    const result:Record<string,number>={};
    for(const [kind,target] of Object.entries(RESERVE_TARGETS)){
      const stored=this.storages.filter(s=>!s.factory).reduce((n,s)=>n+(s.items[kind]??0),0);
      if(stored<target)result[kind]=target-stored;
    }
    return result;
  }
  jobs = new Map<string, Job>();
  released: WorldObject[] = [];
  private clock = 0;
  private nextScan = new Map<string, number>();
  private resourceTargets = new Map<string, string>();
  private harvestPiles = new Map<string,number>();
  private groundTargets = new Map<string,number>();
  private buildingTargets = new Map<string, string>();
  private buildingSerial=0;
  private carrierSerial=0;
  private corrals=new Map<string,CorralSimulation>();
  constructor(private world: World, private people: Settler[], private blocked: Set<string>, private drops: DeathSite[]) {
    const wreck = world.objects.find(o=>o.kind==='wreck') ?? people[0].spawn;
    this.storages.push({id:'wreck-store',x:wreck.x,y:wreck.y,capacity:10,items:{axe:2,pickaxe:2,hammer:2,rope:2,bow:1}});
  }

  private updateProduction(dt:number) {
    for(const building of this.buildings)if(building.progress>=1&&isFactory(building.kind)) {
      let store=this.storages.find(s=>s.id===building.id);
      if(!store){store={id:building.id,x:building.x,y:building.y,size:FOOTPRINTS[building.kind],capacity:factoryInputs(building.kind).length*5,items:{},factory:building.kind};this.storages.push(store);}
      building.production??=[];
      let current=building.production.find(job=>!job.waiting);
      if(!current){
        const demand=this.demand;
        current=building.production.filter(job=>job.waiting&&this.canProduce(building.id,job.item)).sort((a,b)=>compareDemand(a.item,b.item,demand))[0];
        if(!current)continue;
        for(const [kind,n] of Object.entries(RECIPES[current.item].inputs))store.items[kind]-=n;
        current.waiting=false;
      }
      const index=building.production.indexOf(current);
      if(index>0){building.production.splice(index,1);building.production.unshift(current);}
      current.remaining=Math.max(0,current.remaining-dt);
      if(current.remaining===0) {
        const position=factoryEntrance(building);
        this.dropItems(position,[{kind:current.item,quantity:1}],building.id);building.production.shift();
      }
    }
  }
  canProduce(id:string,item:string) {
    const recipe=RECIPES[item],store=this.storages.find(s=>s.id===id);
    return this.canQueueProduction(id,item)&&!!store&&Object.entries(recipe.inputs).every(([kind,n])=>(store.items[kind]??0)>=n);
  }
  canQueueProduction(id:string,item:string) {
    const b=this.buildings.find(b=>b.id===id),recipe=RECIPES[item];
    return !!b&&b.progress>=1&&!!recipe&&recipe.building===b.kind;
  }
  queueProduction(id:string,item:string) {
    if(!this.canQueueProduction(id,item))return false;
    const b=this.buildings.find(b=>b.id===id)!,store=this.storages.find(s=>s.id===id)!,recipe=RECIPES[item];
    const ready=this.canProduce(id,item);
    if(ready)for(const [kind,n] of Object.entries(recipe.inputs))store.items[kind]-=n;
    (b.production??=[]).push({item,remaining:recipe.seconds,waiting:!ready});return true;
  }
  cancelProduction(id:string,item:string) {
    const building=this.buildings.find(b=>b.id===id);
    const jobs=building?.production;
    if(!building||!jobs)return false;
    let index=jobs.length-1;
    while(index>=0&&jobs[index].item!==item)index--;
    if(index<0)return false;
    const [job]=jobs.splice(index,1);
    if(!job.waiting){
      const store=this.storages.find(s=>s.id===id);
      for(const [kind,quantity] of Object.entries(RECIPES[item].inputs)){
        const returned=store?Math.min(quantity,Math.max(0,5-(store.items[kind]??0))):0;
        if(store&&returned)store.items[kind]=(store.items[kind]??0)+returned;
        if(returned<quantity)this.dropItems(factoryEntrance(building),[{kind,quantity:quantity-returned}],id);
      }
    }
    return true;
  }
  private demandRequests() {
    return this.buildings.flatMap(building=>{
      const kinds=building.progress<1?['wood','stone']:isFactory(building.kind)?factoryInputs(building.kind):[];
      return kinds.map(kind=>({building,kind,quantity:this.missing(building,kind)})).filter(r=>r.quantity>0);
    });
  }
  private sortedRequests(person:Settler,kind?:string,construction?:boolean) {
    const buildingDemand=this.constructionDemand,factoryDemand=this.factoryDemand;
    return this.demandRequests().filter(r=>(!kind||r.kind===kind)&&(construction===undefined||(r.building.progress<1)===construction)).sort((a,b)=>
      Number(b.building.progress<1)-Number(a.building.progress<1)||compareDemand(a.kind,b.kind,a.building.progress<1?buildingDemand:factoryDemand)||b.quantity-a.quantity||dist(person,a.building)-dist(person,b.building));
  }
  private deliverDemandCargo(person:Settler) {
    for(const construction of [true,false]) {
      for(const {building,kind} of this.sortedRequests(person,undefined,construction)) {
        if(!this.has(person,kind))continue;
        const factory=building.progress>=1&&isFactory(building.kind);
        if(this.assign(person,factory?'deposit':'supply',building.id,building)) {
          person.workStatus=factory?'Nese suroviny do výrobny':'Nese materiál na stavbu';return true;
        }
      }
      if(construction&&this.corralWoodDemand&&this.deliverStockCargo(person,{wood:this.corralWoodDemand}))return true;
    }
    return this.deliverStockCargo(person,this.reserveDemand);
  }
  private deliverStockCargo(person:Settler,requests:Record<string,number>) {
    for(const kind of Object.keys(requests).sort((a,b)=>compareDemand(a,b,requests)))if(this.has(person,kind)) {
      for(const store of this.stores(person))if(count(store.items)<store.capacity&&this.assign(person,'deposit',store.id,store)) {
        const keep=toolFor(productionAction(kind)!);
        if(person.action==='auto'&&keep&&this.has(person,keep))this.jobs.get(person.id)!.tool=keep;
        person.workStatus='Doplňuje zásobu ve skladu';return true;
      }
    }
    return false;
  }
  private fetchDemand(person:Settler,kind?:string,tier?:boolean) {
    if(person.inventory.some(i=>i.quantity>0&&!isTool(i.kind)))return false;
    for(const construction of [true,false]) {
      if(tier!==undefined&&tier!==construction)continue;
      for(const {building,kind:product,quantity} of this.sortedRequests(person,kind,construction)) {
        const incoming=this.people.filter(p=>p.id!==person.id&&p.health>0).reduce((sum,p)=>{
          const job=this.jobs.get(p.id);
          if(job?.target===building.id&&(job.kind==='supply'||job.kind==='deposit'))return sum+p.inventory.filter(i=>i.kind===product).reduce((n,i)=>n+i.quantity,0);
          if(job?.goal===building.id&&job.item===product&&(job.kind==='withdraw'||job.kind==='loot'))return sum+Math.min(quantity,this.free(p));
          return sum;
        },0);
        if(incoming>=quantity)continue;
        const ground=this.drops.some(d=>d.items.some(i=>i.kind===product&&i.quantity>0));
        const stores=this.stores(person).filter(s=>(s.items[product]??0)>0);
        if(!ground&&!stores.length)continue;
        if(!this.free(person)){if(this.returnTools(person))return true;continue;}
        if(ground&&this.fetchGround(person,product,building))return true;
        for(const store of stores)if(this.assign(person,'withdraw',store.id,store)) {
          const job=this.jobs.get(person.id)!;job.item=product;job.goal=building.id;return true;
        }
      }
      if(construction&&(!kind||kind==='wood')&&this.corralWoodDemand&&this.stores(person).some(s=>count(s.items)<s.capacity)&&this.drops.some(d=>d.items.some(i=>i.kind==='wood'&&i.quantity>0))) {
        if(!this.free(person))return this.returnTools(person);
        if(this.fetchGround(person,'wood'))return true;
      }
    }
    if(!kind)for(const product of Object.keys(this.reserveDemand).sort((a,b)=>compareDemand(a,b,{},this.reserveDemand)))if(this.fetchReserve(person,product))return true;
    return false;
  }
  private fetchReserve(person:Settler,kind:string) {
    if(person.inventory.some(i=>i.quantity>0&&!isTool(i.kind))||!this.reserveDemand[kind]||!this.stores(person).some(s=>count(s.items)<s.capacity))return false;
    if(!this.drops.some(d=>d.items.some(i=>i.kind===kind&&i.quantity>0)))return false;
    if(!this.free(person))return this.returnTools(person);
    if(!this.fetchGround(person,kind))return false;
    this.jobs.get(person.id)!.reserve=true;return true;
  }
  private availableSupply(kind:string,reserve=false) {
    let total=reserve?0:this.storages.filter(s=>!s.factory).reduce((n,s)=>n+(s.items[kind]??0),0);
    // Expansion demand is already reduced by the wood reserved in ordinary stores.
    if(!reserve&&kind==='wood')total-=Math.min(this.corralWood,this.corralWoodRequired());
    total+=this.drops.reduce((n,d)=>n+d.items.filter(i=>i.kind===kind).reduce((n,i)=>n+i.quantity,0),0);
    total+=this.people.filter(p=>p.health>0).reduce((n,p)=>n+p.inventory.filter(i=>i.kind===kind).reduce((n,i)=>n+i.quantity,0),0);
    for(const job of this.jobs.values())if(job.kind==='resource') {
      const object=this.world.objects.find(o=>o.id===job.target);
      if(object&&resourceProduct(object)===kind)total+=kind==='wood'?5:kind==='stone'?3:1;
    }
    return reserve?Math.max(0,total-(this.demand[kind]??0)):total;
  }
  equip(person:Settler,kind:string) {
    if(isCarrier(person)||kind!=='armor'||(person.equipment??[]).length)return false;
    const item=person.inventory.find(i=>i.kind===kind&&i.quantity>0);if(!item)return false;
    item.quantity--;this.clean(person);this.putOnArmor(person);return true;
  }
  private putOnArmor(person:Settler) {
    const oldMax=actorMaxHealth(person);person.equipment=[{kind:'armor',quantity:1}];
    person.health=Math.max(0,Math.min(actorMaxHealth(person),person.health*actorMaxHealth(person)/oldMax));
  }
  canWearArmor(person:Settler) {
    return !isCarrier(person)&&person.health>0&&!(person.equipment?.length)&&(
      this.has(person,'armor')||this.storages.some(s=>!s.factory&&(s.items.armor??0)>0)||this.drops.some(d=>d.items.some(i=>i.kind==='armor'&&i.quantity>0)));
  }
  requestArmor(person:Settler) {
    if(!this.canWearArmor(person))return false;
    if(this.has(person,'armor'))return this.equip(person,'armor');
    const sources=[
      ...this.stores(person).filter(s=>(s.items.armor??0)>0).map(store=>({position:store,target:store.id,source:'storage' as const})),
      ...this.drops.flatMap((drop,index)=>drop.items.some(i=>i.kind==='armor'&&i.quantity>0)?[{position:drop,target:String(index),source:'ground' as const}]:[]),
    ].sort((a,b)=>dist(person,a.position)-dist(person,b.position));
    this.setAction(person,'move');
    for(const source of sources)if(this.assign(person,'equip',source.target,source.position)){
      this.jobs.get(person.id)!.source=source.source;person.workStatus='Jde si obléct brnění';return true;
    }
    return false;
  }
  unequip(person:Settler,kind:string) {
    if(isCarrier(person))return false;
    const items=person.equipment??[],index=items.findIndex(i=>i.kind===kind);if(index<0)return false;
    const oldMax=actorMaxHealth(person);
    if(this.add(person,kind,1)===0)this.dropItems(person,[{kind,quantity:1}],person.id);
    items.splice(index,1);person.health=Math.max(0,Math.min(actorMaxHealth(person),person.health*actorMaxHealth(person)/oldMax));return true;
  }
  takeEquipment(person:Settler,kind:string) {
    if(isCarrier(person)||!isEquipment(kind)||this.free(person)<1)return false;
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
    if(isCarrier(person))action='carry';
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
    for(const job of building.production??[])if(!job.waiting)this.dropItems(building,Object.entries(RECIPES[job.item].inputs).map(([kind,quantity])=>({kind,quantity})),building.id);
    const storage=this.storages.find(s=>s.id===id);
    if(storage) {
      this.dropItems(building,Object.entries(storage.items).map(([kind,quantity])=>({kind,quantity})),`${id}-storage`);
      storage.items={};
    }
    for(const [index,animal] of (building.animals??[]).entries()) {
      const cell=animal.x!==undefined&&animal.y!==undefined?{x:animal.x,y:animal.y}:building.corral?.[index]??{x:building.x,y:building.y};
      this.released.push({...animal,id:animal.id,kind:animal.kind,category:'animals',x:cell.x,y:cell.y,variant:animal.variant??0,sex:animal.sex,age:animal.age,health:animal.health});
    }
    this.corrals.delete(id);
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
    return this.nextCorralBlock(building)?.[0]??null;
  }
  private nextCorralBlock(building:Building) {
    if(building.kind!=='stable'||!building.corral||building.progress<1)return null;
    const occupied=new Set(building.corral.map(c=>`${c.x},${c.y}`));
    // A connected extension can reach at most one ring beyond the existing pen.
    const rings=1+Math.ceil(Math.max(...building.corral.map(c=>Math.max(Math.abs(c.x-building.x-1),Math.abs(c.y-building.y))))/2);
    for(let ring=1;ring<=rings;ring++) {
      for(const direction of [1,-1] as const) {
        for(const block of corralRing(building.x,building.y,direction,ring)) {
          if(!corralConnected(block,occupied))continue;
          if(block.every(c=>this.cellFree(c.x,c.y)))return block;
        }
      }
    }
    return null;
  }
  canExpandCorral(building:Building) {
    return this.nextCorralBlock(building)!==null;
  }
  expandCorral(id:string) {
    const building=this.buildings.find(b=>b.id===id);
    if(!building||!building.corral)return false;
    const next=this.nextCorralBlock(building);
    if(!next)return false;
    if(this.corralWood<CORRAL_COST)return false;
    let remaining=CORRAL_COST;
    for(const store of this.storages.filter(s=>!s.factory)) {
      const take=Math.min(store.items.wood??0,remaining);
      if(take>0){store.items.wood=(store.items.wood??0)-take;remaining-=take;}
      if(!remaining)break;
    }
    if(remaining>0)return false;
    for(const cell of next)this.blocked.add(`${cell.x},${cell.y}`);
    building.corral.push(...next);
    building.materials.wood=(building.materials.wood??0)+CORRAL_COST;
    return true;
  }
  private captureStable(person:Settler) {
    return this.buildings.filter(b=>b.kind==='stable'&&b.progress>=1&&b.corral&&(b.animals?.length??0)+(b.animals??[]).filter(a=>a.pregnancy!=null).length<corralCapacity(b)).sort((a,b)=>dist(person,a)-dist(person,b))[0];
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
  corralSimulation(building:Building){
    let corral=this.corrals.get(building.id);
    if(!corral){corral=new CorralSimulation(building,this.world.seed+building.x*71+building.y*19);this.corrals.set(building.id,corral);}
    return corral;
  }
  releaseAnimal(id:string,animalId:string) {
    const building=this.buildings.find(b=>b.id===id&&b.kind==='stable'&&b.progress>=1);
    const animal=building?.animals?.find(a=>a.id===animalId&&a.health>0);
    if(!building||!animal)return false;
    const origin={x:animal.x??building.x+3,y:animal.y??building.y};
    const spots=new Map<string,Cell>();
    for(const cell of [...stableBase(building.x,building.y),...(building.corral??[])]) {
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
        const next={x:cell.x+dx,y:cell.y+dy};spots.set(`${next.x},${next.y}`,next);
      }
    }
    const spot=[...spots.values()].sort((a,b)=>dist(a,origin)-dist(b,origin)).find(c=>
      walkable(this.world,this.blocked,c,bodySize(animal))&&
      !this.people.some(p=>dist(p,c)<.8)&&!this.world.objects.some(o=>dist(o,c)<.8)&&!this.released.some(o=>dist(o,c)<.8));
    if(!spot)return false;
    this.released.push({...animal,...spot,category:'animals',variant:animal.variant??0});
    building.animals=building.animals!.filter(a=>a.id!==animalId);
    if(building.donkeyTraining?.animalId===animalId)building.donkeyTraining=undefined;
    this.corrals.get(id)?.sync();
    return true;
  }
  private updateLivestock(dt:number){
    for(const building of this.buildings)if(building.kind==='stable'&&building.progress>=1)this.corralSimulation(building).update(dt);
  }
  private trainingCandidate(building:Building){
    return building.animals?.find(animal=>animal.kind==='donkey'&&animal.health>0&&animal.age>=juvenileAge('donkey')&&animal.pregnancy==null);
  }
  canTrainDonkey(id:string){
    const building=this.buildings.find(b=>b.id===id);
    return !!building&&building.kind==='stable'&&building.progress>=1&&!building.donkeyTraining&&!!this.trainingCandidate(building);
  }
  trainDonkey(id:string){
    if(!this.canTrainDonkey(id))return false;
    const building=this.buildings.find(b=>b.id===id)!;
    building.donkeyTraining={animalId:this.trainingCandidate(building)!.id,remaining:DONKEY_TRAINING_TIME};
    return true;
  }
  private updateDonkeyTraining(dt:number){
    for(const building of this.buildings){
      const job=building.donkeyTraining;if(!job)continue;
      const animal=building.animals?.find(a=>a.id===job.animalId&&a.kind==='donkey'&&a.health>0);
      if(!animal){building.donkeyTraining=undefined;continue;}
      job.remaining=Math.max(0,job.remaining-Math.max(0,dt));if(job.remaining>0)continue;
      const entrance={x:building.x+1,y:building.y+2},spots:Cell[]=[];
      for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++)spots.push({x:entrance.x+dx,y:entrance.y+dy});
      spots.sort((a,b)=>Math.hypot(a.x-entrance.x,a.y-entrance.y)-Math.hypot(b.x-entrance.x,b.y-entrance.y));
      const spot=spots.find(cell=>walkable(this.world,this.blocked,cell,1.4)&&!this.people.some(p=>Math.hypot(p.x-cell.x,p.y-cell.y)<.8)&&!this.world.objects.some(o=>Math.hypot(o.x-cell.x,o.y-cell.y)<.8));
      if(!spot)continue;
      const serial=++this.carrierSerial;
      this.people.push({kind:'donkey-carrier',id:`donkey-carrier-${serial}`,name:serial===1?'Oslík nosič':`Oslík nosič ${serial}`,description:'Vytrvalý pomocník s brašnami. Sám nosí předměty, nepotřebuje jíst ani pít. Pozor na šelmy!',appearance:'donkey',color:0x96948a,size:1.4,...spot,spawn:{...spot},health:Math.min(75,animal.health),inventory:[],equipment:[],path:[],action:'carry'});
      building.animals=building.animals!.filter(a=>a.id!==animal.id);building.donkeyTraining=undefined;
    }
  }
  removeCarrier(id:string){
    const index=this.people.findIndex(p=>p.id===id&&isCarrier(p));if(index<0)return false;
    const person=this.people[index];this.dropItems(person,person.inventory,person.id);person.inventory=[];
    this.jobs.delete(id);this.nextScan.delete(id);this.resourceTargets.delete(id);this.harvestPiles.delete(id);this.groundTargets.delete(id);this.buildingTargets.delete(id);
    this.people.splice(index,1);return true;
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
    if(isCarrier(person)&&!['loot','withdraw','supply','deposit'].includes(kind))return false;
    if(kind==='build'&&!person.inventory.some(i=>i.kind==='hammer'&&i.quantity>0)) return false;
    if (person.health <= 0 || !this.approach(person, position)) return false;
    person.sheltered = undefined; this.jobs.set(person.id, { kind, target, progress: 0 }); return true;
  }
  enter(person: Settler, building: Building) {
    if(this.entryBlockReason(person,building))return false;
    this.setAction(person,'move');return this.assign(person,'shelter',building.id,building);
  }
  entryBlockReason(person:Settler,building:Building):string|null {
    if(isCarrier(person))return 'Oslík nosič nemůže vstoupit do budovy.';
    if(person.tower===building.id)return 'Postava už tuto věž obsazuje.';
    if(person.health<=0)return 'Postava se právě vrací k lodi.';
    if(building.progress<1)return 'Budova ještě není dokončená.';
    if(building.kind!=='house'&&building.kind!=='tower')return 'Do této budovy nelze vstoupit.';
    if(building.kind==='tower'&&!hasBow(person))return 'Pro obsazení věže musí mít postava luk v ruce.';
    const occupied=this.people.filter(p=>p.sheltered===building.id||p.tower===building.id||(this.jobs.get(p.id)?.kind==='shelter'&&this.jobs.get(p.id)?.target===building.id)).length;
    if(occupied>=(building.kind==='tower'?TOWER_CAPACITY:2))return building.kind==='tower'?'Věž je obsazená. Pojme jednoho lučištníka.':'Dům je plný.';
    return null;
  }
  target(person: Settler, object: WorldObject) {
    if(isCarrier(person))return false;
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
    if(building.progress>=1&&isFactory(building.kind)&&factoryInputs(building.kind).includes(kind))
      return Math.max(0,5-(this.storages.find(s=>s.id===building.id)?.items[kind]??0));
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
    return this.storages.some(s=>!s.factory&&count(s.items)<s.capacity)||this.buildings.some(b=>this.missing(b,kind)>0);
  }
  private fetchGround(person:Settler,kind?:string,goal?:Building) {
    const construction=this.constructionDemand,factory=this.factoryDemand,reserve=this.reserveDemand;
    const compare=(a:string,b:string)=>compareEconomicDemand(a,b,construction,factory,reserve);
    const priority=(drop:DeathSite)=>drop.items.filter(i=>i.quantity>0&&(!kind||i.kind===kind)).map(i=>i.kind).sort(compare)[0]??'';
    const candidates=this.drops.map((drop,index)=>({drop,index})).filter(({drop})=>drop.items.some(i=>i.quantity>0&&(!kind||i.kind===kind)&&
      (kind&&isTool(kind)?true:goal?!!kind&&this.missing(goal,kind)>0:this.canDeliver(i.kind))));
    candidates.sort((a,b)=>compare(priority(a.drop),priority(b.drop))||Number(b.index===this.harvestPiles.get(person.id))-Number(a.index===this.harvestPiles.get(person.id))||dist(person,a.drop)-dist(person,b.drop));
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
    this.updateDonkeyTraining(dt);
    if(advanceAnimals)this.updateLivestock(dt);
    for(const person of [...this.people]) {
      if(isCarrier(person)&&person.health<=0){this.removeCarrier(person.id);continue;}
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
      const object=this.world.objects.find(o=>o.id===job!.target),drop=job.kind==='loot'||(job.kind==='equip'&&job.source==='ground')?this.drops[Number(job.target)]:undefined;
      const target=building??storage??object??drop;
      const goal=job.goal?this.buildings.find(b=>b.id===job!.goal):undefined;
      if(!target||(job.goal&&(!goal||!this.missing(goal,job.item!)))) {this.cancelJob(person);continue;}
      if(job.kind==='equip'&&((person.equipment?.length??0)>0||(job.source==='storage'?(storage?.items.armor??0)<1:!drop?.items.some(i=>i.kind==='armor'&&i.quantity>0)))){this.cancelJob(person);continue;}
      if(job.kind==='resource'&&job.item&&object&&resourceProduct(object)!==job.item){this.cancelJob(person);continue;}
      if(job.kind==='supply'&&!this.needsCargo(building!,person)) {this.cancelJob(person);continue;}
      if(job.kind==='equip'&&person.path.length){person.workStatus='Jde si obléct brnění';continue;}
      if(person.path.length) {
        person.workStatus=job.kind==='supply'?'Nese materiál na stavbu':job.kind==='deposit'?(job.onlyTools?'Vrací nástroje do skladu':'Nese náklad do skladu'):job.kind==='tool'?`Jde pro ${toolName(job.tool!)}`:job.kind==='loot'?'Jde vyzvednout předměty':job.kind==='withdraw'?'Jde pro materiál do skladu':'Jde k úkolu';continue;
      }
      if(dist(person,target)>1.15) {if(!this.approach(person,target))this.jobs.delete(person.id);continue;}
      if(job.kind==='equip') {
        if(job.source==='storage')storage!.items.armor--;
        else {drop!.items.find(i=>i.kind==='armor'&&i.quantity>0)!.quantity--;drop!.items=drop!.items.filter(i=>i.quantity>0);}
        this.putOnArmor(person);this.jobs.delete(person.id);person.workStatus='Oblékl si brnění';
      } else if(job.kind==='supply') {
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
        const construction=this.constructionDemand,factory=this.factoryDemand,reserve=this.reserveDemand;
        for(const item of [...drop!.items].sort((a,b)=>compareEconomicDemand(a.kind,b.kind,construction,factory,reserve))) {
          if(job.item&&item.kind!==job.item)continue;
          const needed=goal?this.missing(goal,item.kind):job.reserve?(this.reserveDemand[item.kind]??0):item.quantity;
          const amount=this.add(person,item.kind,Math.min(item.quantity,needed));item.quantity-=amount;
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
          if(building!.kind==='warehouse')this.storages.push({id:building!.id,x:building!.x,y:building!.y,capacity:100,items:{},size:FOOTPRINTS.warehouse});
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
    if(isCarrier(person))person.action='carry';
    const action=person.action??'move';
    if(action==='move'&&person.inventory.every(i=>isEquipment(i.kind)))return;
    let effective:WorkAction=action,product:string|undefined;
    if(action==='auto'||action==='carry') {
      if(this.deliverDemandCargo(person))return;
      if(action==='carry') {
        if(!isCarrier(person)&&this.returnTools(person))return;
        const index=this.groundTargets.get(person.id),drop=index===undefined?undefined:this.drops[index];
        if(drop?.items.some(i=>i.quantity>0)) {
          if(this.free(person)&&this.assign(person,'loot',String(index),drop))return;
        }else this.groundTargets.delete(person.id);
        if(this.fetchDemand(person))return;
      } else {
        effective='move';
        for(const construction of [true,false]) {
          const demand=construction?this.constructionDemand:this.factoryDemand;
          const kinds=Object.keys(demand).sort((a,b)=>compareDemand(a,b,demand));
          for(const kind of kinds) {
            if(this.fetchDemand(person,kind,construction))return;
            const task=productionAction(kind);
            const needed=construction?demand[kind]:(this.demand[kind]??0);
            if(task&&this.canDeliver(kind)&&this.availableSupply(kind)<needed&&this.world.objects.some(o=>matches(task,o)&&resourceProduct(o)===kind)) {
              effective=task;product=kind;break;
            }
        }
        if(effective==='move'&&construction&&this.sites(person).some(b=>!this.missing(b,'wood')&&!this.missing(b,'stone')))effective='build';
        if(effective!=='move')break;
        }
        if(effective==='move') {
          const reserve=this.reserveDemand;
          for(const kind of Object.keys(reserve).sort((a,b)=>compareDemand(a,b,{},reserve))) {
            if(this.fetchReserve(person,kind))return;
            const task=productionAction(kind);
            if(task&&this.canDeliver(kind)&&this.availableSupply(kind,true)<reserve[kind]&&this.world.objects.some(o=>matches(task,o)&&resourceProduct(o)===kind)) {
              effective=task;product=kind;break;
            }
          }
        }
      }
    }
    const required=toolFor(effective);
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
    if(effective==='build') {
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
    const kinds=[...new Set(this.drops.flatMap(d=>d.items.filter(i=>i.quantity>0&&this.productMatches(effective,i.kind)&&(!product||i.kind===product)).map(i=>i.kind)))];
    for(const kind of kinds)if(this.canDeliver(kind)&&this.fetchGround(person,kind))return;
    if(kinds.length) {person.workStatus='Čeká na místo ve skladu nebo na stavbu';return;}
    for(const object of this.resourceCandidates(person,effective,product))if(this.assign(person,'resource',object.id,object)){
      this.jobs.get(person.id)!.item=product;return;
    }
  }
  private resourceCandidates(person:Settler,action:WorkAction,product?:string) {
    const objects=this.world.objects.filter(o=>matches(action,o)&&(!product||resourceProduct(o)===product));
    if(action!=='chop'){const demand=this.demand;return objects.sort((a,b)=>compareDemand(resourceProduct(a),resourceProduct(b),demand)||dist(person,a)-dist(person,b)).slice(0,15);}
    const stores=this.storages.filter(s=>!s.factory);
    const ranked=objects.map(object=>{
      const storageDistance=Math.min(...stores.map(store=>dist(object,store)));
      const buildingDistance=Math.min(...this.buildings.map(building=>dist(object,building)));
      const tier=storageDistance<=TREE_WORK_RADIUS?0:buildingDistance<=TREE_WORK_RADIUS?1:2;
      return {object,tier,proximity:tier===0?storageDistance:tier===1?buildingDistance:0,distance:dist(person,object)};
    }).sort((a,b)=>a.tier-b.tier||a.proximity-b.proximity||a.distance-b.distance);
    // Keep pathfinding bounded, but try the next priority if nearby trees are unreachable.
    return [0,1,2].flatMap(tier=>ranked.filter(candidate=>candidate.tier===tier).slice(0,15).map(candidate=>candidate.object));
  }
  private productMatches(action:WorkAction,kind:string) {
    return action==='chop'?kind==='wood':action==='stone'?kind==='stone':action==='hunt'?kind==='meat':action==='mine'?['iron','coal','gold'].includes(kind):false;
  }
}
