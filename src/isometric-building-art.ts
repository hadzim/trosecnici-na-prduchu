export type V = [number, number, number];
interface Face {
  points: V[];
  color: number[];
}
const add = (a: V, b: V) => a.map((v, i) => v + b[i]) as V;
export const sub = (a: V, b: V) => a.map((v, i) => v - b[i]) as V;
const dot = (a: V, b: V) => a.reduce((s, v, i) => s + v * b[i], 0);
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (v: V): V => {
  const length = Math.hypot(...v);
  return v.map((n) => n / length) as V;
};

/** Fixed isometric projection matching the island. Meshes are baked only once
 * per construction stage; a depth buffer keeps beams behind the roof. */
export class BuildingMesh {
  faces: Face[] = [];

  below(height: number) {
    const mesh = new BuildingMesh();
    for (const face of this.faces) {
      const points: V[] = [];
      for (let i = 0; i < face.points.length; i++) {
        const a = face.points[i];
        const b = face.points[(i + 1) % face.points.length];
        const inside = a[2] <= height;
        if (inside) points.push(a);
        if (inside !== b[2] <= height) {
          const ratio = (height - a[2]) / (b[2] - a[2]);
          points.push(a.map((value, j) => value + (b[j] - value) * ratio) as V);
        }
      }
      if (points.length >= 3) mesh.faces.push({ points, color: face.color });
    }
    return mesh;
  }
  face(points: V[], color: number | string, normal?: V) {
    const n = normal ?? unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    if (dot(n, [1, 1, 5 / 6]) <= 0.001) return;
    if (typeof color === 'string') color = parseInt(color.slice(1), 16);
    const light = 0.82 + dot(n, [-0.28, 0.45, 0.95]) * 0.27;
    this.faces.push({
      points,
      color: [16, 8, 0].map((shift) => Math.round(Math.min(255, ((color >> shift) & 255) * light))),
    });
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, color: number | string) {
    const X = x + w,
      Y = y + d,
      Z = z + h;
    this.face(
      [
        [x, y, Z],
        [X, y, Z],
        [X, Y, Z],
        [x, Y, Z],
      ],
      color,
      [0, 0, 1],
    );
    this.face(
      [
        [X, y, z],
        [X, Y, z],
        [X, Y, Z],
        [X, y, Z],
      ],
      color,
      [1, 0, 0],
    );
    this.face(
      [
        [X, Y, z],
        [x, Y, z],
        [x, Y, Z],
        [X, Y, Z],
      ],
      color,
      [0, 1, 0],
    );
  }
  beam(a: V, b: V, width: number, color: number | string) {
    const axis = unit(sub(b, a)),
      u = unit(cross(axis, Math.abs(axis[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])).map(
        (v) => (v * width) / 2,
      ) as V,
      v = cross(axis, u);
    const ring = (p: V) => [
      add(add(p, u), v),
      add(sub(p, u), v),
      sub(sub(p, u), v),
      sub(add(p, u), v),
    ];
    const A = ring(a),
      B = ring(b),
      center = add(a, sub(b, a).map((v) => v / 2) as V);
    const face = (points: V[]) => {
      let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
      const q = points[0].map((_, i) => points.reduce((s, p) => s + p[i], 0) / points.length) as V;
      if (dot(n, sub(q, center)) < 0) n = n.map((v) => -v) as V;
      this.face(points, color, n);
    };
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face([A[i], A[j], B[j], B[i]]);
    }
    face(A);
    face(B);
  }
  bake(
    context: CanvasRenderingContext2D,
    layout: { width: number; height: number; resolution: number; originX: number; originY: number },
  ) {
    const { width: WIDTH, height: HEIGHT, resolution: RESOLUTION, originX, originY } = layout;
    const width = WIDTH * RESOLUTION,
      height = HEIGHT * RESOLUTION,
      data = context.createImageData(width, height),
      depth = new Float32Array(width * height).fill(-Infinity);
    type P = { x: number; y: number; z: number };
    const edge = (a: P, b: P, x: number, y: number) =>
      (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    for (const face of this.faces) {
      const points = face.points.map((p) => ({
        x: (originX + (p[0] - p[1]) * 40) * RESOLUTION,
        y: (originY + (p[0] + p[1]) * 20 - p[2] * 48) * RESOLUTION,
        z: dot(p, [1, 1, 5 / 6]),
      }));
      for (let k = 1; k < points.length - 1; k++) {
        const a = points[0],
          b = points[k],
          c = points[k + 1],
          area = edge(a, b, c.x, c.y);
        if (Math.abs(area) < 0.00001) continue;
        const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
          x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x))),
          y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
          y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const A = edge(b, c, x + 0.5, y + 0.5) / area,
              B = edge(c, a, x + 0.5, y + 0.5) / area,
              C = 1 - A - B;
            if (A < -0.00001 || B < -0.00001 || C < -0.00001) continue;
            const z = A * a.z + B * b.z + C * c.z,
              index = y * width + x;
            if (z < depth[index] - 0.000001) continue;
            depth[index] = z;
            const i = index * 4;
            data.data[i] = face.color[0];
            data.data[i + 1] = face.color[1];
            data.data[i + 2] = face.color[2];
            data.data[i + 3] = 255;
          }
      }
    }
    context.putImageData(data, 0, 0);
  }
}
