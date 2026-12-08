import type { Cell } from './settlers';

export const CORRAL_BLOCK_AREA = 4;
export const corralCapacity = (building: { corral?: Cell[] }) =>
  Math.floor((building.corral?.length ?? 0) / CORRAL_BLOCK_AREA);
export function corralCell(x: number, y: number, index: number): Cell {
  let step = 0;
  for (const block of corralSpiral(x, y, 1, Math.floor(index / 4) + 1)) {
    if (step++ === Math.floor(index / 4)) return block[index % 4];
  }
  throw new Error('Invalid corral index');
}
export const corralBlock = (x: number, y: number, index = 0) =>
  Array.from({ length: 4 }, (_, i) => corralCell(x, y, index + i));
// Two fronts of a rectangular spiral around the 3 × 2 barn. Each step is 2 × 2.
export function* corralSpiral(
  x: number,
  y: number,
  direction: 1 | -1,
  rings: number,
): Generator<Cell[]> {
  for (let r = 1; r <= rings; r++) yield* corralRing(x, y, direction, r);
}
export function* corralRing(x: number, y: number, direction: 1 | -1, r: number): Generator<Cell[]> {
  const block = (dx: number, dy: number) =>
    Array.from({ length: 4 }, (_, i) => ({
      x: x + dx + Math.floor(i / 2),
      y: y + direction * dy + (i % 2),
    }));
  const east = 1 + 2 * r,
    left = -1 - 2 * r,
    top = -2 * r,
    bottom = 2 * r;
  for (let dy = top + 2; dy <= bottom; dy += 2) yield block(east, dy);
  for (let dx = east - 2; dx >= left; dx -= 2) yield block(dx, bottom);
  for (let dy = bottom - 2; dy >= top; dy -= 2) yield block(left, dy);
  for (let dx = left + 2; dx <= east; dx += 2) yield block(dx, top);
}
export function corralConnected(block: Cell[], occupied: Set<string>) {
  const x = Math.min(...block.map((c) => c.x)),
    y = Math.min(...block.map((c) => c.y));
  return [
    [
      { x: x - 1, y },
      { x: x - 1, y: y + 1 },
    ],
    [
      { x: x + 2, y },
      { x: x + 2, y: y + 1 },
    ],
    [
      { x, y: y - 1 },
      { x: x + 1, y: y - 1 },
    ],
    [
      { x, y: y + 2 },
      { x: x + 1, y: y + 2 },
    ],
  ].some((side) => side.every((c) => occupied.has(`${c.x},${c.y}`)));
}
export const wateringCells = (building: Cell) => [
  { x: building.x + 3, y: building.y },
  { x: building.x + 3, y: building.y + 1 },
];
export { tileBoundary as corralFenceEdges } from './tile-boundary';
