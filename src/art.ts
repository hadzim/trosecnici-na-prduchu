import Phaser from 'phaser';
import { type Species } from './world';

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

export function createArt(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  const kinds: Species[] = ['pine', 'oak', 'berries', 'stone', 'iron', 'coal', 'gold', 'sheep', 'boar', 'deer', 'wreck'];
  for (const kind of kinds) for (let variant = 0; variant < 3; variant++) {
    g.clear();
    if (kind === 'pine') pine(g, variant);
    else if (kind === 'oak') oak(g, variant);
    else if (kind === 'berries') berries(g);
    else if (kind === 'wreck') wreck(g);
    else if (['sheep', 'boar', 'deer'].includes(kind)) animal(g, kind);
    else rock(g, kind, variant);
    g.generateTexture(`${kind}-${variant}`, 160, 172);
  }
  g.destroy();
}

export { brick, poly };

export function createPersonArt(scene: Phaser.Scene, id: string, color: number, index: number) {
  if (scene.textures.exists(id)) return;
  const g = scene.make.graphics({ x: 0, y: 0 });
  shadow(g, 80, 148, 33);
  for (const x of [72, 86]) {
    brick(g, x, 127, 10, 8, 20, 0x506273, 0x384c59, 0x2a414e);
    brick(g, x + 2, 145, 13, 9, 6, 0x624f3c, 0x493f33, 0x3e382f);
  }
  const dark = Phaser.Display.Color.IntegerToColor(color).darken(18).color;
  brick(g, 80, 101, 29, 19, 28, color, dark, Phaser.Display.Color.IntegerToColor(color).darken(30).color, true);
  for (const x of [61, 99]) {
    brick(g, x, 104, 9, 8, 19, color, dark, dark);
    brick(g, x, 122, 8, 7, 7, 0xf0cd91, 0xcaa16e, 0xb58a5c);
  }
  brick(g, 80, 78, 23, 18, 22, 0xf3d39d, 0xdbb87f, 0xc89e6b, true);
  const hair = [0x62472f, 0x9b5638, 0x554937, 0xc3984f, 0x453e32][index];
  brick(g, 80, 74, 26, 20, 7, hair, hair, hair);
  g.fillStyle(0x293d39); g.fillRect(82, 87, 2.5, 3); g.fillRect(89, 84, 2.5, 3);
  g.lineStyle(1.3, 0x986c4c); g.lineBetween(84, 94, 89, 92);
  g.generateTexture(id, 160, 172); g.destroy();
}
