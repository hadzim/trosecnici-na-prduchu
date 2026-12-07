import {test,expect} from '@playwright/test';

test('only worn armor triples health and halves movement, stacking with water',async({page})=>{
 await page.goto('/factory-designs.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const r=await page.evaluate(async()=>{
  const {actorMaxHealth,advanceSettler,createSettlers}=await import('/src/settlers.ts' as string);
  const move=(armor:boolean,water:boolean,carried=false,kind?:string)=>{
   const p={kind,size:1.5,x:2,y:2,health:kind?75:armor?300:100,path:[{x:3,y:2}],equipment:armor?[{kind:'armor',quantity:1}]:[],inventory:carried?[{kind:'armor',quantity:1}]:[]} as any;
   advanceSettler(p,.1,{tileAt:()=>({terrain:water?'shallows':'grass'})} as any);return{distance:p.x-2,max:actorMaxHealth(p)};
  };
  const tiles=Array.from({length:400},(_,i)=>({x:i%20,y:Math.floor(i/20),terrain:'grass',variant:0}));
  const world={seed:1,tiles,objects:[{id:'wreck',kind:'wreck',category:'landmarks',x:1,y:1,variant:0}],tileAt:(x:number,y:number)=>x>=0&&y>=0&&x<20&&y<20?tiles[y*20+x]:undefined};
  return{plain:move(false,false),armor:move(true,false),water:move(false,true),both:move(true,true),carried:move(false,false,true),carrier:move(true,false,false,'donkey-carrier'),
   starting:createSettlers(world,new Set(['1,1'])).map((p:any)=>({name:p.name,health:p.health,max:actorMaxHealth(p)}))};
 });
 expect(r.armor.distance).toBeCloseTo(r.plain.distance/2,8);expect(r.both.distance).toBeCloseTo(r.plain.distance/4,8);expect(r.water.distance).toBeCloseTo(r.plain.distance/2,8);
 expect(r.carried).toEqual(r.plain);expect(r.armor.max).toBe(300);expect(r.plain.max).toBe(100);expect(r.carrier.max).toBe(75);expect(r.carrier.distance).toBeCloseTo(r.plain.distance,8);
 for(const p of r.starting)expect(p.health).toBe(['Kryštof','Štěpa'].includes(p.name)?300:100);
});

test('equipping preserves health percentage, drops armor with full hands and respawns without its bonus',async({page})=>{
 await page.goto('/factory-designs.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const r=await page.evaluate(async()=>{
  const {Settlement}=await import('/src/settlement.ts' as string),{actorMaxHealth,respawnSettler}=await import('/src/settlers.ts' as string);
  const p={id:'worker',size:1.5,x:2,y:2,spawn:{x:2,y:2},health:40,appearance:'blond-shirt',path:[],equipment:[],inventory:[{kind:'armor',quantity:1}]} as any;
  const world={seed:1,objects:[{id:'wreck',kind:'wreck',category:'landmarks',x:1,y:1,variant:0}],tileAt:(x:number,y:number)=>({x,y,terrain:'grass'})};
  const drops:any[]=[],sim=new Settlement(world,[p],new Set(),drops);
  const equipped=sim.equip(p,'armor'),worn={health:p.health,max:actorMaxHealth(p)},duplicate=sim.equip(p,'armor');
  p.inventory=[{kind:'axe',quantity:1},{kind:'wood',quantity:1}];sim.unequip(p,'armor');const removed={health:p.health,max:actorMaxHealth(p),hands:p.inventory.length};
  p.inventory=[{kind:'armor',quantity:1}];for(let i=0;i<5;i++){sim.equip(p,'armor');sim.unequip(p,'armor');}const cycled=p.health;
  sim.equip(p,'armor');p.health=0;const death=respawnSettler(p);
  return{equipped,duplicate,worn,removed,cycled,ground:drops.flatMap(d=>d.items),death:death.items,respawn:{health:p.health,max:actorMaxHealth(p),equipment:p.equipment}};
 });
 expect(r.equipped).toBe(true);expect(r.duplicate).toBe(false);expect(r.worn).toEqual({health:120,max:300});expect(r.removed).toEqual({health:40,max:100,hands:2});expect(r.cycled).toBe(40);
 expect(r.ground).toEqual([{kind:'armor',quantity:1}]);expect(r.death).toEqual([{kind:'armor',quantity:1}]);expect(r.respawn).toEqual({health:100,max:100,equipment:[]});
});

test('armored character health is shown against 300 in the list and detail',async({page})=>{
 await page.goto('/?mapa=2406');await expect(page.locator('#map-area')).toHaveAttribute('data-ready','true',{timeout:30000});
 await page.evaluate(()=>{const s=(window as any).prduch;s.setMotion(true);s.scene.pause();});
 await page.locator('#people-menu-button').click();await expect(page.locator('[data-select-person="settler-1"] .people-health')).toHaveText('300 / 300');
 await page.locator('[data-select-person="settler-1"]').click();await expect(page.locator('#person-health')).toHaveText('Zdraví 300 / 300');await expect(page.locator('#health-meter')).toHaveAttribute('max','300');
 await page.evaluate(()=>{const s=(window as any).prduch,p=s.people[1];p.health=90;s.notifyPeople();});
 await expect(page.locator('#health-meter')).toHaveJSProperty('low',105);await expect(page.locator('#health-meter')).toHaveJSProperty('value',90);
 await page.locator('#people-menu-button').click();await expect(page.locator('[data-select-person="settler-1"]')).toHaveAttribute('data-health','low');
});
