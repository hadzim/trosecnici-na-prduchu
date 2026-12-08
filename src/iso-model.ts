export type V = [number, number, number];
interface Face {
  points: V[];
  color: string;
  depth: number;
}
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normal = (v: V): V => {
  const length = Math.hypot(...v);
  return v.map((x) => x / length) as V;
};

function shade(color: number, light: number) {
  const channel = (shift: number) => Math.round(Math.min(255, ((color >> shift) & 255) * light));
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

// Bevelled solids, lit and projected with the same axes as the island.
// Bake shared atlases once instead of rebuilding meshes on every actor/tick.
export class IsoModel {
  readonly faces: Face[] = [];
  private cosine: number;
  private sine: number;
  constructor(direction: number) {
    this.cosine = Math.cos((direction * Math.PI) / 4);
    this.sine = Math.sin((direction * Math.PI) / 4);
  }
  private rotate([x, y, z]: V): V {
    return [x * this.cosine - y * this.sine, x * this.sine + y * this.cosine, z];
  }
  private face(points: V[], color: number) {
    const rotated = points.map((p) => this.rotate(p));
    const n = normal(cross(sub(rotated[1], rotated[0]), sub(rotated[2], rotated[0])));
    if (dot(n, [1, 1, 1]) <= 0.001) return;
    this.faces.push({
      points: rotated,
      color: shade(color, 0.8 + dot(n, [-0.35, 0.55, 0.9]) * 0.3),
      depth: rotated.reduce((sum, p) => sum + p[0] + p[1] + p[2], 0) / points.length,
    });
  }
  block(center: V, size: V, color: number, bevel = 0.17, pitch = 0, taper = 0) {
    const [w, d, h] = size.map((n) => n / 2),
      b = Math.min(w, d, h) * bevel;
    const ring = (z: number, inset: number) => {
      const x = w - inset,
        y = d - inset,
        cut = Math.min(b, x * 0.4, y * 0.4);
      return [
        [-x + cut, -y],
        [x - cut, -y],
        [x, -y + cut],
        [x, y - cut],
        [x - cut, y],
        [-x + cut, y],
        [-x, y - cut],
        [-x, -y + cut],
      ].map(([px, py]) => {
        const c = Math.cos(pitch),
          s = Math.sin(pitch);
        return add(center, [px * c + z * s, py, z * c - px * s]);
      });
    };
    const tip = Math.min(w, d) * taper;
    const rings = [ring(-h, b), ring(-h + b, 0), ring(h - b, tip), ring(h, b + tip)];
    this.face([...rings[0]].reverse(), color);
    this.face(rings[3], color);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        this.face([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]], color);
      }
  }
  bone(a: V, b: V, width: number, depth: number, color: number) {
    const delta = sub(b, a),
      center = add(a, delta.map((n) => n / 2) as V);
    this.block(
      center,
      [width, depth, Math.hypot(...delta)],
      color,
      0.3,
      Math.atan2(delta[0], delta[2]),
    );
  }
  ellipsoid(center: V, size: V, color: number, segments = 12, rings = 6) {
    const point = (row: number, col: number): V => {
      const latitude = -Math.PI / 2 + (row * Math.PI) / rings,
        longitude = (col * Math.PI * 2) / segments;
      return add(center, [
        (Math.cos(latitude) * Math.cos(longitude) * size[0]) / 2,
        (Math.cos(latitude) * Math.sin(longitude) * size[1]) / 2,
        (Math.sin(latitude) * size[2]) / 2,
      ]);
    };
    for (let row = 0; row < rings; row++)
      for (let col = 0; col < segments; col++) {
        const a = point(row, col),
          b = point(row, col + 1),
          c = point(row + 1, col + 1),
          d = point(row + 1, col);
        this.face(row === 0 ? [a, c, d] : row === rings - 1 ? [a, b, c] : [a, b, c, d], color);
      }
  }
  project([x, y, z]: V): { x: number; y: number } {
    const rotated = this.rotate([x, y, z]);
    return { x: (rotated[0] - rotated[1]) * 0.9, y: (rotated[0] + rotated[1]) * 0.45 - rotated[2] };
  }
  panel(points: V[], color: number, depthBias = 0) {
    const before = this.faces.length;
    this.face(points, color);
    if (this.faces.length > before) this.faces[this.faces.length - 1].depth += depthBias;
  }
  rod(a: V, b: V, width: number, depth: number, color: number) {
    const length = Math.hypot(...sub(b, a));
    if (length < 0.00001) return;
    const axis = normal(sub(b, a)),
      u = normal(cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0])),
      v = cross(axis, u);
    const bevel = Math.min(width, depth, length) * 0.18;
    const rings = [0, bevel, length - bevel, length].map((distance, index) =>
      Array.from({ length: 10 }, (_, i) => {
        const angle = (i * Math.PI) / 5,
          radius = index === 0 || index === 3 ? 0.7 : 1;
        return add(
          a,
          axis.map(
            (n, j) =>
              n * distance +
              ((u[j] * Math.cos(angle) * width) / 2) * radius +
              ((v[j] * Math.sin(angle) * depth) / 2) * radius,
          ) as V,
        );
      }),
    );
    this.face([...rings[0]].reverse(), color);
    this.face(rings[3], color);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 10; i++)
        this.face(
          [rings[r][i], rings[r][(i + 1) % 10], rings[r + 1][(i + 1) % 10], rings[r + 1][i]],
          color,
        );
  }
  draw(context: CanvasRenderingContext2D, layout = { width: 144, ground: 123 }) {
    const WIDTH = layout.width,
      GROUND = layout.ground;
    this.faces.sort((a, b) => a.depth - b.depth);
    let top = GROUND;
    for (const face of this.faces) {
      context.beginPath();
      face.points.forEach(([x, y, z], i) => {
        const px = WIDTH / 2 + (x - y) * 0.9,
          py = GROUND + (x + y) * 0.45 - z;
        top = Math.min(top, py);
        if (i) context.lineTo(px, py);
        else context.moveTo(px, py);
      });
      context.closePath();
      context.fillStyle = face.color;
      context.fill();
      context.lineWidth = 0.45;
      context.strokeStyle = face.color;
      context.stroke();
    }
    return top;
  }
}
