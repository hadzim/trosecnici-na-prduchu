import Phaser from 'phaser';
import { type Species } from './world';
import type { Settler } from './settlers';

type G = Phaser.GameObjects.Graphics;
function poly(g: G, points: number[], color: number, alpha = 1) {
  g.fillStyle(color, alpha);
  g.fillPoints(points.reduce<Phaser.Types.Math.Vector2Like[]>((list, value, i) => { if (i % 2 === 0) list.push({ x: value, y: points[i + 1] }); return list; }, []), true);
}

/** A small isometric construction brick, anchored at the middle of its top. */
function brick(g: G, x: number, y: number, width: number, depth: number, height: number, top: number, left: number, right: number, stud = false) {
  poly(g, [x - width / 2, y, x, y + depth / 2, x, y + depth / 2 + height, x - width / 2, y + height], left);
  poly(g, [x, y + depth / 2, x + width / 2, y, x + width / 2, y + height, x, y + depth / 2 + height], right);
  poly(g, [x, y - depth / 2, x + width / 2, y, x, y + depth / 2, x - width / 2, y], top);
  g.lineStyle(.7,0xffffff,.16);g.lineBetween(x-width/2,y,x,y-depth/2);g.lineBetween(x,y-depth/2,x+width/2,y);
  if (stud) {
    g.fillStyle(left); g.fillEllipse(x, y - 2, width * .27, depth * .32);
    g.fillStyle(top); g.fillEllipse(x, y - 4, width * .27, depth * .32);
    g.lineStyle(1, 0xffffff, .17); g.strokeEllipse(x, y - 4, width * .27, depth * .32);
  }
}

function shadow(g: G, x: number, y: number, width: number) { g.fillStyle(0x173b29, .20); g.fillEllipse(x + 3, y, width, width * .36); }

function pine(g: G, variant: number) {
  const x = 80, bottom = 151;
  shadow(g, x, bottom - 4, 53);
  brick(g, x, bottom - 32, 13, 9, 29, 0xb2874b, 0x87613c, 0x684d34);
  const colors = variant === 1 ? [0x93bd61, 0x5b9650, 0x3c774c] : [0x79ab57, 0x4f8e4d, 0x34724a];
  for (let i = 0; i < 3; i++) brick(g, x, bottom - 47 - i * 22, 65 - i * 16, 34 - i * 8, 24, colors[0], colors[1], colors[2], true);
}

function oak(g: G, variant: number) {
  const x = 80, bottom = 151;
  shadow(g, x, bottom - 4, 62);
  brick(g, x, bottom - 49, 16, 12, 47, 0xb58a4c, 0x886239, 0x705332);
  const top = variant === 2 ? 0xb1c86c : 0x9ec868;
  brick(g, x - 18, bottom - 78, 42, 24, 28, top, 0x76a351, 0x588f46, true);
  brick(g, x + 17, bottom - 75, 43, 26, 28, 0x9ac260, 0x75a14f, 0x588a46, true);
  brick(g, x, bottom - 99, 52, 30, 30, 0xb5d478, 0x86b359, 0x679d4c, true);
}

function berries(g: G) {
  const x = 80, y = 149;
  shadow(g, x, y, 49);
  brick(g, x - 10, y - 20, 32, 21, 17, 0x82a956, 0x5d8c46, 0x437741, true);
  brick(g, x + 12, y - 20, 31, 20, 16, 0x95b85d, 0x6b994b, 0x4d8244, true);
  brick(g, x, y - 35, 29, 18, 19, 0xa6c66b, 0x779f4b, 0x5e8b44, true);
  for (const [dx, dy] of [[-18, -21], [-3, -37], [13, -22], [8, -31], [-6, -16]]) {
    g.fillStyle(0x943e46); g.fillCircle(x + dx, y + dy, 3.8);
    g.fillStyle(0xea8b7b); g.fillCircle(x + dx - 1, y + dy - 1, 1.4);
  }
}

function rock(g: G, kind: Species, variant: number) {
  const x = 80, y = 149;
  shadow(g, x, y, 60);
  brick(g, x - 19, y - 15, 29, 21, 13, 0xb7bdad, 0x8e9b91, 0x74867f, true);
  brick(g, x + 10, y - 28, 46, 29, 25 + variant * 2, 0xc3c9b8, 0x95a399, 0x7d9089, true);
  brick(g, x + 13, y - 47, 29, 20, 14, 0xd1d2be, 0xa5afa0, 0x83968a, true);
  if (kind !== 'stone') {
    const c = { iron: [0xd69466, 0x996547, 0xb67c53], coal: [0x586365, 0x303f43, 0x405052], gold: [0xf8da78, 0xd29b45, 0xe9b650] }[kind as 'iron' | 'coal' | 'gold'];
    for (const [dx, dy] of [[1, -28], [20, -23], [13, -48], [-18, -15]]) brick(g, x + dx, y + dy, 10, 7, 7, c[0], c[1], c[2]);
  }
}

function animal(g: G, kind: Species) {
  const x = 80, y = 149;
  shadow(g, x, y, 46);
  const wool = kind === 'sheep', deer = kind === 'deer';
  const top = wool ? 0xf2eed5 : deer ? 0xca9a60 : 0x8b7b65;
  const left = wool ? 0xd5d4ba : deer ? 0xa57449 : 0x6c6152;
  const right = wool ? 0xc0c7ae : deer ? 0x8b633f : 0x574f44;
  const legHeight = deer ? 18 : 10;
  for (const dx of [-13, 9]) for (const dy of [-5, 6]) brick(g, x + dx, y - legHeight + dy - 3, 5, 4, legHeight, 0x685d4b, 0x514f41, 0x46483c);
  brick(g, x, y - legHeight - 13, 41, 24, 19, top, left, right, wool);
  if (wool) for (const dx of [-10, 8]) brick(g, x + dx, y - legHeight - 22, 21, 14, 8, 0xf7f3db, 0xdadbc4, 0xcdd1b8, true);
  const headY = y - legHeight - (deer ? 32 : 16);
  if (deer) brick(g, x + 14, headY + 1, 11, 9, 20, top, left, right);
  brick(g, x + 21, headY, 20, 14, 15, wool ? 0x6e7667 : top, wool ? 0x515e53 : left, wool ? 0x3d5148 : right, true);
  brick(g, x + 30, headY + 8, 10, 8, 5, wool ? 0x626e60 : 0xc3a17c, 0x84775f, 0x756955);
  g.fillStyle(0x263e39); g.fillRect(x + 23, headY + 2, 3, 3);
  if (deer) {
    g.lineStyle(3, 0x6b5c3b);
    for (const dx of [15, 25]) { g.lineBetween(x + dx, headY - 5, x + dx - 3, headY - 25); g.lineBetween(x + dx - 3, headY - 19, x + dx - 9, headY - 23); g.lineBetween(x + dx - 3, headY - 16, x + dx + 3, headY - 22); }
  } else {
    brick(g, x + 15, headY - 5, 6, 5, 7, top, left, right);
    brick(g, x + 26, headY - 5, 6, 5, 7, top, left, right);
  }
  if (kind === 'boar') { g.fillStyle(0xe4ddbb); g.fillTriangle(x + 31, headY + 15, x + 35, headY + 12, x + 34, headY + 6); }
}

function wreck(g: G) {
  const x = 80, y = 142;
  shadow(g, x, y + 6, 118);
  brick(g, x, y - 10, 106, 52, 20, 0xbb8b55, 0x795b3e, 0x5c4d39);
  brick(g, x, y - 12, 86, 33, 5, 0xd4ad70, 0xab8454, 0x927048);
  for (const dx of [-24, -4, 16]) { g.lineStyle(1.3, 0x8d7048, .7); g.lineBetween(x + dx - 16, y - 19, x + dx + 16, y - 3); }
  brick(g, x - 8, y - 103, 6, 5, 92, 0xc8a779, 0x9e774c, 0x806344);
  poly(g, [x - 6, y - 100, x + 33, y - 59, x - 6, y - 58], 0xf2e5b6);
  poly(g, [x - 11, y - 91, x - 39, y - 55, x - 11, y - 56], 0xd7d8b2);
  g.lineStyle(1, 0xb19d70); g.lineBetween(x - 5, y - 99, x + 32, y - 59);
  poly(g, [x - 10, y - 105, x - 27, y - 101, x - 10, y - 95], 0xb9614d);
  brick(g, x + 45, y + 21, 25, 16, 5, 0xc9a270, 0x927249, 0x84633e);
}

function predator(g: G, kind: Species) {
  const bear = kind === 'bear', wolf = kind === 'wolf', tiger = kind === 'tiger';
  const top = bear ? 0x997751 : wolf ? 0xb1bfc3 : tiger ? 0xe7a04b : 0xe4c377;
  const left = bear ? 0x705238 : wolf ? 0x83989f : tiger ? 0xc27736 : 0xb19452;
  const right = bear ? 0x57422f : wolf ? 0x617b88 : tiger ? 0xa65c2d : 0x977941;
  shadow(g, 80, 148, bear ? 72 : 60);
  // Long tail distinguishes the two big cats; the wolf has a bushy tail.
  if (!bear) {
    g.lineStyle(wolf ? 9 : 5, left); g.lineBetween(55, 121, 37, 112); g.lineBetween(37, 112, 31, 99);
    g.lineStyle(3, right); g.lineBetween(32, 102, 31, 97);
  }
  for (const [x, y] of [[61, 131], [82, 140], [91, 124], [106, 132]]) {
    brick(g, x, y - 10, bear ? 13 : 8, 8, 20, top, left, right);
    brick(g, x + 3, y + 9, bear ? 17 : 12, 9, 6, top, left, right);
  }
  brick(g, 80, bear ? 104 : 111, bear ? 63 : 58, bear ? 38 : 28, bear ? 32 : 22, top, left, right, bear);
  brick(g, 107, bear ? 93 : 103, bear ? 34 : 29, bear ? 26 : 20, bear ? 29 : 22, top, left, right, true);
  brick(g, 122, bear ? 108 : 115, wolf ? 23 : 17, 14, 11, bear ? 0xc6aa7c : 0xe8dab1, left, right);
  g.fillStyle(0x263e43); g.fillEllipse(130, bear ? 112 : 119, 8, 6);
  g.fillStyle(0x202c2e); g.fillRect(112, bear ? 99 : 108, 4, 4);
  g.fillStyle(0xf8e8a9); g.fillRect(113, bear ? 99 : 108, 1.5, 1.5);
  for (const x of [98, 115]) {
    if (bear) { g.fillStyle(left); g.fillCircle(x, 86, 7); g.fillStyle(0xba9569); g.fillCircle(x, 86, 3); }
    else { poly(g, [x - 6, 102, x - 3, wolf ? 82 : 88, x + 7, 100], left); poly(g, [x - 2, 98, x - 2, wolf ? 87 : 92, x + 4, 98], 0xd8b69b); }
  }
  if (tiger) {
    g.lineStyle(4, 0x463b32);
    for (const x of [59, 72, 85, 96]) { g.lineBetween(x, 108 + (x - 70) * .15, x + 2, 125 + (x - 70) * .15); }
    g.lineBetween(101, 105, 107, 111); g.lineBetween(114, 100, 120, 106);
  } else if (!wolf && !bear) {
    g.lineStyle(2, 0x675536);
    for (const [x, y] of [[58, 117], [70, 111], [80, 122], [92, 113], [103, 120], [100, 105], [115, 105]]) g.strokeEllipse(x, y, 7, 5);
  }
}

export function createArt(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  g.lineStyle(9,0xa37542);g.lineBetween(6,17,18,7);
  g.lineStyle(1.5,0x624b34);g.lineBetween(10,17,20,9);
  g.fillStyle(0xdfb978);g.fillEllipse(6,17,9,7);
  g.lineStyle(1,0x9c7145);g.strokeEllipse(6,17,5,3);
  g.generateTexture('material-wood',24,24);g.clear();
  brick(g,12,8,18,12,10,0xc3cbbd,0x889a92,0xa0b0a7);
  g.generateTexture('material-stone',24,24);g.clear();
  const kinds: Species[] = ['pine', 'oak', 'berries', 'stone', 'iron', 'coal', 'gold', 'sheep', 'boar', 'deer', 'wreck', 'wolf', 'bear', 'tiger', 'jaguar'];
  for (const kind of kinds) for (let variant = 0; variant < 3; variant++) {
    g.clear();
    if (kind === 'pine') pine(g, variant);
    else if (kind === 'oak') oak(g, variant);
    else if (kind === 'berries') berries(g);
    else if (kind === 'wreck') wreck(g);
    else if (['sheep', 'boar', 'deer'].includes(kind)) animal(g, kind);
    else if (['wolf', 'bear', 'tiger', 'jaguar'].includes(kind)) predator(g, kind);
    else rock(g, kind, variant);
    g.generateTexture(`${kind}-${variant}`, 160, 172);
  }
  g.destroy();
}

export { brick, poly };

function toyHead(g:G,x:number,y:number) {
  g.fillStyle(0xd5a329);g.fillRoundedRect(x-12,y,24,24,4);
  g.fillStyle(0xf4ca3c);g.fillRoundedRect(x-10,y,21,22,4);
  g.fillStyle(0xffdf63);g.fillEllipse(x,y,24,12);
  g.lineStyle(1,0xffef9c,.5);g.lineBetween(x-8,y+5,x-8,y+18);
}

/** Cream toy-brick house with the flat teal roof and windowed door from the photo. */
export function drawHouse(g:G, progress:number) {
  g.fillStyle(0x193623,.18);g.fillEllipse(3,13,83,31);
  if(progress>0) {
    const height=60*progress;
    brick(g,0,-4-height,64,32,height,0xf2eed5,0xd1cdb5,0xe4e6d9);
    // Brick courses rise from the foundation as the builder works.
    g.lineStyle(.8,0x899487,.45);
    for(let h=12;h<height;h+=12) {
      const y=12-h;
      g.lineBetween(-32,y-16,0,y);g.lineBetween(0,y,32,y-16);
      const x=(h/12)%2?16:23;
      const jointHeight=Math.min(12,height-h);
      g.lineBetween(x,y-x/2,x,y-x/2-jointHeight);
      g.lineBetween(-x,y-x/2,-x,y-x/2-jointHeight);
    }
  }
  if(progress<1) {
    g.lineStyle(3,0xba9d68);g.lineBetween(-26,0,-26,-68);g.lineBetween(26,0,26,-68);g.lineBetween(-26,-68,26,-68);
    return;
  }
  // Pale doorposts, a small amber brick, and a cream side wall.
  poly(g,[-32,-64,-27,-61.5,-27,2.5,-32,0],0xf1f0dc);
  poly(g,[-6,-51,0,-48,0,16,-6,13],0xf4f4e3);
  poly(g,[0,-48,6,-51,6,13,0,16],0xd7e3de);
  poly(g,[-6,-51,0,-48,0,-36,-6,-39],0xe9a72c);
  // Recessed brown door, with a glazed upper panel and crossed wooden bars.
  poly(g,[-27,-61.5,-6,-51,-6,13,-27,2.5],0x453526);
  poly(g,[-25,-57,-8,-48.5,-8,10,-25,1.5],0x705238);
  poly(g,[-23,-53,-10,-46.5,-10,-23,-23,-29.5],0xa7beb8);
  g.lineStyle(2.2,0x493a2b);
  g.lineBetween(-24,-54,-9,-46.5);g.lineBetween(-24,-30,-9,-22.5);
  g.lineBetween(-23,-53,-23,-29);g.lineBetween(-10,-46.5,-10,-23);
  g.lineBetween(-17,-50,-17,-26);g.lineBetween(-23,-41,-10,-34.5);
  g.lineBetween(-16,-49.5,-10,-35);g.lineBetween(-16,-26,-10,-34);
  poly(g,[-23,-25,-10,-18.5,-10,6,-23,-.5],0x62462f);
  g.lineStyle(.8,0xa17d54,.7);g.lineBetween(-22,-23,-11,-17.5);g.lineBetween(-22,-1,-11,4.5);
  g.fillStyle(0x382d24);g.fillEllipse(-22,-17,4,5);
  g.fillStyle(0xc0a16b);g.fillCircle(-22.5,-18,1);
  // A small side window is set into the lighter wall.
  poly(g,[13,-38,26,-44.5,26,-26.5,13,-20],0xb8b59b);
  poly(g,[15,-36,24,-40.5,24,-28,15,-23.5],0x719ea6);
  g.lineStyle(1.5,0xf8f2d6);g.lineBetween(19.5,-38.25,19.5,-25.75);g.lineBetween(15,-30,24,-34.5);
  // The roof is one flat studded plate, with an ivory fascia beneath it.
  brick(g,0,-66,78,39,4,0xf5ebca,0xd9cfac,0xe7dfbf);
  brick(g,0,-71,82,41,5,0x218c9b,0x17616f,0x1b7482);
  for(let u=0;u<5;u++)for(let v=0;v<5;v++) {
    const x=(u-v)*7.1,y=-87+(u+v)*3.55;
    g.fillStyle(0x156472);g.fillEllipse(x,y,5.8,3.8);
    g.fillStyle(0x3aa0aa);g.fillEllipse(x,y-2,5.8,3.3);
    g.lineStyle(.6,0x9bd2cd,.55);g.strokeEllipse(x,y-2,5.8,3.3);
  }
}

/** Toy tree-fort based on the children's brown LEGO tower and yellow flag. */
export function drawTower(g:G, progress:number) {
  g.fillStyle(0x193623,.2);g.fillEllipse(5,10,102,40);
  brick(g,0,-6,82,42,12,0x775139,0x54382a,0x65432d,true);
  const stages=Math.ceil(progress*6);
  for(let i=0;i<Math.min(stages,4);i++) {
    const y=-15-i*31;
    // Stacked curved brown wall panels, with a large open space through the centre.
    for(const x of [-23,24]) {
      g.fillStyle(0x69412a);g.fillRoundedRect(x-13,y-30,26,34,4);
      g.fillStyle(x<0?0x98633b:0x815333);g.fillRoundedRect(x-10,y-30,18,30,3);
      g.fillStyle(0xaf7847);g.fillEllipse(x,y-30,25,11);
      g.lineStyle(1,0x412d22,.65);g.lineBetween(x-10,y,x+12,y);
      g.lineStyle(1,0xe5ac65,.25);g.lineBetween(x-8,y-25,x-8,y-5);
    }
    if(i===1) brick(g,0,y-3,33,22,6,0x9eca3e,0x719f2d,0x83b631,true);
    brick(g,-39,y+6,25,16,6,0x875736,0x543925,0x6b442d,true);
    brick(g,40,y-2,24,16,6,0x95623c,0x60432d,0x754b30,true);
  }
  if(stages>=5) {
    // Rear guardrail first, then the studded deck and front parapet.
    brick(g,0,-160,88,45,9,0xc1965d,0x947044,0xb0844f,true);
    for(const x of [-35,0,35]) brick(g,x,-181+Math.abs(x)*.25,8,7,23,0xe1b976,0xb78c52,0xcaa168,true);
    g.lineStyle(5,0xd4aa6d);g.lineBetween(-41,-170,0,-190);g.lineBetween(0,-190,41,-170);
    for(const [x,y] of [[-36,-148],[-17,-139],[5,-136],[29,-147]]) brick(g,x,y-22,9,7,23,0xe1b976,0xad814b,0xc3975b,true);
    g.lineStyle(6,0xd4aa6d);g.lineBetween(-43,-163,3,-143);g.lineBetween(3,-143,43,-163);
    for(const x of [-39,39]) { g.fillStyle(0x805034);g.fillEllipse(x,-153,23,13);g.fillRoundedRect(x-11,-153,23,15,4);g.fillStyle(0xa37042);g.fillEllipse(x,-154,23,12); }
    // Pink bricks from the reference remain as small accents on the back of the lookout.
    brick(g,-21,-178,14,10,20,0xd7a2c6,0xae739f,0xc38ab2,true);
    brick(g,21,-181,14,10,18,0xd7a2c6,0xae739f,0xc38ab2,true);
  }
  if(progress>=1) {
    g.lineStyle(5,0x302d28);g.lineBetween(31,-155,31,-237);
    g.fillStyle(0xe4b62c);g.fillCircle(31,-239,4);
    poly(g,[33,-234,73,-226,67,-215,74,-207,33,-215],0xf3cb31);
    poly(g,[33,-234,40,-232,40,-213,33,-215],0xd4a520);
    g.lineStyle(1,0xffe98e,.8);g.lineBetween(42,-230,68,-225);
    // A small silver climbing grip echoes the little grey animal on the photograph.
    g.fillStyle(0xaab8b9);g.fillCircle(-37,-67,4);g.fillCircle(-30,-63,4);g.fillRoundedRect(-39,-66,12,11,3);
  }
}

export const TOOLS = ['axe','pickaxe','hammer'] as const;
export const CARGO = ['wood','stone','iron','coal','gold','meat'];
type Tool = typeof TOOLS[number];
const swingAngles=[-.65,-.25,.25,.85];
export function personTexture(person:Settler, working=false, time=0) {
  const cargo=person.inventory.find(i=>i.quantity>0&&!TOOLS.includes(i.kind as Tool));
  if(cargo)return `${person.id}-carry-${CARGO.includes(cargo.kind)?cargo.kind:'wood'}`;
  const desired=person.action==='chop'?'axe':person.action==='stone'||person.action==='mine'?'pickaxe':person.action==='build'?'hammer':undefined;
  const tool=(person.inventory.find(i=>i.quantity>0&&i.kind===desired)??person.inventory.find(i=>i.quantity>0&&TOOLS.includes(i.kind as Tool)))?.kind;
  return tool ? `${person.id}-${tool}${working?'-'+Math.floor(time/150)%4:''}` : person.id;
}

export function createPersonTextures(scene:Phaser.Scene,person:Settler) {
  createPersonArt(scene,person);
  for(const tool of TOOLS) {
    createPersonArt(scene,person,{tool});
    for(let frame=0;frame<4;frame++)createPersonArt(scene,person,{tool,frame});
  }
  for(const cargo of CARGO)createPersonArt(scene,person,{cargo});
}

export function createPersonArt(scene: Phaser.Scene, { id, color, appearance }: Settler, options:{tool?:Tool;frame?:number;cargo?:string}={}) {
  const {tool,frame,cargo}=options;
  id=cargo?`${id}-carry-${cargo}`:tool?`${id}-${tool}${frame===undefined?'':'-'+frame}`:id;
  if (scene.textures.exists(id)) return;
  const g = scene.make.graphics({ x: 0, y: 0 });
  const armor = appearance === 'armor', ninja = appearance === 'ninja', dress = appearance === 'blue-dress';
  const dark = Phaser.Display.Color.IntegerToColor(color).darken(18).color;
  const darker = Phaser.Display.Color.IntegerToColor(color).darken(30).color;
  shadow(g, 80, 148, dress ? 48 : 38);
  if(ninja) {
    // Two dark scabbards cross on the back; only the gold hilts are exposed.
    for(const side of [-1,1]) {
      const x=(value:number)=>80+side*(value-80);
      poly(g,[x(109),140,x(55),82,x(61),76,x(115),134],0x38474a);
      g.lineStyle(2,0x697778);g.lineBetween(x(111),135,x(59),81);
      g.lineStyle(5,0xbf9734);g.lineBetween(x(58),78,x(47),63);
      g.lineStyle(2,0xf2d780);for(let i=0;i<4;i++)g.lineBetween(x(48+i*2),64+i*3,x(52+i*2),62+i*3);
      g.fillStyle(0xd8b34e);g.fillCircle(x(46),62,4);
      g.lineStyle(3,0xe6c165);g.lineBetween(x(52),82,x(66),73);
    }
  }
  // Long hair hangs behind the shoulders and below the head.
  if (dress) {
    g.fillStyle(0xcba65c); g.fillRoundedRect(61, 59, 38, 73, 10);
    g.fillStyle(0xefd387); g.fillRoundedRect(63, 58, 34, 68, 9);
  }
  for (const x of [72, 86]) {
    brick(g, x, 127, 10, 8, 20, armor ? 0xb2c5cf : ninja ? 0x34383b : 0x506273, armor ? 0x849eae : ninja ? 0x24292d : 0x384c59, armor ? 0x627d8e : ninja ? 0x191f24 : 0x2a414e);
    brick(g, x + 2, 145, 13, 9, 6, armor ? 0xcbd6d8 : ninja ? 0x30363a : 0x624f3c, armor ? 0x879fac : ninja ? 0x23282d : 0x493f33, armor ? 0x68828f : ninja ? 0x161e23 : 0x3e382f);
  }
  if (dress) {
    // A flared floor-length skirt keeps the blue dress readable at map scale.
    poly(g, [68, 112, 91, 112, 106, 145, 81, 155, 54, 144], color);
    poly(g, [68, 112, 80, 117, 81, 155, 54, 144], dark);
    poly(g, [80, 117, 91, 112, 106, 145, 81, 155], darker);
    g.lineStyle(2, 0x9ac4ef, .7); g.lineBetween(68, 122, 62, 142); g.lineBetween(89, 123, 96, 142);
  }
  brick(g, 80, 101, 29, 19, dress ? 18 : 28, armor ? 0xd3dfe2 : color, armor ? 0x9db4be : dark, armor ? 0x7895a5 : darker, !dress);
  if (armor) {
    // Coloured surcoat and steel breastplate, with shoulder plates and rivets.
    poly(g, [70, 111, 81, 116, 91, 111, 91, 132, 81, 139, 70, 133], color);
    brick(g, 80, 109, 20, 11, 12, 0xdce6e6, 0xabbfc5, 0x819ca9);
    g.fillStyle(0xf1df9c); g.fillCircle(75, 120, 1.5); g.fillCircle(85, 120, 1.5);
  }
  if (ninja) {
    // Printed pockets, leather shoulder strap, and a black belt with a brass buckle.
    g.lineStyle(1.2,0x514b3c);
    poly(g,[68,112,76,116,76,125,68,121],0xd0c39e);
    poly(g,[84,115,92,111,92,121,84,125],0xe9ddbd);
    g.strokePoints([{x:68,y:112},{x:76,y:116},{x:76,y:125},{x:68,y:121}],true);
    g.strokePoints([{x:84,y:115},{x:92,y:111},{x:92,y:121},{x:84,y:125}],true);
    g.lineBetween(68,115,76,119);g.lineBetween(84,118,92,114);
    poly(g,[89,101,96,105,73,133,66,130],0x554539);
    g.lineStyle(1,0x9a8060);g.lineBetween(92,105,70,130);
    poly(g,[65,125,80,132,95,125,95,132,80,139,65,132],0x292d2d);
    poly(g,[79,131,87,128,87,134,79,137],0xc6a855);
    poly(g,[81,132,85,131,85,133,81,135],0x343735);
  }
  for (const x of [61, 99]) {
    brick(g, x, 104, armor ? 16 : 9, armor ? 12 : 8, 19, armor ? 0xd4e0e0 : color, armor ? 0x9db5c0 : dark, armor ? 0x7d99a8 : darker);
    if(ninja) {
      g.lineStyle(4.5,0xf5c834);g.beginPath();g.arc(x+1,126,5,.25,Math.PI*1.85,false);g.strokePath();
      g.lineStyle(1,0xffe57a);g.beginPath();g.arc(x,125,5,Math.PI,Math.PI*1.7,false);g.strokePath();
    } else brick(g, x, 122, 8, 7, 7, armor ? 0xbbcdd4 : 0xffd64b, armor ? 0x8ca5b2 : 0xe1ad29, armor ? 0x6a8796 : 0xc99522);
  }
  if (armor) {
    brick(g, 80, 73, 31, 23, 28, 0xe0e9e7, 0xa8bec7, 0x7f9caa, true);
    // Narrow visor, brow ridge, and breathing slots.
    poly(g, [66, 83, 80, 90, 95, 83, 95, 88, 80, 95, 66, 88], 0x283e4a);
    g.lineStyle(2, 0xe5edeb); g.lineBetween(80, 88, 80, 104);
    g.lineStyle(1.5, 0x516f80); for (const x of [84, 88, 92]) g.lineBetween(x, 96 - (x - 84) * .5, x, 100 - (x - 84) * .5);
    brick(g, 80, 65, 7, 20, 7, 0xeaf0e9, 0xb7c9cb, 0x8ca6b2);
    poly(g, [78, 64, 77, 48, 85, 45, 88, 62], color);
  } else if (ninja) {
    // White moulded hood, yellow eye opening, and layered folded neck wrap.
    g.fillStyle(0xc7d1d1);g.fillRoundedRect(62,63,37,40,13);
    g.fillStyle(0xf1f4ef);g.fillRoundedRect(63,61,34,37,13);
    poly(g,[65,72,70,63,83,60,95,68,98,79,88,84,77,80],0xffffff);
    poly(g,[70,80,94,79,94,94,71,94],0xf3cb37);
    g.fillStyle(0x202f31);g.fillCircle(77,87,1.8);g.fillCircle(89,86,1.8);
    g.lineStyle(2,0x303a33);g.lineBetween(73,82,80,85);g.lineBetween(86,84,93,81);
    poly(g,[62,77,70,81,70,94,64,100],0xe1e7e2);
    poly(g,[94,78,99,75,99,99,92,96],0xd2dcda);
    poly(g,[61,91,77,95,98,89,105,101,95,112,80,118,57,104],0xd2dbd8);
    poly(g,[62,91,78,96,97,90,102,98,81,106,58,100],0xf8faf4);
    poly(g,[60,102,81,109,102,99,99,107,80,117,64,111],0xf0f4ee);
    g.lineStyle(1.4,0xb7c5c2);g.lineBetween(62,100,81,105);g.lineBetween(81,105,98,98);g.lineBetween(67,109,80,113);g.lineBetween(80,113,96,106);

  } else {
    const lift = dress ? 10 : 0;
    if (dress) {
      // Separate the head from the dress with a visible skin-coloured neck.
      brick(g, 80, 94, 11, 8, 13, 0xffd64b, 0xe9b936, 0xc99320);
      toyHead(g,80,68);
    }
    else {
      // Éďa has a round head instead of the usual construction-brick head.
      g.fillStyle(0xd3a126); g.fillEllipse(80, 87, 30, 32);
      g.fillStyle(0xf5c93c); g.fillEllipse(81, 84, 28, 30);
      g.fillStyle(0xffdc58); g.fillEllipse(83, 81, 21, 21);
    }
    g.fillStyle(0xf2da94); g.fillEllipse(80, 74 - lift, 31, 17);
    poly(g, [65, 74, 68, 67, 83, 65, 94, 71, 95, 81, 89, 77, 83, 79, 76, 76, 67, 81].map((value, i) => i % 2 ? value - lift : value), 0xe8c578);
    g.lineStyle(2, 0xffe6a3); g.lineBetween(72, 70 - lift, 81, 68 - lift); g.lineBetween(85, 70 - lift, 90, 73 - lift);
    if (dress) {
      poly(g, [65, 66, 70, 69, 69, 121, 61, 126, 62, 81], 0xf2d88e);
      poly(g, [93, 66, 98, 71, 101, 120, 93, 125, 92, 86], 0xdabb73);
      g.lineStyle(1.5, 0xffe6a3); g.lineBetween(65, 79, 65, 117); g.lineBetween(96, 77, 97, 116);
    }
    g.fillStyle(0x293d39); g.fillCircle(80, 86 - lift, 1.6); g.fillCircle(89, 85 - lift, 1.6);
    g.lineStyle(1.3, 0x986c4c); g.lineBetween(82, 93 - lift, 88, 92 - lift);
  }
  if (armor && !cargo) {
    // Both knights carry a metal-rimmed shield in their own heraldic colour.
    poly(g, [44, 110, 60, 103, 77, 110, 74, 134, 61, 148, 47, 134], 0xd5e1e3);
    poly(g, [48, 113, 60, 107, 73, 113, 71, 132, 61, 143, 51, 132], color);
    poly(g, [60, 107, 73, 113, 71, 132, 61, 143], dark);
    g.lineStyle(3, 0xf0dda0); g.lineBetween(60, 113, 61, 134); g.lineBetween(52, 121, 69, 121);
    g.fillStyle(0xf3eee1); for (const [x, y] of [[47, 112], [74, 112], [50, 133], [72, 133]]) g.fillCircle(x, y, 1.2);
    if(!tool) {
    // Straight double-edged sword with a bright blade and gold crossguard.
    poly(g, [108, 109, 126, 57, 131, 70, 117, 113], 0xe9f0e9);
    poly(g, [113, 111, 126, 57, 131, 70, 117, 113], 0xa9c0cc);
    g.lineStyle(1.4, 0xffffff); g.lineBetween(109, 108, 126, 59);
    g.lineStyle(5, 0x795b3e); g.lineBetween(102, 126, 111, 110);
    g.lineStyle(3.5, 0xe1c37c); g.lineBetween(102, 108, 121, 118);
    g.fillStyle(0xe1c37c); g.fillCircle(101, 128, 3);
    }
  }
  if(tool) {
    if(frame!==undefined) {
      g.save();g.translateCanvas(101,126);g.rotateCanvas(swingAngles[frame]);g.scaleCanvas(.82,.82);g.translateCanvas(-101,-126);
    }
    // A long wooden handle meets the right hand; metal head stays above the grip.
    g.lineStyle(6,0x705238);g.lineBetween(101,137,118,86);
    g.lineStyle(3,0xbe965e);g.lineBetween(100,136,117,86);
    if(tool==='axe') {
      poly(g,[114,85,119,78,140,83,137,102,119,96],0x75939d);
      poly(g,[119,80,140,83,137,99,124,94],0xc6dad9);
      g.lineStyle(2,0xf0f4e3);g.lineBetween(140,83,137,99);
      poly(g,[112,84,119,86,117,94,110,92],0x9caead);
    } else if(tool==='pickaxe') {
      poly(g,[94,88,103,79,119,75,135,81,146,94,128,85,113,84],0x809fa8);
      poly(g,[94,88,104,77,120,73,137,80,146,94,134,83,119,79,104,82],0xc7dcd9);
      g.lineStyle(1.5,0xf1f4e7);g.lineBetween(104,77,120,73);g.lineBetween(120,73,137,80);
    }
    if(tool==='hammer') {
      brick(g,119,79,31,17,14,0xd4e0de,0x899fa6,0x597781);
      g.lineStyle(2,0xf5edce);g.lineBetween(105,79,118,86);
    }
    if(frame!==undefined)g.restore();
    g.lineStyle(4,ninja?0xf5c834:armor?0xbbcdd4:0xffd64b);g.lineBetween(98,126,104,128);
  }
  if(cargo) {
    if(cargo==='wood') {
      // A bundle of logs across both arms, with bark and light cut ends.
      for(const [x,y] of [[53,122],[58,130],[58,115]]) {
        poly(g,[x,y-6,x+43,y+10,x+43,y+20,x,y+5],0x825a35);
        g.lineStyle(2,0xb0834d);g.lineBetween(x+4,y-2,x+40,y+11);
        g.fillStyle(0xdaba7d);g.fillEllipse(x+43,y+15,13,16);
        g.lineStyle(1.3,0x9c7145);g.strokeEllipse(x+43,y+15,7,10);
      }
      g.lineStyle(3,0xcdbb85);g.lineBetween(77,122,77,141);
    } else {
      // Small open carrying tray; the material remains visible above its rim.
      brick(g,82,123,53,28,12,0xb99057,0x795b3b,0x916b40);
      const colors:Record<string,number[]>={stone:[0xc3cbbd,0x889a92,0xa0b0a7],iron:[0xd2a17a,0x95684c,0xb77f56],coal:[0x657679,0x33474b,0x455b61],gold:[0xf6d26a,0xb78d35,0xd8ae45],meat:[0xe4a18c,0x9e5750,0xc77567]};
      const c=colors[cargo]??colors.stone;
      for(const [x,y] of [[68,119],[86,125],[91,113]])brick(g,x,y,20,13,12,c[0],c[1],c[2]);
    }
    g.lineStyle(5,armor?0xbbcdd4:0xf5c834);g.lineBetween(60,127,66,130);g.lineBetween(99,131,105,129);
  }
  g.generateTexture(id, 160, 172); g.destroy();
}
