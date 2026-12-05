import { expect,test,type Page } from '@playwright/test';

async function clickFreeTile(page:Page) {
  // Use real pointer input and find exposed ground, not a tree canopy or a HUD control.
  const point=await page.evaluate(()=>{
    const s=(window as any).prduch,c=s.cameras.main,r=s.game.canvas.getBoundingClientRect();
    for(let y=170;y<c.height-150;y+=13)for(let x=Math.min(290,c.width-50);x<c.width-65;x+=13){
      const world=c.getWorldPoint(x,y),tileX=Math.round(world.x/80+(world.y+1660)/40),tileY=Math.round((world.y+1660)/40-world.x/80);
      if(s.settlement.canPlace(tileX,tileY)&&!s.pickObject(x,y)&&!s.pickPerson(x,y)) return{x:r.x+x,y:r.y+y};
    }
    throw Error('Nenalezeno volné políčko');
  });
  await page.mouse.click(point.x,point.y);
}

for(const mobile of [false,true]) test(`dlaždice používá pouze levé menu (${mobile?'mobil':'počítač'})`,async({browser})=>{
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage();
  await page.goto('http://localhost:5173/?mapa=2406');
  await expect(page.locator('#map-area')).toHaveAttribute('data-ready','true',{timeout:15000});
  await page.evaluate(()=>{(window as any).prduch.setMotion(true);(window as any).modalCalls=0;const original=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){(window as any).modalCalls++;return original.call(this);};});
  await clickFreeTile(page);
  await expect(page.locator('#sidebar #tile-detail')).toBeVisible();
  await expect(page.locator('#sidebar [data-build-kind], #place-house')).toHaveCount(0);
  await expect(page.locator('dialog[open], [aria-modal=true]')).toHaveCount(0);
  await expect(page.locator('#sidebar-scrim')).toBeHidden();
  const firstTile=await page.locator('#tile-detail h2').textContent();
  await page.waitForTimeout(250);
  // With the menu open, map input must still reach the canvas.
  await page.mouse.click((await page.locator('#game').boundingBox())!.x+(mobile?330:1000),250);
  await expect(page.locator('#tile-detail h2')).not.toHaveText(firstTile!);
  expect(await page.evaluate(()=>(window as any).modalCalls)).toBe(0);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await context.close();
});
