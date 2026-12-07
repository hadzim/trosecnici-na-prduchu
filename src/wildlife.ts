import { days, GESTATION, BREEDING_INTERVAL, POSTPARTUM } from './game-time';
import { inTowerZone, blockTowerZones, fleeTower, type TowerZone } from './tower-defense';
import { bodySize } from './body-size';
import { findPath, walkable, type Cell, type Settler } from './settlers';
import { randomFrom, ANIMAL_ADULT_AGE, type PredatorKind, type World, type WorldObject } from './world';

export const GROUP_RADIUS = 3;
export const PREDATOR_SLEEP_SECONDS=days(8);
export const BREEDING_INTERVAL_SECONDS=BREEDING_INTERVAL;
export const PREGNANCY_SECONDS=GESTATION;
export const HEART_SECONDS=5;
export const isJuvenile=(object:WorldObject)=>(object.age??ANIMAL_ADULT_AGE)<ANIMAL_ADULT_AGE;
export function isProtected(person: Settler, people: Settler[]) {
  return person.health > 0 && (!!person.sheltered || !!person.tower || people.some(other => other.id !== person.id && other.health > 0 && !other.sheltered && !other.tower && Math.hypot(person.x - other.x, person.y - other.y) <= GROUP_RADIUS));
}
export interface WildlifeAgent {
  object: WorldObject;
  path: Cell[];
  state: 'wandering' | 'hunting' | 'attacking' | 'eating' | 'sleeping' | 'fleeing' | 'seeking-mate' | 'mating';
  targetId: string | null;
  cooldown: number;
  think: number;
  eating: number;
  sleeping:number;
  breedingCooldown:number;
  hearts:number;
  pregnancy:number|null;
  random: () => number;
}
export type WildlifeEvent = { type: 'eaten' | 'hit' | 'died'; hunter: WorldObject; victimId: string } | {type:'born';baby:WorldObject};
const SPEED: Record<PredatorKind, number> = { wolf: 2.2, bear: 1.3, tiger: 2.6, jaguar: 2.5 };
const DAMAGE: Record<PredatorKind, number> = { wolf: 18, bear: 28, tiger: 22, jaguar: 20 };
const distance = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y);
const rounded = (cell: Cell): Cell => ({ x: Math.round(cell.x), y: Math.round(cell.y) });

export class WildlifeSimulation {
  agents: WildlifeAgent[];
  private guardZones:TowerZone[]=[];
  private birthSerial=0;
  constructor(private world: World, private people: Settler[], private blocked: Set<string>,private getGuardZones:()=>TowerZone[]=()=>[]) {
    const counts=new Map<string,number>();
    this.agents = world.objects.filter(o => o.category === 'animals' || o.category === 'predators').map((object, i) => {
      const count=counts.get(object.kind)??0;counts.set(object.kind,count+1);
      object.sex??=count%2?'female':'male';object.age??=ANIMAL_ADULT_AGE;
      return this.makeAgent(object,i);
    });
  }
  private makeAgent(object:WorldObject,index:number):WildlifeAgent {
    object.size??=bodySize(object);
    object.health??=object.category==='predators'?100:40;
    return {object,path:[],state:'wandering',targetId:null,cooldown:0,think:1+index%4,eating:0,sleeping:0,hearts:0,pregnancy:null,breedingCooldown:BREEDING_INTERVAL_SECONDS,random:randomFrom(this.world.seed+index*371)};
  }

  update(dt: number): WildlifeEvent[] {
    this.guardZones=this.getGuardZones();
    const outside=new Map(this.agents.filter(a=>a.object.category==='predators'&&!inTowerZone(a.object,this.guardZones)).map(a=>[a.object,{x:a.object.x,y:a.object.y}]));
    const events: WildlifeEvent[] = [];
    const protectedPeople = this.people.filter(person => !person.sheltered && !person.tower && isProtected(person, this.people));
    const dangerousGround = new Set(this.blocked);
    for (const person of protectedPeople) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const cell = { x: Math.round(person.x) + dx, y: Math.round(person.y) + dy };
      if (distance(cell, person) <= 2.5) dangerousGround.add(`${cell.x},${cell.y}`);
    }
    const peacefulGround=new Set(dangerousGround);blockTowerZones(dangerousGround,this.world,this.guardZones);
    const livePrey = this.agents.filter(agent => agent.object.category === 'animals' && agent.object.health! > 0);
    const hunters = this.agents.filter(agent => agent.object.category === 'predators'&&!isJuvenile(agent.object)&&agent.sleeping<=0&&agent.eating<=0&&agent.hearts<=0);
    for (const agent of this.agents) {
      const object = agent.object, predator = object.category === 'predators';
      if(fleeTower(agent,this.world,this.blocked,this.guardZones,dt))continue;
      if (object.health! <= 0) continue;
      const wasJuvenile=isJuvenile(object);
      object.age=Math.min(ANIMAL_ADULT_AGE,(object.age??ANIMAL_ADULT_AGE)+dt);
      if(!wasJuvenile)agent.breedingCooldown=Math.max(0,agent.breedingCooldown-dt);
      agent.hearts=Math.max(0,agent.hearts-dt);
      if(agent.pregnancy!==null)agent.pregnancy=Math.max(0,agent.pregnancy-dt);
      agent.cooldown -= dt; agent.think -= dt;
      if(agent.hearts>0){agent.path=[];continue;}
      if(agent.state==='mating'){agent.state='wandering';agent.think=0;}
      if(agent.eating>0) {
        agent.eating=Math.max(0,agent.eating-dt);
        if(agent.eating===0){agent.state='sleeping';agent.sleeping=PREDATOR_SLEEP_SECONDS;agent.path=[];agent.targetId=null;}
        continue;
      }
      if(agent.sleeping>0) {
        agent.sleeping=Math.max(0,agent.sleeping-dt);
        if(agent.sleeping>0)continue;
        agent.state='wandering';agent.think=0;
      }
      const personTarget = this.people.find(person => person.id === agent.targetId);
      if (personTarget && (personTarget.health <= 0 || isProtected(personTarget, this.people))) {
        agent.targetId = null; agent.think = 0; agent.state = 'wandering';
        // Finish only the current tile edge before retreating from a newly formed group.
        agent.path = Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : agent.path.slice(0, 1);
      }
      if (agent.path.length) {
        const destination = agent.path[0];
        if (!walkable(this.world,this.blocked,destination,bodySize(object))) {
          const back = { x: destination.x > object.x ? Math.floor(object.x) : Math.ceil(object.x), y: destination.y > object.y ? Math.floor(object.y) : Math.ceil(object.y) };
          agent.path = Number.isInteger(object.x) && Number.isInteger(object.y) ? [] : [back];
          agent.think = 0;
        }
      }
      if (agent.path.length) {
        const next = agent.path[0], dx = next.x - object.x, dy = next.y - object.y, length = Math.hypot(dx, dy);
        const speed = predator&&!isJuvenile(object) ? agent.state==='hunting'?SPEED[object.kind as PredatorKind]:.65 : agent.state === 'fleeing' ? 1.9 : isJuvenile(object) ? .65 : .4;
        const step = dt * speed;
        if (length <= step) { object.x = next.x; object.y = next.y; agent.path.shift(); }
        else { object.x += dx / length * step; object.y += dy / length * step; }
      }
      // Replan at tile boundaries so a chase cannot cut through a rock or across water.
      if (!Number.isInteger(object.x) || !Number.isInteger(object.y)) continue;
      if (predator&&!isJuvenile(object)) {
        const preyTarget = livePrey.find(prey => prey.object.id === agent.targetId && prey.object.health! > 0);
        const target = personTarget?.health && !isProtected(personTarget, this.people) ? personTarget : preyTarget?.object;
        if (target && !inTowerZone(object,this.guardZones)&&!inTowerZone(target,this.guardZones)&&walkable(this.world,this.blocked,rounded(target),bodySize(object)) && distance(object, target) <= 1.1 && !protectedPeople.some(person => distance(person, object) < 2.5)) {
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
        ].filter(target=>!inTowerZone(target,this.guardZones)).filter(target => distance(object, target) < 11).sort((a, b) => distance(object, a) - distance(object, b));
        agent.targetId = null;
        for (const candidate of candidates.slice(0, 5)) {
          const route = findPath(this.world, dangerousGround, object, rounded(candidate));
          if (route && route.length <= 24) { agent.targetId = candidate.id; agent.path = route; agent.state = 'hunting'; break; }
        }
        if (!agent.targetId) this.wander(agent, dangerousGround, protectedPeople);
      } else {
        if (agent.think > 0 && agent.path.length) continue;
        agent.think = 1;
        const hunter = !predator&&hunters.filter(hunter => distance(hunter.object, object) < 6).sort((a, b) => distance(a.object, object) - distance(b.object, object))[0];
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
    this.reproduce(events);
    for(const agent of this.agents){const old=outside.get(agent.object);if(old&&inTowerZone(agent.object,this.guardZones)){agent.object.x=old.x;agent.object.y=old.y;agent.path=[];agent.targetId=null;agent.think=0;}}
    return events;
  }

  private availableParent(agent:WildlifeAgent) {
    return agent.object.health!>0&&!isJuvenile(agent.object)&&agent.breedingCooldown<=0&&agent.eating<=0&&agent.sleeping<=0&&agent.hearts<=0&&agent.pregnancy===null;
  }
  private reproduce(events:WildlifeEvent[]) {
    for(const mother of [...this.agents]) {
      if(mother.object.sex!=='female')continue;
      if(mother.pregnancy!==null){if(mother.pregnancy<=0)this.giveBirth(mother,events);continue;}
      if(!this.availableParent(mother))continue;
      const father=this.agents.find(a=>a.object.sex==='male'&&a.object.kind===mother.object.kind&&this.availableParent(a)&&distance(a.object,mother.object)<=1.6);
      if(!father)continue;
      mother.pregnancy=PREGNANCY_SECONDS;
      for(const parent of [mother,father]){parent.breedingCooldown=BREEDING_INTERVAL_SECONDS;parent.hearts=HEART_SECONDS;parent.path=[];parent.targetId=null;parent.state='mating';parent.think=3;}
    }
  }
  private giveBirth(mother:WildlifeAgent,events:WildlifeEvent[]) {
    const origin=rounded(mother.object),cells:Cell[]=[];
    for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)cells.push({x:origin.x+dx,y:origin.y+dy});
    cells.sort((a,b)=>distance(a,mother.object)-distance(b,mother.object));
    const position=cells.find(c=>walkable(this.world,this.blocked,c,bodySize(mother.object))&&!this.agents.some(a=>distance(c,rounded(a.object))<.5)&&!this.people.some(p=>p.health>0&&distance(c,p)<.8)&&((findPath(this.world,this.blocked,origin,c,bodySize(mother.object))?.length??Infinity)<=3));
    if(!position)return;
    let id:string;do{id=`${mother.object.kind}-baby-${++this.birthSerial}`;}while(this.world.objects.some(o=>o.id===id));
    const baby:WorldObject={id,kind:mother.object.kind,category:mother.object.category,...position,variant:Math.floor(mother.random()*3),sex:mother.random()<.5?'male':'female',age:0,motherId:mother.object.id};
    this.world.objects.push(baby);this.agents.push(this.makeAgent(baby,this.agents.length+this.birthSerial));
    mother.pregnancy=null;mother.breedingCooldown=POSTPARTUM;
    events.push({type:'born',baby});
  }

  private wander(agent: WildlifeAgent, blocked: Set<string>, groups: Settler[]) {
    const object = agent.object;
    const relative=isJuvenile(object)?this.agents.find(a=>a.object.id===object.motherId):this.availableParent(agent)?this.agents.find(a=>a.object.kind===object.kind&&a.object.sex!==object.sex&&this.availableParent(a)&&distance(a.object,object)<8):undefined;
    if(relative&&distance(relative.object,object)>(isJuvenile(object)?2:1.6)) {
      const path=findPath(this.world,blocked,object,rounded(relative.object));
      if(path?.length){agent.path=path;agent.state=isJuvenile(object)?'wandering':'seeking-mate';agent.think=2;return;}
    }
    const retreat = groups.some(person => distance(person, object) < 3);
    const choices: Cell[] = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const cell = { x: object.x + dx, y: object.y + dy };
      if (walkable(this.world, retreat ? this.blocked : blocked, cell,bodySize(object))) choices.push(cell);
    }
    // Inside a group's safety radius, pick the neighbouring cell furthest from people.
    if (groups.some(person => distance(person, object) < 4)) choices.sort((a, b) => Math.min(...groups.map(p => distance(p, b))) - Math.min(...groups.map(p => distance(p, a))));
    else choices.sort(() => agent.random() - .5);
    agent.path = choices.length ? [choices[0]] : [];
    agent.state = 'wandering'; agent.think = 2 + agent.random() * 3;
  }
}
