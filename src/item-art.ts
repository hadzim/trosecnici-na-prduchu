import Phaser from 'phaser';
import { brick, poly } from './art';
import { TOOL_KINDS } from './settlers';

export const ITEM_KINDS = [
  ...new Set([
    'wood',
    'stone',
    'iron',
    'coal',
    'gold',
    'goldBrick',
    'meat',
    'berries',
    'steel',
    'sword',
    'shield',
    'bow',
    'crossbow',
    'arrow',
    'poison',
    'poisonArrow',
    'snakeSkin',
    'quiver',
    'armor',
    'rope',
    ...TOOL_KINDS,
  ]),
];
export const isToolItem = (kind: string) => (TOOL_KINDS as readonly string[]).includes(kind);
type G = Phaser.GameObjects.Graphics;

function smallItem(g: G, kind: string) {
  if (kind === 'poison') {
    poly(g, [13, 15, 23, 1, 36, 13, 31, 34, 18, 37], 0xc156ee);
    poly(g, [13, 15, 23, 1, 26, 17, 18, 37], 0xf7a4ff);
    poly(g, [26, 17, 36, 13, 31, 34, 18, 37], 0x773298);
  } else if (kind === 'snakeSkin') {
    g.lineStyle(10, 0x809747)
      .lineBetween(13, 8, 35, 14)
      .lineBetween(35, 14, 12, 25)
      .lineBetween(12, 25, 32, 31);
    for (const [x, y] of [
      [17, 9],
      [28, 13],
      [25, 19],
      [15, 26],
      [28, 30],
    ])
      g.fillStyle(0xd0d98a).fillCircle(x, y, 3);
  } else if (kind === 'quiver') {
    for (const x of [18, 24, 30]) {
      g.lineStyle(2, 0xecbb78).lineBetween(x, 3, x, 23);
      g.fillStyle(0xc85954).fillRect(x - 2, 1, 4, 8);
    }
    poly(g, [13, 14, 35, 14, 31, 37, 17, 37], 0x935232);
    g.fillStyle(0xe4b156).fillRect(12, 13, 24, 5).fillRect(16, 32, 16, 5);
  } else if (kind === 'steel') {
    brick(g, 24, 12, 32, 14, 9, 0xd3dfe0, 0x748e9a, 0x9cb3bd);
  } else if (kind === 'goldBrick') {
    brick(g, 24, 12, 32, 14, 9, 0xffe696, 0xb47c29, 0xe9ae42);
  } else if (kind === 'sword') {
    poly(g, [12, 31, 31, 2, 35, 11, 17, 34], 0xcddde1);
    g.lineStyle(3, 0xba9450);
    g.lineBetween(8, 25, 24, 35);
    g.lineStyle(4, 0x705238);
    g.lineBetween(10, 36, 16, 29);
  } else if (kind === 'shield') {
    poly(g, [9, 7, 24, 2, 39, 7, 36, 25, 24, 37, 12, 25], 0xc5d7dc);
    poly(g, [14, 10, 24, 6, 34, 10, 31, 24, 24, 31, 17, 24], 0x5086aa);
  } else if (kind === 'arrow' || kind === 'poisonArrow' || kind === 'crossbow') {
    g.lineStyle(kind === 'crossbow' ? 6 : 3, 0xc1894e).lineBetween(24, 36, 24, 7);
    poly(g, [18, 12, 24, 0, 30, 12], kind === 'poisonArrow' ? 0xcf72ff : 0xf1f6fc);
    if (kind !== 'crossbow') poly(g, [17, 37, 17, 28, 24, 23, 31, 28, 31, 37, 24, 32], 0xd45030);
    else {
      g.lineStyle(4, 0x684228).lineBetween(6, 21, 24, 13).lineBetween(24, 13, 42, 21);
      g.lineStyle(1, 0xf5dfaa).lineBetween(6, 21, 24, 29).lineBetween(24, 29, 42, 21);
    }
  } else if (kind === 'bow') {
    g.lineStyle(3, 0xb58a54);
    g.beginPath();
    g.arc(16, 20, 17, -1.3, 1.3);
    g.strokePath();
    g.lineStyle(1, 0xf5dfaa);
    g.lineBetween(20, 4, 20, 36);
  } else if (kind === 'armor') {
    poly(
      g,
      [10, 7, 18, 3, 24, 8, 30, 3, 39, 7, 35, 17, 31, 14, 33, 34, 15, 34, 17, 14, 12, 17],
      0xabc0cc,
    );
    g.lineStyle(2, 0xe1e9e5);
    g.lineBetween(24, 12, 24, 30);
  } else if (kind === 'wood') {
    g.lineStyle(13, 0x825a35);
    g.lineBetween(10, 25, 37, 11);
    g.lineStyle(2, 0xb0834d);
    g.lineBetween(13, 20, 39, 7);
    g.lineBetween(17, 27, 42, 14);
    g.fillStyle(0xdaba7d);
    g.fillEllipse(10, 25, 15, 12);
    g.lineStyle(1.3, 0x9c7145);
    g.strokeEllipse(10, 25, 9, 7);
  } else if (kind === 'rope') {
    g.lineStyle(3.4, 0xc9a46a);
    g.strokeEllipse(24, 20, 23, 14);
    g.lineStyle(2, 0x8b6a43);
    g.strokeEllipse(24, 20, 13, 8);
    g.lineStyle(2.6, 0xb08a55);
    g.lineBetween(32, 12, 39, 6);
  } else if (isToolItem(kind)) {
    if (kind === 'spade') {
      g.lineStyle(3, 0xbc9159);
      g.lineBetween(11, 6, 28, 23);
      g.strokeEllipse(10, 5, 9, 6);
      poly(g, [23, 24, 31, 16, 42, 27, 38, 35, 29, 34], 0xa2bbc3);
      g.lineStyle(1.5, 0xe7eeeb);
      g.lineBetween(42, 27, 38, 35);
      return;
    }
    g.lineStyle(4, 0xb58a54);
    g.lineBetween(10, 34, 29, 8);
    if (kind === 'axe') {
      poly(g, [25, 8, 31, 3, 44, 12, 36, 24, 24, 17], 0x819ca4);
      poly(g, [31, 4, 44, 12, 36, 23, 29, 17], 0xd4e1da);
    } else if (kind === 'pickaxe') {
      poly(g, [4, 15, 13, 6, 30, 3, 42, 10, 47, 20, 31, 11, 16, 12], 0x8eabb0);
      poly(g, [4, 15, 13, 4, 30, 1, 43, 9, 47, 20, 40, 11, 29, 6, 15, 9], 0xc7dcd9);
    } else brick(g, 30, 8, 27, 14, 11, 0xd4e0de, 0x899fa6, 0x597781);
  } else if (kind === 'berries') {
    g.fillStyle(0x6f9559);
    g.fillEllipse(24, 10, 18, 7);
    g.fillStyle(0xa34b6c);
    for (const [x, y] of [
      [17, 19],
      [29, 18],
      [23, 28],
    ])
      g.fillCircle(x, y, 7);
    g.fillStyle(0xf39cae);
    for (const [x, y] of [
      [15, 17],
      [27, 16],
      [21, 26],
    ])
      g.fillCircle(x, y, 2);
  } else if (kind === 'meat') {
    g.lineStyle(5, 0xeee3bb);
    g.lineBetween(10, 31, 37, 7);
    g.fillStyle(0xeee3bb);
    g.fillCircle(8, 30, 3);
    g.fillCircle(12, 34, 3);
    g.fillStyle(0xc77567);
    g.fillEllipse(26, 18, 27, 22);
    g.lineStyle(2, 0xefb29b);
    g.strokeEllipse(26, 18, 26, 21);
    g.fillStyle(0xefb29b);
    g.fillEllipse(27, 18, 8, 6);
  } else {
    const colors: Record<string, number[]> = {
      stone: [0xc3cbbd, 0x889a92, 0xa0b0a7],
      iron: [0xd2a17a, 0x95684c, 0xb77f56],
      coal: [0x657679, 0x33474b, 0x455b61],
      gold: [0xf6d26a, 0xb78d35, 0xd8ae45],
    };
    const c = colors[kind] ?? colors.stone;
    brick(g, 24, 11, 28, 18, 17, c[0], c[1], c[2]);
  }
}
function heldTool(g: G, kind: string) {
  if (kind === 'spade') {
    g.lineStyle(5, 0xb58a54);
    g.lineBetween(26, 22, 52, 65);
    g.strokeEllipse(24, 19, 13, 9);
    poly(g, [41, 65, 55, 55, 71, 74, 65, 87, 52, 84], 0xa6c0c8);
    g.lineStyle(2, 0xe5efeb);
    g.lineBetween(71, 74, 65, 87);
    return;
  }
  if (kind === 'rope') {
    g.lineStyle(5, 0xc9a46a);
    g.strokeEllipse(48, 44, 34, 22);
    g.lineStyle(3, 0x8b6a43);
    g.strokeEllipse(48, 44, 20, 12);
    g.lineStyle(3.4, 0xb08a55);
    g.lineBetween(64, 34, 74, 24);
    return;
  }
  g.lineStyle(6, 0x705238);
  g.lineBetween(40, 85, 54, 30);
  g.lineStyle(3, 0xbe965e);
  g.lineBetween(39, 84, 53, 30);
  if (kind === 'axe') {
    poly(g, [50, 28, 57, 20, 77, 29, 73, 50, 54, 43], 0x75939d);
    poly(g, [57, 22, 77, 29, 73, 48, 59, 41], 0xc6dad9);
    g.lineStyle(2, 0xf0f4e3);
    g.lineBetween(77, 29, 73, 48);
  } else if (kind === 'pickaxe') {
    poly(g, [16, 36, 26, 25, 48, 20, 66, 26, 79, 42, 60, 32, 43, 29, 25, 31], 0x809fa8);
    poly(g, [16, 36, 26, 23, 48, 17, 68, 25, 79, 42, 65, 28, 48, 23, 27, 28], 0xc7dcd9);
  } else brick(g, 54, 24, 32, 18, 15, 0xd4e0de, 0x899fa6, 0x597781);
}
export function createItemArt(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  for (const kind of ITEM_KINDS) {
    g.clear();
    g.fillStyle(0x193623, 0.2);
    g.fillEllipse(24, 35, 35, 8);
    smallItem(g, kind);
    g.generateTexture(`item-${kind}`, 48, 40);
    g.clear();
    if (isToolItem(kind)) {
      heldTool(g, kind);
      g.generateTexture(`held-${kind}`, 80, 96);
    } else {
      smallItem(g, kind);
      g.generateTexture(`held-${kind}`, 48, 40);
    }
  }
  g.destroy();
}
