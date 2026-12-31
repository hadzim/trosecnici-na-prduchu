import type Phaser from 'phaser';
import { IsoModel, add, type V } from './iso-model';
import { TOOL_KINDS, type Settler } from './settlers';

const WIDTH = 128,
  HEIGHT = 144,
  GROUND = 123;
export const PERSON_GROUND_OFFSET = HEIGHT - GROUND;
const DIRECTIONS = [0, 1, 3, 4, 5],
  DRAW_DIRECTION = [0, 1, 0, 3, 4, 5, 4, 3],
  MIRROR = [false, false, true, false, false, false, true, true];
const STEPS = 8;
export interface PersonVisual {
  x: number;
  y: number;
  heading: number;
  phase: number;
  moving: boolean;
  frame: number;
}
interface FrameData {
  hands: { x: number; y: number }[];
  silhouetteTop: number;
}

export function personPieces(person: Settler) {
  return person.inventory
    .flatMap((item) => Array.from({ length: item.quantity }, () => item.kind))
    .filter((kind) => person.appearance !== 'ninja' || kind !== 'sword')
    .slice(0, 2)
    .sort(
      (a, b) =>
        Number((TOOL_KINDS as readonly string[]).includes(a)) -
        Number((TOOL_KINDS as readonly string[]).includes(b)),
    );
}
function profile(person: Settler) {
  const armor = person.equipment?.some((i) => i.kind === 'armor' && i.quantity > 0) ?? false;
  const quiver = person.equipment?.some((i) => i.kind === 'quiver' && i.quantity > 0) ?? false;
  const swords =
    person.appearance === 'ninja'
      ? Math.min(
          2,
          [...person.inventory, ...(person.equipment ?? [])]
            .filter((i) => i.kind === 'sword')
            .reduce((n, i) => n + i.quantity, 0),
        )
      : 0;
  const held = personPieces(person).length,
    hands = held === 2 ? 3 : held === 1 ? 2 : 0;
  return {
    armor,
    quiver,
    swords,
    hands,
    key: `person-${person.appearance}-${person.color.toString(16)}-${Number(armor)}-${Number(quiver)}-${swords}-${hands}`,
  };
}
export function personTexture(person: Settler) {
  return profile(person).key;
}
export function advancePersonVisual(
  person: Settler,
  previous: PersonVisual | undefined,
  dt: number,
): PersonVisual {
  const visual = previous ?? {
    x: person.x,
    y: person.y,
    heading: 0,
    phase: 0,
    moving: false,
    frame: 0,
  };
  const dx = person.x - visual.x,
    dy = person.y - visual.y,
    distance = Math.hypot(dx, dy);
  visual.x = person.x;
  visual.y = person.y;
  visual.moving =
    dt > 0 &&
    distance > 0.00001 &&
    distance < 2 &&
    !person.sheltered &&
    !person.tower &&
    person.health > 0;
  if (visual.moving) {
    visual.heading = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
    visual.phase += (distance / 0.7) * Math.PI * 2;
  }
  visual.frame = visual.moving ? Math.floor((visual.phase / (Math.PI * 2)) * STEPS) % STEPS : 0;
  return visual;
}
export function humanTexture(person: Settler, visual?: PersonVisual) {
  const heading = visual?.heading ?? 0;
  return {
    key: personTexture(person),
    frame: `${DRAW_DIRECTION[heading]}-${visual?.moving ? 'walk' : 'idle'}-${visual?.frame ?? 0}`,
    flip: MIRROR[heading],
  };
}
export function personHandOffsets(frame: Phaser.Textures.Frame) {
  return (frame.customData as FrameData).hands;
}

function model(person: Settler, direction: number, phase: number, moving: boolean) {
  const m = new IsoModel(direction),
    { armor, quiver, swords, hands } = profile(person),
    color = person.color;
  const ninja = person.appearance === 'ninja',
    shorts = person.appearance === 'brown-shorts',
    unicorn = person.appearance === 'unicorn-mask',
    featherHeadband = person.appearance === 'feather-headband';
  const dress = ['blue-dress', 'red-dress', 'pink-dress'].includes(person.appearance),
    longDress = dress && person.appearance !== 'red-dress';
  const longHair = shorts || longDress,
    brownHair = shorts || person.appearance === 'red-dress';
  const bobHair = person.appearance === 'red-dress';
  const hair = featherHeadband ? 0x3c2c2a : brownHair ? 0x805436 : 0xe9c579,
    hairLight = featherHeadband ? 0x685049 : brownHair ? 0xa4764b : 0xffe1a0;
  const skin = 0xf5cc48,
    skinLight = 0xffdb64,
    pants = ninja ? 0x343b40 : shorts ? 0x537a92 : 0x425f74;
  const bob = moving ? Math.abs(Math.sin(phase * 2)) * 1.2 : 0,
    lean = moving ? Math.sin(phase) * 0.7 : 0;
  const B = (at: V, size: V, tint = color, bevel = 0.4, pitch = 0, taper = 0) =>
    m.block(add(at, [lean, 0, bob]), size, tint, bevel, pitch, taper);
  const E = (at: V, size: V, tint: number) => m.ellipsoid(add(at, [lean, 0, bob]), size, tint);

  for (const side of [-1, 1]) {
    const stride = moving ? Math.sin(phase + (side < 0 ? Math.PI : 0)) * 9 : 0;
    const lift = moving ? Math.max(0, Math.cos(phase + (side < 0 ? Math.PI : 0))) * 4.5 : 0;
    const hip: V = [lean, side * 6.5, 30 + bob],
      knee: V = [stride * 0.45 + 2, side * 6.5, 17 + lift * 0.5],
      ankle: V = [stride, side * 6.5, 5 + lift];
    m.rod(hip, knee, 8.5, 9, armor ? 0x9caeb7 : pants);
    m.rod(knee, ankle, 7, 8, armor ? 0xaebfc6 : shorts || dress ? skin : pants);
    m.ellipsoid(knee, [8, 9, 8], armor ? 0xbdccd0 : shorts || dress ? skin : pants);
    m.block(
      add(ankle, [2, 0, -1]),
      [14, 10, 7],
      armor ? 0x849daa : ninja ? 0x303a42 : 0x624b38,
      0.55,
    );
  }
  if (ninja)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        start: V = [-10, side * 10, 34 + bob],
        end: V = [-10, -side * 10, 77 + bob];
      m.rod(start, end, 4, 4, 0x35434b);
      if (i < swords) {
        m.rod(end, add(end, [0, -side * 5, 10]), 3, 3, 0xd4ad4b);
        m.ellipsoid(add(end, [0, -side * 5, 11]), [5, 5, 5], 0xe8c86b);
      }
    }
  if (longHair) {
    B([-9, 0, 63], [12, 26, 38], hair, 0.65);
    for (const side of [-1, 1]) E([-7, side * 10, 64], [11, 7, 36], hair);
  }
  if (dress) {
    const hem = longDress ? 22 : 31,
      height = longDress ? 38 : 24,
      sway = moving ? Math.sin(phase) * 0.035 : 0;
    B([0, 0, hem], [26, 37, height], color, 0.4, sway, 0.36);
    for (const side of [-1, 1]) B([11, side * 9, hem], [1.5, 2, height * 0.65], color, 0.4, sway);
  }
  B([0, 0, 46], [20, 28, 28], armor ? 0xaabdc7 : color, 0.55);
  B([0, 0, 33], [21, 29, 5], ninja ? 0x35403e : armor ? color : pants, 0.45);
  if (quiver) {
    m.rod([-12, -8, 31], [-12, 14, 62], 14, 15, 0x84472e);
    m.rod([-12, 12, 59], [-12, 15, 64], 16, 16, 0xe5ac4e);
    for (const s of [-1, 0, 1]) {
      m.rod([-12 + 4 * s, 14, 63], [-12 + 6 * s, 24 + s * 2, 76], 2, 2, 0xae7544);
      B([-12 + 6 * s, 24 + s * 2, 77], [3, 5, 8], 0xd65343);
    }
  }
  if (armor) {
    B([10.3, 0, 48], [5, 23, 21], 0xd4dfe0, 0.55);
    B([13, 0, 47], [1.5, 8, 13], color, 0.3);
    for (const side of [-1, 1]) E([12, side * 8, 51], [2, 2, 2], 0xe5cc83);
  }
  if (ninja) {
    for (const side of [-1, 1]) B([10.5, side * 7.5, 46], [1.6, 8, 9], 0xc7b68e, 0.2);
    m.panel(
      [
        [11, -12, 35 + bob],
        [11, -8, 33 + bob],
        [11, 12, 56 + bob],
        [11, 8, 58 + bob],
      ],
      0x62503e,
    );
    B([11, 0, 34], [2, 6, 4], 0xd6b85d, 0.2);
  }
  if (featherHeadband && !armor) {
    B([0, 0, 30], [21, 28, 8], color, 0.35);
    B([0, 0, 34], [22, 29, 4], 0x754a39);
    for (const y of [-10, -5, 0, 5, 10]) {
      B([10.5, y, 26], [3, 2.5, 7], 0xe6b77c);
      B([-10.5, y, 26], [3, 2.5, 7], 0xe6b77c);
    }
    B([10.4, 0, 53], [2, 15, 4], 0x488b86);
  }
  const handPoints: V[] = [];
  for (const side of [-1, 1]) {
    const loaded = !!(hands & (side < 0 ? 1 : 2)),
      swing = moving && !loaded ? -Math.sin(phase + (side < 0 ? Math.PI : 0)) : 0;
    const shoulder: V = [lean, side * 18, 53 + bob],
      elbow: V = [loaded ? 9 : swing * 4, side * 18, 43 + bob];
    const hand: V = [loaded ? 6 : swing * 8, side * 18, (loaded ? 36.8 : 32) + bob];
    m.rod(shoulder, elbow, 9, 10, armor ? 0xaec1ca : color);
    m.ellipsoid(shoulder, [12, 12, 12], armor ? 0xcbd6d9 : color);
    m.rod(elbow, hand, 6.5, 7, armor ? 0x9cb3bf : ninja ? 0xe8dec1 : skin);
    m.ellipsoid(hand, [8, 8, 9], armor ? 0xb5c6cf : skinLight);
    handPoints.push(hand);
  }
  E([0, 0, 61], [11, 12, 12], skin);
  if (unicorn) {
    const mask = 0xfff6e8,
      pink = 0xeea6c1,
      mane = 0xb18bcf;
    E([-2, 0, 76], [23, 26, 29], 0x78523f);
    E([-9, 0, 70], [13, 24, 28], 0x78523f);
    E([9, 0, 77], [16, 26, 25], mask);
    E([17, 0, 69], [18, 19, 13], mask);
    E([24, 0, 68], [7, 17, 10], pink);
    for (const side of [-1, 1]) {
      B([-5, side * 12.5, 76], [15, 2, 3], 0xd7bedf);
      B([7, side * 9, 89], [8, 8, 15], mask, 0.35, 0.2, 0.6);
      B([10.5, side * 9, 90], [2, 4, 8], pink, 0.2, 0.2);
      E([15, side * 6.5, 78], [5, 4.5, 5], 0x3c2b49);
      E([17, side * 6.5, 79], [1.5, 1.5, 1.5], mask);
      E([26.5, side * 4, 70], [2.4, 2.4, 2], 0xa9608b);
    }
    E([5, -4, 88], [16, 12, 8], mane);
    E([8, 2, 88], [11, 9, 7], pink);
    B([14, 0, 96], [8, 8, 21], 0xefbf50, 0.12, 0.27, 0.87);
  } else if (armor) {
    E([0, 0, 76], [27, 29, 30], 0xb8cbd1);
    B([12, 0, 76], [3, 20, 5], 0x293d48, 0.4);
    B([13, 0, 69], [3, 14, 7], 0xa9bfc8, 0.4);
    B([13.5, 0, 70], [1, 1.5, 7], 0xe0e7e5, 0.1);
    for (const side of [-1, 1]) B([13, side * 4, 68], [1.3, 1, 2], 0x456372, 0.2);
    E([-2, 0, 96], [13, 5, 18], color);
  } else if (ninja) {
    E([0, 0, 75], [26, 28, 30], 0xeaf0e9);
    B([12, 0, 75], [2.5, 19, 10], skin, 0.35);
    // Printed eyes sit on the hood opening, above its large shaded face.
    for (const side of [-1, 1]) {
      const y = side * 4.5,
        z = 76 + bob;
      m.panel(
        [
          [13.6 + lean, y - 1.2, z - 1.5],
          [13.6 + lean, y + 1.2, z - 1.5],
          [13.6 + lean, y + 1.2, z + 1.5],
          [13.6 + lean, y - 1.2, z + 1.5],
        ],
        0x24352f,
        8,
      );
    }
    B([12, 0, 81], [3, 22, 4], 0xf8faf3, 0.4);
    E([1, 0, 65], [27, 30, 11], 0xd6e0d9);
    E([3, 0, 68], [25, 28, 8], 0xf5f6ea);
  } else {
    E([0, 0, 75], person.appearance === 'blond-shirt' ? [24, 25, 28] : [22, 24, 26], skinLight);
    E([-1, 0, 83], [25, 26, 13], hair);
    if (!longHair) E([-8, 0, 76], [10, 25, 20], hair);
    for (const side of [-1, 1]) {
      if (bobHair) {
        // Jaw-length side panels cover the ears while leaving the face open.
        B([-2, side * 11.5, 73], [20, 8, 24], hair, 0.65);
        E([2, side * 15.5, 75], [1.5, 1.5, 17], hairLight);
        E([-3, side * 15.5, 74], [1.2, 1.5, 15], hairLight);
      } else E([0, side * 12, 74], [5, 4, 8], skin);
      B([11, side * 4.5, 76], [1.5, 2.5, 3], 0x2c3c36, 0.3);
      if (longHair) {
        E([-1, side * 12, 63], [8, 6, 34], hair);
        E([0, side * 13, 66], [3, 2, 25], hairLight);
      }
    }
    E([11, 0, 73], [4, 4, 5], skin);
    B([11.8, 0, 69], [1.3, 5, 1.2], 0x9e7447, 0.2);
    E([7, -2, 83], [9, 17, 8], hairLight);
    if (featherHeadband) {
      const band = 0x397e78,
        bead = 0xffdc9d;
      for (const side of [-1, 1]) {
        B([0, side * 12.5, 81], [23, 3, 4], band);
        for (const z of [65, 69, 73]) {
          E([1, side * 11.5, z], [7, 6, 8], hair);
          E([3, side * 13, z + 1], [4, 3, 3], hairLight);
        }
        B([1, side * 11.5, 63], [6.8, 6, 3], band);
      }
      B([11.5, 0, 81], [3, 22, 5], band);
      B([-11.5, 0, 81], [3, 22, 4], band);
      for (const y of [-7, 0, 7]) E([13, y, 81], [2.4, 3.4, 3.4], bead);
      B([-9, 10, 95], [6, 4.5, 23], 0xffe4b7, 0.45, -0.37, 0.55);
      B([-12, 10, 103], [5.4, 4.2, 8], 0x9f5139, 0.35, -0.37, 0.53);
    }
  }
  return {
    m,
    hands: handPoints.map((point) => {
      const p = m.project(point);
      return { x: p.x, y: p.y - PERSON_GROUND_OFFSET };
    }),
  };
}

export function drawPortrait(
  canvas: HTMLCanvasElement,
  person: Settler,
  direction = 1,
  phase?: number,
) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  model(person, direction, phase ?? 0, phase !== undefined).m.draw(canvas.getContext('2d')!, {
    width: WIDTH,
    ground: GROUND,
  });
}

/** Bake the rounded model once per outfit/load, then only switch atlas frames. */
export function createPersonTextures(scene: Phaser.Scene, person: Settler) {
  const key = personTexture(person);
  if (scene.textures.exists(key)) return;
  const count = DIRECTIONS.length * (STEPS + 1),
    columns = 8;
  const texture = scene.textures.createCanvas(
    key,
    WIDTH * columns,
    HEIGHT * Math.ceil(count / columns),
  )!;
  const context = texture.context;
  let index = 0;
  for (const direction of DIRECTIONS)
    for (let step = -1; step < STEPS; step++) {
      const x = (index % columns) * WIDTH,
        y = Math.floor(index / columns) * HEIGHT,
        moving = step >= 0;
      context.save();
      context.translate(x, y);
      context.beginPath();
      context.rect(0, 0, WIDTH, HEIGHT);
      context.clip();
      context.fillStyle = '#173b2933';
      context.beginPath();
      context.ellipse(WIDTH / 2, GROUND, 23, 8, 0, 0, Math.PI * 2);
      context.fill();
      const pose = model(person, direction, moving ? (step / STEPS) * Math.PI * 2 : 0, moving),
        top = pose.m.draw(context, { width: WIDTH, ground: GROUND });
      context.restore();
      texture.add(
        `${direction}-${moving ? 'walk' : 'idle'}-${Math.max(0, step)}`,
        0,
        x,
        y,
        WIDTH,
        HEIGHT,
      )!.customData = { hands: pose.hands, silhouetteTop: top };
      index++;
    }
  texture.refresh();
}
