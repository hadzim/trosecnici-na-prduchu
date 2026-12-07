import {test,expect} from '@playwright/test';
test('overlapping towers have one union perimeter without interior edges',async({page})=>{
 await page.goto('/factory-designs.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const r=await page.evaluate(async()=>{
  const {towerPerimeter,inTowerZone}=await import('/src/tower-defense.ts' as string);
  const world={tiles:Array.from({length:50*50},(_,i)=>({x:i%50,y:Math.floor(i/50)}))},a={id:'a',x:18,y:25,radius:12},b={id:'b',x:26,y:25,radius:12},zones=[a,b];
  const edges=towerPerimeter(world,zones),single=towerPerimeter(world,[a]);
  const key=(e:any)=>[`${e.a.x},${e.a.y}`,`${e.b.x},${e.b.y}`].sort().join(';');
  const boundaryOnly=edges.every((e:any)=>{const x=(e.a.x+e.b.x)/2,y=(e.a.y+e.b.y)/2,cells=e.a.x===e.b.x?[{x:x-.5,y},{x:x+.5,y}]:[{x,y:y-.5},{x,y:y+.5}];return cells.filter(c=>inTowerZone(c,zones)).length===1;});
  return{empty:towerPerimeter(world,[]).length,edges:edges.length,single:single.length,boundaryOnly,unique:new Set(edges.map(key)).size,duplicate:towerPerimeter(world,[a,a]).length};
 });
 expect(r.empty).toBe(0);expect(r.edges).toBeGreaterThan(r.single);expect(r.edges).toBeLessThan(r.single*2);expect(r.boundaryOnly).toBe(true);expect(r.unique).toBe(r.edges);expect(r.duplicate).toBe(r.single);
});
test('active protection stays outlined without selection and updates after the guard leaves',async({page})=>{
 await page.goto('/?mapa=2406');await expect(page.locator('#map-area')).toHaveAttribute('data-ready','true',{timeout:20000});
 const r=await page.evaluate(()=>{
  const s=(window as any).prduch;s.setMotion(true);s.scene.pause();const t=s.world.tiles.find((t:any)=>s.settlement.canPlace(t.x,t.y,'tower')),b=s.settlement.place('tower',t.x,t.y);b.progress=1;
  s.drawPlacement();const unguarded=s.towerBoundaryArt.commandBuffer.length;
  const p=s.people[0];Object.assign(p,{tower:b.id,inventory:[{kind:'bow',quantity:1}]});s.drawPlacement();const active=s.towerBoundaryArt.commandBuffer.length;
  s.inspectBuilding(b);s.selectPerson(null);s.selectObject(null);s.drawPlacement();const deselected=s.towerBoundaryArt.commandBuffer.length,fill=s.towerCoverageArt.commandBuffer.length;
  s.startPlacement('house');const placing=s.towerBoundaryArt.commandBuffer.length;s.startPlacement(null);
  s.cameras.main.setZoom(.7);s.drawPlacement();const zoomed=s.towerBoundaryArt.commandBuffer.length;
  s.settlement.setAction(p,'move');s.drawPlacement();const left=s.towerBoundaryArt.commandBuffer.length;
  p.tower=b.id;p.inventory=[{kind:'bow',quantity:1}];s.drawPlacement();s.settlement.demolish(b.id);s.drawPlacement();const demolished=s.towerBoundaryArt.commandBuffer.length;
  return{unguarded,active,deselected,fill,placing,zoomed,left,demolished,depth:s.towerBoundaryArt.depth};
 });
 expect(r.unguarded).toBe(0);expect(r.active).toBeGreaterThan(0);expect(r.deselected).toBe(r.active);expect(r.fill).toBe(0);expect(r.placing).toBe(r.active);expect(r.zoomed).toBeGreaterThan(0);expect(r.left).toBe(0);expect(r.demolished).toBe(0);expect(r.depth).toBe(-9996);
});
