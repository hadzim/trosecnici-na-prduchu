import { gable, masonry, windowX, windowY, type DesignVariant } from './factory-designs';
import { BuildingMesh } from './isometric-building-art';

export const HOUSE_DESIGNS = {
  A: {
    name: 'Chalupa s došky',
    description: 'Medová došková střecha, dřevěné stěny a lavice pod oknem.',
  },
  B: {
    name: 'Modrý domek',
    description: 'Světlé hrázdění, modrozelené šindele a hnědé dveře podle původní dětské stavby.',
  },
  C: {
    name: 'Kamenný domek',
    description: 'Nízké kamenné zdi, červené tašky, komín a lucerna u dveří.',
  },
} as const;

function door(mesh: BuildingMesh, x: number, y: number, color: number) {
  mesh.box(x - 0.045, y, 0.16, 0.58, 0.09, 1.09, 0x59402c);
  for (let board = 0; board < 4; board++)
    mesh.box(
      x + board * 0.123,
      y + 0.095,
      0.18,
      0.116,
      0.03,
      0.99,
      board % 2 ? color : color + 0x090704,
    );
  mesh.beam([x + 0.04, y + 0.13, 0.37], [x + 0.44, y + 0.13, 0.83], 0.038, 0x6a4830);
  mesh.box(x + 0.37, y + 0.13, 0.64, 0.07, 0.055, 0.065, 0xe9bd58);
  mesh.box(x - 0.06, y + 0.03, 0.03, 0.62, 0.24, 0.11, 0xb5ab88);
}

function thatch(mesh: BuildingMesh) {
  const left = 0.04,
    right = 1.96,
    front = 1.86,
    back = 0.04;
  const middle = (left + right) / 2,
    eave = 1.36,
    ridge = 2.17;
  mesh.face(
    [
      [left, front, eave],
      [right, front, eave],
      [middle, front, ridge],
    ],
    0xa97749,
    [0, 1, 0],
  );
  for (const [outside, normal] of [
    [left, -1],
    [right, 1],
  ] as const) {
    for (let band = 0; band < 5; band++) {
      const start = band / 5,
        end = (band + 1) / 5;
      const lip = outside + (middle - outside) * start;
      const top = outside + (middle - outside) * end;
      const low = eave + (ridge - eave) * start,
        high = eave + (ridge - eave) * end;
      mesh.face(
        [
          [lip, back, low],
          [top, back, high],
          [top, front, high],
          [lip, front, low],
        ],
        [0xce9b51, 0xd7ac61, 0xe3b96b][band % 3],
        [normal * 0.65, 0, 0.76],
      );
      mesh.beam([lip, back, low], [lip, front, low], 0.055, 0xbd8d4c);
      for (let i = 0; i < 13; i++) {
        const y = back + ((front - back) * (i + 0.5)) / 13;
        mesh.beam(
          [lip, y, low + 0.012],
          [top, y + 0.012, high + 0.012],
          0.014,
          i % 3 === 0 ? 0xf1c777 : 0xd5a45b,
        );
      }
    }
  }
  mesh.beam([middle, back, ridge], [middle, front, ridge], 0.1, 0xe6b965);
}

export function houseDesignMesh(variant: DesignVariant, previewGround = true) {
  const mesh = new BuildingMesh();
  if (previewGround) {
    for (let x = 0; x < 2; x++)
      for (let y = 0; y < 2; y++)
        mesh.box(x, y, -0.13, 0.99, 0.99, 0.13, (x + y) % 2 ? 0x8db160 : 0x97ba68);
  }
  mesh.box(0.13, 0.12, 0, 1.74, 1.58, 0.16, 0xaaa18b);

  if (variant === 'A') {
    for (let row = 0; row < 6; row++)
      mesh.box(0.2, 0.17, 0.16 + row * 0.2, 1.6, 1.38, 0.196, row % 2 ? 0xb07c4a : 0xbc8b55);
    for (const x of [0.2, 1.72]) mesh.box(x, 1.51, 0.16, 0.08, 0.1, 1.2, 0x6f4a32);
    door(mesh, 0.42, 1.54, 0x9e673d);
    windowY(mesh, 1.16, 1.545, 0.78, 0.41, 0.33);
    windowX(mesh, 1.81, 0.62, 0.68, 0.43, 0.41);
    mesh.box(1.13, 1.73, 0.31, 0.55, 0.18, 0.055, 0xc0915c);
    for (const x of [1.18, 1.56]) mesh.box(x, 1.77, 0.01, 0.07, 0.085, 0.3, 0x715036);
    thatch(mesh);
  } else if (variant === 'B') {
    mesh.box(0.2, 0.17, 0.16, 1.6, 1.4, 1.36, 0xece7cc);
    for (const x of [0.19, 0.82, 1.73]) mesh.box(x, 1.55, 0.16, 0.073, 0.075, 1.36, 0x8f704f);
    mesh.box(0.18, 1.56, 1.42, 1.65, 0.09, 0.1, 0xb29567);
    mesh.box(1.79, 0.18, 0.43, 0.075, 1.42, 0.085, 0x997d57);
    door(mesh, 0.29, 1.61, 0x725037);
    windowY(mesh, 1.0, 1.58, 0.68, 0.56, 0.47);
    windowX(mesh, 1.83, 0.64, 0.72, 0.45, 0.43);
    mesh.box(1.05, 1.71, 0.56, 0.46, 0.14, 0.13, 0xad6d45);
    for (const x of [1.1, 1.24, 1.38]) {
      mesh.box(x, 1.75, 0.69, 0.075, 0.07, 0.13, 0x60843e);
      mesh.box(x, 1.75, 0.8, 0.073, 0.06, 0.045, 0xe5b44e);
    }
    gable(mesh, 0.035, 0.04, 1.93, 1.75, 1.52, 0.54, 0x397d81, 'y');
  } else {
    masonry(mesh, 0.2, 0.17, 0.16, 1.59, 1.39, 1.17, 0xa9a48c);
    door(mesh, 0.71, 1.59, 0x865b3c);
    windowX(mesh, 1.83, 0.76, 0.62, 0.45, 0.39);
    gable(mesh, 0.035, 0.04, 1.93, 1.75, 1.33, 0.66, 0xa3533f);
    masonry(mesh, 1.37, 0.41, 1.6, 0.3, 0.3, 0.49, 0x887d66);
    mesh.box(1.32, 0.36, 2.09, 0.4, 0.4, 0.1, 0xb4a58c);
    mesh.box(1.44, 0.48, 2.191, 0.16, 0.16, 0.012, 0x514b3c);
    mesh.box(0.44, 1.59, 1.04, 0.11, 0.18, 0.037, 0x5d4935);
    mesh.box(0.44, 1.69, 0.78, 0.11, 0.08, 0.23, 0x765034);
    mesh.box(0.45, 1.77, 0.82, 0.09, 0.018, 0.13, 0xf5c256);
  }
  return mesh;
}
