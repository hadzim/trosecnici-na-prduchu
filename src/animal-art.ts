import Phaser from 'phaser';
import { animalJuvenileAge as juvenileAge } from './game-time';
import { IsoModel as Model, add, type V } from './iso-model';

import type { WildlifeAgent } from './wildlife';
import type { WorldObject } from './world';

type Style =
  | 'wizard'
  | 'bandit'
  | 'polarBear'
  | 'polarBear-free'
  | 'camel'
  | 'fennec'
  | 'vulture'
  | 'snake'
  | 'cobra'
  | 'queen'
  | 'sheep'
  | 'sheep-male'
  | 'deer'
  | 'deer-female'
  | 'boar'
  | 'hare'
  | 'horse'
  | 'donkey'
  | 'donkey-carrier'
  | 'wolf'
  | 'bear'
  | 'tiger'
  | 'jaguar';
type Pose = 'idle' | 'walk' | 'run' | 'rest';

export interface AnimalVisual {
  x: number;
  y: number;
  heading: number;
  phase: number;
  rest: number;
  pose: Pose;
  frame: number;
}
const WIDTH = 144,
  HEIGHT = 152,
  GROUND = 123;
export const ANIMAL_GROUND_OFFSET = HEIGHT - GROUND;
const STYLES: Style[] = [
  'sheep',
  'sheep-male',
  'deer',
  'deer-female',
  'boar',
  'hare',
  'horse',
  'donkey',
  'donkey-carrier',
  'wolf',
  'bear',
  'tiger',
  'jaguar',
];
const POSES: [Pose, number][] = [
  ['idle', 1],
  ['walk', 6],
  ['run', 6],
  ['rest', 5],
];
// Reflection pairs three of the eight compass directions.
const DIRECTIONS = [0, 1, 3, 4, 5];
const MIRROR = [false, false, true, false, false, false, true, true];
const DRAW_DIRECTION = [0, 1, 0, 3, 4, 5, 4, 3];

interface Anatomy {
  length: number;
  width: number;
  height: number;
  leg: number;
  fur: number;
  pale: number;
  dark: number;
}
const ANATOMY: Record<string, Anatomy> = {
  camel: {
    length: 47,
    width: 23,
    height: 25,
    leg: 30,
    fur: 0xc9894a,
    pale: 0xf8d690,
    dark: 0x81502c,
  },
  fennec: {
    length: 24,
    width: 13,
    height: 14,
    leg: 10,
    fur: 0xf2bd72,
    pale: 0xffe6bc,
    dark: 0xb76f3d,
  },
  horse: {
    length: 46,
    width: 23,
    height: 24,
    leg: 29,
    fur: 0xa36941,
    pale: 0xc68e60,
    dark: 0x403b35,
  },
  donkey: {
    length: 38,
    width: 21,
    height: 22,
    leg: 23,
    fur: 0x96948a,
    pale: 0xd5cfb9,
    dark: 0x494941,
  },
  sheep: {
    length: 39,
    width: 25,
    height: 24,
    leg: 14,
    fur: 0xe7e1c4,
    pale: 0xfff3d9,
    dark: 0x68675b,
  },
  deer: {
    length: 42,
    width: 18,
    height: 19,
    leg: 28,
    fur: 0xbb8652,
    pale: 0xe9c896,
    dark: 0x6a523e,
  },
  boar: {
    length: 41,
    width: 25,
    height: 25,
    leg: 13,
    fur: 0x88715b,
    pale: 0xae9070,
    dark: 0x514b40,
  },
  hare: {
    length: 25,
    width: 14,
    height: 13,
    leg: 10,
    fur: 0xb08a63,
    pale: 0xd9c2a4,
    dark: 0x6f5a45,
  },
  wolf: {
    length: 43,
    width: 18,
    height: 20,
    leg: 22,
    fur: 0x95a6ad,
    pale: 0xd4d8c6,
    dark: 0x5b7280,
  },
  polarBear: {
    length: 53,
    width: 34,
    height: 34,
    leg: 22,
    fur: 0xf4f8ff,
    pale: 0xe1e9fa,
    dark: 0x788fac,
  },
  bear: {
    length: 47,
    width: 29,
    height: 31,
    leg: 20,
    fur: 0x98734f,
    pale: 0xc3a077,
    dark: 0x644d38,
  },
  tiger: {
    length: 45,
    width: 20,
    height: 20,
    leg: 22,
    fur: 0xe3a14f,
    pale: 0xf6dfad,
    dark: 0x574636,
  },
  jaguar: {
    length: 45,
    width: 21,
    height: 21,
    leg: 22,
    fur: 0xd4b165,
    pale: 0xf1dfae,
    dark: 0x695437,
  },
};

function serpent(m: Model, kind: string, phase: number, settle: number) {
  const queen = kind === 'queen',
    cobra = kind !== 'snake';
  const skin = queen ? 0x336d54 : cobra ? 0x843d2e : 0x567138;
  const accent = queen ? 0xf9cb48 : cobra ? 0xf8984c : 0xb7d15c;
  const radius = queen ? 13 : cobra ? 10 : 7;
  let previous: V = [-34, 0, 3];
  for (let i = 1; i <= 13; i++) {
    const next: V = [-34 + 4 * i, Math.sin(i * 0.68 + phase) * 10, 3 + i * 0.3];
    const thickness = radius * (0.21 + 0.068 * i);
    m.rod(previous, next, thickness, thickness, i % 3 === 0 ? accent : skin);
    previous = next;
  }
  const neck = (queen ? 58 : cobra ? 39 : 13) * (1 - settle * 0.6);
  const head: V = [19, previous[1], neck];
  m.rod(previous, head, radius, radius, skin);
  if (cobra) {
    m.ellipsoid(add(head, [-3, 0, -10]), [11, queen ? 39 : 28, queen ? 37 : 27], skin);
    for (const s of [-1, 1])
      m.ellipsoid(add(head, [1, s * (queen ? 12 : 9), -9]), [5, 7, 13], accent);
  }
  m.block(head, [radius * 1.6, radius * 1.65, radius], skin, 0.55);
  for (const s of [-1, 1]) {
    m.ellipsoid(add(head, [radius * 0.65, radius * 0.61 * s, 2]), [4, 4, 4], 0xffda4c);
    m.ellipsoid(add(head, [radius * 0.72, radius * 0.65 * s, 2]), [2, 2, 3], 0x181616);
    m.rod(add(head, [radius * 0.6, 0, -1]), add(head, [radius + 7, s * 3, -4]), 1.4, 1.4, 0xe34f53);
  }
  if (queen) {
    m.block(add(head, [0, 0, 9]), [18, 25, 7], accent);
    for (const y of [-10, 0, 10]) m.block(add(head, [0, y, 15]), [16, 5, 8], accent);
    m.block(add(head, [10, 0, 10]), [3, 5, 5], 0xdd3429);
  }
  return m;
}
function vulture(m: Model, phase: number, settle: number) {
  for (const s of [-1, 1]) {
    const x = Math.sin(phase) * 5 * s;
    m.rod([0, s * 5, 14], [x, s * 5, 2], 3, 3, 0xf5bd59);
    m.block([x + 2, s * 5, 2], [9, 4, 3], 0xd29339);
  }
  const z = 21 - settle * 7;
  m.ellipsoid([0, 0, z], [28, 20, 26], 0x5a4136);
  for (const s of [-1, 1]) m.block([-6, s * 10, z], [27, 6, 15], 0x312c33, 0.5, -0.4);
  m.ellipsoid([7, 0, z + 9], [18, 23, 11], 0xffeac3);
  m.rod([7, 0, z + 9], [12, 0, z + 20], 8, 8, 0xd78f77);
  m.ellipsoid([13, 0, z + 19], [15, 14, 14], 0xd99576);
  m.block([21, 0, z + 17], [10, 8, 7], 0xe9a749, 0.3, -0.25);
  for (const s of [-1, 1]) m.ellipsoid([16, s * 6, z + 20], [3, 3, 3], 0x231b1c);
  return m;
}
function iceFighter(m: Model, wizard: boolean, phase: number, bob: number) {
  const coat = wizard ? 0x704392 : 0x983e35,
    trim = wizard ? 0xffce68 : 0xc2bbb2;
  for (const s of [-1, 1]) {
    const stride = s * Math.sin(phase) * 10,
      lift = Math.max(0, s * Math.sin(phase)) * 6;
    m.rod([0, s * 7, 30], [stride, s * 7, 6 + lift], 9, 10, 0x303141);
    m.block([stride + 2, s * 7, 5 + lift], [14, 11, 8], 0x472e35);
    m.rod([0, s * 13, 52 + bob], [9, s * 18, 37 + bob], 10, 10, coat);
    m.ellipsoid([9, s * 18, 37 + bob], [10, 10, 10], 0xe8a355);
  }
  m.block([0, 0, 42 + bob], [23, 28, 30], coat, 0.45);
  m.block([0, 0, 32 + bob], [24, 29, 6], 0x362438);
  m.block([12, 0, 32 + bob], [4, 9, 6], trim);
  m.ellipsoid([0, 0, 68 + bob], [32, 33, 34], 0xf4bc63);
  m.ellipsoid([-4, 0, 74 + bob], [33, 36, 31], wizard ? 0xdddbea : 0x342632);
  if (wizard) {
    m.block([0, 0, 20 + bob], [27, 38, 28], coat, 0.42, 0, 0.24);
    m.block([0, 0, 9 + bob], [28, 39, 5], trim);
    m.ellipsoid([13, 0, 52 + bob], [12, 24, 29], 0xfff8ea);
    m.block([0, 0, 82 + bob], [42, 47, 5], coat, 0.6);
    for (let i = 0; i < 5; i++)
      m.block(
        [-i * 1.6, 0, 87 + i * 5 + bob],
        [32 - i * 6, 33 - i * 6, 6],
        i === 0 ? trim : coat,
        0.6,
      );
    m.rod([10, 18, 4 + bob], [10, 18, 78 + bob], 5, 5, 0x6a4836);
    m.ellipsoid([10, 18, 83 + bob], [14, 14, 19], 0x48ceff);
  } else {
    m.block([0, 0, 82 + bob], [34, 36, 8], coat, 0.52);
    m.block([10, 0, 60 + bob], [15, 29, 12], 0x392937, 0.56);
    m.rod([10, 18, 32 + bob], [14, 18, 65 + bob], 5, 4, 0xe6edf2);
    m.block([10, 18, 42 + bob], [5, 18, 4], 0xe7a244);
  }
  for (const s of [-1, 1]) m.ellipsoid([15, s * 6, 70 + bob], [4, 4, 5], 0x302339);
  return m;
}
function animal(style: Style, direction: number, pose: Pose, frame: number) {
  const kind = style.split('-')[0],
    a = ANATOMY[kind],
    m = new Model(direction);
  const deer = kind === 'deer',
    sheep = kind === 'sheep',
    bear = kind === 'bear' || kind === 'polarBear',
    wolf = kind === 'wolf',
    boar = kind === 'boar',
    hare = kind === 'hare';
  const equine = kind === 'horse' || kind === 'donkey' || kind === 'camel',
    donkey = kind === 'donkey';
  const cat = kind === 'tiger' || kind === 'jaguar',
    moving = pose === 'walk' || pose === 'run',
    running = pose === 'run';
  const phase = (frame / 6) * Math.PI * 2,
    rest = pose === 'rest' ? (frame + 1) / 5 : 0;
  const settle = rest * rest * (3 - 2 * rest),
    closed = rest > 0.6;
  const bob = moving ? Math.cos(phase * 2) * (running ? 2.4 : 0.7) : 0;
  if (kind === 'snake' || kind === 'queen' || kind === 'cobra')
    return serpent(m, kind, phase, settle);
  if (kind === 'wizard' || kind === 'bandit')
    return iceFighter(m, kind === 'wizard', moving ? phase : 0, bob);
  if (kind === 'vulture') return vulture(m, phase, settle);
  const drop = a.leg * 0.83 * settle,
    z = a.leg + a.height / 2 - drop + bob;
  const body: V = [0, 0, z];
  const B = (offset: V, size: V, color = a.fur, bevel = 0.3, pitch = 0) =>
    m.block(add(body, offset), size, color, bevel, pitch);
  // Four jointed limbs. Diagonal walking pairs become a gathered running stride.
  for (const side of [-1, 1])
    for (const front of [-1, 1]) {
      const cycle =
        phase +
        (running ? (front === 1 ? 0 : Math.PI * 0.72) + side * 0.3 : front === side ? 0 : Math.PI);
      const swing = moving ? Math.sin(cycle) * (running ? 10 : 5) * (1 - settle) : 0;
      const lift = moving ? Math.max(0, Math.cos(cycle)) * (running ? 7 : 3.5) : 0;
      const hip: V = [front * a.length * 0.32, side * a.width * 0.35, a.leg + 3 - drop + bob];
      const foot: V = [
        hip[0] + swing + front * 6 * settle,
        side * a.width * (0.35 + 0.09 * settle),
        2 + lift,
      ];
      const knee: V = [
        (hip[0] + foot[0]) / 2 + front * (deer ? -2 : 2) + 5 * settle,
        foot[1],
        (hip[2] + foot[2]) / 2,
      ];
      const thickness = bear ? 9 : deer ? 3.7 : equine ? 4.5 : sheep ? 4.3 : hare ? 2.6 : 5;
      m.bone(hip, knee, thickness + (bear ? 2 : 0), thickness, a.fur);
      m.bone(
        knee,
        foot,
        thickness * 0.78,
        thickness * 0.8,
        deer || sheep || equine ? a.dark : a.fur,
      );
      m.block(
        [foot[0] + 1.5, foot[1], foot[2]],
        [thickness + 2.5, thickness + 1, 3.5],
        deer || sheep || boar || equine ? a.dark : a.fur,
        0.32,
      );
    }
  B([0, 0, 0], [a.length, a.width, a.height]);
  B([-a.length * 0.27, 0, 0.6], [a.length * 0.42, a.width * 0.98, a.height * 0.95], a.fur, 0.55);
  B([a.length * 0.29, 0, 1], [a.length * 0.35, a.width * 0.96, a.height * 1.06], a.fur, 0.45);
  if (kind === 'camel') {
    m.ellipsoid(add(body, [-5, 0, 12]), [27, 21, 26], a.fur);
    B([-5, 0, 24], [13, 10, 5], a.dark);
  }
  if (style === 'donkey-carrier') {
    B([-2, 0, a.height / 2 + 2], [25, a.width + 3, 4], 0x738a65, 0.2);
    for (const side of [-1, 1]) {
      B([-2, side * (a.width / 2 + 5), 0], [23, 11, 19], 0x8e613b, 0.25);
      B([-2, side * (a.width / 2 + 5), 10], [25, 12, 4], 0xb18352, 0.3);
      B([-2, side * (a.width / 2 + 10.7), 2], [3, 1.5, 17], 0x5d4532, 0.1);
      B([-2, side * (a.width / 2 + 11.6), 4], [6, 1.5, 5], 0xd4b36e, 0.1);
    }
  }
  if (!bear && !boar)
    B([3, 0, -a.height * 0.34], [a.length * 0.65, a.width * 0.9, a.height * 0.32], a.pale, 0.4);
  const tailStart: V = [-a.length / 2, 0, z + a.height * 0.2],
    wag = moving ? Math.sin(phase) * 2 : 0;
  if (equine) {
    const middle = add(tailStart, [-4, wag, -8]),
      tip = add(tailStart, [-7, wag * 1.5, -(donkey ? 19 : 27)]);
    m.bone(tailStart, middle, donkey ? 2.5 : 5, donkey ? 2.5 : 5, a.dark);
    m.bone(middle, tip, donkey ? 3 : 6, donkey ? 3 : 6, a.dark);
    B([-5, 0, a.height / 2 + 0.5], [26, donkey ? 3 : 5, 3], a.dark, 0.2);
    if (donkey) B([5, 0, a.height / 2 + 1], [4, a.width, 2], a.dark, 0.2);
  } else if (cat || wolf || kind === 'fennec') {
    const middle: V = [-a.length / 2 - 12, 0, z + (wolf ? -3 : 6) + wag];
    const tip: V = [-a.length / 2 - 22, 0, z + (wolf ? -9 : 13) + wag];
    if (kind === 'fennec') m.rod(tailStart, tip, 8, 8, a.pale);
    m.bone(tailStart, middle, wolf ? 7 : 3.5, wolf ? 7 : 3.5, a.fur);
    m.bone(middle, tip, wolf ? 5 : 3, wolf ? 5 : 3, wolf ? a.pale : a.dark);
  } else
    m.bone(
      tailStart,
      add(tailStart, [-5, 0, boar ? 4 : hare ? 2 : -3]),
      sheep ? 6 : hare ? 4 : 3,
      sheep ? 6 : hare ? 4 : 3,
      sheep || deer || hare ? a.pale : a.fur,
    );
  if (sheep) {
    for (const x of [-12, 0, 12])
      for (const side of [-1, 1]) B([x, side * 8, 8], [14, 14, 12], a.pale, 0.6);
    for (const x of [-10, 4, 14]) B([x, 11, -1], [12, 8, 12], a.fur, 0.5);
  }
  if (boar) for (let i = 0; i < 5; i++) B([-13 + i * 6, 0, 13 + (i % 2)], [5, 8, 6], a.dark, 0.2);
  if (wolf) {
    B([-4, 0, 8], [30, 11, 6], a.dark, 0.5);
    B([17, 0, 5], [16, 23, 24], a.pale, 0.4);
    B([18, 0, 10], [11, 19, 17], a.fur, 0.4);
  }
  if (style === 'polarBear') {
    for (const s of [-1, 1]) B([13, 15 * s, 7], [9, 9, 19], 0xac52ce, 0.45);
    B([14, 0, 17], [9, 11, 18], 0xdf78ff, 0.42);
  }
  if (bear) B([9, 0, 9], [25, 27, 24], a.fur, 0.5);
  const neckRise = equine
    ? 20
    : deer
      ? 18
      : wolf
        ? 8
        : bear
          ? 4
          : sheep
            ? 3
            : hare
              ? 4
              : cat
                ? 6
                : 0;
  const headX = a.length / 2 + (deer ? 8 : bear ? 9 : hare ? 4 : 6) + 3 * settle;
  const headZ = z + neckRise + 6 - settle * (deer ? 7 : 5) + (moving ? Math.sin(phase) * 0.6 : 0);
  if (equine) {
    B([19, 0, 15 - 3 * settle], [14, 13, 31], a.fur, 0.4, 0.32);
    B([12, 0, 22 - 3 * settle], [5, 14, 25], a.dark, 0.25, 0.32);
  }
  if (deer) B([17, 0, 14 - 3 * settle], [12, 12, 29], a.fur, 0.35, 0.26);
  const head: V = [headX, 0, headZ];
  const H = (offset: V, size: V, color = a.fur, bevel = 0.35, pitch = 0) =>
    m.block(add(head, offset), size, color, bevel, pitch);
  const headSize: V = equine
    ? [20, 13, 19]
    : bear
      ? [20, 22, 19]
      : sheep
        ? [16, 13, 17]
        : deer
          ? [17, 11, 13]
          : boar
            ? [20, 18, 19]
            : hare
              ? [12, 10, 11]
              : [17, 16, 17];
  H([0, 0, 0], headSize, sheep || hare ? a.dark : a.fur);
  if (deer) H([-4, 0, -10], [7, 9, 17], a.pale);
  const muzzleX = headSize[0] / 2 + 3,
    longMuzzle = deer || wolf || boar || equine;
  H(
    [muzzleX, 0, -4],
    [longMuzzle ? 13 : hare ? 6 : 10, headSize[1] * 0.76, hare ? 6 : 8],
    equine ? a.fur : sheep ? 0x858270 : a.pale,
    0.4,
  );
  if (!equine)
    H(
      [muzzleX + (longMuzzle ? 6 : hare ? 2 : 4), 0, -3],
      [hare ? 2 : 3, headSize[1] * 0.42, hare ? 3 : 4],
      boar ? 0xb18a75 : 0x394746,
    );
  for (const side of [-1, 1]) {
    if (kind === 'fennec') {
      H([-2, side * 7, 14], [7, 10, 20], a.fur, 0.3, -0.1);
      H([2, side * 7, 14], [1, 6, 15], 0xef9981);
    }
    const earHeight = donkey
      ? 22
      : equine
        ? 11
        : hare
          ? 21
          : deer || wolf
            ? 10
            : bear
              ? 6
              : boar
                ? 8
                : 6;
    m.block(
      add(head, [-3, side * headSize[1] * 0.42, headSize[2] / 2 + 2]),
      [hare ? 3.4 : deer ? 5 : 6, hare ? 3 : deer ? 4 : 5, earHeight],
      sheep || hare ? a.dark : a.fur,
      0.35,
      hare ? -0.28 : deer || wolf ? -0.25 : 0.1,
      hare ? 0.35 : deer || wolf || boar ? 0.5 : 0,
    );
    H(
      [-1, side * (headSize[1] * 0.42 + 1), headSize[2] / 2 + 3],
      [2, 2, earHeight * 0.55],
      bear ? a.dark : 0xd3ad91,
      0.3,
    );
    H([4, side * (headSize[1] / 2 + 0.4), 2], [3.3, 1.2, closed ? 0.9 : 3.3], 0x293d3b, 0.1);
    if (!closed) H([4.7, side * (headSize[1] / 2 + 1.1), 2.8], [1, 0.6, 1], 0xffefb8, 0.1);
    if (boar) H([10, side * 6, -6], [3, 2.6, 8], 0xe5d6b1, 0.3, 0.3);
    if (boar) H([muzzleX + 7.7, side * 2, -3], [0.6, 1.3, 1.3], a.dark, 0.1);
    if (equine) H([muzzleX + 6.4, side * 2.4, -2.5], [1, 1.5, 1.8], a.dark);
  }
  if (equine) {
    H([3, 0, 6], [9, donkey ? 4 : 8, 5], a.dark, 0.3);
    if (!donkey) H([10, 0, 0], [1.5, 4, 12], 0xe8d8ba, 0.2, 0.1);
  }
  if (style === 'sheep-male')
    for (const side of [-1, 1]) {
      H([-5, side * 8, 6], [8, 5, 6], 0xc0a16c, 0.35);
      H([-7, side * 9, 2], [5, 5, 9], 0xab8d5d, 0.4);
      H([-4, side * 9, -1], [6, 5, 4], 0xd3b784, 0.35);
    }
  if (style === 'deer')
    for (const side of [-1, 1]) {
      const start = add(head, [-5, side * 4, 5]);
      m.bone(start, add(start, [-8, side * 3, 23]), 2.8, 2.8, 0x826b48);
      for (let i = 0; i < 3; i++) {
        const joint = add(start, [-2 - i * 2, side * (i + 1), 7 + i * 6]);
        m.bone(joint, add(joint, [5, side * 3, 6]), 2, 2, 0xb09362);
      }
    }
  if (cat)
    for (const side of [-1, 1]) {
      if (kind === 'tiger') {
        for (const x of [-14, -4, 6]) {
          B([x, side * (a.width / 2 + 0.3), 0], [2.8, 1, 14], a.dark, 0.1, -0.14);
          B([x - 1, side * 5, a.height / 2 + 0.2], [3, 9, 1], a.dark, 0.1);
        }
        H([0, side * 8.3, 2], [2, 1, 6], a.dark, 0.1, -0.3);
      } else {
        for (const [x, dz] of [
          [-15, 2],
          [-5, 5],
          [5, 1],
          [13, 5],
          [-8, -5],
          [3, -5],
        ]) {
          B([x, side * (a.width / 2 + 0.3), dz], [4, 1, 4], a.dark, 0.4);
          B([x, side * (a.width / 2 + 0.9), dz], [1.7, 0.5, 1.7], a.fur, 0.1);
        }
        H([0, side * 8.4, 4], [2, 1, 2], a.dark, 0.2);
      }
    }
  return m;
}

export function animalStyle(object: WorldObject): Style {
  const young = (object.age ?? juvenileAge(object.kind)) < juvenileAge(object.kind);
  if (object.kind === 'polarBear' && object.tamedBy) return 'polarBear-free';
  if (object.kind === 'deer' && (young || object.sex === 'female')) return 'deer-female';
  if (object.kind === 'sheep' && !young && object.sex === 'male') return 'sheep-male';
  return object.kind as Style;
}

export function advanceAnimalVisual(
  agent: Pick<WildlifeAgent, 'object' | 'state'>,
  previous: AnimalVisual | undefined,
  dt: number,
): AnimalVisual {
  const { object } = agent,
    sleep = agent.state === 'sleeping';
  const visual = previous ?? {
    x: object.x,
    y: object.y,
    heading: 0,
    phase: 0,
    rest: sleep ? 1 : 0,
    pose: 'idle',
    frame: 0,
  };
  const dx = object.x - visual.x,
    dy = object.y - visual.y,
    distance = Math.hypot(dx, dy);
  const moving = distance > 0.00001 && distance < 2 && dt > 0 && !sleep;
  visual.x = object.x;
  visual.y = object.y;
  visual.rest = Math.max(0, Math.min(1, visual.rest + (sleep ? dt / 0.7 : -dt / 0.55)));
  if (visual.rest < 0.00001) visual.rest = 0;
  if (visual.rest > 0.99999) visual.rest = 1;
  if (moving) visual.heading = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  const running = agent.state === 'fleeing' || agent.state === 'hunting';
  if (moving) visual.phase += (distance / (running ? 1.15 : 0.65)) * Math.PI * 2;
  visual.pose = visual.rest > 0 ? 'rest' : moving ? (running ? 'run' : 'walk') : 'idle';
  visual.frame =
    visual.pose === 'rest'
      ? Math.floor(Math.max(0, visual.rest - 0.00001) * 5)
      : moving
        ? Math.floor((visual.phase / (Math.PI * 2)) * 6) % 6
        : 0;
  return visual;
}

function textureFor(style: Style, visual?: AnimalVisual) {
  const heading = visual?.heading ?? 0;
  return {
    key: `animal-${style}`,
    frame: `${DRAW_DIRECTION[heading]}-${visual?.pose ?? 'idle'}-${visual?.frame ?? 0}`,
    flip: MIRROR[heading],
  };
}

export const animalTexture = (object: WorldObject, visual?: AnimalVisual) =>
  textureFor(animalStyle(object), visual);
export const carrierTexture = (visual?: AnimalVisual) => textureFor('donkey-carrier', visual);
/** Pannier lids projected with the same heading and mirroring as the body. */
export function carrierCargoOffset(index: number, visual?: AnimalVisual) {
  const heading = visual?.heading ?? 0,
    angle = (DRAW_DIRECTION[heading] * Math.PI) / 4,
    a = ANATOMY.donkey;
  const side = (index ? 1 : -1) * (a.width / 2 + 5),
    x = -2 * Math.cos(angle) - side * Math.sin(angle),
    y = -2 * Math.sin(angle) + side * Math.cos(angle);
  const bob = visual?.pose === 'walk' ? Math.cos((visual.frame / 6) * Math.PI * 4) * 0.7 : 0;
  return {
    x: (x - y) * 0.9 * (MIRROR[heading] ? -1 : 1),
    y: (x + y) * 0.45 - a.leg - a.height / 2 - 10 - bob - ANIMAL_GROUND_OFFSET,
  };
}

export function createAnimalTextures(scene: Phaser.Scene, mission?: number) {
  const styles: Style[] =
    mission === 7
      ? ['bandit', 'wizard', 'polarBear', 'polarBear-free']
      : mission === 6
        ? ['boar', 'snake', 'hare']
        : mission === 5
          ? ['wolf', 'hare']
          : mission === 3
            ? ['camel', 'vulture', 'fennec', 'snake']
            : mission === 4
              ? ['jaguar', 'tiger', 'snake', 'cobra', 'queen']
              : STYLES;
  for (const style of styles) {
    const texture = scene.textures.createCanvas(`animal-${style}`, WIDTH * 9, HEIGHT * 10)!;
    const context = texture.context;
    let index = 0;
    for (const direction of DIRECTIONS)
      for (const [pose, count] of POSES)
        for (let frame = 0; frame < count; frame++) {
          const x = (index % 9) * WIDTH,
            y = Math.floor(index / 9) * HEIGHT;
          context.save();
          context.translate(x, y);
          context.beginPath();
          context.rect(0, 0, WIDTH, HEIGHT);
          context.clip();
          context.fillStyle = '#24452b26';
          context.beginPath();
          context.ellipse(WIDTH / 2, GROUND, style === 'bear' ? 36 : 29, 12, 0, 0, Math.PI * 2);
          context.fill();
          const top = animal(style, direction, pose, frame).draw(context);
          context.restore();
          texture.add(`${direction}-${pose}-${frame}`, 0, x, y, WIDTH, HEIGHT)!.customData = {
            silhouetteTop: top,
          };
          index++;
        }
    texture.refresh();
  }
}
