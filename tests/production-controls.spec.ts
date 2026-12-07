import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/factory-designs.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});

test('construction outranks factories when mining, fetching, carrying and starting a supplied build',async({page})=>{
 const r=await page.evaluate(async()=>{
  const {Settlement}=await import('/src/settlement.ts' as string),{compareEconomicDemand}=await import('/src/economy.ts' as string);
  const choose=(mode:string)=>{
   const tiles=Array.from({length:1600},(_,i)=>({x:i%40,y:Math.floor(i/40),terrain:'grass',variant:0}));
   const objects:any[]=[{id:'wreck',kind:'wreck',category:'landmarks',x:1,y:1,variant:0},
    {id:'stone',kind:'stone',category:'rocks',x:5,y:4,variant:0},{id:'coal',kind:'coal',category:'minerals',x:6,y:4,variant:0}];
   const world={seed:1,tiles,objects,tileAt:(x:number,y:number)=>x>=0&&y>=0&&x<40&&y<40?tiles[y*40+x]:undefined};
   const inventory=mode==='cargo'?[{kind:'wood',quantity:1},{kind:'stone',quantity:1}]:mode==='fetch'?[]:[{kind:mode==='build'?'hammer':'pickaxe',quantity:1}];
   const p={id:'worker',size:1.5,x:2,y:2,health:100,path:[],inventory,action:['cargo','fetch'].includes(mode)?'carry':'auto'} as any;
   const sim=new Settlement(world,[p],new Set(objects.map(o=>`${o.x},${o.y}`)),[]),site=sim.place('house',12,10)!;
   site.materials={wood:2,stone:mode==='build'?1:0};sim.storages[0].items=mode==='fetch'?{stone:1,wood:3}:{};
   sim.buildings.push({id:'factory',kind:'toolshop',x:20,y:10,progress:1,materials:{}},{id:'foundry',kind:'foundry',x:20,y:18,progress:1,materials:{}});sim.update(.1);
   return{site:site.id,job:sim.jobs.get(p.id)};
  };
  return{modes:Object.fromEntries(['cargo','fetch','mine','build'].map(mode=>[mode,choose(mode)])),
   order:['coal','wood','stone'].sort((a,b)=>compareEconomicDemand(a,b,{stone:1},{wood:10,coal:5},{wood:20,stone:20}))};
 });
 expect(r.modes.cargo.job).toMatchObject({kind:'supply',target:r.modes.cargo.site});
 expect(r.modes.fetch.job).toMatchObject({kind:'withdraw',item:'stone',goal:r.modes.fetch.site});
 expect(r.modes.mine.job).toMatchObject({kind:'resource',target:'stone'});
 expect(r.modes.build.job).toMatchObject({kind:'build',target:r.modes.build.site});expect(r.order).toEqual(['stone','wood','coal']);
});
