import {test,expect} from '@playwright/test';

test('stavitel čeká na kladivo a po vyzvednutí dostaví zvolenou parcelu',async({page})=>{
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async()=>{
    const {Settlement}=await import('/src/settlement.ts' as string),{advanceSettler}=await import('/src/settlers.ts' as string);
    const p=structuredClone((window as any).prduch.people[0]);Object.assign(p,{x:2,y:2,path:[],inventory:[],action:'build'});
    const tiles=Array.from({length:144},(_,i)=>({x:i%12,y:Math.floor(i/12),terrain:'grass',variant:0}));
    const world={objects:[{id:'wreck',kind:'wreck',category:'landmarks',x:2,y:1,variant:0}],tiles,tileAt:(x:number,y:number)=>tiles.find(t=>t.x===x&&t.y===y)};
    const sim=new Settlement(world,[p],new Set(['2,1']),[]);
    sim.storages[0].capacity=50;sim.storages[0].items={wood:4,stone:2};
    const near=sim.place('house',4,3),chosen=sim.place('house',8,6);
    sim.targetBuilding(p,chosen);
    const run=(steps:number)=>{for(let i=0;i<steps;i++){sim.update(.1);advanceSettler(p,.1);}};
    run(100);const waiting={progress:chosen.progress,status:p.workStatus};
    sim.storages[0].items.hammer=1;
    let active=false,toolSeen=false;
    for(let i=0;i<700&&chosen.progress<1;i++){
      run(1);toolSeen ||= p.inventory.some((i:any)=>i.kind==='hammer');active ||= !!sim.jobs.get(p.id)?.working;
    }
    return{waiting,progress:chosen.progress,near:near.progress,active,toolSeen,hammerCount:(sim.stock.hammer??0)+p.inventory.filter((i:any)=>i.kind==='hammer').reduce((n:number,i:any)=>n+i.quantity,0)};
  });
  expect(result.waiting.progress).toBe(0);expect(result.waiting.status).toContain('kladivo');
  expect(result.progress).toBe(1);expect(result.near).toBe(0);expect(result.active).toBe(true);expect(result.toolSeen).toBe(true);expect(result.hammerCount).toBe(1);
});

test('práce mění snímky nástroje, náklad je vidět až do vyložení',async({page})=>{
  await page.goto('/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async()=>{
    const {personTexture}=await import('/src/art.ts' as string),s=(window as any).prduch,p=structuredClone(s.people[0]);
    const issues:string[]=[];
    for(const [action,tool] of [['chop','axe'],['mine','pickaxe'],['build','hammer']]){
      p.action=action;p.inventory=[{kind:tool,quantity:1}];
      const idle=personTexture(p,false,150),frames=[0,150,300,450].map(t=>personTexture(p,true,t));
      if(new Set(frames).size!==4||frames.includes(idle))issues.push('chybí animace '+tool);
      for(const key of [idle,...frames])if(!s.textures.exists(key))issues.push('chybí textura '+key);
      // The four rendered images must actually differ, not just their names.
      if(new Set(frames.map(key=>s.textures.getBase64(key))).size!==4)issues.push('stejné snímky '+tool);
    }
    p.action='chop';p.inventory=[{kind:'axe',quantity:1},{kind:'wood',quantity:5}];
    const carried=personTexture(p,false,0);
    p.inventory=p.inventory.filter((i:any)=>i.kind==='axe');const unloaded=personTexture(p,false,0);
    p.action='build';const returningTool=personTexture(p,false,0);
    return{issues,carried,unloaded,returningTool};
  });
  expect(result.issues).toEqual([]);expect(result.carried).toBe('settler-0-carry-wood');expect(result.unloaded).toBe('settler-0-axe');
  expect(result.returningTool).toBe('settler-0-axe');
});
