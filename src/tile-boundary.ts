import type { Cell } from './settlers';

/** Tile corners of the union's perimeter, with no edges between neighbours. */
export function tileBoundary(cells: Cell[]) {
  const occupied = new Set(cells.map((c) => `${c.x},${c.y}`));
  const edges: { a: Cell; b: Cell }[] = [];
  for (const { x, y } of cells)
    for (const [dx, dy, ax, ay, bx, by] of [
      [0, -1, -0.5, -0.5, 0.5, -0.5],
      [1, 0, 0.5, -0.5, 0.5, 0.5],
      [0, 1, 0.5, 0.5, -0.5, 0.5],
      [-1, 0, -0.5, 0.5, -0.5, -0.5],
    ])
      if (!occupied.has(`${x + dx},${y + dy}`))
        edges.push({ a: { x: x + ax, y: y + ay }, b: { x: x + bx, y: y + by } });
  return edges;
}
