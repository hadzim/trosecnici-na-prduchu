import Phaser from 'phaser';
import {brick,poly} from './art';
import {TOOL_KINDS} from './settlers';

export const ITEM_KINDS=['wood','stone','iron','coal','gold','meat',...TOOL_KINDS];
export const isToolItem=(kind:string)=>(TOOL_KINDS as readonly string[]).includes(kind);
type G=Phaser.GameObjects.Graphics;

function smallItem(g:G,kind:string) {
  if(kind==='wood') {
    g.lineStyle(13,0x825a35);g.lineBetween(10,25,37,11);
    g.lineStyle(2,0xb0834d);g.lineBetween(13,20,39,7);g.lineBetween(17,27,42,14);
    g.fillStyle(0xdaba7d);g.fillEllipse(10,25,15,12);
    g.lineStyle(1.3,0x9c7145);g.strokeEllipse(10,25,9,7);
  } else if(isToolItem(kind)) {
    g.lineStyle(4,0xb58a54);g.lineBetween(10,34,29,8);
    if(kind==='axe') {
      poly(g,[25,8,31,3,44,12,36,24,24,17],0x819ca4);
      poly(g,[31,4,44,12,36,23,29,17],0xd4e1da);
    } else if(kind==='pickaxe') {
      poly(g,[4,15,13,6,30,3,42,10,47,20,31,11,16,12],0x8eabb0);
      poly(g,[4,15,13,4,30,1,43,9,47,20,40,11,29,6,15,9],0xc7dcd9);
    } else brick(g,30,8,27,14,11,0xd4e0de,0x899fa6,0x597781);
  } else if(kind==='meat') {
    g.lineStyle(5,0xeee3bb);g.lineBetween(10,31,37,7);
    g.fillStyle(0xeee3bb);g.fillCircle(8,30,3);g.fillCircle(12,34,3);
    g.fillStyle(0xc77567);g.fillEllipse(26,18,27,22);
    g.lineStyle(2,0xefb29b);g.strokeEllipse(26,18,26,21);
    g.fillStyle(0xefb29b);g.fillEllipse(27,18,8,6);
  } else {
    const colors:Record<string,number[]>={stone:[0xc3cbbd,0x889a92,0xa0b0a7],iron:[0xd2a17a,0x95684c,0xb77f56],coal:[0x657679,0x33474b,0x455b61],gold:[0xf6d26a,0xb78d35,0xd8ae45]};
    const c=colors[kind]??colors.stone;
    brick(g,24,11,28,18,17,c[0],c[1],c[2]);
  }
}
function heldTool(g:G,kind:string) {
  g.lineStyle(6,0x705238);g.lineBetween(40,85,54,30);
  g.lineStyle(3,0xbe965e);g.lineBetween(39,84,53,30);
  if(kind==='axe') {
    poly(g,[50,28,57,20,77,29,73,50,54,43],0x75939d);
    poly(g,[57,22,77,29,73,48,59,41],0xc6dad9);
    g.lineStyle(2,0xf0f4e3);g.lineBetween(77,29,73,48);
  } else if(kind==='pickaxe') {
    poly(g,[16,36,26,25,48,20,66,26,79,42,60,32,43,29,25,31],0x809fa8);
    poly(g,[16,36,26,23,48,17,68,25,79,42,65,28,48,23,27,28],0xc7dcd9);
  } else brick(g,54,24,32,18,15,0xd4e0de,0x899fa6,0x597781);
}
export function createItemArt(scene:Phaser.Scene) {
  const g=scene.make.graphics({x:0,y:0});
  for(const kind of ITEM_KINDS) {
    g.clear();g.fillStyle(0x193623,.2);g.fillEllipse(24,35,35,8);smallItem(g,kind);
    g.generateTexture(`item-${kind}`,48,40);
    g.clear();
    if(isToolItem(kind)){heldTool(g,kind);g.generateTexture(`held-${kind}`,80,96);}
    else {smallItem(g,kind);g.generateTexture(`held-${kind}`,48,40);}
  }
  g.destroy();
}
