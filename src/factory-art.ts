import type Phaser from 'phaser';
import {brick,poly,drawFoundation} from './art';
export function drawFactory(g:Phaser.GameObjects.Graphics,kind:string,progress:number) {
  drawFoundation(g,3);if(progress<=0)return;
  const h=48*progress;
  brick(g,0,-h,66,34,h,0xc3b99e,0x897d6a,0xa99a80);
  g.lineStyle(.7,0x625e51,.4);for(let y=10;y<h;y+=10){g.lineBetween(-33,17-y,0,34-y);g.lineBetween(0,34-y,33,17-y);}
  if(progress<1)return;
  brick(g,0,-52,76,40,5,0x94734c,0x614d38,0x785c40);
  poly(g,[-38,-52,0,-78,38,-52,0,-32],kind==='foundry'?0x716e64:kind==='smithy'?0x9b6246:0x9d8457);
  poly(g,[-38,-52,0,-78,0,-58,0,-32],0x72583d);
  poly(g,[-24,-12,-8,-4,-8,17,-24,9],0x3e3730);
  if(kind!=='toolshop') {
    brick(g,22,-91,13,12,43,0xa5967e,0x756b5c,0x8c7d68);
    brick(g,22,-94,17,15,4,0xb7aa8c,0x70695c,0x978970);
    g.fillStyle(0xefaa47,.9);g.fillEllipse(-16,2,10,9);g.fillStyle(0xffdf84);g.fillTriangle(-19,4,-15,-5,-12,7);
  } else {
    brick(g,22,17,25,14,12,0xc49b63,0x78583a,0x9f754a);
    g.lineStyle(2,0xcbd6d1);g.lineBetween(17,8,24,0);g.lineBetween(23,0,29,4);
  }
}
