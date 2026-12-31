import Phaser from 'phaser';
import { createAnimalTextures } from './animal-art';
import { MINERAL_MAX } from './minerals';
import { BERRY_MAX, type Species } from './world';

type G = Phaser.GameObjects.Graphics;
function poly(g: G, points: number[], color: number, alpha = 1) {
  g.fillStyle(color, alpha);
  g.fillPoints(
    points.reduce<Phaser.Types.Math.Vector2Like[]>((list, value, i) => {
      if (i % 2 === 0) list.push({ x: value, y: points[i + 1] });
      return list;
    }, []),
    true,
  );
}

/** A small isometric construction brick, anchored at the middle of its top. */
function brick(
  g: G,
  x: number,
  y: number,
  width: number,
  depth: number,
  height: number,
  top: number,
  left: number,
  right: number,
  stud = false,
) {
  poly(
    g,
    [x - width / 2, y, x, y + depth / 2, x, y + depth / 2 + height, x - width / 2, y + height],
    left,
  );
  poly(
    g,
    [x, y + depth / 2, x + width / 2, y, x + width / 2, y + height, x, y + depth / 2 + height],
    right,
  );
  poly(g, [x, y - depth / 2, x + width / 2, y, x, y + depth / 2, x - width / 2, y], top);
  g.lineStyle(0.7, 0xffffff, 0.16);
  g.lineBetween(x - width / 2, y, x, y - depth / 2);
  g.lineBetween(x, y - depth / 2, x + width / 2, y);
  if (stud) {
    g.fillStyle(left);
    g.fillEllipse(x, y - 2, width * 0.27, depth * 0.32);
    g.fillStyle(top);
    g.fillEllipse(x, y - 4, width * 0.27, depth * 0.32);
    g.lineStyle(1, 0xffffff, 0.17);
    g.strokeEllipse(x, y - 4, width * 0.27, depth * 0.32);
  }
}

function shadow(g: G, x: number, y: number, width: number) {
  g.fillStyle(0x173b29, 0.2);
  g.fillEllipse(x + 3, y, width, width * 0.36);
}

function pine(g: G, variant: number, snow = false) {
  const x = 80,
    bottom = 151;
  shadow(g, x, bottom - 4, 53);
  brick(g, x, bottom - 32, 13, 9, 29, 0xb2874b, 0x87613c, 0x684d34);
  const colors = snow
    ? [0xb3ded9, 0x37857c, 0x28666c]
    : variant === 1
      ? [0x93bd61, 0x5b9650, 0x3c774c]
      : [0x79ab57, 0x4f8e4d, 0x34724a];
  for (let i = 0; i < 3; i++) {
    brick(g, x, bottom - 47 - i * 22, 65 - i * 16, 34 - i * 8, 24, colors[0], colors[1], colors[2]);
    if (snow)
      brick(g, x, bottom - 53 - i * 22, 66 - i * 16, 35 - i * 8, 9, 0xf7fcff, 0xd7e9f4, 0xaaceda);
  }
}

function oak(g: G, variant: number) {
  const x = 80,
    bottom = 151;
  shadow(g, x, bottom - 4, 62);
  brick(g, x, bottom - 49, 16, 12, 47, 0xb58a4c, 0x886239, 0x705332);
  const top = variant === 2 ? 0xb1c86c : 0x9ec868;
  brick(g, x - 18, bottom - 78, 42, 24, 28, top, 0x76a351, 0x588f46);
  brick(g, x + 17, bottom - 75, 43, 26, 28, 0x9ac260, 0x75a14f, 0x588a46);
  brick(g, x, bottom - 99, 52, 30, 30, 0xb5d478, 0x86b359, 0x679d4c);
}

const BERRY_SPOTS: [number, number][] = [
  [-18, -21],
  [-3, -37],
  [13, -22],
  [8, -31],
  [-6, -16],
  [-14, -12],
  [3, -15],
  [17, -14],
  [-10, -27],
  [18, -27],
];
function tropicalTree(g: G, kind: Species, v: number) {
  const y = 151;
  shadow(g, 80, y, 58);
  if (kind === 'cactus') {
    for (const [x, h] of [
      [80, 70],
      [58, 42],
      [103, 54],
    ]) {
      const foot = x === 80 ? y : y - 20;
      g.lineStyle(x === 80 ? 19 : 12, 0x357953)
        .lineBetween(80, foot, x, foot)
        .lineBetween(x, foot, x, y - h);
      g.fillStyle(0x357953).fillCircle(x, y - h, x === 80 ? 9 : 6);
      g.lineStyle(4, 0x8abe58).lineBetween(x - 3, foot - 2, x - 3, y - h);
      g.fillStyle(0xff9371).fillCircle(x, y - h - 7, 4);
    }
    return;
  }
  const top = kind === 'palm' ? 52 + v * 5 : 34 + v * 4;
  for (let i = 0; i < 9; i++) {
    const step = (y - top) / 9;
    brick(
      g,
      80 + Math.sin(i * 0.42) * 6,
      y - (i + 1) * step,
      kind === 'palm' ? 17 : 27,
      10,
      step + 1,
      0x977448,
      0x925c37,
      0x66442e,
    );
  }
  if (kind === 'palm') {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + 0.3 * v,
        x = Math.cos(a) * 67,
        dy = Math.sin(a) * 31;
      poly(
        g,
        [
          80,
          top,
          80 + x * 0.54 - 7,
          top + dy * 0.5 - 21,
          80 + x,
          top + dy + 13,
          80 + x * 0.44 + 8,
          top + dy * 0.45 - 2,
        ],
        i % 2 ? 0x387c45 : 0x61a448,
      );
      g.lineStyle(1.6, 0x98c550).lineBetween(80, top, 80 + x * 0.55, top + dy * 0.5 - 12);
    }
    for (const dx of [-7, 6]) g.fillStyle(0x815439).fillCircle(81 + dx, top + 6, 7);
  } else {
    for (const dx of [-36, 34, 0]) {
      g.lineStyle(10, 0x754028).lineBetween(84, top + 58, 80 + dx, top + 13);
      g.lineStyle(3, 0x406132).lineBetween(80 + dx, top + 14, 80 + dx, top + 68 + v * 5);
    }
    for (let i = 0; i < 11; i++) {
      const x = 80 + Math.sin(i * 2.4) * 43,
        ty = top + 20 + Math.cos(i * 2.4) * 18;
      brick(g, x, ty, 58, 27, 17, 0x549841, 0x235c39, 0x347142);
    }
    brick(g, 82, top - 5, 82, 38, 19, 0x77ae46, 0x307343, 0x4c9340);
    for (const dx of [-38, 33]) g.fillStyle(0xe89542).fillCircle(80 + dx, top + 45, 4);
  }
}
function berries(g: G, count: number) {
  const x = 80,
    y = 149;
  shadow(g, x, y, 49);
  brick(g, x - 10, y - 20, 32, 21, 17, 0x82a956, 0x5d8c46, 0x437741, true);
  brick(g, x + 12, y - 20, 31, 20, 16, 0x95b85d, 0x6b994b, 0x4d8244, true);
  brick(g, x, y - 35, 29, 18, 19, 0xa6c66b, 0x779f4b, 0x5e8b44, true);
  for (let i = 0; i < Math.min(count, BERRY_SPOTS.length); i++) {
    const [dx, dy] = BERRY_SPOTS[i];
    g.fillStyle(0x943e46);
    g.fillCircle(x + dx, y + dy, 3.8);
    g.fillStyle(0xea8b7b);
    g.fillCircle(x + dx - 1, y + dy - 1, 1.4);
  }
}

function rock(g: G, kind: Species, variant: number, count = MINERAL_MAX) {
  const x = 80,
    y = 149;
  shadow(g, x, y, 60);
  brick(g, x - 19, y - 15, 29, 21, 13, 0xb7bdad, 0x8e9b91, 0x74867f, true);
  brick(g, x + 10, y - 28, 46, 29, 25 + variant * 2, 0xc3c9b8, 0x95a399, 0x7d9089, true);
  brick(g, x + 13, y - 47, 29, 20, 14, 0xd1d2be, 0xa5afa0, 0x83968a, true);
  if (kind !== 'stone') {
    const c = {
      iron: [0xd69466, 0x996547, 0xb67c53],
      coal: [0x586365, 0x303f43, 0x405052],
      gold: [0xf8da78, 0xd29b45, 0xe9b650],
      poison: [0xffc7ff, 0x7622a5, 0xb14cef],
    }[kind as 'iron' | 'coal' | 'gold' | 'poison'];
    const spots = [
      [-24, -20],
      [-14, -18],
      [0, -26],
      [11, -22],
      [23, -27],
      [7, -44],
      [18, -47],
      [24, -38],
      [5, -34],
      [29, -16],
    ];
    for (const [dx, dy] of spots.slice(0, count)) {
      if (kind === 'poison') {
        const h = dy < -40 ? 21 : 10;
        brick(g, x + dx, y + dy - h, 9, 6, h, c[0], c[1], c[2]);
        poly(
          g,
          [
            x + dx - 5,
            y + dy - h,
            x + dx,
            y + dy - h - 9,
            x + dx + 5,
            y + dy - h,
            x + dx,
            y + dy - h + 3,
          ],
          0xf092ff,
        );
      } else brick(g, x + dx, y + dy - 2, 6, 4, 4, c[0], c[1], c[2]);
    }
  }
}

function wreck(g: G) {
  const x = 80,
    y = 142;
  shadow(g, x, y + 6, 118);
  brick(g, x, y - 10, 106, 52, 20, 0xbb8b55, 0x795b3e, 0x5c4d39);
  brick(g, x, y - 12, 86, 33, 5, 0xd4ad70, 0xab8454, 0x927048);
  for (const dx of [-24, -4, 16]) {
    g.lineStyle(1.3, 0x8d7048, 0.7);
    g.lineBetween(x + dx - 16, y - 19, x + dx + 16, y - 3);
  }
  brick(g, x - 8, y - 103, 6, 5, 92, 0xc8a779, 0x9e774c, 0x806344);
  poly(g, [x - 6, y - 100, x + 33, y - 59, x - 6, y - 58], 0xf2e5b6);
  poly(g, [x - 11, y - 91, x - 39, y - 55, x - 11, y - 56], 0xd7d8b2);
  g.lineStyle(1, 0xb19d70);
  g.lineBetween(x - 5, y - 99, x + 32, y - 59);
  poly(g, [x - 10, y - 105, x - 27, y - 101, x - 10, y - 95], 0xb9614d);
  brick(g, x + 45, y + 21, 25, 16, 5, 0xc9a270, 0x927249, 0x84633e);
}

export function createArt(scene: Phaser.Scene, mission?: number) {
  const g = scene.make.graphics({ x: 0, y: 0 });
  g.lineStyle(9, 0xa37542);
  g.lineBetween(6, 17, 18, 7);
  g.lineStyle(1.5, 0x624b34);
  g.lineBetween(10, 17, 20, 9);
  g.fillStyle(0xdfb978);
  g.fillEllipse(6, 17, 9, 7);
  g.lineStyle(1, 0x9c7145);
  g.strokeEllipse(6, 17, 5, 3);
  g.generateTexture('material-wood', 24, 24);
  g.clear();
  brick(g, 12, 8, 18, 12, 10, 0xc3cbbd, 0x889a92, 0xa0b0a7);
  g.generateTexture('material-stone', 24, 24);
  g.clear();
  const kinds: Species[] = ['pine', 'oak', 'berries', 'stone', 'iron', 'coal', 'gold', 'wreck'];
  if (mission === 3 || mission === 4 || mission === 6) kinds.push('palm', 'cactus', 'jungleTree');
  for (const kind of kinds) {
    const variants = kind === 'berries' ? BERRY_MAX + 1 : 3;
    for (let variant = 0; variant < variants; variant++) {
      g.clear();
      if (kind === 'palm' || kind === 'cactus' || kind === 'jungleTree')
        tropicalTree(g, kind, variant);
      else if (kind === 'pine') pine(g, variant, mission === 7);
      else if (kind === 'oak') oak(g, variant);
      else if (kind === 'berries') berries(g, variant);
      else if (kind === 'wreck') wreck(g);
      else rock(g, kind, variant);
      g.generateTexture(`${kind}-${variant}`, 160, 172);
    }
  }
  const minerals: Species[] = ['iron', 'coal', 'gold'];
  if (mission === 5 || mission === 7) minerals.push('poison');
  for (const kind of minerals)
    for (let variant = 0; variant < 3; variant++)
      for (let count = 0; count <= MINERAL_MAX; count++) {
        g.clear();
        rock(g, kind, variant, count);
        g.generateTexture(`mineral-${kind}-${variant}-${count}`, 160, 172);
      }
  g.destroy();
  createAnimalTextures(scene, mission);
}

export { brick, poly };

/** A low stone footing on the actual tiles; the caller scales the art by size. */
export function drawFoundation(g: G, size: number) {
  const halfW = 40 / size,
    halfH = 20 / size;
  for (let u = 0; u < size; u++)
    for (let v = 0; v < size; v++) {
      const x = (u - v) * halfW,
        y = (u + v - (size - 1)) * halfH;
      const corners = [
        { x, y: y - halfH + 1 / size },
        { x: x + halfW - 2 / size, y },
        { x, y: y + halfH - 1 / size },
        { x: x - halfW + 2 / size, y },
      ];
      g.fillStyle(0x9b8054, 0.22);
      g.fillPoints(corners, true);
      g.lineStyle(1 / size, 0x927c54, 0.5);
      g.strokePoints(corners, true);
    }
  const w = 40 - 2 / size,
    h = w / 2,
    inset = 6 / size,
    depth = 2 / size;
  const outer = [
      [0, -h],
      [w, 0],
      [0, h],
      [-w, 0],
    ],
    factor = (w - inset) / w;
  const inner = outer.map(([x, y]) => [x * factor, y * factor]);
  // Two short front faces give the footing depth without any upright posts.
  for (const [a, b] of [
    [1, 2],
    [2, 3],
  ]) {
    poly(
      g,
      [
        ...outer[a],
        ...outer[b],
        outer[b][0],
        outer[b][1] + depth,
        outer[a][0],
        outer[a][1] + depth,
      ],
      0x858d77,
    );
  }
  for (let edge = 0; edge < 4; edge++) {
    const next = (edge + 1) % 4;
    poly(
      g,
      [...outer[edge], ...outer[next], ...inner[next], ...inner[edge]],
      edge < 2 ? 0xd4c9a7 : 0xb8b99a,
    );
    g.lineStyle(0.8 / size, 0x7d826c, 0.7);
    for (let n = 1; n < size * 2; n++) {
      const ratio = n / (size * 2),
        x = outer[edge][0] + (outer[next][0] - outer[edge][0]) * ratio,
        y = outer[edge][1] + (outer[next][1] - outer[edge][1]) * ratio;
      g.lineBetween(x, y, x * factor, y * factor);
    }
  }
}

/** Cream toy-brick house with the flat teal roof and windowed door from the photo. */
/** Toy tree-fort based on the children's brown LEGO tower and yellow flag. */
export function drawTower(g: G, progress: number) {
  g.fillStyle(0x193623, 0.2);
  g.fillEllipse(5, 10, 102, 40);
  brick(g, 0, -6, 82, 42, 12, 0x775139, 0x54382a, 0x65432d, true);
  const stages = Math.ceil(progress * 6);
  for (let i = 0; i < Math.min(stages, 4); i++) {
    const y = -15 - i * 31;
    // Stacked curved brown wall panels, with a large open space through the centre.
    for (const x of [-23, 24]) {
      g.fillStyle(0x69412a);
      g.fillRoundedRect(x - 13, y - 30, 26, 34, 4);
      g.fillStyle(x < 0 ? 0x98633b : 0x815333);
      g.fillRoundedRect(x - 10, y - 30, 18, 30, 3);
      g.fillStyle(0xaf7847);
      g.fillEllipse(x, y - 30, 25, 11);
      g.lineStyle(1, 0x412d22, 0.65);
      g.lineBetween(x - 10, y, x + 12, y);
      g.lineStyle(1, 0xe5ac65, 0.25);
      g.lineBetween(x - 8, y - 25, x - 8, y - 5);
    }
    if (i === 1) brick(g, 0, y - 3, 33, 22, 6, 0x9eca3e, 0x719f2d, 0x83b631, true);
    brick(g, -39, y + 6, 25, 16, 6, 0x875736, 0x543925, 0x6b442d, true);
    brick(g, 40, y - 2, 24, 16, 6, 0x95623c, 0x60432d, 0x754b30, true);
  }
  if (stages >= 5) {
    // Rear guardrail first, then the studded deck and front parapet.
    brick(g, 0, -160, 88, 45, 9, 0xc1965d, 0x947044, 0xb0844f, true);
    for (const x of [-35, 0, 35])
      brick(g, x, -181 + Math.abs(x) * 0.25, 8, 7, 23, 0xe1b976, 0xb78c52, 0xcaa168, true);
    g.lineStyle(5, 0xd4aa6d);
    g.lineBetween(-41, -170, 0, -190);
    g.lineBetween(0, -190, 41, -170);
    for (const [x, y] of [
      [-36, -148],
      [-17, -139],
      [5, -136],
      [29, -147],
    ])
      brick(g, x, y - 22, 9, 7, 23, 0xe1b976, 0xad814b, 0xc3975b, true);
    g.lineStyle(6, 0xd4aa6d);
    g.lineBetween(-43, -163, 3, -143);
    g.lineBetween(3, -143, 43, -163);
    for (const x of [-39, 39]) {
      g.fillStyle(0x805034);
      g.fillEllipse(x, -153, 23, 13);
      g.fillRoundedRect(x - 11, -153, 23, 15, 4);
      g.fillStyle(0xa37042);
      g.fillEllipse(x, -154, 23, 12);
    }
    // Pink bricks from the reference remain as small accents on the back of the lookout.
    brick(g, -21, -178, 14, 10, 20, 0xd7a2c6, 0xae739f, 0xc38ab2, true);
    brick(g, 21, -181, 14, 10, 18, 0xd7a2c6, 0xae739f, 0xc38ab2, true);
  }
  if (progress >= 1) {
    g.lineStyle(5, 0x302d28);
    g.lineBetween(31, -155, 31, -237);
    g.fillStyle(0xe4b62c);
    g.fillCircle(31, -239, 4);
    poly(g, [33, -234, 73, -226, 67, -215, 74, -207, 33, -215], 0xf3cb31);
    poly(g, [33, -234, 40, -232, 40, -213, 33, -215], 0xd4a520);
    g.lineStyle(1, 0xffe98e, 0.8);
    g.lineBetween(42, -230, 68, -225);
    // A small silver climbing grip echoes the little grey animal on the photograph.
    g.fillStyle(0xaab8b9);
    g.fillCircle(-37, -67, 4);
    g.fillCircle(-30, -63, 4);
    g.fillRoundedRect(-39, -66, 12, 11, 3);
  }
}

export { createPersonTextures, personTexture } from './person-art';
