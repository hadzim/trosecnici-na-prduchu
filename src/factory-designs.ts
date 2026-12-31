import { BuildingMesh as Mesh, type V } from './isometric-building-art';

export type DesignKind = 'smithy' | 'foundry' | 'toolshop';
export type DesignVariant = 'A' | 'B' | 'C';
export const FACTORY_DESIGNS: Record<
  DesignKind,
  {
    name: string;
    code: string;
    variants: Record<DesignVariant, { name: string; description: string }>;
  }
> = {
  smithy: {
    name: 'Kovárna',
    code: 'K',
    variants: {
      A: {
        name: 'Otevřená kovárna',
        description:
          'Dřevěný přístřešek, tašková střecha a otevřená výheň. Kovadlina je přímo na dvoře.',
      },
      B: {
        name: 'Kamenná kovárna',
        description:
          'Nízký kamenný dům s širokým pracovním vchodem, červenou střechou a mohutným komínem.',
      },
      C: {
        name: 'Kovárna s dílnou',
        description:
          'Hrázděný domek s dřevěnou střechou a postranní výhní. Pod přístřeškem visí hotová výzbroj.',
      },
    },
  },
  foundry: {
    name: 'Slévárna',
    code: 'S',
    variants: {
      A: {
        name: 'Vysoká pec',
        description:
          'Otevřený hutní dvůr s vysokou osmibokou pecí, násypkou uhlí a žhavým licím žlabem.',
      },
      B: {
        name: 'Dvojitá tavírna',
        description:
          'Dvě zděné pece s různě vysokými komíny, dřevěným jeřábem a zavěšeným licím kotlem.',
      },
      C: {
        name: 'Hutní hala',
        description:
          'Široká cihlová hala s tmavou střechou, dvěma komíny a otevřeným prostorem pro odlévání.',
      },
    },
  },
  toolshop: {
    name: 'Nářaďovna',
    code: 'N',
    variants: {
      A: {
        name: 'Tesařská dílna',
        description:
          'Útulná srubová dílna s dřevěným šindelem, zásobou řeziva a pracovním stolem před oknem.',
      },
      B: {
        name: 'Hrázděná nářaďovna',
        description:
          'Světlé hrázdění, zelenomodrá dřevěná střecha, velká okna a vývěsní štít s nářadím.',
      },
      C: {
        name: 'Otevřená řemeslná dílna',
        description:
          'Vzdušný přístřešek se třemi pracovišti: výroba nástrojů, navíjení lana a opracování dřeva.',
      },
    },
  },
};
const WOOD = 0xa77b4b,
  LIGHT = 0xd4b283,
  DARK = 0x66503a,
  STONE = 0xb9b49c,
  IRON = 0x53656b;

function ground(m: Mesh) {
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++)
      m.box(x, y, -0.12, 0.99, 0.99, 0.12, (x + y) % 2 ? 0x9ebd71 : 0xa8c47b);
  m.box(0.07, 0.07, 0.015, 2.86, 2.86, 0.12, STONE);
  for (let i = 0; i < 5; i++)
    m.box(0.14 + i * 0.55, 2.73, 0.14, 0.5, 0.18, 0.025, i % 2 ? 0xc7bba0 : 0xa89b80);
}
export function masonry(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color = STONE,
) {
  m.box(x, y, z, w, d, h, color);
  const rows = Math.ceil(h / 0.23),
    columns = Math.ceil(w / 0.36);
  for (let row = 0; row < rows; row++)
    for (let column = -1; column < columns; column++) {
      const a = Math.max(0, ((column + (row % 2) * 0.5) * w) / columns),
        b = Math.min(w, ((column + 1 + (row % 2) * 0.5) * w) / columns - 0.018);
      if (b > a)
        m.box(
          x + a,
          y + d + 0.006,
          z + (row * h) / rows + 0.012,
          b - a,
          0.018,
          h / rows - 0.025,
          [color, 0xb0a993, 0xcac0a6][(row + column + 3) % 3],
        );
    }
  if (d > 0.3) {
    const cols = Math.ceil(d / 0.35);
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < cols; i++)
        m.box(
          x + w + 0.006,
          y + (i * d) / cols + 0.008,
          z + (row * h) / rows + 0.012,
          0.018,
          d / cols - 0.018,
          h / rows - 0.025,
          (row + i) % 3 ? color : 0xcac0a6,
        );
  }
}
function planks(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color = WOOD,
) {
  m.box(x, y, z, w, d, h, DARK);
  const n = Math.ceil(w / 0.2);
  for (let i = 0; i < n; i++)
    m.box(
      x + (i * w) / n + 0.012,
      y + d + 0.008,
      z + 0.01,
      w / n - 0.018,
      0.025,
      h - 0.02,
      i % 3 ? color : LIGHT,
    );
  const sides = Math.ceil(d / 0.2);
  for (let i = 0; i < sides; i++)
    m.box(
      x + w + 0.008,
      y + (i * d) / sides + 0.01,
      z + 0.01,
      0.025,
      d / sides - 0.016,
      h - 0.02,
      i % 3 ? color : 0xb38a5b,
    );
}
function post(m: Mesh, x: number, y: number, z: number, h: number, w = 0.12) {
  m.box(x - 0.015, y - 0.015, z - 0.02, w + 0.03, w + 0.03, 0.15, STONE);
  m.box(x, y, z, w, w, h, DARK);
}
function panel(m: Mesh, points: V[], color: number) {
  m.face(points, color, [0, 1, 0]);
}
function tileSurface(m: Mesh, a: V, b: V, c: V, d: V, color: number, rows = 9, cols = 12) {
  const point = (u: number, v: number, lift = 0): V =>
    a.map(
      (_, i) =>
        a[i] * (1 - u) * (1 - v) +
        b[i] * u * (1 - v) +
        c[i] * u * v +
        d[i] * (1 - u) * v +
        (i === 2 ? lift : 0),
    ) as V;
  m.face([a, b, c, d], color, [0, 0, 1]);
  for (let r = 0; r < rows; r++)
    for (let col = 0; col < cols; col++) {
      const u = col / cols,
        v = r / rows,
        U = (col + 1) / cols - 0.004,
        V = (r + 1) / rows - 0.008;
      m.face(
        [point(u, v, 0.025), point(U, v, 0.025), point(U, V, 0.025), point(u, V, 0.025)],
        [color, color - 0x080805, color + 0x080704][(r + col) % 3],
        [0, 0, 1],
      );
      m.beam(point(u, V, 0.012), point(U, V, 0.012), 0.025, DARK);
    }
}
export function gable(
  m: Mesh,
  x: number,
  y: number,
  w: number,
  d: number,
  eave: number,
  rise: number,
  color: number,
  axis: 'x' | 'y' = 'x',
) {
  const X = x + w,
    Y = y + d;
  if (axis === 'x') {
    const mid = y + d / 2;
    tileSurface(m, [x, y, eave], [X, y, eave], [X, mid, eave + rise], [x, mid, eave + rise], color);
    tileSurface(m, [x, mid, eave + rise], [X, mid, eave + rise], [X, Y, eave], [x, Y, eave], color);
    m.face(
      [
        [X, y, eave],
        [X, Y, eave],
        [X, mid, eave + rise],
      ],
      WOOD,
      [1, 0, 0],
    );
    m.beam([X, y, eave], [X, mid, eave + rise], 0.075, DARK);
    m.beam([X, Y, eave], [X, mid, eave + rise], 0.075, DARK);
    m.beam([x, mid, eave + rise + 0.04], [X, mid, eave + rise + 0.04], 0.075, LIGHT);
  } else {
    const mid = x + w / 2;
    tileSurface(m, [x, y, eave], [mid, y, eave + rise], [mid, Y, eave + rise], [x, Y, eave], color);
    tileSurface(m, [mid, y, eave + rise], [X, y, eave], [X, Y, eave], [mid, Y, eave + rise], color);
    m.face(
      [
        [x, Y, eave],
        [X, Y, eave],
        [mid, Y, eave + rise],
      ],
      WOOD,
      [0, 1, 0],
    );
    m.beam([x, Y, eave], [mid, Y, eave + rise], 0.075, DARK);
    m.beam([X, Y, eave], [mid, Y, eave + rise], 0.075, DARK);
    m.beam([mid, y, eave + rise + 0.035], [mid, Y, eave + rise + 0.035], 0.075, LIGHT);
  }
  m.beam([x, Y, eave], [X, Y, eave], 0.1, LIGHT);
  m.beam([X, y, eave], [X, Y, eave], 0.09, DARK);
}
function leanRoof(
  m: Mesh,
  x: number,
  y: number,
  w: number,
  d: number,
  back: number,
  front: number,
  color: number,
) {
  tileSurface(
    m,
    [x, y, back],
    [x + w, y, back],
    [x + w, y + d, front],
    [x, y + d, front],
    color,
    10,
    14,
  );
  m.beam([x, y + d, front], [x + w, y + d, front], 0.12, LIGHT);
  for (const X of [x, x + w]) m.beam([X, y, back], [X, y + d, front], 0.09, DARK);
}
function chimney(m: Mesh, x: number, y: number, z: number, w = 0.42, h = 1.5, brick = false) {
  const color = brick ? 0xa56f51 : 0xa9a48d;
  masonry(m, x, y, z, w, w, h, color);
  m.box(x - 0.06, y - 0.06, z + h, w + 0.12, w + 0.12, 0.13, brick ? 0xc58b60 : 0xc7c0a5);
  m.box(x + 0.055, y + 0.055, z + h + 0.132, w - 0.11, w - 0.11, 0.012, 0x353c39);
}
export function windowY(m: Mesh, x: number, y: number, z: number, w = 0.5, h = 0.55) {
  m.box(x - 0.04, y, z - 0.04, w + 0.08, 0.07, h + 0.08, LIGHT);
  m.box(x, y + 0.075, z, w, 0.012, h, 0x416361);
  m.box(x + 0.035, y + 0.09, z + 0.035, w - 0.07, 0.014, h - 0.07, 0x92b5aa);
  m.box(x + w / 2 - 0.022, y + 0.11, z, 0.044, 0.035, h, DARK);
  m.box(x, y + 0.11, z + h / 2 - 0.022, w, 0.035, 0.044, DARK);
  m.box(x - 0.07, y - 0.02, z - 0.09, w + 0.14, 0.22, 0.07, WOOD);
}
export function windowX(m: Mesh, x: number, y: number, z: number, w = 0.5, h = 0.55) {
  m.box(x, y - 0.04, z - 0.04, 0.07, w + 0.08, h + 0.08, LIGHT);
  m.box(x + 0.08, y, z, 0.012, w, h, 0x416361);
  m.box(x + 0.1, y + 0.03, z + 0.03, 0.014, w - 0.06, h - 0.06, 0x92b5aa);
  m.box(x + 0.12, y + w / 2 - 0.02, z, 0.03, 0.04, h, DARK);
  m.box(x + 0.12, y, z + h / 2 - 0.02, 0.03, w, 0.04, DARK);
}
function doors(m: Mesh, x: number, y: number, z: number, w = 1, h = 1.25, open = false) {
  m.box(x - 0.07, y, z - 0.03, w + 0.14, 0.12, h + 0.12, DARK);
  m.box(x, y + 0.125, z, w, 0.012, h, 0x343b32);
  if (open) {
    planks(m, x - 0.18, y + 0.14, z, 0.19, 0.28, h, WOOD);
    planks(m, x + w - 0.02, y + 0.14, z, 0.19, 0.28, h, WOOD);
    return;
  }
  const n = 8;
  for (let i = 0; i < n; i++)
    m.box(x + (i * w) / n + 0.008, y + 0.145, z, w / n - 0.014, 0.025, h, i % 2 ? WOOD : 0xb38b58);
  for (const u of [0, 0.5]) {
    m.beam(
      [x + w * (u + 0.04), y + 0.19, z + 0.08],
      [x + w * (u + 0.46), y + 0.19, z + h - 0.08],
      0.045,
      LIGHT,
    );
    m.box(x + w * (u + 0.46), y + 0.2, z + 0.55, 0.04, 0.025, 0.08, 0xd7b85b);
  }
}
function cylinder(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  color: number,
  sides = 10,
) {
  const ring = (Z: number) =>
    Array.from({ length: sides }, (_, i): V => [
      x + Math.cos((i * Math.PI * 2) / sides) * r,
      y + Math.sin((i * Math.PI * 2) / sides) * r,
      Z,
    ]);
  const A = ring(z),
    B = ring(z + h);
  m.face(B, color, [0, 0, 1]);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides,
      a = ((i + 0.5) * Math.PI * 2) / sides;
    m.face([A[i], A[j], B[j], B[i]], i % 2 ? color : color - 0x090806, [
      Math.cos(a),
      Math.sin(a),
      0,
    ]);
  }
}
function barrel(m: Mesh, x: number, y: number, z: number) {
  cylinder(m, x, y, z, 0.21, 0.46, WOOD);
  for (const Z of [z + 0.08, z + 0.34]) cylinder(m, x, y, Z, 0.218, 0.045, 0x59645b);
  cylinder(m, x, y, z + 0.462, 0.18, 0.02, LIGHT);
  m.box(x - 0.15, y - 0.01, z + 0.485, 0.3, 0.02, 0.008, DARK);
}
function bin(m: Mesh, x: number, y: number, w: number, d: number, kind: 'coal' | 'ore' | 'wood') {
  const z = 0.16;
  planks(m, x, y, z, w, d, 0.18, 0x8b6943);
  m.box(x, y + d - 0.045, z, 0.05, 0.05, 0.29, LIGHT);
  m.box(x + w - 0.05, y + d - 0.045, z, 0.05, 0.05, 0.29, LIGHT);
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 2; b++) {
      const h = 0.14 + ((a + b) % 2) * 0.08,
        c = kind === 'coal' ? 0x39464a : kind === 'ore' ? 0xa47751 : 0xc09a61;
      m.box(
        x + 0.06 + (a * (w - 0.12)) / 3,
        y + 0.05 + (b * (d - 0.1)) / 2,
        z + 0.19,
        (w - 0.16) / 3,
        (d - 0.13) / 2,
        h,
        c,
      );
    }
}
function bars(m: Mesh, x: number, y: number, z: number) {
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 3 - row; col++)
      m.box(
        x + col * 0.15 + row * 0.07,
        y,
        z + row * 0.1,
        0.13,
        0.43,
        0.09,
        row ? 0x9db0b4 : 0x788d94,
      );
}
function coil(m: Mesh, x: number, y: number, z: number, r = 0.2) {
  for (const radius of [r, r * 0.68])
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        b = ((i + 1) * Math.PI) / 8;
      m.beam(
        [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius],
        [x + Math.cos(b) * radius, y, z + Math.sin(b) * radius],
        0.04,
        0xc4a36a,
      );
    }
  m.beam([x + r * 0.5, y, z - r * 0.6], [x + r * 0.9, y, z - r * 1.3], 0.035, 0xb28c56);
}
function bench(m: Mesh, x: number, y: number, w = 1, d = 0.45, z = 0.16) {
  for (const X of [x + 0.05, x + w - 0.12])
    for (const Y of [y + 0.03, y + d - 0.1]) m.box(X, Y, z, 0.075, 0.075, 0.52, DARK);
  m.beam([x + 0.09, y + d - 0.08, z + 0.13], [x + w - 0.08, y + d - 0.08, z + 0.48], 0.06, WOOD);
  m.box(x, y, z + 0.53, w, d, 0.1, LIGHT);
  m.box(x + w - 0.16, y + d - 0.025, z + 0.48, 0.18, 0.12, 0.19, IRON);
}
function tool(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  kind: 'axe' | 'hammer' | 'pickaxe',
  scale = 1,
) {
  m.beam([x, y, z], [x + 0.09 * scale, y, z + 0.5 * scale], 0.045 * scale, WOOD);
  if (kind === 'axe')
    panel(
      m,
      [
        [x + 0.06 * scale, y + 0.025, z + 0.42 * scale],
        [x + 0.09 * scale, y + 0.025, z + 0.56 * scale],
        [x + 0.3 * scale, y + 0.025, z + 0.48 * scale],
        [x + 0.22 * scale, y + 0.025, z + 0.33 * scale],
      ],
      0xb5c6cb,
    );
  else if (kind === 'hammer')
    m.box(
      x - 0.04 * scale,
      y - 0.055 * scale,
      z + 0.43 * scale,
      0.29 * scale,
      0.12 * scale,
      0.12 * scale,
      0x8da1aa,
    );
  else {
    m.beam(
      [x - 0.12 * scale, y, z + 0.43 * scale],
      [x + 0.08 * scale, y, z + 0.52 * scale],
      0.06 * scale,
      0x8da1aa,
    );
    m.beam(
      [x + 0.08 * scale, y, z + 0.52 * scale],
      [x + 0.3 * scale, y, z + 0.43 * scale],
      0.06 * scale,
      0xb5c6cb,
    );
  }
}
function anvil(m: Mesh, x: number, y: number, z = 0.16) {
  cylinder(m, x + 0.27, y + 0.23, z, 0.23, 0.43, 0x84613c, 8);
  m.box(x + 0.04, y + 0.07, z + 0.43, 0.47, 0.3, 0.09, IRON);
  m.box(x + 0.17, y + 0.12, z + 0.52, 0.23, 0.2, 0.17, 0x40525b);
  m.box(x + 0.02, y + 0.05, z + 0.69, 0.55, 0.34, 0.11, 0x8fa0a4);
  m.face(
    [
      [x + 0.57, y + 0.05, z + 0.8],
      [x + 0.89, y + 0.19, z + 0.75],
      [x + 0.57, y + 0.39, z + 0.8],
    ],
    0xaab8b8,
    [0, 0, 1],
  );
  m.face(
    [
      [x + 0.57, y + 0.39, z + 0.8],
      [x + 0.89, y + 0.19, z + 0.75],
      [x + 0.57, y + 0.39, z + 0.69],
    ],
    IRON,
    [0, 1, 0],
  );
  m.beam([x - 0.06, y + 0.02, z + 0.17], [x - 0.06, y + 0.02, z + 0.55], 0.045, WOOD);
  m.box(x - 0.14, y - 0.03, z + 0.5, 0.2, 0.11, 0.11, IRON);
}
function flame(m: Mesh, x: number, y: number, z: number, w = 0.45, h = 0.48) {
  panel(
    m,
    [
      [x - w / 2, y, z],
      [x - w * 0.37, y, z + h * 0.5],
      [x - w * 0.08, y, z + h],
      [x + w * 0.05, y, z + h * 0.55],
      [x + w * 0.3, y, z + h * 0.78],
      [x + w * 0.5, y, z],
    ],
    0xe88739,
  );
  panel(
    m,
    [
      [x - w * 0.25, y + 0.012, z],
      [x - w * 0.1, y + 0.012, z + h * 0.62],
      [x + w * 0.06, y + 0.012, z + h * 0.38],
      [x + w * 0.18, y + 0.012, z + h * 0.55],
      [x + w * 0.29, y + 0.012, z],
    ],
    0xffd77b,
  );
}
function hearth(m: Mesh, x: number, y: number, w = 0.9, d = 0.7) {
  masonry(m, x, y, 0.16, w, d, 0.38, 0x998e77);
  m.box(x + 0.08, y + 0.06, 0.55, w - 0.16, d - 0.12, 0.04, 0x343c37);
  for (let i = 0; i < 4; i++)
    m.box(
      x + 0.14 + (i * (w - 0.28)) / 4,
      y + d * 0.45,
      0.59,
      0.12,
      0.17,
      0.08,
      i % 2 ? 0x6a4836 : 0xb35e30,
    );
  flame(m, x + w * 0.52, y + d * 0.6, 0.64, w * 0.65, 0.47);
}
function forgeRack(m: Mesh, x: number, y: number) {
  m.box(x, y, 0.2, 0.08, 0.08, 1.08, DARK);
  m.box(x + 0.72, y, 0.2, 0.08, 0.08, 1.08, DARK);
  m.box(x, y, 1.16, 0.8, 0.09, 0.08, LIGHT);
  for (const u of [0.16, 0.5]) {
    panel(
      m,
      [
        [x + u, y + 0.1, 0.82],
        [x + u + 0.17, y + 0.1, 1],
        [x + u + 0.34, y + 0.1, 0.82],
        [x + u + 0.29, y + 0.1, 0.56],
        [x + u + 0.16, y + 0.1, 0.39],
        [x + u + 0.03, y + 0.1, 0.56],
      ],
      0x557c95,
    );
    m.beam([x + u + 0.16, y + 0.115, 0.43], [x + u + 0.16, y + 0.115, 0.91], 0.025, 0xd7b76e);
  }
}
function crucible(m: Mesh, x: number, y: number, z = 0.16, r = 0.28, hot = true) {
  cylinder(m, x, y, z, r * 0.84, 0.47, 0x4c5b5c, 12);
  cylinder(m, x, y, z + 0.44, r, 0.08, 0x6a7774, 12);
  cylinder(m, x, y, z + 0.523, r * 0.78, 0.008, hot ? 0xe98e35 : 0x353f3f, 12);
  if (hot) cylinder(m, x - 0.025, y - 0.01, z + 0.532, r * 0.48, 0.006, 0xffd77b, 12);
  for (const u of [-1, 1]) m.box(x + u * r - 0.05, y - 0.04, z + 0.24, 0.1, 0.08, 0.22, 0x85908a);
}
function sign(m: Mesh, x: number, y: number, z: number) {
  m.beam([x, y - 0.35, z + 0.33], [x, y + 0.12, z + 0.33], 0.07, DARK);
  m.beam([x, y + 0.07, z + 0.3], [x, y + 0.07, z + 0.12], 0.02, IRON);
  m.box(x - 0.37, y, z - 0.28, 0.75, 0.07, 0.45, 0xc5a06b);
  m.box(x - 0.39, y + 0.08, z - 0.31, 0.79, 0.02, 0.045, DARK);
  tool(m, x - 0.17, y + 0.09, z - 0.27, 'axe', 0.65);
  tool(m, x + 0.08, y + 0.09, z - 0.25, 'hammer', 0.6);
}

function smithyA(m: Mesh) {
  masonry(m, 0.18, 0.15, 0.15, 2.52, 0.14, 1.48);
  planks(m, 0.13, 0.16, 0.17, 0.11, 1.52, 1.42);
  for (const x of [0.15, 2.6]) for (const y of [0.15, 1.9]) post(m, x, y, 0.15, 1.9);
  for (const x of [0.15, 2.6]) m.beam([x, 1.92, 1.62], [x, 1.56, 2], 0.085, LIGHT);
  hearth(m, 1.75, 0.65, 0.82, 0.82);
  chimney(m, 2.02, 0.52, 0.52, 0.43, 2.75, true);
  gable(m, 0.02, 0.02, 2.85, 2.13, 2.12, 0.55, 0xad6c48);
  anvil(m, 1.13, 2.1);
  bench(m, 0.2, 1.9, 0.65, 0.4);
  tool(m, 0.24, 2.32, 0.81, 'hammer', 0.75);
  barrel(m, 2.62, 2.6, 0.16);
  forgeRack(m, 0.22, 0.37);
}
function smithyB(m: Mesh) {
  masonry(m, 0.18, 0.15, 0.15, 2.58, 2.5, 1.55, 0xa9aa98);
  doors(m, 0.88, 2.67, 0.17, 1.14, 1.26, true);
  windowX(m, 2.8, 0.73, 1.02, 0.5, 0.48);
  gable(m, 0.03, 0.01, 2.88, 2.83, 1.91, 0.73, 0xa65d43, 'y');
  chimney(m, 0.42, 0.53, 1.5, 0.51, 1.95);
  m.box(0.88, 2.81, 0.2, 1.14, 0.014, 0.9, 0x383e35);
  flame(m, 1.72, 2.83, 0.24, 0.31, 0.54);
  anvil(m, 1.02, 2.54);
  barrel(m, 0.43, 2.53, 0.16);
  tool(m, 2.43, 2.7, 0.3, 'hammer');
  m.box(2.16, 2.61, 0.17, 0.4, 0.32, 0.5, DARK);
  panel(
    m,
    [
      [2.2, 2.96, 0.28],
      [2.5, 2.96, 0.37],
      [2.5, 2.96, 0.59],
      [2.2, 2.96, 0.54],
    ],
    0xa78354,
  );
}
function smithyC(m: Mesh) {
  const plaster = 0xe4d6b2;
  m.box(0.18, 0.15, 0.16, 2.5, 0.12, 1.68, plaster);
  m.box(0.18, 0.15, 0.16, 0.12, 1.45, 1.68, plaster);
  m.box(0.18, 1.48, 0.16, 2.5, 0.12, 1.68, plaster);
  // Unlit interior visible through the opening, well behind the thick jambs.
  m.box(0.3, 0.27, 0.17, 0.015, 1.2, 1.5, 0x443d32);
  m.box(0.31, 0.27, 0.17, 2.24, 1.2, 0.015, 0x61513b);
  m.box(2.56, 0.27, 0.16, 0.12, 1.21, 0.81, plaster);
  m.box(2.56, 0.27, 1.54, 0.12, 1.21, 0.3, plaster);
  m.box(2.56, 0.27, 0.97, 0.12, 0.3, 0.57, plaster);
  m.box(2.56, 1.12, 0.97, 0.12, 0.36, 0.57, plaster);
  for (const z of [0.92, 1.54]) m.box(2.55, 0.52, z, 0.17, 0.65, 0.05, LIGHT);
  for (const y of [0.52, 1.12]) m.box(2.55, y, 0.97, 0.17, 0.05, 0.57, LIGHT);
  for (const x of [0.18, 1.4, 2.57]) post(m, x, 1.55, 0.16, 1.68);
  m.box(0.17, 1.6, 0.25, 2.52, 0.08, 0.13, DARK);
  m.box(0.17, 1.6, 1.62, 2.52, 0.08, 0.1, DARK);
  m.beam([0.32, 1.7, 0.4], [1.31, 1.7, 1.58], 0.065, WOOD);
  gable(m, 0.04, 0.02, 2.83, 1.77, 1.97, 0.64, 0x9d7950, 'y');
  for (const x of [0.16, 2.65]) post(m, x, 2.85, 0.16, 1.52);
  leanRoof(m, 0.03, 1.62, 2.83, 1.43, 1.88, 1.57, 0xb0925f);
  hearth(m, 2.02, 1.9, 0.65, 0.65);
  chimney(m, 2.09, 1.73, 0.63, 0.4, 2.25, true);
  anvil(m, 1.07, 2.2);
  forgeRack(m, 0.25, 1.91);
}
function foundryA(m: Mesh) {
  masonry(m, 0.52, 0.43, 0.15, 1.68, 1.45, 0.38, 0x958d76);
  for (let z = 0; z < 8; z++)
    cylinder(
      m,
      1.36,
      1.18,
      0.53 + z * 0.27,
      0.61 - (z > 4 ? (z - 4) * 0.045 : 0),
      0.255,
      z % 2 ? 0xa59c82 : 0xb2a58a,
      8,
    );
  for (const Z of [0.79, 1.61, 2.39])
    cylinder(m, 1.36, 1.18, Z, 0.625 - (Z > 2 ? 0.1 : 0), 0.075, 0x59615a, 8);
  cylinder(m, 1.36, 1.18, 2.69, 0.44, 0.55, 0x9c937d, 8);
  cylinder(m, 1.36, 1.18, 3.24, 0.49, 0.11, 0xc2b698, 8);
  cylinder(m, 1.36, 1.18, 3.355, 0.35, 0.01, 0x333e39, 8);
  m.box(1.02, 1.8, 0.3, 0.7, 0.035, 0.66, 0x3c3b32);
  flame(m, 1.37, 1.85, 0.31, 0.5, 0.61);
  m.box(1.12, 1.86, 0.16, 0.5, 0.87, 0.17, 0x847b64);
  m.box(1.2, 1.87, 0.335, 0.34, 0.79, 0.016, 0xe49b42);
  m.box(1.28, 1.91, 0.355, 0.12, 0.73, 0.01, 0xffd475);
  crucible(m, 1.39, 2.62, 0.17, 0.28);
  bin(m, 0.16, 2.02, 0.68, 0.67, 'coal');
  bin(m, 2.19, 1.89, 0.64, 0.65, 'ore');
  bars(m, 2.14, 2.52, 0.16);
  post(m, 0.2, 0.44, 0.16, 2.1, 0.1);
  m.beam([0.25, 0.5, 2.2], [1.0, 0.76, 2.45], 0.08, DARK);
}
function foundryB(m: Mesh) {
  for (const [x, h] of [
    [0.28, 2.75],
    [1.67, 3.35],
  ]) {
    masonry(m, x, 0.34, 0.16, 1.02, 1.17, 1.12, 0xa0795d);
    m.box(x + 0.23, 1.535, 0.21, 0.56, 0.03, 0.68, 0x3a3930);
    flame(m, x + 0.51, 1.58, 0.22, 0.4, 0.54);
    masonry(m, x + 0.12, 0.48, 1.28, 0.78, 0.87, 0.35, 0x9b8064);
    chimney(m, x + 0.26, 0.58, 1.62, 0.45, h - 1.62, true);
  }
  for (const x of [0.2, 2.71]) post(m, x, 2.23, 0.16, 1.88, 0.13);
  m.beam([0.22, 2.28, 2.05], [2.84, 2.28, 2.05], 0.15, DARK);
  m.beam([0.22, 2.28, 1.56], [0.74, 2.28, 2.04], 0.08, LIGHT);
  m.beam([2.84, 2.28, 1.56], [2.32, 2.28, 2.04], 0.08, LIGHT);
  cylinder(m, 1.6, 2.28, 2.11, 0.22, 0.07, IRON, 10);
  m.beam([1.62, 2.28, 2], [1.62, 2.28, 0.93], 0.035, IRON);
  crucible(m, 1.62, 2.28, 0.47, 0.32);
  bin(m, 0.22, 2.54, 0.75, 0.35, 'coal');
  bars(m, 2.2, 2.57, 0.16);
  m.box(1.13, 2.77, 0.16, 0.82, 0.19, 0.07, 0x626e68);
  m.box(1.22, 2.79, 0.235, 0.62, 0.14, 0.013, 0xeaab4e);
}
function foundryC(m: Mesh) {
  masonry(m, 0.16, 0.12, 0.16, 2.62, 1.35, 1.53, 0xa98668);
  masonry(m, 0.14, 1.4, 0.16, 0.16, 1.16, 0.91, 0x9a8b71);
  masonry(m, 2.64, 1.4, 0.16, 0.16, 1.16, 0.91, 0x9a8b71);
  gable(m, 0.03, 0.02, 2.91, 1.67, 1.91, 0.46, 0x666d66);
  chimney(m, 0.42, 0.31, 1.65, 0.43, 1.63, true);
  chimney(m, 2.04, 0.31, 1.65, 0.43, 1.96, true);
  for (const x of [0.2, 1.43, 2.67]) post(m, x, 2.65, 0.16, 1.42, 0.12);
  leanRoof(m, 0.05, 1.54, 2.88, 1.21, 1.87, 1.52, 0x727769);
  crucible(m, 0.83, 2.02, 0.16, 0.36);
  crucible(m, 1.85, 2.02, 0.16, 0.36);
  bars(m, 2.14, 2.65, 0.16);
  bin(m, 0.2, 2.66, 0.53, 0.27, 'coal');
  m.box(1.1, 2.7, 0.16, 0.84, 0.19, 0.08, 0x737e74);
  m.box(1.18, 2.73, 0.245, 0.66, 0.12, 0.01, 0xf5c466);
}
function toolshopA(m: Mesh) {
  planks(m, 0.18, 0.14, 0.16, 2.53, 2.16, 1.57, 0xa78253);
  for (const z of [0.19, 1.48]) {
    m.box(0.16, 2.33, z, 2.58, 0.1, 0.1, DARK);
    m.box(2.73, 0.15, z, 0.08, 2.2, 0.1, DARK);
  }
  doors(m, 0.96, 2.35, 0.17, 1.06, 1.23);
  windowY(m, 0.3, 2.35, 1, 0.43, 0.47);
  windowX(m, 2.78, 0.65, 0.84, 0.67, 0.67);
  gable(m, 0.02, 0.01, 2.9, 2.51, 1.91, 0.68, 0x9b7a50, 'y');
  bench(m, 1.83, 2.53, 0.85, 0.39);
  tool(m, 2, 2.94, 0.8, 'axe', 0.68);
  tool(m, 2.25, 2.94, 0.8, 'hammer', 0.65);
  coil(m, 0.54, 2.64, 0.55, 0.21);
  bin(m, 0.18, 0.3, 0.39, 1.14, 'wood');
  barrel(m, 0.37, 2.72, 0.16);
  sign(m, 1.5, 2.57, 2.2);
}
function toolshopB(m: Mesh) {
  m.box(0.18, 0.17, 0.16, 2.53, 2.42, 1.78, 0xe6daba);
  for (const x of [0.18, 0.87, 2.09, 2.59]) post(m, x, 2.54, 0.16, 1.79, 0.1);
  for (const z of [0.24, 1.1, 1.8]) m.box(0.16, 2.65, z, 2.58, 0.06, 0.085, DARK);
  m.beam([0.29, 2.72, 0.39], [0.8, 2.72, 1.04], 0.06, WOOD);
  m.beam([2.2, 2.72, 0.39], [2.58, 2.72, 1.05], 0.06, WOOD);
  doors(m, 1.01, 2.66, 0.18, 0.91, 1.33);
  windowY(m, 0.35, 2.68, 1.19, 0.4, 0.43);
  windowY(m, 2.19, 2.68, 1.19, 0.36, 0.43);
  windowX(m, 2.76, 0.7, 0.87, 0.66, 0.7);
  gable(m, 0.01, 0.01, 2.94, 2.84, 2.05, 0.81, 0x497e7a, 'x');
  sign(m, 1.47, 2.91, 2.04);
  bench(m, 2.14, 2.69, 0.55, 0.29);
  tool(m, 2.23, 2.99, 0.8, 'pickaxe', 0.58);
  coil(m, 0.61, 2.91, 0.55, 0.22);
}
function toolshopC(m: Mesh) {
  planks(m, 0.16, 0.14, 0.16, 2.58, 0.13, 1.78);
  planks(m, 0.15, 0.2, 0.16, 0.1, 2.36, 0.71);
  for (const x of [0.17, 1.43, 2.67])
    for (const y of [0.2, 2.65]) post(m, x, y, 0.16, y < 1 ? 2.16 : 1.55);
  for (const x of [0.18, 2.68]) m.beam([x, 2.68, 1.3], [x, 2.25, 1.89], 0.085, LIGHT);
  leanRoof(m, 0.02, 0.01, 2.94, 2.9, 2.47, 1.91, 0xaf8f57);
  bench(m, 0.29, 1.36, 0.85, 0.53);
  bench(m, 1.76, 1.32, 0.8, 0.53);
  for (const [x, kind] of [
    [0.46, 'axe'],
    [0.86, 'hammer'],
    [1.82, 'pickaxe'],
    [2.26, 'axe'],
  ] as const)
    tool(m, x, 0.31, 0.72, kind, 0.9);
  coil(m, 0.68, 1.94, 1.06, 0.29);
  coil(m, 0.68, 1.96, 1.06, 0.21);
  m.beam([0.68, 1.91, 0.71], [0.68, 1.91, 1.4], 0.045, DARK);
  m.box(0.43, 1.44, 0.79, 0.5, 0.02, 0.16, LIGHT);
  m.box(1.91, 1.49, 0.8, 0.39, 0.2, 0.055, 0xb4c5c6);
  tool(m, 2.04, 1.91, 0.82, 'hammer', 0.75);
  bin(m, 0.2, 2.47, 0.72, 0.36, 'wood');
  barrel(m, 2.57, 2.63, 0.16);
  sign(m, 1.48, 2.82, 1.72);
}
const builders: Record<DesignKind, Record<DesignVariant, (m: Mesh) => void>> = {
  smithy: { A: smithyA, B: smithyB, C: smithyC },
  foundry: { A: foundryA, B: foundryB, C: foundryC },
  toolshop: { A: toolshopA, B: toolshopB, C: toolshopC },
};
export function charcoalKilnMesh() {
  const m = new Mesh();
  ground(m);
  for (const [radius, height, z, color] of [
    [0.98, 0.21, 0.16, 0xa39a83],
    [0.9, 0.47, 0.37, 0x7d6853],
    [0.72, 0.32, 0.84, 0x8e765d],
    [0.49, 0.25, 1.16, 0x9d8165],
    [0.33, 0.24, 1.41, 0x6a594b],
  ])
    cylinder(m, 1.02, 1.18, z, radius, height, color, 12);
  m.box(0.75, 1.84, 0.18, 0.55, 0.32, 0.47, 0x594337);
  m.box(0.82, 2.155, 0.21, 0.4, 0.027, 0.34, 0x352c26);
  m.box(0.89, 2.187, 0.22, 0.24, 0.012, 0.075, 0xd86939);
  bin(m, 2.02, 0.42, 0.72, 1.02, 'wood');
  bin(m, 2.06, 1.78, 0.68, 0.64, 'coal');
  return m;
}

export function expeditionMesh(kind: 'tailor' | 'herbalist' | 'mine' | 'armory') {
  const m = new Mesh();
  ground(m);
  if (kind === 'mine') {
    for (let i = 0; i < 4; i++) {
      const inset = i * 0.26;
      m.box(
        0.1 + inset,
        0.08 + inset,
        0.14 + i * 0.52,
        2.8 - inset * 2,
        2.2 - inset * 2,
        0.55,
        [0x777777, 0x93938b, 0x888781, 0xa9a498][i],
      );
    }
    for (const x of [0.3, 2.18]) m.box(x, 1.4, 0.15, 0.55, 1, 0.81, 0x747778);
    m.box(0.99, 1.71, 0.14, 1.03, 0.61, 1.1, 0x28252c);
    for (const x of [0.85, 2]) m.box(x, 2.3, 0.14, 0.16, 0.17, 1.22, WOOD);
    m.box(0.72, 2.3, 1.28, 1.59, 0.22, 0.21, LIGHT);
    for (let i = 0; i < 4; i++) m.box(0.97, 2.34 + i * 0.18, 0.14, 1, 0.1, 0.07, DARK);
    for (const x of [1.18, 1.8]) m.box(x, 2.3, 0.21, 0.065, 0.69, 0.07, IRON);
    for (const x of [0.84, 2.01]) m.box(x, 2.51, 0.85, 0.16, 0.13, 0.24, 0xffca56);
  } else if (kind === 'tailor') {
    masonry(m, 0.34, 0.21, 0.14, 2.32, 1.9, 1.48, 0xffd49d);
    gable(m, 0.17, 0.08, 2.66, 2.21, 1.59, 0.88, 0x904478, 'x');
    doors(m, 0.63, 2.12, 0.14, 0.76, 1.18);
    windowX(m, 2.67, 0.88, 0.68);
    windowY(m, 1.71, 2.12, 0.64, 0.65, 0.6);
    // Cloth awning and bolts of fabric outside the tailor's shop.
    for (let i = 0; i < 8; i++) {
      const colour = i % 2 ? 0xffefb5 : 0xb84c63;
      m.box(0.31 + i * 0.3, 2.12, 1.36, 0.3, 0.65, 0.09, colour);
      m.box(0.31 + i * 0.3, 2.69, 1.21, 0.3, 0.08, 0.19, colour);
    }
    for (const x of [0.36, 2.54]) m.box(x, 2.57, 0.14, 0.09, 0.09, 1.2, DARK);
    m.box(1.46, 2.39, 0.14, 0.95, 0.48, 0.26, WOOD);
    for (let i = 0; i < 4; i++)
      m.box(
        1.48 + i * 0.23,
        2.44,
        0.4,
        0.2,
        0.25,
        0.34 + i * 0.09,
        [0x298f97, 0xe68c47, 0x884275, 0x50afa2][i],
      );
  } else if (kind === 'armory') {
    masonry(m, 0.22, 0.22, 0.14, 2.56, 2, 1.66, 0x899897);
    m.box(0.18, 0.18, 1.8, 2.64, 2.08, 0.12, IRON);
    for (const y of [0.2, 1.98])
      for (let i = 0; i < 5; i++) m.box(0.2 + i * 0.57, y, 1.92, 0.31, 0.26, 0.33, 0xabb7b0);
    for (const x of [0.2, 2.48])
      for (let i = 0; i < 2; i++) m.box(x, 0.83 + i * 0.6, 1.92, 0.3, 0.3, 0.33, 0xabb7b0);
    doors(m, 1.04, 2.23, 0.14, 0.92, 1.2);
    for (const x of [0.49, 2.16]) {
      m.box(x, 2.28, 0.72, 0.36, 0.06, 0.99, 0xad4935);
      m.box(x + 0.15, 2.36, 0.87, 0.06, 0.05, 0.67, 0xffda73);
      m.box(x + 0.04, 2.36, 1.28, 0.28, 0.05, 0.06, 0xffda73);
    }
    for (const y of [0.7, 1.4]) m.box(2.8, y, 0.78, 0.04, 0.16, 0.67, 0x233541);
  } else {
    masonry(m, 0.43, 0.32, 0.14, 2.13, 1.76, 1.46, 0xf2dfa8);
    gable(m, 0.28, 0.16, 2.46, 2.12, 1.57, 0.79, 0x41865b, 'y');
    doors(m, 1.14, 2.08, 0.14, 0.72, 1.04);
    windowX(m, 2.57, 0.8, 0.68);
    for (const x of [0.58, 1.98]) windowY(m, x, 2.1, 0.68, 0.44, 0.49);
    m.box(1.43, 2.31, 1.36, 0.15, 0.04, 0.55, 0xdafb96);
    m.box(1.24, 2.32, 1.56, 0.54, 0.04, 0.14, 0xdafb96);
    for (const x of [0.19, 2.19]) {
      m.box(x, 2.34, 0.14, 0.66, 0.37, 0.24, WOOD);
      for (let i = 0; i < 4; i++) {
        m.box(x + 0.15 * i, 2.36, 0.38, 0.16, 0.26, 0.2 + (i % 2) * 0.1, 0x529441);
        m.box(
          x + 0.15 * i,
          2.46,
          0.57 + (i % 2) * 0.1,
          0.12,
          0.1,
          0.09,
          i % 2 ? 0xf66b64 : 0xffe98a,
        );
      }
    }
  }
  return m;
}
export function schoolMesh(academy: boolean) {
  const m = new Mesh();
  ground(m);
  const width = academy ? 2.55 : 2.05;
  const depth = academy ? 2.1 : 1.63;
  const eaves = academy ? 2.05 : 1.5;
  const x = (3 - width) / 2;
  const wallColor = academy ? 0xd9d3ba : 0xe7d4a0;
  masonry(m, x, 0.38, 0.14, width, depth, eaves - 0.14, wallColor);
  const front = 0.38 + depth;
  doors(m, 1.17, front, 0.15, 0.66, 0.92);
  windowY(m, x + 0.17, front, 0.58, 0.41, 0.47);
  windowY(m, 1.93, front, 0.58, 0.41, 0.47);
  windowX(m, x + width, 0.72, 0.58, 0.52, 0.47);
  leanRoof(
    m,
    x - 0.09,
    0.25,
    width + 0.18,
    depth + 0.27,
    eaves + 0.54,
    eaves,
    academy ? 0x3e6682 : 0x587e70,
  );
  m.box(1.0, front + 0.1, 0.14, 1, 0.25, 0.1, 0xa59a84);
  if (academy) {
    windowY(m, 1.23, front, 1.42, 0.53, 0.4);
    m.box(2.4, 0.68, eaves + 0.23, 0.24, 0.24, 0.54, 0xa89b80);
    m.box(2.34, 0.62, eaves + 0.75, 0.36, 0.36, 0.11, 0xe0bb62);
  } else {
    m.box(1.24, front + 0.085, 1.17, 0.52, 0.045, 0.21, 0x8f6846);
    m.box(1.34, front + 0.13, 1.22, 0.32, 0.015, 0.11, 0xf0dda8);
  }
  return m;
}
export function factoryDesignMesh(kind: DesignKind, variant: DesignVariant) {
  const m = new Mesh();
  ground(m);
  builders[kind][variant](m);
  return m;
}

/** Preview uses exactly the depth-buffered meshes available to the game. */
export function drawFactoryDesign(
  canvas: HTMLCanvasElement,
  kind: DesignKind,
  variant: DesignVariant,
) {
  const width = 400,
    height = 350,
    resolution = 2,
    m = factoryDesignMesh(kind, variant),
    ys = m.faces.flatMap((f) => f.points.map(([x, y, z]) => (x + y) * 20 - z * 48));
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  const context = canvas.getContext('2d')!;
  m.bake(context, {
    width,
    height,
    resolution,
    originX: width / 2,
    originY: height / 2 - (Math.min(...ys) + Math.max(...ys)) / 2,
  });
  return m.faces.length;
}
